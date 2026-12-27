import type { StudioProfile } from './types';

export const SCHEMA_STUDIO_PROFILE: StudioProfile = Object.freeze({
  id: 'schema',
  modeKey: 'pro',
  displayName: 'Calque Schema',
  designLanguage: 'eraser-technical',
  defaultRoughness: 0,
  defaultArrowRouting: 'elbow',
  defaultGridStyle: 'dots',
  suppressesLegacySelectionQuickBar: true,
  suppressesCreativeBottomCapsule: true,
  usesReadOnlyVersionHistory: true,
  darkCanvasHex: '#111216',
  features: Object.freeze({
    dslCodeEditor: true,
    governanceCmdb: true,
    facilitationTimer: false,
    dotVoting: false,
    privateBrainstorm: false,
    freehandBrushInspector: false,
    floatingDiagramHeaderPills: true,
  }),
});
