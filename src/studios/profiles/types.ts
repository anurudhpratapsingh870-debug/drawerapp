export type StudioModeKey = 'pro' | 'sketch' | 'workshop';

export interface StudioProfile {
  readonly id: 'schema' | 'sketch' | 'workshop';
  readonly modeKey: StudioModeKey;
  readonly displayName: string;
  readonly designLanguage: 'eraser-technical' | 'hand-drawn-studio' | 'warm-facilitation';
  /** Default Rough.js roughness (0 = crisp vector engineering, 1 = natural hand-drawn) */
  readonly defaultRoughness: 0 | 1 | 2;
  /** Default connector routing algorithm */
  readonly defaultArrowRouting: 'elbow' | 'curved' | 'straight';
  /** Canvas grid style at rest */
  readonly defaultGridStyle: 'dots' | 'grid' | 'none';
  /** Whether this studio owns its own selection bar (suppresses legacy SelectionQuickBar) */
  readonly suppressesLegacySelectionQuickBar: boolean;
  /** Whether this studio suppresses the bottom-center Sketch/Workshop capsule */
  readonly suppressesCreativeBottomCapsule: boolean;
  /** Whether Eraser-style Read-Only Version History mode is enabled */
  readonly usesReadOnlyVersionHistory: boolean;
  /** Dark canvas background token fallback */
  readonly darkCanvasHex: '#111216' | '#181a1f' | '#141519';
  /** Studio-specific feature flags (changing one app never changes siblings) */
  readonly features: Readonly<{
    dslCodeEditor: boolean;
    governanceCmdb: boolean;
    facilitationTimer: boolean;
    dotVoting: boolean;
    privateBrainstorm: boolean;
    freehandBrushInspector: boolean;
    floatingDiagramHeaderPills: boolean;
  }>;
}
