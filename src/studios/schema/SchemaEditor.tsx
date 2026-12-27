import React from 'react';
import { WhiteboardEditor } from '../../components/WhiteboardEditor';
import type { CanvasEditorProps } from '../../canvas/canvasTypes';
import { CanvasCoreHost } from '../../canvas/CanvasCoreHost';
import { SCHEMA_CANVAS_PLUGIN } from './schemaPlugin';

export interface SchemaEditorProps extends CanvasEditorProps {}

/**
 * Independent Calque Schema Studio editor mounted on the headless `CanvasCoreHost`.
 * Scopes Eraser-native monochrome tokens and binds Schema's dedicated plugin contract.
 */
export function SchemaEditor(props: SchemaEditorProps) {
  return (
    <CanvasCoreHost plugin={SCHEMA_CANVAS_PLUGIN}>
      <WhiteboardEditor {...props} />
    </CanvasCoreHost>
  );
}
export default SchemaEditor;
