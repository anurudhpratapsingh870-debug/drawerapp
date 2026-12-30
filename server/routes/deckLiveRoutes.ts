import type { Express, RequestHandler } from 'express';
import type { WebSocket } from 'ws';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'node:crypto';
import { safeAtomicWriteFile } from '../../src/utils/serverAtomicWrite.ts';

export interface ServerDeckLiveSession {
  sessionId: string;
  ownerToken?: string;
  deckSceneId: string;
  deckTitle: string;
  activeSlideIndex: number;
  slides: Array<Record<string, unknown>>;
  qaQuestions: Array<{
    id: string;
    author: string;
    text: string;
    upvotes: number;
    voterIds?: string[];
    pinned?: boolean;
    answered?: boolean;
    createdAt: string;
  }>;
  reactions: Array<{
    id: string;
    emoji: string;
    author: string;
    createdAt: number;
  }>;
  pollVotes?: Record<string, Record<string, string>>;
  participantCount: number;
  updatedAt: string;
}

export interface DeckLiveRoutesDeps {
  dataDir: string;
  analyticsResetLimiter: RequestHandler;
  broadcastDeckLiveRoom: (sessionId: string, payload: unknown, excludeWs?: WebSocket) => void;
  broadcastToRoom: (roomId: string, payload: unknown, excludeClientId?: string) => void;
}

export function registerDeckLiveRoutes(
  app: Express,
  deps: DeckLiveRoutesDeps
): { getLiveSession: (sessionId: string) => Promise<ServerDeckLiveSession | undefined> } {
  const { dataDir, analyticsResetLimiter, broadcastDeckLiveRoom, broadcastToRoom } = deps;

  // ============================================================================
  // PHASE E: LIVE AUDIENCE PARTICIPATION, ANALYTICS & BRANDED REVIEW ROOMS
  // ============================================================================
  const deckLiveFile = path.join(dataDir, 'deck-live-rooms.json');
  const deckAnalyticsFile = path.join(dataDir, 'deck-analytics.json');
  const deckRoomsFile = path.join(dataDir, 'deck-rooms.json');
  const roomSecretFile = path.join(dataDir, 'deck-room-secret.key');
  let cachedRoomSecret: string | null = null;

  async function getRoomSigningSecret(): Promise<string> {
    if (cachedRoomSecret) return cachedRoomSecret;
    const envSecret = (process.env.CALQUE_ROOM_SECRET || '').trim();
    if (envSecret.length >= 32) {
      cachedRoomSecret = envSecret;
      return envSecret;
    }
    try {
      const existing = (await fs.readFile(roomSecretFile, 'utf-8')).trim();
      if (existing.length >= 32) {
        cachedRoomSecret = existing;
        return existing;
      }
    } catch {
      // generate fresh secret below
    }
    const generated = crypto.randomBytes(32).toString('hex');
    await safeAtomicWriteFile(roomSecretFile, generated, 0o600);
    cachedRoomSecret = generated;
    return generated;
  }

  interface ServerDeckAnalyticsRecord {
    deckId: string;
    events: Array<{
      viewerId: string;
      source: 'Presenter' | 'Review Room' | 'Audience Live';
      slideId: string;
      slideTitle: string;
      slideIdx: number;
      dwellSec: number;
      ts: number;
    }>;
  }

  type DeckRoomPermissionTier = 'view' | 'comment' | 'edit';
  type DeckRoomApprovalStatus =
    | 'draft'
    | 'in_review'
    | 'approved'
    | 'needs_changes'
    | 'pending'
    | 'changes_requested';

  interface ServerReviewRoomCommentReply {
    id: string;
    author: string;
    text: string;
    createdAt: string;
  }

  interface ServerReviewRoomComment {
    id: string;
    slideId: string;
    slideIdx?: number;
    author: string;
    text: string;
    xPct?: number;
    yPct?: number;
    mentions?: string[];
    assignee?: string;
    resolved?: boolean;
    createdAt: string;
    replies?: ServerReviewRoomCommentReply[];
  }

  interface ServerReviewRoomApprovalLogEntry {
    status: string;
    canonicalStatus?: 'draft' | 'in_review' | 'approved' | 'needs_changes';
    actor: string;
    note?: string;
    ts: string;
  }

  interface ServerReviewRoomPermissions {
    tier: DeckRoomPermissionTier;
    passwordSalt?: string;
    passwordHash?: string;
    expiresAt?: string | null;
    disableDownloads?: boolean;
  }

  interface ServerReviewRoomRecord {
    roomId: string;
    ownerToken?: string;
    deckSceneId: string;
    deckTitle: string;
    config: Record<string, unknown>;
    deckState: Record<string, unknown>;
    linkedBoards: Array<Record<string, unknown>>;
    permissions?: ServerReviewRoomPermissions;
    comments?: ServerReviewRoomComment[];
    approval?: {
      status: DeckRoomApprovalStatus;
      canonicalStatus?: 'draft' | 'in_review' | 'approved' | 'needs_changes';
      reviewer?: string;
      note?: string;
      updatedAt: string;
      log?: ServerReviewRoomApprovalLogEntry[];
    };
    approvalLog?: ServerReviewRoomApprovalLogEntry[];
    updatedAt: string;
  }

  async function readJsonMap<T>(filePath: string): Promise<Record<string, T>> {
    try {
      const raw = await fs.readFile(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Record<string, T>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  async function writeJsonMap<T>(filePath: string, map: Record<string, T>): Promise<void> {
    await safeAtomicWriteFile(filePath, JSON.stringify(map, null, 2), 0o600);
  }

  // Per-file promise mutex so concurrent audience Q&A/poll/reaction requests never clobber each other
  const fileLocks = new Map<string, Promise<void>>();
  async function withFileLock<T>(filePath: string, fn: () => Promise<T>): Promise<T> {
    const prev = fileLocks.get(filePath) || Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    fileLocks.set(filePath, prev.then(() => next));
    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (fileLocks.get(filePath) === next) fileLocks.delete(filePath);
    }
  }

  // Create or sync a live audience session
  app.post('/api/deck-live/sessions', async (req, res) => {
    try {
      const next = await withFileLock(deckLiveFile, async () => {
        const sessions = await readJsonMap<ServerDeckLiveSession>(deckLiveFile);
        const requestedId =
          typeof req.body?.sessionId === 'string'
            ? req.body.sessionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)
            : '';
        const sessionId =
          requestedId ||
          `live_${Math.random().toString(36).slice(2, 8)}`;
        const existing = sessions[sessionId];
        const ownerToken = existing?.ownerToken || crypto.randomBytes(18).toString('hex');
        const created: ServerDeckLiveSession = {
          sessionId,
          ownerToken,
          deckSceneId: String(req.body?.deckSceneId || existing?.deckSceneId || 'scene_deck').slice(0, 120),
          deckTitle: String(req.body?.deckTitle || existing?.deckTitle || 'Live Presentation').slice(0, 160),
          activeSlideIndex: Number.isFinite(Number(req.body?.activeSlideIndex))
            ? Math.max(0, Number(req.body.activeSlideIndex))
            : existing?.activeSlideIndex || 0,
          slides: Array.isArray(req.body?.slides)
            ? req.body.slides.slice(0, 60)
            : existing?.slides || [],
          qaQuestions: existing?.qaQuestions || [
            {
              id: 'qa_seed_1',
              author: 'Audience Moderator',
              text: 'Welcome! Submit questions here or upvote existing questions for the presenter.',
              upvotes: 1,
              voterIds: [],
              createdAt: new Date().toISOString(),
            },
          ],
          reactions: existing?.reactions || [],
          pollVotes: existing?.pollVotes || {},
          participantCount: Math.max(1, existing?.participantCount || 1),
          updatedAt: new Date().toISOString(),
        };
        sessions[sessionId] = created;
        await writeJsonMap(deckLiveFile, sessions);
        return created;
      });
      const { ownerToken, ...publicSession } = next;
      broadcastToRoom(`deck-live:${next.sessionId}`, { type: 'deck-live:update', session: publicSession });
      broadcastDeckLiveRoom(next.sessionId, { type: 'deck-live:update', session: publicSession });
      res.status(201).json({ ok: true, ownerToken, session: publicSession });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to start live session.' });
    }
  });

  app.get('/api/deck-live/:sessionId', async (req, res) => {
    const sessionId = String(req.params.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    const sessions = await readJsonMap<ServerDeckLiveSession>(deckLiveFile);
    const found = sessions[sessionId];
    if (!found) {
      res.status(404).json({ ok: false, error: 'Live session not found or has ended.' });
      return;
    }
    const { ownerToken: _omit, ...publicSession } = found;
    void _omit;
    res.json({ ok: true, session: publicSession });
  });

  app.post('/api/deck-live/:sessionId/interact', async (req, res) => {
    const sessionId = String(req.params.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    const kind = typeof req.body?.kind === 'string' ? req.body.kind : '';
    const slideId = typeof req.body?.slideId === 'string' ? req.body.slideId : '';

    const outcome = await withFileLock(deckLiveFile, async () => {
      const sessions = await readJsonMap<ServerDeckLiveSession>(deckLiveFile);
      const session = sessions[sessionId];
      if (!session) return { status: 404 as const, error: 'Live session not found.' };

      let alreadyVoted = false;
      if (kind === 'vote' && slideId && typeof req.body?.optionId === 'string') {
        const optionId = req.body.optionId;
        const voterId =
          typeof req.body?.voterId === 'string' && req.body.voterId.trim()
            ? req.body.voterId.trim().slice(0, 64)
            : '';
        session.pollVotes = session.pollVotes || {};
        const slideVotes = session.pollVotes[slideId] || {};
        const prevOptionId = voterId ? slideVotes[voterId] : undefined;

        if (voterId && prevOptionId === optionId) {
          alreadyVoted = true;
        } else {
          if (voterId) {
            slideVotes[voterId] = optionId;
            session.pollVotes[slideId] = slideVotes;
          }
          session.slides = session.slides.map((s) => {
            if (s.id !== slideId || !s.poll || typeof s.poll !== 'object') return s;
            const poll = s.poll as {
              enabled?: boolean;
              question?: string;
              options?: Array<{ id: string; label: string; votes: number }>;
              ratingScores?: number[];
            };
            const options = Array.isArray(poll.options) ? poll.options : [];
            const optIdx = options.findIndex((o) => o.id === optionId);
            const prevIdx = prevOptionId ? options.findIndex((o) => o.id === prevOptionId) : -1;
            return {
              ...s,
              poll: {
                ...poll,
                options: options.map((o) => {
                  if (o.id === optionId) return { ...o, votes: (Number(o.votes) || 0) + 1 };
                  if (prevOptionId && o.id === prevOptionId) {
                    return { ...o, votes: Math.max(0, (Number(o.votes) || 0) - 1) };
                  }
                  return o;
                }),
                ratingScores: Array.isArray(poll.ratingScores)
                  ? poll.ratingScores.map((c, i) => {
                      if (i === optIdx) return (Number(c) || 0) + 1;
                      if (prevIdx >= 0 && i === prevIdx) return Math.max(0, (Number(c) || 0) - 1);
                      return c;
                    })
                  : undefined,
              },
            };
          });
        }
      } else if (kind === 'word' && slideId && typeof req.body?.word === 'string') {
        const cleanWord = req.body.word.trim().replace(/\s+/g, ' ').slice(0, 32);
        if (cleanWord) {
          session.slides = session.slides.map((s) => {
            if (s.id !== slideId) return s;
            const entries = Array.isArray(s.wordCloudEntries)
              ? (s.wordCloudEntries as Array<{ word: string; count: number; hidden?: boolean }>)
              : [];
            const existingIdx = entries.findIndex((e) => e.word.toLowerCase() === cleanWord.toLowerCase());
            const nextEntries =
              existingIdx >= 0
                ? entries.map((e, i) => (i === existingIdx ? { ...e, count: (Number(e.count) || 0) + 1, hidden: false } : e))
                : [...entries, { word: cleanWord, count: 1, hidden: false }];
            return { ...s, wordCloudEntries: nextEntries };
          });
        }
      } else if (kind === 'question' && typeof req.body?.text === 'string') {
        const text = req.body.text.trim().slice(0, 240);
        if (text) {
          const author =
            typeof req.body?.author === 'string' && req.body.author.trim()
              ? req.body.author.trim().slice(0, 48)
              : 'Anonymous Attendee';
          const voterId =
            typeof req.body?.voterId === 'string' && req.body.voterId.trim()
              ? req.body.voterId.trim().slice(0, 64)
              : '';
          session.qaQuestions = [
            {
              id: `qa_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
              author,
              text,
              upvotes: 1,
              voterIds: voterId ? [voterId] : [],
              createdAt: new Date().toISOString(),
            },
            ...session.qaQuestions,
          ].slice(0, 80);
        }
      } else if (kind === 'upvote-question' && typeof req.body?.questionId === 'string') {
        const qid = req.body.questionId;
        const voterId =
          typeof req.body?.voterId === 'string' && req.body.voterId.trim()
            ? req.body.voterId.trim().slice(0, 64)
            : '';
        session.qaQuestions = session.qaQuestions.map((q) => {
          if (q.id !== qid) return q;
          if (!voterId) {
            return { ...q, upvotes: (Number(q.upvotes) || 0) + 1 };
          }
          const prevVoters = Array.isArray(q.voterIds) ? q.voterIds : [];
          if (prevVoters.includes(voterId)) {
            return {
              ...q,
              upvotes: Math.max(0, (Number(q.upvotes) || 1) - 1),
              voterIds: prevVoters.filter((v) => v !== voterId),
            };
          }
          return {
            ...q,
            upvotes: (Number(q.upvotes) || 0) + 1,
            voterIds: [...prevVoters, voterId].slice(-200),
          };
        });
      } else if (kind === 'reaction' && typeof req.body?.emoji === 'string') {
        const emoji = req.body.emoji.slice(0, 8);
        const author = typeof req.body?.author === 'string' ? req.body.author.slice(0, 40) : 'Viewer';
        session.reactions = [
          ...session.reactions.filter((r) => Date.now() - r.createdAt < 12000),
          { id: `rx_${Date.now().toString(36)}`, emoji, author, createdAt: Date.now() },
        ].slice(-16);
      } else if (kind === 'join') {
        session.participantCount = (session.participantCount || 1) + 1;
      } else {
        return { status: 400 as const, error: 'Unsupported audience interaction payload.' };
      }

      session.updatedAt = new Date().toISOString();
      sessions[sessionId] = session;
      await writeJsonMap(deckLiveFile, sessions);
      return { status: 200 as const, alreadyVoted, session };
    });

    if (outcome.status !== 200) {
      res.status(outcome.status).json({ ok: false, error: outcome.error });
      return;
    }
    const { ownerToken: _omitInteract, ...publicInteractSession } = outcome.session;
    void _omitInteract;
    broadcastToRoom(`deck-live:${sessionId}`, { type: 'deck-live:update', session: publicInteractSession });
    broadcastDeckLiveRoom(sessionId, { type: 'deck-live:update', session: publicInteractSession });
    res.json({ ok: true, alreadyVoted: outcome.alreadyVoted, session: publicInteractSession });
  });

  app.post('/api/deck-live/:sessionId/presenter', async (req, res) => {
    const sessionId = String(req.params.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    const op = typeof req.body?.op === 'string' ? req.body.op : '';
    const suppliedToken = String(req.header('x-deck-owner-token') || req.body?.ownerToken || '').trim();

    const outcome = await withFileLock(deckLiveFile, async () => {
      const sessions = await readJsonMap<ServerDeckLiveSession>(deckLiveFile);
      const session = sessions[sessionId];
      if (!session) return { status: 404 as const, error: 'Live session not found.' };
      if (session.ownerToken) {
        const expectedBuf = Buffer.from(session.ownerToken, 'utf8');
        const providedBuf = Buffer.from(suppliedToken, 'utf8');
        const okMatch =
          expectedBuf.length === providedBuf.length &&
          crypto.timingSafeEqual(expectedBuf, providedBuf);
        if (!okMatch) {
          return { status: 403 as const, error: 'Presenter owner token required.' };
        }
      }

      if (op === 'set-slide' && Number.isFinite(Number(req.body?.activeSlideIndex))) {
        session.activeSlideIndex = Math.max(
          0,
          Math.min(Math.max(0, session.slides.length - 1), Number(req.body.activeSlideIndex))
        );
      } else if (op === 'pin-qa' && typeof req.body?.questionId === 'string') {
        const qid = req.body.questionId;
        session.qaQuestions = session.qaQuestions.map((q) => ({
          ...q,
          pinned: q.id === qid ? !q.pinned : false,
        }));
      } else if (op === 'answer-qa' && typeof req.body?.questionId === 'string') {
        const qid = req.body.questionId;
        session.qaQuestions = session.qaQuestions.map((q) =>
          q.id === qid ? { ...q, answered: !q.answered, pinned: false } : q
        );
      } else if (op === 'delete-qa' && typeof req.body?.questionId === 'string') {
        const qid = req.body.questionId;
        session.qaQuestions = session.qaQuestions.filter((q) => q.id !== qid);
      } else if (op === 'moderate-word' && typeof req.body?.slideId === 'string' && typeof req.body?.word === 'string') {
        const targetWord = req.body.word.toLowerCase();
        session.slides = session.slides.map((s) => {
          if (s.id !== req.body.slideId || !Array.isArray(s.wordCloudEntries)) return s;
          return {
            ...s,
            wordCloudEntries: (s.wordCloudEntries as Array<{ word: string; count: number; hidden?: boolean }>).map((w) =>
              w.word.toLowerCase() === targetWord ? { ...w, hidden: !w.hidden } : w
            ),
          };
        });
      } else if (op === 'reveal-quiz' && typeof req.body?.slideId === 'string') {
        session.slides = session.slides.map((s) => {
          if (s.id !== req.body.slideId || !s.poll || typeof s.poll !== 'object') return s;
          const poll = s.poll as Record<string, unknown>;
          return { ...s, poll: { ...poll, revealed: !poll.revealed } };
        });
      } else if (op === 'launch-poll' && typeof req.body?.slideId === 'string') {
        const question = String(req.body?.question || 'Quick Pulse: Where should we focus next?').trim().slice(0, 180);
        const rawOptions = Array.isArray(req.body?.options) ? req.body.options : ['Velocity', 'Reliability', 'Ecosystem'];
        const cleanOpts = rawOptions
          .map((o: unknown, idx: number) => ({
            id: `lp_${Date.now().toString(36)}_${idx}`,
            label: String(o || `Option ${idx + 1}`).trim().slice(0, 80),
            votes: 0,
          }))
          .filter((o: { label: string }) => Boolean(o.label))
          .slice(0, 5);
        if (cleanOpts.length >= 2) {
          session.pollVotes = session.pollVotes || {};
          delete session.pollVotes[req.body.slideId];
          session.slides = session.slides.map((s) => {
            if (s.id !== req.body.slideId) return s;
            return {
              ...s,
              layout: 'comparison',
              leftColumnTitle: (s.leftColumnTitle as string) || 'Approach A',
              leftColumnBullets: Array.isArray(s.leftColumnBullets) && s.leftColumnBullets.length > 0
                ? s.leftColumnBullets
                : ['Fast initial rollout', 'Lower upfront cost'],
              rightColumnTitle: (s.rightColumnTitle as string) || 'Approach B',
              rightColumnBullets: Array.isArray(s.rightColumnBullets) && s.rightColumnBullets.length > 0
                ? s.rightColumnBullets
                : ['Higher long-term scale', 'Enterprise ready'],
              poll: {
                enabled: true,
                kind: 'multiple',
                question,
                options: cleanOpts,
              },
            };
          });
        }
      } else {
        return { status: 400 as const, error: 'Unsupported presenter operation.' };
      }

      session.updatedAt = new Date().toISOString();
      sessions[sessionId] = session;
      await writeJsonMap(deckLiveFile, sessions);
      return { status: 200 as const, session };
    });

    if (outcome.status !== 200) {
      res.status(outcome.status).json({ ok: false, error: outcome.error });
      return;
    }
    const { ownerToken: _omitPresenter, ...publicPresenterSession } = outcome.session;
    void _omitPresenter;
    broadcastToRoom(`deck-live:${sessionId}`, { type: 'deck-live:update', session: publicPresenterSession });
    broadcastDeckLiveRoom(sessionId, { type: 'deck-live:update', session: publicPresenterSession });
    res.json({ ok: true, session: publicPresenterSession });
  });

  // Slide-by-slide Viewer Analytics
  app.post('/api/deck-analytics/:deckId/event', async (req, res) => {
    try {
      const deckId = String(req.params.deckId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
      if (!deckId) {
        res.status(400).json({ ok: false, error: 'Invalid deckId.' });
        return;
      }
      const all = await readJsonMap<ServerDeckAnalyticsRecord>(deckAnalyticsFile);
      const rec = all[deckId] || { deckId, events: [] };
      const source =
        req.body?.source === 'Review Room' || req.body?.source === 'Audience Live'
          ? req.body.source
          : 'Presenter';
      rec.events.push({
        viewerId: String(req.body?.viewerId || 'anon').slice(0, 48),
        source,
        slideId: String(req.body?.slideId || 'slide_1').slice(0, 64),
        slideTitle: String(req.body?.slideTitle || 'Untitled Slide').slice(0, 120),
        slideIdx: Math.max(0, Number(req.body?.slideIdx) || 0),
        dwellSec: Math.max(1, Math.min(3600, Math.round(Number(req.body?.dwellSec) || 1))),
        ts: Date.now(),
      });
      if (rec.events.length > 500) {
        rec.events = rec.events.slice(-500);
      }
      all[deckId] = rec;
      await writeJsonMap(deckAnalyticsFile, all);
      res.status(201).json({ ok: true, totalEvents: rec.events.length });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to record analytics.' });
    }
  });

  app.get('/api/deck-analytics/:deckId', async (req, res) => {
    const deckId = String(req.params.deckId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    const all = await readJsonMap<ServerDeckAnalyticsRecord>(deckAnalyticsFile);
    const rec = all[deckId] || { deckId, events: [] };

    const viewersMap = new Map<
      string,
      { viewerLabel: string; source: 'Presenter' | 'Review Room' | 'Audience Live'; startedAt: number; slideSet: Set<string>; dwellSec: number }
    >();
    const slideMap = new Map<string, { slideId: string; slideTitle: string; slideIdx: number; viewers: Set<string>; totalDwell: number }>();

    for (const ev of rec.events) {
      const v = viewersMap.get(ev.viewerId) || {
        viewerLabel: `Viewer ${ev.viewerId.slice(-4).toUpperCase()}`,
        source: ev.source,
        startedAt: ev.ts,
        slideSet: new Set<string>(),
        dwellSec: 0,
      };
      v.slideSet.add(ev.slideId);
      v.dwellSec += ev.dwellSec;
      viewersMap.set(ev.viewerId, v);

      const s = slideMap.get(ev.slideId) || {
        slideId: ev.slideId,
        slideTitle: ev.slideTitle,
        slideIdx: ev.slideIdx,
        viewers: new Set<string>(),
        totalDwell: 0,
      };
      s.slideTitle = ev.slideTitle || s.slideTitle;
      s.slideIdx = ev.slideIdx;
      s.viewers.add(ev.viewerId);
      s.totalDwell += ev.dwellSec;
      slideMap.set(ev.slideId, s);
    }

    const uniqueViewers = viewersMap.size;
    const perSlideRaw = Array.from(slideMap.values()).sort((a, b) => a.slideIdx - b.slideIdx);
    const maxSlideIdx = perSlideRaw.length > 0 ? Math.max(...perSlideRaw.map((s) => s.slideIdx)) : 0;
    const perSlide = perSlideRaw.map((s) => {
      const views = s.viewers.size;
      return {
        slideId: s.slideId,
        slideTitle: s.slideTitle,
        views,
        avgDwellSec: views > 0 ? Math.round(s.totalDwell / views) : 0,
        dropoffPct: uniqueViewers > 0 ? Math.max(0, Math.round(((uniqueViewers - views) / uniqueViewers) * 100)) : 0,
      };
    });

    const totalDwellAll = Array.from(viewersMap.values()).reduce((sum, v) => sum + v.dwellSec, 0);
    const avgTotalDwellSec = uniqueViewers > 0 ? Math.round(totalDwellAll / uniqueViewers) : 0;
    const expectedSlidesForCompletion = Math.max(
      1,
      perSlideRaw.length > 0 ? maxSlideIdx + 1 : 0,
      Number(req.query.totalSlides) || 0
    );
    const completedViewers = Array.from(viewersMap.values()).filter(
      (v) => v.slideSet.size >= expectedSlidesForCompletion
    ).length;

    res.json({
      ok: true,
      summary: {
        deckId,
        totalViews: rec.events.length,
        uniqueViewers,
        completionRatePct: uniqueViewers > 0 ? Math.min(100, Math.round((completedViewers / uniqueViewers) * 100)) : 0,
        avgTotalDwellSec,
        perSlide,
        recentSessions: Array.from(viewersMap.values())
          .slice(-8)
          .reverse()
          .map((v) => ({
            viewerLabel: v.viewerLabel,
            source: v.source,
            startedAt: new Date(v.startedAt).toISOString(),
            slidesViewed: v.slideSet.size,
            dwellSec: v.dwellSec,
          })),
      },
    });
  });

  app.delete('/api/deck-analytics/:deckId', analyticsResetLimiter, async (req, res) => {
    const deckId = String(req.params.deckId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    const all = await readJsonMap<ServerDeckAnalyticsRecord>(deckAnalyticsFile);
    delete all[deckId];
    await writeJsonMap(deckAnalyticsFile, all);
    res.json({ ok: true });
  });

  // Branded Review Rooms (/room/:roomId)
  function normalizePermissionTier(raw: unknown, fallback: DeckRoomPermissionTier = 'edit'): DeckRoomPermissionTier {
    if (raw === 'view' || raw === 'comment' || raw === 'edit') return raw;
    return fallback;
  }

  function hashRoomPassword(password: string): { salt: string; hash: string } {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return { salt, hash };
  }

  function verifyRoomPassword(password: string, saltHex?: string, hashHex?: string): boolean {
    if (!password || !saltHex || !hashHex) return false;
    try {
      const derived = crypto.scryptSync(password, saltHex, 64);
      const expected = Buffer.from(hashHex, 'hex');
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  function timingSafeEqualStr(a: string, b: string): boolean {
    if (!a || !b) return false;
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  function getRoomPasswordVersion(perms?: ServerReviewRoomPermissions): string {
    if (!perms?.passwordHash) return 'none';
    return crypto.createHash('sha256').update(perms.passwordHash).digest('hex').slice(0, 12);
  }

  async function createRoomUnlockToken(room: ServerReviewRoomRecord, ttlMs = 24 * 60 * 60 * 1000): Promise<string> {
    const secret = await getRoomSigningSecret();
    const payload = Buffer.from(
      JSON.stringify({
        roomId: room.roomId,
        pv: getRoomPasswordVersion(room.permissions),
        exp: Date.now() + ttlMs,
      })
    ).toString('base64url');
    const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  async function verifyRoomUnlockToken(room: ServerReviewRoomRecord, token?: string): Promise<boolean> {
    if (!token || typeof token !== 'string') return false;
    const parts = token.trim().split('.');
    if (parts.length !== 2) return false;
    const [payload, sig] = parts;
    if (!payload || !sig) return false;
    const secret = await getRoomSigningSecret();
    const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    if (!timingSafeEqualStr(sig, expectedSig)) return false;
    try {
      const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        roomId?: string;
        pv?: string;
        exp?: number;
      };
      if (decoded.roomId !== room.roomId) return false;
      if (!decoded.exp || decoded.exp <= Date.now()) return false;
      if (decoded.pv !== getRoomPasswordVersion(room.permissions)) return false;
      return true;
    } catch {
      return false;
    }
  }

  function readRoomCookie(req: Parameters<RequestHandler>[0], cookieName: string): string | undefined {
    const parsedCookies = (req as { cookies?: Record<string, unknown> }).cookies;
    if (parsedCookies && typeof parsedCookies[cookieName] === 'string') {
      return parsedCookies[cookieName] as string;
    }
    const header = req.headers.cookie;
    if (!header || typeof header !== 'string') return undefined;
    for (const part of header.split(';')) {
      const eqIdx = part.indexOf('=');
      if (eqIdx <= 0) continue;
      const k = part.slice(0, eqIdx).trim();
      if (k === cookieName) {
        try {
          return decodeURIComponent(part.slice(eqIdx + 1).trim());
        } catch {
          return part.slice(eqIdx + 1).trim();
        }
      }
    }
    return undefined;
  }

  function extractProvidedOwnerToken(req: Parameters<RequestHandler>[0]): string {
    return String(
      req.header('x-deck-owner-token') ||
        (req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>).ownerToken : '') ||
        (typeof req.query?.ownerToken === 'string' ? req.query.ownerToken : '') ||
        ''
    ).trim();
  }

  function extractProvidedRoomToken(req: Parameters<RequestHandler>[0], roomId: string): string {
    const cookieVal = readRoomCookie(req, `calque_room_${roomId}`);
    if (cookieVal) return cookieVal;
    const headerVal = req.header('x-deck-room-token');
    if (headerVal) return headerVal.trim();
    const bodyVal =
      req.body && typeof req.body === 'object'
        ? (req.body as Record<string, unknown>).roomToken
        : undefined;
    if (typeof bodyVal === 'string' && bodyVal.trim()) return bodyVal.trim();
    if (typeof req.query?.roomToken === 'string' && req.query.roomToken.trim()) {
      return req.query.roomToken.trim();
    }
    return '';
  }

  function isRoomExpired(room: ServerReviewRoomRecord): boolean {
    const exp = room.permissions?.expiresAt;
    if (!exp) return false;
    const ts = Date.parse(exp);
    return Number.isFinite(ts) && ts <= Date.now();
  }

  async function hasValidRoomAccess(
    req: Parameters<RequestHandler>[0],
    room: ServerReviewRoomRecord
  ): Promise<{ authorized: boolean; isOwner: boolean }> {
    const providedOwner = extractProvidedOwnerToken(req);
    const isOwner = Boolean(room.ownerToken && providedOwner && timingSafeEqualStr(providedOwner, room.ownerToken));
    if (isOwner) return { authorized: true, isOwner: true };
    if (!room.permissions?.passwordHash) return { authorized: true, isOwner: false };
    const token = extractProvidedRoomToken(req, room.roomId);
    const unlocked = await verifyRoomUnlockToken(room, token);
    return { authorized: unlocked, isOwner: false };
  }

  function sanitizePublicRoom(room: ServerReviewRoomRecord) {
    const { ownerToken: _omitOwner, permissions, ...rest } = room;
    void _omitOwner;
    const tier: DeckRoomPermissionTier = permissions?.tier || 'edit';
    const disableDownloads = Boolean(permissions?.disableDownloads ?? room.config?.disableDownloads);
    const expiresAt = permissions?.expiresAt ?? null;
    const hasPassword = Boolean(permissions?.passwordHash);
    const log = room.approvalLog || room.approval?.log || [];
    const approval = room.approval
      ? { ...room.approval, log: room.approval.log || log }
      : { status: 'pending' as const, updatedAt: room.updatedAt, log };

    return {
      ...rest,
      permissionTier: tier,
      disableDownloads,
      expiresAt,
      hasPassword,
      permissions: {
        tier,
        hasPassword,
        expiresAt,
        disableDownloads,
      },
      comments: room.comments || [],
      approval,
      approvalLog: log,
    };
  }

  function mapApprovalStatus(raw: unknown): {
    status: DeckRoomApprovalStatus;
    canonicalStatus: 'draft' | 'in_review' | 'approved' | 'needs_changes';
  } | null {
    switch (raw) {
      case 'draft':
        return { status: 'draft', canonicalStatus: 'draft' };
      case 'in_review':
        return { status: 'in_review', canonicalStatus: 'in_review' };
      case 'pending':
        return { status: 'pending', canonicalStatus: 'in_review' };
      case 'approved':
        return { status: 'approved', canonicalStatus: 'approved' };
      case 'needs_changes':
        return { status: 'needs_changes', canonicalStatus: 'needs_changes' };
      case 'changes_requested':
        return { status: 'changes_requested', canonicalStatus: 'needs_changes' };
      default:
        return null;
    }
  }

  function normalizeMentions(rawMentions: unknown, fallbackText: string): string[] | undefined {
    if (Array.isArray(rawMentions)) {
      const cleaned = Array.from(
        new Set(
          rawMentions
            .map((m) => String(m || '').trim().replace(/^@/, '').slice(0, 60))
            .filter(Boolean)
        )
      ).slice(0, 20);
      return cleaned.length > 0 ? cleaned : undefined;
    }
    const extracted = new Set<string>();
    const re = /@([a-zA-Z0-9._-]{1,40})/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(fallbackText)) !== null) {
      extracted.add(m[1]);
      if (extracted.size >= 20) break;
    }
    return extracted.size > 0 ? Array.from(extracted) : undefined;
  }

  app.post('/api/deck-rooms', async (req, res) => {
    try {
      const roomId = String(req.body?.roomId || `room_${Date.now().toString(36)}`)
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 64);
      if (!roomId) {
        res.status(400).json({ ok: false, error: 'Invalid roomId.' });
        return;
      }

      const rawPerms =
        req.body?.permissions && typeof req.body.permissions === 'object'
          ? (req.body.permissions as Record<string, unknown>)
          : undefined;

      if (rawPerms && rawPerms.expiresAt !== undefined && rawPerms.expiresAt !== null) {
        const expStr = String(rawPerms.expiresAt).trim();
        if (expStr && !Number.isFinite(Date.parse(expStr))) {
          res.status(400).json({ ok: false, error: 'Invalid permissions.expiresAt timestamp.' });
          return;
        }
      }

      const outcome = await withFileLock(deckRoomsFile, async () => {
        const rooms = await readJsonMap<ServerReviewRoomRecord>(deckRoomsFile);
        const existing = rooms[roomId];

        if (existing) {
          const providedOwner = extractProvidedOwnerToken(req);
          if (providedOwner && existing.ownerToken && !timingSafeEqualStr(providedOwner, existing.ownerToken)) {
            return { status: 403 as const, error: 'Invalid ownerToken for existing review room.' };
          }
          if (existing.permissions?.passwordHash) {
            const access = await hasValidRoomAccess(req, existing);
            if (!access.authorized) {
              return {
                status: 401 as const,
                locked: true,
                error: 'Valid unlock token or ownerToken required before overwriting password-protected room.',
              };
            }
          }
        }

        const ownerToken = existing?.ownerToken || crypto.randomBytes(18).toString('hex');
        const nextTier = normalizePermissionTier(
          rawPerms?.tier ?? req.body?.permissionTier,
          existing?.permissions?.tier || 'edit'
        );

        let passwordSalt = existing?.permissions?.passwordSalt;
        let passwordHash = existing?.permissions?.passwordHash;
        if (rawPerms) {
          if (rawPerms.clearPassword === true || rawPerms.password === null || rawPerms.password === '') {
            passwordSalt = undefined;
            passwordHash = undefined;
          } else if (typeof rawPerms.password === 'string' && rawPerms.password.length > 0) {
            const hashed = hashRoomPassword(rawPerms.password.slice(0, 256));
            passwordSalt = hashed.salt;
            passwordHash = hashed.hash;
          }
        }

        const nextExpiresAt =
          rawPerms && 'expiresAt' in rawPerms
            ? rawPerms.expiresAt === null || rawPerms.expiresAt === ''
              ? null
              : new Date(Date.parse(String(rawPerms.expiresAt))).toISOString()
            : existing?.permissions?.expiresAt ?? null;

        const incomingConfig = (
          req.body?.config && typeof req.body.config === 'object' ? req.body.config : existing?.config || {}
        ) as Record<string, unknown>;
        const disableDownloads = Boolean(
          rawPerms && 'disableDownloads' in rawPerms
            ? rawPerms.disableDownloads
            : incomingConfig.disableDownloads ?? existing?.permissions?.disableDownloads
        );

        const nextPermissions: ServerReviewRoomPermissions = {
          tier: nextTier,
          ...(passwordSalt && passwordHash ? { passwordSalt, passwordHash } : {}),
          expiresAt: nextExpiresAt,
          disableDownloads,
        };

        const nowIso = new Date().toISOString();
        const existingLog = existing?.approvalLog || existing?.approval?.log || [];
        const record: ServerReviewRoomRecord = {
          roomId,
          ownerToken,
          deckSceneId: String(req.body?.deckSceneId || existing?.deckSceneId || '').slice(0, 100),
          deckTitle: String(req.body?.deckTitle || existing?.deckTitle || 'Executive Review Room').slice(0, 160),
          config: { ...incomingConfig, disableDownloads },
          deckState: (
            req.body?.deckState && typeof req.body.deckState === 'object'
              ? req.body.deckState
              : existing?.deckState || {}
          ) as Record<string, unknown>,
          linkedBoards: Array.isArray(req.body?.linkedBoards)
            ? req.body.linkedBoards.slice(0, 12)
            : existing?.linkedBoards || [],
          permissions: nextPermissions,
          comments: existing?.comments || [],
          approval: existing?.approval || {
            status: 'pending',
            canonicalStatus: 'in_review',
            updatedAt: nowIso,
            log: existingLog,
          },
          approvalLog: existingLog,
          updatedAt: nowIso,
        };

        rooms[roomId] = record;
        await writeJsonMap(deckRoomsFile, rooms);
        return { status: 201 as const, record, ownerToken };
      });

      if (outcome.status !== 201) {
        res.status(outcome.status).json({
          ok: false,
          ...(outcome.locked ? { locked: true } : {}),
          error: outcome.error,
        });
        return;
      }

      const publicRoom = sanitizePublicRoom(outcome.record);
      res.status(201).json({
        ok: true,
        ownerToken: outcome.ownerToken,
        permissionTier: publicRoom.permissionTier,
        disableDownloads: publicRoom.disableDownloads,
        room: publicRoom,
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to publish review room.' });
    }
  });

  app.post('/api/deck-rooms/:roomId/unlock', async (req, res) => {
    try {
      const roomId = String(req.params.roomId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      const outcome = await withFileLock(deckRoomsFile, async () => {
        const rooms = await readJsonMap<ServerReviewRoomRecord>(deckRoomsFile);
        const room = rooms[roomId];
        if (!room) {
          return { status: 404 as const, error: 'Review Room not found.' };
        }
        if (isRoomExpired(room)) {
          return { status: 410 as const, expired: true, error: 'Review Room link has expired.' };
        }
        if (room.permissions?.passwordHash) {
          const valid = verifyRoomPassword(
            password,
            room.permissions.passwordSalt,
            room.permissions.passwordHash
          );
          if (!valid) {
            return { status: 401 as const, locked: true, error: 'Incorrect room password.' };
          }
        }
        const roomToken = await createRoomUnlockToken(room);
        return { status: 200 as const, room, roomToken };
      });

      if (outcome.status !== 200) {
        res.status(outcome.status).json({
          ok: false,
          ...(outcome.locked ? { locked: true } : {}),
          ...(outcome.expired ? { expired: true } : {}),
          error: outcome.error,
        });
        return;
      }

      const isSecure = req.secure || req.protocol === 'https';
      res.cookie(`calque_room_${roomId}`, outcome.roomToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isSecure,
        path: '/',
        maxAge: 24 * 60 * 60 * 1000,
      });

      const publicRoom = sanitizePublicRoom(outcome.room);
      res.json({
        ok: true,
        roomToken: outcome.roomToken,
        permissionTier: publicRoom.permissionTier,
        disableDownloads: publicRoom.disableDownloads,
        room: publicRoom,
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to unlock review room.' });
    }
  });

  app.get('/api/deck-rooms/:roomId', async (req, res) => {
    const roomId = String(req.params.roomId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const rooms = await readJsonMap<ServerReviewRoomRecord>(deckRoomsFile);
    const found = rooms[roomId];
    if (!found) {
      res.status(404).json({ ok: false, error: 'Review Room not found.' });
      return;
    }
    if (isRoomExpired(found)) {
      res.status(410).json({ ok: false, expired: true, error: 'Review Room link has expired.' });
      return;
    }
    const access = await hasValidRoomAccess(req, found);
    if (!access.authorized) {
      res.status(401).json({
        ok: false,
        locked: true,
        roomId: found.roomId,
        deckTitle: found.deckTitle,
        permissionTier: found.permissions?.tier || 'view',
        expiresAt: found.permissions?.expiresAt ?? null,
        error: 'Password required to access this Review Room.',
      });
      return;
    }
    const publicRoom = sanitizePublicRoom(found);
    res.json({
      ok: true,
      permissionTier: publicRoom.permissionTier,
      disableDownloads: publicRoom.disableDownloads,
      comments: publicRoom.comments,
      approval: publicRoom.approval,
      approvalLog: publicRoom.approvalLog,
      room: publicRoom,
    });
  });

  app.post('/api/deck-rooms/:roomId/comment', async (req, res) => {
    const roomId = String(req.params.roomId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const outcome = await withFileLock(deckRoomsFile, async () => {
      const rooms = await readJsonMap<ServerReviewRoomRecord>(deckRoomsFile);
      const room = rooms[roomId];
      if (!room) {
        return { status: 404 as const, error: 'Review Room not found.' };
      }
      if (isRoomExpired(room)) {
        return { status: 410 as const, expired: true, error: 'Review Room link has expired.' };
      }
      const access = await hasValidRoomAccess(req, room);
      if (!access.authorized) {
        return { status: 401 as const, locked: true, error: 'Password required to access this Review Room.' };
      }
      const tier: DeckRoomPermissionTier = room.permissions?.tier || 'edit';
      if (!access.isOwner && tier === 'view') {
        return { status: 403 as const, error: 'Comments are not permitted on a view-only Review Room.' };
      }

      room.comments = room.comments || [];
      const action = req.body?.action === 'toggle-resolve' || req.body?.action === 'reply' ? req.body.action : 'add';

      if (action === 'toggle-resolve') {
        if (typeof req.body?.commentId !== 'string' || !req.body.commentId.trim()) {
          return { status: 400 as const, error: 'commentId is required to toggle resolve.' };
        }
        room.comments = room.comments.map((c) =>
          c.id === req.body.commentId ? { ...c, resolved: !c.resolved } : c
        );
      } else if (action === 'reply') {
        const commentId = typeof req.body?.commentId === 'string' ? req.body.commentId.trim() : '';
        const text = String(req.body?.text || '').trim().slice(0, 1000);
        if (!commentId || !text) {
          return { status: 400 as const, error: 'commentId and reply text are required.' };
        }
        const idx = room.comments.findIndex((c) => c.id === commentId);
        if (idx === -1) {
          return { status: 404 as const, error: 'Target comment not found.' };
        }
        const replyAuthor = String(req.body?.author || 'Stakeholder').trim().slice(0, 60) || 'Stakeholder';
        const reply: ServerReviewRoomCommentReply = {
          id: `rmr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          author: replyAuthor,
          text,
          createdAt: new Date().toISOString(),
        };
        const target = room.comments[idx];
        const replyMentions = normalizeMentions(req.body?.mentions, text);
        const mergedMentions = replyMentions
          ? Array.from(new Set([...(target.mentions || []), ...replyMentions])).slice(0, 20)
          : target.mentions;
        room.comments[idx] = {
          ...target,
          ...(mergedMentions ? { mentions: mergedMentions } : {}),
          ...(typeof req.body?.assignee === 'string' && req.body.assignee.trim()
            ? { assignee: req.body.assignee.trim().slice(0, 60) }
            : {}),
          replies: [...(target.replies || []), reply].slice(-50),
        };
      } else {
        const text = String(req.body?.text || '').trim().slice(0, 1000);
        if (!text) {
          return { status: 400 as const, error: 'Comment text is required.' };
        }
        const mentions = normalizeMentions(req.body?.mentions, text);
        const assignee =
          typeof req.body?.assignee === 'string' && req.body.assignee.trim()
            ? req.body.assignee.trim().slice(0, 60)
            : undefined;
        const nextComment: ServerReviewRoomComment = {
          id: `rmc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          slideId: String(req.body?.slideId || 'slide_1').slice(0, 64),
          slideIdx: Number.isFinite(Number(req.body?.slideIdx)) ? Number(req.body.slideIdx) : undefined,
          author: String(req.body?.author || 'Stakeholder').trim().slice(0, 60) || 'Stakeholder',
          text,
          xPct: Number.isFinite(Number(req.body?.xPct)) ? Math.max(4, Math.min(96, Number(req.body.xPct))) : undefined,
          yPct: Number.isFinite(Number(req.body?.yPct)) ? Math.max(6, Math.min(94, Number(req.body.yPct))) : undefined,
          ...(mentions ? { mentions } : {}),
          ...(assignee ? { assignee } : {}),
          resolved: false,
          createdAt: new Date().toISOString(),
          replies: [],
        };
        room.comments = [...room.comments, nextComment].slice(-120);
      }

      room.updatedAt = new Date().toISOString();
      rooms[roomId] = room;
      await writeJsonMap(deckRoomsFile, rooms);
      return { status: 200 as const, room };
    });

    if (outcome.status !== 200) {
      res.status(outcome.status).json({
        ok: false,
        ...(outcome.locked ? { locked: true } : {}),
        ...(outcome.expired ? { expired: true } : {}),
        error: outcome.error,
      });
      return;
    }

    res.json({ ok: true, room: sanitizePublicRoom(outcome.room) });
  });

  app.post('/api/deck-rooms/:roomId/approval', async (req, res) => {
    const roomId = String(req.params.roomId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const outcome = await withFileLock(deckRoomsFile, async () => {
      const rooms = await readJsonMap<ServerReviewRoomRecord>(deckRoomsFile);
      const room = rooms[roomId];
      if (!room) {
        return { status: 404 as const, error: 'Review Room not found.' };
      }
      if (isRoomExpired(room)) {
        return { status: 410 as const, expired: true, error: 'Review Room link has expired.' };
      }
      const access = await hasValidRoomAccess(req, room);
      if (!access.authorized) {
        return { status: 401 as const, locked: true, error: 'Password required to access this Review Room.' };
      }
      const tier: DeckRoomPermissionTier = room.permissions?.tier || 'edit';
      if (!access.isOwner && tier === 'view') {
        return { status: 403 as const, error: 'Approvals are not permitted on a view-only Review Room.' };
      }

      const mapped =
        req.body?.status === undefined
          ? { status: 'pending' as const, canonicalStatus: 'in_review' as const }
          : mapApprovalStatus(req.body.status);
      if (!mapped) {
        return {
          status: 400 as const,
          error: 'Invalid approval status. Expected draft, in_review, approved, or needs_changes.',
        };
      }

      const actor = String(req.body?.reviewer || req.body?.actor || 'Executive Reviewer').trim().slice(0, 60) || 'Executive Reviewer';
      const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 240) : '';
      const ts = new Date().toISOString();
      const prevLog = room.approvalLog || room.approval?.log || [];
      const nextLog: ServerReviewRoomApprovalLogEntry[] = [
        ...prevLog,
        {
          status: mapped.status,
          canonicalStatus: mapped.canonicalStatus,
          actor,
          ...(note ? { note } : {}),
          ts,
        },
      ].slice(-100);

      room.approvalLog = nextLog;
      room.approval = {
        status: mapped.status,
        canonicalStatus: mapped.canonicalStatus,
        reviewer: actor,
        note,
        updatedAt: ts,
        log: nextLog,
      };
      room.updatedAt = ts;
      rooms[roomId] = room;
      await writeJsonMap(deckRoomsFile, rooms);
      return { status: 200 as const, room };
    });

    if (outcome.status !== 200) {
      res.status(outcome.status).json({
        ok: false,
        ...(outcome.locked ? { locked: true } : {}),
        ...(outcome.expired ? { expired: true } : {}),
        error: outcome.error,
      });
      return;
    }

    const publicRoom = sanitizePublicRoom(outcome.room);
    res.json({ ok: true, approval: publicRoom.approval, approvalLog: publicRoom.approvalLog, room: publicRoom });
  });

  const handleRoomDeckEdit: RequestHandler = async (req, res) => {
    const roomId = String(req.params.roomId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const outcome = await withFileLock(deckRoomsFile, async () => {
      const rooms = await readJsonMap<ServerReviewRoomRecord>(deckRoomsFile);
      const room = rooms[roomId];
      if (!room) {
        return { status: 404 as const, error: 'Review Room not found.' };
      }
      if (isRoomExpired(room)) {
        return { status: 410 as const, expired: true, error: 'Review Room link has expired.' };
      }
      const access = await hasValidRoomAccess(req, room);
      if (!access.authorized) {
        return { status: 401 as const, locked: true, error: 'Password required to access this Review Room.' };
      }
      const tier: DeckRoomPermissionTier = room.permissions?.tier || 'edit';
      if (!access.isOwner && tier !== 'edit') {
        return {
          status: 403 as const,
          error: `Edit permission required to modify deck content (room tier is "${tier}").`,
        };
      }

      if (typeof req.body?.deckTitle === 'string' && req.body.deckTitle.trim()) {
        room.deckTitle = req.body.deckTitle.trim().slice(0, 160);
      }
      if (req.body?.deckState && typeof req.body.deckState === 'object') {
        room.deckState = req.body.deckState as Record<string, unknown>;
      }
      if (req.body?.config && typeof req.body.config === 'object') {
        room.config = { ...room.config, ...(req.body.config as Record<string, unknown>) };
      }
      if (Array.isArray(req.body?.linkedBoards)) {
        room.linkedBoards = req.body.linkedBoards.slice(0, 12);
      }
      room.updatedAt = new Date().toISOString();
      rooms[roomId] = room;
      await writeJsonMap(deckRoomsFile, rooms);
      return { status: 200 as const, room };
    });

    if (outcome.status !== 200) {
      res.status(outcome.status).json({
        ok: false,
        ...(outcome.locked ? { locked: true } : {}),
        ...(outcome.expired ? { expired: true } : {}),
        error: outcome.error,
      });
      return;
    }

    res.json({ ok: true, room: sanitizePublicRoom(outcome.room) });
  };

  app.post('/api/deck-rooms/:roomId/edit', handleRoomDeckEdit);
  app.patch('/api/deck-rooms/:roomId', handleRoomDeckEdit);

  // Persistent Server-Side Deck Revision History (up to 50 revisions per deck)
  const deckRevisionsFile = path.join(dataDir, 'deck-revisions.json');
  interface ServerDeckRevision {
    id: string;
    label: string;
    savedAt: string;
    slideCount: number;
    slides: Array<Record<string, unknown>>;
  }

  app.get('/api/deck-revisions/:deckId', async (req, res) => {
    const deckId = String(req.params.deckId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    if (!deckId) {
      res.status(400).json({ ok: false, error: 'Invalid deckId.' });
      return;
    }
    const all = await readJsonMap<ServerDeckRevision[]>(deckRevisionsFile);
    const list = Array.isArray(all[deckId]) ? all[deckId] : [];
    res.json({ ok: true, revisions: list });
  });

  app.post('/api/deck-revisions/:deckId', async (req, res) => {
    const deckId = String(req.params.deckId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    if (!deckId || !Array.isArray(req.body?.slides)) {
      res.status(400).json({ ok: false, error: 'Invalid revision payload.' });
      return;
    }
    const label = String(req.body?.label || 'Saved revision').trim().slice(0, 80) || 'Saved revision';
    const slides = (req.body.slides as Array<Record<string, unknown>>).slice(0, 120);
    if (slides.length === 0) {
      res.status(400).json({ ok: false, error: 'Revision must contain at least one slide.' });
      return;
    }
    const approxBytes = Buffer.byteLength(JSON.stringify(slides), 'utf8');
    if (approxBytes > 5 * 1024 * 1024) {
      res.status(413).json({ ok: false, error: 'Revision payload exceeds 5 MB limit.' });
      return;
    }
    const revision: ServerDeckRevision = {
      id: `rev_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      label,
      savedAt: new Date().toISOString(),
      slideCount: slides.length,
      slides,
    };
    const nextList = await withFileLock(deckRevisionsFile, async () => {
      const all = await readJsonMap<ServerDeckRevision[]>(deckRevisionsFile);
      const existing = Array.isArray(all[deckId]) ? all[deckId] : [];
      const updated = [revision, ...existing].slice(0, 50);
      all[deckId] = updated;
      await writeJsonMap(deckRevisionsFile, all);
      return updated;
    });
    res.status(201).json({ ok: true, revision, revisions: nextList });
  });

  return {
    getLiveSession: async (sessionId: string) => {
      const sessions = await readJsonMap<ServerDeckLiveSession>(deckLiveFile);
      return sessions[sessionId];
    },
  };
}
