import type { StudioProfile } from './types';

export const SKETCH_STUDIO_PROFILE: StudioProfile = Object.freeze({
  id: 'sketch',
  modeKey: 'sketch',
  displayName: 'Calque Sketch',
  designLanguage: 'hand-drawn-studio',
  defaultRoughness: 1,
  defaultArrowRouting: 'curved',
  defaultGridStyle: 'none',
  suppressesLegacySelectionQuickBar: true,
  suppressesCreativeBottomCapsule: false,
  usesReadOnlyVersionHistory: false,
  darkCanvasHex: '#141519',
  features: Object.freeze({
    dslCodeEditor: false,
    governanceCmdb: false,
    facilitationTimer: false,
    dotVoting: false,
    privateBrainstorm: false,
    freehandBrushInspector: true,
    floatingDiagramHeaderPills: false,
  }),
});
