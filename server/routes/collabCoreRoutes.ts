import crypto from 'node:crypto';
import type { Express, RequestHandler } from 'express';
import type { CalqueAuthScope } from '../../packages/contracts/src/index.ts';
import { getStorageAdapter } from '../../packages/storage/src/index.ts';
import {
  cleanSafeKey,
  computeBoardVersionDiff,
  getYjsRoomSnapshot,
  saveBoardVersion,
  type StoredBoardCollection,
  type StoredBoardComment,
  type StoredBoardVersion,
} from '../../packages/storage/src/collabStore.ts';
import {
  evaluateSharePassAccess,
  generateSharePass,
  hashShareToken,
  type SharePassRecord,
  type SharePassRole,
} from '../../packages/auth-sync/src/sharePass.ts';
import { readMediaObject, saveMediaObject } from '../services/mediaStore.ts';
import { getRoomBroadcastBus } from '../services/redisPubSub.ts';

export interface CollabCoreRoutesDeps {
  appId: string;
  dataDir: string;
  requireAuth: (minScope?: CalqueAuthScope) => RequestHandler;
}

function safeStr(v: unknown, maxLen: number, fallback = ''): string {
  return typeof v === 'string' ? v.trim().slice(0, maxLen) : fallback;
}

/**
 * Shared multiplayer, version history, collections, paid share passes, comments,
 * media upload/serve, and readiness routes mounted by BOTH `apps/sketch` (Trace+)
 * and `apps/workshop` (Huddle+). Zero `src/` imports (passes `check:boundaries`).
 */
export function registerCollabCoreRoutes(app: Express, deps: CollabCoreRoutesDeps): void {
  const { appId, dataDir, requireAuth } = deps;
  const storage = getStorageAdapter({ dataDir });
  const bus = getRoomBroadcastBus();

  // Readiness probe verifying storage + room bus
  app.get('/api/ready', (_req, res) => {
    try {
      storage.set('_health', `ready_${appId}`, { ts: Date.now() });
      res.json({
        ok: true,
        ready: true,
        service: appId,
        storageEngine: storage.engine,
        pubsubMode: bus.mode,
        redisConfigured: Boolean(process.env.REDIS_URL),
        s3Configured: Boolean(process.env.S3_ENDPOINT && process.env.S3_BUCKET),
        turnConfigured: Boolean(process.env.TURN_URLS),
      });
    } catch (err) {
      res.status(503).json({
        ok: false,
        ready: false,
        error: err instanceof Error ? err.message : 'Storage unavailable',
      });
    }
  });

  // --- Yjs Snapshot Metadata (read-only status; writes via WS or dedicated endpoint) ---
  app.get('/api/rooms/:roomId/snapshot', requireAuth('read'), (req, res) => {
    const snap = getYjsRoomSnapshot(storage, String(req.params.roomId || ''));
    if (!snap) {
      res.json({ ok: true, exists: false, snapshot: null });
      return;
    }
    res.json({ ok: true, exists: true, snapshot: snap });
  });

  // --- Collections (Trace+ / Huddle+ named folders) ---
  app.get('/api/collections', requireAuth('read'), (_req, res) => {
    const rows = storage.list<StoredBoardCollection>('board_collections');
    const items = rows
      .map((r) => r.value)
      .filter((c) => c.appId === appId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    res.json({ ok: true, collections: items });
  });

  app.post('/api/collections', requireAuth('read-write'), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const name = safeStr(body.name, 100);
    if (!name) {
      res.status(400).json({ ok: false, error: 'Collection name is required.' });
      return;
    }
    const now = new Date().toISOString();
    const rec: StoredBoardCollection = {
      id: `col_${crypto.randomBytes(6).toString('hex')}`,
      appId,
      name,
      icon: safeStr(body.icon, 40) || undefined,
      sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : 0,
      isPrivate: Boolean(body.isPrivate),
      createdAt: now,
      updatedAt: now,
    };
    storage.set('board_collections', rec.id, rec);
    res.status(201).json({ ok: true, collection: rec });
  });

  app.patch('/api/collections/:id', requireAuth('read-write'), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ''), 64);
    const existing = storage.get<StoredBoardCollection>('board_collections', id);
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Collection not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const updated: StoredBoardCollection = {
      ...existing,
      name: body.name !== undefined ? safeStr(body.name, 100, existing.name) : existing.name,
      icon: body.icon !== undefined ? safeStr(body.icon, 40) : existing.icon,
      isPrivate: typeof body.isPrivate === 'boolean' ? body.isPrivate : existing.isPrivate,
      sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : existing.sortOrder,
      updatedAt: new Date().toISOString(),
    };
    storage.set('board_collections', id, updated);
    res.json({ ok: true, collection: updated });
  });

  app.delete('/api/collections/:id', requireAuth('read-write'), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ''), 64);
    if (!storage.delete('board_collections', id)) {
      res.status(404).json({ ok: false, error: 'Collection not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Immutable Board Versions & Diff API ---
  app.get('/api/boards/:fileId/versions', requireAuth('read'), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ''));
    const list = storage.get<StoredBoardVersion[]>('board_versions', fileId) || [];
    res.json({
      ok: true,
      fileId,
      versions: list.map(({ elements: _e, ...meta }) => meta),
    });
  });

  app.post('/api/boards/:fileId/versions', requireAuth('read-write'), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ''));
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const elements = Array.isArray(body.elements) ? (body.elements as Array<Record<string, unknown>>) : [];
    const created = saveBoardVersion(storage, {
      fileId,
      label: safeStr(body.label, 120) || 'Checkpoint',
      authorLabel: safeStr(body.author, 80) || 'User',
      elements,
    });
    const { elements: _e, ...meta } = created;
    res.status(201).json({ ok: true, version: meta });
  });

  app.get('/api/boards/:fileId/versions/:versionId', requireAuth('read'), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ''));
    const vid = cleanSafeKey(String(req.params.versionId || ''), 64);
    const list = storage.get<StoredBoardVersion[]>('board_versions', fileId) || [];
    const found = list.find((v) => v.id === vid);
    if (!found) {
      res.status(404).json({ ok: false, error: 'Version not found.' });
      return;
    }
    res.json({ ok: true, version: found });
  });

  app.get('/api/boards/:fileId/versions/:fromId/diff/:toId', requireAuth('read'), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ''));
    const list = storage.get<StoredBoardVersion[]>('board_versions', fileId) || [];
    const fromVer = list.find((v) => v.id === String(req.params.fromId || ''));
    const toVer = list.find((v) => v.id === String(req.params.toId || ''));
    if (!fromVer || !toVer) {
      res.status(404).json({ ok: false, error: 'One or both versions not found.' });
      return;
    }
    res.json({ ok: true, ...computeBoardVersionDiff(fromVer, toVer) });
  });

  app.delete('/api/boards/:fileId/versions/:versionId', requireAuth('read-write'), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ''));
    const vid = cleanSafeKey(String(req.params.versionId || ''), 64);
    const list = storage.get<StoredBoardVersion[]>('board_versions', fileId) || [];
    const next = list.filter((v) => v.id !== vid);
    if (next.length === list.length) {
      res.status(404).json({ ok: false, error: 'Version not found.' });
      return;
    }
    storage.set('board_versions', fileId, next);
    res.json({ ok: true });
  });

  // --- Paid Share Passes (password, domain allowlist, expiry, maxUses) ---
  app.get('/api/share-passes/:fileId', requireAuth('read'), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ''));
    const includeRevoked = req.query.includeRevoked === '1';
    const rows = storage.list<SharePassRecord>('share_passes');
    const passes = rows
      .map((r) => r.value)
      .filter((p) => p.fileId === fileId && (includeRevoked || !p.revokedAt))
      .map(({ tokenHash: _th, passwordHash: _ph, ...safe }) => ({
        ...safe,
        hasPassword: Boolean(_ph),
      }));
    res.json({ ok: true, passes });
  });

  app.post('/api/share-passes', requireAuth('read-write'), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const fileId = cleanSafeKey(safeStr(body.fileId, 120));
    if (!fileId) {
      res.status(400).json({ ok: false, error: 'fileId is required.' });
      return;
    }
    const roleRaw = safeStr(body.role, 20) as SharePassRole;
    const { record, plaintextToken } = generateSharePass({
      fileId,
      role: roleRaw,
      password: typeof body.password === 'string' ? body.password : undefined,
      allowedDomains: Array.isArray(body.allowedDomains) ? (body.allowedDomains as string[]) : [],
      expiresInHours: typeof body.expiresInHours === 'number' ? body.expiresInHours : undefined,
      maxUses: typeof body.maxUses === 'number' ? body.maxUses : undefined,
    });
    storage.set('share_passes', record.id, record);
    const { tokenHash: _th, passwordHash: _ph, ...safe } = record;
    res.status(201).json({
      ok: true,
      pass: { ...safe, hasPassword: Boolean(_ph) },
      token: plaintextToken,
    });
  });

  app.post('/api/share-passes/verify', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawToken = safeStr(body.token, 200);
    if (!rawToken) {
      res.status(400).json({ ok: false, error: 'Share pass token is required.' });
      return;
    }
    const targetHashBuf = Buffer.from(hashShareToken(rawToken), 'hex');
    const hit = storage.list<SharePassRecord>('share_passes').find((r) => {
      if (!r.value.tokenHash || r.value.tokenHash.length !== targetHashBuf.length * 2) return false;
      try {
        return crypto.timingSafeEqual(Buffer.from(r.value.tokenHash, 'hex'), targetHashBuf);
      } catch {
        return false;
      }
    });
    if (!hit) {
      res.status(404).json({ ok: false, error: 'Share pass not found.' });
      return;
    }
    const outcome = evaluateSharePassAccess(hit.value, {
      password: typeof body.password === 'string' ? body.password : undefined,
      email: typeof body.email === 'string' ? body.email : undefined,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ ok: false, error: outcome.reason });
      return;
    }
    const updated = { ...hit.value, usesCount: hit.value.usesCount + 1 };
    storage.set('share_passes', updated.id, updated);
    res.json({ ok: true, fileId: updated.fileId, role: outcome.role });
  });

  app.delete('/api/share-passes/:id', requireAuth('read-write'), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ''), 64);
    const found = storage.get<SharePassRecord>('share_passes', id);
    if (!found) {
      res.status(404).json({ ok: false, error: 'Share pass not found.' });
      return;
    }
    storage.set('share_passes', id, { ...found, revokedAt: new Date().toISOString() });
    res.json({ ok: true });
  });

  // --- Board Comments ---
  app.get('/api/boards/:fileId/comments', requireAuth('read'), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ''));
    const list = storage.get<StoredBoardComment[]>('board_comments', fileId) || [];
    res.json({ ok: true, comments: list });
  });

  app.post('/api/boards/:fileId/comments', requireAuth('read-write'), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ''));
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const text = safeStr(body.body, 4000);
    if (!text) {
      res.status(400).json({ ok: false, error: 'Comment body is required.' });
      return;
    }
    const now = new Date().toISOString();
    const rec: StoredBoardComment = {
      id: `cmt_${crypto.randomBytes(6).toString('hex')}`,
      fileId,
      author: safeStr(body.author, 80) || 'Guest',
      body: text,
      anchorX: typeof body.anchorX === 'number' ? body.anchorX : undefined,
      anchorY: typeof body.anchorY === 'number' ? body.anchorY : undefined,
      resolved: false,
      createdAt: now,
      updatedAt: now,
    };
    const list = storage.get<StoredBoardComment[]>('board_comments', fileId) || [];
    storage.set('board_comments', fileId, [rec, ...list].slice(0, 500));
    bus.publish(fileId, { type: 'comment_added', comment: rec });
    res.status(201).json({ ok: true, comment: rec });
  });

  app.patch('/api/boards/:fileId/comments/:id', requireAuth('read-write'), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ''));
    const cid = cleanSafeKey(String(req.params.id || ''), 64);
    const list = storage.get<StoredBoardComment[]>('board_comments', fileId) || [];
    const idx = list.findIndex((c) => c.id === cid);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: 'Comment not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const updated: StoredBoardComment = {
      ...list[idx],
      body: body.body !== undefined ? safeStr(body.body, 4000, list[idx].body) : list[idx].body,
      resolved: typeof body.resolved === 'boolean' ? body.resolved : list[idx].resolved,
      updatedAt: new Date().toISOString(),
    };
    list[idx] = updated;
    storage.set('board_comments', fileId, list);
    res.json({ ok: true, comment: updated });
  });

  app.delete('/api/boards/:fileId/comments/:id', requireAuth('read-write'), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ''));
    const cid = cleanSafeKey(String(req.params.id || ''), 64);
    const list = storage.get<StoredBoardComment[]>('board_comments', fileId) || [];
    const next = list.filter((c) => c.id !== cid);
    if (next.length === list.length) {
      res.status(404).json({ ok: false, error: 'Comment not found.' });
      return;
    }
    storage.set('board_comments', fileId, next);
    res.json({ ok: true });
  });

  // --- Media Upload / Serve (Talktracks, images, PDFs) ---
  app.post('/api/media/upload', requireAuth('read-write'), async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const base64 = typeof body.base64 === 'string' ? body.base64 : '';
    const mimeType = safeStr(body.mimeType, 100);
    const out = await saveMediaObject(dataDir, { base64, mimeType });
    if (!out.ok) {
      res.status(400).json({ ok: false, error: out.error });
      return;
    }
    res.status(201).json({ ok: true, media: out.meta });
  });

  app.get('/api/media/:key', async (req, res) => {
    const found = await readMediaObject(dataDir, String(req.params.key || ''));
    if (!found.ok) {
      res.status(404).json({ ok: false, error: 'Media object not found.' });
      return;
    }
    res.setHeader('Content-Type', found.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (found.mimeType === 'image/svg+xml' || found.mimeType === 'application/pdf') {
      res.setHeader('Content-Disposition', 'attachment');
    }
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(found.bytes);
  });
}
