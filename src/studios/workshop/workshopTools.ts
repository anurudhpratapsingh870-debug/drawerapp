import type { ElementType } from '../../types/excalidraw';

export interface WorkshopToolSpec {
  readonly id: ElementType;
  readonly shortcut: string;
  readonly label: string;
  readonly group: 'nav' | 'ideate' | 'draw' | 'structure';
}

export const WORKSHOP_TOOLS: ReadonlyArray<WorkshopToolSpec> = Object.freeze([
  { id: 'selection', shortcut: 'V', label: 'Select', group: 'nav' },
  { id: 'hand', shortcut: 'H', label: 'Pan', group: 'nav' },
  { id: 'sticky', shortcut: 'S', label: 'Sticky Note', group: 'ideate' },
  { id: 'rectangle', shortcut: 'R', label: 'Shape', group: 'structure' },
  { id: 'arrow', shortcut: 'A', label: 'Connector', group: 'structure' },
  { id: 'freedraw', shortcut: 'P', label: 'Marker', group: 'draw' },
  { id: 'eraser', shortcut: 'E', label: 'Eraser', group: 'draw' },
  { id: 'text', shortcut: 'T', label: 'Text', group: 'ideate' },
  { id: 'frame', shortcut: 'F', label: 'Zone', group: 'structure' },
  { id: 'comment', shortcut: 'C', label: 'Comment', group: 'ideate' },
]);
