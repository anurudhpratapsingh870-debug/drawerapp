import { ExcalidrawElement } from '../types/excalidraw';

export interface ModifiedElementDiff {
  current: ExcalidrawElement;
  previous: ExcalidrawElement;
  changes: ('moved' | 'resized' | 'text' | 'style' | 'table')[];
}

export interface SceneDiffResult {
  added: ExcalidrawElement[];
  removed: ExcalidrawElement[];
  modified: ModifiedElementDiff[];
  unchangedCount: number;
  addedIds: Set<string>;
  modifiedIds: Set<string>;
}

function detectChanges(
  prev: ExcalidrawElement,
  curr: ExcalidrawElement
): ('moved' | 'resized' | 'text' | 'style' | 'table')[] {
  const changes: ('moved' | 'resized' | 'text' | 'style' | 'table')[] = [];

  if (Math.abs(prev.x - curr.x) > 1.5 || Math.abs(prev.y - curr.y) > 1.5) {
    changes.push('moved');
  }
  if (
    Math.abs(prev.width - curr.width) > 1.5 ||
    Math.abs(prev.height - curr.height) > 1.5
  ) {
    changes.push('resized');
  }
  if ((prev.text || '') !== (curr.text || '') || (prev.frameName || '') !== (curr.frameName || '')) {
    changes.push('text');
  }
  if (
    prev.strokeColor !== curr.strokeColor ||
    prev.backgroundColor !== curr.backgroundColor ||
    prev.strokeStyle !== curr.strokeStyle ||
    prev.fillStyle !== curr.fillStyle ||
    prev.shapeVariant !== curr.shapeVariant
  ) {
    changes.push('style');
  }
  if (
    (prev.tableData || curr.tableData) &&
    JSON.stringify(prev.tableData || null) !== JSON.stringify(curr.tableData || null)
  ) {
    changes.push('table');
  }

  return changes;
}

/**
 * Deterministic element-level visual diff between a baseline checkpoint and current canvas state.
 */
export function computeSceneDiff(
  baselineElements: ExcalidrawElement[],
  currentElements: ExcalidrawElement[]
): SceneDiffResult {
  const baseActive = baselineElements.filter((e) => !e.isDeleted);
  const currActive = currentElements.filter((e) => !e.isDeleted);

  const baseMap = new Map(baseActive.map((e) => [e.id, e]));
  const currMap = new Map(currActive.map((e) => [e.id, e]));

  const added: ExcalidrawElement[] = [];
  const removed: ExcalidrawElement[] = [];
  const modified: ModifiedElementDiff[] = [];
  const addedIds = new Set<string>();
  const modifiedIds = new Set<string>();
  let unchangedCount = 0;

  for (const curr of currActive) {
    const prev = baseMap.get(curr.id);
    if (!prev) {
      added.push(curr);
      addedIds.add(curr.id);
    } else {
      const changes = detectChanges(prev, curr);
      if (changes.length > 0) {
        modified.push({ current: curr, previous: prev, changes });
        modifiedIds.add(curr.id);
      } else {
        unchangedCount++;
      }
    }
  }

  for (const prev of baseActive) {
    if (!currMap.has(prev.id)) {
      removed.push(prev);
    }
  }

  return {
    added,
    removed,
    modified,
    unchangedCount,
    addedIds,
    modifiedIds,
  };
}
