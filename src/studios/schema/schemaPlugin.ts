import type { CanvasStudioPlugin } from '../../canvas/pluginTypes';
import { SCHEMA_TOOLS } from './schemaTools';

export const SCHEMA_CANVAS_PLUGIN: CanvasStudioPlugin = Object.freeze({
  id: 'schema',
  scopeClassName: 'schema-eraser-studio',
  defaultBackgroundHex: { light: '#ffffff', dark: '#0f1013' },
  defaultShapeFillHex: '#ffffff',
  tools: SCHEMA_TOOLS,
});
