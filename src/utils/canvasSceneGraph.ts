import type { ExcalidrawElement } from '../types/excalidraw';
import { getNormalizedBounds, type BoundsRect } from './excalidrawGeometry';

export interface SceneGraphIndex {
  byId: Map<string, ExcalidrawElement>;
  childrenByFrameId: Map<string, ExcalidrawElement[]>;
  roots: ExcalidrawElement[];
  zIndexById: Map<string, number>;
}

/**
 * Builds an immutable O(N) scene graph index for fast parent/child frame lookups,
 * z-order sorting, and cycle-safe container traversal.
 */
export function buildSceneGraph(elements: ExcalidrawElement[]): SceneGraphIndex {
  const byId = new Map<string, ExcalidrawElement>();
  const childrenByFrameId = new Map<string, ExcalidrawElement[]>();
  const zIndexById = new Map<string, number>();
  const roots: ExcalidrawElement[] = [];

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    if (el.isDeleted) continue;
    byId.set(el.id, el);
    zIndexById.set(el.id, i);
  }

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    if (el.isDeleted) continue;
    const parentId = el.frameId;
    if (parentId && parentId !== el.id && byId.has(parentId)) {
      let list = childrenByFrameId.get(parentId);
      if (!list) {
        list = [];
        childrenByFrameId.set(parentId, list);
      }
      list.push(el);
    } else {
      roots.push(el);
    }
  }

  return { byId, childrenByFrameId, roots, zIndexById };
}

/**
 * Cycle-safe check whether `candidateParentId` is the same as or inside `elementId`.
 */
export function wouldCreateFrameCycle(
  graph: SceneGraphIndex,
  elementId: string,
  candidateParentId: string | null
): boolean {
  let cursor = candidateParentId;
  const visited = new Set<string>();
  while (cursor) {
    if (cursor === elementId) return true;
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = graph.byId.get(cursor)?.frameId ?? null;
  }
  return false;
}

/**
 * Collects all descendant elements inside a frame in stable z-order (cycle-safe).
 */
export function getFrameDescendants(
  graph: SceneGraphIndex,
  frameId: string
): ExcalidrawElement[] {
  const result: ExcalidrawElement[] = [];
  const visited = new Set<string>([frameId]);
  const stack: string[] = [frameId];

  while (stack.length > 0) {
    const currentId = stack.pop()!;
    const kids = graph.childrenByFrameId.get(currentId);
    if (!kids) continue;
    for (const child of kids) {
      if (visited.has(child.id)) continue;
      visited.add(child.id);
      result.push(child);
      stack.push(child.id);
    }
  }

  result.sort((a, b) => (graph.zIndexById.get(a.id) ?? 0) - (graph.zIndexById.get(b.id) ?? 0));
  return result;
}

/**
 * Finds the topmost enclosing frame whose bounds contain the given element's center.
 */
export function findEnclosingFrameId(
  graph: SceneGraphIndex,
  element: ExcalidrawElement,
  excludeIds?: Set<string>
): string | null {
  const b = getNormalizedBounds(element);
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;

  let bestId: string | null = null;
  let bestZ = -1;

  for (const el of graph.byId.values()) {
    if (el.type !== 'frame') continue;
    if (el.id === element.id || excludeIds?.has(el.id)) continue;
    if (wouldCreateFrameCycle(graph, element.id, el.id)) continue;

    const fb = getNormalizedBounds(el);
    if (cx >= fb.minX && cx <= fb.maxX && cy >= fb.minY && cy <= fb.maxY) {
      const z = graph.zIndexById.get(el.id) ?? -1;
      if (z > bestZ) {
        bestZ = z;
        bestId = el.id;
      }
    }
  }

  return bestId;
}

/**
 * Reparents elements into a target frame (or detaches when `targetFrameId === null`)
 * without mutating the source array or introducing cycles.
 */
export function reparentElements(
  elements: ExcalidrawElement[],
  ids: Iterable<string>,
  targetFrameId: string | null
): ExcalidrawElement[] {
  const idSet = new Set(ids);
  if (idSet.size === 0) return elements;
  const graph = buildSceneGraph(elements);

  let changed = false;
  const next = elements.map((el) => {
    if (!idSet.has(el.id) || el.isDeleted) return el;
    const safeTarget =
      targetFrameId && !wouldCreateFrameCycle(graph, el.id, targetFrameId)
        ? targetFrameId
        : undefined;
    if ((el.frameId ?? undefined) === safeTarget) return el;
    changed = true;
    return { ...el, frameId: safeTarget };
  });

  return changed ? next : elements;
}

/**
 * Computes the intersected world-space clipping bounds for an element nested in 1+ frames.
 */
export function getEffectiveClipBounds(
  graph: SceneGraphIndex,
  element: ExcalidrawElement
): BoundsRect | null {
  let clip: BoundsRect | null = null;
  let cursor = element.frameId ?? null;
  const visited = new Set<string>([element.id]);

  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const parent = graph.byId.get(cursor);
    if (!parent) break;
    if (parent.type === 'frame') {
      const fb = getNormalizedBounds(parent);
      if (!clip) {
        clip = { ...fb };
      } else {
        clip = {
          minX: Math.max(clip.minX, fb.minX),
          minY: Math.max(clip.minY, fb.minY),
          maxX: Math.min(clip.maxX, fb.maxX),
          maxY: Math.min(clip.maxY, fb.maxY),
          width: 0,
          height: 0,
          centerX: 0,
          centerY: 0,
        };
      }
    }
    cursor = parent.frameId ?? null;
  }

  if (!clip) return null;
  clip.width = Math.max(0, clip.maxX - clip.minX);
  clip.height = Math.max(0, clip.maxY - clip.minY);
  clip.centerX = clip.minX + clip.width / 2;
  clip.centerY = clip.minY + clip.height / 2;
  return clip;
}
