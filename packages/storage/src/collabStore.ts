import crypto from 'node:crypto';
import type { CalqueStorageAdapter } from './index';

/**
 * Typed SQLite/KV persistence facade for Trace+ & Huddle+ collaboration records
 * (collections, versions, share passes, Yjs snapshots/updates, libraries, votes,
 * polls, sessions, breakouts, talktracks, action items, comments).
 */

export interface StoredYjsRoomSnapshot {
  roomId: string;
  appId: string;
  stateBase64: string;
  seq: number;
  e2eeEnabled: boolean;
  updatedAt: string;
}

export interface StoredBoardCollection {
  id: string;
  appId: string;
  name: string;
  icon?: string;
  sortOrder: number;
  isPrivate: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredBoardVersion {
  id: string;
  fileId: string;
  rev: number;
  label: string;
  authorLabel: string;
  elementCount: number;
  elements: Array<Record<string, unknown>>;
  createdAt: string;
}

export interface StoredBoardComment {
  id: string;
  fileId: string;
  author: string;
  body: string;
  anchorX?: number;
  anchorY?: number;
  resolved: boolean;
  createdAt: string;
  updatedAt: string;
}

export function cleanSafeKey(raw: string, maxLen = 120): string {
  return raw.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, maxLen);
}

export function appendYjsRoomUpdate(
  storage: CalqueStorageAdapter,
  roomId: string,
  appId: string,
  updateBase64: string,
  e2eeEnabled = false
): StoredYjsRoomSnapshot {
  const key = cleanSafeKey(roomId);
  return storage.transaction(() => {
    const prev = storage.get<StoredYjsRoomSnapshot>('yjs_snapshots', key);
    const seq = (prev?.seq || 0) + 1;
    const now = new Date().toISOString();
    const updatesKey = `${key}:updates`;
    const log = storage.get<Array<{ seq: number; updateBase64: string; createdAt: string }>>('yjs_updates', updatesKey) || [];
    const nextLog = [...log, { seq, updateBase64, createdAt: now }].slice(-500);
    storage.set('yjs_updates', updatesKey, nextLog);
    const snap: StoredYjsRoomSnapshot = {
      roomId: key,
      appId,
      stateBase64: updateBase64,
      seq,
      e2eeEnabled: prev?.e2eeEnabled || e2eeEnabled,
      updatedAt: now,
    };
    storage.set('yjs_snapshots', key, snap);
    return snap;
  });
}

export function compactYjsRoomSnapshot(
  storage: CalqueStorageAdapter,
  roomId: string,
  appId: string,
  compactedStateBase64: string,
  e2eeEnabled = false
): StoredYjsRoomSnapshot {
  const key = cleanSafeKey(roomId);
  return storage.transaction(() => {
    const prev = storage.get<StoredYjsRoomSnapshot>('yjs_snapshots', key);
    const snap: StoredYjsRoomSnapshot = {
      roomId: key,
      appId,
      stateBase64: compactedStateBase64,
      seq: (prev?.seq || 0) + 1,
      e2eeEnabled: prev?.e2eeEnabled || e2eeEnabled,
      updatedAt: new Date().toISOString(),
    };
    storage.set('yjs_snapshots', key, snap);
    storage.set('yjs_updates', `${key}:updates`, []);
    return snap;
  });
}

export function getYjsRoomSnapshot(
  storage: CalqueStorageAdapter,
  roomId: string
): StoredYjsRoomSnapshot | null {
  return storage.get<StoredYjsRoomSnapshot>('yjs_snapshots', cleanSafeKey(roomId));
}

export function saveBoardVersion(
  storage: CalqueStorageAdapter,
  input: {
    fileId: string;
    label: string;
    authorLabel?: string;
    elements: Array<Record<string, unknown>>;
  }
): StoredBoardVersion {
  const fileKey = cleanSafeKey(input.fileId);
  return storage.transaction(() => {
    const list = storage.get<StoredBoardVersion[]>('board_versions', fileKey) || [];
    const nextRev = list.reduce((max, v) => Math.max(max, v.rev || 0), 0) + 1;
    const rec: StoredBoardVersion = {
      id: `bver_${crypto.randomBytes(6).toString('hex')}`,
      fileId: fileKey,
      rev: nextRev,
      label: (input.label || 'Checkpoint').trim().slice(0, 120),
      authorLabel: (input.authorLabel || 'User').trim().slice(0, 80),
      elementCount: input.elements.length,
      elements: input.elements.slice(0, 3000),
      createdAt: new Date().toISOString(),
    };
    storage.set('board_versions', fileKey, [rec, ...list].slice(0, 100));
    return rec;
  });
}

export function computeBoardVersionDiff(
  fromVer: StoredBoardVersion,
  toVer: StoredBoardVersion
): { fromRev: number; toRev: number; addedCount: number; removedCount: number; changedCount: number } {
  const fromMap = new Map(fromVer.elements.map((e) => [String(e.id || ''), JSON.stringify(e)]));
  const toMap = new Map(toVer.elements.map((e) => [String(e.id || ''), JSON.stringify(e)]));
  let addedCount = 0;
  let removedCount = 0;
  let changedCount = 0;
  for (const [id, raw] of toMap.entries()) {
    if (!fromMap.has(id)) addedCount += 1;
    else if (fromMap.get(id) !== raw) changedCount += 1;
  }
  for (const id of fromMap.keys()) {
    if (!toMap.has(id)) removedCount += 1;
  }
  return { fromRev: fromVer.rev, toRev: toVer.rev, addedCount, removedCount, changedCount };
}
