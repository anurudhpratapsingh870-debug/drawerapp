import type { ElementType } from '../../types/excalidraw';

export interface StudioToolSpec {
  readonly id: ElementType;
  readonly shortcut: string;
  readonly label: string;
  readonly group: 'select' | 'shape' | 'connect' | 'annotate' | 'structure';
}

export const SCHEMA_TOOLS: ReadonlyArray<StudioToolSpec> = Object.freeze([
  { id: 'selection', shortcut: 'V', label: 'Select', group: 'select' },
  { id: 'rectangle', shortcut: 'R', label: 'Service Box', group: 'shape' },
  { id: 'ellipse', shortcut: 'O', label: 'Ellipse', group: 'shape' },
  { id: 'arrow', shortcut: 'A', label: 'Connector', group: 'connect' },
  { id: 'line', shortcut: 'L', label: 'Line', group: 'connect' },
  { id: 'freedraw', shortcut: 'D', label: 'Free Draw', group: 'annotate' },
  { id: 'text', shortcut: 'T', label: 'Text', group: 'annotate' },
  { id: 'comment', shortcut: 'C', label: 'Comment', group: 'annotate' },
]);
