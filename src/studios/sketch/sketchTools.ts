import type { ElementType } from '../../types/excalidraw';

export interface SketchToolSpec {
  readonly id: ElementType;
  readonly shortcut: string;
  readonly label: string;
  readonly group: 'nav' | 'draw' | 'shape' | 'annotate';
}

export const SKETCH_TOOLS: ReadonlyArray<SketchToolSpec> = Object.freeze([
  { id: 'selection', shortcut: 'V', label: 'Select', group: 'nav' },
  { id: 'hand', shortcut: 'H', label: 'Pan', group: 'nav' },
  { id: 'freedraw', shortcut: 'P', label: 'Draw', group: 'draw' },
  { id: 'eraser', shortcut: 'E', label: 'Eraser', group: 'draw' },
  { id: 'rectangle', shortcut: 'R', label: 'Rectangle', group: 'shape' },
  { id: 'diamond', shortcut: 'D', label: 'Diamond', group: 'shape' },
  { id: 'ellipse', shortcut: 'O', label: 'Ellipse', group: 'shape' },
  { id: 'arrow', shortcut: 'A', label: 'Arrow', group: 'shape' },
  { id: 'line', shortcut: 'L', label: 'Line', group: 'shape' },
  { id: 'text', shortcut: 'T', label: 'Text', group: 'annotate' },
  { id: 'sticky', shortcut: 'S', label: 'Note', group: 'annotate' },
  { id: 'frame', shortcut: 'F', label: 'Frame', group: 'annotate' },
]);
