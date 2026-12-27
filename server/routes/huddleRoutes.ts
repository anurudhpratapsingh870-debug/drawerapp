import crypto from 'node:crypto';
import type { Express, RequestHandler } from 'express';
import type { CalqueAuthScope } from '../../packages/contracts/src/index.ts';
import { getStorageAdapter } from '../../packages/storage/src/index.ts';
import { cleanSafeKey } from '../../packages/storage/src/collabStore.ts';
import { getRoomBroadcastBus } from '../services/redisPubSub.ts';

export interface HuddleSessionRecord {
  id: string;
  fileId: string;
  title: string;
  templateId?: string;
  status: 'active' | 'paused' | 'ended';
  privateMode: boolean;
  timerSeconds: number;
  timerEndsAt?: string | null;
  agenda: Array<{ id: string; title: string; minutes: number; done?: boolean }>;
  startedAt: string;
  updatedAt: string;
}

export interface HuddleBreakoutRecord {
  id: string;
  sessionId: string;
  name: string;
  targetSceneId: string;
  participantIds: string[];
  status: 'open' | 'closing' | 'closed';
  createdAt: string;
}

export interface HuddleVoteRecord {
  id: string;
  sessionId: string;
  roundNum: number;
  title: string;
  maxVotesPerUser: number;
  anonymous: boolean;
  status: 'open' | 'revealed' | 'closed';
  ballots: Array<{ voterKey: string; targetElementId: string; weight: number }>;
  createdAt: string;
}

export interface HuddlePollRecord {
  id: string;
  sessionId: string;
  question: string;
  options: Array<{ id: string; label: string }>;
  allowMultiple: boolean;
  anonymous: boolean;
  status: 'open' | 'closed';
  responses: Array<{ voterKey: string; optionIds: string[] }>;
  createdAt: string;
}

export interface TalktrackRecord {
  id: string;
  fileId: string;
  title: string;
  mediaStorageKey: string;
  mimeType: string;
  durationSec: number;
  frameMarkers: Array<{ frameId: string; timeSec: number; label: string }>;
  aiSummary: string | null;
  createdAt: string;
}

export interface ActionItemRecord {
  id: string;
  fileId: string;
  sourceElementId?: string;
  title: string;
  assigneeLabel?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'done';
  externalProvider?: 'plan' | 'linear' | 'jira' | 'github' | 'clickup';
  externalKey?: string;
  externalUrl?: string;
  syncStatus: 'local' | 'synced' | 'pending' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export interface HuddleRoutesDeps {
  dataDir: string;
  requireAuth: (minScope?: CalqueAuthScope) => RequestHandler;
}

function safeStr(v: unknown, maxLen: number, fallback = ''): string {
  return typeof v === 'string' ? v.trim().slice(0, maxLen) : fallback;
}

/** Deterministic keyword-based semantic sticky clustering (works 100% offline). */
export function clusterStickiesDeterministically(
  stickies: Array<{ id: string; text: string; color?: string }>
): Array<{ theme: string; stickyIds: string[]; count: number }> {
  const buckets = new Map<string, string[]>();
  const RULES: Array<[string, RegExp]> = [
    ['Performance & Speed', /\b(slow|latency|perf|speed|fast|load|timeout|cache|memory|cpu)\b/i],
    ['Reliability & Bugs', /\b(bug|crash|error|fail|broken|outage|incident|fix|flaky)\b/i],
    ['UX & Design', /\b(ui|ux|design|layout|mobile|color|font|button|onboarding|copy)\b/i],
    ['Process & Collaboration', /\b(meeting|review|retro|sprint|sync|docs|process|owner|handoff)\b/i],
    ['Security & Infra', /\b(auth|oauth|token|security|rbac|deploy|docker|ci|db|postgres|backup)\b/i],
  ];
  for (const s of stickies) {
    const matched = RULES.find(([, re]) => re.test(s.text))?.[0] || 'General Ideas';
    const arr = buckets.get(matched) || [];
    arr.push(s.id);
    buckets.set(matched, arr);
  }
  return Array.from(buckets.entries())
    .map(([theme, stickyIds]) => ({ theme, stickyIds, count: stickyIds.length }))
    .sort((a, b) => b.count - a.count);
}

/** Deterministic retro/workshop summarizer -> decisions, risks, and action items. */
export function summarizeWorkshopStickies(
  stickies: Array<{ id: string; text: string }>
): { decisions: string[]; risks: string[]; actionItems: string[]; summaryMarkdown: string } {
  const decisions: string[] = [];
  const risks: string[] = [];
  const actionItems: string[] = [];
  for (const s of stickies) {
    const t = s.text.trim();
    if (!t) continue;
    if (/\b(decid|agree|ship|adopt|choose|approved)\b/i.test(t)) decisions.push(t);
    else if (/\b(risk|block|concern|worry|debt|fail|outage)\b/i.test(t)) risks.push(t);
    else if (/\b(todo|action|owner|will|should|follow[- ]up|fix|build|add)\b/i.test(t)) actionItems.push(t);
  }
  const summaryMarkdown = [
    `### Huddle Summary (${stickies.length} stickies analyzed)`,
    '',
    `**Decisions (${decisions.length})**`,
    ...(decisions.length ? decisions.map((d) => `- ${d}`) : ['- _None tagged yet_']),
    '',
    `**Risks & Blockers (${risks.length})**`,
    ...(risks.length ? risks.map((r) => `- ${r}`) : ['- _None identified_']),
    '',
    `**Action Items (${actionItems.length})**`,
    ...(actionItems.length ? actionItems.map((a) => `- [ ] ${a}`) : ['- _None extracted yet_']),
  ].join('\n');
  return { decisions, risks, actionItems, summaryMarkdown };
}

export function computeVoteTallies(vote: HuddleVoteRecord): Array<{ targetElementId: string; totalVotes: number }> {
  const map = new Map<string, number>();
  for (const b of vote.ballots) {
    map.set(b.targetElementId, (map.get(b.targetElementId) || 0) + b.weight);
  }
  return Array.from(map.entries())
    .map(([targetElementId, totalVotes]) => ({ targetElementId, totalVotes }))
    .sort((a, b) => b.totalVotes - a.totalVotes);
}

function safeCsvCell(raw: unknown): string {
  let s = String(raw ?? '').replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function registerHuddleRoutes(app: Express, deps: HuddleRoutesDeps): void {
  const { dataDir, requireAuth } = deps;
  const storage = getStorageAdapter({ dataDir });
  const bus = getRoomBroadcastBus();

  // --- Sessions (Agenda, Private Mode, Synced Timer) ---
  // --- Sessions (Full CRUD: List, Get, Create, Patch) ---
  app.get('/api/huddle/sessions/:id', requireAuth('read'), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ''), 64);
    const session = storage.get<HuddleSessionRecord>('huddle_sessions', id);
    if (!session) {
      res.status(404).json({ ok: false, error: 'Session not found.' });
      return;
    }
    const breakouts = storage.list<HuddleBreakoutRecord>('huddle_breakouts').map((r) => r.value).filter((b) => b.sessionId === id);
    const votes = storage.list<HuddleVoteRecord>('huddle_votes').map((r) => r.value).filter((v) => v.sessionId === id);
    const polls = storage.list<HuddlePollRecord>('huddle_polls').map((r) => r.value).filter((p) => p.sessionId === id);
    res.json({ ok: true, session, breakouts, votes, polls });
  });

  app.patch('/api/huddle/sessions/:id', requireAuth('read-write'), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ''), 64);
    const existing = storage.get<HuddleSessionRecord>('huddle_sessions', id);
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Session not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const status = body.status === 'active' || body.status === 'paused' || body.status === 'ended' ? body.status : existing.status;
    const updated: HuddleSessionRecord = {
      ...existing,
      title: body.title !== undefined ? safeStr(body.title, 160, existing.title) : existing.title,
      status,
      privateMode: typeof body.privateMode === 'boolean' ? body.privateMode : existing.privateMode,
      timerSeconds: Number.isFinite(Number(body.timerSeconds)) ? Math.max(0, Math.min(7200, Math.floor(Number(body.timerSeconds)))) : existing.timerSeconds,
      agenda: Array.isArray(body.agenda) ? (body.agenda.slice(0, 40) as HuddleSessionRecord['agenda']) : existing.agenda,
      updatedAt: new Date().toISOString(),
    };
    storage.set('huddle_sessions', id, updated);
    bus.publish(updated.fileId, { type: 'session_updated', session: updated });
    res.json({ ok: true, session: updated });
  });

  app.get('/api/huddle/sessions', requireAuth('read'), (_req, res) => {
    const sessions = storage.list<HuddleSessionRecord>('huddle_sessions').map((r) => r.value);
    res.json({ ok: true, sessions });
  });

  app.post('/api/huddle/sessions', requireAuth('read-write'), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const title = safeStr(body.title, 160) || 'Untitled Huddle';
    const fileId = cleanSafeKey(safeStr(body.fileId, 120) || `ws_${crypto.randomBytes(4).toString('hex')}`);
    const now = new Date().toISOString();
    const rec: HuddleSessionRecord = {
      id: `hs_${crypto.randomBytes(6).toString('hex')}`,
      fileId,
      title,
      templateId: safeStr(body.templateId, 80) || undefined,
      status: 'active',
      privateMode: Boolean(body.privateMode),
      timerSeconds: Math.max(30, Math.min(7200, Number(body.timerSeconds) || 300)),
      timerEndsAt: null,
      agenda: Array.isArray(body.agenda) ? (body.agenda as HuddleSessionRecord['agenda']).slice(0, 30) : [],
      startedAt: now,
      updatedAt: now,
    };
    storage.set('huddle_sessions', rec.id, rec);
    res.status(201).json({ ok: true, session: rec });
  });

  app.patch('/api/huddle/sessions/:id', requireAuth('read-write'), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ''), 64);
    const prev = storage.get<HuddleSessionRecord>('huddle_sessions', id);
    if (!prev) {
      res.status(404).json({ ok: false, error: 'Session not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const updated: HuddleSessionRecord = {
      ...prev,
      title: body.title !== undefined ? safeStr(body.title, 160, prev.title) : prev.title,
      status: body.status === 'paused' || body.status === 'ended' ? body.status : prev.status,
      privateMode: typeof body.privateMode === 'boolean' ? body.privateMode : prev.privateMode,
      timerSeconds: Number.isFinite(Number(body.timerSeconds)) ? Math.max(0, Number(body.timerSeconds)) : prev.timerSeconds,
      timerEndsAt: body.timerEndsAt === null ? null : typeof body.timerEndsAt === 'string' ? body.timerEndsAt : prev.timerEndsAt,
      agenda: Array.isArray(body.agenda) ? (body.agenda as HuddleSessionRecord['agenda']).slice(0, 30) : prev.agenda,
      updatedAt: new Date().toISOString(),
    };
    storage.set('huddle_sessions', id, updated);
    bus.publish(updated.fileId, { type: 'session_updated', session: updated });
    res.json({ ok: true, session: updated });
  });

  // --- Breakout Rooms ---
  app.post('/api/huddle/sessions/:id/breakouts', requireAuth('read-write'), (req, res) => {
    const sessionId = cleanSafeKey(String(req.params.id || ''), 64);
    if (!storage.get<HuddleSessionRecord>('huddle_sessions', sessionId)) {
      res.status(404).json({ ok: false, error: 'Session not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rec: HuddleBreakoutRecord = {
      id: `brk_${crypto.randomBytes(6).toString('hex')}`,
      sessionId,
      name: safeStr(body.name, 100) || 'Breakout Room',
      targetSceneId: cleanSafeKey(safeStr(body.targetSceneId, 120) || `brk_scene_${crypto.randomBytes(4).toString('hex')}`),
      participantIds: Array.isArray(body.participantIds) ? body.participantIds.map((x) => safeStr(x, 80)).filter(Boolean) : [],
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    storage.set('huddle_breakouts', rec.id, rec);
    res.status(201).json({ ok: true, breakout: rec });
  });

  // --- Dot Voting (Server-enforced anti-double-vote & vote budget!) ---
  app.post('/api/huddle/sessions/:id/votes', requireAuth('read-write'), (req, res) => {
    const sessionId = cleanSafeKey(String(req.params.id || ''), 64);
    if (!storage.get<HuddleSessionRecord>('huddle_sessions', sessionId)) {
      res.status(404).json({ ok: false, error: 'Session not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rec: HuddleVoteRecord = {
      id: `vote_${crypto.randomBytes(6).toString('hex')}`,
      sessionId,
      roundNum: Number.isFinite(Number(body.roundNum)) ? Number(body.roundNum) : 1,
      title: safeStr(body.title, 120) || 'Priority Vote',
      maxVotesPerUser: Math.max(1, Math.min(50, Number(body.maxVotesPerUser) || 3)),
      anonymous: body.anonymous !== false,
      status: 'open',
      ballots: [],
      createdAt: new Date().toISOString(),
    };
    storage.set('huddle_votes', rec.id, rec);
    res.status(201).json({ ok: true, vote: { ...rec, tallies: [] } });
  });

  app.post('/api/huddle/votes/:vid/ballot', requireAuth('read-write'), (req, res) => {
    const vid = cleanSafeKey(String(req.params.vid || ''), 64);
    const vote = storage.get<HuddleVoteRecord>('huddle_votes', vid);
    if (!vote) {
      res.status(404).json({ ok: false, error: 'Voting round not found.' });
      return;
    }
    if (vote.status !== 'open') {
      res.status(409).json({ ok: false, error: 'Voting round is closed.' });
      return;
    }
    const parentSession = storage.get<HuddleSessionRecord>('huddle_sessions', vote.sessionId);
    if (parentSession && parentSession.status === 'ended') {
      res.status(409).json({ ok: false, error: 'Session has already ended.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const voterKey = safeStr(body.voterKey, 80);
    const targetElementId = safeStr(body.targetElementId, 120);
    if (!voterKey || !targetElementId) {
      res.status(400).json({ ok: false, error: 'voterKey and targetElementId are required.' });
      return;
    }
    const weight = Math.max(1, Math.min(10, Math.floor(Number(body.weight) || 1)));
    const usedByVoter = vote.ballots
      .filter((b) => b.voterKey === voterKey)
      .reduce((sum, b) => sum + b.weight, 0);
    if (usedByVoter + weight > vote.maxVotesPerUser) {
      res.status(409).json({
        ok: false,
        error: `Vote limit exceeded (${vote.maxVotesPerUser} max per participant).`,
      });
      return;
    }
    const dupIdx = vote.ballots.findIndex((b) => b.voterKey === voterKey && b.targetElementId === targetElementId);
    if (dupIdx >= 0) {
      res.status(409).json({ ok: false, error: 'Already voted for this item in this round.' });
      return;
    }
    vote.ballots.push({ voterKey, targetElementId, weight });
    storage.set('huddle_votes', vid, vote);
    res.json({ ok: true, remainingVotes: vote.maxVotesPerUser - (usedByVoter + weight), ballotCount: vote.ballots.length });
  });

  app.post('/api/huddle/votes/:vid/reveal', requireAuth('read-write'), (req, res) => {
    const vid = cleanSafeKey(String(req.params.vid || ''), 64);
    const vote = storage.get<HuddleVoteRecord>('huddle_votes', vid);
    if (!vote) {
      res.status(404).json({ ok: false, error: 'Voting round not found.' });
      return;
    }
    vote.status = 'revealed';
    storage.set('huddle_votes', vid, vote);
    res.json({ ok: true, status: 'revealed', tallies: computeVoteTallies(vote) });
  });

  app.get('/api/huddle/votes/:vid/export', requireAuth('read'), (req, res) => {
    const vid = cleanSafeKey(String(req.params.vid || ''), 64);
    const vote = storage.get<HuddleVoteRecord>('huddle_votes', vid);
    if (!vote) {
      res.status(404).json({ ok: false, error: 'Voting round not found.' });
      return;
    }
    const tallies = computeVoteTallies(vote);
    const csv = [
      'target_element_id,total_votes',
      ...tallies.map((t) => `${safeCsvCell(t.targetElementId)},${t.totalVotes}`),
    ].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="vote-${vid}.csv"`);
    res.send(csv);
  });

  // --- Live Polls ---
  app.post('/api/huddle/sessions/:id/polls', requireAuth('read-write'), (req, res) => {
    const sessionId = cleanSafeKey(String(req.params.id || ''), 64);
    if (!storage.get<HuddleSessionRecord>('huddle_sessions', sessionId)) {
      res.status(404).json({ ok: false, error: 'Session not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const question = safeStr(body.question, 240);
    const rawOpts = Array.isArray(body.options) ? body.options : [];
    const options = rawOpts
      .map((o, idx) => ({ id: `opt_${idx + 1}`, label: safeStr(typeof o === 'string' ? o : (o as { label?: string })?.label, 120) }))
      .filter((o) => o.label);
    if (!question || options.length < 2) {
      res.status(400).json({ ok: false, error: 'question and at least 2 options are required.' });
      return;
    }
    const rec: HuddlePollRecord = {
      id: `poll_${crypto.randomBytes(6).toString('hex')}`,
      sessionId,
      question,
      options,
      allowMultiple: Boolean(body.allowMultiple),
      anonymous: body.anonymous !== false,
      status: 'open',
      responses: [],
      createdAt: new Date().toISOString(),
    };
    storage.set('huddle_polls', rec.id, rec);
    res.status(201).json({ ok: true, poll: rec });
  });

  app.post('/api/huddle/polls/:pid/respond', requireAuth('read-write'), (req, res) => {
    const pid = cleanSafeKey(String(req.params.pid || ''), 64);
    const poll = storage.get<HuddlePollRecord>('huddle_polls', pid);
    if (!poll || poll.status !== 'open') {
      res.status(404).json({ ok: false, error: 'Open poll not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const voterKey = safeStr(body.voterKey, 80);
    const validIds = new Set(poll.options.map((o) => o.id));
    const optionIds = (Array.isArray(body.optionIds) ? body.optionIds : []).map((x) => safeStr(x, 40)).filter((id) => validIds.has(id));
    if (!voterKey || optionIds.length === 0) {
      res.status(400).json({ ok: false, error: 'voterKey and valid optionIds are required.' });
      return;
    }
    const nextIds = poll.allowMultiple ? optionIds : [optionIds[0]];
    poll.responses = [...poll.responses.filter((r) => r.voterKey !== voterKey), { voterKey, optionIds: nextIds }];
    storage.set('huddle_polls', pid, poll);
    const counts = Object.fromEntries(poll.options.map((o) => [o.id, poll.responses.filter((r) => r.optionIds.includes(o.id)).length]));
    res.json({ ok: true, totalResponses: poll.responses.length, counts });
  });

  // --- Async Talktracks ---
  app.get('/api/huddle/talktracks', requireAuth('read'), (req, res) => {
    const fileId = safeStr(req.query.fileId, 120);
    const items = storage
      .list<TalktrackRecord>('talktracks')
      .map((r) => r.value)
      .filter((t) => (!fileId ? true : t.fileId === fileId));
    res.json({ ok: true, talktracks: items });
  });

  app.post('/api/huddle/talktracks', requireAuth('read-write'), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const fileId = cleanSafeKey(safeStr(body.fileId, 120));
    const mediaStorageKey = safeStr(body.mediaStorageKey, 160);
    if (!fileId || !mediaStorageKey) {
      res.status(400).json({ ok: false, error: 'fileId and mediaStorageKey are required.' });
      return;
    }
    const rec: TalktrackRecord = {
      id: `tt_${crypto.randomBytes(6).toString('hex')}`,
      fileId,
      title: safeStr(body.title, 160) || 'Board Walkthrough',
      mediaStorageKey,
      mimeType: safeStr(body.mimeType, 80) || 'audio/webm',
      durationSec: Math.max(0, Math.round(Number(body.durationSec) || 0)),
      frameMarkers: Array.isArray(body.frameMarkers) ? (body.frameMarkers as TalktrackRecord['frameMarkers']).slice(0, 60) : [],
      aiSummary: null,
      createdAt: new Date().toISOString(),
    };
    storage.set('talktracks', rec.id, rec);
    res.status(201).json({ ok: true, talktrack: rec });
  });

  app.post('/api/huddle/talktracks/:id/transcribe', requireAuth('read-write'), (_req, res) => {
    if (!process.env.GEMINI_API_KEY && !process.env.OPENAI_API_KEY) {
      res.status(503).json({
        ok: false,
        code: 'AI_NOT_CONFIGURED',
        error: 'Set GEMINI_API_KEY or OPENAI_API_KEY to transcribe Talktrack audio.',
      });
      return;
    }
    res.status(501).json({ ok: false, error: 'Wire live transcription worker via configured AI key.' });
  });

  app.delete('/api/huddle/talktracks/:id', requireAuth('read-write'), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ''), 64);
    if (!storage.delete('talktracks', id)) {
      res.status(404).json({ ok: false, error: 'Talktrack not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Deterministic AI Facilitator (Semantic Clustering + Summarizer) ---
  app.post('/api/huddle/ai/cluster', requireAuth('read-write'), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const stickies = Array.isArray(body.stickies)
      ? (body.stickies as Array<{ id: string; text: string; color?: string }>)
      : [];
    res.json({ ok: true, provider: 'deterministic', clusters: clusterStickiesDeterministically(stickies) });
  });

  app.post('/api/huddle/ai/summarize', requireAuth('read-write'), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const stickies = Array.isArray(body.stickies) ? (body.stickies as Array<{ id: string; text: string }>) : [];
    res.json({ ok: true, provider: 'deterministic', ...summarizeWorkshopStickies(stickies) });
  });

  // --- Extracted Action Items & External Task Push (Honest 401 when unconfigured!) ---
  app.get('/api/huddle/action-items', requireAuth('read'), (req, res) => {
    const fileId = safeStr(req.query.fileId, 120);
    const items = storage
      .list<ActionItemRecord>('action_items')
      .map((r) => r.value)
      .filter((it) => (!fileId ? true : it.fileId === fileId));
    res.json({ ok: true, items });
  });

  app.post('/api/huddle/action-items', requireAuth('read-write'), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const fileId = cleanSafeKey(safeStr(body.fileId, 120) || 'default');
    const title = safeStr(body.title, 200);
    if (!title) {
      res.status(400).json({ ok: false, error: 'Action item title is required.' });
      return;
    }
    const now = new Date().toISOString();
    const rec: ActionItemRecord = {
      id: `act_${crypto.randomBytes(6).toString('hex')}`,
      fileId,
      sourceElementId: safeStr(body.sourceElementId, 120) || undefined,
      title,
      assigneeLabel: safeStr(body.assigneeLabel, 80) || undefined,
      priority: body.priority === 'low' || body.priority === 'high' || body.priority === 'urgent' ? body.priority : 'medium',
      status: 'open',
      syncStatus: 'local',
      createdAt: now,
      updatedAt: now,
    };
    storage.set('action_items', rec.id, rec);
    res.status(201).json({ ok: true, item: rec });
  });

  app.patch('/api/huddle/action-items/:id', requireAuth('read-write'), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ''), 64);
    const item = storage.get<ActionItemRecord>('action_items', id);
    if (!item) {
      res.status(404).json({ ok: false, error: 'Action item not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const updated: ActionItemRecord = {
      ...item,
      title: body.title !== undefined ? safeStr(body.title, 200, item.title) : item.title,
      assigneeLabel: body.assigneeLabel !== undefined ? safeStr(body.assigneeLabel, 80) || undefined : item.assigneeLabel,
      priority: body.priority === 'low' || body.priority === 'medium' || body.priority === 'high' || body.priority === 'urgent' ? body.priority : item.priority,
      status: body.status === 'open' || body.status === 'in_progress' || body.status === 'done' ? body.status : item.status,
      updatedAt: new Date().toISOString(),
    };
    storage.set('action_items', id, updated);
    res.json({ ok: true, item: updated });
  });

  app.delete('/api/huddle/action-items/:id', requireAuth('read-write'), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ''), 64);
    if (!storage.delete('action_items', id)) {
      res.status(404).json({ ok: false, error: 'Action item not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/huddle/action-items/:id/push', requireAuth('read-write'), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ''), 64);
    const item = storage.get<ActionItemRecord>('action_items', id);
    if (!item) {
      res.status(404).json({ ok: false, error: 'Action item not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const provider = safeStr(body.provider, 20);
    if (provider === 'plan') {
      const updated: ActionItemRecord = {
        ...item,
        externalProvider: 'plan',
        externalKey: `PLAN-${id.slice(-4).toUpperCase()}`,
        externalUrl: `/app/plan?create=${encodeURIComponent(item.title)}`,
        syncStatus: 'synced',
        updatedAt: new Date().toISOString(),
      };
      storage.set('action_items', id, updated);
      res.json({ ok: true, item: updated });
      return;
    }
    if (provider === 'github' && !process.env.GITHUB_APP_TOKEN) {
      res.status(401).json({ ok: false, code: 'GITHUB_NOT_CONNECTED', error: 'Set GITHUB_APP_TOKEN to push issues to GitHub.' });
      return;
    }
    if (provider === 'linear' && !process.env.LINEAR_CLIENT_ID) {
      res.status(401).json({ ok: false, code: 'LINEAR_NOT_CONNECTED', error: 'Configure LINEAR_CLIENT_ID/SECRET to push issues to Linear.' });
      return;
    }
    if (provider === 'jira' && !process.env.JIRA_CLIENT_ID) {
      res.status(401).json({ ok: false, code: 'JIRA_NOT_CONNECTED', error: 'Configure JIRA_CLIENT_ID/SECRET to push issues to Jira.' });
      return;
    }
    res.status(400).json({ ok: false, error: 'Unsupported external provider (use plan, linear, jira, or github).' });
  });
}
