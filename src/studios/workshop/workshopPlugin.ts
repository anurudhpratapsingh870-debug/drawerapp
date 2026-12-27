import type { CanvasStudioPlugin } from '../../canvas/pluginTypes';
import { WORKSHOP_TOOLS } from './workshopTools';

export const WORKSHOP_CANVAS_PLUGIN: CanvasStudioPlugin = Object.freeze({
  id: 'workshop',
  scopeClassName: 'workshop-calm-studio',
  defaultBackgroundHex: { light: '#fcfbf9', dark: '#121319' },
  defaultShapeFillHex: '#fef9c3',
  tools: WORKSHOP_TOOLS,
});
