import type { StudioProfile } from './types';

export const WORKSHOP_STUDIO_PROFILE: StudioProfile = Object.freeze({
  id: 'workshop',
  modeKey: 'workshop',
  displayName: 'Calque Workshop',
  designLanguage: 'warm-facilitation',
  defaultRoughness: 1,
  defaultArrowRouting: 'curved',
  defaultGridStyle: 'dots',
  suppressesLegacySelectionQuickBar: false,
  suppressesCreativeBottomCapsule: false,
  usesReadOnlyVersionHistory: false,
  darkCanvasHex: '#181a1f',
  features: Object.freeze({
    dslCodeEditor: false,
    governanceCmdb: false,
    facilitationTimer: true,
    dotVoting: true,
    privateBrainstorm: true,
    freehandBrushInspector: false,
    floatingDiagramHeaderPills: false,
  }),
});
