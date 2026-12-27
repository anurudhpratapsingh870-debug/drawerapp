import type { CanvasStudioPlugin } from '../../canvas/pluginTypes';
import { SKETCH_TOOLS } from './sketchTools';

export const SKETCH_CANVAS_PLUGIN: CanvasStudioPlugin = Object.freeze({
  id: 'sketch',
  scopeClassName: 'sketch-calm-studio',
  defaultBackgroundHex: { light: '#fafbfc', dark: '#111216' },
  defaultShapeFillHex: '#ffffff',
  tools: SKETCH_TOOLS,
});
