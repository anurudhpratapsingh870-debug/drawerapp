import React from 'react';
import { WhiteboardEditor } from '../../components/WhiteboardEditor';
import type { CanvasEditorProps } from '../../canvas/canvasTypes';
import { CanvasCoreHost } from '../../canvas/CanvasCoreHost';
import { WORKSHOP_CANVAS_PLUGIN } from './workshopPlugin';

export interface WorkshopEditorProps extends CanvasEditorProps {}

/**
 * Independent Calque Workshop Studio editor mounted on the headless `CanvasCoreHost`.
 * Scopes calm facilitation tokens and binds Workshop's dedicated plugin contract.
 */
export function WorkshopEditor(props: WorkshopEditorProps) {
  return (
    <CanvasCoreHost plugin={WORKSHOP_CANVAS_PLUGIN}>
      <WhiteboardEditor {...props} />
    </CanvasCoreHost>
  );
}
export default WorkshopEditor;
