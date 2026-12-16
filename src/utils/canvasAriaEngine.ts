import { CommentThread, ExcalidrawElement } from '../types/excalidraw';
import { getNormalizedBounds } from './excalidrawEngine';
import { isStickyHiddenByPrivateBrainstorm } from './huddleEngine';

export interface CanvasAriaNode {
  id: string;
  type: ExcalidrawElement['type'];
  roleLabel: string;
  accessibleName: string;
  frameName?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  selected: boolean;
  locked: boolean;
  hiddenByCurtain: boolean;
}

const TYPE_LABEL_MAP: Record<ExcalidrawElement['type'], string> = {
  rectangle: 'Rectangle',
  diamond: 'Decision Diamond',
  ellipse: 'Ellipse',
  arrow: 'Connector Arrow',
  line: 'Line',
  freedraw: 'Freehand Ink',
  text: 'Text Block',
  sticky: 'Sticky Note',
  image: 'Image',
  frame: 'Section Frame',
  table: 'Data Table',
  callout: 'Callout Pin',
};

export function getElementReadableLabel(el: ExcalidrawElement): string {
  const tableTitle = el.tableData?.rows?.[0]?.[0];
  const raw =
    el.type === 'frame'
      ? el.frameName || el.text
      : el.text || tableTitle || el.embedTitle || el.frameName;
  const clean = (raw || '').replace(/\s+/g, ' ').trim();
  if (clean) return clean.slice(0, 120);
  if (el.shapeVariant) return el.shapeVariant;
  return 'Unlabeled';
}

/**
 * Projects visible canvas geometry into an accessible semantic tree ordered by
 * containers (frames) first and top-to-bottom / left-to-right reading order.
 */
export function buildCanvasAriaNodes(
  elements: ExcalidrawElement[],
  selectedIds: string[],
  commentThreads: CommentThread[] = [],
  options?: { privateBrainstormActive?: boolean; currentUserName?: string }
): CanvasAriaNode[] {
  const visible = elements.filter((e) => !e.isDeleted);
  if (visible.length === 0) return [];

  const selectedSet = new Set(selectedIds);
  const byId = new Map(visible.map((e) => [e.id, e]));
  const frames = visible.filter((e) => e.type === 'frame');

  const sorted = [...visible].sort((a, b) => {
    if (a.type === 'frame' && b.type !== 'frame') return -1;
    if (b.type === 'frame' && a.type !== 'frame') return 1;
    const dy = Math.round((a.y - b.y) / 32);
    if (dy !== 0) return dy;
    return a.x - b.x;
  });

  return sorted.map((el) => {
    const b = getNormalizedBounds(el);
    const parentFrame =
      el.type !== 'frame'
        ? frames.find((f) => {
            const fb = getNormalizedBounds(f);
            return (
              b.centerX >= fb.minX &&
              b.centerX <= fb.maxX &&
              b.centerY >= fb.minY &&
              b.centerY <= fb.maxY
            );
          })
        : undefined;

    const hiddenByBlind = Boolean(
      options?.privateBrainstormActive &&
        isStickyHiddenByPrivateBrainstorm(el, true, options.currentUserName)
    );
    const roleLabel = TYPE_LABEL_MAP[el.type] || el.type;
    const baseLabel = hiddenByBlind ? 'Private Idea (hidden until reveal)' : getElementReadableLabel(el);

    let connectionDesc = '';
    if ((el.type === 'arrow' || el.type === 'line') && (el.startBinding?.elementId || el.endBinding?.elementId)) {
      const fromEl = el.startBinding?.elementId ? byId.get(el.startBinding.elementId) : undefined;
      const toEl = el.endBinding?.elementId ? byId.get(el.endBinding.elementId) : undefined;
      const fromText = fromEl ? getElementReadableLabel(fromEl) : 'canvas point';
      const toText = toEl ? getElementReadableLabel(toEl) : 'canvas point';
      connectionDesc = ` connecting ${fromText} to ${toText}`;
    }

    const metaParts: string[] = [];
    if (el.type === 'sticky' && typeof el.votes === 'number' && el.votes > 0) {
      metaParts.push(`${el.votes} vote${el.votes === 1 ? '' : 's'}`);
    }
    if (el.authorName) {
      metaParts.push(`by ${el.authorName}`);
    }
    if (parentFrame) {
      metaParts.push(`inside frame ${getElementReadableLabel(parentFrame)}`);
    }
    if (el.locked || el.facilitatorLocked) {
      metaParts.push('locked');
    }
    if (el.link) {
      metaParts.push('linked issue');
    }

    const nearbyOpenComments = commentThreads.filter(
      (c) => !c.resolved && Math.abs(c.x - b.centerX) <= 140 && Math.abs(c.y - b.centerY) <= 140
    ).length;
    if (nearbyOpenComments > 0) {
      metaParts.push(`${nearbyOpenComments} comment${nearbyOpenComments === 1 ? '' : 's'}`);
    }

    const accessibleName = `${roleLabel}: ${baseLabel}${connectionDesc}${
      metaParts.length > 0 ? ` (${metaParts.join(', ')})` : ''
    }`;

    return {
      id: el.id,
      type: el.type,
      roleLabel,
      accessibleName,
      frameName: parentFrame ? getElementReadableLabel(parentFrame) : undefined,
      x: Math.round(b.minX),
      y: Math.round(b.minY),
      width: Math.round(b.width),
      height: Math.round(b.height),
      selected: selectedSet.has(el.id),
      locked: Boolean(el.locked || el.facilitatorLocked),
      hiddenByCurtain: Boolean((el.type === 'frame' && el.sectionCollapsed) || hiddenByBlind),
    };
  });
}

export function formatSelectionLiveAnnouncement(
  selectedElements: ExcalidrawElement[],
  totalVisibleCount: number
): string {
  if (selectedElements.length === 0) {
    return `Canvas ready (${totalVisibleCount} element${totalVisibleCount === 1 ? '' : 's'}). Use Tab to focus an element.`;
  }
  if (selectedElements.length === 1) {
    const el = selectedElements[0];
    const label = getElementReadableLabel(el);
    const kind = TYPE_LABEL_MAP[el.type] || el.type;
    const lockedHint = el.locked || el.facilitatorLocked ? ', locked' : '';
    return `Selected ${kind}: ${label}${lockedHint}. Press Enter to edit or Arrow keys to move.`;
  }
  return `Selected ${selectedElements.length} canvas elements out of ${totalVisibleCount}. Use Arrow keys to nudge or Delete to remove.`;
}
