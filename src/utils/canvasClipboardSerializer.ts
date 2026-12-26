import type { ExcalidrawElement } from '../types/excalidraw';

export interface CanvasClipboardEnvelope {
  type: 'calque-canvas-clipboard';
  version: 1;
  elements: ExcalidrawElement[];
}

function defaultIdFactory(prefix = 'el'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Serializes a selected set of canvas elements into a versioned clipboard envelope
 * (deep-cloned so later mutations never corrupt the clipboard buffer).
 */
export function serializeCanvasClipboard(elements: ExcalidrawElement[]): CanvasClipboardEnvelope {
  const cloned = elements.map((el) => ({
    ...el,
    points: el.points ? el.points.map((pt) => ({ ...pt })) : undefined,
    groupIds: el.groupIds ? [...el.groupIds] : undefined,
    startBinding: el.startBinding ? { ...el.startBinding } : el.startBinding ?? null,
    endBinding: el.endBinding ? { ...el.endBinding } : el.endBinding ?? null,
    controlPoint: el.controlPoint ? { ...el.controlPoint } : el.controlPoint ?? null,
  }));
  return {
    type: 'calque-canvas-clipboard',
    version: 1,
    elements: cloned,
  };
}

/**
 * Safely parses a JSON string into a clipboard element list (returns null if invalid).
 */
export function parseCanvasClipboardJson(raw: string): ExcalidrawElement[] | null {
  try {
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      parsed.type === 'calque-canvas-clipboard' &&
      Array.isArray(parsed.elements)
    ) {
      return parsed.elements as ExcalidrawElement[];
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Instantiates pasted elements with fresh unique IDs, remapped bindings,
 * remapped groupIds & frameIds, and a configurable world-space offset.
 */
export function materializePastedElements(
  clipboardElements: ExcalidrawElement[],
  options?: {
    offsetX?: number;
    offsetY?: number;
    dropExternalBindings?: boolean;
    unlockPasted?: boolean;
    idFactory?: (prefix?: string) => string;
  }
): ExcalidrawElement[] {
  const offsetX = options?.offsetX ?? 24;
  const offsetY = options?.offsetY ?? 24;
  const dropExternalBindings = options?.dropExternalBindings ?? true;
  const unlockPasted = options?.unlockPasted ?? true;
  const makeId = options?.idFactory ?? defaultIdFactory;

  const idMap = new Map<string, string>();
  const groupIdMap = new Map<string, string>();

  for (const el of clipboardElements) {
    idMap.set(el.id, makeId('el'));
    if (el.groupIds) {
      for (const gid of el.groupIds) {
        if (!groupIdMap.has(gid)) {
          groupIdMap.set(gid, makeId('grp'));
        }
      }
    }
  }

  return clipboardElements.map((el) => {
    const nextId = idMap.get(el.id) ?? makeId('el');
    const nextFrameId = el.frameId
      ? idMap.get(el.frameId) ?? (dropExternalBindings ? undefined : el.frameId)
      : undefined;
    const nextMindmapParentId = el.mindmapParentId
      ? idMap.get(el.mindmapParentId) ?? (dropExternalBindings ? undefined : el.mindmapParentId)
      : undefined;
    const nextGroupIds = el.groupIds
      ? el.groupIds.map((gid) => groupIdMap.get(gid) ?? gid)
      : undefined;

    const remapBinding = (binding: ExcalidrawElement['startBinding']) => {
      if (!binding) return null;
      const mappedTarget = idMap.get(binding.elementId);
      if (mappedTarget) {
        return { ...binding, elementId: mappedTarget };
      }
      return dropExternalBindings ? null : { ...binding };
    };

    return {
      ...el,
      id: nextId,
      x: el.x + offsetX,
      y: el.y + offsetY,
      locked: unlockPasted ? false : el.locked,
      frameId: nextFrameId,
      mindmapParentId: nextMindmapParentId,
      groupIds: nextGroupIds,
      startBinding: remapBinding(el.startBinding),
      endBinding: remapBinding(el.endBinding),
      points: el.points ? el.points.map((pt) => ({ ...pt })) : undefined,
      controlPoint: el.controlPoint ? { ...el.controlPoint } : el.controlPoint ?? null,
      version: 1,
      isDeleted: false,
    };
  });
}
