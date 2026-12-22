import {
  ArchitectureIconKey,
  ArrowRouting,
  CanvasGridStyle,
  DotVotingSession,
  ExcalidrawElement,
  FontFamilyId,
  Point,
  RoughnessLevel,
  SketchPaletteId,
  WorkspaceComplexityMode,
  WorkspaceTierMode,
} from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';
import { createTableElement } from './canvasProEngine';
import { computeStickySmartFontSize } from './richTextEngine';
import { isStickyElement } from './huddleEngine';

export interface WorkspaceModeDefinition {
  id: WorkspaceTierMode;
  label: string;
  shortLabel: string;
  tagline: string;
}

export const WORKSPACE_TIER_MODES: WorkspaceModeDefinition[] = [
  {
    id: 'sketch',
    label: 'Sketch Mode',
    shortLabel: 'Sketch',
    tagline: 'Zen paper, ink-to-shape, sketchy textures & callout pins',
  },
  {
    id: 'workshop',
    label: 'Workshop Mode',
    shortLabel: 'Workshop',
    tagline: 'Dot-voting, timer, affinity clustering, checklists & 2×2 matrix',
  },
  {
    id: 'pro',
    label: 'Architect Mode',
    shortLabel: 'Architect',
    tagline: 'Mermaid 2-way sync, SQL/Prisma ERD, C4, swimlanes & SLA pills',
  },
];

export const DEFAULT_VOTING_SESSION: DotVotingSession = {
  active: false,
  budgetPerUser: 5,
  votesUsed: 0,
  blindMode: false,
  showWinners: false,
  winnerIds: [],
};

export function normalizeWorkspaceMode(mode?: WorkspaceComplexityMode): WorkspaceTierMode {
  if (mode === 'sketch' || mode === 'simple' || mode === 'focus') return 'sketch';
  if (mode === 'workshop') return 'workshop';
  return 'pro';
}

export const WORKSHOP_REACTION_STAMPS = ['🔥', '💡', '❤️', '👍', '🎯'] as const;

export interface WorkshopStickyColorSpec {
  id: 'butter' | 'mint' | 'coral' | 'sky' | 'lavender' | 'peach';
  label: string;
  lightBg: string;
  lightStroke: string;
  lightText: string;
  darkBg: string;
  darkStroke: string;
  darkText: string;
}

export const WORKSHOP_STICKY_PALETTE: WorkshopStickyColorSpec[] = [
  {
    id: 'butter',
    label: 'Butter Yellow',
    lightBg: '#FEF3C7',
    lightStroke: '#FDE68A',
    lightText: '#1F2937',
    darkBg: '#3B3318',
    darkStroke: '#FACC15',
    darkText: '#F3F4F6',
  },
  {
    id: 'mint',
    label: 'Mint',
    lightBg: '#DCFCE7',
    lightStroke: '#BBF7D0',
    lightText: '#1F2937',
    darkBg: '#13332A',
    darkStroke: '#34D399',
    darkText: '#F3F4F6',
  },
  {
    id: 'coral',
    label: 'Coral Rose',
    lightBg: '#FCE7F3',
    lightStroke: '#FBCFE8',
    lightText: '#1F2937',
    darkBg: '#3B1A24',
    darkStroke: '#FB7185',
    darkText: '#F3F4F6',
  },
  {
    id: 'sky',
    label: 'Sky',
    lightBg: '#E0F2FE',
    lightStroke: '#BAE6FD',
    lightText: '#1F2937',
    darkBg: '#152B3F',
    darkStroke: '#38BDF8',
    darkText: '#F3F4F6',
  },
  {
    id: 'lavender',
    label: 'Lavender',
    lightBg: '#EDE9FE',
    lightStroke: '#DDD6FE',
    lightText: '#1F2937',
    darkBg: '#261C42',
    darkStroke: '#A78BFA',
    darkText: '#F3F4F6',
  },
  {
    id: 'peach',
    label: 'Peach',
    lightBg: '#FFEDD5',
    lightStroke: '#FED7AA',
    lightText: '#1F2937',
    darkBg: '#3B2516',
    darkStroke: '#FB923C',
    darkText: '#F3F4F6',
  },
];

export const DOT_VOTE_COLORS = [
  '#6366F1',
  '#10B981',
  '#F59E0B',
  '#F43F5E',
  '#0EA5E9',
  '#8B5CF6',
] as const;

export const MOBILE_FRAME_SAFE_AREA_TOP = 42;

export interface SketchCuratedPalette {
  id: SketchPaletteId;
  label: string;
  subtitle: string;
  targetTheme: 'light' | 'dark';
  canvasBg: string;
  accent: string;
  defaultInk: string;
  strokeSwatches: Array<{ hex: string; label: string }>;
  fillSwatches: Array<{ hex: string; label: string }>;
}

export const SKETCH_CURATED_PALETTES: SketchCuratedPalette[] = [
  {
    id: 'ink-paper',
    label: 'Ink & Paper',
    subtitle: 'Editorial warm paper & deep ink',
    targetTheme: 'light',
    canvasBg: '#FAF7F2',
    accent: '#D94E34',
    defaultInk: '#1F2937',
    strokeSwatches: [
      { hex: '#1F2937', label: 'Deep Ink' },
      { hex: '#D94E34', label: 'Vermilion' },
      { hex: '#4B5563', label: 'Graphite' },
      { hex: '#2D5A43', label: 'Pine Ink' },
      { hex: '#37497A', label: 'Prussian Blue' },
      { hex: '#B45309', label: 'Ochre' },
    ],
    fillSwatches: [
      { hex: 'transparent', label: 'None' },
      { hex: '#FFFDF9', label: 'Paper White' },
      { hex: '#FDECE8', label: 'Terracotta Wash' },
      { hex: '#FEF5E0', label: 'Warm Ochre' },
      { hex: '#EAF3EE', label: 'Sage Wash' },
      { hex: '#EDF1F9', label: 'Slate Tint' },
    ],
  },
  {
    id: 'earth-terracotta',
    label: 'Earth Terracotta',
    subtitle: 'Clay, ochre, olive & warm linen',
    targetTheme: 'light',
    canvasBg: '#F6F0E6',
    accent: '#D94E34',
    defaultInk: '#2E251F',
    strokeSwatches: [
      { hex: '#2E251F', label: 'Espresso' },
      { hex: '#D94E34', label: 'Terracotta' },
      { hex: '#A14A27', label: 'Sienna' },
      { hex: '#B57A25', label: 'Raw Ochre' },
      { hex: '#4F6A4A', label: 'Olive Leaf' },
      { hex: '#6E5A4F', label: 'Umber' },
    ],
    fillSwatches: [
      { hex: 'transparent', label: 'None' },
      { hex: '#FAF4EB', label: 'Linen' },
      { hex: '#F9E4DC', label: 'Clay Blush' },
      { hex: '#F8ECD3', label: 'Sandstone' },
      { hex: '#EAEFE5', label: 'Moss Wash' },
      { hex: '#EFE7DF', label: 'Parchment' },
    ],
  },
  {
    id: 'chalk-dark',
    label: 'Chalk Dark',
    subtitle: 'Charcoal sketchbook & ivory chalk',
    targetTheme: 'dark',
    canvasBg: '#161514',
    accent: '#F07157',
    defaultInk: '#F5F2EB',
    strokeSwatches: [
      { hex: '#F5F2EB', label: 'Ivory Chalk' },
      { hex: '#F07157', label: 'Warm Coral' },
      { hex: '#F2B866', label: 'Warm Ochre' },
      { hex: '#88C0A2', label: 'Chalk Sage' },
      { hex: '#94B8E8', label: 'Powder Blue' },
      { hex: '#B5ACA0', label: 'Warm Ash' },
    ],
    fillSwatches: [
      { hex: 'transparent', label: 'None' },
      { hex: '#23211E', label: 'Charcoal Card' },
      { hex: '#34221E', label: 'Coral Wash' },
      { hex: '#30291D', label: 'Ochre Wash' },
      { hex: '#1E2A24', label: 'Sage Wash' },
      { hex: '#202632', label: 'Slate Wash' },
    ],
  },
  {
    id: 'cobalt-architectural',
    label: 'Cobalt Architectural',
    subtitle: 'Drafting blueprint & crisp cobalt ink',
    targetTheme: 'light',
    canvasBg: '#F4F7FC',
    accent: '#1B43C6',
    defaultInk: '#0F172A',
    strokeSwatches: [
      { hex: '#0F172A', label: 'Blueprint Ink' },
      { hex: '#1B43C6', label: 'Drafting Cobalt' },
      { hex: '#0D7A52', label: 'Emerald Spec' },
      { hex: '#5034D4', label: 'Indigo Accent' },
      { hex: '#C26B13', label: 'Amber Callout' },
      { hex: '#475569', label: 'Steel Slate' },
    ],
    fillSwatches: [
      { hex: 'transparent', label: 'None' },
      { hex: '#FFFFFF', label: 'Drafting White' },
      { hex: '#EBF0FF', label: 'Cobalt Tint' },
      { hex: '#E6F7F0', label: 'Mint Wash' },
      { hex: '#F1EDFF', label: 'Violet Tint' },
      { hex: '#FFF4DF', label: 'Amber Note' },
    ],
  },
];

export function resolveSketchPaletteForTheme(
  palette: SketchCuratedPalette,
  currentTheme: 'light' | 'dark'
): SketchCuratedPalette {
  if (palette.id === 'cobalt-architectural' && currentTheme === 'dark') {
    return {
      ...palette,
      subtitle: 'Blueprint Night dark drafting ink',
      targetTheme: 'dark',
      canvasBg: '#0B1220',
      accent: '#60A5FA',
      defaultInk: '#93C5FD',
      strokeSwatches: [
        { hex: '#93C5FD', label: 'Blueprint Sky' },
        { hex: '#60A5FA', label: 'Cobalt Glow' },
        { hex: '#34D399', label: 'Emerald Spec' },
        { hex: '#A78BFA', label: 'Indigo Accent' },
        { hex: '#FBBF24', label: 'Amber Callout' },
        { hex: '#CBD5E1', label: 'Steel Slate' },
      ],
      fillSwatches: [
        { hex: 'transparent', label: 'None' },
        { hex: '#111B2E', label: 'Blueprint Card' },
        { hex: '#172554', label: 'Cobalt Night' },
        { hex: '#064E3B', label: 'Emerald Wash' },
        { hex: '#2E1065', label: 'Violet Night' },
        { hex: '#451A03', label: 'Amber Note' },
      ],
    };
  }
  return palette;
}

export interface WireframeKitCatalogItem {
  id:
    | 'wire-phone'
    | 'wire-browser'
    | 'wire-navbar'
    | 'wire-card'
    | 'wire-modal'
    | 'wire-input'
    | 'wire-button'
    | 'wire-avatar'
    | 'wire-image'
    | 'tape-strip'
    | 'callout-pin';
  label: string;
  subtitle: string;
  keywords: string;
  width: number;
  height: number;
}

export const SKETCH_WIREFRAME_CATALOG: WireframeKitCatalogItem[] = [
  {
    id: 'wire-phone',
    label: 'Mobile Frame',
    subtitle: 'Phone with notch safe-area',
    keywords: 'mobile phone wireframe ios android screen viewport device',
    width: 210,
    height: 370,
  },
  {
    id: 'wire-browser',
    label: 'Browser',
    subtitle: 'Lo-fi web viewport',
    keywords: 'browser window wireframe desktop web page chrome',
    width: 340,
    height: 224,
  },
  {
    id: 'wire-navbar',
    label: 'Navbar',
    subtitle: 'Top nav bar + links + CTA',
    keywords: 'navbar header navigation bar menu top wireframe',
    width: 340,
    height: 48,
  },
  {
    id: 'wire-card',
    label: 'Card',
    subtitle: 'Media + title + copy lines',
    keywords: 'content card article preview wireframe block layout',
    width: 220,
    height: 164,
  },
  {
    id: 'wire-modal',
    label: 'Modal',
    subtitle: 'Dialog card + header + CTA',
    keywords: 'modal dialog popup sheet confirm wireframe overlay',
    width: 280,
    height: 184,
  },
  {
    id: 'wire-input',
    label: 'Input',
    subtitle: 'Editable text field',
    keywords: 'input field form text box search wireframe',
    width: 220,
    height: 44,
  },
  {
    id: 'wire-button',
    label: 'Button',
    subtitle: 'Primary CTA button',
    keywords: 'button cta submit primary action wireframe form',
    width: 156,
    height: 42,
  },
  {
    id: 'wire-avatar',
    label: 'Avatar',
    subtitle: 'Circular user profile badge',
    keywords: 'avatar user profile circle photo headshot wireframe',
    width: 64,
    height: 64,
  },
  {
    id: 'wire-image',
    label: 'Media Box',
    subtitle: 'Crossed image placeholder',
    keywords: 'image placeholder photo media thumbnail wireframe',
    width: 200,
    height: 132,
  },
  {
    id: 'tape-strip',
    label: 'Tape',
    subtitle: 'Masking tape accent',
    keywords: 'tape strip masking accent highlight sketch',
    width: 96,
    height: 28,
  },
  {
    id: 'callout-pin',
    label: 'Callout Pin',
    subtitle: 'Auto-numbered ①②③ note',
    keywords: 'callout pin annotation badge number comment review',
    width: 184,
    height: 46,
  },
];

export type StatusBadgeKind = 'Draft' | 'In Review' | 'Approved' | 'Blocked';

export interface StatusBadgeSpec {
  id: StatusBadgeKind;
  label: StatusBadgeKind;
  lightBg: string;
  lightBorder: string;
  lightText: string;
  darkBg: string;
  darkBorder: string;
  darkText: string;
  dotColor: string;
}

export const STATUS_BADGE_CATALOG: StatusBadgeSpec[] = [
  {
    id: 'Draft',
    label: 'Draft',
    lightBg: '#F1F5F9',
    lightBorder: '#CBD5E1',
    lightText: '#334155',
    darkBg: '#1F2630',
    darkBorder: '#3B4557',
    darkText: '#CBD5E1',
    dotColor: '#64748B',
  },
  {
    id: 'In Review',
    label: 'In Review',
    lightBg: '#EFF6FF',
    lightBorder: '#93C5FD',
    lightText: '#1D4ED8',
    darkBg: '#172554',
    darkBorder: '#3B82F6',
    darkText: '#93C5FD',
    dotColor: '#2563EB',
  },
  {
    id: 'Approved',
    label: 'Approved',
    lightBg: '#ECFDF5',
    lightBorder: '#6EE7B7',
    lightText: '#047857',
    darkBg: '#064E3B',
    darkBorder: '#10B981',
    darkText: '#6EE7B7',
    dotColor: '#10B981',
  },
  {
    id: 'Blocked',
    label: 'Blocked',
    lightBg: '#FEF2F2',
    lightBorder: '#FCA5A5',
    lightText: '#B91C1C',
    darkBg: '#450A0A',
    darkBorder: '#EF4444',
    darkText: '#FCA5A5',
    dotColor: '#EF4444',
  },
];

export function createStatusBadgeElement(
  center: Point,
  theme: 'light' | 'dark',
  status: StatusBadgeKind = 'In Review'
): ExcalidrawElement {
  const spec = STATUS_BADGE_CATALOG.find((s) => s.id === status) || STATUS_BADGE_CATALOG[1];
  const isDark = theme === 'dark';
  const w = Math.max(108, status.length * 9 + 40);
  const h = 30;
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'status-badge',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: `● ${spec.label}`,
    roleLayer: 'Stakeholder Status',
    strokeColor: isDark ? spec.darkBorder : spec.lightBorder,
    backgroundColor: isDark ? spec.darkBg : spec.lightBg,
    textColor: isDark ? spec.darkText : spec.lightText,
    fillStyle: 'solid',
    strokeWidth: 1.25,
    roughness: 0,
    fontFamily: 2,
    fontWeight: 'bold',
    fontSize: 12,
    borderRadius: 999,
    shadow: 'none',
  });
}

export function formatCircledCalloutNumber(n: number): string {
  const circled = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩', '⑪', '⑫', '⑬', '⑭', '⑮', '⑯', '⑰', '⑱', '⑲', '⑳'];
  return n >= 1 && n <= circled.length ? circled[n - 1] : `(${n})`;
}

export function getNextCalloutNumber(elements: ExcalidrawElement[]): number {
  let maxNum = 0;
  for (const el of elements) {
    if (el.isDeleted) continue;
    if (el.shapeVariant === 'callout' && typeof el.calloutNumber === 'number') {
      maxNum = Math.max(maxNum, el.calloutNumber);
    }
  }
  return maxNum + 1;
}

export function createCalloutPinElement(
  center: Point,
  existingElements: ExcalidrawElement[],
  theme: 'light' | 'dark',
  caption = 'Annotation note',
  roughness: RoughnessLevel = 1
): ExcalidrawElement {
  const num = getNextCalloutNumber(existingElements);
  const w = 184;
  const h = 46;
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'callout',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    calloutNumber: num,
    leaderOffset: { x: -46, y: -26 },
    text: caption,
    strokeColor: theme === 'dark' ? '#F07157' : '#D94E34',
    backgroundColor: theme === 'dark' ? '#272220' : '#FFFDF9',
    textColor: theme === 'dark' ? '#F5F2EB' : '#1F2937',
    fillStyle: 'solid',
    strokeWidth: 1.85,
    roughness,
    fontFamily: 5,
    fontSize: 13,
    borderRadius: 10,
    shadow: 'subtle',
  });
}

export function createWireframeKitElement(
  itemId: WireframeKitCatalogItem['id'],
  center: Point,
  existingElements: ExcalidrawElement[],
  theme: 'light' | 'dark',
  roughness: RoughnessLevel = 1
): ExcalidrawElement {
  if (itemId === 'callout-pin') {
    return createCalloutPinElement(center, existingElements, theme, 'Annotation note', roughness);
  }
  const spec = SKETCH_WIREFRAME_CATALOG.find((i) => i.id === itemId) || SKETCH_WIREFRAME_CATALOG[0];
  const x = Math.round(center.x - spec.width / 2);
  const y = Math.round(center.y - spec.height / 2);
  const stroke = theme === 'dark' ? '#8B949E' : '#334155';
  const surfaceBg = theme === 'dark' ? '#161B22' : '#FFFFFF';
  const mutedBg = theme === 'dark' ? '#1F2630' : '#F1F5F9';
  const accent = theme === 'dark' ? '#3B82F6' : '#2563EB';

  if (itemId === 'wire-navbar') {
    return createExcalidrawElement({
      type: 'rectangle',
      shapeVariant: 'wire-navbar',
      x,
      y,
      width: spec.width,
      height: spec.height,
      text: 'Brand   ·   Product   Docs   Pricing   [ Sign In ]',
      strokeColor: stroke,
      backgroundColor: surfaceBg,
      textColor: theme === 'dark' ? '#F0F6FC' : '#0F172A',
      fillStyle: 'solid',
      strokeWidth: 1.5,
      roughness,
      fontFamily: 2,
      fontSize: 12,
      textAlign: 'left',
      borderRadius: 8,
      shadow: 'subtle',
    });
  }

  if (itemId === 'wire-avatar') {
    return createExcalidrawElement({
      type: 'ellipse',
      shapeVariant: 'wire-avatar',
      x,
      y,
      width: spec.width,
      height: spec.height,
      text: 'AK',
      strokeColor: accent,
      backgroundColor: theme === 'dark' ? '#172554' : '#EFF6FF',
      textColor: accent,
      fillStyle: 'solid',
      strokeWidth: 1.5,
      roughness,
      fontFamily: 2,
      fontWeight: 'bold',
      fontSize: 16,
      borderRadius: 999,
    });
  }

  if (itemId === 'tape-strip') {
    return createExcalidrawElement({
      type: 'rectangle',
      shapeVariant: 'tape',
      x,
      y,
      width: spec.width,
      height: spec.height,
      angle: -0.09,
      text: '',
      strokeColor: theme === 'dark' ? '#E5A952' : '#C98A2E',
      backgroundColor: theme === 'dark' ? '#E5C07B' : '#F8E3A3',
      fillStyle: 'solid',
      opacity: 72,
      fillOpacity: 60,
      strokeWidth: 1,
      roughness,
      borderRadius: 2,
    });
  }

  if (itemId === 'wire-button') {
    return createExcalidrawElement({
      type: 'rectangle',
      shapeVariant: 'wire-button',
      x,
      y,
      width: spec.width,
      height: spec.height,
      text: 'Continue →',
      strokeColor: accent,
      backgroundColor: accent,
      textColor: '#FFFFFF',
      fillStyle: 'solid',
      strokeWidth: 1.85,
      roughness,
      fontFamily: 5,
      fontWeight: 'bold',
      fontSize: 14,
      borderRadius: 10,
      shadow: 'subtle',
    });
  }

  if (itemId === 'wire-input') {
    return createExcalidrawElement({
      type: 'rectangle',
      shapeVariant: 'wire-input',
      x,
      y,
      width: spec.width,
      height: spec.height,
      text: 'Email or idea...',
      strokeColor: stroke,
      backgroundColor: surfaceBg,
      textColor: theme === 'dark' ? '#A89F94' : '#6B7280',
      fillStyle: 'solid',
      strokeWidth: 1.75,
      roughness,
      fontFamily: 2,
      fontSize: 13,
      textAlign: 'left',
      borderRadius: 8,
    });
  }

  if (itemId === 'wire-card') {
    return createExcalidrawElement({
      type: 'rectangle',
      shapeVariant: 'wire-card',
      x,
      y,
      width: spec.width,
      height: spec.height,
      text: 'Feature Card\nShort editorial summary line',
      textAlign: 'left',
      strokeColor: stroke,
      backgroundColor: surfaceBg,
      textColor: theme === 'dark' ? '#F5F2EB' : '#1F2937',
      fillStyle: 'solid',
      strokeWidth: 1.75,
      roughness,
      fontFamily: 4,
      fontSize: 13,
      borderRadius: 12,
      shadow: 'subtle',
    });
  }

  if (itemId === 'wire-modal') {
    return createExcalidrawElement({
      type: 'rectangle',
      shapeVariant: 'wire-modal',
      x,
      y,
      width: spec.width,
      height: spec.height,
      text: 'Confirm Changes\nReview details before publishing.',
      textAlign: 'left',
      verticalAlign: 'top',
      strokeColor: stroke,
      backgroundColor: surfaceBg,
      textColor: theme === 'dark' ? '#F5F2EB' : '#0F172A',
      fillStyle: 'solid',
      strokeWidth: 1.75,
      roughness,
      fontFamily: 2,
      fontSize: 13,
      borderRadius: 14,
      shadow: 'lifted',
    });
  }

  if (itemId === 'wire-image') {
    return createExcalidrawElement({
      type: 'rectangle',
      shapeVariant: 'wire-image',
      x,
      y,
      width: spec.width,
      height: spec.height,
      text: 'Visual Frame 16:9',
      strokeColor: stroke,
      backgroundColor: mutedBg,
      textColor: theme === 'dark' ? '#A89F94' : '#6B7280',
      fillStyle: 'solid',
      strokeWidth: 1.75,
      roughness,
      fontFamily: 5,
      fontSize: 12,
      borderRadius: 8,
    });
  }

  if (itemId === 'wire-phone') {
    return createExcalidrawElement({
      type: 'rectangle',
      shapeVariant: 'phone',
      x,
      y,
      width: spec.width,
      height: spec.height,
      text: 'Screen Title\nHero content starts cleanly below the notch safe-area.',
      strokeColor: stroke,
      backgroundColor: surfaceBg,
      textColor: theme === 'dark' ? '#F5F2EB' : '#1F2937',
      fillStyle: 'solid',
      strokeWidth: 2,
      roughness,
      fontFamily: 4,
      fontSize: 13,
      verticalAlign: 'top',
      borderRadius: 24,
      shadow: 'subtle',
    });
  }

  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'browser',
    x,
    y,
    width: spec.width,
    height: spec.height,
    text: 'https://sketch.velum.studio\nLanding page headline & hero section',
    strokeColor: stroke,
    backgroundColor: surfaceBg,
    textColor: theme === 'dark' ? '#F5F2EB' : '#1F2937',
    fillStyle: 'solid',
    strokeWidth: 2,
    roughness,
    fontFamily: 4,
    fontSize: 13,
    verticalAlign: 'top',
    borderRadius: 12,
    shadow: 'subtle',
  });
}

/**
 * Computes auto-scaled font size for Workshop Smart Stickies so dense ideas remain readable inside the box.
 */
export function computeAutoStickyFontSize(
  text: string,
  width: number,
  height: number,
  _baseFontSize = 18
): number {
  return computeStickySmartFontSize(text, width, height);
}

export function getWorkshopStickySpec(
  colorId: WorkshopStickyColorSpec['id'] = 'butter',
  theme: 'light' | 'dark' = 'light'
): { bg: string; stroke: string; text: string; label: string } {
  const spec = WORKSHOP_STICKY_PALETTE.find((c) => c.id === colorId) || WORKSHOP_STICKY_PALETTE[0];
  return theme === 'dark'
    ? { bg: spec.darkBg, stroke: spec.darkStroke, text: spec.darkText, label: spec.label }
    : { bg: spec.lightBg, stroke: spec.lightStroke, text: spec.lightText, label: spec.label };
}

export function cycleStickyColor(
  el: ExcalidrawElement,
  theme: 'light' | 'dark'
): ExcalidrawElement {
  const currentBg = (el.backgroundColor || '').toUpperCase();
  const idx = WORKSHOP_STICKY_PALETTE.findIndex(
    (c) => c.lightBg.toUpperCase() === currentBg || c.darkBg.toUpperCase() === currentBg
  );
  const nextSpec = WORKSHOP_STICKY_PALETTE[(idx + 1 + WORKSHOP_STICKY_PALETTE.length) % WORKSHOP_STICKY_PALETTE.length];
  const resolved = getWorkshopStickySpec(nextSpec.id, theme);
  return {
    ...el,
    backgroundColor: resolved.bg,
    strokeColor: resolved.stroke,
    textColor: resolved.text,
    version: el.version + 1,
  };
}

export function createSmartStickyElement(
  center: Point,
  theme: 'light' | 'dark',
  options?: {
    text?: string;
    authorName?: string;
    colorId?: WorkshopStickyColorSpec['id'];
    backgroundColor?: string;
    strokeColor?: string;
    textColor?: string;
  }
): ExcalidrawElement {
  const spec = getWorkshopStickySpec(options?.colorId || 'butter', theme);
  const bg = options?.backgroundColor || spec.bg;
  const stroke = options?.strokeColor || spec.stroke;
  const textCol = options?.textColor || spec.text;
  const w = 212;
  const h = 158;
  return createExcalidrawElement({
    type: 'sticky',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: options?.text || 'Share an idea, insight, or question...',
    authorName: options?.authorName ?? 'Maya',
    strokeColor: stroke,
    backgroundColor: bg,
    textColor: textCol,
    fillStyle: 'solid',
    roughness: 0,
    fontFamily: 2,
    fontSize: 15,
    borderRadius: 4,
    shadow: 'subtle',
    votes: 0,
    voteDots: [],
    reactions: {},
  });
}

export function createChecklistCardElement(
  center: Point,
  theme: 'light' | 'dark',
  title = 'Action Item / Decision',
  priority: 'P0' | 'P1' | 'P2' = 'P1',
  ownerName = 'Alex'
): ExcalidrawElement {
  const w = 264;
  const h = 212;
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'checklist-card',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: title,
    ownerName,
    priority,
    checklistItems: [
      { id: 'c1', text: 'Confirm decision with product & eng', checked: true },
      { id: 'c2', text: 'Ship rollout plan by Friday', checked: false },
      { id: 'c3', text: 'Share summary notes in team channel', checked: false },
    ],
    strokeColor: theme === 'dark' ? '#818CF8' : '#6366F1',
    backgroundColor: theme === 'dark' ? '#1A1C26' : '#FFFFFF',
    textColor: theme === 'dark' ? '#F8FAFC' : '#111827',
    fillStyle: 'solid',
    strokeWidth: 1.75,
    roughness: 0,
    fontFamily: 2,
    fontSize: 14,
    borderRadius: 16,
    shadow: 'lifted',
  });
}

export function createUserJourneyCardElement(
  center: Point,
  theme: 'light' | 'dark',
  options?: {
    title?: string;
    emotion?: string;
    touchpoint?: string;
    painPoint?: string;
    accentColor?: string;
  }
): ExcalidrawElement {
  const isDark = theme === 'dark';
  const w = 248;
  const h = 244;
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'journey-card',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: options?.title || 'Stage 1 · Discovery',
    stageEmotion: options?.emotion || '😊 Curious & hopeful',
    stageTouchpoint: options?.touchpoint || 'Landing page & interactive tour',
    stagePainPoint: options?.painPoint || 'Needs clearer pricing & examples',
    strokeColor: options?.accentColor || (isDark ? '#818CF8' : '#6366F1'),
    backgroundColor: isDark ? '#1A1C26' : '#FFFFFF',
    textColor: isDark ? '#F8FAFC' : '#111827',
    fillStyle: 'solid',
    strokeWidth: 1.75,
    roughness: 0,
    fontFamily: 2,
    fontSize: 14,
    borderRadius: 16,
    shadow: 'lifted',
  });
}

export function createSectionHeaderBannerElement(
  center: Point,
  theme: 'light' | 'dark',
  title = 'Section 01 · Brainstorm & Affinity',
  subtitle = 'Timebox: 5 min · Silent ideation first'
): ExcalidrawElement {
  const isDark = theme === 'dark';
  const w = 460;
  const h = 62;
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'section-banner',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: title,
    subtitle,
    strokeColor: isDark ? '#818CF8' : '#6366F1',
    backgroundColor: isDark ? '#1E2038' : '#EEF2FF',
    textColor: isDark ? '#E0E7FF' : '#312E81',
    fillStyle: 'solid',
    strokeWidth: 1.75,
    roughness: 0,
    fontFamily: 2,
    fontSize: 16,
    fontWeight: 'bold',
    borderRadius: 15,
    shadow: 'subtle',
  });
}

export function createKanbanBoard3Col(
  center: Point,
  theme: 'light' | 'dark',
  columns: Array<{ title: string; colorId: WorkshopStickyColorSpec['id']; starterNote: string }> = [
    { title: 'Went Well', colorId: 'mint', starterNote: 'Smooth release & zero downtime' },
    { title: 'To Improve', colorId: 'coral', starterNote: 'Faster PR review turnaround' },
    { title: 'Action Items', colorId: 'lavender', starterNote: 'Automate staging smoke checks' },
  ]
): ExcalidrawElement[] {
  const isDark = theme === 'dark';
  const colW = 256;
  const colH = 380;
  const gap = 22;
  const totalW = columns.length * colW + (columns.length - 1) * gap;
  const originX = Math.round(center.x - totalW / 2);
  const originY = Math.round(center.y - colH / 2);

  const created: ExcalidrawElement[] = [];

  columns.forEach((col, idx) => {
    const spec = getWorkshopStickySpec(col.colorId, theme);
    const colX = originX + idx * (colW + gap);

    created.push(
      createExcalidrawElement({
        type: 'frame',
        x: colX,
        y: originY,
        width: colW,
        height: colH,
        frameName: col.title,
        text: col.title,
        strokeColor: spec.stroke,
        backgroundColor: isDark ? '#171923' : '#F9FAFB',
        textColor: isDark ? '#F8FAFC' : '#111827',
        fillStyle: 'solid',
        strokeWidth: 1.5,
        roughness: 0,
        borderRadius: 16,
      })
    );

    created.push(
      createSmartStickyElement(
        { x: colX + colW / 2, y: originY + 120 },
        theme,
        {
          text: col.starterNote,
          authorName: idx === 0 ? 'Maya' : idx === 1 ? 'Devon' : 'Priya',
          colorId: col.colorId,
        }
      )
    );
  });

  return created;
}

export function createWorkshopEmojiStampElement(
  center: Point,
  emoji: string
): ExcalidrawElement {
  return createExcalidrawElement({
    type: 'text',
    x: Math.round(center.x - 24),
    y: Math.round(center.y - 24),
    width: 48,
    height: 48,
    text: emoji,
    strokeColor: '#111827',
    backgroundColor: 'transparent',
    fontSize: 34,
    textAlign: 'center',
    verticalAlign: 'middle',
  });
}

export function toggleChecklistCardItem(
  el: ExcalidrawElement,
  index: number
): ExcalidrawElement {
  if (!el.checklistItems || index < 0 || index >= el.checklistItems.length) return el;
  const nextItems = el.checklistItems.map((item, idx) =>
    idx === index ? { ...item, checked: !item.checked } : item
  );
  return {
    ...el,
    checklistItems: nextItems,
    version: el.version + 1,
  };
}

export function cycleChecklistPriority(el: ExcalidrawElement): ExcalidrawElement {
  const order: Array<'P0' | 'P1' | 'P2'> = ['P0', 'P1', 'P2'];
  const idx = order.indexOf(el.priority || 'P1');
  const next = order[(idx + 1) % order.length];
  return { ...el, priority: next, version: el.version + 1 };
}

export function createPrioritizationMatrix2x2(
  center: Point,
  theme: 'light' | 'dark'
): ExcalidrawElement[] {
  const qw = 320;
  const qh = 220;
  const gap = 10;
  const originX = Math.round(center.x - qw - gap / 2);
  const originY = Math.round(center.y - qh - gap / 2);
  const isDark = theme === 'dark';

  const quadrants: Array<{
    title: string;
    subtitle: string;
    col: number;
    row: number;
    bg: string;
    stroke: string;
  }> = [
    {
      title: 'Quick Wins',
      subtitle: 'High Value · Low Complexity',
      col: 0,
      row: 0,
      bg: isDark ? '#102A22' : '#ECFDF5',
      stroke: isDark ? '#34D399' : '#10B981',
    },
    {
      title: 'Major Bets',
      subtitle: 'High Value · High Complexity',
      col: 1,
      row: 0,
      bg: isDark ? '#1D1E3B' : '#EEF2FF',
      stroke: isDark ? '#818CF8' : '#6366F1',
    },
    {
      title: 'Fill-Ins',
      subtitle: 'Low Value · Low Complexity',
      col: 0,
      row: 1,
      bg: isDark ? '#1A1D29' : '#F9FAFB',
      stroke: isDark ? '#64748B' : '#94A3B8',
    },
    {
      title: 'Deprioritize',
      subtitle: 'Low Value · High Complexity',
      col: 1,
      row: 1,
      bg: isDark ? '#331722' : '#FFF1F2',
      stroke: isDark ? '#FB7185' : '#F43F5E',
    },
  ];

  const cells = quadrants.map((q) =>
    createExcalidrawElement({
      type: 'rectangle',
      shapeVariant: 'matrix-2x2',
      x: originX + q.col * (qw + gap),
      y: originY + q.row * (qh + gap),
      width: qw,
      height: qh,
      text: q.title,
      subtitle: q.subtitle,
      backgroundColor: q.bg,
      strokeColor: q.stroke,
      textColor: q.stroke,
      fillStyle: 'solid',
      fillOpacity: 74,
      strokeWidth: 1.5,
      strokeStyle: 'dashed',
      roughness: 0,
      borderRadius: 15,
      fontFamily: 2,
      fontSize: 14,
      fontWeight: 'bold',
      textAlign: 'left',
      verticalAlign: 'top',
      locked: false,
    })
  );

  const axisColor = isDark ? '#A5B4FC' : '#4F46E5';
  const totalW = qw * 2 + gap;
  const totalH = qh * 2 + gap;

  const axisLabels: ExcalidrawElement[] = [
    createExcalidrawElement({
      type: 'text',
      x: originX + Math.round(totalW / 2 - 75),
      y: originY - 34,
      width: 150,
      height: 24,
      text: '↑ HIGH VALUE',
      strokeColor: axisColor,
      backgroundColor: 'transparent',
      fontFamily: 2,
      fontSize: 12,
      fontWeight: 'bold',
      textAlign: 'center',
    }),
    createExcalidrawElement({
      type: 'text',
      x: originX + Math.round(totalW / 2 - 75),
      y: originY + totalH + 12,
      width: 150,
      height: 24,
      text: '↓ LOW VALUE',
      strokeColor: isDark ? '#94A3B8' : '#64748B',
      backgroundColor: 'transparent',
      fontFamily: 2,
      fontSize: 12,
      fontWeight: 'bold',
      textAlign: 'center',
    }),
    createExcalidrawElement({
      type: 'text',
      x: originX - 232,
      y: originY + Math.round(totalH / 2 - 12),
      width: 220,
      height: 24,
      text: '← LOW COMPLEXITY',
      strokeColor: isDark ? '#94A3B8' : '#64748B',
      backgroundColor: 'transparent',
      fontFamily: 2,
      fontSize: 11.5,
      fontWeight: 'bold',
      textAlign: 'right',
    }),
    createExcalidrawElement({
      type: 'text',
      x: originX + totalW + 12,
      y: originY + Math.round(totalH / 2 - 12),
      width: 220,
      height: 24,
      text: 'HIGH COMPLEXITY →',
      strokeColor: axisColor,
      backgroundColor: 'transparent',
      fontFamily: 2,
      fontSize: 11.5,
      fontWeight: 'bold',
      textAlign: 'left',
    }),
  ];

  return [...cells, ...axisLabels];
}

const COLOR_CLUSTER_NAMES: Record<string, string> = {
  '#FEF08A': 'Butter Yellow',
  '#FEF3C7': 'Butter Yellow',
  '#FFF3BF': 'Butter Yellow',
  '#FFE066': 'Butter Yellow',
  '#FDE68A': 'Butter Yellow',
  '#FEF9C3': 'Butter Yellow',
  '#3B3318': 'Butter Yellow',
  '#423306': 'Butter Yellow',
  '#D1FAE5': 'Mint',
  '#DCFCE7': 'Mint',
  '#A7F3D0': 'Mint',
  '#BBF7D0': 'Mint',
  '#CCFBF1': 'Mint',
  '#13332A': 'Mint',
  '#063729': 'Mint',
  '#FFE4E6': 'Coral Rose',
  '#FCE7F3': 'Coral Rose',
  '#FFB3C6': 'Coral Rose',
  '#FECDD3': 'Coral Rose',
  '#FBCFE8': 'Coral Rose',
  '#3B1A24': 'Coral Rose',
  '#420F1D': 'Coral Rose',
  '#E0F2FE': 'Sky',
  '#BAE6FD': 'Sky',
  '#DBEAFE': 'Sky',
  '#152B3F': 'Sky',
  '#0C2D48': 'Sky',
  '#EDE9FE': 'Lavender',
  '#F3E8FF': 'Lavender',
  '#E9D5FF': 'Lavender',
  '#D8B4FE': 'Lavender',
  '#DDD6FE': 'Lavender',
  '#261C42': 'Lavender',
  '#2E1065': 'Lavender',
  '#FFEDD5': 'Peach',
  '#FED7AA': 'Peach',
  '#3B2516': 'Peach',
  '#EEF2FF': 'Indigo Ideas',
  '#1E1B4B': 'Indigo Ideas',
};

function resolveStickyColorFamilyLabel(rawHex?: string): string {
  const hex = (rawHex || '#FEF3C7').trim().toUpperCase();
  if (COLOR_CLUSTER_NAMES[hex]) return COLOR_CLUSTER_NAMES[hex];
  const m = /^#([0-9A-F]{6})$/i.exec(hex);
  if (m) {
    const num = parseInt(m[1], 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    if (g >= r && g >= b && b < g - 20) return 'Mint';
    if (r > 210 && g > 195 && b < 170) return 'Butter Yellow';
    if (r > 210 && g > 170 && g < 225 && b < 195) return 'Peach';
    if (r > 195 && b > g + 15 && r > g + 15) return 'Coral Rose';
    if (b > r + 15 && b >= g) return 'Sky';
    if (b >= 200 && r >= 180) return 'Lavender';
  }
  return 'Ideas';
}

/**
 * 1-Click Affinity Clustering by Color:
 * Groups selected stickies (or all stickies on board if < 2 selected) into clean vertical columns by fill color
 * with zero overlap and clean dynamic spacing.
 */
export function clusterStickiesByColor(
  elements: ExcalidrawElement[],
  selectedIds: string[] = []
): { elements: ExcalidrawElement[]; clusterCount: number; movedCount: number } {
  const active = elements.filter((e) => !e.isDeleted);
  const selectedStickies = active.filter(
    (e) => selectedIds.includes(e.id) && isStickyElement(e) && !e.locked
  );
  const targets =
    selectedStickies.length >= 2
      ? selectedStickies
      : active.filter((e) => isStickyElement(e) && !e.locked);

  if (targets.length === 0) {
    return { elements, clusterCount: 0, movedCount: 0 };
  }

  let minX = Infinity;
  let minY = Infinity;
  for (const t of targets) {
    const b = getNormalizedBounds(t);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
  }
  const originX = Math.max(48, Math.round(minX));
  const originY = Math.max(120, Math.round(minY));

  const groups = new Map<string, ExcalidrawElement[]>();
  for (const el of targets) {
    const key = (el.backgroundColor || '#FEF08A').toUpperCase();
    const bucket = groups.get(key) || [];
    bucket.push(el);
    groups.set(key, bucket);
  }

  const colSpacing = 32;
  const rowGap = 24;
  const posById = new Map<string, { x: number; y: number }>();

  let colIdx = 0;
  let cursorX = originX;
  const headerElements: ExcalidrawElement[] = [];

  for (const [colorHex, items] of groups.entries()) {
    const sorted = [...items].sort((a, b) => {
      const va = a.voteDots?.length ?? a.votes ?? 0;
      const vb = b.voteDots?.length ?? b.votes ?? 0;
      if (vb !== va) return vb - va;
      return a.y - b.y;
    });

    const colMaxW = Math.max(212, ...sorted.map((it) => Math.ceil(getNormalizedBounds(it).width)));
    const clusterTitle = `${resolveStickyColorFamilyLabel(colorHex)} (${sorted.length})`;
    headerElements.push(
      createExcalidrawElement({
        type: 'text',
        name: '__velum_cluster_header__',
        x: cursorX,
        y: originY - 36,
        width: colMaxW,
        height: 26,
        text: clusterTitle,
        strokeColor: sorted[0]?.strokeColor || '#6366F1',
        backgroundColor: 'transparent',
        fontFamily: 2,
        fontSize: 13,
        fontWeight: 'bold',
        textAlign: 'left',
      })
    );

    let cursorY = originY;
    for (const item of sorted) {
      const b = getNormalizedBounds(item);
      posById.set(item.id, { x: cursorX, y: cursorY });
      cursorY += Math.ceil(b.height) + rowGap;
    }
    cursorX += colMaxW + colSpacing;
    colIdx++;
  }

  // Replace previous auto-generated cluster headers so repeated clustering stays spotless
  const cleanedElements = elements.filter((el) => el.name !== '__velum_cluster_header__');
  const nextElements = cleanedElements.map((el) => {
    const nextPos = posById.get(el.id);
    if (!nextPos) return el;
    return {
      ...el,
      x: nextPos.x,
      y: nextPos.y,
      version: el.version + 1,
    };
  });

  return {
    elements: [...nextElements, ...headerElements],
    clusterCount: groups.size,
    movedCount: posById.size,
  };
}

export function applyDotVoteToElement(
  el: ExcalidrawElement,
  delta: number,
  dotColor: string = DOT_VOTE_COLORS[0]
): ExcalidrawElement {
  const existingDots = Array.isArray(el.voteDots)
    ? [...el.voteDots]
    : Array.from({ length: el.votes || 0 }, (_, i) => DOT_VOTE_COLORS[i % DOT_VOTE_COLORS.length]);

  if (delta > 0) {
    existingDots.push(dotColor);
  } else if (delta < 0 && existingDots.length > 0) {
    existingDots.pop();
  } else if (delta === 0) {
    return { ...el, votes: 0, voteDots: [], version: el.version + 1 };
  }

  return {
    ...el,
    voteDots: existingDots,
    votes: existingDots.length,
    version: el.version + 1,
  };
}

export function addReactionStampToElement(
  el: ExcalidrawElement,
  emoji: string
): ExcalidrawElement {
  const current = { ...(el.reactions || {}) };
  current[emoji] = (current[emoji] || 0) + 1;
  return {
    ...el,
    reactions: current,
    version: el.version + 1,
  };
}

/**
 * Ranks all voted cards/stickies cleanly into a horizontal spotlight row ordered by descending votes
 * and returns IDs of the top winners.
 */
export function rankWorkshopElementsByVotes(elements: ExcalidrawElement[]): {
  elements: ExcalidrawElement[];
  winnerIds: string[];
} {
  const voted = elements.filter(
    (e) =>
      !e.isDeleted &&
      !e.locked &&
      (e.type === 'sticky' || e.type === 'rectangle') &&
      ((e.voteDots?.length ?? e.votes ?? 0) > 0)
  );
  if (voted.length === 0) return { elements, winnerIds: [] };

  const sorted = [...voted].sort(
    (a, b) => (b.voteDots?.length ?? b.votes ?? 0) - (a.voteDots?.length ?? a.votes ?? 0)
  );
  const maxVotes = sorted[0].voteDots?.length ?? sorted[0].votes ?? 0;
  const winnerIds = sorted
    .filter((e) => (e.voteDots?.length ?? e.votes ?? 0) === maxVotes)
    .map((e) => e.id);

  // Arrange voted items cleanly in top-ranked order starting near top-most voted card
  let minX = Infinity;
  let minY = Infinity;
  for (const v of voted) {
    minX = Math.min(minX, v.x);
    minY = Math.min(minY, v.y);
  }

  const posById = new Map<string, { x: number; y: number }>();
  let curX = Math.round(minX);
  let curY = Math.round(minY);
  let rowMaxH = 0;

  sorted.forEach((el, idx) => {
    const b = getNormalizedBounds(el);
    if (idx > 0 && idx % 4 === 0) {
      curX = Math.round(minX);
      curY += rowMaxH + 28;
      rowMaxH = 0;
    }
    posById.set(el.id, { x: curX, y: curY });
    curX += b.width + 24;
    rowMaxH = Math.max(rowMaxH, b.height);
  });

  const next = elements.map((el) => {
    const pos = posById.get(el.id);
    if (!pos) return el;
    return { ...el, x: pos.x, y: pos.y, version: el.version + 1 };
  });

  return { elements: next, winnerIds };
}

export function createC4ContainerElement(
  center: Point,
  theme: 'light' | 'dark',
  options?: {
    title?: string;
    subtitle?: string;
    description?: string;
    iconKey?: ArchitectureIconKey;
    healthStatus?: 'healthy' | 'degraded' | 'staging' | 'production';
  }
): ExcalidrawElement {
  const w = 226;
  const h = options?.description ? 104 : 88;
  return createExcalidrawElement({
    type: 'rectangle',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: options?.title || 'Auth Service',
    subtitle: options?.subtitle || 'Go · gRPC · Redis',
    description: options?.description || 'Issues JWT & session tokens',
    iconKey: options?.iconKey || 'service',
    healthStatus: options?.healthStatus || 'production',
    strokeColor: theme === 'dark' ? '#818CF8' : '#4F46E5',
    backgroundColor: theme === 'dark' ? '#1E1B4B' : '#EEF2FF',
    textColor: theme === 'dark' ? '#E0E7FF' : '#1E1B4B',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    fontFamily: 2,
    fontSize: 14,
    fontWeight: 'bold',
    borderRadius: 6,
    shadow: 'subtle',
    roleLayer: 'C4 Container',
  });
}

export interface ArchitectStencilSpec {
  id: string;
  category: 'c4' | 'cloud';
  label: string;
  subtitle: string;
  roleLayer: string;
  description: string;
  keywords: string;
  iconKey?: ArchitectureIconKey;
  shapeVariant?: ExcalidrawElement['shapeVariant'];
  lightStroke: string;
  lightFill: string;
  lightText: string;
  darkStroke: string;
  darkFill: string;
  darkText: string;
  slaMetric?: string;
}

export const ARCHITECT_C4_CATALOG: ArchitectStencilSpec[] = [
  {
    id: 'c4-person',
    category: 'c4',
    label: 'Person',
    subtitle: 'C4 · Actor',
    roleLayer: 'C4 Person',
    description: 'End user or platform operator',
    keywords: 'c4 person user actor human customer',
    iconKey: 'user',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
  },
  {
    id: 'c4-external',
    category: 'c4',
    label: 'External System',
    subtitle: '3rd-Party · HTTPS',
    roleLayer: 'External System',
    description: 'Stripe, Auth0, or external SaaS API',
    keywords: 'c4 external system third party saas vendor',
    iconKey: 'external',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
  },
  {
    id: 'c4-software-system',
    category: 'c4',
    label: 'Software System',
    subtitle: 'C4 · System',
    roleLayer: 'Software System',
    description: 'Top-level bounded product platform',
    keywords: 'c4 software system platform boundary context',
    iconKey: 'webapp',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
  },
  {
    id: 'c4-container',
    category: 'c4',
    label: 'Container',
    subtitle: 'Go · gRPC · Docker',
    roleLayer: 'C4 Container',
    description: 'Deployable service, SPA, or worker',
    keywords: 'c4 container service docker app microservice',
    iconKey: 'service',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
    slaMetric: 'p99 < 20ms',
  },
  {
    id: 'c4-component',
    category: 'c4',
    label: 'Component',
    subtitle: 'TypeScript · Module',
    roleLayer: 'C4 Component',
    description: 'Internal controller, handler, or repository',
    keywords: 'c4 component module controller domain logic',
    iconKey: 'ai',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
  },
];

export const ARCHITECT_CLOUD_INFRA_CATALOG: ArchitectStencilSpec[] = [
  {
    id: 'cloud-api-gateway',
    category: 'cloud',
    label: 'API Gateway',
    subtitle: 'Envoy · JWT · REST',
    roleLayer: 'Edge & Ingress',
    description: 'Rate limiting, TLS termination & auth',
    keywords: 'api gateway envoy kong ingress rest http edge',
    iconKey: 'gateway',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
    slaMetric: '99.99% SLA',
  },
  {
    id: 'cloud-load-balancer',
    category: 'cloud',
    label: 'Load Balancer',
    subtitle: 'ALB · L7 · Multi-AZ',
    roleLayer: 'Edge & Ingress',
    description: 'Health-checked traffic distribution',
    keywords: 'load balancer alb nlb nginx haproxy traffic',
    iconKey: 'loadbalancer',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
  },
  {
    id: 'cloud-microservice',
    category: 'cloud',
    label: 'Microservice',
    subtitle: 'Go · gRPC · K8s',
    roleLayer: 'Compute Service',
    description: 'Stateless domain service pod',
    keywords: 'microservice api backend service go rust java k8s',
    iconKey: 'service',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
    slaMetric: 'p99 < 18ms',
  },
  {
    id: 'cloud-kafka',
    category: 'cloud',
    label: 'Message Queue / Kafka',
    subtitle: 'Kafka 3.7 · Async',
    roleLayer: 'Event Streaming',
    description: 'Partitioned event log & pub/sub bus',
    keywords: 'kafka queue sqs rabbitmq pubsub broker event stream',
    iconKey: 'queue',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
  },
  {
    id: 'cloud-redis',
    category: 'cloud',
    label: 'Cache / Redis',
    subtitle: 'Redis 7.2 · Cluster',
    roleLayer: 'In-Memory Cache',
    description: 'Sub-millisecond hot-key & session cache',
    keywords: 'redis cache memcached cluster memory fast',
    iconKey: 'redis',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
    slaMetric: 'p99 < 2ms',
  },
  {
    id: 'cloud-database',
    category: 'cloud',
    label: 'Database Cylinder',
    subtitle: 'PostgreSQL 16',
    roleLayer: 'Data Store',
    description: 'ACID relational primary + read replica',
    keywords: 'database cylinder postgres mysql sql rdbms storage',
    iconKey: 'postgres',
    shapeVariant: 'cylinder',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
  },
  {
    id: 'cloud-storage-cdn',
    category: 'cloud',
    label: 'Storage / CDN',
    subtitle: 'S3 · CloudFront',
    roleLayer: 'Object & Edge',
    description: 'Immutable assets & global edge cache',
    keywords: 'storage s3 gcs cdn cloudfront blob object bucket',
    iconKey: 'cdn',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
  },
  {
    id: 'cloud-serverless',
    category: 'cloud',
    label: 'Serverless Function',
    subtitle: 'Lambda · Node 22',
    roleLayer: 'Serverless Compute',
    description: 'Event-triggered auto-scaling function',
    keywords: 'serverless lambda cloud function worker faas',
    iconKey: 'lambda',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
  },
  {
    id: 'cloud-vpc-zone',
    category: 'cloud',
    label: 'VPC / Security Zone',
    subtitle: '10.0.0.0/16 · Private',
    roleLayer: 'Network Boundary',
    description: 'Isolated subnet & zero-trust perimeter',
    keywords: 'vpc security zone subnet network boundary frame',
    shapeVariant: 'vpc-boundary',
    lightStroke: '#CBD5E1',
    lightFill: 'rgba(37, 99, 235, 0.03)',
    lightText: '#1D4ED8',
    darkStroke: '#374151',
    darkFill: 'rgba(59, 130, 246, 0.06)',
    darkText: '#93C5FD',
  },
  {
    id: 'cloud-swimlane',
    category: 'cloud',
    label: 'Swimlane',
    subtitle: 'Cross-Tier Lanes',
    roleLayer: 'Process Lanes',
    description: 'Horizontal tier separation container',
    keywords: 'swimlane lanes tier process boundary pool',
    shapeVariant: 'swimlane',
    lightStroke: '#E2E8F0',
    lightFill: '#FFFFFF',
    lightText: '#111827',
    darkStroke: '#262A34',
    darkFill: '#16181D',
    darkText: '#F3F4F6',
  },
];

export const ARCHITECT_PROTOCOL_PILLS: { id: string; label: string; color: string; darkColor: string }[] = [
  { id: 'rest', label: 'REST', color: '#2563EB', darkColor: '#60A5FA' },
  { id: 'grpc', label: 'gRPC', color: '#0284C7', darkColor: '#38BDF8' },
  { id: 'kafka', label: 'Kafka', color: '#D97706', darkColor: '#FBBF24' },
  { id: 'graphql', label: 'GraphQL', color: '#9333EA', darkColor: '#C084FC' },
  { id: 'sla-9999', label: '99.99% SLA', color: '#059669', darkColor: '#34D399' },
];

export function createArchitectStencilElement(
  stencilId: string,
  center: Point,
  theme: 'light' | 'dark'
): ExcalidrawElement {
  if (stencilId === 'cloud-vpc-zone') {
    return createVpcBoundaryElement(center, theme);
  }
  if (stencilId === 'cloud-swimlane') {
    return createSwimlaneContainerElement(center, theme);
  }
  const allSpecs = [...ARCHITECT_C4_CATALOG, ...ARCHITECT_CLOUD_INFRA_CATALOG];
  const spec = allSpecs.find((s) => s.id === stencilId) || ARCHITECT_C4_CATALOG[3];
  const isDark = theme === 'dark';
  const isCylinder = spec.shapeVariant === 'cylinder';
  const w = isCylinder ? 184 : 228;
  const h = isCylinder ? 108 : 96;

  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: spec.shapeVariant,
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: spec.label,
    subtitle: spec.subtitle,
    roleLayer: spec.roleLayer,
    description: spec.description,
    iconKey: spec.iconKey,
    slaMetric: spec.slaMetric,
    healthStatus: 'production',
    strokeColor: isDark ? spec.darkStroke : spec.lightStroke,
    backgroundColor: isDark ? spec.darkFill : spec.lightFill,
    textColor: isDark ? spec.darkText : spec.lightText,
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    fontFamily: 2,
    fontSize: 13.5,
    fontWeight: 'bold',
    borderRadius: 6,
    shadow: 'subtle',
  });
}

export function createSwimlaneContainerElement(
  center: Point,
  theme: 'light' | 'dark',
  lanes: string[] = ['Client', 'API Tier', 'Data Tier']
): ExcalidrawElement {
  const w = 680;
  const h = Math.max(240, lanes.length * 130);
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'swimlane',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: 'Cross-Tier Architecture Flow',
    swimlanes: lanes,
    strokeColor: theme === 'dark' ? '#475569' : '#64748B',
    backgroundColor: theme === 'dark' ? '#111622' : '#FFFFFF',
    textColor: theme === 'dark' ? '#E2E8F0' : '#0F172A',
    fillStyle: 'solid',
    fillOpacity: 65,
    strokeWidth: 1.75,
    roughness: 0,
    fontFamily: 2,
    fontSize: 13,
    fontWeight: 'bold',
    borderRadius: 12,
  });
}

export function createVpcBoundaryElement(
  center: Point,
  theme: 'light' | 'dark',
  title = 'VPC · Private Subnet (10.0.0.0/16)'
): ExcalidrawElement {
  const w = 540;
  const h = 340;
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'vpc-boundary',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: title,
    strokeColor: theme === 'dark' ? '#38BDF8' : '#0284C7',
    backgroundColor: theme === 'dark' ? '#0C2D48' : '#F0F9FF',
    textColor: theme === 'dark' ? '#BAE6FD' : '#0369A1',
    fillStyle: 'solid',
    fillOpacity: 24,
    strokeStyle: 'dashed',
    strokeWidth: 2,
    roughness: 0,
    fontFamily: 3,
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'left',
    verticalAlign: 'top',
    borderRadius: 14,
  });
}

export function createSlaMetricPillElement(
  center: Point,
  theme: 'light' | 'dark',
  metric = 'p99: 12ms · 15k RPS',
  hostElement?: ExcalidrawElement | null
): ExcalidrawElement {
  const w = 168;
  const h = 28;
  let x = Math.round(center.x - w / 2);
  let y = Math.round(center.y - h / 2);
  let attachedToId: string | undefined;
  let attachOffset: Point | undefined;

  if (hostElement && !hostElement.isDeleted) {
    const hb = getNormalizedBounds(hostElement);
    attachOffset = {
      x: Math.round(hb.width / 2 - w / 2),
      y: Math.round(hb.height + 10),
    };
    x = Math.round(hb.minX + attachOffset.x);
    y = Math.round(hb.minY + attachOffset.y);
    attachedToId = hostElement.id;
  }

  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'sla-pill',
    x,
    y,
    width: w,
    height: h,
    text: metric,
    slaMetric: metric,
    attachedToId,
    attachOffset,
    strokeColor: theme === 'dark' ? '#34D399' : '#059669',
    backgroundColor: theme === 'dark' ? '#062E22' : '#ECFDF5',
    textColor: theme === 'dark' ? '#A7F3D0' : '#065F46',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    fontFamily: 3,
    fontSize: 11,
    fontWeight: 'bold',
    borderRadius: 999,
    shadow: 'subtle',
  });
}

/**
 * Keeps attached Metric / SLA Pills locked relative to their host node/connector when the host moves or resizes.
 */
export function syncAttachedPills(
  elements: ExcalidrawElement[],
  movedIds?: Set<string>
): ExcalidrawElement[] {
  const hasAttached = elements.some((el) => !el.isDeleted && Boolean(el.attachedToId));
  if (!hasAttached) return elements;

  const byId = new Map(elements.map((e) => [e.id, e]));
  let changed = false;

  const next = elements.map((el) => {
    if (el.isDeleted || !el.attachedToId) return el;
    if (movedIds && !movedIds.has(el.attachedToId)) return el;
    const host = byId.get(el.attachedToId);
    if (!host || host.isDeleted) return el;

    const hb = getNormalizedBounds(host);
    const offset = el.attachOffset || {
      x: Math.round(hb.width / 2 - el.width / 2),
      y: Math.round(hb.height + 10),
    };
    const nextX = Math.round(hb.minX + offset.x);
    const nextY = Math.round(hb.minY + offset.y);
    if (nextX === el.x && nextY === el.y) return el;
    changed = true;
    return {
      ...el,
      x: nextX,
      y: nextY,
    };
  });

  return changed ? next : elements;
}

/**
 * Finds nearest eligible host element when dragging/dropping an SLA pill so it magnetically attaches.
 */
export function findHostForAttachedPill(
  pill: ExcalidrawElement,
  elements: ExcalidrawElement[],
  maxDistance = 64
): { hostId: string; attachOffset: Point } | null {
  const pb = getNormalizedBounds(pill);
  let bestHost: ExcalidrawElement | null = null;
  let bestDist = maxDistance;

  for (const el of elements) {
    if (
      el.isDeleted ||
      el.id === pill.id ||
      el.shapeVariant === 'sla-pill' ||
      el.shapeVariant === 'matrix-2x2'
    ) {
      continue;
    }
    const hb = getNormalizedBounds(el);
    const dx = Math.max(0, hb.minX - pb.centerX, pb.centerX - hb.maxX);
    const dy = Math.max(0, hb.minY - pb.centerY, pb.centerY - hb.maxY);
    const dist = Math.hypot(dx, dy);
    if (dist < bestDist) {
      bestDist = dist;
      bestHost = el;
    }
  }

  if (!bestHost) return null;
  const hb = getNormalizedBounds(bestHost);
  return {
    hostId: bestHost.id,
    attachOffset: {
      x: Math.round(pb.minX - hb.minX),
      y: Math.round(pb.minY - hb.minY),
    },
  };
}

// =============================================================================
// MODE VISUAL & COLOR IDENTITY PRESETS
// =============================================================================

export interface ModeAestheticSpec {
  canvasBg: string;
  gridStyle: CanvasGridStyle;
  defaultStroke: string;
  defaultFill: string;
  defaultTextColor: string;
  accentColor: string;
  secondaryAccent: string;
}

export interface ModeAestheticPreset {
  mode: WorkspaceTierMode;
  label: string;
  shortLabel: string;
  tagline: string;
  light: ModeAestheticSpec;
  dark: ModeAestheticSpec;
  defaultRoughness: RoughnessLevel;
  defaultFontFamily: FontFamilyId;
  defaultConnectorRouting: ArrowRouting;
  swatches: Array<{ hex: string; label: string }>;
  fillSwatches: Array<{ hex: string; label: string }>;
}

export const MODE_AESTHETIC_PRESETS: Record<WorkspaceTierMode, ModeAestheticPreset> = {
  sketch: {
    mode: 'sketch',
    label: 'Sketch Mode',
    shortLabel: 'Sketch',
    tagline: 'Clean visual studio for rapid wireframes, storyboards, ink-to-shape & mind-maps',
    light: {
      canvasBg: '#F5F6F8',
      gridStyle: 'dots',
      defaultStroke: '#111827',
      defaultFill: '#FFFFFF',
      defaultTextColor: '#111827',
      accentColor: '#2563EB',
      secondaryAccent: '#4B5563',
    },
    dark: {
      canvasBg: '#0E1014',
      gridStyle: 'dots',
      defaultStroke: '#F3F4F6',
      defaultFill: '#16181D',
      defaultTextColor: '#F3F4F6',
      accentColor: '#3B82F6',
      secondaryAccent: '#9CA3AF',
    },
    defaultRoughness: 1,
    defaultFontFamily: 2,
    defaultConnectorRouting: 'curved',
    swatches: [
      { hex: '#111827', label: 'Slate Ink' },
      { hex: '#2563EB', label: 'Royal Blue' },
      { hex: '#059669', label: 'Emerald' },
      { hex: '#D97706', label: 'Amber' },
      { hex: '#DC2626', label: 'Crimson' },
      { hex: '#64748B', label: 'Muted Slate' },
    ],
    fillSwatches: [
      { hex: 'transparent', label: 'None' },
      { hex: '#FFFFFF', label: 'Pure White' },
      { hex: '#EFF6FF', label: 'Blue Wash' },
      { hex: '#ECFDF5', label: 'Mint Wash' },
      { hex: '#FEF3C7', label: 'Amber Wash' },
    ],
  },
  workshop: {
    mode: 'workshop',
    label: 'Workshop Mode',
    shortLabel: 'Workshop',
    tagline: 'Open facilitation board with tactile stickies, timer, dot-voting & affinity clustering',
    light: {
      canvasBg: '#FAFAFB',
      gridStyle: 'dots',
      defaultStroke: '#2563EB',
      defaultFill: '#FEF3C7',
      defaultTextColor: '#1F2937',
      accentColor: '#2563EB',
      secondaryAccent: '#0EA5E9',
    },
    dark: {
      canvasBg: '#0E1014',
      gridStyle: 'dots',
      defaultStroke: '#3B82F6',
      defaultFill: '#3B3318',
      defaultTextColor: '#F3F4F6',
      accentColor: '#3B82F6',
      secondaryAccent: '#60A5FA',
    },
    defaultRoughness: 0,
    defaultFontFamily: 2,
    defaultConnectorRouting: 'curved',
    swatches: [
      { hex: '#2563EB', label: 'Royal Blue' },
      { hex: '#0EA5E9', label: 'Sky' },
      { hex: '#10B981', label: 'Emerald' },
      { hex: '#F59E0B', label: 'Amber' },
      { hex: '#F43F5E', label: 'Coral Rose' },
      { hex: '#1F2937', label: 'Slate Ink' },
    ],
    fillSwatches: [
      { hex: '#FEF3C7', label: 'Butter Yellow' },
      { hex: '#DCFCE7', label: 'Mint' },
      { hex: '#FCE7F3', label: 'Coral Rose' },
      { hex: '#E0F2FE', label: 'Sky' },
      { hex: '#EDE9FE', label: 'Lavender' },
      { hex: '#FFEDD5', label: 'Peach' },
    ],
  },
  pro: {
    mode: 'pro',
    label: 'Architect Mode',
    shortLabel: 'Architect',
    tagline: 'Precision engineering workbench with crisp white cards, orthogonal routing & live code sync',
    light: {
      canvasBg: '#F8FAFC',
      gridStyle: 'grid',
      defaultStroke: '#2563EB',
      defaultFill: '#FFFFFF',
      defaultTextColor: '#111827',
      accentColor: '#2563EB',
      secondaryAccent: '#0284C7',
    },
    dark: {
      canvasBg: '#0E1014',
      gridStyle: 'blueprint',
      defaultStroke: '#3B82F6',
      defaultFill: '#16181D',
      defaultTextColor: '#F3F4F6',
      accentColor: '#3B82F6',
      secondaryAccent: '#60A5FA',
    },
    defaultRoughness: 0,
    defaultFontFamily: 2,
    defaultConnectorRouting: 'elbow',
    swatches: [
      { hex: '#2563EB', label: 'Royal Blue' },
      { hex: '#0284C7', label: 'Sky' },
      { hex: '#059669', label: 'Emerald' },
      { hex: '#D97706', label: 'Amber' },
      { hex: '#7C3AED', label: 'Violet' },
      { hex: '#111827', label: 'Slate Ink' },
    ],
    fillSwatches: [
      { hex: 'transparent', label: 'None' },
      { hex: '#FFFFFF', label: 'Pure White' },
      { hex: '#EFF6FF', label: 'Soft Blue' },
      { hex: '#ECFDF5', label: 'Soft Emerald' },
      { hex: '#FEF3C7', label: 'Soft Amber' },
      { hex: '#F5F3FF', label: 'Soft Violet' },
    ],
  },
};

export function getModeAestheticPreset(
  mode: WorkspaceTierMode,
  theme: 'light' | 'dark'
): ModeAestheticSpec & { preset: ModeAestheticPreset } {
  const preset = MODE_AESTHETIC_PRESETS[mode] || MODE_AESTHETIC_PRESETS.pro;
  const spec = theme === 'dark' ? preset.dark : preset.light;
  return { ...spec, preset };
}

// =============================================================================
// MODE EXCLUSIVE SIGNATURE SHAPE BUILDERS
// =============================================================================

export function createSpeechBubbleElement(
  center: Point,
  theme: 'light' | 'dark',
  caption = 'Key takeaway or quote...',
  roughness: RoughnessLevel = 1
): ExcalidrawElement {
  const w = 224;
  const h = 112;
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'speech-bubble',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: caption,
    strokeColor: theme === 'dark' ? '#F07157' : '#D94E34',
    backgroundColor: theme === 'dark' ? '#24201D' : '#FFFDF9',
    textColor: theme === 'dark' ? '#F5F2EB' : '#1F2937',
    fillStyle: 'solid',
    strokeWidth: 1.85,
    roughness,
    fontFamily: 4,
    fontSize: 14,
    borderRadius: 18,
    shadow: 'subtle',
  });
}

export function createThoughtCloudElement(
  center: Point,
  theme: 'light' | 'dark',
  caption = 'Key idea / hypothesis',
  roughness: RoughnessLevel = 1
): ExcalidrawElement {
  const w = 220;
  const h = 128;
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'cloud',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: caption,
    strokeColor: theme === 'dark' ? '#D6CFC4' : '#1F2937',
    backgroundColor: theme === 'dark' ? '#23211E' : '#FFFBF2',
    textColor: theme === 'dark' ? '#F5F2EB' : '#1F2937',
    fillStyle: 'solid',
    strokeWidth: 1.75,
    roughness,
    fontFamily: 4,
    fontSize: 14,
    borderRadius: 18,
    shadow: 'subtle',
  });
}

export function createHandDrawnBracketElement(
  center: Point,
  theme: 'light' | 'dark',
  bracket: '{' | '}' = '{',
  caption = 'Grouped notes',
  roughness: RoughnessLevel = 1
): ExcalidrawElement {
  const w = 188;
  const h = 136;
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'curly-brace',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: `${bracket}\n${caption}`,
    strokeColor: theme === 'dark' ? '#F07157' : '#D94E34',
    backgroundColor: 'transparent',
    textColor: theme === 'dark' ? '#F5F2EB' : '#1F2937',
    fillStyle: 'solid',
    strokeWidth: 2,
    roughness,
    fontFamily: 4,
    fontSize: 14,
    borderRadius: 8,
  });
}

export function createDividerLineElement(
  center: Point,
  theme: 'light' | 'dark',
  caption = '',
  roughness: RoughnessLevel = 1
): ExcalidrawElement {
  const w = 320;
  const h = 28;
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'divider-line',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: caption,
    strokeColor: theme === 'dark' ? '#8F887E' : '#9C8F7E',
    backgroundColor: 'transparent',
    textColor: theme === 'dark' ? '#C9C2B7' : '#6B7280',
    fillStyle: 'solid',
    strokeWidth: 1.75,
    roughness,
    fontFamily: 4,
    fontSize: 12,
  });
}

export function createIndexCardElement(
  center: Point,
  theme: 'light' | 'dark',
  caption = 'Index Card\n- Core concept or quote\n- Supporting detail\n- Next question to explore',
  roughness: RoughnessLevel = 1
): ExcalidrawElement {
  const w = 264;
  const h = 168;
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'index-card',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: caption,
    strokeColor: theme === 'dark' ? '#575049' : '#C8BEB0',
    backgroundColor: theme === 'dark' ? '#23211E' : '#FFFDF9',
    textColor: theme === 'dark' ? '#F5F2EB' : '#1F2937',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness,
    fontFamily: 4,
    fontSize: 13.5,
    borderRadius: 10,
    shadow: 'subtle',
  });
}

export function createStoryboardFrameElement(
  center: Point,
  theme: 'light' | 'dark',
  sceneNumber = 1,
  caption = 'Scene 1 — Opening moment & user action',
  roughness: RoughnessLevel = 1
): ExcalidrawElement {
  const w = 280;
  const h = 200;
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'storyboard-frame',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    calloutNumber: sceneNumber,
    text: caption,
    strokeColor: theme === 'dark' ? '#D6CFC4' : '#1F2937',
    backgroundColor: theme === 'dark' ? '#211F1D' : '#FFFDF9',
    textColor: theme === 'dark' ? '#F5F2EB' : '#1F2937',
    fillStyle: 'solid',
    strokeWidth: 1.85,
    roughness,
    fontFamily: 4,
    fontSize: 13,
    borderRadius: 10,
    shadow: 'subtle',
  });
}

export function createKanbanColumnElement(
  center: Point,
  theme: 'light' | 'dark',
  title = 'In Progress (3)'
): ExcalidrawElement {
  const w = 280;
  const h = 420;
  return createExcalidrawElement({
    type: 'frame',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    frameName: title,
    strokeColor: theme === 'dark' ? '#6366F1' : '#4F46E5',
    backgroundColor: theme === 'dark' ? '#1E1B4B' : '#F5F3FF',
    fillStyle: 'solid',
    strokeWidth: 2,
    roughness: 0,
    borderRadius: 16,
  });
}

export function createReactionStickerElement(
  center: Point,
  emoji: string
): ExcalidrawElement {
  const size = 56;
  return createExcalidrawElement({
    type: 'text',
    x: Math.round(center.x - size / 2),
    y: Math.round(center.y - size / 2),
    width: size,
    height: size,
    text: emoji,
    fontSize: 36,
    textAlign: 'center',
    verticalAlign: 'middle',
    strokeColor: '#000000',
    backgroundColor: 'transparent',
    shadow: 'subtle',
  });
}

export function createErdTableElement(
  center: Point,
  theme: 'light' | 'dark',
  tableName = 'users'
): ExcalidrawElement {
  const rows = [
    [tableName, 'Type', 'Key'],
    ['id', 'UUID', 'PK'],
    ['email', 'VARCHAR(255)', 'UQ'],
    ['created_at', 'TIMESTAMPTZ', 'NOT NULL'],
    ['organization_id', 'UUID', 'FK -> orgs'],
  ];

  const base = createTableElement(
    Math.round(center.x - 148),
    Math.round(center.y - 70),
    rows.length,
    3
  );

  return {
    ...base,
    shapeVariant: 'erd-table',
    text: tableName,
    strokeColor: theme === 'dark' ? '#38BDF8' : '#0284C7',
    backgroundColor: theme === 'dark' ? '#0C2D48' : '#F0F9FF',
    textColor: theme === 'dark' ? '#F8FAFC' : '#0F172A',
    width: 296,
    height: 170,
    tableData: { rows, headerRow: true },
    borderRadius: 10,
    shadow: 'subtle',
  };
}

export function createArchitectureLegendElement(
  elements: ExcalidrawElement[],
  center: Point,
  theme: 'light' | 'dark'
): ExcalidrawElement {
  const active = elements.filter((e) => !e.isDeleted && e.shapeVariant !== 'legend-card');
  const isDark = theme === 'dark';

  // Group nodes by color & semantic role so the legend reflects the real canvas
  const colorGroups = new Map<string, { color: string; label: string; count: number }>();
  const protocols = new Set<string>();

  for (const el of active) {
    if (el.type === 'arrow' || el.type === 'line') {
      const txt = (el.text || '').trim();
      if (txt) protocols.add(txt.slice(0, 18));
      continue;
    }
    if (el.type === 'text' || el.type === 'freedraw') continue;

    const swatch = el.strokeColor || (isDark ? '#38BDF8' : '#2563EB');
    const role =
      el.roleLayer ||
      (el.shapeVariant === 'erd-table'
        ? 'Database ERD Table'
        : el.shapeVariant === 'vpc-boundary'
        ? 'VPC / Security Zone'
        : el.shapeVariant === 'sla-pill'
        ? 'Protocol / SLA Badge'
        : el.shapeVariant === 'cylinder' || el.iconKey === 'postgres' || el.iconKey === 'database'
        ? 'Data Store'
        : el.iconKey === 'queue'
        ? 'Event Stream / Queue'
        : el.iconKey === 'redis' || el.iconKey === 'cache'
        ? 'In-Memory Cache'
        : el.iconKey === 'gateway' || el.iconKey === 'loadbalancer' || el.iconKey === 'cdn'
        ? 'Edge & Ingress'
        : el.iconKey === 'service' || el.iconKey === 'lambda'
        ? 'Compute / Service'
        : el.iconKey === 'user'
        ? 'C4 Person / Actor'
        : el.type === 'frame'
        ? 'Boundary Frame'
        : 'System Component');

    const key = `${swatch.toLowerCase()}::${role}`;
    const prev = colorGroups.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      colorGroups.set(key, { color: swatch, label: role, count: 1 });
    }
    if (el.slaMetric) protocols.add(el.slaMetric);
  }

  const entries = Array.from(colorGroups.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  if (entries.length === 0) {
    entries.push(
      { color: isDark ? '#38BDF8' : '#2563EB', label: 'Edge & API Services', count: 1 },
      { color: isDark ? '#34D399' : '#059669', label: 'Primary Data Stores', count: 1 },
      { color: isDark ? '#FBBF24' : '#D97706', label: 'Async Event Bus', count: 1 }
    );
  }

  const protoText = Array.from(protocols).slice(0, 4).join(' · ') || 'HTTPS · gRPC · SQL';
  const rows: string[][] = [
    ['__HEADER__', 'DIAGRAM LEGEND', protoText],
    ...entries.map((item) => [item.color, item.label, `${item.count} node${item.count === 1 ? '' : 's'}`]),
  ];

  const w = 312;
  const h = Math.max(122, 54 + entries.length * 24 + 26);

  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'legend-card',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: `DIAGRAM LEGEND\n${entries.map((e) => `${e.label} (${e.count})`).join(' · ')}`,
    subtitle: protoText,
    tableData: { rows, headerRow: true },
    strokeColor: isDark ? '#38BDF8' : '#2563EB',
    backgroundColor: isDark ? '#111B2E' : '#FFFFFF',
    textColor: isDark ? '#F8FAFC' : '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    fontFamily: 3,
    fontSize: 11,
    textAlign: 'left',
    borderRadius: 6,
    shadow: 'subtle',
  });
}

/**
 * Smart Dark-Mode Node Adaptation (Midnight Blueprint):
 * Automatically converts light fills to translucent dark-slate blueprint tones, and
 * dark strokes/text to crisp cyan/cobalt & high-contrast light ink on imported boards.
 */
export function adaptElementsToDarkTheme(
  elements: ExcalidrawElement[],
  toDark: boolean
): ExcalidrawElement[] {
  return elements.map((el) => {
    if (el.isDeleted || el.type === 'image' || el.type === 'frame') return el;

    let nextBg = el.backgroundColor;
    let nextStroke = el.strokeColor;
    let nextText = el.textColor;

    if (toDark) {
      if (nextBg && nextBg !== 'transparent') {
        const bgLower = nextBg.toLowerCase();
        if (bgLower === '#ffffff' || bgLower === '#fafafa' || bgLower === '#f8fafc' || bgLower === '#f1f5f9' || bgLower === '#fffdf9') {
          nextBg = '#161b22';
        } else if (bgLower === '#fef08a' || bgLower === '#fef3c7' || bgLower === '#fffbeb') {
          nextBg = '#291e0b';
        } else if (bgLower === '#e0f2fe' || bgLower === '#dbeafe' || bgLower === '#eff6ff' || bgLower === '#f0f9ff' || bgLower === '#eef2ff') {
          nextBg = '#132238';
        } else if (bgLower === '#d1fae5' || bgLower === '#bbf7d0' || bgLower === '#ecfdf5' || bgLower === '#f0fdfa') {
          nextBg = '#0d261f';
        } else if (bgLower === '#fce7f3' || bgLower === '#fecdd3' || bgLower === '#ffe4e6' || bgLower === '#fef2f2') {
          nextBg = '#2b141c';
        } else if (bgLower === '#ede9fe' || bgLower === '#f3e8ff' || bgLower === '#e9d5ff' || bgLower === '#f5f3ff') {
          nextBg = '#1f1636';
        }
      }
      if (nextStroke) {
        const sLower = nextStroke.toLowerCase();
        if (
          sLower === '#000000' ||
          sLower === '#1e1e1e' ||
          sLower === '#0f172a' ||
          sLower === '#111827' ||
          sLower === '#1e293b' ||
          sLower === '#1f2937' ||
          sLower === '#14171a' ||
          sLower === '#334155'
        ) {
          nextStroke = '#60a5fa';
        } else if (sLower === '#e2e8f0' || sLower === '#e5e7eb' || sLower === '#cbd5e1') {
          nextStroke = '#2d3548';
        }
      }
      if (nextText) {
        const tLower = nextText.toLowerCase();
        if (
          tLower === '#000000' ||
          tLower === '#1e1e1e' ||
          tLower === '#0f172a' ||
          tLower === '#111827' ||
          tLower === '#1e293b' ||
          tLower === '#1f2937' ||
          tLower === '#14171a' ||
          tLower === '#334155' ||
          tLower === '#1e3a8a' ||
          tLower === '#1e1b4b'
        ) {
          nextText = '#f0f6fc';
        }
      }
    } else {
      if (nextBg && nextBg !== 'transparent') {
        const bgLower = nextBg.toLowerCase();
        if (bgLower === '#1e293b' || bgLower === '#0f172a' || bgLower === '#111b2e' || bgLower === '#161b22') nextBg = '#ffffff';
        else if (bgLower === '#423306' || bgLower === '#291e0b') nextBg = '#fffbeb';
        else if (bgLower === '#0c2d48' || bgLower === '#0f2442' || bgLower === '#102340' || bgLower === '#132238') nextBg = '#eff6ff';
        else if (bgLower === '#063729' || bgLower === '#0b2a22' || bgLower === '#0d261f') nextBg = '#ecfdf5';
        else if (bgLower === '#420f1d' || bgLower === '#2d141c' || bgLower === '#2b141c') nextBg = '#fef2f2';
        else if (bgLower === '#2e1065' || bgLower === '#1f1638' || bgLower === '#1f1636') nextBg = '#f5f3ff';
      }
      if (nextStroke) {
        const sLower = nextStroke.toLowerCase();
        if (sLower === '#e2e8f0' || sLower === '#f8fafc' || sLower === '#f1f5f9' || sLower === '#f0f6fc') {
          nextStroke = '#2563eb';
        } else if (sLower === '#2d3548' || sLower === '#29303d') {
          nextStroke = '#e2e8f0';
        }
      }
      if (nextText) {
        const tLower = nextText.toLowerCase();
        if (tLower === '#f8fafc' || tLower === '#f1f5f9' || tLower === '#e2e8f0' || tLower === '#f0f6fc') {
          nextText = '#0f172a';
        }
      }
    }

    return {
      ...el,
      backgroundColor: nextBg,
      strokeColor: nextStroke,
      textColor: nextText,
      version: (el.version ?? 1) + 1,
    };
  });
}

export interface WorkshopSectionColorSpec {
  id: 'slate' | 'mint' | 'amber' | 'sky' | 'violet' | 'rose';
  label: string;
  lightBg: string;
  lightBorder: string;
  lightText: string;
  darkBg: string;
  darkBorder: string;
  darkText: string;
}

export const WORKSHOP_SECTION_PALETTE: WorkshopSectionColorSpec[] = [
  {
    id: 'slate',
    label: 'Neutral',
    lightBg: '#F8FAFC',
    lightBorder: '#CBD5E1',
    lightText: '#334155',
    darkBg: '#161A23',
    darkBorder: '#3B4559',
    darkText: '#E2E8F0',
  },
  {
    id: 'mint',
    label: 'Mint',
    lightBg: '#F0FDF4',
    lightBorder: '#4ADE80',
    lightText: '#166534',
    darkBg: '#0E241C',
    darkBorder: '#34D399',
    darkText: '#A7F3D0',
  },
  {
    id: 'amber',
    label: 'Warm Amber',
    lightBg: '#FFF7ED',
    lightBorder: '#FB923C',
    lightText: '#9A3412',
    darkBg: '#2B1B10',
    darkBorder: '#FB923C',
    darkText: '#FED7AA',
  },
  {
    id: 'sky',
    label: 'Sky',
    lightBg: '#F0F9FF',
    lightBorder: '#38BDF8',
    lightText: '#075985',
    darkBg: '#112233',
    darkBorder: '#38BDF8',
    darkText: '#BAE6FD',
  },
  {
    id: 'violet',
    label: 'Violet',
    lightBg: '#F5F3FF',
    lightBorder: '#A78BFA',
    lightText: '#5B21B6',
    darkBg: '#1E1736',
    darkBorder: '#A78BFA',
    darkText: '#DDD6FE',
  },
  {
    id: 'rose',
    label: 'Rose',
    lightBg: '#FFF1F2',
    lightBorder: '#FB7185',
    lightText: '#9F1239',
    darkBg: '#2C141E',
    darkBorder: '#FB7185',
    darkText: '#FECDD3',
  },
];

/**
 * FigJam Cmd/Ctrl+Enter rapid ideation:
 * Creates a sibling sticky directly beside (or wrapped cleanly on next row if >4 across) matching color & author.
 */
export function createSiblingStickyElement(
  source: ExcalidrawElement,
  existingElements: ExcalidrawElement[],
  theme: 'light' | 'dark'
): ExcalidrawElement {
  const b = getNormalizedBounds(source);
  const w = Math.max(168, Math.round(b.width));
  const h = Math.max(160, Math.round(b.height));
  const gap = 22;

  let candidateX = Math.round(b.maxX + gap);
  let candidateY = Math.round(b.minY);
  const active = existingElements.filter((e) => !e.isDeleted && e.type !== 'frame');

  const overlapsAny = (x: number, y: number) =>
    active.some((other) => {
      const ob = getNormalizedBounds(other);
      return !(
        x + w - 8 < ob.minX ||
        x + 8 > ob.maxX ||
        y + h - 8 < ob.minY ||
        y + 8 > ob.maxY
      );
    });

  // Try placing to the right up to 4 across, then drop below the source sticky
  let attempts = 0;
  while (overlapsAny(candidateX, candidateY) && attempts < 2) {
    candidateX += w + gap;
    attempts++;
  }
  if (overlapsAny(candidateX, candidateY)) {
    candidateX = Math.round(b.minX);
    candidateY = Math.round(b.maxY + gap);
    let downAttempts = 0;
    while (overlapsAny(candidateX, candidateY) && downAttempts < 4) {
      candidateY += h + gap;
      downAttempts++;
    }
  }

  return createExcalidrawElement({
    type: 'sticky',
    x: candidateX,
    y: candidateY,
    width: w,
    height: h,
    text: '',
    authorName: source.authorName || 'Facilitator',
    hideAuthor: source.hideAuthor,
    backgroundColor: source.backgroundColor || (theme === 'dark' ? '#3B3318' : '#FEF3C7'),
    strokeColor: source.strokeColor || (theme === 'dark' ? '#FACC15' : '#FDE68A'),
    textColor: source.textColor || (theme === 'dark' ? '#F3F4F6' : '#1F2937'),
    fillStyle: 'solid',
    fontFamily: source.fontFamily || 2,
    fontSize: source.fontSize,
    fontWeight: source.fontWeight,
    textAlign: source.textAlign || 'center',
    roughness: 0,
    borderRadius: source.borderRadius ?? 6,
  });
}

/**
 * Wraps the currently selected elements inside a real FigJam-style labeled section frame (`Shift+S`).
 */
export function wrapSelectionInSection(
  elements: ExcalidrawElement[],
  selectedIds: string[],
  theme: 'light' | 'dark',
  title = 'New Section'
): { elements: ExcalidrawElement[]; section: ExcalidrawElement } | null {
  const idSet = new Set(selectedIds);
  const targets = elements.filter((e) => !e.isDeleted && idSet.has(e.id) && e.type !== 'frame');
  if (targets.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of targets) {
    const b = getNormalizedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }

  const padX = 28;
  const padTop = 58;
  const padBottom = 28;
  const spec = WORKSHOP_SECTION_PALETTE[0];
  const isDark = theme === 'dark';

  const section = createExcalidrawElement({
    type: 'frame',
    frameStyle: 'section',
    frameName: title,
    x: Math.round(minX - padX),
    y: Math.round(minY - padTop),
    width: Math.max(280, Math.round(maxX - minX + padX * 2)),
    height: Math.max(220, Math.round(maxY - minY + padTop + padBottom)),
    backgroundColor: isDark ? spec.darkBg : spec.lightBg,
    strokeColor: isDark ? spec.darkBorder : spec.lightBorder,
    textColor: isDark ? spec.darkText : spec.lightText,
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    borderRadius: 18,
  });

  // Insert section behind target items (prepend frames before non-frame items)
  return {
    section,
    elements: [section, ...elements],
  };
}

/**
 * Computes all element IDs that live inside a collapsed (`sectionCollapsed: true`) Workshop section
 * so they remain hidden on canvas & unclickable until the section is expanded again.
 */
export function getHiddenSectionChildIds(elements: ExcalidrawElement[]): Set<string> {
  const hiddenIds = new Set<string>();
  const collapsedSections = elements.filter(
    (e) => !e.isDeleted && e.type === 'frame' && Boolean(e.sectionCollapsed)
  );
  if (collapsedSections.length === 0) return hiddenIds;

  for (const el of elements) {
    if (el.isDeleted || el.type === 'frame') continue;
    const eb = getNormalizedBounds(el);
    for (const sec of collapsedSections) {
      const sb = getNormalizedBounds(sec);
      if (
        eb.centerX >= sb.minX &&
        eb.centerX <= sb.maxX &&
        eb.centerY >= sb.minY &&
        eb.centerY <= sb.maxY
      ) {
        hiddenIds.add(el.id);
        break;
      }
    }
  }
  return hiddenIds;
}

export type WorkshopClusterCriterion = 'color' | 'votes' | 'author' | 'sentiment' | 'tag';

function classifyStickyBucket(
  el: ExcalidrawElement,
  criterion: WorkshopClusterCriterion
): { key: string; title: string; paletteIdx: number } {
  if (criterion === 'tag') {
    const match = (el.text || '').match(/#([a-zA-Z0-9_-]+)/);
    if (match) {
      const canonical = match[1].toLowerCase();
      const hash = Array.from(canonical).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      return {
        key: `tag:${canonical}`,
        title: `#${canonical}`,
        paletteIdx: hash % WORKSHOP_SECTION_PALETTE.length,
      };
    }
    return { key: 'tag:untagged', title: 'Untagged', paletteIdx: 0 };
  }
  if (criterion === 'color') {
    const label = resolveStickyColorFamilyLabel(el.backgroundColor);
    const paletteMap: Record<string, number> = {
      'Butter Yellow': 2,
      Mint: 1,
      'Coral Rose': 5,
      Sky: 3,
      Lavender: 4,
      Peach: 2,
      'Indigo Ideas': 4,
    };
    return { key: label.toLowerCase(), title: label, paletteIdx: paletteMap[label] ?? 0 };
  }
  if (criterion === 'votes') {
    const v = el.voteDots?.length ?? el.votes ?? 0;
    if (v >= 3) return { key: 'top', title: 'High Conviction (3+ votes)', paletteIdx: 1 };
    if (v >= 1) return { key: 'mid', title: 'Contenders (1-2 votes)', paletteIdx: 3 };
    return { key: 'unvoted', title: 'Backlog (0 votes)', paletteIdx: 0 };
  }
  if (criterion === 'author') {
    const author = (el.authorName || el.author || el.authorTag || 'Unassigned').trim();
    const hash = Array.from(author).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return { key: author.toLowerCase(), title: author, paletteIdx: hash % WORKSHOP_SECTION_PALETTE.length };
  }
  const txt = (el.text || '').toLowerCase();
  if (/(shipped|fast|love|great|win|boost|smooth|zero-downtime|early)/.test(txt)) {
    return { key: 'wins', title: 'Wins & Momentum', paletteIdx: 1 };
  }
  if (/(pain|slow|bug|hard|jumpy|long|blocker|attention|fix|issue|debt|needs)/.test(txt)) {
    return { key: 'pain', title: 'Friction & Risks', paletteIdx: 5 };
  }
  if (/(launch|next|bet|ship|auto|build|1-click|experiment|roadmap|template)/.test(txt)) {
    return { key: 'bets', title: 'Next Bets & Ideas', paletteIdx: 4 };
  }
  return { key: 'notes', title: 'Open Observations', paletteIdx: 3 };
}

/**
 * FigJam/Miro Organize & Cluster:
 * Groups stickies by tag, color, votes, author, or topic/sentiment AND wraps each column inside a real interactive Section frame.
 */
export function sortOrClusterStickiesIntoSections(
  elements: ExcalidrawElement[],
  selectedIds: string[],
  criterion: WorkshopClusterCriterion,
  theme: 'light' | 'dark'
): { elements: ExcalidrawElement[]; clusterCount: number; movedCount: number } {
  const active = elements.filter((e) => !e.isDeleted);
  const selectedStickies = active.filter(
    (e) => selectedIds.includes(e.id) && isStickyElement(e) && !e.locked
  );
  const targets =
    selectedStickies.length >= 2
      ? selectedStickies
      : active.filter((e) => isStickyElement(e) && !e.locked);

  if (targets.length === 0) {
    return { elements, clusterCount: 0, movedCount: 0 };
  }

  let minX = Infinity;
  let minY = Infinity;
  for (const t of targets) {
    const b = getNormalizedBounds(t);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
  }
  const originX = Math.round(minX);
  const originY = Math.round(minY);

  const buckets = new Map<
    string,
    { title: string; paletteIdx: number; items: ExcalidrawElement[] }
  >();
  for (const el of targets) {
    const info = classifyStickyBucket(el, criterion);
    const entry = buckets.get(info.key) || {
      title: info.title,
      paletteIdx: info.paletteIdx,
      items: [],
    };
    entry.items.push(el);
    buckets.set(info.key, entry);
  }

  const colSpacing = 36;
  const rowGap = 20;
  const padX = 22;
  const padTop = 58;
  const padBottom = 24;
  const isDark = theme === 'dark';

  const posById = new Map<string, { x: number; y: number }>();
  const sectionElements: ExcalidrawElement[] = [];
  let cursorX = originX;

  for (const bucket of buckets.values()) {
    const sorted = [...bucket.items].sort((a, b) => {
      const va = a.voteDots?.length ?? a.votes ?? 0;
      const vb = b.voteDots?.length ?? b.votes ?? 0;
      if (vb !== va) return vb - va;
      return a.y - b.y;
    });

    const colInnerW = Math.max(180, ...sorted.map((it) => Math.ceil(getNormalizedBounds(it).width)));
    const secW = colInnerW + padX * 2;
    let cursorY = originY + padTop;
    for (const item of sorted) {
      const b = getNormalizedBounds(item);
      posById.set(item.id, { x: cursorX + padX, y: cursorY });
      cursorY += Math.ceil(b.height) + rowGap;
    }
    const secH = Math.max(240, cursorY - originY - rowGap + padBottom);
    const spec = WORKSHOP_SECTION_PALETTE[bucket.paletteIdx % WORKSHOP_SECTION_PALETTE.length];

    sectionElements.push(
      createExcalidrawElement({
        type: 'frame',
        frameStyle: 'section',
        name: '__velum_cluster_section__',
        frameName: `${bucket.title} (${sorted.length})`,
        x: cursorX,
        y: originY,
        width: secW,
        height: secH,
        backgroundColor: isDark ? spec.darkBg : spec.lightBg,
        strokeColor: isDark ? spec.darkBorder : spec.lightBorder,
        textColor: isDark ? spec.darkText : spec.lightText,
        fillStyle: 'solid',
        strokeWidth: 1.5,
        roughness: 0,
        borderRadius: 18,
      })
    );

    cursorX += secW + colSpacing;
  }

  const isWholeBoardCluster = selectedStickies.length < 2;
  const cleanedBase = elements.filter(
    (el) => el.name !== '__velum_cluster_header__' && el.name !== '__velum_cluster_section__'
  );
  // If clustering across the whole board, remove old section frames that only held moved stickies
  // so fresh affinity cluster sections don't overlap stale empty retro containers.
  const remainingUnmoved = cleanedBase.filter(
    (el) => !el.isDeleted && el.type !== 'frame' && !posById.has(el.id)
  );
  const cleaned = isWholeBoardCluster
    ? cleanedBase.filter((el) => {
        if (el.type !== 'frame' || el.frameStyle !== 'section' || el.locked) return true;
        const sb = getNormalizedBounds(el);
        const hasOtherContentInside = remainingUnmoved.some((other) => {
          const ob = getNormalizedBounds(other);
          return (
            ob.centerX >= sb.minX &&
            ob.centerX <= sb.maxX &&
            ob.centerY >= sb.minY &&
            ob.centerY <= sb.maxY
          );
        });
        return hasOtherContentInside;
      })
    : cleanedBase;

  const updated = cleaned.map((el) => {
    const nextPos = posById.get(el.id);
    if (!nextPos) return el;
    return {
      ...el,
      x: nextPos.x,
      y: nextPos.y,
      version: el.version + 1,
    };
  });

  // Put sections before stickies so sections sit cleanly behind
  const nonFrames = updated.filter((e) => e.type !== 'frame');
  const existingFrames = updated.filter((e) => e.type === 'frame');

  return {
    elements: [...existingFrames, ...sectionElements, ...nonFrames],
    clusterCount: buckets.size,
    movedCount: posById.size,
  };
}

export interface VotingLeaderboardEntry {
  rank: number;
  elementId: string;
  snippet: string;
  authorName?: string;
  votes: number;
  sharePct: number;
  backgroundColor: string;
}

export function buildVotingLeaderboard(
  elements: ExcalidrawElement[],
  options?: { blindMode?: boolean; myVotesByElement?: Record<string, number> }
): { entries: VotingLeaderboardEntry[]; totalVotes: number; blindMasked?: boolean } {
  if (options?.blindMode) {
    const myVotesMap = options.myVotesByElement || {};
    const myCandidates = elements.filter(
      (e) =>
        !e.isDeleted &&
        !e.locked &&
        (isStickyElement(e) || e.type === 'rectangle') &&
        (myVotesMap[e.id] ?? 0) > 0
    );
    const totalMyVotes = myCandidates.reduce((sum, el) => sum + (myVotesMap[el.id] ?? 0), 0);
    const sortedMine = [...myCandidates].sort(
      (a, b) => (myVotesMap[b.id] ?? 0) - (myVotesMap[a.id] ?? 0)
    );
    const entries: VotingLeaderboardEntry[] = sortedMine.map((el, idx) => {
      const raw = (el.text || el.frameName || 'Untitled idea').replace(/\s+/g, ' ').trim();
      return {
        rank: idx + 1,
        elementId: el.id,
        snippet: raw.length > 72 ? `${raw.slice(0, 69)}...` : raw,
        authorName: el.authorName || el.author,
        votes: myVotesMap[el.id] ?? 0,
        sharePct: 0,
        backgroundColor: el.backgroundColor || '#FEF3C7',
      };
    });
    return { entries, totalVotes: totalMyVotes, blindMasked: true };
  }

  const candidates = elements.filter(
    (e) =>
      !e.isDeleted &&
      !e.locked &&
      (isStickyElement(e) || e.type === 'rectangle') &&
      ((e.voteDots?.length ?? e.votes ?? 0) > 0)
  );
  const totalVotes = candidates.reduce(
    (sum, el) => sum + (el.voteDots?.length ?? el.votes ?? 0),
    0
  );
  const sorted = [...candidates].sort(
    (a, b) => (b.voteDots?.length ?? b.votes ?? 0) - (a.voteDots?.length ?? a.votes ?? 0)
  );
  let lastVotes = -1;
  let currentRank = 0;
  const entries: VotingLeaderboardEntry[] = sorted.map((el, idx) => {
    const v = el.voteDots?.length ?? el.votes ?? 0;
    if (v !== lastVotes) {
      currentRank = idx + 1;
      lastVotes = v;
    }
    const raw = (el.text || el.frameName || 'Untitled idea').replace(/\s+/g, ' ').trim();
    return {
      rank: currentRank,
      elementId: el.id,
      snippet: raw.length > 72 ? `${raw.slice(0, 69)}...` : raw,
      authorName: el.authorName || el.author,
      votes: v,
      sharePct: totalVotes > 0 ? Math.round((v / totalVotes) * 100) : 0,
      backgroundColor: el.backgroundColor || '#FEF3C7',
    };
  });
  return { entries, totalVotes, blindMasked: false };
}

export function summarizeWorkshopStickiesLocally(
  elements: ExcalidrawElement[],
  selectedIds: string[] = []
): {
  title: string;
  stickyCount: number;
  topThemes: Array<{ label: string; count: number }>;
  topVoted: string[];
  actionSuggestions: string[];
  summaryText: string;
} {
  const activeStickies = elements.filter((e) => !e.isDeleted && isStickyElement(e));
  const selected =
    selectedIds.length >= 2
      ? activeStickies.filter((s) => selectedIds.includes(s.id))
      : activeStickies;
  const themeCounts = new Map<string, number>();
  for (const st of selected) {
    const info = classifyStickyBucket(st, 'sentiment');
    themeCounts.set(info.title, (themeCounts.get(info.title) || 0) + 1);
  }
  const topThemes = Array.from(themeCounts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

  const ranked = [...selected]
    .sort((a, b) => {
      const va = a.voteDots?.length ?? a.votes ?? 0;
      const vb = b.voteDots?.length ?? b.votes ?? 0;
      if (vb !== va) return vb - va;
      const ra = Object.values(a.reactions || {}).reduce((s, n) => s + n, 0);
      const rb = Object.values(b.reactions || {}).reduce((s, n) => s + n, 0);
      return rb - ra;
    })
    .slice(0, 3)
    .map((s) => (s.text || 'Untitled sticky').trim());

  const actionSuggestions = selected
    .filter((s) => /(launch|ship|fix|automate|need|add|build|checklist|1-click)/i.test(s.text || ''))
    .slice(0, 3)
    .map((s) => (s.text || '').trim());

  const lines = [
    `**Workshop Synthesis (${selected.length} stickies)**`,
    ...topThemes.map((t) => `- ${t.label}: ${t.count} note${t.count > 1 ? 's' : ''}`),
    ...(ranked.length > 0 ? ['', '**Top Signals**', ...ranked.map((r) => `- ${r}`)] : []),
    ...(actionSuggestions.length > 0
      ? ['', '**Suggested Next Steps**', ...actionSuggestions.map((a) => `[ ] ${a}`)]
      : []),
  ];

  return {
    title: 'Workshop Synthesis',
    stickyCount: selected.length,
    topThemes,
    topVoted: ranked,
    actionSuggestions,
    summaryText: lines.join('\n'),
  };
}
