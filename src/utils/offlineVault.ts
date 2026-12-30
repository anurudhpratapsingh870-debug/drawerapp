import {
  SceneDocument,
  WorkspaceFolder,
  LibraryComponent,
  WorkspaceMember,
  HistoryCheckpoint,
  ExcalidrawElement,
} from '../types/excalidraw';
import type { ProjectSpace } from './projectSpacesEngine';
import type { SuiteNotification } from './notificationInboxEngine';

export interface OfflineVaultSnapshot {
  format: 'velum-offline-vault' | 'calque-offline-vault';
  version: 1 | 2;
  exportedAt: string;
  scenes: SceneDocument[];
  folders: WorkspaceFolder[];
  libraries: LibraryComponent[];
  members?: WorkspaceMember[];
  policies?: Record<string, unknown>;
  projectSpaces?: ProjectSpace[];
  notifications?: SuiteNotification[];
  recentColors: string[];
  folderContexts?: Record<string, string>;
  checkpointsByScene?: Record<string, HistoryCheckpoint[]>;
}

export interface LoadedVaultData {
  scenes: SceneDocument[];
  folders: WorkspaceFolder[];
  libraries: LibraryComponent[];
  recentColors: string[];
  folderContexts: Record<string, string>;
  quarantinedCount: number;
  blobCount: number;
}

export interface VaultDiagnostics {
  usageBytes: number | null;
  quotaBytes: number | null;
  persisted: boolean | null;
  estimatedVaultBytes: number;
  sceneCount: number;
  blobCount: number;
  checkpointCount: number;
  perSceneBytes: { id: string; title: string; elementCount: number; pageCount: number; bytes: number }[];
}

export const BLOB_URI_PREFIX = 'velum-blob://';

const LEGACY_DB_NAME = 'velum_offline_vault_v1';
const LEGACY_STORE_NAME = 'vault_records';
const LEGACY_SNAPSHOT_KEY = 'workspace_snapshot_v1';

const DB_NAME = 'velum_offline_vault_v2';
const DB_VERSION = 1;
const STORE_SCENES = 'scenes';
const STORE_BLOBS = 'blobs';
const STORE_CHECKPOINTS = 'checkpoints';
const STORE_META = 'meta';

const RECENT_COLORS_KEY = 'velum_recent_colors_v1';
const MAX_AUTO_CHECKPOINTS = 30;

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

/**
 * Fast, deterministic 64-bit-ish content hash (dual FNV-1a) for deduplicating
 * base64 image blobs synchronously across all browser contexts (including non-HTTPS).
 */
export function hashBlobContent(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${p1}${p2}_${input.length.toString(36)}`;
}

/**
 * Filters out null/undefined/malformed elements lacking a valid string id or type
 * so persisted, synced, or imported scenes never crash canvas rendering.
 */
export function sanitizeSceneElements(raw: unknown): ExcalidrawElement[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (el): el is ExcalidrawElement =>
      Boolean(
        el &&
          typeof el === 'object' &&
          !Array.isArray(el) &&
          typeof (el as ExcalidrawElement).id === 'string' &&
          (el as ExcalidrawElement).id.trim().length > 0 &&
          typeof (el as ExcalidrawElement).type === 'string' &&
          (el as ExcalidrawElement).type.trim().length > 0
      )
  );
}

function dehydrateElements(
  elements: ExcalidrawElement[],
  blobs: Record<string, string>
): ExcalidrawElement[] {
  return sanitizeSceneElements(elements).map((el) => {
    if (
      el.imageDataUrl &&
      el.imageDataUrl.startsWith('data:') &&
      el.imageDataUrl.length > 256
    ) {
      const hash = hashBlobContent(el.imageDataUrl);
      blobs[hash] = el.imageDataUrl;
      return {
        ...el,
        imageDataUrl: `${BLOB_URI_PREFIX}${hash}`,
      };
    }
    return el;
  });
}

function hydrateElements(
  elements: ExcalidrawElement[],
  blobs: Record<string, string>
): ExcalidrawElement[] {
  return sanitizeSceneElements(elements).map((el) => {
    if (el.imageDataUrl && el.imageDataUrl.startsWith(BLOB_URI_PREFIX)) {
      const hash = el.imageDataUrl.slice(BLOB_URI_PREFIX.length);
      const dataUrl = blobs[hash];
      if (dataUrl) {
        return { ...el, imageDataUrl: dataUrl };
      }
    }
    return el;
  });
}

/**
 * Extracts embedded image data URLs from a scene (and all its pages) into a
 * content-addressed blob map so identical images are stored only once.
 */
export function extractSceneBlobs(scene: SceneDocument): {
  dehydratedScene: SceneDocument;
  blobs: Record<string, string>;
} {
  const blobs: Record<string, string> = {};
  const dehydratedElements = dehydrateElements(scene.elements || [], blobs);
  const dehydratedPages = scene.pages
    ? scene.pages.map((p) => ({
        ...p,
        elements: dehydrateElements(p.elements || [], blobs),
      }))
    : undefined;

  return {
    dehydratedScene: {
      ...scene,
      elements: dehydratedElements,
      ...(dehydratedPages ? { pages: dehydratedPages } : {}),
    },
    blobs,
  };
}

/**
 * Restores content-addressed blob URIs back into inline imageDataUrl values for canvas rendering.
 */
export function hydrateSceneBlobs(
  scene: SceneDocument,
  blobs: Record<string, string>
): SceneDocument {
  const hydratedElements = hydrateElements(scene.elements || [], blobs);
  const hydratedPages = scene.pages
    ? scene.pages.map((p) => ({
        ...p,
        elements: hydrateElements(p.elements || [], blobs),
      }))
    : undefined;

  return {
    ...scene,
    elements: hydratedElements,
    ...(hydratedPages ? { pages: hydratedPages } : {}),
  };
}

/**
 * Validates scene records loaded from storage or backup files.
 * Quarantines malformed boards instead of crashing the entire workspace.
 */
export function validateAndQuarantineScenes(rawScenes: unknown[]): {
  validScenes: SceneDocument[];
  quarantinedCount: number;
  quarantinedRaw: unknown[];
} {
  const validScenes: SceneDocument[] = [];
  const quarantinedRaw: unknown[] = [];

  for (const candidate of rawScenes) {
    if (!candidate || typeof candidate !== 'object') {
      quarantinedRaw.push(candidate);
      continue;
    }
    const s = candidate as Partial<SceneDocument>;
    if (
      typeof s.id !== 'string' ||
      !s.id.trim() ||
      typeof s.title !== 'string' ||
      !Array.isArray(s.elements) ||
      !s.appState ||
      typeof s.appState !== 'object'
    ) {
      quarantinedRaw.push(candidate);
      continue;
    }
    validScenes.push({
      ...s,
      id: s.id,
      title: s.title || 'Untitled Board',
      folderId: typeof s.folderId === 'string' ? s.folderId : 'folder_arch',
      tags: Array.isArray(s.tags) ? s.tags.filter((t): t is string => typeof t === 'string') : [],
      updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : 'Recently',
      isFavorite: Boolean(s.isFavorite),
      author: typeof s.author === 'string' ? s.author : 'You',
      collaboratorsCount: typeof s.collaboratorsCount === 'number' ? s.collaboratorsCount : 1,
      elements: sanitizeSceneElements(s.elements),
      ...(Array.isArray(s.pages)
        ? {
            pages: s.pages
              .filter((p) => Boolean(p && typeof p === 'object' && typeof p.id === 'string'))
              .map((p) => ({
                ...p,
                elements: sanitizeSceneElements(p.elements),
              })),
          }
        : {}),
      comments: Array.isArray(s.comments) ? s.comments : [],
      appState: {
        ...s.appState,
        viewBackgroundColor: s.appState.viewBackgroundColor || '#fbfbf9',
        zoom: typeof s.appState.zoom === 'number' && Number.isFinite(s.appState.zoom) ? s.appState.zoom : 1,
        scrollX: typeof s.appState.scrollX === 'number' && Number.isFinite(s.appState.scrollX) ? s.appState.scrollX : 0,
        scrollY: typeof s.appState.scrollY === 'number' && Number.isFinite(s.appState.scrollY) ? s.appState.scrollY : 0,
        gridSize: s.appState.gridSize ?? 24,
        gridStyle: s.appState.gridStyle || 'dots',
        theme: s.appState.theme === 'dark' ? 'dark' : 'light',
        zenModeEnabled: Boolean(s.appState.zenModeEnabled),
        viewModeEnabled: Boolean(s.appState.viewModeEnabled),
        roughBowing: typeof s.appState.roughBowing === 'number' ? s.appState.roughBowing : 1,
        hachureGap: typeof s.appState.hachureGap === 'number' ? s.appState.hachureGap : 5,
      },
    } as SceneDocument);
  }

  return {
    validScenes,
    quarantinedCount: quarantinedRaw.length,
    quarantinedRaw,
  };
}

/**
 * Keeps ALL user-pinned milestones intact while capping unpinned auto checkpoints.
 */
export function pruneCheckpoints(
  checkpoints: HistoryCheckpoint[],
  maxAuto: number = MAX_AUTO_CHECKPOINTS
): HistoryCheckpoint[] {
  const pinned = checkpoints.filter((c) => Boolean(c.pinned));
  const auto = checkpoints.filter((c) => !c.pinned);
  const keptAuto = auto.length > maxAuto ? auto.slice(auto.length - maxAuto) : auto;
  const keptIds = new Set([...pinned.map((c) => c.id), ...keptAuto.map((c) => c.id)]);
  return checkpoints.filter((c) => keptIds.has(c.id));
}

function openVaultV2DB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_SCENES)) {
        db.createObjectStore(STORE_SCENES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
      if (!db.objectStoreNames.contains(STORE_CHECKPOINTS)) {
        const cpStore = db.createObjectStore(STORE_CHECKPOINTS, { keyPath: 'sceneId' });
        cpStore.createIndex('byScene', 'sceneId', { unique: true });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB v2 vault'));
  });
}

async function readLegacyV1Snapshot(): Promise<OfflineVaultSnapshot | null> {
  if (!hasIndexedDB()) return null;
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(LEGACY_DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(LEGACY_STORE_NAME)) {
          req.result.createObjectStore(LEGACY_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const record = await new Promise<OfflineVaultSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(LEGACY_STORE_NAME, 'readonly');
      const req = tx.objectStore(LEGACY_STORE_NAME).get(LEGACY_SNAPSHOT_KEY);
      req.onsuccess = () => resolve((req.result as OfflineVaultSnapshot) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (record && record.format === 'velum-offline-vault' && Array.isArray(record.scenes)) {
      return record;
    }
    return null;
  } catch {
    return null;
  }
}

const memoryVaultBlobs = new Map<string, Blob | string>();

function hashBlobBytes(bytes: Uint8Array): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < bytes.byteLength; i++) {
    const c = bytes[i];
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${p1}${p2}_${bytes.byteLength.toString(36)}`;
}

/**
 * Stores a Blob or Data URL directly into STORE_BLOBS of velum_offline_vault_v2
 * and returns its content-addressed `velum-blob://<id>` URI.
 */
export async function putVaultBlob(blobOrDataUrl: Blob | string): Promise<string> {
  let id: string;
  if (typeof blobOrDataUrl === 'string') {
    id = hashBlobContent(blobOrDataUrl);
  } else {
    const buf = await blobOrDataUrl.arrayBuffer();
    id = `blob_${hashBlobBytes(new Uint8Array(buf))}`;
  }

  memoryVaultBlobs.set(id, blobOrDataUrl);

  if (hasIndexedDB()) {
    try {
      const db = await openVaultV2DB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_BLOBS], 'readwrite');
        tx.objectStore(STORE_BLOBS).put(blobOrDataUrl, id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('Failed to store blob in IndexedDB v2 vault'));
      });
      db.close();
    } catch {
      // Fallback remains populated in memoryVaultBlobs
    }
  }

  return `${BLOB_URI_PREFIX}${id}`;
}

/**
 * Retrieves a Blob or Data URL previously persisted in STORE_BLOBS via `velum-blob://<id>`.
 */
export async function getVaultBlob(uri: string): Promise<Blob | string | null> {
  if (!uri || typeof uri !== 'string') return null;
  const id = uri.startsWith(BLOB_URI_PREFIX) ? uri.slice(BLOB_URI_PREFIX.length) : uri;
  if (!id) return null;

  if (hasIndexedDB()) {
    try {
      const db = await openVaultV2DB();
      const record = await new Promise<Blob | string | null>((resolve, reject) => {
        const tx = db.transaction([STORE_BLOBS], 'readonly');
        const req = tx.objectStore(STORE_BLOBS).get(id);
        req.onsuccess = () => resolve((req.result as Blob | string | undefined) ?? null);
        req.onerror = () => reject(req.error || new Error('Failed to read blob from IndexedDB v2 vault'));
      });
      db.close();
      if (record !== null) return record;
    } catch {
      // Fall back to in-memory cache if IndexedDB is unavailable
    }
  }

  return memoryVaultBlobs.get(id) ?? null;
}

/**
 * Saves a single scene atomically into the per-scene IndexedDB v2 store,
 * extracting any embedded images into the content-addressed blob store.
 */
export async function saveSceneToVault(
  scene: SceneDocument
): Promise<{ ok: boolean; blobCount: number }> {
  if (!hasIndexedDB()) return { ok: false, blobCount: 0 };
  try {
    const { dehydratedScene, blobs } = extractSceneBlobs(scene);
    const db = await openVaultV2DB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_SCENES, STORE_BLOBS], 'readwrite');
      tx.objectStore(STORE_SCENES).put(dehydratedScene);
      const blobStore = tx.objectStore(STORE_BLOBS);
      for (const [hash, dataUrl] of Object.entries(blobs)) {
        blobStore.put(dataUrl, hash);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Per-scene vault write failed'));
    });
    db.close();
    return { ok: true, blobCount: Object.keys(blobs).length };
  } catch {
    return { ok: false, blobCount: 0 };
  }
}

export async function saveAllScenesToVault(scenes: SceneDocument[]): Promise<boolean> {
  if (!hasIndexedDB()) return false;
  try {
    const db = await openVaultV2DB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_SCENES, STORE_BLOBS], 'readwrite');
      const sceneStore = tx.objectStore(STORE_SCENES);
      const blobStore = tx.objectStore(STORE_BLOBS);

      const keepIds = new Set(scenes.map((s) => s.id));
      const existingKeysReq = sceneStore.getAllKeys();
      existingKeysReq.onsuccess = () => {
        for (const k of existingKeysReq.result) {
          if (typeof k === 'string' && !keepIds.has(k)) {
            sceneStore.delete(k);
          }
        }
        for (const scene of scenes) {
          const { dehydratedScene, blobs } = extractSceneBlobs(scene);
          sceneStore.put(dehydratedScene);
          for (const [hash, dataUrl] of Object.entries(blobs)) {
            blobStore.put(dataUrl, hash);
          }
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Batch scene vault write failed'));
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function deleteSceneFromVault(sceneId: string): Promise<boolean> {
  if (!hasIndexedDB()) return false;
  try {
    const db = await openVaultV2DB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_SCENES, STORE_CHECKPOINTS], 'readwrite');
      tx.objectStore(STORE_SCENES).delete(sceneId);
      tx.objectStore(STORE_CHECKPOINTS).delete(sceneId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function saveVaultMeta(meta: {
  folders: WorkspaceFolder[];
  libraries: LibraryComponent[];
  recentColors?: string[];
  folderContexts?: Record<string, string>;
  sceneOrder?: string[];
}): Promise<boolean> {
  if (!hasIndexedDB()) return false;
  try {
    const db = await openVaultV2DB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      const store = tx.objectStore(STORE_META);
      store.put(meta.folders, 'folders');
      store.put(meta.libraries, 'libraries');
      if (meta.recentColors) store.put(meta.recentColors, 'recentColors');
      if (meta.folderContexts) store.put(meta.folderContexts, 'folderContexts');
      if (meta.sceneOrder) store.put(meta.sceneOrder, 'sceneOrder');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function loadFullVaultFromIndexedDB(): Promise<LoadedVaultData | null> {
  if (!hasIndexedDB()) return null;
  try {
    const db = await openVaultV2DB();
    const result = await new Promise<{
      rawScenes: unknown[];
      blobs: Record<string, string>;
      folders: WorkspaceFolder[];
      libraries: LibraryComponent[];
      recentColors: string[];
      folderContexts: Record<string, string>;
      sceneOrder: string[];
    }>((resolve, reject) => {
      const tx = db.transaction([STORE_SCENES, STORE_BLOBS, STORE_META], 'readonly');
      const sceneReq = tx.objectStore(STORE_SCENES).getAll();
      const blobStore = tx.objectStore(STORE_BLOBS);
      const blobKeysReq = blobStore.getAllKeys();
      const blobValsReq = blobStore.getAll();
      const metaStore = tx.objectStore(STORE_META);
      const foldersReq = metaStore.get('folders');
      const libsReq = metaStore.get('libraries');
      const colorsReq = metaStore.get('recentColors');
      const ctxReq = metaStore.get('folderContexts');
      const orderReq = metaStore.get('sceneOrder');

      tx.oncomplete = () => {
        const blobs: Record<string, string> = {};
        const keys = blobKeysReq.result || [];
        const vals = blobValsReq.result || [];
        for (let i = 0; i < keys.length; i++) {
          if (typeof keys[i] === 'string' && typeof vals[i] === 'string') {
            blobs[keys[i] as string] = vals[i] as string;
          }
        }
        resolve({
          rawScenes: sceneReq.result || [],
          blobs,
          folders: Array.isArray(foldersReq.result) ? foldersReq.result : [],
          libraries: Array.isArray(libsReq.result) ? libsReq.result : [],
          recentColors: Array.isArray(colorsReq.result) ? colorsReq.result : [],
          folderContexts:
            ctxReq.result && typeof ctxReq.result === 'object'
              ? (ctxReq.result as Record<string, string>)
              : {},
          sceneOrder: Array.isArray(orderReq.result) ? orderReq.result : [],
        });
      };
      tx.onerror = () => reject(tx.error || new Error('Failed to load IndexedDB v2 vault'));
    });
    db.close();

    if (result.rawScenes.length > 0) {
      const { validScenes, quarantinedCount } = validateAndQuarantineScenes(result.rawScenes);
      const hydrated = validScenes.map((s) => hydrateSceneBlobs(s, result.blobs));
      // Preserve saved scene ordering if available
      if (result.sceneOrder.length > 0) {
        const idxMap = new Map(result.sceneOrder.map((id, i) => [id, i]));
        hydrated.sort((a, b) => {
          const ia = idxMap.has(a.id) ? idxMap.get(a.id)! : 99999;
          const ib = idxMap.has(b.id) ? idxMap.get(b.id)! : 99999;
          return ia - ib;
        });
      }
      return {
        scenes: hydrated,
        folders: result.folders,
        libraries: result.libraries,
        recentColors: result.recentColors,
        folderContexts: result.folderContexts,
        quarantinedCount,
        blobCount: Object.keys(result.blobs).length,
      };
    }

    // Fallback: migrate from legacy v1 IndexedDB snapshot if present
    const legacy = await readLegacyV1Snapshot();
    if (legacy && legacy.scenes.length > 0) {
      const { validScenes, quarantinedCount } = validateAndQuarantineScenes(legacy.scenes);
      await saveAllScenesToVault(validScenes);
      await saveVaultMeta({
        folders: legacy.folders || [],
        libraries: legacy.libraries || [],
        recentColors: legacy.recentColors || [],
        folderContexts: legacy.folderContexts || {},
        sceneOrder: validScenes.map((s) => s.id),
      });
      return {
        scenes: validScenes,
        folders: legacy.folders || [],
        libraries: legacy.libraries || [],
        recentColors: legacy.recentColors || [],
        folderContexts: legacy.folderContexts || {},
        quarantinedCount,
        blobCount: 0,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export async function saveSceneCheckpointsToVault(
  sceneId: string,
  checkpoints: HistoryCheckpoint[]
): Promise<boolean> {
  if (!hasIndexedDB() || !sceneId) return false;
  try {
    const pruned = pruneCheckpoints(checkpoints, MAX_AUTO_CHECKPOINTS);
    const db = await openVaultV2DB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_CHECKPOINTS, STORE_BLOBS], 'readwrite');
      const blobStore = tx.objectStore(STORE_BLOBS);
      const dehydratedCheckpoints = pruned.map((cp) => {
        const blobs: Record<string, string> = {};
        const elements = dehydrateElements(cp.elements || [], blobs);
        for (const [hash, dataUrl] of Object.entries(blobs)) {
          blobStore.put(dataUrl, hash);
        }
        return { ...cp, elements };
      });
      tx.objectStore(STORE_CHECKPOINTS).put({
        sceneId,
        updatedAtMs: Date.now(),
        checkpoints: dehydratedCheckpoints,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function loadSceneCheckpointsFromVault(
  sceneId: string
): Promise<HistoryCheckpoint[]> {
  if (!hasIndexedDB() || !sceneId) return [];
  try {
    const db = await openVaultV2DB();
    const { checkpoints, blobs } = await new Promise<{
      checkpoints: HistoryCheckpoint[];
      blobs: Record<string, string>;
    }>((resolve, reject) => {
      const tx = db.transaction([STORE_CHECKPOINTS, STORE_BLOBS], 'readonly');
      const cpReq = tx.objectStore(STORE_CHECKPOINTS).get(sceneId);
      const blobStore = tx.objectStore(STORE_BLOBS);
      const bKeysReq = blobStore.getAllKeys();
      const bValsReq = blobStore.getAll();
      tx.oncomplete = () => {
        const blobMap: Record<string, string> = {};
        const keys = bKeysReq.result || [];
        const vals = bValsReq.result || [];
        for (let i = 0; i < keys.length; i++) {
          if (typeof keys[i] === 'string' && typeof vals[i] === 'string') {
            blobMap[keys[i] as string] = vals[i] as string;
          }
        }
        const rec = cpReq.result as { checkpoints?: HistoryCheckpoint[] } | undefined;
        resolve({
          checkpoints: Array.isArray(rec?.checkpoints) ? rec.checkpoints : [],
          blobs: blobMap,
        });
      };
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return checkpoints.map((cp) => ({
      ...cp,
      elements: hydrateElements(cp.elements || [], blobs),
    }));
  } catch {
    return [];
  }
}

export async function getVaultDiagnostics(
  scenes: SceneDocument[]
): Promise<VaultDiagnostics> {
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  let persisted: boolean | null = null;
  let blobCount = 0;
  let checkpointCount = 0;

  if (typeof navigator !== 'undefined' && navigator.storage) {
    try {
      if (navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        usageBytes = typeof est.usage === 'number' ? est.usage : null;
        quotaBytes = typeof est.quota === 'number' ? est.quota : null;
      }
      if (navigator.storage.persisted) {
        persisted = await navigator.storage.persisted();
      }
    } catch {
      // ignore unsupported storage manager errors
    }
  }

  if (hasIndexedDB()) {
    try {
      const db = await openVaultV2DB();
      const counts = await new Promise<{ blobs: number; checkpoints: number }>((resolve) => {
        const tx = db.transaction([STORE_BLOBS, STORE_CHECKPOINTS], 'readonly');
        const bReq = tx.objectStore(STORE_BLOBS).count();
        const cReq = tx.objectStore(STORE_CHECKPOINTS).getAll();
        tx.oncomplete = () => {
          const allCp = (cReq.result || []) as { checkpoints?: unknown[] }[];
          const totalCp = allCp.reduce(
            (sum, rec) => sum + (Array.isArray(rec.checkpoints) ? rec.checkpoints.length : 0),
            0
          );
          resolve({ blobs: bReq.result || 0, checkpoints: totalCp });
        };
        tx.onerror = () => resolve({ blobs: 0, checkpoints: 0 });
      });
      db.close();
      blobCount = counts.blobs;
      checkpointCount = counts.checkpoints;
    } catch {
      // ignore db read errors
    }
  }

  const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  const perSceneBytes = scenes
    .filter((s) => !s.isTrashed)
    .map((s) => {
      const raw = JSON.stringify(s);
      const bytes = encoder ? encoder.encode(raw).length : raw.length * 2;
      return {
        id: s.id,
        title: s.title,
        elementCount: (s.elements || []).filter((e) => !e.isDeleted).length,
        pageCount: s.pages && s.pages.length > 0 ? s.pages.length : 1,
        bytes,
      };
    })
    .sort((a, b) => b.bytes - a.bytes);

  const estimatedVaultBytes = perSceneBytes.reduce((sum, s) => sum + s.bytes, 0);

  return {
    usageBytes,
    quotaBytes,
    persisted,
    estimatedVaultBytes,
    sceneCount: perSceneBytes.length,
    blobCount,
    checkpointCount,
    perSceneBytes,
  };
}

export async function requestPersistentVaultStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

// Backwards-compatible convenience wrapper
export async function saveVaultSnapshotToIndexedDB(
  snapshot: Omit<OfflineVaultSnapshot, 'format' | 'version' | 'exportedAt'>
): Promise<boolean> {
  const okScenes = await saveAllScenesToVault(snapshot.scenes);
  const okMeta = await saveVaultMeta({
    folders: snapshot.folders,
    libraries: snapshot.libraries,
    recentColors: snapshot.recentColors,
    folderContexts: snapshot.folderContexts,
    sceneOrder: snapshot.scenes.map((s) => s.id),
  });
  return okScenes && okMeta;
}

export async function loadVaultSnapshotFromIndexedDB(): Promise<OfflineVaultSnapshot | null> {
  const loaded = await loadFullVaultFromIndexedDB();
  if (!loaded) return null;
  return {
    format: 'velum-offline-vault',
    version: 2,
    exportedAt: new Date().toISOString(),
    scenes: loaded.scenes,
    folders: loaded.folders,
    libraries: loaded.libraries,
    recentColors: loaded.recentColors,
    folderContexts: loaded.folderContexts,
  };
}

export async function exportAllCheckpointsFromVault(): Promise<Record<string, HistoryCheckpoint[]>> {
  if (!hasIndexedDB()) return {};
  try {
    const db = await openVaultV2DB();
    const result = await new Promise<Record<string, HistoryCheckpoint[]>>((resolve) => {
      const tx = db.transaction([STORE_CHECKPOINTS], 'readonly');
      const store = tx.objectStore(STORE_CHECKPOINTS);
      const keysReq = store.getAllKeys();
      const valsReq = store.getAll();
      tx.oncomplete = () => {
        const out: Record<string, HistoryCheckpoint[]> = {};
        const keys = keysReq.result || [];
        const vals = valsReq.result || [];
        for (let i = 0; i < keys.length; i++) {
          const rec = vals[i] as { checkpoints?: HistoryCheckpoint[] } | undefined;
          if (typeof keys[i] === 'string' && Array.isArray(rec?.checkpoints)) {
            out[keys[i] as string] = rec.checkpoints;
          }
        }
        resolve(out);
      };
      tx.onerror = () => resolve({});
    });
    db.close();
    return result;
  } catch {
    return {};
  }
}

export async function importCheckpointsToVault(
  checkpointsByScene: Record<string, HistoryCheckpoint[]> | undefined
): Promise<void> {
  if (!hasIndexedDB() || !checkpointsByScene || typeof checkpointsByScene !== 'object') return;
  try {
    const db = await openVaultV2DB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction([STORE_CHECKPOINTS], 'readwrite');
      const store = tx.objectStore(STORE_CHECKPOINTS);
      for (const [sceneId, checkpoints] of Object.entries(checkpointsByScene)) {
        if (typeof sceneId === 'string' && Array.isArray(checkpoints)) {
          store.put({ sceneId, checkpoints });
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore storage errors
  }
}

export function serializeVaultBackup(
  data: Omit<OfflineVaultSnapshot, 'format' | 'version' | 'exportedAt'>
): string {
  const payload: OfflineVaultSnapshot = {
    format: 'calque-offline-vault',
    version: 2,
    exportedAt: new Date().toISOString(),
    scenes: data.scenes,
    folders: data.folders,
    libraries: data.libraries,
    recentColors: data.recentColors.slice(0, 16),
    ...(data.members ? { members: data.members } : {}),
    ...(data.policies ? { policies: data.policies } : {}),
    ...(data.projectSpaces ? { projectSpaces: data.projectSpaces } : {}),
    ...(data.notifications ? { notifications: data.notifications } : {}),
    ...(data.folderContexts ? { folderContexts: data.folderContexts } : {}),
    ...(data.checkpointsByScene ? { checkpointsByScene: data.checkpointsByScene } : {}),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseVaultBackup(rawJson: string): OfflineVaultSnapshot | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<OfflineVaultSnapshot>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      (parsed.format !== 'velum-offline-vault' && parsed.format !== 'calque-offline-vault')
    ) {
      return null;
    }
    if (!Array.isArray(parsed.scenes) || !Array.isArray(parsed.folders)) return null;
    const { validScenes } = validateAndQuarantineScenes(parsed.scenes);
    if (parsed.scenes.length > 0 && validScenes.length === 0) return null;

    const validFolders = parsed.folders.filter(
      (f): f is WorkspaceFolder =>
        Boolean(f && typeof f === 'object' && typeof f.id === 'string' && typeof f.name === 'string')
    );
    if (parsed.folders.length > 0 && validFolders.length === 0) return null;

    return {
      format: parsed.format,
      version: parsed.version === 2 ? 2 : 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      scenes: validScenes,
      folders: validFolders,
      libraries: Array.isArray(parsed.libraries) ? parsed.libraries : [],
      members: Array.isArray(parsed.members) ? parsed.members : undefined,
      policies:
        parsed.policies && typeof parsed.policies === 'object' && !Array.isArray(parsed.policies)
          ? parsed.policies
          : undefined,
      projectSpaces: Array.isArray(parsed.projectSpaces)
        ? (parsed.projectSpaces.filter((s): s is ProjectSpace => Boolean(s && typeof s === 'object' && typeof (s as ProjectSpace).id === 'string')))
        : undefined,
      notifications: Array.isArray(parsed.notifications)
        ? (parsed.notifications.filter((n): n is SuiteNotification => Boolean(n && typeof n === 'object' && typeof (n as SuiteNotification).id === 'string')))
        : undefined,
      recentColors: Array.isArray(parsed.recentColors)
        ? parsed.recentColors.filter((c): c is string => typeof c === 'string').slice(0, 16)
        : [],
      folderContexts:
        parsed.folderContexts && typeof parsed.folderContexts === 'object'
          ? parsed.folderContexts
          : undefined,
      checkpointsByScene:
        parsed.checkpointsByScene && typeof parsed.checkpointsByScene === 'object'
          ? parsed.checkpointsByScene
          : undefined,
    };
  } catch {
    return null;
  }
}

export function estimateVaultSizeBytes(
  data: Omit<OfflineVaultSnapshot, 'format' | 'version' | 'exportedAt'>
): number {
  const serialized = serializeVaultBackup(data);
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(serialized).length;
  }
  return serialized.length * 2;
}

export function formatStorageBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function loadRecentColors(): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(RECENT_COLORS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((c): c is string => typeof c === 'string').slice(0, 12);
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function recordRecentColor(color: string, current: string[]): string[] {
  const normalized = color.trim();
  if (!normalized || normalized === 'transparent') return current;
  const next = [normalized, ...current.filter((c) => c.toLowerCase() !== normalized.toLowerCase())].slice(0, 12);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage errors
  }
  return next;
}
