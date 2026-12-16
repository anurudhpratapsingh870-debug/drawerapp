import * as Y from 'yjs';
import type { CommentThread, ExcalidrawElement } from '../types/excalidraw.ts';

export function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToUint8(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function stableJson(val: unknown): string {
  if (val === undefined) return 'undefined';
  if (val === null || typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) {
    return `[${val.map((item) => stableJson(item)).join(',')}]`;
  }
  const obj = val as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(obj[k])}`).join(',')}}`;
}

function clonePlain<T>(val: T): T {
  if (val === null || typeof val !== 'object') return val;
  return JSON.parse(JSON.stringify(val)) as T;
}

const ELEMENTS_MAP_KEY = 'elementsMap';
const ORDER_MAP_KEY = 'elementsOrder';
const COMMENTS_MAP_KEY = 'commentsMap';

/**
 * Applies a full ordered ExcalidrawElement snapshot to a Y.Doc with field-level granularity
 * so concurrent edits across different elements or distinct fields on the same element merge cleanly.
 */
export function applyElementsToYDoc(
  doc: Y.Doc,
  elements: ExcalidrawElement[],
  origin: unknown = 'local'
): boolean {
  const elementsMap = doc.getMap<Y.Map<unknown>>(ELEMENTS_MAP_KEY);
  const orderMap = doc.getMap<number>(ORDER_MAP_KEY);
  let changed = false;

  doc.transact(() => {
    const incomingIds = new Set<string>();

    for (let idx = 0; idx < elements.length; idx++) {
      const el = elements[idx];
      if (!el || !el.id) continue;
      incomingIds.add(el.id);

      let yEl = elementsMap.get(el.id);
      if (!yEl) {
        yEl = new Y.Map<unknown>();
        elementsMap.set(el.id, yEl);
        changed = true;
      }

      const record = el as unknown as Record<string, unknown>;
      const recordKeys = Object.keys(record);
      const presentKeys = new Set<string>(recordKeys);

      for (let kIdx = 0; kIdx < recordKeys.length; kIdx++) {
        const key = recordKeys[kIdx];
        const nextVal = record[key];
        if (nextVal === undefined) {
          if (yEl.has(key)) {
            yEl.delete(key);
            changed = true;
          }
          continue;
        }
        const prevVal = yEl.get(key);
        if (stableJson(prevVal) !== stableJson(nextVal)) {
          yEl.set(key, clonePlain(nextVal));
          changed = true;
        }
      }

      for (const existingKey of Array.from(yEl.keys())) {
        if (!presentKeys.has(existingKey)) {
          yEl.delete(existingKey);
          changed = true;
        }
      }

      if (orderMap.get(el.id) !== idx) {
        orderMap.set(el.id, idx);
        changed = true;
      }
    }

    for (const existingId of Array.from(elementsMap.keys())) {
      if (!incomingIds.has(existingId)) {
        elementsMap.delete(existingId);
        orderMap.delete(existingId);
        changed = true;
      }
    }
  }, origin);

  return changed;
}

export function extractElementsFromYDoc(doc: Y.Doc): ExcalidrawElement[] {
  const elementsMap = doc.getMap<Y.Map<unknown>>(ELEMENTS_MAP_KEY);
  const orderMap = doc.getMap<number>(ORDER_MAP_KEY);
  const rows: Array<{ order: number; el: ExcalidrawElement }> = [];

  elementsMap.forEach((yEl, id) => {
    if (!yEl || typeof yEl.forEach !== 'function') return;
    const obj: Record<string, unknown> = { id };
    yEl.forEach((val, key) => {
      obj[key] = clonePlain(val);
    });
    if (typeof obj.type !== 'string') return;
    const order = orderMap.get(id);
    rows.push({
      order: typeof order === 'number' ? order : Number.MAX_SAFE_INTEGER,
      el: obj as unknown as ExcalidrawElement,
    });
  });

  rows.sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.el.id.localeCompare(b.el.id);
  });

  return rows.map((r) => r.el);
}

export function applyCommentsToYDoc(
  doc: Y.Doc,
  comments: CommentThread[],
  origin: unknown = 'local'
): boolean {
  const commentsMap = doc.getMap<string>(COMMENTS_MAP_KEY);
  let changed = false;

  doc.transact(() => {
    const incomingIds = new Set<string>();
    for (const thread of comments) {
      if (!thread || !thread.id) continue;
      incomingIds.add(thread.id);
      const serialized = stableJson(thread);
      if (commentsMap.get(thread.id) !== serialized) {
        commentsMap.set(thread.id, JSON.stringify(thread));
        changed = true;
      }
    }
    for (const existingId of Array.from(commentsMap.keys())) {
      if (!incomingIds.has(existingId)) {
        commentsMap.delete(existingId);
        changed = true;
      }
    }
  }, origin);

  return changed;
}

export function extractCommentsFromYDoc(doc: Y.Doc): CommentThread[] {
  const commentsMap = doc.getMap<string>(COMMENTS_MAP_KEY);
  const result: CommentThread[] = [];
  commentsMap.forEach((raw) => {
    try {
      const parsed = JSON.parse(raw) as CommentThread;
      if (parsed && typeof parsed.id === 'string') {
        result.push(parsed);
      }
    } catch {
      // ignore corrupted comment entry
    }
  });
  return result;
}

export function encodeStateVectorBase64(doc: Y.Doc): string {
  return uint8ToBase64(Y.encodeStateVector(doc));
}

export function encodeYDocUpdateBase64(doc: Y.Doc, targetStateVectorB64?: string): string {
  if (targetStateVectorB64) {
    const sv = base64ToUint8(targetStateVectorB64);
    return uint8ToBase64(Y.encodeStateAsUpdate(doc, sv));
  }
  return uint8ToBase64(Y.encodeStateAsUpdate(doc));
}

export function applyYUpdateBase64(doc: Y.Doc, updateB64: string, origin: unknown = 'remote'): void {
  const bytes = base64ToUint8(updateB64);
  if (bytes.byteLength === 0) return;
  Y.applyUpdate(doc, bytes, origin);
}
