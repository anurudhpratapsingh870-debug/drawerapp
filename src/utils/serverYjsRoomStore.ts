import fs from 'fs/promises';
import path from 'path';
import * as Y from 'yjs';
import {
  applyCommentsToYDoc,
  applyElementsToYDoc,
  applyYUpdateBase64,
  encodeStateVectorBase64,
  encodeYDocUpdateBase64,
  extractCommentsFromYDoc,
  extractElementsFromYDoc,
} from './yjsCollabEngine.ts';
import type { CommentThread, ExcalidrawElement } from '../types/excalidraw.ts';
import { safeAtomicWriteFile } from './serverAtomicWrite.ts';

export interface PersistedRoomMeta {
  roomId: string;
  breakoutState?: unknown;
  breakoutPages?: unknown[];
  timerState?: { running: boolean; secondsRemaining: number; updatedBy?: string };
  updatedAt: number;
}

export interface PersistentCollabRoomRecord {
  roomId: string;
  doc: Y.Doc;
  meta: PersistedRoomMeta;
  dirty: boolean;
}

function sanitizeRoomFileKey(roomId: string): string {
  return roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'default_room';
}

/**
 * Disk-backed Yjs CRDT room store (.velum-data/rooms/<roomId>.yjs + .meta.json)
 * so collaborative room state survives empty rooms and server restarts.
 */
export class ServerYjsRoomStore {
  private readonly roomsDir: string;
  private rooms = new Map<string, PersistentCollabRoomRecord>();
  private flushTimers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(dataDir: string) {
    this.roomsDir = path.join(dataDir, 'rooms');
  }

  private yjsFilePath(roomId: string): string {
    return path.join(this.roomsDir, `${sanitizeRoomFileKey(roomId)}.yjs`);
  }

  private metaFilePath(roomId: string): string {
    return path.join(this.roomsDir, `${sanitizeRoomFileKey(roomId)}.meta.json`);
  }

  public async getOrLoadRoom(roomId: string): Promise<PersistentCollabRoomRecord> {
    const existing = this.rooms.get(roomId);
    if (existing) return existing;

    const doc = new Y.Doc();
    let meta: PersistedRoomMeta = {
      roomId,
      updatedAt: Date.now(),
    };

    try {
      const yBytes = await fs.readFile(this.yjsFilePath(roomId));
      if (yBytes.byteLength > 0) {
        Y.applyUpdate(doc, new Uint8Array(yBytes), 'disk-hydrate');
      }
    } catch {
      // No prior Yjs snapshot on disk
    }

    try {
      const rawMeta = await fs.readFile(this.metaFilePath(roomId), 'utf-8');
      const parsed = JSON.parse(rawMeta) as PersistedRoomMeta;
      if (parsed && typeof parsed === 'object') {
        meta = { ...meta, ...parsed, roomId };
      }
    } catch {
      // No prior metadata file
    }

    const record: PersistentCollabRoomRecord = {
      roomId,
      doc,
      meta,
      dirty: false,
    };
    this.rooms.set(roomId, record);
    return record;
  }

  public scheduleSave(roomId: string, delayMs = 200): void {
    const rec = this.rooms.get(roomId);
    if (!rec) return;
    rec.dirty = true;
    rec.meta.updatedAt = Date.now();
    const existingTimer = this.flushTimers.get(roomId);
    if (existingTimer) clearTimeout(existingTimer);
    const timer = setTimeout(() => {
      this.flushTimers.delete(roomId);
      void this.flushRoomNow(roomId).catch((err) => {
        console.warn(`[ServerYjsRoomStore] Failed to flush room ${roomId}:`, err);
      });
    }, delayMs);
    this.flushTimers.set(roomId, timer);
  }

  public async flushRoomNow(roomId: string): Promise<void> {
    const rec = this.rooms.get(roomId);
    if (!rec) return;
    const pendingTimer = this.flushTimers.get(roomId);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      this.flushTimers.delete(roomId);
    }

    const yjsPath = this.yjsFilePath(roomId);
    const metaPath = this.metaFilePath(roomId);
    const snapshot = Buffer.from(Y.encodeStateAsUpdate(rec.doc));

    await safeAtomicWriteFile(yjsPath, snapshot);
    await safeAtomicWriteFile(metaPath, JSON.stringify(rec.meta, null, 2));
    rec.dirty = false;
  }

  public applyUpdateBase64(roomId: string, updateB64: string): void {
    const rec = this.rooms.get(roomId);
    if (!rec) return;
    applyYUpdateBase64(rec.doc, updateB64, 'ws-peer');
    this.scheduleSave(roomId);
  }

  public applyElementsSnapshot(roomId: string, elements: ExcalidrawElement[]): boolean {
    const rec = this.rooms.get(roomId);
    if (!rec) return false;
    const changed = applyElementsToYDoc(rec.doc, elements, 'ws-snapshot');
    if (changed) this.scheduleSave(roomId);
    return changed;
  }

  public applyCommentsSnapshot(roomId: string, comments: CommentThread[]): boolean {
    const rec = this.rooms.get(roomId);
    if (!rec) return false;
    const changed = applyCommentsToYDoc(rec.doc, comments, 'ws-comments');
    if (changed) this.scheduleSave(roomId);
    return changed;
  }

  public getRoomElements(roomId: string): ExcalidrawElement[] {
    const rec = this.rooms.get(roomId);
    if (!rec) return [];
    return extractElementsFromYDoc(rec.doc);
  }

  public getRoomComments(roomId: string): CommentThread[] {
    const rec = this.rooms.get(roomId);
    if (!rec) return [];
    return extractCommentsFromYDoc(rec.doc);
  }

  public encodeSyncStep2(roomId: string, clientStateVectorB64?: string): string {
    const rec = this.rooms.get(roomId);
    if (!rec) return '';
    return encodeYDocUpdateBase64(rec.doc, clientStateVectorB64);
  }

  public encodeStateVector(roomId: string): string {
    const rec = this.rooms.get(roomId);
    if (!rec) return '';
    return encodeStateVectorBase64(rec.doc);
  }

  public hasRoomData(roomId: string): boolean {
    const rec = this.rooms.get(roomId);
    if (!rec) return false;
    return Y.encodeStateAsUpdate(rec.doc).byteLength > 2;
  }

  public async flushAllRooms(): Promise<void> {
    const ids = new Set<string>();
    for (const [id, rec] of this.rooms.entries()) {
      if (rec.dirty || this.flushTimers.has(id)) {
        ids.add(id);
      }
    }
    await Promise.allSettled(Array.from(ids, (id) => this.flushRoomNow(id)));
  }

  public async listPersistedRoomIds(): Promise<string[]> {
    try {
      const files = await fs.readdir(this.roomsDir);
      return files
        .filter((f) => f.endsWith('.yjs'))
        .map((f) => f.slice(0, -4));
    } catch {
      return [];
    }
  }
}
