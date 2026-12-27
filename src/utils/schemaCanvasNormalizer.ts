import type { ExcalidrawElement } from '../types/excalidraw';

/**
 * Checks whether a Schema canvas contains legacy sketchy/hand-drawn or
 * non-flat-vector elements (e.g. from older saved `.yjs` rooms before
 * crisp `#FFFFFF` flat vector defaults landed).
 */
export function hasLegacySketchElements(elements: ExcalidrawElement[]): boolean {
  for (const el of elements) {
    if (el.isDeleted || el.isHidden) continue;
    if (el.type === 'freedraw' || el.type === 'image') continue;
    if ((el.roughness ?? 0) > 0) return true;
    if (el.fillStyle === 'hachure' || el.fillStyle === 'cross-hatch' || el.fillStyle === 'gradient') return true;
    if (el.gradientConfig || el.gradientEndColor) return true;
    if (el.fontFamily === 1 || el.fontFamily === 5) return true;
    const bg = (el.backgroundColor || '').toLowerCase();
    if (bg.startsWith('linear-gradient') || bg.startsWith('radial-gradient')) return true;
  }
  return false;
}

/**
 * Non-destructively converts legacy sketchy/gradient elements inside a Schema
 * room to crisp flat architectural vector styling while preserving labels,
 * positions, bindings, icons, and undo/redo history.
 */
export function normalizeElementsToCrispVector(
  elements: ExcalidrawElement[],
  theme: 'light' | 'dark' = 'light'
): { elements: ExcalidrawElement[]; changedCount: number } {
  const defaultFill = theme === 'dark' ? '#181a1f' : '#ffffff';
  const defaultStroke = theme === 'dark' ? '#e4e4e7' : '#111216';
  let changedCount = 0;

  const next = elements.map((el) => {
    if (el.isDeleted || el.type === 'freedraw' || el.type === 'image') return el;

    let changed = false;
    const patch: Partial<ExcalidrawElement> = {};

    if ((el.roughness ?? 0) !== 0) {
      patch.roughness = 0;
      changed = true;
    }
    if ((el.bowing ?? 0) !== 0) {
      patch.bowing = 0;
      changed = true;
    }
    if (el.fillStyle === 'hachure' || el.fillStyle === 'cross-hatch' || el.fillStyle === 'gradient') {
      patch.fillStyle = 'solid';
      changed = true;
    }
    if (el.gradientConfig !== undefined) {
      patch.gradientConfig = undefined;
      changed = true;
    }
    if (el.gradientEndColor !== undefined) {
      patch.gradientEndColor = undefined;
      changed = true;
    }
    if (el.type !== 'arrow' && el.type !== 'line' && el.type !== 'text') {
      const bg = (el.backgroundColor || '').toLowerCase().trim();
      if (
        !bg ||
        bg.startsWith('linear-gradient') ||
        bg.startsWith('radial-gradient') ||
        bg === '#eff6ff' ||
        bg === '#dbeafe' ||
        bg === '#eef2ff' ||
        bg === '#f0f7ff'
      ) {
        if (el.backgroundColor !== defaultFill && el.backgroundColor !== 'transparent') {
          patch.backgroundColor = defaultFill;
          changed = true;
        }
      }
      if (el.strokeWidth !== 1.5 && (el.strokeWidth ?? 0) > 1.5) {
        patch.strokeWidth = 1.5;
        changed = true;
      }
      const sc = (el.strokeColor || '').toLowerCase();
      if (sc === '#3b82f6' || sc === '#2563eb' || sc === '#1d4ed8') {
        patch.strokeColor = defaultStroke;
        changed = true;
      }
    }
    if (el.fontFamily === 1 || el.fontFamily === 5) {
      patch.fontFamily = 7;
      changed = true;
    }

    if (!changed) return el;
    changedCount += 1;
    return { ...el, ...patch, version: (el.version || 0) + 1 };
  });

  return { elements: next, changedCount };
}
