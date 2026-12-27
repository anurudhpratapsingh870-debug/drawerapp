/**
 * Pure validation & normalization helpers for Velum workspace backend persistence.
 * Shared between the Express server API and client synchronization service.
 */

export interface PersistedWorkspacePayload {
  version: number;
  updatedAt: string;
  scenes: unknown[];
  folders: unknown[];
  libraries: unknown[];
  folderContexts: Record<string, string>;
  projectSpaces?: unknown[];
  notifications?: unknown[];
}

const MAX_SCENES = 250;
const MAX_FOLDERS = 120;
const MAX_LIBRARIES = 250;
const MAX_SPACES = 100;
const MAX_NOTIFICATIONS = 200;

export function isValidSceneRecord(raw: unknown): raw is Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    obj.id.trim().length > 0 &&
    typeof obj.title === 'string' &&
    Array.isArray(obj.elements)
  );
}

export function isValidFolderRecord(raw: unknown): raw is Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  return typeof obj.id === 'string' && obj.id.trim().length > 0 && typeof obj.name === 'string';
}

export function sanitizeWorkspacePayload(input: unknown): {
  ok: true;
  payload: PersistedWorkspacePayload;
} | {
  ok: false;
  error: string;
} {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'Workspace payload must be a JSON object.' };
  }
  const raw = input as Record<string, unknown>;
  if (!Array.isArray(raw.scenes)) {
    return { ok: false, error: 'Workspace payload requires a scenes array.' };
  }
  if (!Array.isArray(raw.folders)) {
    return { ok: false, error: 'Workspace payload requires a folders array.' };
  }

  const parseSceneUpdatedAtMs = (rawUpdated: unknown): number => {
    if (typeof rawUpdated === 'number' && Number.isFinite(rawUpdated)) return rawUpdated;
    if (typeof rawUpdated === 'string') {
      const trimmed = rawUpdated.trim().toLowerCase();
      if (trimmed === 'just now') return Date.now();
      const parsed = Date.parse(rawUpdated);
      if (Number.isFinite(parsed)) return parsed;
    }
    return 0;
  };
  const rawValidScenes = raw.scenes.filter(isValidSceneRecord);
  const dedupedById = new Map<string, Record<string, unknown>>();
  for (const sc of rawValidScenes) {
    const id = String(sc.id);
    const existing = dedupedById.get(id);
    if (!existing || parseSceneUpdatedAtMs(sc.updatedAt) >= parseSceneUpdatedAtMs(existing.updatedAt)) {
      dedupedById.set(id, sc);
    }
  }
  const filterValidElements = (rawEls: unknown): unknown[] =>
    Array.isArray(rawEls)
      ? rawEls
          .filter((el) => {
            if (!el || typeof el !== 'object' || Array.isArray(el)) return false;
            const obj = el as Record<string, unknown>;
            return (
              typeof obj.id === 'string' &&
              obj.id.trim().length > 0 &&
              typeof obj.type === 'string' &&
              obj.type.trim().length > 0
            );
          })
          .map((el) => {
            const obj = el as Record<string, unknown>;
            const safeNum = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
            return {
              ...obj,
              x: safeNum(obj.x),
              y: safeNum(obj.y),
              width: safeNum(obj.width),
              height: safeNum(obj.height),
            };
          })
      : [];

  const scenes = Array.from(dedupedById.values())
    .slice(0, MAX_SCENES)
    .map((sc) => ({
      ...sc,
      elements: filterValidElements(sc.elements),
      ...(Array.isArray(sc.pages)
        ? {
            pages: sc.pages
              .filter((p) => Boolean(p && typeof p === 'object' && !Array.isArray(p) && typeof (p as Record<string, unknown>).id === 'string'))
              .map((p) => {
                const pageObj = p as Record<string, unknown>;
                return {
                  ...pageObj,
                  elements: filterValidElements(pageObj.elements),
                };
              }),
          }
        : {}),
    }));
  const folders = raw.folders.filter(isValidFolderRecord).slice(0, MAX_FOLDERS);
  const libraries = Array.isArray(raw.libraries)
    ? raw.libraries.filter((item) => item && typeof item === 'object' && !Array.isArray(item)).slice(0, MAX_LIBRARIES)
    : [];

  const folderContexts: Record<string, string> = {};
  if (raw.folderContexts && typeof raw.folderContexts === 'object' && !Array.isArray(raw.folderContexts)) {
    for (const [key, value] of Object.entries(raw.folderContexts as Record<string, unknown>)) {
      if (typeof key === 'string' && key.length <= 128 && typeof value === 'string') {
        folderContexts[key] = value.slice(0, 4000);
      }
    }
  }

  const projectSpaces = Array.isArray(raw.projectSpaces)
    ? raw.projectSpaces.filter((item) => item && typeof item === 'object' && !Array.isArray(item)).slice(0, MAX_SPACES)
    : undefined;
  const notifications = Array.isArray(raw.notifications)
    ? raw.notifications.filter((item) => item && typeof item === 'object' && !Array.isArray(item)).slice(0, MAX_NOTIFICATIONS)
    : undefined;

  return {
    ok: true,
    payload: {
      version: 1,
      updatedAt:
        typeof raw.updatedAt === 'string' && raw.updatedAt.trim().length > 0
          ? raw.updatedAt
          : new Date().toISOString(),
      scenes,
      folders,
      libraries,
      folderContexts,
      ...(projectSpaces !== undefined ? { projectSpaces } : {}),
      ...(notifications !== undefined ? { notifications } : {}),
    },
  };
}

export function computeCanvasHdDpr(devicePixelRatio: number | undefined | null): number {
  const raw = typeof devicePixelRatio === 'number' && Number.isFinite(devicePixelRatio) ? devicePixelRatio : 1;
  // Match exact physical display density (capped at 3x) so 1px strokes and typography render 1:1
  // without bilinear downsampling blur on 1x / 1.25x / 1.5x Windows displays.
  return Math.min(3, Math.max(1, raw));
}
