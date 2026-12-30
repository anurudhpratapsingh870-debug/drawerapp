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

  interface ServerReviewRoomComment {
    id: string;
    slideId: string;
    slideIdx?: number;
    author: string;
    text: string;
    xPct?: number;
    yPct?: number;
    resolved?: boolean;
    createdAt: string;
  }

  interface ServerReviewRoomRecord {
    roomId: string;
    deckSceneId: string;
    deckTitle: string;
    config: Record<string, unknown>;
    deckState: Record<string, unknown>;
    linkedBoards: Array<Record<string, unknown>>;
    comments?: ServerReviewRoomComment[];
    approval?: {
      status: 'pending' | 'approved' | 'changes_requested';
      reviewer?: string;
      note?: string;
      updatedAt: string;
    };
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
  app.post('/api/deck-rooms', async (req, res) => {
    try {
      const rooms = await readJsonMap<ServerReviewRoomRecord>(deckRoomsFile);
      const roomId = String(req.body?.roomId || `room_${Date.now().toString(36)}`)
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 64);
      const existing = rooms[roomId];
      const record: ServerReviewRoomRecord = {
        roomId,
        deckSceneId: String(req.body?.deckSceneId || '').slice(0, 100),
        deckTitle: String(req.body?.deckTitle || 'Executive Review Room').slice(0, 160),
        config: (req.body?.config && typeof req.body.config === 'object' ? req.body.config : {}) as Record<string, unknown>,
        deckState: (req.body?.deckState && typeof req.body.deckState === 'object' ? req.body.deckState : {}) as Record<string, unknown>,
        linkedBoards: Array.isArray(req.body?.linkedBoards) ? req.body.linkedBoards.slice(0, 12) : [],
        comments: existing?.comments || [],
        approval: existing?.approval || { status: 'pending', updatedAt: new Date().toISOString() },
        updatedAt: new Date().toISOString(),
      };
      rooms[roomId] = record;
      await writeJsonMap(deckRoomsFile, rooms);
      res.status(201).json({ ok: true, room: record });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to publish review room.' });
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
    res.json({
      ok: true,
      room: {
        ...found,
        comments: found.comments || [],
        approval: found.approval || { status: 'pending', updatedAt: found.updatedAt },
      },
    });
  });

  app.post('/api/deck-rooms/:roomId/comment', async (req, res) => {
    const roomId = String(req.params.roomId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const rooms = await readJsonMap<ServerReviewRoomRecord>(deckRoomsFile);
    const room = rooms[roomId];
    if (!room) {
      res.status(404).json({ ok: false, error: 'Review Room not found.' });
      return;
    }
    room.comments = room.comments || [];
    if (req.body?.action === 'toggle-resolve' && typeof req.body?.commentId === 'string') {
      room.comments = room.comments.map((c) =>
        c.id === req.body.commentId ? { ...c, resolved: !c.resolved } : c
      );
    } else {
      const text = String(req.body?.text || '').trim().slice(0, 400);
      if (!text) {
        res.status(400).json({ ok: false, error: 'Comment text is required.' });
        return;
      }
      const nextComment: ServerReviewRoomComment = {
        id: `rmc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        slideId: String(req.body?.slideId || 'slide_1').slice(0, 64),
        slideIdx: Number.isFinite(Number(req.body?.slideIdx)) ? Number(req.body.slideIdx) : undefined,
        author: String(req.body?.author || 'Stakeholder').trim().slice(0, 60) || 'Stakeholder',
        text,
        xPct: Number.isFinite(Number(req.body?.xPct)) ? Math.max(4, Math.min(96, Number(req.body.xPct))) : undefined,
        yPct: Number.isFinite(Number(req.body?.yPct)) ? Math.max(6, Math.min(94, Number(req.body.yPct))) : undefined,
        resolved: false,
        createdAt: new Date().toISOString(),
      };
      room.comments = [...room.comments, nextComment].slice(-120);
    }
    room.updatedAt = new Date().toISOString();
    rooms[roomId] = room;
    await writeJsonMap(deckRoomsFile, rooms);
    res.json({ ok: true, room });
  });

  app.post('/api/deck-rooms/:roomId/approval', async (req, res) => {
    const roomId = String(req.params.roomId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const rooms = await readJsonMap<ServerReviewRoomRecord>(deckRoomsFile);
    const room = rooms[roomId];
    if (!room) {
      res.status(404).json({ ok: false, error: 'Review Room not found.' });
      return;
    }
    const status =
      req.body?.status === 'approved' || req.body?.status === 'changes_requested'
        ? req.body.status
        : 'pending';
    room.approval = {
      status,
      reviewer: String(req.body?.reviewer || 'Executive Reviewer').trim().slice(0, 60) || 'Executive Reviewer',
      note: typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 240) : '',
      updatedAt: new Date().toISOString(),
    };
    room.updatedAt = new Date().toISOString();
    rooms[roomId] = room;
    await writeJsonMap(deckRoomsFile, rooms);
    res.json({ ok: true, room });
  });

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
