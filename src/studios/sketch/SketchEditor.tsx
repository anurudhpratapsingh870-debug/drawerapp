import React from 'react';
import { WhiteboardEditor } from '../../components/WhiteboardEditor';
import type { CanvasEditorProps } from '../../canvas/canvasTypes';
import { CanvasCoreHost } from '../../canvas/CanvasCoreHost';
import { SKETCH_CANVAS_PLUGIN } from './sketchPlugin';

export interface SketchEditorProps extends CanvasEditorProps {}

/**
 * Independent Calque Sketch Studio editor mounted on the headless `CanvasCoreHost`.
 * Scopes calm matte drafting tokens and binds Sketch's dedicated plugin contract.
 */
export function SketchEditor(props: SketchEditorProps) {
  return (
    <CanvasCoreHost plugin={SKETCH_CANVAS_PLUGIN}>
      <WhiteboardEditor {...props} />
    </CanvasCoreHost>
  );
}
export default SketchEditor;
