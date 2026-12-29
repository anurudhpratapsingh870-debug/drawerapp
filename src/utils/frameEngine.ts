import { ExcalidrawElement, SceneDocument } from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';

export type FrameStudioMode = 'design' | 'prototype' | 'inspect';
export type DevicePresetId = 'mobile' | 'tablet' | 'desktop';
export type FrameNodeType =
  | 'navbar'
  | 'hero'
  | 'button'
  | 'input'
  | 'card'
  | 'metric'
  | 'list'
  | 'tabs'
  | 'avatar'
  | 'modal'
  | 'sidebar'
  | 'table'
  | 'toast'
  | 'tabbar'
  | 'icon'
  | 'custom_html'
  | 'container';

export type PrototypeTrigger = 'click' | 'hover' | 'submit' | 'delay';
export type PrototypeTransition =
  | 'instant'
  | 'fade'
  | 'slide-left'
  | 'slide-up'
  | 'modal-sheet'
  | 'smart-morph';
export type PrototypeActionType = 'navigate' | 'open-overlay' | 'back';

export type FrameTokenModeId = 'light' | 'dark' | 'high-contrast' | 'warm-editorial';
export type VisionSimulationMode =
  | 'none'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'achromatopsia';

export type FrameLayoutMode = 'free' | 'auto-vertical' | 'auto-horizontal' | 'css-grid';
export type FrameNodeStateVariant = 'default' | 'hover' | 'pressed' | 'disabled' | 'loading';
export type FrameNodeSizeVariant = 'sm' | 'md' | 'lg';
export type FrameNodeShadow = 'none' | 'sm' | 'md' | 'lg';
export type FrameTextStyle = 'display' | 'h1' | 'h2' | 'body' | 'caption' | 'mono';
export type FrameArtboardDevStatus = 'draft' | 'in-review' | 'ready-for-dev';

export interface FrameTokenPalette {
  surface: string;
  surfaceAlt: string;
  textPrimary: string;
  textMuted: string;
  border: string;
  accent: string;
  accentText: string;
}

export interface FrameNodeConstraints {
  horizontal: 'left' | 'right' | 'center' | 'scale';
  vertical: 'top' | 'bottom' | 'scale';
}

export interface FrameNodeDevAnnotation {
  endpoint?: string;
  rule?: string;
  owner?: string;
}

export interface FrameCornerRadii {
  tl: number;
  tr: number;
  br: number;
  bl: number;
}

export interface FrameCustomShadow {
  x: number;
  y: number;
  blur: number;
  spread: number;
}

export interface FrameComponentMaster {
  id: string;
  name: string;
  type: FrameNodeType;
  sourceArtboardId?: string;
  sourceNodeId?: string;
  variant: NonNullable<FrameNode['variant']>;
  stateVariant: FrameNodeStateVariant;
  sizeVariant: FrameNodeSizeVariant;
  radius: number;
  cornerRadii?: FrameCornerRadii;
  fill?: string;
  textColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  shadow: FrameNodeShadow;
  customShadow?: FrameCustomShadow;
  padding?: number;
  fontSize: number;
  fontWeight: NonNullable<FrameNode['fontWeight']>;
  fontFamily?: string;
  lineHeight?: number;
  letterSpacing?: number;
  defaultLabel: string;
  defaultSublabel?: string;
  defaultItems?: string[];
  defaultWidth: number;
  defaultHeight: number;
  codeConnect?: string;
}

export interface FramePrototypeVariable {
  id: string;
  name: string;
  type: 'boolean' | 'number' | 'string';
  initialValue: boolean | number | string;
}

export interface FrameArtboardBaseline {
  capturedAt: string;
  width: number;
  height: number;
  nodes: FrameNode[];
}

export interface DevicePresetSpec {
  id: DevicePresetId;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
}

export interface FrameTextStylePreset {
  id: FrameTextStyle;
  name: string;
  group: 'Headings' | 'Body' | 'UI';
  fontFamily: string;
  fontSize: number;
  fontWeight: NonNullable<FrameNode['fontWeight']>;
  lineHeight: number;
  letterSpacing: number;
}

export const FRAME_TEXT_STYLE_PRESETS: FrameTextStylePreset[] = [
  { id: 'display', name: 'Display — Editorial', group: 'Headings', fontFamily: 'Instrument Serif', fontSize: 64, fontWeight: 'normal', lineHeight: 0.96, letterSpacing: -1.5 },
  { id: 'h1', name: 'Heading 1 — Page Title', group: 'Headings', fontFamily: 'DM Sans', fontSize: 32, fontWeight: 'bold', lineHeight: 1.15, letterSpacing: -0.6 },
  { id: 'h2', name: 'Heading 2 — Section', group: 'Headings', fontFamily: 'DM Sans', fontSize: 22, fontWeight: 'semibold', lineHeight: 1.25, letterSpacing: -0.3 },
  { id: 'body', name: 'Body — Paragraph', group: 'Body', fontFamily: 'DM Sans', fontSize: 15, fontWeight: 'normal', lineHeight: 1.5, letterSpacing: 0 },
  { id: 'caption', name: 'Caption — Small UI', group: 'UI', fontFamily: 'DM Sans', fontSize: 12, fontWeight: 'medium', lineHeight: 1.35, letterSpacing: 0.1 },
  { id: 'mono', name: 'Mono — Metric / Code', group: 'UI', fontFamily: 'JetBrains Mono', fontSize: 13, fontWeight: 'medium', lineHeight: 1.4, letterSpacing: 0 },
];

export function createFloraExhibitionFrameState(): FrameState {
  const desktopAb: FrameArtboard = {
    id: 'ab_flora_desktop',
    name: 'Desktop',
    preset: 'desktop',
    x: 40,
    y: 44,
    width: 1440,
    height: 990,
    layoutMode: 'free',
    gap: 24,
    padding: 40,
    isStartScreen: true,
    devStatus: 'ready-for-dev',
    nodes: [
      { id: 'fl_bg', type: 'container', label: 'Canvas Base', x: 0, y: 0, width: 1440, height: 990, variant: 'pastel', fill: '#FAF6EE', strokeWidth: 0, radius: 0, locked: true },
      { id: 'fl_nav', type: 'navbar', label: 'Flora', sublabel: 'Exhibition    Journal    Visit    ≡', x: 48, y: 32, width: 1344, height: 64, variant: 'pastel', fill: '#FAF6EE', textColor: '#181A1F', strokeWidth: 0, radius: 0, fontFamily: 'DM Sans', fontSize: 17, fontWeight: 'semibold', fixedOnScroll: true },
      { id: 'fl_poppy', type: 'hero', label: 'Poppy', sublabel: 'Oriental poppy centerpiece', x: 650, y: 150, width: 720, height: 700, rotation: -6, variant: 'pastel', fill: '#FAF6EE', strokeWidth: 0, radius: 0, imageUrl: '/deck-media/poppy.webp', imageFit: 'contain' },
      { id: 'fl_butterfly', type: 'hero', label: 'Swallowtail', sublabel: 'Tiger swallowtail study', x: 560, y: 112, width: 190, height: 150, rotation: -4, variant: 'pastel', fill: '#FAF6EE', strokeWidth: 0, radius: 0, imageUrl: '/deck-media/swallowtail.webp', imageFit: 'contain' },
      { id: 'fl_title', type: 'metric', label: 'Flora', sublabel: 'Botanical exhibition', x: 96, y: 230, width: 540, height: 220, variant: 'pastel', fill: '#FAF6EE', textColor: '#181A1F', strokeWidth: 0, radius: 0, fontFamily: 'Instrument Serif', fontSize: 184, fontWeight: 'normal', lineHeight: 0.92, textStyle: 'display' },
      { id: 'fl_intro', type: 'hero', label: 'A living archive of botanical form, from pressed leaves to wild color.', x: 96, y: 500, width: 470, height: 110, variant: 'pastel', fill: '#FAF6EE', textColor: '#2B2A25', strokeWidth: 0, radius: 0, fontFamily: 'DM Sans', fontSize: 25, fontWeight: 'normal', lineHeight: 1.38, textStyle: 'body' },
      { id: 'fl_cta', type: 'button', label: 'Explore the collection  ↗', x: 96, y: 660, width: 320, height: 68, variant: 'primary', fill: '#181A1F', textColor: '#FFFFFF', strokeWidth: 0, radius: 999, fontFamily: 'DM Sans', fontSize: 20, fontWeight: 'medium' },
      { id: 'fl_pager', type: 'tabs', label: 'Carousel', items: ['01', '———', '03', '←  →'], x: 96, y: 840, width: 340, height: 40, variant: 'pastel', fill: '#FAF6EE', textColor: '#181A1F', strokeWidth: 0, radius: 0 },
    ],
  };

  const mobileAb: FrameArtboard = {
    id: 'ab_flora_mobile',
    name: 'Mobile',
    preset: 'mobile',
    x: 1560,
    y: 44,
    width: 393,
    height: 852,
    layoutMode: 'free',
    gap: 16,
    padding: 20,
    devStatus: 'in-review',
    nodes: [
      { id: 'flm_bg', type: 'container', label: 'Mobile Base', x: 0, y: 0, width: 393, height: 852, variant: 'pastel', fill: '#FAF6EE', strokeWidth: 0, radius: 0, locked: true },
      { id: 'flm_nav', type: 'navbar', label: 'Flora', sublabel: '≡', x: 16, y: 20, width: 361, height: 48, variant: 'pastel', fill: '#FAF6EE', textColor: '#181A1F', strokeWidth: 0, radius: 0 },
      { id: 'flm_title', type: 'metric', label: 'Flora', x: 24, y: 92, width: 345, height: 110, variant: 'pastel', fill: '#FAF6EE', textColor: '#181A1F', strokeWidth: 0, radius: 0, fontFamily: 'Instrument Serif', fontSize: 96, fontWeight: 'normal', lineHeight: 0.94 },
      { id: 'flm_img', type: 'hero', label: 'Poppy Mobile', x: 24, y: 220, width: 345, height: 340, rotation: -4, variant: 'pastel', fill: '#FAF6EE', strokeWidth: 0, radius: 0, imageUrl: '/deck-media/poppy.webp', imageFit: 'contain' },
      { id: 'flm_copy', type: 'hero', label: 'A living archive of botanical form, from pressed leaves to wild color.', x: 24, y: 580, width: 345, height: 90, variant: 'pastel', fill: '#FAF6EE', textColor: '#2B2A25', strokeWidth: 0, radius: 0, fontFamily: 'DM Sans', fontSize: 18, fontWeight: 'normal' },
      { id: 'flm_cta', type: 'button', label: 'Explore collection  ↗', x: 24, y: 710, width: 345, height: 56, variant: 'primary', fill: '#181A1F', textColor: '#FFFFFF', strokeWidth: 0, radius: 999, fontFamily: 'DM Sans', fontSize: 16, fontWeight: 'medium' },
    ],
  };

  return {
    version: 1,
    mode: 'design',
    gridSnap: true,
    gridSize: 8,
    showLayoutGrid: false,
    layoutGridStyle: 'columns-12',
    showRulers: true,
    zoom: 0.65,
    tokens: {
      previewMode: 'light',
      activeMode: 'warm-editorial',
      density: 'cozy',
      radiusScale: 10,
      spacingUnit: 8,
      accentSwatch: '#3B4BE0',
      modes: DEFAULT_TOKEN_MODES,
    },
    pages: [
      { id: 'pg_home', name: 'Home', artboardIds: ['ab_flora_desktop', 'ab_flora_mobile'] },
      { id: 'pg_guide', name: 'Field guide', artboardIds: [] },
      { id: 'pg_exhibition', name: 'Exhibition', artboardIds: [] },
      { id: 'pg_components', name: 'Components', artboardIds: [] },
    ],
    activePageId: 'pg_home',
    artboards: [desktopAb, mobileAb],
    edges: [
      { id: 'edge_flora_1', sourceArtboardId: 'ab_flora_desktop', sourceNodeId: 'fl_cta', targetArtboardId: 'ab_flora_mobile', trigger: 'click', transition: 'smart-morph', actionType: 'navigate' },
    ],
    comments: [],
    components: [],
    prototypeVariables: [],
  };
}

export const DEVICE_PRESETS: Record<DevicePresetId, DevicePresetSpec> = {
  mobile: {
    id: 'mobile',
    label: 'Mobile · 393 × 852',
    shortLabel: 'Mobile 393',
    width: 393,
    height: 852,
  },
  tablet: {
    id: 'tablet',
    label: 'Tablet · 820 × 1180',
    shortLabel: 'Tablet 820',
    width: 820,
    height: 1180,
  },
  desktop: {
    id: 'desktop',
    label: 'Desktop · 1440 × 900',
    shortLabel: 'Desktop 1440',
    width: 1440,
    height: 900,
  },
};

export const DEFAULT_TOKEN_MODES: Record<FrameTokenModeId, FrameTokenPalette> = {
  light: {
    surface: '#ffffff',
    surfaceAlt: '#f7f7f5',
    textPrimary: '#000000',
    textMuted: '#525252',
    border: '#e6e6e6',
    accent: '#000000',
    accentText: '#ffffff',
  },
  dark: {
    surface: '#141416',
    surfaceAlt: '#1b1b1f',
    textPrimary: '#ffffff',
    textMuted: '#a1a1aa',
    border: '#2a2a2e',
    accent: '#ffffff',
    accentText: '#000000',
  },
  'high-contrast': {
    surface: '#ffffff',
    surfaceAlt: '#f2f2f0',
    textPrimary: '#000000',
    textMuted: '#1f1f1f',
    border: '#000000',
    accent: '#000000',
    accentText: '#ffffff',
  },
  'warm-editorial': {
    surface: '#fbfaf7',
    surfaceAlt: '#f2efe9',
    textPrimary: '#141311',
    textMuted: '#57534e',
    border: '#dedad0',
    accent: '#1c1917',
    accentText: '#fafaf9',
  },
};

export interface FrameDesignTokens {
  previewMode: 'light' | 'dark';
  activeMode?: FrameTokenModeId;
  density?: 'compact' | 'cozy';
  radiusScale: 4 | 10 | 16;
  spacingUnit: 8 | 16;
  accentSwatch: string;
  modes?: Record<FrameTokenModeId, FrameTokenPalette>;
}

export interface FrameNode {
  id: string;
  type: FrameNodeType;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  variant?: 'primary' | 'secondary' | 'surface' | 'pastel';
  radius?: number;
  cornerRadii?: FrameCornerRadii;
  padding?: number;
  fontSize?: number;
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold';
  fontFamily?: string;
  lineHeight?: number;
  letterSpacing?: number;
  fill?: string;
  textColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  items?: string[];
  constraints?: FrameNodeConstraints;
  stateVariant?: FrameNodeStateVariant;
  sizeVariant?: FrameNodeSizeVariant;
  opacity?: number;
  shadow?: FrameNodeShadow;
  customShadow?: FrameCustomShadow;
  textStyle?: FrameTextStyle;
  sticky?: 'none' | 'top' | 'bottom';
  groupId?: string;
  hidden?: boolean;
  locked?: boolean;
  rotation?: number;
  blendMode?: 'normal' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten';
  imageUrl?: string;
  imageFit?: 'contain' | 'cover';
  fixedOnScroll?: boolean;
  masterId?: string;
  isMaster?: boolean;
  instanceOverrides?: string[];
  codeConnect?: string;
  devAnnotation?: FrameNodeDevAnnotation;
  exportSlices?: ('1x-svg' | '2x-png' | '3x-webp')[];
  customHtml?: string;
  aiPrompt?: string;
  // Nested Auto Layout container & child sizing (optional — safe migration from flat artboards)
  isContainer?: boolean;
  parentId?: string | null;
  childIds?: string[];
  layoutMode?: FrameLayoutMode;
  layoutWrap?: boolean;
  gridColumns?: 1 | 2 | 3 | 4;
  alignItems?: 'start' | 'center' | 'end' | 'stretch';
  justifyContent?: 'start' | 'center' | 'end' | 'between';
  gap?: number;
  paddingSides?: { t: number; r: number; b: number; l: number };
  sizingH?: 'fixed' | 'hug' | 'fill';
  sizingV?: 'fixed' | 'hug' | 'fill';
  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;
  absoluteInAutoLayout?: boolean;
  // Inline semantic token variable bindings (key -> token name like "accent", "surfaceAlt", "radius")
  tokenBindings?: Partial<Record<'fill' | 'strokeColor' | 'textColor' | 'radius' | 'gap' | 'padding', string>>;
  // Figma-style component properties
  componentProps?: Array<{
    id: string;
    name: string;
    kind: 'text' | 'boolean' | 'instance-swap';
    value: string | boolean;
  }>;
  // Effects, masking, scrolling & vector boolean depth
  scrollOverflow?: 'hidden' | 'vertical' | 'horizontal';
  maskClip?: 'none' | 'rounded' | 'pill' | 'circle';
  layerBlur?: number;
  backdropBlur?: number;
  vectorPreset?: 'none' | 'badge' | 'starburst' | 'bubble' | 'crescent' | 'ring';
  vectorPath?: string;
  booleanOp?: 'none' | 'union' | 'subtract' | 'intersect';
}

export interface FrameArtboard {
  id: string;
  name: string;
  preset: DevicePresetId;
  x: number;
  y: number;
  width: number;
  height: number;
  minHeight?: number;
  layoutMode: FrameLayoutMode;
  gridColumns?: 1 | 2 | 3 | 4;
  alignItems?: 'start' | 'center' | 'stretch';
  gap: number;
  padding: number;
  scrollable?: boolean;
  isStartScreen?: boolean;
  devStatus?: FrameArtboardDevStatus;
  baselineSnapshot?: FrameArtboardBaseline;
  nodes: FrameNode[];
}

export interface PrototypeEdge {
  id: string;
  sourceArtboardId: string;
  sourceNodeId: string;
  targetArtboardId: string;
  trigger: PrototypeTrigger;
  transition: PrototypeTransition;
  actionType?: PrototypeActionType;
  delayMs?: number;
  setVariable?: {
    name: string;
    op: 'set' | 'toggle' | 'increment';
    value?: string | number | boolean;
  };
  condition?: {
    variableName: string;
    operator: '==' | '!=' | '>' | '<';
    value: string | number | boolean;
  };
  fallbackTargetArtboardId?: string;
}

export interface PrototypeComment {
  id: string;
  artboardId: string;
  xPct: number;
  yPct: number;
  author: string;
  text: string;
  resolved: boolean;
  createdAt: string;
}

export interface FrameGuideLine {
  id: string;
  axis: 'x' | 'y';
  pos: number;
}

export interface FramePage {
  id: string;
  name: string;
  artboardIds: string[];
}

export interface FrameReferenceCard {
  id: string;
  pageId?: string;
  label: string;
  imageDataUrl: string;
  notes?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  extractedSummary?: string;
  extractedPalette?: Partial<FrameTokenPalette>;
  createdAt: string;
}

export interface FrameDesignMdSpec {
  markdown: string;
  lastSyncedAt?: string;
  autoSync?: boolean;
  principles?: string[];
  antiPatterns?: string[];
  fontDisplay?: string;
  fontBody?: string;
  fontMono?: string;
}

export interface FrameState {
  version: 1;
  mode: FrameStudioMode;
  gridSnap: boolean;
  gridSize: 8 | 16;
  showLayoutGrid: boolean;
  layoutGridStyle?: 'baseline' | 'columns-12' | 'columns-4';
  showRulers?: boolean;
  guides?: FrameGuideLine[];
  showTabOrder?: boolean;
  visionSimulation?: VisionSimulationMode;
  zoom: number;
  tokens: FrameDesignTokens;
  components?: FrameComponentMaster[];
  prototypeVariables?: FramePrototypeVariable[];
  artboards: FrameArtboard[];
  edges: PrototypeEdge[];
  comments: PrototypeComment[];
  pages?: FramePage[];
  activePageId?: string;
  references?: FrameReferenceCard[];
  designMd?: FrameDesignMdSpec;
}

export interface FrameKitDefinition {
  type: FrameNodeType;
  name: string;
  category: 'Layout' | 'Controls' | 'Data';
  defaultWidth: number;
  defaultHeight: number;
  defaultLabel: string;
  defaultSublabel?: string;
  defaultVariant: FrameNode['variant'];
  defaultItems?: string[];
}

export const UI_COMPONENT_KIT: FrameKitDefinition[] = [
  {
    type: 'navbar',
    name: 'Navigation Bar',
    category: 'Layout',
    defaultWidth: 342,
    defaultHeight: 52,
    defaultLabel: 'Calque App',
    defaultSublabel: 'Overview · Settings',
    defaultVariant: 'surface',
  },
  {
    type: 'hero',
    name: 'Hero Section',
    category: 'Layout',
    defaultWidth: 342,
    defaultHeight: 132,
    defaultLabel: 'Ship faster with clear prototypes',
    defaultSublabel: 'Align design, engineering, and product before sprint kickoff.',
    defaultVariant: 'pastel',
  },
  {
    type: 'button',
    name: 'Primary Button',
    category: 'Controls',
    defaultWidth: 200,
    defaultHeight: 44,
    defaultLabel: 'Continue →',
    defaultVariant: 'primary',
  },
  {
    type: 'input',
    name: 'Input Field',
    category: 'Controls',
    defaultWidth: 342,
    defaultHeight: 60,
    defaultLabel: 'Work email',
    defaultSublabel: 'alex@company.com',
    defaultVariant: 'surface',
  },
  {
    type: 'tabs',
    name: 'Segmented Tabs',
    category: 'Controls',
    defaultWidth: 342,
    defaultHeight: 44,
    defaultLabel: 'View Switcher',
    defaultVariant: 'surface',
    defaultItems: ['Overview', 'Activity', 'Billing'],
  },
  {
    type: 'card',
    name: 'Content Card',
    category: 'Data',
    defaultWidth: 342,
    defaultHeight: 112,
    defaultLabel: 'Pro Workspace Plan',
    defaultSublabel: 'Unlimited studios, cloud sync, and multiplayer rooms.',
    defaultVariant: 'surface',
  },
  {
    type: 'metric',
    name: 'KPI Stat Tile',
    category: 'Data',
    defaultWidth: 164,
    defaultHeight: 88,
    defaultLabel: '99.98%',
    defaultSublabel: 'API Uptime · 30d',
    defaultVariant: 'pastel',
  },
  {
    type: 'list',
    name: 'Checklist Rows',
    category: 'Data',
    defaultWidth: 342,
    defaultHeight: 132,
    defaultLabel: 'Launch Readiness',
    defaultVariant: 'surface',
    defaultItems: ['SSO SAML configured', 'Audit log export enabled', 'Seat billing verified'],
  },
  {
    type: 'avatar',
    name: 'Profile Header',
    category: 'Data',
    defaultWidth: 342,
    defaultHeight: 64,
    defaultLabel: 'Maya Rodriguez',
    defaultSublabel: 'Principal Product Designer',
    defaultVariant: 'surface',
  },
  {
    type: 'modal',
    name: 'Modal Dialog',
    category: 'Layout',
    defaultWidth: 342,
    defaultHeight: 168,
    defaultLabel: 'Confirm Workspace Upgrade',
    defaultSublabel: 'Upgrade 12 active editors to Calque Team with instant seat metering.',
    defaultVariant: 'surface',
  },
  {
    type: 'sidebar',
    name: 'Sidebar Nav',
    category: 'Layout',
    defaultWidth: 220,
    defaultHeight: 280,
    defaultLabel: 'Workspace Menu',
    defaultVariant: 'surface',
    defaultItems: ['Overview', 'Projects', 'Design Tokens', 'Members', 'Billing'],
  },
  {
    type: 'table',
    name: 'Data Table',
    category: 'Data',
    defaultWidth: 342,
    defaultHeight: 168,
    defaultLabel: 'Active Deployments',
    defaultSublabel: 'Region · Latency · Status',
    defaultVariant: 'surface',
    defaultItems: [
      'us-east-1 · 18ms · Healthy',
      'eu-west-1 · 24ms · Healthy',
      'ap-south-1 · 41ms · Scaling',
    ],
  },
  {
    type: 'toast',
    name: 'Status Toast',
    category: 'Controls',
    defaultWidth: 342,
    defaultHeight: 52,
    defaultLabel: 'Design tokens synced to repository',
    defaultSublabel: 'Just now · 24 variables',
    defaultVariant: 'primary',
  },
  {
    type: 'tabbar',
    name: 'Mobile Tab Bar',
    category: 'Layout',
    defaultWidth: 342,
    defaultHeight: 56,
    defaultLabel: 'Bottom Nav',
    defaultVariant: 'surface',
    defaultItems: ['Home', 'Explore', 'Activity', 'Profile'],
  },
  {
    type: 'icon',
    name: 'Vector Icon',
    category: 'Controls',
    defaultWidth: 48,
    defaultHeight: 48,
    defaultLabel: 'Spark',
    defaultSublabel: 'star',
    defaultVariant: 'surface',
  },
  {
    type: 'custom_html',
    name: 'AI Custom Widget',
    category: 'Data',
    defaultWidth: 342,
    defaultHeight: 168,
    defaultLabel: 'Custom AI Component',
    defaultSublabel: 'Token-bound interactive HTML/Tailwind widget',
    defaultVariant: 'surface',
  },
  {
    type: 'container',
    name: 'Auto-Layout Frame',
    category: 'Layout',
    defaultWidth: 342,
    defaultHeight: 164,
    defaultLabel: 'Auto-Layout Frame',
    defaultSublabel: 'Nested flex/grid container',
    defaultVariant: 'surface',
  },
];

export const DEFAULT_FRAME_TOKENS: FrameDesignTokens = {
  previewMode: 'light',
  activeMode: 'light',
  density: 'cozy',
  radiusScale: 10,
  spacingUnit: 8,
  accentSwatch: '#d8e6f8',
  modes: {
    light: { ...DEFAULT_TOKEN_MODES.light },
    dark: { ...DEFAULT_TOKEN_MODES.dark },
    'high-contrast': { ...DEFAULT_TOKEN_MODES['high-contrast'] },
    'warm-editorial': { ...DEFAULT_TOKEN_MODES['warm-editorial'] },
  },
};

export function snapToGrid(value: number, gridSize: number, enabled: boolean): number {
  if (!enabled || gridSize <= 1) return Math.round(value);
  return Math.round(value / gridSize) * gridSize;
}

export function applyLayoutToArtboard(artboard: FrameArtboard): FrameArtboard {
  if (artboard.layoutMode === 'free') return artboard;
  const pad = artboard.padding;
  const gap = artboard.gap;
  const innerWidth = Math.max(120, artboard.width - pad * 2);
  const spec = DEVICE_PRESETS[artboard.preset];
  const isLandscape = artboard.width > artboard.height;
  const baseMinHeight =
    artboard.minHeight ?? (isLandscape ? Math.min(spec.width, spec.height) : spec.height);

  if (artboard.layoutMode === 'auto-vertical') {
    let cursorY = pad;
    const nextNodes = artboard.nodes.map((node) => {
      const targetW =
        node.type === 'metric' || node.type === 'icon'
          ? Math.min(node.width, innerWidth)
          : innerWidth;
      const alignedX =
        artboard.alignItems === 'center'
          ? Math.round(pad + (innerWidth - targetW) / 2)
          : pad;
      const nextNode: FrameNode = {
        ...node,
        x: alignedX,
        y: cursorY,
        width: targetW,
      };
      cursorY += node.height + gap;
      return nextNode;
    });
    const contentBottom =
      artboard.nodes.length > 0 ? cursorY - gap + pad : pad * 2;
    return {
      ...artboard,
      height: Math.max(baseMinHeight, contentBottom),
      nodes: nextNodes,
    };
  }

  if (artboard.layoutMode === 'auto-horizontal') {
    let cursorX = pad;
    let cursorY = pad;
    let rowMaxH = 0;
    const nextNodes = artboard.nodes.map((node) => {
      const clampedW = Math.min(node.width, innerWidth);
      if (cursorX > pad && cursorX + clampedW > artboard.width - pad) {
        cursorX = pad;
        cursorY += rowMaxH + gap;
        rowMaxH = 0;
      }
      const nextNode: FrameNode = {
        ...node,
        x: cursorX,
        y: cursorY,
        width: clampedW,
      };
      cursorX += clampedW + gap;
      rowMaxH = Math.max(rowMaxH, node.height);
      return nextNode;
    });
    const contentBottom =
      artboard.nodes.length > 0 ? cursorY + rowMaxH + pad : pad * 2;
    return {
      ...artboard,
      height: Math.max(baseMinHeight, contentBottom),
      nodes: nextNodes,
    };
  }

  // css-grid (adaptive 1/2/3/4 columns)
  const rawCols = artboard.gridColumns ?? 2;
  const cols =
    artboard.width < 520
      ? 1
      : rawCols === 1 || rawCols === 2 || rawCols === 3 || rawCols === 4
      ? rawCols
      : 2;
  const cellW = Math.max(80, Math.floor((innerWidth - gap * (cols - 1)) / cols));
  let cursorY = pad;
  let colIdx = 0;
  let rowMaxH = 0;

  const nextNodes = artboard.nodes.map((node) => {
    const spanFull = node.type === 'navbar' || node.type === 'tabbar' || node.type === 'hero';
    if (spanFull || cols === 1) {
      if (colIdx > 0) {
        cursorY += rowMaxH + gap;
        colIdx = 0;
        rowMaxH = 0;
      }
      const targetW =
        node.type === 'icon' ? Math.min(node.width, innerWidth) : innerWidth;
      const nextNode: FrameNode = {
        ...node,
        x: pad,
        y: cursorY,
        width: targetW,
      };
      cursorY += node.height + gap;
      return nextNode;
    }

    const x = pad + colIdx * (cellW + gap);
    const y = cursorY;
    rowMaxH = Math.max(rowMaxH, node.height);
    colIdx += 1;
    if (colIdx >= cols) {
      colIdx = 0;
      cursorY += rowMaxH + gap;
      rowMaxH = 0;
    }
    return {
      ...node,
      x,
      y,
      width: cellW,
    };
  });

  const finalHeight =
    artboard.nodes.length === 0
      ? pad * 2
      : colIdx > 0
      ? cursorY + rowMaxH + pad
      : cursorY - gap + pad;
  return {
    ...artboard,
    gridColumns: cols,
    height: Math.max(baseMinHeight, finalHeight),
    nodes: nextNodes,
  };
}

export function applyAutoLayoutToArtboard(artboard: FrameArtboard): FrameArtboard {
  return applyLayoutToArtboard(artboard);
}

export function reorderNodeByDropPosition(
  artboard: FrameArtboard,
  nodeId: string,
  centerX: number,
  centerY: number
): FrameArtboard {
  const idx = artboard.nodes.findIndex((n) => n.id === nodeId);
  if (idx < 0 || artboard.nodes.length <= 1) return artboard;
  const moving = artboard.nodes[idx];
  const others = artboard.nodes.filter((n) => n.id !== nodeId);

  let insertIdx = others.length;
  if (artboard.layoutMode === 'auto-vertical') {
    const found = others.findIndex((other) => centerY < other.y + other.height / 2);
    insertIdx = found >= 0 ? found : others.length;
  } else {
    const found = others.findIndex((other) => {
      const midY = other.y + other.height / 2;
      const midX = other.x + other.width / 2;
      if (centerY < other.y - 8) return true;
      if (Math.abs(centerY - midY) <= Math.max(24, other.height / 2) && centerX < midX) {
        return true;
      }
      return false;
    });
    insertIdx = found >= 0 ? found : others.length;
  }

  const nextNodes = [...others];
  nextNodes.splice(insertIdx, 0, moving);
  const updated: FrameArtboard = { ...artboard, nodes: nextNodes };
  return updated.layoutMode !== 'free' ? applyLayoutToArtboard(updated) : updated;
}

export function moveNodeBetweenArtboards(
  state: FrameState,
  sourceArtboardId: string,
  targetArtboardId: string,
  nodeId: string,
  dropX: number,
  dropY: number
): FrameState {
  if (sourceArtboardId === targetArtboardId) return state;
  const srcAb = state.artboards.find((a) => a.id === sourceArtboardId);
  const dstAb = state.artboards.find((a) => a.id === targetArtboardId);
  const moving = srcAb?.nodes.find((n) => n.id === nodeId);
  if (!srcAb || !dstAb || !moving) return state;

  const clampedW = Math.min(moving.width, Math.max(48, dstAb.width - dstAb.padding * 2));
  const clampedNode: FrameNode = {
    ...moving,
    x: snapToGrid(
      Math.max(0, Math.min(dstAb.width - clampedW, dropX)),
      state.gridSize,
      state.gridSnap
    ),
    y: snapToGrid(
      Math.max(0, Math.min(dstAb.height - moving.height, dropY)),
      state.gridSize,
      state.gridSnap
    ),
    width: clampedW,
  };

  const nextArtboards = state.artboards.map((ab) => {
    if (ab.id === sourceArtboardId) {
      const trimmed = { ...ab, nodes: ab.nodes.filter((n) => n.id !== nodeId) };
      return trimmed.layoutMode !== 'free' ? applyLayoutToArtboard(trimmed) : trimmed;
    }
    if (ab.id === targetArtboardId) {
      const appended = { ...ab, nodes: [...ab.nodes, clampedNode] };
      if (appended.layoutMode !== 'free') {
        return reorderNodeByDropPosition(
          appended,
          clampedNode.id,
          clampedNode.x + clampedNode.width / 2,
          clampedNode.y + clampedNode.height / 2
        );
      }
      return appended;
    }
    return ab;
  });

  const nextEdges = state.edges.map((e) =>
    e.sourceArtboardId === sourceArtboardId && e.sourceNodeId === nodeId
      ? { ...e, sourceArtboardId: targetArtboardId }
      : e
  );

  return {
    ...state,
    artboards: nextArtboards,
    edges: nextEdges,
  };
}

export function rotateArtboardOrientation(artboard: FrameArtboard): FrameArtboard {
  const nextWidth = artboard.height;
  const nextHeight = artboard.width;
  const innerWidth = Math.max(120, nextWidth - artboard.padding * 2);
  const adjustedNodes = artboard.nodes.map((node) => {
    const targetW =
      node.type === 'icon'
        ? Math.min(node.width, innerWidth)
        : node.constraints?.horizontal === 'scale' || node.width >= artboard.width - artboard.padding * 2 - 4
        ? innerWidth
        : Math.min(node.width, innerWidth);
    const targetX = Math.max(
      artboard.padding,
      Math.min(nextWidth - artboard.padding - targetW, node.x)
    );
    return {
      ...node,
      x: targetX,
      width: targetW,
    };
  });
  const rotated: FrameArtboard = {
    ...artboard,
    width: nextWidth,
    height: nextHeight,
    minHeight: nextHeight,
    nodes: adjustedNodes,
  };
  return rotated.layoutMode !== 'free' ? applyLayoutToArtboard(rotated) : rotated;
}

export function resizeArtboardWidthWithReflow(
  artboard: FrameArtboard,
  rawWidth: number
): FrameArtboard {
  const nextWidth = Math.max(260, Math.min(1920, Math.round(rawWidth)));
  const innerWidth = Math.max(120, nextWidth - artboard.padding * 2);
  const prevInner = Math.max(120, artboard.width - artboard.padding * 2);

  if (artboard.layoutMode !== 'free') {
    const adaptiveCols: 1 | 2 | 3 | 4 =
      nextWidth < 520
        ? 1
        : nextWidth < 820
        ? (Math.min(2, artboard.gridColumns && artboard.gridColumns > 1 ? artboard.gridColumns : 2) as 1 | 2)
        : artboard.gridColumns === 1
        ? 2
        : artboard.gridColumns || 2;
    return applyLayoutToArtboard({
      ...artboard,
      width: nextWidth,
      gridColumns: artboard.layoutMode === 'css-grid' ? adaptiveCols : artboard.gridColumns,
    });
  }

  // Freeform constraint-aware responsive width reflow + multi-column stacking below 520px
  const stackToSingleCol = nextWidth < 520 && artboard.width >= 600;
  let cursorY = artboard.padding;
  const sorted = [...artboard.nodes].sort((a, b) => a.y - b.y || a.x - b.x);
  const nextNodes = sorted.map((node) => {
    const hPin = node.constraints?.horizontal || 'scale';
    let nextW =
      node.type === 'icon'
        ? Math.min(node.width, innerWidth)
        : hPin === 'scale' || node.width >= prevInner - 8
        ? innerWidth
        : Math.min(node.width, innerWidth);
    nextW = Math.max(40, Math.min(innerWidth, nextW));

    let nextX = node.x;
    if (stackToSingleCol) {
      nextX = artboard.padding;
      if (node.type !== 'icon') nextW = innerWidth;
      const stacked: FrameNode = {
        ...node,
        x: nextX,
        y: cursorY,
        width: nextW,
      };
      cursorY += node.height + artboard.gap;
      return stacked;
    }

    if (hPin === 'right') {
      const rightOffset = Math.max(artboard.padding, artboard.width - (node.x + node.width));
      nextX = Math.max(artboard.padding, nextWidth - rightOffset - nextW);
    } else if (hPin === 'center') {
      nextX = Math.max(artboard.padding, Math.round((nextWidth - nextW) / 2));
    } else if (hPin === 'scale') {
      nextX = artboard.padding;
    } else {
      nextX = Math.max(0, Math.min(nextWidth - nextW, node.x));
    }

    return {
      ...node,
      x: nextX,
      width: nextW,
    };
  });

  return {
    ...artboard,
    width: nextWidth,
    height: stackToSingleCol ? Math.max(artboard.height, cursorY + artboard.padding) : artboard.height,
    nodes: nextNodes,
  };
}

export function createNodeFromKit(
  kitType: FrameNodeType,
  artboard: FrameArtboard,
  gridSize: 8 | 16 = 8
): FrameNode {
  const def = UI_COMPONENT_KIT.find((k) => k.type === kitType) || UI_COMPONENT_KIT[0];
  const innerWidth = Math.max(160, artboard.width - artboard.padding * 2);
  const width =
    def.type === 'icon'
      ? Math.min(def.defaultWidth, innerWidth)
      : def.type === 'metric'
      ? Math.min(def.defaultWidth, Math.floor((innerWidth - 12) / 2))
      : def.type === 'button'
      ? Math.min(def.defaultWidth, innerWidth)
      : innerWidth;
  const maxBottom = artboard.nodes.reduce(
    (max, n) => Math.max(max, n.y + n.height),
    artboard.padding - artboard.gap
  );
  const nextY = snapToGrid(
    Math.min(
      Math.max(artboard.padding, maxBottom + artboard.gap),
      Math.max(artboard.padding, artboard.height - def.defaultHeight - artboard.padding)
    ),
    gridSize,
    true
  );

  return {
    id: `fn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    type: def.type,
    label: def.defaultLabel,
    sublabel: def.defaultSublabel,
    x: artboard.padding,
    y: nextY,
    width,
    height: def.defaultHeight,
    variant: def.defaultVariant,
    radius: def.type === 'icon' ? 12 : 10,
    padding: def.type === 'icon' ? 8 : 14,
    fontSize: def.type === 'hero' ? 20 : def.type === 'metric' ? 24 : 13,
    fontWeight: def.type === 'hero' || def.type === 'button' || def.type === 'metric' ? 'semibold' : 'medium',
    fill: def.defaultVariant === 'pastel' ? '#d8e6f8' : undefined,
    items: def.defaultItems ? [...def.defaultItems] : undefined,
  };
}

export function createDefaultFrameState(templateId?: string): FrameState {
  const isDesktopTemplate = templateId === 'frame-saas-dashboard' || templateId === 'saas-dashboard';

  if (isDesktopTemplate) {
    const ab1: FrameArtboard = {
      id: 'ab_dash_main',
      name: '01 · Analytics Overview',
      preset: 'desktop',
      x: 40,
      y: 40,
      width: DEVICE_PRESETS.desktop.width,
      height: DEVICE_PRESETS.desktop.height,
      layoutMode: 'free',
      gap: 16,
      padding: 24,
      isStartScreen: true,
      nodes: [
        {
          id: 'fn_d_nav',
          type: 'navbar',
          label: 'Calque Analytics',
          sublabel: 'Overview · Revenue · Customers · Billing',
          x: 24,
          y: 24,
          width: 1392,
          height: 56,
          variant: 'surface',
          radius: 10,
          padding: 16,
          fontSize: 14,
          fontWeight: 'semibold',
        },
        {
          id: 'fn_d_m1',
          type: 'metric',
          label: '$148,200',
          sublabel: 'Monthly Recurring Revenue · +18%',
          x: 24,
          y: 104,
          width: 448,
          height: 104,
          variant: 'pastel',
          fill: '#c8e6cd',
          radius: 12,
          padding: 16,
          fontSize: 24,
          fontWeight: 'bold',
        },
        {
          id: 'fn_d_m2',
          type: 'metric',
          label: '1,420',
          sublabel: 'Active Team Workspaces',
          x: 496,
          y: 104,
          width: 448,
          height: 104,
          variant: 'pastel',
          fill: '#d8e6f8',
          radius: 12,
          padding: 16,
          fontSize: 24,
          fontWeight: 'bold',
        },
        {
          id: 'fn_d_m3',
          type: 'metric',
          label: '99.97%',
          sublabel: 'Sync Engine SLA · 30d',
          x: 968,
          y: 104,
          width: 448,
          height: 104,
          variant: 'pastel',
          fill: '#f4ecd6',
          radius: 12,
          padding: 16,
          fontSize: 24,
          fontWeight: 'bold',
        },
        {
          id: 'fn_d_list',
          type: 'list',
          label: 'Active Enterprise Deployments',
          x: 24,
          y: 232,
          width: 920,
          height: 224,
          variant: 'surface',
          radius: 12,
          padding: 18,
          fontSize: 13,
          fontWeight: 'medium',
          items: [
            'Northstar FinTech · 120 seats · SSO Active',
            'Vanguard Cloud Ops · 84 seats · Audit Vault',
            'Helios BioLabs · 62 seats · Custom MCP',
          ],
        },
        {
          id: 'fn_d_cta',
          type: 'button',
          label: 'Open Seat Upgrade Modal →',
          x: 968,
          y: 232,
          width: 448,
          height: 52,
          variant: 'primary',
          radius: 10,
          padding: 14,
          fontSize: 14,
          fontWeight: 'semibold',
        },
      ],
    };

    const ab2: FrameArtboard = {
      id: 'ab_dash_modal',
      name: '02 · Seat Upgrade Sheet',
      preset: 'mobile',
      x: 1544,
      y: 40,
      width: DEVICE_PRESETS.mobile.width,
      height: DEVICE_PRESETS.mobile.height,
      layoutMode: 'free',
      gap: 16,
      padding: 24,
      nodes: [
        {
          id: 'fn_dm_modal',
          type: 'modal',
          label: 'Add 25 Enterprise Seats',
          sublabel: 'Prorated automatically on your next monthly Stripe invoice with instant SSO sync.',
          x: 24,
          y: 48,
          width: 342,
          height: 184,
          variant: 'surface',
          radius: 14,
          padding: 18,
          fontSize: 15,
          fontWeight: 'semibold',
        },
        {
          id: 'fn_dm_back',
          type: 'button',
          label: 'Confirm & Return to Overview',
          x: 24,
          y: 256,
          width: 342,
          height: 48,
          variant: 'primary',
          radius: 10,
          padding: 14,
          fontSize: 14,
          fontWeight: 'semibold',
        },
      ],
    };

    return {
      version: 1,
      mode: 'design',
      gridSnap: true,
      gridSize: 8,
      showLayoutGrid: false,
      zoom: 0.72,
      tokens: { ...DEFAULT_FRAME_TOKENS },
      artboards: [ab1, ab2],
      edges: [
        {
          id: 'pe_dash_1',
          sourceArtboardId: ab1.id,
          sourceNodeId: 'fn_d_cta',
          targetArtboardId: ab2.id,
          trigger: 'click',
          transition: 'modal-sheet',
        },
        {
          id: 'pe_dash_2',
          sourceArtboardId: ab2.id,
          sourceNodeId: 'fn_dm_back',
          targetArtboardId: ab1.id,
          trigger: 'click',
          transition: 'fade',
        },
      ],
      comments: [],
    };
  }

  // Default 3-screen clickable mobile onboarding & upgrade product flow
  const screen1: FrameArtboard = {
    id: 'ab_welcome',
    name: '01 · Workspace Sign In',
    preset: 'mobile',
    x: 40,
    y: 40,
    width: DEVICE_PRESETS.mobile.width,
    height: DEVICE_PRESETS.mobile.height,
    layoutMode: 'free',
    gap: 16,
    padding: 24,
    isStartScreen: true,
    nodes: [
      {
        id: 'fn_1_nav',
        type: 'navbar',
        label: 'Calque Mobile',
        sublabel: 'Help',
        x: 24,
        y: 24,
        width: 342,
        height: 48,
        variant: 'surface',
        radius: 10,
        padding: 12,
        fontSize: 13,
        fontWeight: 'semibold',
      },
      {
        id: 'fn_1_hero',
        type: 'hero',
        label: 'Welcome back to your visual studio',
        sublabel: 'Sign in with SSO or work email to open synced boards offline and online.',
        x: 24,
        y: 96,
        width: 342,
        height: 136,
        variant: 'pastel',
        fill: '#d8e6f8',
        radius: 12,
        padding: 16,
        fontSize: 18,
        fontWeight: 'bold',
      },
      {
        id: 'fn_1_email',
        type: 'input',
        label: 'Work Email',
        sublabel: 'maya@acme-design.io',
        x: 24,
        y: 256,
        width: 342,
        height: 64,
        variant: 'surface',
        radius: 10,
        padding: 12,
        fontSize: 13,
        fontWeight: 'medium',
      },
      {
        id: 'fn_1_cta',
        type: 'button',
        label: 'Continue to Workspace →',
        x: 24,
        y: 344,
        width: 342,
        height: 48,
        variant: 'primary',
        radius: 10,
        padding: 14,
        fontSize: 14,
        fontWeight: 'semibold',
      },
      {
        id: 'fn_1_secondary',
        type: 'button',
        label: 'Compare Team Plans',
        x: 24,
        y: 408,
        width: 342,
        height: 44,
        variant: 'secondary',
        radius: 10,
        padding: 12,
        fontSize: 13,
        fontWeight: 'medium',
      },
    ],
  };

  const screen2: FrameArtboard = {
    id: 'ab_home',
    name: '02 · Studio Home',
    preset: 'mobile',
    x: 496,
    y: 40,
    width: DEVICE_PRESETS.mobile.width,
    height: DEVICE_PRESETS.mobile.height,
    layoutMode: 'free',
    gap: 16,
    padding: 24,
    nodes: [
      {
        id: 'fn_2_avatar',
        type: 'avatar',
        label: 'Maya Rodriguez',
        sublabel: 'Design Systems · 14 Active Boards',
        x: 24,
        y: 24,
        width: 342,
        height: 64,
        variant: 'surface',
        radius: 10,
        padding: 12,
        fontSize: 13,
        fontWeight: 'semibold',
      },
      {
        id: 'fn_2_tabs',
        type: 'tabs',
        label: 'Board Filter',
        x: 24,
        y: 104,
        width: 342,
        height: 44,
        variant: 'surface',
        radius: 10,
        padding: 8,
        fontSize: 12,
        fontWeight: 'medium',
        items: ['Recent', 'Prototypes', 'Shared'],
      },
      {
        id: 'fn_2_m1',
        type: 'metric',
        label: '12',
        sublabel: 'Live Prototypes',
        x: 24,
        y: 168,
        width: 164,
        height: 92,
        variant: 'pastel',
        fill: '#c8e6cd',
        radius: 12,
        padding: 14,
        fontSize: 22,
        fontWeight: 'bold',
      },
      {
        id: 'fn_2_m2',
        type: 'metric',
        label: '4',
        sublabel: 'Pending Reviews',
        x: 202,
        y: 168,
        width: 164,
        height: 92,
        variant: 'pastel',
        fill: '#f4ecd6',
        radius: 12,
        padding: 14,
        fontSize: 22,
        fontWeight: 'bold',
      },
      {
        id: 'fn_2_list',
        type: 'list',
        label: 'Sprint 14 Deliverables',
        x: 24,
        y: 280,
        width: 342,
        height: 152,
        variant: 'surface',
        radius: 12,
        padding: 14,
        fontSize: 13,
        fontWeight: 'medium',
        items: [
          'Checkout Mobile Redesign',
          'Token Contrast Audit · WCAG AA',
          'Dev Handoff · React Tailwind',
        ],
      },
      {
        id: 'fn_2_upgrade',
        type: 'button',
        label: 'Upgrade to Pro Team →',
        x: 24,
        y: 456,
        width: 342,
        height: 48,
        variant: 'primary',
        radius: 10,
        padding: 14,
        fontSize: 14,
        fontWeight: 'semibold',
      },
      {
        id: 'fn_2_signout',
        type: 'button',
        label: '← Back to Sign In',
        x: 24,
        y: 520,
        width: 342,
        height: 44,
        variant: 'secondary',
        radius: 10,
        padding: 12,
        fontSize: 13,
        fontWeight: 'medium',
      },
    ],
  };

  const screen3: FrameArtboard = {
    id: 'ab_upgrade',
    name: '03 · Plan Upgrade Modal',
    preset: 'mobile',
    x: 952,
    y: 40,
    width: DEVICE_PRESETS.mobile.width,
    height: DEVICE_PRESETS.mobile.height,
    layoutMode: 'free',
    gap: 16,
    padding: 24,
    nodes: [
      {
        id: 'fn_3_nav',
        type: 'navbar',
        label: 'Upgrade Workspace',
        sublabel: 'Step 2 of 2',
        x: 24,
        y: 24,
        width: 342,
        height: 48,
        variant: 'surface',
        radius: 10,
        padding: 12,
        fontSize: 13,
        fontWeight: 'semibold',
      },
      {
        id: 'fn_3_card',
        type: 'card',
        label: 'Calque Suite Pro · $18 / seat',
        sublabel: 'All 8 visual studios, live clickable prototypes, Dev Inspect code export, and SSO.',
        x: 24,
        y: 96,
        width: 342,
        height: 128,
        variant: 'pastel',
        fill: '#e4dcf7',
        radius: 12,
        padding: 16,
        fontSize: 14,
        fontWeight: 'semibold',
      },
      {
        id: 'fn_3_modal',
        type: 'modal',
        label: 'Confirm Annual Billing',
        sublabel: 'Includes 14-day risk-free team trial and instant seat scaling.',
        x: 24,
        y: 248,
        width: 342,
        height: 148,
        variant: 'surface',
        radius: 12,
        padding: 16,
        fontSize: 14,
        fontWeight: 'semibold',
      },
      {
        id: 'fn_3_confirm',
        type: 'button',
        label: 'Activate Pro & Return Home',
        x: 24,
        y: 420,
        width: 342,
        height: 48,
        variant: 'primary',
        radius: 10,
        padding: 14,
        fontSize: 14,
        fontWeight: 'semibold',
      },
    ],
  };

  const seededMasterBtn: FrameComponentMaster = {
    id: 'cmp_primary_cta',
    name: 'Primary CTA Button',
    type: 'button',
    sourceArtboardId: screen1.id,
    sourceNodeId: 'fn_1_cta',
    variant: 'primary',
    stateVariant: 'default',
    sizeVariant: 'md',
    radius: 10,
    shadow: 'none',
    fontSize: 14,
    fontWeight: 'semibold',
    defaultLabel: 'Continue →',
    defaultWidth: 342,
    defaultHeight: 48,
    codeConnect: '<Button variant="primary" size="md">Continue to Workspace</Button>',
  };

  screen1.devStatus = 'ready-for-dev';
  screen1.baselineSnapshot = {
    capturedAt: 'Baseline v1.0',
    width: screen1.width,
    height: screen1.height,
    nodes: screen1.nodes.map((n) => ({ ...n })),
  };
  screen1.nodes = screen1.nodes.map((n) =>
    n.id === 'fn_1_cta'
      ? {
          ...n,
          isMaster: true,
          masterId: seededMasterBtn.id,
          codeConnect: seededMasterBtn.codeConnect,
          devAnnotation: {
            endpoint: 'POST /api/auth/sso-session',
            rule: 'Validate work email format before triggering slide-left transition',
            owner: 'Frontend Core',
          },
        }
      : n
  );

  screen2.devStatus = 'in-review';
  screen2.nodes = screen2.nodes.map((n) =>
    n.id === 'fn_2_upgrade'
      ? { ...n, masterId: seededMasterBtn.id, codeConnect: seededMasterBtn.codeConnect }
      : n
  );

  screen3.devStatus = 'draft';
  screen3.nodes = screen3.nodes.map((n) =>
    n.id === 'fn_3_confirm'
      ? { ...n, masterId: seededMasterBtn.id, codeConnect: seededMasterBtn.codeConnect }
      : n
  );

  return {
    version: 1,
    mode: 'design',
    gridSnap: true,
    gridSize: 8,
    showLayoutGrid: false,
    layoutGridStyle: 'baseline',
    showTabOrder: false,
    visionSimulation: 'none',
    zoom: 0.85,
    tokens: {
      ...DEFAULT_FRAME_TOKENS,
      modes: {
        light: { ...DEFAULT_TOKEN_MODES.light },
        dark: { ...DEFAULT_TOKEN_MODES.dark },
        'high-contrast': { ...DEFAULT_TOKEN_MODES['high-contrast'] },
        'warm-editorial': { ...DEFAULT_TOKEN_MODES['warm-editorial'] },
      },
    },
    components: [seededMasterBtn],
    prototypeVariables: [
      { id: 'pv_auth', name: 'isSignedIn', type: 'boolean', initialValue: false },
      { id: 'pv_plan', name: 'isProTeam', type: 'boolean', initialValue: false },
      { id: 'pv_seats', name: 'teamSeats', type: 'number', initialValue: 12 },
    ],
    artboards: [screen1, screen2, screen3],
    edges: [
      {
        id: 'pe_1',
        sourceArtboardId: screen1.id,
        sourceNodeId: 'fn_1_cta',
        targetArtboardId: screen2.id,
        trigger: 'click',
        transition: 'slide-left',
        actionType: 'navigate',
        setVariable: { name: 'isSignedIn', op: 'set', value: true },
      },
      {
        id: 'pe_2',
        sourceArtboardId: screen1.id,
        sourceNodeId: 'fn_1_secondary',
        targetArtboardId: screen3.id,
        trigger: 'click',
        transition: 'modal-sheet',
        actionType: 'open-overlay',
      },
      {
        id: 'pe_3',
        sourceArtboardId: screen2.id,
        sourceNodeId: 'fn_2_upgrade',
        targetArtboardId: screen3.id,
        trigger: 'click',
        transition: 'modal-sheet',
        actionType: 'navigate',
      },
      {
        id: 'pe_4',
        sourceArtboardId: screen2.id,
        sourceNodeId: 'fn_2_signout',
        targetArtboardId: screen1.id,
        trigger: 'click',
        transition: 'fade',
        actionType: 'navigate',
        setVariable: { name: 'isSignedIn', op: 'set', value: false },
      },
      {
        id: 'pe_5',
        sourceArtboardId: screen3.id,
        sourceNodeId: 'fn_3_confirm',
        targetArtboardId: screen2.id,
        trigger: 'click',
        transition: 'smart-morph',
        actionType: 'navigate',
        setVariable: { name: 'isProTeam', op: 'set', value: true },
      },
    ],
    comments: [
      {
        id: 'fc_1',
        artboardId: screen1.id,
        xPct: 90,
        yPct: 31,
        author: 'Alex T.',
        text: 'Check contrast on primary CTA in dark token preview.',
        resolved: false,
        createdAt: '2h ago',
      },
    ],
  };
}

export function getNextArtboardPrefixNumber(artboards: FrameArtboard[]): string {
  let maxNum = 0;
  for (const ab of artboards) {
    const m = /^(\d{1,2})\s*·/.exec(ab.name.trim());
    if (m) {
      const parsed = parseInt(m[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  const next = Math.max(artboards.length + 1, maxNum + 1);
  return String(next).padStart(2, '0');
}

export function normalizeSeededArtboards(artboards: FrameArtboard[]): FrameArtboard[] {
  const seenPrefixes = new Set<number>();
  let nextFallbackNum = 1;

  return artboards.map((ab) => {
    const spec = DEVICE_PRESETS[ab.preset] || DEVICE_PRESETS.mobile;
    let width = ab.width;
    let height = ab.height;

    if (ab.preset === 'mobile') {
      if (width === 390 || width === 375 || width === 360) width = spec.width;
      if (height === 844 || height === 812 || height === 667) height = spec.height;
    } else if (ab.preset === 'tablet') {
      if (width === 834 || width === 768) width = spec.width;
      if (height === 1194 || height === 1024) height = spec.height;
    } else if (ab.preset === 'desktop') {
      if (width === 1280) width = spec.width;
      if (height === 720 || height === 800) height = spec.height;
    }

    let name = ab.name;
    const prefixMatch = /^(\d{1,2})\s*·\s*(.+)$/.exec(ab.name.trim());
    if (prefixMatch) {
      const rawNum = parseInt(prefixMatch[1], 10);
      const rest = prefixMatch[2].trim();
      if (seenPrefixes.has(rawNum)) {
        while (seenPrefixes.has(nextFallbackNum)) nextFallbackNum += 1;
        seenPrefixes.add(nextFallbackNum);
        name = `${String(nextFallbackNum).padStart(2, '0')} · ${rest}`;
      } else {
        seenPrefixes.add(rawNum);
        nextFallbackNum = Math.max(nextFallbackNum, rawNum + 1);
        name = `${String(rawNum).padStart(2, '0')} · ${rest}`;
      }
    }

    return width !== ab.width || height !== ab.height || name !== ab.name
      ? { ...ab, width, height, name }
      : ab;
  });
}

export function hydrateFrameState(scene: Pick<SceneDocument, 'studioData'>): FrameState {
  const raw = scene.studioData?.frame as Partial<FrameState> | undefined;
  if (!raw || !Array.isArray(raw.artboards) || raw.artboards.length === 0) {
    return createDefaultFrameState();
  }
  const previewMode: 'light' | 'dark' = raw.tokens?.previewMode === 'dark' ? 'dark' : 'light';
  const activeMode: FrameTokenModeId =
    raw.tokens?.activeMode === 'light' ||
    raw.tokens?.activeMode === 'dark' ||
    raw.tokens?.activeMode === 'high-contrast' ||
    raw.tokens?.activeMode === 'warm-editorial'
      ? raw.tokens.activeMode
      : previewMode;

  return {
    version: 1,
    mode:
      raw.mode === 'design' || raw.mode === 'prototype' || raw.mode === 'inspect'
        ? raw.mode
        : 'design',
    gridSnap: typeof raw.gridSnap === 'boolean' ? raw.gridSnap : true,
    gridSize: raw.gridSize === 16 ? 16 : 8,
    showLayoutGrid: Boolean(raw.showLayoutGrid),
    layoutGridStyle:
      raw.layoutGridStyle === 'columns-12' || raw.layoutGridStyle === 'columns-4'
        ? raw.layoutGridStyle
        : 'baseline',
    showRulers: Boolean(raw.showRulers),
    guides: Array.isArray(raw.guides) ? raw.guides : [],
    showTabOrder: Boolean(raw.showTabOrder),
    visionSimulation:
      raw.visionSimulation === 'protanopia' ||
      raw.visionSimulation === 'deuteranopia' ||
      raw.visionSimulation === 'tritanopia' ||
      raw.visionSimulation === 'achromatopsia'
        ? raw.visionSimulation
        : 'none',
    zoom: typeof raw.zoom === 'number' && raw.zoom >= 0.4 && raw.zoom <= 1.5 ? raw.zoom : 0.85,
    tokens: {
      previewMode,
      activeMode,
      density: raw.tokens?.density === 'compact' ? 'compact' : 'cozy',
      radiusScale:
        raw.tokens?.radiusScale === 4 || raw.tokens?.radiusScale === 16
          ? raw.tokens.radiusScale
          : 10,
      spacingUnit: raw.tokens?.spacingUnit === 16 ? 16 : 8,
      accentSwatch: raw.tokens?.accentSwatch || '#d8e6f8',
      modes: {
        light: { ...DEFAULT_TOKEN_MODES.light, ...(raw.tokens?.modes?.light || {}) },
        dark: { ...DEFAULT_TOKEN_MODES.dark, ...(raw.tokens?.modes?.dark || {}) },
        'high-contrast': {
          ...DEFAULT_TOKEN_MODES['high-contrast'],
          ...(raw.tokens?.modes?.['high-contrast'] || {}),
        },
        'warm-editorial': {
          ...DEFAULT_TOKEN_MODES['warm-editorial'],
          ...(raw.tokens?.modes?.['warm-editorial'] || {}),
        },
      },
    },
    components: Array.isArray(raw.components) ? raw.components : [],
    prototypeVariables: Array.isArray(raw.prototypeVariables)
      ? raw.prototypeVariables
      : [
          { id: 'pv_auth', name: 'isSignedIn', type: 'boolean', initialValue: false },
          { id: 'pv_plan', name: 'isProTeam', type: 'boolean', initialValue: false },
          { id: 'pv_seats', name: 'teamSeats', type: 'number', initialValue: 12 },
        ],
    artboards: normalizeSeededArtboards(raw.artboards),
    edges: Array.isArray(raw.edges) ? raw.edges : [],
    comments: Array.isArray(raw.comments) ? raw.comments : [],
    ...(Array.isArray(raw.pages) && raw.pages.length > 0 ? { pages: raw.pages } : {}),
    ...(typeof raw.activePageId === 'string' && raw.activePageId ? { activePageId: raw.activePageId } : {}),
    ...(Array.isArray(raw.references) ? { references: raw.references } : {}),
    ...(raw.designMd && typeof raw.designMd.markdown === 'string' ? { designMd: raw.designMd } : {}),
  };
}

export function reflowArtboardToPreset(
  source: FrameArtboard,
  targetPreset: DevicePresetId,
  existingArtboards: FrameArtboard[]
): FrameArtboard {
  const spec = DEVICE_PRESETS[targetPreset];
  const padding = targetPreset === 'mobile' ? 20 : 24;
  const gap = targetPreset === 'mobile' ? 12 : 16;
  const innerWidth = spec.width - padding * 2;
  const maxRight = existingArtboards.reduce((m, ab) => Math.max(m, ab.x + ab.width), 0);

  let cursorY = padding;
  const sortedNodes = [...source.nodes].sort((a, b) => a.y - b.y || a.x - b.x);
  const reflowedNodes: FrameNode[] = sortedNodes.map((node, idx) => {
    const hPin = node.constraints?.horizontal || 'scale';
    let clampedWidth =
      node.type === 'metric' && targetPreset !== 'mobile'
        ? Math.min(Math.floor((innerWidth - gap) / 2), Math.max(180, node.width))
        : hPin === 'scale'
        ? innerWidth
        : Math.min(node.width, innerWidth);

    clampedWidth = Math.max(64, Math.min(innerWidth, clampedWidth));

    let nextX = padding;
    if (hPin === 'right') {
      nextX = Math.max(padding, spec.width - padding - clampedWidth);
    } else if (hPin === 'center') {
      nextX = Math.max(padding, Math.round((spec.width - clampedWidth) / 2));
    }

    const nextNode: FrameNode = {
      ...node,
      id: `fn_reflow_${Date.now().toString(36)}_${idx}`,
      x: nextX,
      y: cursorY,
      width: clampedWidth,
    };
    cursorY += node.height + gap;
    return nextNode;
  });

  return {
    id: `ab_reflow_${Date.now().toString(36)}`,
    name: `${source.name.replace(/\s*\((Mobile|Tablet|Desktop)\)$/i, '')} (${
      targetPreset === 'mobile' ? 'Mobile' : targetPreset === 'tablet' ? 'Tablet' : 'Desktop'
    })`,
    preset: targetPreset,
    x: maxRight + 64,
    y: source.y,
    width: spec.width,
    height: Math.max(spec.height, cursorY + padding),
    layoutMode: 'auto-vertical',
    gap,
    padding,
    isStartScreen: false,
    devStatus: 'draft',
    nodes: reflowedNodes,
  };
}

export function resolvePrototypeNavigation(
  state: FrameState,
  sourceArtboardId: string,
  sourceNodeId: string,
  trigger: PrototypeTrigger = 'click'
): { edge: PrototypeEdge; targetArtboard: FrameArtboard } | null {
  const edge = state.edges.find(
    (e) =>
      e.sourceArtboardId === sourceArtboardId &&
      e.sourceNodeId === sourceNodeId &&
      (e.trigger === trigger || trigger === 'click')
  );
  if (!edge) return null;
  const targetArtboard = state.artboards.find((ab) => ab.id === edge.targetArtboardId);
  if (!targetArtboard) return null;
  return { edge, targetArtboard };
}

export interface ElementSpacingGuides {
  top: number;
  right: number;
  bottom: number;
  left: number;
  nearestAboveGap: number | null;
  nearestBelowGap: number | null;
  nearestLeftGap: number | null;
  nearestRightGap: number | null;
}

export function computeElementSpacingGuides(
  artboard: FrameArtboard,
  node: FrameNode
): ElementSpacingGuides {
  const top = Math.max(0, Math.round(node.y));
  const left = Math.max(0, Math.round(node.x));
  const right = Math.max(0, Math.round(artboard.width - (node.x + node.width)));
  const bottom = Math.max(0, Math.round(artboard.height - (node.y + node.height)));

  let nearestAboveGap: number | null = null;
  let nearestBelowGap: number | null = null;
  let nearestLeftGap: number | null = null;
  let nearestRightGap: number | null = null;

  for (const other of artboard.nodes) {
    if (other.id === node.id || other.hidden) continue;
    const horizOverlap = other.x < node.x + node.width && other.x + other.width > node.x;
    if (horizOverlap) {
      const otherBottom = other.y + other.height;
      if (otherBottom <= node.y) {
        const gap = Math.round(node.y - otherBottom);
        if (nearestAboveGap === null || gap < nearestAboveGap) nearestAboveGap = gap;
      }
      if (other.y >= node.y + node.height) {
        const gap = Math.round(other.y - (node.y + node.height));
        if (nearestBelowGap === null || gap < nearestBelowGap) nearestBelowGap = gap;
      }
    }
    const vertOverlap = other.y < node.y + node.height && other.y + other.height > node.y;
    if (vertOverlap) {
      const otherRight = other.x + other.width;
      if (otherRight <= node.x) {
        const gap = Math.round(node.x - otherRight);
        if (nearestLeftGap === null || gap < nearestLeftGap) nearestLeftGap = gap;
      }
      if (other.x >= node.x + node.width) {
        const gap = Math.round(other.x - (node.x + node.width));
        if (nearestRightGap === null || gap < nearestRightGap) nearestRightGap = gap;
      }
    }
  }

  return {
    top,
    right,
    bottom,
    left,
    nearestAboveGap,
    nearestBelowGap,
    nearestLeftGap,
    nearestRightGap,
  };
}

export interface SiblingDistanceSegment {
  axis: 'horizontal' | 'vertical';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  distancePx: number;
}

export function computeSiblingDistanceGuides(
  source: FrameNode,
  target: FrameNode
): SiblingDistanceSegment[] {
  if (source.id === target.id) return [];
  const segments: SiblingDistanceSegment[] = [];
  const sRight = source.x + source.width;
  const sBottom = source.y + source.height;
  const tRight = target.x + target.width;
  const tBottom = target.y + target.height;

  // Vertical separation
  if (sBottom <= target.y) {
    const midX = Math.round(
      Math.max(source.x, target.x) +
        Math.min(sRight, tRight)
    ) / 2;
    const x =
      Math.max(source.x, target.x) < Math.min(sRight, tRight)
        ? Math.round(midX)
        : Math.round(source.x + source.width / 2);
    segments.push({
      axis: 'vertical',
      x1: x,
      y1: sBottom,
      x2: x,
      y2: target.y,
      distancePx: Math.round(target.y - sBottom),
    });
  } else if (tBottom <= source.y) {
    const x =
      Math.max(source.x, target.x) < Math.min(sRight, tRight)
        ? Math.round((Math.max(source.x, target.x) + Math.min(sRight, tRight)) / 2)
        : Math.round(source.x + source.width / 2);
    segments.push({
      axis: 'vertical',
      x1: x,
      y1: tBottom,
      x2: x,
      y2: source.y,
      distancePx: Math.round(source.y - tBottom),
    });
  }

  // Horizontal separation
  if (sRight <= target.x) {
    const y =
      Math.max(source.y, target.y) < Math.min(sBottom, tBottom)
        ? Math.round((Math.max(source.y, target.y) + Math.min(sBottom, tBottom)) / 2)
        : Math.round(source.y + source.height / 2);
    segments.push({
      axis: 'horizontal',
      x1: sRight,
      y1: y,
      x2: target.x,
      y2: y,
      distancePx: Math.round(target.x - sRight),
    });
  } else if (tRight <= source.x) {
    const y =
      Math.max(source.y, target.y) < Math.min(sBottom, tBottom)
        ? Math.round((Math.max(source.y, target.y) + Math.min(sBottom, tBottom)) / 2)
        : Math.round(source.y + source.height / 2);
    segments.push({
      axis: 'horizontal',
      x1: tRight,
      y1: y,
      x2: source.x,
      y2: y,
      distancePx: Math.round(source.x - tRight),
    });
  }

  return segments;
}

const TAILWIND_SPACING_MAP: Record<number, string> = {
  0: '0',
  2: '0.5',
  4: '1',
  6: '1.5',
  8: '2',
  10: '2.5',
  12: '3',
  14: '3.5',
  16: '4',
  20: '5',
  24: '6',
  28: '7',
  32: '8',
  40: '10',
  48: '12',
};

function twSpacing(prefix: string, px: number): string {
  const rounded = Math.max(0, Math.round(px));
  const step = TAILWIND_SPACING_MAP[rounded];
  return step ? `${prefix}-${step}` : `${prefix}-[${rounded}px]`;
}

function twRadius(r: number, corners?: FrameCornerRadii): string {
  if (corners) {
    const { tl, tr, br, bl } = corners;
    if (tl === tr && tr === br && br === bl) {
      return twRadius(tl);
    }
    const fmt = (side: string, val: number) =>
      val <= 0 ? `rounded-${side}-none` : `rounded-${side}-[${Math.round(val)}px]`;
    return [fmt('tl', tl), fmt('tr', tr), fmt('br', br), fmt('bl', bl)].join(' ');
  }
  if (r <= 0) return 'rounded-none';
  if (r === 4) return 'rounded';
  if (r >= 9999) return 'rounded-full';
  return `rounded-[${Math.round(r)}px]`;
}

function twShadow(shadow?: FrameNodeShadow, customShadow?: FrameCustomShadow): string {
  if (customShadow) {
    const { x, y, blur, spread } = customShadow;
    if (x === 0 && y === 0 && blur === 0 && spread === 0) return '';
    return `shadow-[${Math.round(x)}px_${Math.round(y)}px_${Math.round(blur)}px_${Math.round(spread)}px_rgba(0,0,0,0.14)]`;
  }
  if (!shadow || shadow === 'none') return '';
  if (shadow === 'sm') return 'shadow-sm';
  if (shadow === 'md') return 'shadow-md';
  return 'shadow-lg';
}

function cssShadow(shadow?: FrameNodeShadow, customShadow?: FrameCustomShadow): string {
  if (customShadow) {
    return `${Math.round(customShadow.x)}px ${Math.round(customShadow.y)}px ${Math.round(customShadow.blur)}px ${Math.round(customShadow.spread)}px rgba(0, 0, 0, 0.14)`;
  }
  if (!shadow || shadow === 'none') return 'none';
  if (shadow === 'sm') return '0 1px 3px rgba(0, 0, 0, 0.08)';
  if (shadow === 'md') return '0 6px 18px rgba(0, 0, 0, 0.12)';
  return '0 14px 32px rgba(0, 0, 0, 0.18)';
}

export function getNodeTailwindClasses(node: FrameNode, tokens: FrameDesignTokens): string {
  const r = node.radius ?? tokens.radiusScale;
  const compactPad = tokens.density === 'compact' ? 10 : 16;
  const pad = node.padding ?? (node.type === 'hero' ? 20 : compactPad);
  const radiusClass = twRadius(r, node.cornerRadii);
  const padClass = twSpacing('p', pad);
  const shadowClass = twShadow(node.shadow, node.customShadow);
  const dark = tokens.previewMode === 'dark';
  const disabledClass = node.stateVariant === 'disabled' ? 'opacity-45 cursor-not-allowed' : '';
  const opacityClass =
    node.stateVariant !== 'disabled' && node.opacity !== undefined && node.opacity < 1
      ? `opacity-[${Math.max(0, Math.min(1, Number(node.opacity.toFixed(2))))}]`
      : '';
  const strokeClass =
    node.strokeColor && (node.strokeWidth ?? 1) > 0
      ? `border-[${Math.round(node.strokeWidth ?? 1)}px] border-[${node.strokeColor}]`
      : '';
  const fontClass =
    node.fontFamily && node.fontFamily !== 'Inter'
      ? `font-['${node.fontFamily.replace(/\s+/g, '_')}']`
      : '';
  const lhClass = node.lineHeight ? `leading-[${node.lineHeight}]` : '';
  const lsClass =
    node.letterSpacing !== undefined && node.letterSpacing !== 0
      ? `tracking-[${node.letterSpacing}px]`
      : '';
  const stickyClass = node.sticky && node.sticky !== 'none' ? `sticky ${node.sticky === 'bottom' ? 'bottom-0' : 'top-0'} z-20` : '';

  const base = (() => {
    switch (node.type) {
      case 'button':
        return node.variant === 'primary'
          ? `w-full h-[${node.height}px] ${radiusClass} ${padClass} ${
              dark ? 'bg-white text-black' : 'bg-black text-white'
            } text-[${node.fontSize || 14}px] font-semibold flex items-center justify-center hover:opacity-90 transition`
          : `w-full h-[${node.height}px] ${radiusClass} ${padClass} border ${
              dark ? 'border-[#2a2a2e] text-white' : 'border-[#e6e6e6] text-black'
            } text-[${node.fontSize || 13}px] font-medium flex items-center justify-center`;
      case 'input':
        return `w-full h-[${node.height}px] ${radiusClass} ${padClass} border ${
          dark ? 'border-[#2a2a2e] bg-[#1b1b1f] text-white' : 'border-[#e6e6e6] bg-[#f7f7f5] text-black'
        } text-sm`;
      case 'metric':
        return `${radiusClass} ${padClass} border ${
          dark ? 'border-[#2a2a2e] bg-[#1b1b1f]' : 'border-[#e6e6e6] bg-[#f7f7f5]'
        }`;
      case 'hero':
        return `${radiusClass} ${padClass} border ${
          dark ? 'border-[#2a2a2e] bg-[#1b1b1f]' : 'border-[#e6e6e6] bg-[#d8e6f8]'
        }`;
      case 'icon':
        return `w-[${node.width}px] h-[${node.height}px] ${radiusClass} ${padClass} border ${
          dark ? 'border-[#2a2a2e] bg-[#141416] text-white' : 'border-[#e6e6e6] bg-white text-black'
        } inline-flex items-center justify-center`;
      case 'list':
        return `${radiusClass} ${padClass} border ${
          dark ? 'border-[#2a2a2e] bg-[#141416]' : 'border-[#e6e6e6] bg-white'
        } space-y-2`;
      default:
        return `${radiusClass} ${padClass} border ${
          dark ? 'border-[#2a2a2e] bg-[#141416] text-white' : 'border-[#e6e6e6] bg-white text-black'
        }`;
    }
  })();

  return [base, strokeClass, fontClass, lhClass, lsClass, shadowClass, opacityClass, stickyClass, disabledClass]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function emitNodeReactTailwind(node: FrameNode, tokens: FrameDesignTokens): string {
  const r = node.radius ?? tokens.radiusScale;
  const pad = node.padding ?? (node.type === 'hero' ? 20 : 16);
  const radiusClass = twRadius(r, node.cornerRadii);
  const padClass = twSpacing('p', pad);
  const shadowClass = twShadow(node.shadow, node.customShadow);
  const classes = getNodeTailwindClasses(node, tokens);
  const dark = tokens.previewMode === 'dark';

  switch (node.type) {
    case 'button':
      return `<button type="button"${node.stateVariant === 'disabled' ? ' disabled' : ''} className="${classes}">\n  ${node.label}\n</button>`;
    case 'input':
      return `<label className="block space-y-1.5">\n  <span className="text-xs font-medium opacity-70">${node.label}</span>\n  <input type="text" placeholder="${node.sublabel || ''}" className="w-full h-[${node.height}px] ${radiusClass} ${padClass} border ${
        dark ? 'border-[#2a2a2e] bg-[#1b1b1f] text-white' : 'border-[#e6e6e6] bg-[#f7f7f5] text-black'
      }${shadowClass ? ` ${shadowClass}` : ''} text-sm" />\n</label>`;
    case 'metric':
      return `<div className="${classes}">\n  <div className="text-2xl font-bold tabular-nums">${node.label}</div>\n  <div className="text-xs opacity-65 mt-1">${node.sublabel || ''}</div>\n</div>`;
    case 'hero':
      return `<section className="${classes}">\n  <h2 className="text-lg font-bold tracking-tight">${node.label}</h2>\n  <p className="text-xs opacity-75 mt-1.5">${node.sublabel || ''}</p>\n</section>`;
    case 'icon':
      return `<span className="${classes}" aria-label="${node.label}">\n  {/* Vector Icon: ${node.sublabel || 'star'} */}\n  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>\n</span>`;
    case 'list':
      return `<div className="${classes}">\n  <div className="text-xs font-mono uppercase opacity-60">${node.label}</div>\n  <ul className="space-y-1.5 text-sm">\n${(
        node.items || []
      )
        .map((it) => `    <li>• ${it}</li>`)
        .join('\n')}\n  </ul>\n</div>`;
    default:
      return `<div className="${classes}">\n  <div className="font-semibold text-sm">${node.label}</div>\n  ${
        node.sublabel ? `<p className="text-xs opacity-70 mt-1">${node.sublabel}</p>` : ''
      }\n</div>`;
  }
}

export function emitNodeHtmlCss(node: FrameNode, tokens: FrameDesignTokens): string {
  const r = node.radius ?? tokens.radiusScale;
  const dark = tokens.previewMode === 'dark';
  const bg =
    node.variant === 'primary'
      ? dark
        ? '#ffffff'
        : '#000000'
      : node.fill || (dark ? '#1b1b1f' : '#ffffff');
  const fg =
    node.variant === 'primary'
      ? dark
        ? '#000000'
        : '#ffffff'
      : dark && !node.fill
      ? '#ffffff'
      : '#000000';
  const radiusCss = node.cornerRadii
    ? `${node.cornerRadii.tl}px ${node.cornerRadii.tr}px ${node.cornerRadii.br}px ${node.cornerRadii.bl}px`
    : `${r}px`;
  const boxShadowLine =
    node.customShadow || (node.shadow && node.shadow !== 'none')
      ? `\n  box-shadow: ${cssShadow(node.shadow, node.customShadow)};`
      : '';
  const opacityLine =
    node.stateVariant === 'disabled'
      ? `\n  opacity: ${Math.min(0.45, node.opacity ?? 1)};`
      : node.opacity !== undefined && node.opacity !== 1
      ? `\n  opacity: ${node.opacity};`
      : '';
  const strokeLine = `${node.strokeWidth ?? 1}px solid ${node.strokeColor || (dark ? '#2a2a2e' : '#e6e6e6')}`;
  const fontLine = node.fontFamily ? `\n  font-family: '${node.fontFamily}', system-ui, sans-serif;` : '';
  const lhLine = node.lineHeight ? `\n  line-height: ${node.lineHeight};` : '';
  const lsLine = node.letterSpacing ? `\n  letter-spacing: ${node.letterSpacing}px;` : '';
  const stickyLine =
    node.sticky && node.sticky !== 'none'
      ? `\n  position: sticky;\n  ${node.sticky === 'bottom' ? 'bottom' : 'top'}: 0;`
      : '';

  return `/* ${node.label} (${node.type}) */
.frame-node-${node.id.replace(/[^a-z0-9_-]/gi, '')} {
  width: ${node.width}px;
  height: ${node.height}px;
  border-radius: ${radiusCss};
  padding: ${node.padding ?? 14}px;
  background: ${bg};
  color: ${fg};
  font-size: ${node.fontSize ?? 13}px;
  font-weight: ${node.fontWeight === 'bold' ? 700 : node.fontWeight === 'semibold' ? 600 : 500};${fontLine}${lhLine}${lsLine}
  border: ${strokeLine};${boxShadowLine}${opacityLine}${stickyLine}
}`;
}

export function emitArtboardReactTailwind(
  artboard: FrameArtboard,
  tokens: FrameDesignTokens
): string {
  const componentName =
    artboard.name
      .replace(/[^a-zA-Z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join('')
      .replace(/^[0-9]+/, '') || 'FrameScreen';

  const body = [...artboard.nodes]
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((n) =>
      emitNodeReactTailwind(n, tokens)
        .split('\n')
        .map((line) => `      ${line}`)
        .join('\n')
    )
    .join('\n\n');

  const dark = tokens.previewMode === 'dark';
  const padClass = twSpacing('p', artboard.padding);
  const gapClass = twSpacing('gap', artboard.gap);
  const layoutClass =
    artboard.layoutMode === 'auto-horizontal'
      ? `flex flex-wrap ${gapClass}`
      : artboard.layoutMode === 'css-grid'
      ? `grid grid-cols-${artboard.gridColumns || 2} ${gapClass}`
      : `flex flex-col ${gapClass}`;

  return `import React from 'react';

export function ${componentName}() {
  return (
    <div className="mx-auto w-full max-w-[${artboard.width}px] min-h-[${artboard.height}px] ${padClass} ${layoutClass} ${
      dark ? 'bg-[#0a0a0b] text-white' : 'bg-white text-black'
    }">
${body}
    </div>
  );
}
`;
}

export function emitArtboardHtmlCss(
  artboard: FrameArtboard,
  tokens: FrameDesignTokens
): string {
  const palette = resolveActiveTokenPalette(tokens);
  const layoutRules =
    artboard.layoutMode === 'auto-horizontal'
      ? `display: flex;\n  flex-wrap: wrap;\n  gap: ${artboard.gap}px;`
      : artboard.layoutMode === 'css-grid'
      ? `display: grid;\n  grid-template-columns: repeat(${artboard.gridColumns || 2}, minmax(0, 1fr));\n  gap: ${artboard.gap}px;`
      : `display: flex;\n  flex-direction: column;\n  gap: ${artboard.gap}px;`;

  const containerCss = `/* Screen: ${artboard.name} (${artboard.width}×${artboard.height}px) */
.screen-${artboard.id.replace(/[^a-z0-9_-]/gi, '')} {
  max-width: ${artboard.width}px;
  min-height: ${artboard.height}px;
  padding: ${artboard.padding}px;
  ${layoutRules}
  background: ${palette.surface};
  color: ${palette.textPrimary};
}`;

  const childRules = artboard.nodes
    .filter((n) => !n.hidden)
    .map((n) => emitNodeHtmlCss(n, tokens))
    .join('\n\n');

  return `${containerCss}\n\n${childRules}`;
}

export function emitArtboardCssTokens(
  artboard: FrameArtboard,
  tokens: FrameDesignTokens
): string {
  const header = `${exportTokensToCssVariables(tokens)}\n\n/* Artboard Layout Tokens · ${artboard.name} */\n.screen-${artboard.id.replace(/[^a-z0-9_-]/gi, '')} {\n  padding: ${artboard.padding}px;\n  gap: ${artboard.gap}px;\n  background: var(--calque-color-surface);\n  color: var(--calque-color-text-primary);\n}`;
  const nodes = artboard.nodes
    .filter((n) => !n.hidden)
    .map((n) => emitNodeCssTokens(n, tokens))
    .join('\n\n');
  return `${header}\n\n${nodes}`;
}

export function generateAiUiFlow(
  prompt: string,
  existingArtboards: FrameArtboard[],
  preset: DevicePresetId = 'mobile'
): { artboards: FrameArtboard[]; edges: PrototypeEdge[] } {
  const topic = prompt.trim() || 'Team Onboarding Flow';
  const spec = DEVICE_PRESETS[preset];
  const padding = preset === 'mobile' ? 24 : 32;
  const innerW = spec.width - padding * 2;
  const startX = existingArtboards.reduce((m, ab) => Math.max(m, ab.x + ab.width), 0) + 64;
  const ts = Date.now().toString(36);

  const ab1Id = `ab_ai_${ts}_1`;
  const ab2Id = `ab_ai_${ts}_2`;
  const ctaId = `fn_ai_${ts}_cta`;
  const backId = `fn_ai_${ts}_back`;

  const ab1: FrameArtboard = {
    id: ab1Id,
    name: `${topic.slice(0, 26)} · Step 1`,
    preset,
    x: startX,
    y: 40,
    width: spec.width,
    height: spec.height,
    layoutMode: 'free',
    gap: 16,
    padding,
    nodes: [
      {
        id: `fn_ai_${ts}_nav`,
        type: 'navbar',
        label: topic.slice(0, 28),
        sublabel: 'Step 1 of 2',
        x: padding,
        y: padding,
        width: innerW,
        height: 48,
        variant: 'surface',
        radius: 10,
        padding: 12,
        fontSize: 13,
        fontWeight: 'semibold',
      },
      {
        id: `fn_ai_${ts}_hero`,
        type: 'hero',
        label: topic,
        sublabel: 'Auto-generated responsive screen with interactive handoff flow.',
        x: padding,
        y: padding + 64,
        width: innerW,
        height: 128,
        variant: 'pastel',
        fill: '#c8e6cd',
        radius: 12,
        padding: 16,
        fontSize: 18,
        fontWeight: 'bold',
      },
      {
        id: `fn_ai_${ts}_in`,
        type: 'input',
        label: 'Primary Configuration',
        sublabel: 'Enter workspace name or URL…',
        x: padding,
        y: padding + 212,
        width: innerW,
        height: 64,
        variant: 'surface',
        radius: 10,
        padding: 12,
        fontSize: 13,
        fontWeight: 'medium',
      },
      {
        id: ctaId,
        type: 'button',
        label: 'Review & Confirm →',
        x: padding,
        y: padding + 296,
        width: innerW,
        height: 48,
        variant: 'primary',
        radius: 10,
        padding: 14,
        fontSize: 14,
        fontWeight: 'semibold',
      },
    ],
  };

  const ab2: FrameArtboard = {
    id: ab2Id,
    name: `${topic.slice(0, 26)} · Confirm`,
    preset,
    x: startX + spec.width + 64,
    y: 40,
    width: spec.width,
    height: spec.height,
    layoutMode: 'free',
    gap: 16,
    padding,
    nodes: [
      {
        id: `fn_ai_${ts}_m2`,
        type: 'modal',
        label: `${topic.slice(0, 24)} Ready`,
        sublabel: 'All checks passed. Click below to finish or return to the previous screen.',
        x: padding,
        y: padding + 24,
        width: innerW,
        height: 168,
        variant: 'surface',
        radius: 12,
        padding: 16,
        fontSize: 15,
        fontWeight: 'semibold',
      },
      {
        id: `fn_ai_${ts}_list`,
        type: 'list',
        label: 'Included Safeguards',
        x: padding,
        y: padding + 212,
        width: innerW,
        height: 140,
        variant: 'surface',
        radius: 12,
        padding: 14,
        fontSize: 13,
        fontWeight: 'medium',
        items: ['Responsive breakpoints verified', 'Design tokens bound', 'React + Tailwind ready'],
      },
      {
        id: backId,
        type: 'button',
        label: '← Back to Step 1',
        x: padding,
        y: padding + 372,
        width: innerW,
        height: 44,
        variant: 'secondary',
        radius: 10,
        padding: 12,
        fontSize: 13,
        fontWeight: 'medium',
      },
    ],
  };

  return {
    artboards: [ab1, ab2],
    edges: [
      {
        id: `pe_ai_${ts}_1`,
        sourceArtboardId: ab1Id,
        sourceNodeId: ctaId,
        targetArtboardId: ab2Id,
        trigger: 'click',
        transition: 'slide-left',
      },
      {
        id: `pe_ai_${ts}_2`,
        sourceArtboardId: ab2Id,
        sourceNodeId: backId,
        targetArtboardId: ab1Id,
        trigger: 'click',
        transition: 'fade',
      },
    ],
  };
}

export function syncFrameToPreviewElements(title: string, state: FrameState): ExcalidrawElement[] {
  const els: ExcalidrawElement[] = [];

  els.push(
    createExcalidrawElement({
      id: 'frame_preview_title',
      type: 'text',
      x: 40,
      y: 20,
      width: 560,
      height: 36,
      text: `${title} · ${state.artboards.length} Artboards · ${state.edges.length} Flows`,
      fontSize: 20,
      fontFamily: 2,
      fontWeight: 'bold',
      textAlign: 'left',
      strokeColor: '#000000',
      backgroundColor: 'transparent',
      roughness: 0,
    })
  );

  let offsetX = 40;
  for (const ab of state.artboards.slice(0, 4)) {
    const scale = Math.min(220 / ab.width, 320 / ab.height);
    const w = Math.round(ab.width * scale);
    const h = Math.round(ab.height * scale);

    els.push(
      createExcalidrawElement({
        id: `frame_ab_${ab.id}`,
        type: 'rectangle',
        x: offsetX,
        y: 80,
        width: w,
        height: h,
        strokeColor: '#000000',
        backgroundColor: state.tokens.previewMode === 'dark' ? '#141416' : '#ffffff',
        fillStyle: 'solid',
        roughness: 0,
        borderRadius: 12,
        text: ab.name,
        fontSize: 12,
        verticalAlign: 'top',
      })
    );

    for (const node of ab.nodes.slice(0, 5)) {
      els.push(
        createExcalidrawElement({
          id: `frame_nd_${ab.id}_${node.id}`,
          type: 'rectangle',
          x: offsetX + Math.round(node.x * scale),
          y: 80 + Math.round(node.y * scale),
          width: Math.max(24, Math.round(node.width * scale)),
          height: Math.max(16, Math.round(node.height * scale)),
          strokeColor: '#000000',
          backgroundColor:
            node.variant === 'primary'
              ? '#000000'
              : node.fill || (state.tokens.previewMode === 'dark' ? '#1b1b1f' : '#f7f7f5'),
          fillStyle: 'solid',
          roughness: 0,
          borderRadius: 6,
        })
      );
    }

    offsetX += w + 48;
  }

  return els;
}

// ============================================================================
// PHASE B PARITY ENGINES: W3C TOKENS, MASTER COMPONENTS, WCAG 2.2 A11Y,
// STATEFUL PROTOTYPES, DEV MODE DIFF, MULTI-TARGET CODE & HTML/SVG EXPORTS
// ============================================================================

export function resolveActiveTokenPalette(tokens: FrameDesignTokens): FrameTokenPalette {
  const modeId: FrameTokenModeId = tokens.activeMode || tokens.previewMode || 'light';
  const custom = tokens.modes?.[modeId];
  return {
    ...DEFAULT_TOKEN_MODES[modeId],
    ...(custom || {}),
  };
}

export function exportTokensToCssVariables(tokens: FrameDesignTokens): string {
  const modeId: FrameTokenModeId = tokens.activeMode || tokens.previewMode || 'light';
  const palette = resolveActiveTokenPalette(tokens);
  const spacingMd = tokens.density === 'compact' ? Math.max(4, tokens.spacingUnit - 2) : tokens.spacingUnit;
  return `/* Calque Frame Design Tokens · Mode: ${modeId} */
:root[data-theme="${modeId}"], :root {
  --calque-color-surface: ${palette.surface};
  --calque-color-surface-alt: ${palette.surfaceAlt};
  --calque-color-text-primary: ${palette.textPrimary};
  --calque-color-text-muted: ${palette.textMuted};
  --calque-color-border: ${palette.border};
  --calque-color-accent: ${palette.accent};
  --calque-color-accent-text: ${palette.accentText};
  --calque-radius-md: ${tokens.radiusScale}px;
  --calque-spacing-unit: ${spacingMd}px;
  --calque-swatch-highlight: ${tokens.accentSwatch};
}`;
}

export function exportTokensToW3cJson(tokens: FrameDesignTokens): string {
  const modeId: FrameTokenModeId = tokens.activeMode || tokens.previewMode || 'light';
  const palette = resolveActiveTokenPalette(tokens);
  const payload = {
    $schema: 'https://tr.designtokens.org/format/',
    $extensions: {
      'calque.frame': {
        activeMode: modeId,
        density: tokens.density || 'cozy',
      },
    },
    color: {
      surface: { $type: 'color', $value: palette.surface },
      surfaceAlt: { $type: 'color', $value: palette.surfaceAlt },
      textPrimary: { $type: 'color', $value: palette.textPrimary },
      textMuted: { $type: 'color', $value: palette.textMuted },
      border: { $type: 'color', $value: palette.border },
      accent: { $type: 'color', $value: palette.accent },
      accentText: { $type: 'color', $value: palette.accentText },
      highlightSwatch: { $type: 'color', $value: tokens.accentSwatch },
    },
    dimension: {
      radiusMd: { $type: 'dimension', $value: `${tokens.radiusScale}px` },
      spacingUnit: { $type: 'dimension', $value: `${tokens.spacingUnit}px` },
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function importW3cTokensJson(
  rawJson: string,
  currentTokens: FrameDesignTokens
): { ok: true; tokens: FrameDesignTokens } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const color = (parsed.color || {}) as Record<string, { $value?: string } | string>;
    const dimension = (parsed.dimension || {}) as Record<string, { $value?: string } | string>;
    const readVal = (entry: { $value?: string } | string | undefined): string | undefined =>
      typeof entry === 'string' ? entry : typeof entry?.$value === 'string' ? entry.$value : undefined;

    const modeId: FrameTokenModeId = currentTokens.activeMode || currentTokens.previewMode || 'light';
    const currentPalette = resolveActiveTokenPalette(currentTokens);
    const nextPalette: FrameTokenPalette = {
      surface: readVal(color.surface) || currentPalette.surface,
      surfaceAlt: readVal(color.surfaceAlt) || currentPalette.surfaceAlt,
      textPrimary: readVal(color.textPrimary) || currentPalette.textPrimary,
      textMuted: readVal(color.textMuted) || currentPalette.textMuted,
      border: readVal(color.border) || currentPalette.border,
      accent: readVal(color.accent) || currentPalette.accent,
      accentText: readVal(color.accentText) || currentPalette.accentText,
    };

    const radRaw = parseInt(readVal(dimension.radiusMd) || '', 10);
    const radiusScale: 4 | 10 | 16 = radRaw <= 6 ? 4 : radRaw >= 14 ? 16 : 10;
    const spRaw = parseInt(readVal(dimension.spacingUnit) || '', 10);
    const spacingUnit: 8 | 16 = spRaw >= 12 ? 16 : 8;

    return {
      ok: true,
      tokens: {
        ...currentTokens,
        radiusScale: Number.isFinite(radRaw) ? radiusScale : currentTokens.radiusScale,
        spacingUnit: Number.isFinite(spRaw) ? spacingUnit : currentTokens.spacingUnit,
        accentSwatch: readVal(color.highlightSwatch) || currentTokens.accentSwatch,
        modes: {
          light: { ...DEFAULT_TOKEN_MODES.light, ...(currentTokens.modes?.light || {}) },
          dark: { ...DEFAULT_TOKEN_MODES.dark, ...(currentTokens.modes?.dark || {}) },
          'high-contrast': {
            ...DEFAULT_TOKEN_MODES['high-contrast'],
            ...(currentTokens.modes?.['high-contrast'] || {}),
          },
          'warm-editorial': {
            ...DEFAULT_TOKEN_MODES['warm-editorial'],
            ...(currentTokens.modes?.['warm-editorial'] || {}),
          },
          [modeId]: nextPalette,
        },
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid W3C Design Tokens JSON.',
    };
  }
}

// --- Master Components, Instances & Design System Audit ---

export function promoteNodeToMaster(
  state: FrameState,
  artboardId: string,
  nodeId: string,
  customName?: string
): { state: FrameState; master: FrameComponentMaster } | null {
  const ab = state.artboards.find((a) => a.id === artboardId);
  const node = ab?.nodes.find((n) => n.id === nodeId);
  if (!ab || !node) return null;

  const masterId = `cmp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const master: FrameComponentMaster = {
    id: masterId,
    name: (customName || `${node.label.slice(0, 22)} Master`).trim(),
    type: node.type,
    sourceArtboardId: ab.id,
    sourceNodeId: node.id,
    variant: node.variant || 'surface',
    stateVariant: node.stateVariant || 'default',
    sizeVariant: node.sizeVariant || 'md',
    radius: node.radius ?? state.tokens.radiusScale,
    cornerRadii: node.cornerRadii ? { ...node.cornerRadii } : undefined,
    fill: node.fill,
    textColor: node.textColor,
    strokeColor: node.strokeColor,
    strokeWidth: node.strokeWidth,
    shadow: node.shadow || 'none',
    customShadow: node.customShadow ? { ...node.customShadow } : undefined,
    padding: node.padding,
    fontSize: node.fontSize ?? 13,
    fontWeight: node.fontWeight || 'semibold',
    fontFamily: node.fontFamily,
    lineHeight: node.lineHeight,
    letterSpacing: node.letterSpacing,
    defaultLabel: node.label,
    defaultSublabel: node.sublabel,
    defaultItems: node.items ? [...node.items] : undefined,
    defaultWidth: node.width,
    defaultHeight: node.height,
    codeConnect: node.codeConnect || `<${node.type.charAt(0).toUpperCase() + node.type.slice(1)} variant="${node.variant || 'surface'}">${node.label}</${node.type.charAt(0).toUpperCase() + node.type.slice(1)}>`,
  };

  const nextArtboards = state.artboards.map((a) =>
    a.id !== artboardId
      ? a
      : {
          ...a,
          nodes: a.nodes.map((n) =>
            n.id === nodeId
              ? { ...n, isMaster: true, masterId, codeConnect: master.codeConnect }
              : n
          ),
        }
  );

  return {
    master,
    state: {
      ...state,
      components: [...(state.components || []), master],
      artboards: nextArtboards,
    },
  };
}

export function createInstanceFromMaster(
  state: FrameState,
  masterId: string,
  targetArtboardId: string
): { state: FrameState; node: FrameNode } | null {
  const master = (state.components || []).find((c) => c.id === masterId);
  const targetAb = state.artboards.find((a) => a.id === targetArtboardId);
  if (!master || !targetAb) return null;

  const innerW = Math.max(120, targetAb.width - targetAb.padding * 2);
  const maxBottom = targetAb.nodes.reduce(
    (m, n) => Math.max(m, n.y + n.height),
    targetAb.padding - targetAb.gap
  );
  const nextY = snapToGrid(
    Math.min(
      Math.max(targetAb.padding, maxBottom + targetAb.gap),
      Math.max(targetAb.padding, targetAb.height - master.defaultHeight - targetAb.padding)
    ),
    state.gridSize,
    state.gridSnap
  );

  const instance: FrameNode = {
    id: `fn_inst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    type: master.type,
    label: master.defaultLabel,
    sublabel: master.defaultSublabel,
    items: master.defaultItems ? [...master.defaultItems] : undefined,
    x: targetAb.padding,
    y: nextY,
    width: Math.min(master.defaultWidth, innerW),
    height: master.defaultHeight,
    variant: master.variant,
    stateVariant: master.stateVariant,
    sizeVariant: master.sizeVariant,
    radius: master.radius,
    cornerRadii: master.cornerRadii ? { ...master.cornerRadii } : undefined,
    padding: master.padding,
    fill: master.fill,
    textColor: master.textColor,
    strokeColor: master.strokeColor,
    strokeWidth: master.strokeWidth,
    shadow: master.shadow,
    customShadow: master.customShadow ? { ...master.customShadow } : undefined,
    fontSize: master.fontSize,
    fontWeight: master.fontWeight,
    fontFamily: master.fontFamily,
    lineHeight: master.lineHeight,
    letterSpacing: master.letterSpacing,
    masterId: master.id,
    isMaster: false,
    instanceOverrides: [],
    codeConnect: master.codeConnect,
  };

  const nextArtboards = state.artboards.map((a) => {
    if (a.id !== targetArtboardId) return a;
    const updated = { ...a, nodes: [...a.nodes, instance] };
    return updated.layoutMode !== 'free' ? applyLayoutToArtboard(updated) : updated;
  });

  return {
    node: instance,
    state: { ...state, artboards: nextArtboards },
  };
}

export function propagateMasterToInstances(
  state: FrameState,
  masterId: string,
  sourceNodeOverride?: FrameNode
): { state: FrameState; updatedCount: number } {
  const existingMaster = (state.components || []).find((c) => c.id === masterId);
  if (!existingMaster) return { state, updatedCount: 0 };

  const updatedMaster: FrameComponentMaster = sourceNodeOverride
    ? {
        ...existingMaster,
        variant: sourceNodeOverride.variant || existingMaster.variant,
        stateVariant: sourceNodeOverride.stateVariant || existingMaster.stateVariant,
        sizeVariant: sourceNodeOverride.sizeVariant || existingMaster.sizeVariant,
        radius: sourceNodeOverride.radius ?? existingMaster.radius,
        cornerRadii: sourceNodeOverride.cornerRadii
          ? { ...sourceNodeOverride.cornerRadii }
          : existingMaster.cornerRadii,
        padding: sourceNodeOverride.padding ?? existingMaster.padding,
        fill: sourceNodeOverride.fill,
        textColor: sourceNodeOverride.textColor,
        strokeColor: sourceNodeOverride.strokeColor,
        strokeWidth: sourceNodeOverride.strokeWidth,
        shadow: sourceNodeOverride.shadow || existingMaster.shadow,
        customShadow: sourceNodeOverride.customShadow
          ? { ...sourceNodeOverride.customShadow }
          : existingMaster.customShadow,
        fontSize: sourceNodeOverride.fontSize ?? existingMaster.fontSize,
        fontWeight: sourceNodeOverride.fontWeight || existingMaster.fontWeight,
        fontFamily: sourceNodeOverride.fontFamily ?? existingMaster.fontFamily,
        lineHeight: sourceNodeOverride.lineHeight ?? existingMaster.lineHeight,
        letterSpacing: sourceNodeOverride.letterSpacing ?? existingMaster.letterSpacing,
        codeConnect: sourceNodeOverride.codeConnect ?? existingMaster.codeConnect,
      }
    : existingMaster;

  let updatedCount = 0;
  const nextArtboards = state.artboards.map((ab) => ({
    ...ab,
    nodes: ab.nodes.map((n) => {
      if (n.masterId !== masterId) return n;
      if (sourceNodeOverride && n.id === sourceNodeOverride.id) return n;
      updatedCount += 1;
      const overrides = new Set(n.instanceOverrides || []);
      const hasCustomLabel =
        overrides.has('label') || (n.label && n.label !== existingMaster.defaultLabel);
      const hasCustomSublabel =
        overrides.has('sublabel') ||
        ((n.sublabel || '') !== (existingMaster.defaultSublabel || ''));
      const hasCustomState =
        overrides.has('stateVariant') ||
        (n.stateVariant !== undefined && n.stateVariant !== existingMaster.stateVariant);

      return {
        ...n,
        label: hasCustomLabel ? n.label : updatedMaster.defaultLabel,
        sublabel: hasCustomSublabel ? n.sublabel : updatedMaster.defaultSublabel,
        stateVariant: hasCustomState ? n.stateVariant : updatedMaster.stateVariant,
        variant: overrides.has('variant') ? n.variant : updatedMaster.variant,
        sizeVariant: overrides.has('sizeVariant') ? n.sizeVariant : updatedMaster.sizeVariant,
        radius: overrides.has('radius') ? n.radius : updatedMaster.radius,
        cornerRadii: overrides.has('cornerRadii')
          ? n.cornerRadii
          : updatedMaster.cornerRadii
          ? { ...updatedMaster.cornerRadii }
          : undefined,
        padding: overrides.has('padding') ? n.padding : updatedMaster.padding ?? n.padding,
        fill: overrides.has('fill') ? n.fill : updatedMaster.fill,
        textColor: overrides.has('textColor') ? n.textColor : updatedMaster.textColor,
        strokeColor: overrides.has('strokeColor') ? n.strokeColor : updatedMaster.strokeColor,
        strokeWidth: overrides.has('strokeWidth') ? n.strokeWidth : updatedMaster.strokeWidth,
        shadow: overrides.has('shadow') ? n.shadow : updatedMaster.shadow,
        customShadow: overrides.has('customShadow')
          ? n.customShadow
          : updatedMaster.customShadow
          ? { ...updatedMaster.customShadow }
          : undefined,
        fontSize: overrides.has('fontSize') ? n.fontSize : updatedMaster.fontSize,
        fontWeight: overrides.has('fontWeight') ? n.fontWeight : updatedMaster.fontWeight,
        fontFamily: overrides.has('fontFamily') ? n.fontFamily : updatedMaster.fontFamily,
        lineHeight: overrides.has('lineHeight') ? n.lineHeight : updatedMaster.lineHeight,
        letterSpacing: overrides.has('letterSpacing')
          ? n.letterSpacing
          : updatedMaster.letterSpacing,
        codeConnect: overrides.has('codeConnect') ? n.codeConnect : updatedMaster.codeConnect,
      };
    }),
  }));

  return {
    updatedCount,
    state: {
      ...state,
      components: (state.components || []).map((c) => (c.id === masterId ? updatedMaster : c)),
      artboards: nextArtboards,
    },
  };
}

export function resetInstanceOverrides(
  state: FrameState,
  artboardId: string,
  nodeId: string
): FrameState {
  const ab = state.artboards.find((a) => a.id === artboardId);
  const target = ab?.nodes.find((n) => n.id === nodeId);
  if (!ab || !target || !target.masterId) return state;
  const master = (state.components || []).find((c) => c.id === target.masterId);
  if (!master) return state;

  return {
    ...state,
    artboards: state.artboards.map((a) =>
      a.id !== artboardId
        ? a
        : {
            ...a,
            nodes: a.nodes.map((n) =>
              n.id !== nodeId
                ? n
                : {
                    ...n,
                    label: master.defaultLabel,
                    sublabel: master.defaultSublabel,
                    items: master.defaultItems ? [...master.defaultItems] : n.items,
                    variant: master.variant,
                    stateVariant: master.stateVariant,
                    sizeVariant: master.sizeVariant,
                    radius: master.radius,
                    cornerRadii: master.cornerRadii ? { ...master.cornerRadii } : undefined,
                    padding: master.padding ?? n.padding,
                    fill: master.fill,
                    textColor: master.textColor,
                    strokeColor: master.strokeColor,
                    strokeWidth: master.strokeWidth,
                    shadow: master.shadow,
                    customShadow: master.customShadow ? { ...master.customShadow } : undefined,
                    fontSize: master.fontSize,
                    fontWeight: master.fontWeight,
                    fontFamily: master.fontFamily,
                    lineHeight: master.lineHeight,
                    letterSpacing: master.letterSpacing,
                    codeConnect: master.codeConnect,
                    instanceOverrides: [],
                  }
            ),
          }
    ),
  };
}

export function detachComponentInstance(
  state: FrameState,
  artboardId: string,
  nodeId: string
): FrameState {
  return {
    ...state,
    artboards: state.artboards.map((ab) =>
      ab.id !== artboardId
        ? ab
        : {
            ...ab,
            nodes: ab.nodes.map((n) =>
              n.id === nodeId ? { ...n, masterId: undefined, isMaster: false } : n
            ),
          }
    ),
  };
}

export function findMatchingNodeRefs(
  state: FrameState,
  templateNode: FrameNode
): { artboardId: string; nodeId: string }[] {
  const matches: { artboardId: string; nodeId: string }[] = [];
  for (const ab of state.artboards) {
    for (const n of ab.nodes) {
      if (templateNode.masterId && n.masterId === templateNode.masterId) {
        matches.push({ artboardId: ab.id, nodeId: n.id });
      } else if (!templateNode.masterId && n.type === templateNode.type && n.variant === templateNode.variant) {
        matches.push({ artboardId: ab.id, nodeId: n.id });
      }
    }
  }
  return matches;
}

export interface DesignSystemAuditSummary {
  totalNodes: number;
  linkedComponentNodes: number;
  componentAdoptionPct: number;
  tokenizedNodes: number;
  tokenCoveragePct: number;
  masterCount: number;
}

export function computeDesignSystemAudit(state: FrameState): DesignSystemAuditSummary {
  let totalNodes = 0;
  let linkedComponentNodes = 0;
  let tokenizedNodes = 0;
  for (const ab of state.artboards) {
    for (const n of ab.nodes) {
      totalNodes += 1;
      if (n.masterId || n.isMaster) linkedComponentNodes += 1;
      if (!n.fill || n.variant !== 'pastel') tokenizedNodes += 1;
    }
  }
  return {
    totalNodes,
    linkedComponentNodes,
    componentAdoptionPct: totalNodes > 0 ? Math.round((linkedComponentNodes / totalNodes) * 100) : 0,
    tokenizedNodes,
    tokenCoveragePct: totalNodes > 0 ? Math.round((tokenizedNodes / totalNodes) * 100) : 100,
    masterCount: (state.components || []).length,
  };
}

// --- WCAG 2.2 Contrast & Accessibility Engine ---

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return null;
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

export interface WcagContrastResult {
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
  grade: 'AAA' | 'AA' | 'AA Large' | 'Fail';
}

export function computeContrastRatio(fgHex: string, bgHex: string): WcagContrastResult {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  const ratio = Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
  const aaNormal = ratio >= 4.5;
  const aaLarge = ratio >= 3.0;
  const aaaNormal = ratio >= 7.0;
  const aaaLarge = ratio >= 4.5;
  const grade: WcagContrastResult['grade'] = aaaNormal
    ? 'AAA'
    : aaNormal
    ? 'AA'
    : aaLarge
    ? 'AA Large'
    : 'Fail';
  return { ratio, aaNormal, aaLarge, aaaNormal, aaaLarge, grade };
}

export function resolveNodeEffectiveColors(
  node: FrameNode,
  tokens: FrameDesignTokens
): { fgHex: string; bgHex: string } {
  const palette = resolveActiveTokenPalette(tokens);
  const isPastel = node.variant === 'pastel' && Boolean(node.fill);
  const bgHex =
    node.variant === 'primary'
      ? palette.accent
      : isPastel
      ? node.fill!
      : node.type === 'input' || node.type === 'tabs'
      ? palette.surfaceAlt
      : palette.surface;
  const fgHex =
    node.textColor ||
    (node.variant === 'primary'
      ? palette.accentText
      : isPastel
      ? '#000000'
      : palette.textPrimary);
  return { fgHex, bgHex };
}

export function blendHexOverBackground(
  fgHex: string,
  bgHex: string,
  alpha: number
): string {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  if (!fg || !bg) return fgHex;
  const a = Math.max(0, Math.min(1, alpha));
  const r = Math.round(fg.r * a + bg.r * (1 - a));
  const g = Math.round(fg.g * a + bg.g * (1 - a));
  const b = Math.round(fg.b * a + bg.b * (1 - a));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function resolveNodeEffectiveContrast(
  node: FrameNode,
  tokens: FrameDesignTokens
): WcagContrastResult & { isDisabled: boolean; effectiveFgHex: string; bgHex: string } {
  const { fgHex, bgHex } = resolveNodeEffectiveColors(node, tokens);
  const isDisabled = node.stateVariant === 'disabled';
  const alpha = isDisabled ? Math.min(0.45, node.opacity ?? 1) : node.opacity ?? 1;
  const effectiveFgHex = alpha < 0.99 ? blendHexOverBackground(fgHex, bgHex, alpha) : fgHex;
  const contrast = computeContrastRatio(effectiveFgHex, bgHex);
  return {
    ...contrast,
    isDisabled,
    effectiveFgHex,
    bgHex,
  };
}

export interface A11yAuditIssue {
  nodeId: string;
  label: string;
  type: FrameNodeType;
  fgHex: string;
  bgHex: string;
  contrast: WcagContrastResult;
  touchTargetOk: boolean;
  status: 'pass' | 'warn' | 'fail';
  recommendation: string;
}

export interface ArtboardA11yReport {
  artboardId: string;
  score: number;
  passCount: number;
  warnCount: number;
  failCount: number;
  issues: A11yAuditIssue[];
}

export function auditArtboardAccessibility(
  artboard: FrameArtboard,
  tokens: FrameDesignTokens
): ArtboardA11yReport {
  const interactiveTypes = new Set<FrameNodeType>(['button', 'input', 'tabs', 'tabbar']);
  const visibleNodes = artboard.nodes.filter((n) => !n.hidden);
  let passCount = 0;
  let warnCount = 0;
  let failCount = 0;

  const issues: A11yAuditIssue[] = visibleNodes.map((node) => {
    const evaluated = resolveNodeEffectiveContrast(node, tokens);
    const contrast: WcagContrastResult = {
      ratio: evaluated.ratio,
      aaNormal: evaluated.aaNormal,
      aaLarge: evaluated.aaLarge,
      aaaNormal: evaluated.aaaNormal,
      aaaLarge: evaluated.aaaLarge,
      grade: evaluated.grade,
    };
    const isLargeText = (node.fontSize ?? 13) >= 18;
    const contrastPasses = evaluated.isDisabled || (isLargeText ? contrast.aaLarge : contrast.aaNormal);
    const touchTargetOk = !interactiveTypes.has(node.type) || node.height >= 44;

    let status: 'pass' | 'warn' | 'fail' = 'pass';
    let recommendation = evaluated.isDisabled
      ? `Disabled state (${contrast.ratio}:1 blended) — WCAG 1.4.3 exempt.`
      : `Contrast ${contrast.ratio}:1 (${contrast.grade}) meets WCAG 2.2 AA.`;

    if (!contrastPasses) {
      status = 'fail';
      recommendation = `Contrast ${contrast.ratio}:1 fails WCAG AA (needs ${isLargeText ? '3.0:1' : '4.5:1'}). Auto-fix ink color.`;
      failCount += 1;
    } else if (!touchTargetOk) {
      status = 'warn';
      recommendation = `Interactive control height ${node.height}px is below 44px WCAG 2.2 touch target.`;
      warnCount += 1;
    } else {
      passCount += 1;
    }

    return {
      nodeId: node.id,
      label: node.label,
      type: node.type,
      fgHex: evaluated.effectiveFgHex,
      bgHex: evaluated.bgHex,
      contrast,
      touchTargetOk,
      status,
      recommendation,
    };
  });

  const total = Math.max(1, visibleNodes.length);
  const score = Math.max(0, Math.round(((passCount + warnCount * 0.5) / total) * 100));
  return {
    artboardId: artboard.id,
    score,
    passCount,
    warnCount,
    failCount,
    issues,
  };
}

export function autoFixNodeContrast(node: FrameNode, tokens: FrameDesignTokens): FrameNode {
  const { bgHex } = resolveNodeEffectiveColors(node, tokens);
  const vsBlack = computeContrastRatio('#000000', bgHex).ratio;
  const vsWhite = computeContrastRatio('#ffffff', bgHex).ratio;
  const bestText = vsBlack >= vsWhite ? '#000000' : '#ffffff';
  const interactiveTypes = new Set<FrameNodeType>(['button', 'input', 'tabs', 'tabbar']);
  return {
    ...node,
    textColor: bestText,
    height: interactiveTypes.has(node.type) ? Math.max(44, node.height) : node.height,
  };
}

// --- Stateful Prototype Variables & Conditional Branching Engine ---

export type PrototypeVarMap = Record<string, boolean | number | string>;

export function getInitialPrototypeVars(state: FrameState): PrototypeVarMap {
  const vars: PrototypeVarMap = {};
  for (const v of state.prototypeVariables || []) {
    vars[v.name] = v.initialValue;
  }
  return vars;
}

export interface EvaluatedPrototypeResult {
  edge: PrototypeEdge;
  actionType: PrototypeActionType;
  targetArtboard: FrameArtboard | null;
  nextVars: PrototypeVarMap;
  branchMatched: boolean;
}

export function evaluatePrototypeInteraction(
  state: FrameState,
  sourceArtboardId: string,
  sourceNodeId: string,
  trigger: PrototypeTrigger,
  currentVars: PrototypeVarMap
): EvaluatedPrototypeResult | null {
  const edge = state.edges.find(
    (e) =>
      e.sourceArtboardId === sourceArtboardId &&
      e.sourceNodeId === sourceNodeId &&
      (e.trigger === trigger || trigger === 'click')
  );
  if (!edge) return null;

  const nextVars: PrototypeVarMap = { ...currentVars };
  if (edge.setVariable && edge.setVariable.name) {
    const key = edge.setVariable.name;
    const prev = nextVars[key];
    if (edge.setVariable.op === 'toggle') {
      nextVars[key] = !Boolean(prev);
    } else if (edge.setVariable.op === 'increment') {
      const delta = Number(edge.setVariable.value ?? 1) || 1;
      nextVars[key] = (Number(prev) || 0) + delta;
    } else if (edge.setVariable.value !== undefined) {
      nextVars[key] = edge.setVariable.value;
    }
  }

  let branchMatched = true;
  if (edge.condition && edge.condition.variableName) {
    const lhs = nextVars[edge.condition.variableName];
    const rhs = edge.condition.value;
    switch (edge.condition.operator) {
      case '==':
        branchMatched = String(lhs) === String(rhs);
        break;
      case '!=':
        branchMatched = String(lhs) !== String(rhs);
        break;
      case '>':
        branchMatched = Number(lhs) > Number(rhs);
        break;
      case '<':
        branchMatched = Number(lhs) < Number(rhs);
        break;
    }
  }

  const actionType: PrototypeActionType = edge.actionType || 'navigate';
  if (actionType === 'back') {
    return { edge, actionType, targetArtboard: null, nextVars, branchMatched };
  }

  const chosenId = branchMatched
    ? edge.targetArtboardId
    : edge.fallbackTargetArtboardId || edge.targetArtboardId;
  const targetArtboard = state.artboards.find((a) => a.id === chosenId) || null;
  return { edge, actionType, targetArtboard, nextVars, branchMatched };
}

// --- Dev Mode Baseline Snapshot & Diff Engine ---

export function captureArtboardBaseline(artboard: FrameArtboard, label?: string): FrameArtboard {
  return {
    ...artboard,
    devStatus: 'ready-for-dev',
    baselineSnapshot: {
      capturedAt: label || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      width: artboard.width,
      height: artboard.height,
      nodes: artboard.nodes.map((n) => ({ ...n })),
    },
  };
}

export interface ArtboardDiffEntry {
  nodeId: string;
  label: string;
  changes: string[];
}

export interface ArtboardBaselineDiff {
  hasBaseline: boolean;
  capturedAt?: string;
  added: FrameNode[];
  removed: FrameNode[];
  modified: ArtboardDiffEntry[];
  totalChanges: number;
}

export function computeArtboardBaselineDiff(artboard: FrameArtboard): ArtboardBaselineDiff {
  const baseline = artboard.baselineSnapshot;
  if (!baseline) {
    return { hasBaseline: false, added: [], removed: [], modified: [], totalChanges: 0 };
  }

  const baseMap = new Map(baseline.nodes.map((n) => [n.id, n]));
  const currMap = new Map(artboard.nodes.map((n) => [n.id, n]));

  const added = artboard.nodes.filter((n) => !baseMap.has(n.id));
  const removed = baseline.nodes.filter((n) => !currMap.has(n.id));
  const modified: ArtboardDiffEntry[] = [];

  for (const curr of artboard.nodes) {
    const prev = baseMap.get(curr.id);
    if (!prev) continue;
    const changes: string[] = [];
    if (prev.label !== curr.label) changes.push(`Label: "${prev.label}" → "${curr.label}"`);
    if ((prev.sublabel || '') !== (curr.sublabel || '')) changes.push('Sublabel copy updated');
    if (prev.x !== curr.x || prev.y !== curr.y) changes.push(`Position: (${prev.x},${prev.y}) → (${curr.x},${curr.y})`);
    if (prev.width !== curr.width || prev.height !== curr.height) {
      changes.push(`Size: ${prev.width}×${prev.height} → ${curr.width}×${curr.height}`);
    }
    if (prev.variant !== curr.variant) changes.push(`Variant: ${prev.variant || 'surface'} → ${curr.variant || 'surface'}`);
    if ((prev.radius ?? 10) !== (curr.radius ?? 10)) changes.push(`Radius: ${prev.radius ?? 10}px → ${curr.radius ?? 10}px`);
    if (prev.stateVariant !== curr.stateVariant) changes.push(`State: ${prev.stateVariant || 'default'} → ${curr.stateVariant || 'default'}`);
    if (changes.length > 0) {
      modified.push({ nodeId: curr.id, label: curr.label, changes });
    }
  }

  return {
    hasBaseline: true,
    capturedAt: baseline.capturedAt,
    added,
    removed,
    modified,
    totalChanges: added.length + removed.length + modified.length,
  };
}

// --- Multi-Target Dev Handoff Code Emitters ---

export function emitNodeCssTokens(node: FrameNode, tokens: FrameDesignTokens): string {
  const contrast = resolveNodeEffectiveContrast(node, tokens);
  const r = node.radius ?? tokens.radiusScale;
  const shadowLine = node.shadow && node.shadow !== 'none' ? `\n  box-shadow: var(--calque-shadow-${node.shadow}, ${cssShadow(node.shadow)});` : '';
  return `/* Tokenized CSS · WCAG ${contrast.ratio}:1 (${contrast.isDisabled ? 'Disabled Exempt' : contrast.grade}) */
.calque-${node.type}-${node.id.slice(-4)} {
  width: ${node.width}px;
  min-height: ${node.height}px;
  padding: ${node.padding ?? tokens.spacingUnit}px;
  border-radius: var(--calque-radius-md, ${r}px);
  background: ${node.variant === 'primary' ? 'var(--calque-color-accent)' : 'var(--calque-color-surface)'};
  color: ${node.variant === 'primary' ? 'var(--calque-color-accent-text)' : 'var(--calque-color-text-primary)'};
  border: 1px solid var(--calque-color-border);${shadowLine}
  opacity: ${node.stateVariant === 'disabled' ? Math.min(0.45, node.opacity ?? 1) : node.opacity ?? 1};
}`;
}

export function emitNodeSwiftUi(node: FrameNode, tokens: FrameDesignTokens): string {
  const r = node.radius ?? tokens.radiusScale;
  const swiftShadow =
    node.shadow === 'sm'
      ? `\n.shadow(color: .black.opacity(0.08), radius: 3, x: 0, y: 1)`
      : node.shadow === 'md'
      ? `\n.shadow(color: .black.opacity(0.12), radius: 9, x: 0, y: 4)`
      : node.shadow === 'lg'
      ? `\n.shadow(color: .black.opacity(0.18), radius: 16, x: 0, y: 8)`
      : '';
  if (node.type === 'button') {
    return `Button(action: { /* wired action */ }) {
    Text("${node.label.replace(/"/g, '\\"')}")
        .font(.system(size: ${node.fontSize ?? 14}, weight: .semibold))
        .padding(${node.padding ?? 14})
        .frame(maxWidth: .infinity, minHeight: ${node.height})
}
.buttonStyle(.borderedProminent)
.cornerRadius(${r})${swiftShadow}`;
  }
  return `VStack(alignment: .leading, spacing: 6) {
    Text("${node.label.replace(/"/g, '\\"')}")
        .font(.system(size: ${node.fontSize ?? 14}, weight: .semibold))
${node.sublabel ? `    Text("${node.sublabel.replace(/"/g, '\\"')}")\n        .font(.caption)\n        .foregroundStyle(.secondary)` : ''}
}
.padding(${node.padding ?? 14})
.frame(width: ${node.width}, minHeight: ${node.height}, alignment: .leading)
.cornerRadius(${r})${swiftShadow}`;
}

export function emitNodeFlutter(node: FrameNode, tokens: FrameDesignTokens): string {
  const r = node.radius ?? tokens.radiusScale;
  const { fgHex, bgHex } = resolveNodeEffectiveColors(node, tokens);
  const toDartColor = (hex: string) => `Color(0xFF${hex.replace('#', '').slice(0, 6).toUpperCase()})`;
  const flutterShadow =
    node.shadow && node.shadow !== 'none'
      ? `\n    boxShadow: const [\n      BoxShadow(\n        color: Color(${node.shadow === 'sm' ? '0x14000000' : node.shadow === 'md' ? '0x1F000000' : '0x2E000000'}),\n        blurRadius: ${node.shadow === 'sm' ? '3.0' : node.shadow === 'md' ? '18.0' : '32.0'},\n        offset: Offset(0, ${node.shadow === 'sm' ? '1' : node.shadow === 'md' ? '6' : '14'}),\n      ),\n    ],`
      : '';
  return `Container(
  width: ${node.width}.0,
  constraints: const BoxConstraints(minHeight: ${node.height}.0),
  padding: const EdgeInsets.all(${node.padding ?? 14}.0),
  decoration: BoxDecoration(
    color: ${toDartColor(bgHex)},
    borderRadius: BorderRadius.circular(${r}.0),${flutterShadow}
  ),
  child: Text(
    '${node.label.replace(/'/g, "\\'")}',
    style: const TextStyle(
      fontSize: ${node.fontSize ?? 14}.0,
      fontWeight: FontWeight.w600,
      color: ${toDartColor(fgHex)},
    ),
  ),
)`;
}

export function emitNodeSvg(node: FrameNode, tokens: FrameDesignTokens): string {
  const palette = resolveActiveTokenPalette(tokens);
  const { fgHex, bgHex } = resolveNodeEffectiveColors(node, tokens);
  const r = node.radius ?? tokens.radiusScale;
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  if (node.type === 'icon') {
    const iconName = (node.sublabel || 'star').toLowerCase();
    const iconGlyph =
      iconName === 'check'
        ? `<polyline points="20 6 9 17 4 12" fill="none" stroke="${fgHex}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />`
        : iconName === 'bolt'
        ? `<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="none" stroke="${fgHex}" stroke-width="2" stroke-linejoin="round" />`
        : iconName === 'heart'
        ? `<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" fill="none" stroke="${fgHex}" stroke-width="2" />`
        : `<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="none" stroke="${fgHex}" stroke-width="2" stroke-linejoin="round" />`;
    const cx = Math.max(8, (node.width - 24) / 2);
    const cy = Math.max(8, (node.height - 24) / 2);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${node.width}" height="${node.height}" viewBox="0 0 ${node.width} ${node.height}">
  <rect x="0.5" y="0.5" width="${Math.max(1, node.width - 1)}" height="${Math.max(1, node.height - 1)}" rx="${r}" fill="${bgHex}" stroke="${palette.border}" />
  <g transform="translate(${cx}, ${cy})">${iconGlyph}</g>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${node.width}" height="${node.height}" viewBox="0 0 ${node.width} ${node.height}">
  <rect x="0.5" y="0.5" width="${Math.max(1, node.width - 1)}" height="${Math.max(1, node.height - 1)}" rx="${r}" fill="${bgHex}" stroke="${node.variant === 'primary' ? bgHex : palette.border}" />
  <text x="${node.padding ?? 14}" y="${Math.min(node.height - 10, 26)}" fill="${fgHex}" font-family="'IBM Plex Sans', system-ui, sans-serif" font-size="${node.fontSize ?? 13}" font-weight="600">${esc(node.label)}</text>
  ${node.sublabel ? `<text x="${node.padding ?? 14}" y="${Math.min(node.height - 8, 44)}" fill="${fgHex}" opacity="0.72" font-family="'IBM Plex Sans', system-ui, sans-serif" font-size="11">${esc(node.sublabel.slice(0, 60))}</text>` : ''}
</svg>`;
}

export function emitArtboardSpecMarkdown(artboard: FrameArtboard, tokens: FrameDesignTokens): string {
  const a11y = auditArtboardAccessibility(artboard, tokens);
  const lines = [
    `# Dev Handoff Spec — ${artboard.name}`,
    '',
    `- **Status**: \`${artboard.devStatus || 'draft'}\``,
    `- **Viewport**: \`${DEVICE_PRESETS[artboard.preset].shortLabel}\` (${artboard.width} × ${artboard.height}px)`,
    `- **Layout Engine**: \`${artboard.layoutMode}\`${artboard.layoutMode === 'css-grid' ? ` (${artboard.gridColumns || 2} cols)` : ''}`,
    `- **Token Mode**: \`${tokens.activeMode || tokens.previewMode}\` · Radius \`${tokens.radiusScale}px\` · Spacing \`${tokens.spacingUnit}px\``,
    `- **WCAG 2.2 A11y Score**: **${a11y.score}%** (${a11y.passCount} pass / ${a11y.warnCount} warn / ${a11y.failCount} fail)`,
    '',
    '## Elements & Engineering Annotations',
    '',
  ];
  for (const n of artboard.nodes) {
    const { fgHex, bgHex } = resolveNodeEffectiveColors(n, tokens);
    const c = computeContrastRatio(fgHex, bgHex);
    lines.push(
      `### ${n.label} (\`${n.type}\` · ${n.width}×${n.height}px)`
    );
    lines.push(`- Variant: \`${n.variant || 'surface'}\` · State: \`${n.stateVariant || 'default'}\` · Contrast: \`${c.ratio}:1 (${c.grade})\``);
    if (n.codeConnect) lines.push(`- Code Connect: \`${n.codeConnect}\``);
    if (n.devAnnotation?.endpoint) lines.push(`- API Endpoint: \`${n.devAnnotation.endpoint}\``);
    if (n.devAnnotation?.rule) lines.push(`- Interaction Rule: ${n.devAnnotation.rule}`);
    lines.push('');
  }
  return lines.join('\n');
}

export function emitArtboardSvg(artboard: FrameArtboard, tokens: FrameDesignTokens): string {
  const palette = resolveActiveTokenPalette(tokens);
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const nodeMarkup = artboard.nodes
    .filter((n) => !n.hidden)
    .map((n) => {
      const { fgHex, bgHex } = resolveNodeEffectiveColors(n, tokens);
      const r = n.radius ?? tokens.radiusScale;
      return `  <g transform="translate(${n.x}, ${n.y})">
    <rect width="${n.width}" height="${n.height}" rx="${r}" fill="${bgHex}" stroke="${palette.border}" />
    <text x="14" y="${Math.min(n.height - 10, 26)}" fill="${fgHex}" font-family="'IBM Plex Sans', system-ui, sans-serif" font-size="${n.fontSize ?? 13}" font-weight="600">${esc(n.label)}</text>
    ${n.sublabel ? `<text x="14" y="${Math.min(n.height - 8, 46)}" fill="${fgHex}" opacity="0.7" font-family="'IBM Plex Sans', system-ui, sans-serif" font-size="11">${esc(n.sublabel.slice(0, 60))}</text>` : ''}
  </g>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${artboard.width}" height="${artboard.height}" viewBox="0 0 ${artboard.width} ${artboard.height}">
  <rect width="${artboard.width}" height="${artboard.height}" rx="16" fill="${palette.surface}" stroke="${palette.border}" />
${nodeMarkup}
</svg>`;
}

export function emitStandaloneHtmlPrototype(title: string, state: FrameState): string {
  const palette = resolveActiveTokenPalette(state.tokens);
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const startId = (state.artboards.find((a) => a.isStartScreen) || state.artboards[0])?.id || '';
  const safePayload = JSON.stringify({
    startId,
    artboards: state.artboards,
    edges: state.edges,
    palette,
    radiusScale: state.tokens.radiusScale,
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(title)} — Interactive Prototype</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'IBM Plex Sans',system-ui,-apple-system,sans-serif;background:#0a0a0b;color:#fff;min-height:100vh;display:flex;flex-direction:column}
  header{height:52px;padding:0 16px;border-bottom:1px solid #2a2a2e;background:#141416;display:flex;align-items:center;justify-content:space-between;gap:12px}
  main{flex:1;display:flex;align-items:center;justify-content:center;padding:24px;overflow:auto}
  .btn{background:#1b1b1f;color:#fff;border:1px solid #2a2a2e;border-radius:8px;padding:6px 12px;font-size:12px;cursor:pointer}
  .btn:hover{background:#27272a}
  .screen{position:relative;border-radius:20px;border:3px solid #2a2a2e;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.5)}
  .node{position:absolute;overflow:hidden;padding:12px;display:flex;flex-direction:column;justify-content:center;transition:transform .12s}
  .hotspot{cursor:pointer;outline:2px solid #2563eb;outline-offset:1px}
  .hotspot:hover{filter:brightness(.95)}
</style>
</head>
<body>
<header>
  <div><strong>${esc(title)}</strong> <span id="scrName" style="opacity:.65;margin-left:8px;font-size:12px"></span></div>
  <div style="display:flex;gap:8px">
    <button class="btn" id="backBtn">← Back</button>
    <button class="btn" id="resetBtn">Restart</button>
  </div>
</header>
<main><div id="stage"></div></main>
<script>
const DATA = ${safePayload};
let stack = [DATA.startId];
function render(){
  const id = stack[stack.length - 1];
  const ab = DATA.artboards.find(a => a.id === id) || DATA.artboards[0];
  if(!ab) return;
  document.getElementById('scrName').textContent = ab.name + ' (' + ab.width + '×' + ab.height + ')';
  const stage = document.getElementById('stage');
  stage.innerHTML = '';
  const scr = document.createElement('div');
  scr.className = 'screen';
  scr.style.width = ab.width + 'px';
  scr.style.height = ab.height + 'px';
  scr.style.background = DATA.palette.surface;
  scr.style.color = DATA.palette.textPrimary;
  ab.nodes.filter(n => !n.hidden).forEach(n => {
    const edge = DATA.edges.find(e => e.sourceArtboardId === ab.id && e.sourceNodeId === n.id);
    const el = document.createElement('div');
    el.className = 'node' + (edge ? ' hotspot' : '');
    el.style.left = n.x + 'px';
    el.style.top = n.y + 'px';
    el.style.width = n.width + 'px';
    el.style.height = n.height + 'px';
    el.style.borderRadius = (n.radius ?? DATA.radiusScale) + 'px';
    el.style.background = n.variant === 'primary' ? DATA.palette.accent : (n.fill || DATA.palette.surfaceAlt);
    el.style.color = n.textColor || (n.variant === 'primary' ? DATA.palette.accentText : (n.fill ? '#000' : DATA.palette.textPrimary));
    el.style.border = n.variant === 'primary' ? 'none' : '1px solid ' + DATA.palette.border;
    el.innerHTML = '<div style="font-weight:600;font-size:' + (n.fontSize || 13) + 'px">' + n.label + '</div>' + (n.sublabel ? '<div style="font-size:11px;opacity:.72;margin-top:4px">' + n.sublabel + '</div>' : '');
    if(edge){
      el.onclick = () => {
        if(edge.actionType === 'back' && stack.length > 1){ stack.pop(); }
        else if(edge.targetArtboardId){ stack.push(edge.targetArtboardId); }
        render();
      };
    }
    scr.appendChild(el);
  });
  stage.appendChild(scr);
}
document.getElementById('backBtn').onclick = () => { if(stack.length > 1){ stack.pop(); render(); } };
document.getElementById('resetBtn').onclick = () => { stack = [DATA.startId]; render(); };
render();
</script>
</body>
</html>`;
}

// --- Layer Tree Helpers ---

export function reorderArtboardNode(
  artboard: FrameArtboard,
  nodeId: string,
  direction: 'up' | 'down'
): FrameArtboard {
  const idx = artboard.nodes.findIndex((n) => n.id === nodeId);
  if (idx < 0) return artboard;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= artboard.nodes.length) return artboard;
  const next = [...artboard.nodes];
  const [moved] = next.splice(idx, 1);
  next.splice(swapIdx, 0, moved);
  const updated: FrameArtboard = { ...artboard, nodes: next };
  return updated.layoutMode !== 'free' ? applyLayoutToArtboard(updated) : updated;
}

export function moveLayerInStack(
  artboard: FrameArtboard,
  sourceNodeId: string,
  targetNodeId: string
): FrameArtboard {
  if (sourceNodeId === targetNodeId) return artboard;
  const fromIdx = artboard.nodes.findIndex((n) => n.id === sourceNodeId);
  const toIdx = artboard.nodes.findIndex((n) => n.id === targetNodeId);
  if (fromIdx < 0 || toIdx < 0) return artboard;
  const next = [...artboard.nodes];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  const updated: FrameArtboard = { ...artboard, nodes: next };
  return updated.layoutMode !== 'free' ? applyLayoutToArtboard(updated) : updated;
}

export function bringNodeToFront(artboard: FrameArtboard, nodeId: string): FrameArtboard {
  const idx = artboard.nodes.findIndex((n) => n.id === nodeId);
  if (idx < 0 || idx === artboard.nodes.length - 1) return artboard;
  const next = [...artboard.nodes];
  const [moved] = next.splice(idx, 1);
  next.push(moved);
  return { ...artboard, nodes: next };
}

export function duplicateArtboardNode(
  artboard: FrameArtboard,
  nodeId: string
): { artboard: FrameArtboard; duplicatedNode: FrameNode } | null {
  const src = artboard.nodes.find((n) => n.id === nodeId);
  if (!src) return null;
  const copy: FrameNode = {
    ...src,
    id: `fn_dup_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    x: Math.min(Math.max(0, artboard.width - src.width), src.x + 16),
    y: Math.min(Math.max(0, artboard.height - src.height), src.y + 16),
    isMaster: false,
  };
  const updated: FrameArtboard = { ...artboard, nodes: [...artboard.nodes, copy] };
  return {
    artboard: updated.layoutMode !== 'free' ? applyLayoutToArtboard(updated) : updated,
    duplicatedNode: copy,
  };
}

export type FrameAlignAction = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

export function alignArtboardNodes(
  artboard: FrameArtboard,
  nodeIds: string[],
  align: FrameAlignAction
): FrameArtboard {
  const selected = artboard.nodes.filter((n) => nodeIds.includes(n.id) && !n.locked);
  if (selected.length === 0) return artboard;

  const targetIds = new Set(selected.map((n) => n.id));
  const useArtboardBounds = selected.length === 1;
  const minX = useArtboardBounds ? artboard.padding : Math.min(...selected.map((n) => n.x));
  const maxX = useArtboardBounds
    ? artboard.width - artboard.padding
    : Math.max(...selected.map((n) => n.x + n.width));
  const minY = useArtboardBounds ? artboard.padding : Math.min(...selected.map((n) => n.y));
  const maxY = useArtboardBounds
    ? artboard.height - artboard.padding
    : Math.max(...selected.map((n) => n.y + n.height));
  const centerX = Math.round((minX + maxX) / 2);
  const centerY = Math.round((minY + maxY) / 2);

  return {
    ...artboard,
    nodes: artboard.nodes.map((n) => {
      if (!targetIds.has(n.id)) return n;
      switch (align) {
        case 'left':
          return { ...n, x: minX };
        case 'center':
          return { ...n, x: Math.max(0, Math.round(centerX - n.width / 2)) };
        case 'right':
          return { ...n, x: Math.max(0, maxX - n.width) };
        case 'top':
          return { ...n, y: minY };
        case 'middle':
          return { ...n, y: Math.max(0, Math.round(centerY - n.height / 2)) };
        case 'bottom':
          return { ...n, y: Math.max(0, maxY - n.height) };
      }
    }),
  };
}

export function distributeArtboardNodes(
  artboard: FrameArtboard,
  nodeIds: string[],
  mode: 'horizontal' | 'vertical' | 'tidy'
): FrameArtboard {
  const selected = artboard.nodes.filter((n) => nodeIds.includes(n.id) && !n.locked);
  if (selected.length < 2) return artboard;

  const updates = new Map<string, Partial<FrameNode>>();

  if (mode === 'tidy') {
    const sorted = [...selected].sort((a, b) => a.y - b.y || a.x - b.x);
    let cursorY = sorted[0].y;
    const baseX = sorted[0].x;
    for (const n of sorted) {
      updates.set(n.id, { x: baseX, y: cursorY });
      cursorY += n.height + artboard.gap;
    }
  } else if (mode === 'vertical') {
    const sorted = [...selected].sort((a, b) => a.y - b.y);
    if (sorted.length < 3) {
      const gap = artboard.gap;
      updates.set(sorted[1].id, { y: sorted[0].y + sorted[0].height + gap });
    } else {
      const firstTop = sorted[0].y;
      const lastBottom = sorted[sorted.length - 1].y + sorted[sorted.length - 1].height;
      const totalHeights = sorted.reduce((acc, n) => acc + n.height, 0);
      const stepGap = Math.max(4, Math.round((lastBottom - firstTop - totalHeights) / (sorted.length - 1)));
      let cy = firstTop;
      for (const n of sorted) {
        updates.set(n.id, { y: cy });
        cy += n.height + stepGap;
      }
    }
  } else {
    const sorted = [...selected].sort((a, b) => a.x - b.x);
    if (sorted.length < 3) {
      updates.set(sorted[1].id, { x: sorted[0].x + sorted[0].width + artboard.gap });
    } else {
      const firstLeft = sorted[0].x;
      const lastRight = sorted[sorted.length - 1].x + sorted[sorted.length - 1].width;
      const totalWidths = sorted.reduce((acc, n) => acc + n.width, 0);
      const stepGap = Math.max(4, Math.round((lastRight - firstLeft - totalWidths) / (sorted.length - 1)));
      let cx = firstLeft;
      for (const n of sorted) {
        updates.set(n.id, { x: cx });
        cx += n.width + stepGap;
      }
    }
  }

  return {
    ...artboard,
    nodes: artboard.nodes.map((n) => (updates.has(n.id) ? { ...n, ...updates.get(n.id) } : n)),
  };
}

export function groupArtboardNodes(artboard: FrameArtboard, nodeIds: string[]): FrameArtboard {
  if (nodeIds.length < 1) return artboard;
  const idSet = new Set(nodeIds);
  const groupId = `grp_${Date.now().toString(36)}`;
  return {
    ...artboard,
    nodes: artboard.nodes.map((n) => (idSet.has(n.id) ? { ...n, groupId } : n)),
  };
}

export function computeSmartAnimateMatches(
  fromAb: FrameArtboard,
  toAb: FrameArtboard
): Array<{ fromNode: FrameNode; toNode: FrameNode }> {
  const matches: Array<{ fromNode: FrameNode; toNode: FrameNode }> = [];
  for (const toNode of toAb.nodes) {
    const match =
      fromAb.nodes.find((fn) => fn.id === toNode.id) ||
      fromAb.nodes.find(
        (fn) =>
          fn.type === toNode.type &&
          fn.label.trim().toLowerCase() === toNode.label.trim().toLowerCase()
      );
    if (match) {
      matches.push({ fromNode: match, toNode });
    }
  }
  return matches;
}

export interface GeminiFrameScreenInput {
  name: string;
  nodes: {
    tempId?: string;
    type: FrameNodeType;
    label: string;
    sublabel?: string;
    variant?: FrameNode['variant'];
    items?: string[];
    height?: number;
    customHtml?: string;
    aiPrompt?: string;
  }[];
}

export function sanitizeCustomFrameHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  let clean = String(rawHtml);
  // Strip executable or embedded-document tags completely
  clean = clean.replace(/<(script|style|iframe|object|embed|applet|foreignObject|link|meta|base)\b[\s\S]*?<\/\1>/gi, '');
  clean = clean.replace(/<(script|style|iframe|object|embed|applet|foreignObject|link|meta|base)\b[^>]*\/?>/gi, '');
  // Strip inline event handlers (onclick=, onerror=, onload=, etc.)
  clean = clean.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Neutralize javascript: and data:text/html URIs
  clean = clean.replace(/(href|src|xlink:href|action|formaction)\s*=\s*(["'])\s*(?:javascript:|vbscript:|data:text\/html)[^"']*\2/gi, '$1="#"');
  clean = clean.replace(/(href|src|xlink:href|action|formaction)\s*=\s*(?:javascript:|vbscript:|data:text\/html)[^\s>]+/gi, '$1="#"');
  // Strip CSS expression() / url(javascript:...)
  clean = clean.replace(/expression\s*\([^)]*\)/gi, 'none');
  clean = clean.replace(/url\s*\(\s*['"]?\s*javascript:[^)]*\)/gi, 'none');
  return clean.trim();
}

export function interpolateFrameVariables(
  text: string | undefined,
  vars: Record<string, string | number | boolean>
): string {
  if (!text) return '';
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(vars, key)) {
      return String(vars[key]);
    }
    return match;
  });
}

function parseHexToRgb(hex: string): [number, number, number] | null {
  const m = hex.trim().match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (!m) return null;
  const raw = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  return [
    parseInt(raw.slice(0, 2), 16),
    parseInt(raw.slice(2, 4), 16),
    parseInt(raw.slice(4, 6), 16),
  ];
}

function colorDistanceSq(a: [number, number, number], b: [number, number, number]): number {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
}

export function snapHexColorsToTokens(state: FrameState): {
  state: FrameState;
  snappedCount: number;
} {
  const palette = resolveActiveTokenPalette(state.tokens);
  const candidates = [
    palette.surface,
    palette.surfaceAlt,
    palette.textPrimary,
    palette.textMuted,
    palette.border,
    palette.accent,
    palette.accentText,
  ]
    .map((hex) => ({ hex, rgb: parseHexToRgb(hex) }))
    .filter((c): c is { hex: string; rgb: [number, number, number] } => Boolean(c.rgb));
  const candidateSet = new Set(candidates.map((c) => c.hex.toLowerCase()));

  const nearest = (hex?: string): string | undefined => {
    if (!hex) return hex;
    if (candidateSet.has(hex.toLowerCase())) return hex;
    const rgb = parseHexToRgb(hex);
    if (!rgb || candidates.length === 0) return hex;
    let best = candidates[0];
    let bestDist = colorDistanceSq(rgb, best.rgb);
    for (let i = 1; i < candidates.length; i++) {
      const d = colorDistanceSq(rgb, candidates[i].rgb);
      if (d < bestDist) {
        bestDist = d;
        best = candidates[i];
      }
    }
    return best.hex;
  };

  let snappedCount = 0;
  const artboards = state.artboards.map((ab) => ({
    ...ab,
    nodes: ab.nodes.map((n) => {
      const nextFill = nearest(n.fill);
      const nextText = nearest(n.textColor);
      const nextStroke = nearest(n.strokeColor);
      if (nextFill !== n.fill) snappedCount++;
      if (nextText !== n.textColor) snappedCount++;
      if (nextStroke !== n.strokeColor) snappedCount++;
      if (nextFill === n.fill && nextText === n.textColor && nextStroke === n.strokeColor) {
        return n;
      }
      return {
        ...n,
        ...(n.fill ? { fill: nextFill } : {}),
        ...(n.textColor ? { textColor: nextText } : {}),
        ...(n.strokeColor ? { strokeColor: nextStroke } : {}),
      };
    }),
  }));
  return { state: { ...state, artboards }, snappedCount };
}

export function arrangeArtboardsGrid(artboards: FrameArtboard[]): FrameArtboard[] {
  if (artboards.length === 0) return artboards;
  const colCount = artboards.length <= 3 ? artboards.length : artboards.length <= 6 ? 3 : 4;
  const gapX = 64;
  const gapY = 80;
  const startX = 48;
  const startY = 40;
  const placed: FrameArtboard[] = [];
  let rowY = startY;
  let rowMaxH = 0;
  let cursorX = startX;

  artboards.forEach((ab, idx) => {
    const col = idx % colCount;
    if (col === 0 && idx > 0) {
      rowY += rowMaxH + gapY;
      rowMaxH = 0;
      cursorX = startX;
    }
    placed.push({ ...ab, x: cursorX, y: rowY });
    cursorX += ab.width + gapX;
    rowMaxH = Math.max(rowMaxH, ab.height);
  });
  return placed;
}

export function duplicateArtboardResponsivePair(
  source: FrameArtboard,
  existingArtboards: FrameArtboard[]
): FrameArtboard {
  const targetPreset: DevicePresetId = source.preset === 'desktop' ? 'mobile' : 'desktop';
  const ts = Date.now().toString(36);
  const cloned: FrameArtboard = {
    ...source,
    id: `ab_pair_${ts}`,
    name: `${source.name.replace(/\s*\((Desktop|Mobile|Tablet)\)$/i, '')} (${
      targetPreset === 'desktop' ? 'Desktop' : 'Mobile'
    })`,
    x: source.x + source.width + 64,
    y: source.y,
    isStartScreen: false,
    baselineSnapshot: undefined,
    nodes: source.nodes.map((n, i) => ({
      ...n,
      id: `fn_pair_${ts}_${i}`,
      items: n.items ? [...n.items] : undefined,
    })),
  };
  const reflowed = reflowArtboardToPreset(cloned, targetPreset, existingArtboards);
  const maxRight = existingArtboards.reduce((m, ab) => Math.max(m, ab.x + ab.width), 0);
  return {
    ...reflowed,
    x: Math.max(cloned.x, maxRight + 64),
  };
}

export function exportTokensToTailwindV4Theme(tokens: FrameDesignTokens): string {
  const p = resolveActiveTokenPalette(tokens);
  const modeName = tokens.activeMode || tokens.previewMode || 'light';
  return [
    `/* Calque Frame Design Tokens — ${modeName} mode (Tailwind v4) */`,
    '@theme {',
    `  --color-frame-surface: ${p.surface};`,
    `  --color-frame-surface-alt: ${p.surfaceAlt};`,
    `  --color-frame-ink: ${p.textPrimary};`,
    `  --color-frame-ink-muted: ${p.textMuted};`,
    `  --color-frame-border: ${p.border};`,
    `  --color-frame-accent: ${p.accent};`,
    `  --color-frame-accent-text: ${p.accentText};`,
    `  --radius-frame: ${tokens.radiusScale}px;`,
    `  --spacing-frame-unit: ${tokens.spacingUnit}px;`,
    '}',
  ].join('\n');
}

export function extractWorkspaceContextForFrame(allScenes: SceneDocument[]): string {
  const parts: string[] = [];
  allScenes
    .filter((s) => !s.isTrashed)
    .slice(0, 12)
    .forEach((s) => {
      const sd = s.studioData as Record<string, unknown> | undefined;
      if (sd?.schema && typeof sd.schema === 'object') {
        const schemaObj = sd.schema as { tables?: Array<{ name?: string; fields?: Array<{ name?: string }> }> };
        if (Array.isArray(schemaObj.tables) && schemaObj.tables.length > 0) {
          const tableSummary = schemaObj.tables
            .slice(0, 6)
            .map((t) => `${t.name}(${(t.fields || []).slice(0, 4).map((f) => f.name).join(',')})`)
            .join(', ');
          parts.push(`Schema "${s.title}": ${tableSummary}`);
        }
      }
      if (sd?.flow && typeof sd.flow === 'object') {
        const flowObj = sd.flow as { nodes?: Array<{ label?: string }> };
        if (Array.isArray(flowObj.nodes) && flowObj.nodes.length > 0) {
          parts.push(
            `Flow "${s.title}": ${flowObj.nodes
              .slice(0, 6)
              .map((n) => n.label)
              .filter(Boolean)
              .join(' -> ')}`
          );
        }
      }
      if (sd?.plan && typeof sd.plan === 'object') {
        const planObj = sd.plan as { items?: Array<{ title?: string }> };
        if (Array.isArray(planObj.items) && planObj.items.length > 0) {
          parts.push(
            `Plan "${s.title}": ${planObj.items
              .slice(0, 5)
              .map((i) => i.title)
              .filter(Boolean)
              .join('; ')}`
          );
        }
      }
    });
  return parts.join('\n').slice(0, 1800);
}

export interface FrameAiEditPatch {
  summary: string;
  targetArtboardId?: string;
  addNodes?: Array<{
    type: FrameNodeType;
    label: string;
    sublabel?: string;
    variant?: FrameNode['variant'];
    items?: string[];
    height?: number;
    customHtml?: string;
    aiPrompt?: string;
  }>;
  updateNodes?: Array<{
    id: string;
    type?: FrameNodeType;
    label?: string;
    sublabel?: string;
    variant?: FrameNode['variant'];
    items?: string[];
    height?: number;
    customHtml?: string;
    aiPrompt?: string;
    fill?: string;
    textColor?: string;
  }>;
  removeNodeIds?: string[];
  addArtboards?: GeminiFrameScreenInput[];
  updateTokens?: {
    accentSwatch?: string;
    radiusScale?: 4 | 10 | 16;
    activeMode?: FrameTokenModeId;
    modes?: Partial<Record<FrameTokenModeId, FrameTokenPalette>>;
  };
}

export interface FrameAiPatchResult {
  state: FrameState;
  summary: string;
  delta: {
    addedNodes: number;
    updatedNodes: number;
    removedNodes: number;
    addedArtboards: number;
    updatedTokens: boolean;
  };
}

export function applyFrameAiEditPatch(
  state: FrameState,
  patch: FrameAiEditPatch,
  fallbackArtboardId?: string | null
): FrameAiPatchResult {
  const ts = Date.now().toString(36);
  const targetId =
    (patch.targetArtboardId && state.artboards.some((a) => a.id === patch.targetArtboardId)
      ? patch.targetArtboardId
      : fallbackArtboardId) ||
    state.artboards[0]?.id ||
    null;

  const validTypes = new Set<FrameNodeType>(UI_COMPONENT_KIT.map((k) => k.type));
  const removeSet = new Set(patch.removeNodeIds || []);
  const updateMap = new Map((patch.updateNodes || []).map((u) => [u.id, u]));

  let addedNodes = 0;
  let updatedNodes = 0;
  let removedNodes = 0;

  let artboards = state.artboards.map((ab) => {
    let nodes = ab.nodes.filter((n) => {
      if (removeSet.has(n.id)) {
        removedNodes++;
        return false;
      }
      return true;
    });

    nodes = nodes.map((n) => {
      const u = updateMap.get(n.id);
      if (!u) return n;
      updatedNodes++;
      const nextType = u.type && validTypes.has(u.type) ? u.type : n.type;
      return {
        ...n,
        type: nextType,
        ...(u.label !== undefined ? { label: String(u.label).slice(0, 120) } : {}),
        ...(u.sublabel !== undefined ? { sublabel: String(u.sublabel).slice(0, 220) } : {}),
        ...(u.variant ? { variant: u.variant } : {}),
        ...(Array.isArray(u.items) ? { items: u.items.slice(0, 8).map(String) } : {}),
        ...(u.height && u.height >= 28 ? { height: Math.min(720, Math.round(u.height)) } : {}),
        ...(u.customHtml !== undefined ? { customHtml: sanitizeCustomFrameHtml(u.customHtml) } : {}),
        ...(u.aiPrompt !== undefined ? { aiPrompt: String(u.aiPrompt).slice(0, 400) } : {}),
        ...(u.fill !== undefined ? { fill: u.fill } : {}),
        ...(u.textColor !== undefined ? { textColor: u.textColor } : {}),
      };
    });

    if (ab.id === targetId && Array.isArray(patch.addNodes) && patch.addNodes.length > 0) {
      const specPad = ab.padding || 20;
      const created: FrameNode[] = patch.addNodes.slice(0, 12).map((nd, idx) => {
        const safeType: FrameNodeType = validTypes.has(nd.type) ? nd.type : 'card';
        const kit = UI_COMPONENT_KIT.find((k) => k.type === safeType) || UI_COMPONENT_KIT[0];
        addedNodes++;
        return {
          id: `fn_cp_${ts}_${idx}`,
          type: safeType,
          label: String(nd.label || kit.defaultLabel).slice(0, 120),
          sublabel: nd.sublabel ? String(nd.sublabel).slice(0, 220) : undefined,
          x: specPad,
          y: specPad,
          width: Math.max(120, ab.width - specPad * 2),
          height:
            nd.height && nd.height >= 28
              ? Math.min(720, Math.round(nd.height))
              : kit.defaultHeight,
          variant: nd.variant || kit.defaultVariant,
          radius: state.tokens.radiusScale,
          padding: 14,
          fontSize: safeType === 'hero' ? 18 : safeType === 'metric' ? 22 : 13,
          fontWeight: safeType === 'hero' || safeType === 'button' ? 'semibold' : 'medium',
          items: Array.isArray(nd.items) ? nd.items.slice(0, 8).map(String) : undefined,
          ...(nd.customHtml ? { customHtml: sanitizeCustomFrameHtml(nd.customHtml) } : {}),
          ...(nd.aiPrompt ? { aiPrompt: String(nd.aiPrompt).slice(0, 400) } : {}),
        };
      });
      nodes = [...nodes, ...created];
    }

    const updatedAb = { ...ab, nodes };
    return updatedAb.layoutMode !== 'free' && (addedNodes > 0 || removedNodes > 0 || updatedNodes > 0)
      ? applyLayoutToArtboard(updatedAb)
      : updatedAb;
  });

  let edges = state.edges.filter((e) => !removeSet.has(e.sourceNodeId));
  let addedArtboards = 0;

  if (Array.isArray(patch.addArtboards) && patch.addArtboards.length > 0) {
    const targetPreset =
      artboards.find((a) => a.id === targetId)?.preset || artboards[0]?.preset || 'mobile';
    const built = buildArtboardsFromGeminiPayload(patch.addArtboards, artboards, targetPreset);
    artboards = [...artboards, ...built.artboards];
    edges = [...edges, ...built.edges];
    addedArtboards = built.artboards.length;
  }

  let tokens = state.tokens;
  let updatedTokens = false;
  if (patch.updateTokens) {
    updatedTokens = true;
    const baseModes = state.tokens.modes || {
      light: { ...DEFAULT_TOKEN_MODES.light },
      dark: { ...DEFAULT_TOKEN_MODES.dark },
      'high-contrast': { ...DEFAULT_TOKEN_MODES['high-contrast'] },
      'warm-editorial': { ...DEFAULT_TOKEN_MODES['warm-editorial'] },
    };
    const nextModes = { ...baseModes };
    if (patch.updateTokens.modes) {
      (['light', 'dark', 'high-contrast', 'warm-editorial'] as FrameTokenModeId[]).forEach((m) => {
        if (patch.updateTokens?.modes?.[m]) {
          nextModes[m] = { ...baseModes[m], ...patch.updateTokens.modes[m] };
        }
      });
    }
    const nextActiveMode = patch.updateTokens.activeMode || state.tokens.activeMode || 'light';
    tokens = {
      ...state.tokens,
      activeMode: nextActiveMode,
      previewMode: nextActiveMode === 'dark' ? 'dark' : 'light',
      ...(patch.updateTokens.radiusScale ? { radiusScale: patch.updateTokens.radiusScale } : {}),
      ...(patch.updateTokens.accentSwatch ? { accentSwatch: patch.updateTokens.accentSwatch } : {}),
      modes: nextModes,
    };
  }

  return {
    state: {
      ...state,
      artboards,
      edges,
      tokens,
    },
    summary: patch.summary || 'Applied AI Frame edits.',
    delta: {
      addedNodes,
      updatedNodes,
      removedNodes,
      addedArtboards,
      updatedTokens,
    },
  };
}

export function buildArtboardsFromGeminiPayload(
  screens: GeminiFrameScreenInput[],
  existingArtboards: FrameArtboard[],
  preset: DevicePresetId = 'mobile'
): { artboards: FrameArtboard[]; edges: PrototypeEdge[] } {
  const spec = DEVICE_PRESETS[preset];
  const padding = preset === 'mobile' ? 20 : 28;
  const gap = 14;
  const startX = existingArtboards.reduce((m, ab) => Math.max(m, ab.x + ab.width), 0) + 64;
  const ts = Date.now().toString(36);
  const validTypes = new Set<FrameNodeType>(UI_COMPONENT_KIT.map((k) => k.type));

  const artboards: FrameArtboard[] = screens.slice(0, 6).map((scr, sIdx) => {
    const abId = `ab_gai_${ts}_${sIdx + 1}`;
    const rawNodes: FrameNode[] = (scr.nodes || []).slice(0, 16).map((nd, nIdx) => {
      const safeType: FrameNodeType = validTypes.has(nd.type) ? nd.type : 'card';
      const kit = UI_COMPONENT_KIT.find((k) => k.type === safeType) || UI_COMPONENT_KIT[0];
      return {
        id: `fn_gai_${ts}_${sIdx}_${nIdx}`,
        type: safeType,
        label: String(nd.label || kit.defaultLabel).slice(0, 120),
        sublabel: nd.sublabel ? String(nd.sublabel).slice(0, 220) : undefined,
        x: padding,
        y: padding,
        width: spec.width - padding * 2,
        height:
          nd.height && nd.height >= 28 ? Math.min(720, Math.round(nd.height)) : kit.defaultHeight,
        variant:
          nd.variant === 'primary' ||
          nd.variant === 'secondary' ||
          nd.variant === 'surface' ||
          nd.variant === 'pastel'
            ? nd.variant
            : kit.defaultVariant,
        fill: nd.variant === 'pastel' ? '#d8e6f8' : undefined,
        radius: 10,
        padding: 14,
        fontSize: safeType === 'hero' ? 18 : safeType === 'metric' ? 22 : 13,
        fontWeight: safeType === 'hero' || safeType === 'button' ? 'semibold' : 'medium',
        items: Array.isArray(nd.items) ? nd.items.slice(0, 8).map(String) : undefined,
        ...(nd.customHtml ? { customHtml: sanitizeCustomFrameHtml(nd.customHtml) } : {}),
        ...(nd.aiPrompt ? { aiPrompt: String(nd.aiPrompt).slice(0, 400) } : {}),
      };
    });

    const baseAb: FrameArtboard = {
      id: abId,
      name: String(scr.name || `Screen ${sIdx + 1}`).slice(0, 48),
      preset,
      x: startX + sIdx * (spec.width + 64),
      y: 40,
      width: spec.width,
      height: spec.height,
      layoutMode: 'auto-vertical',
      gap,
      padding,
      devStatus: 'draft',
      nodes: rawNodes,
    };
    return applyLayoutToArtboard(baseAb);
  });

  const edges: PrototypeEdge[] = [];
  for (let i = 0; i < artboards.length - 1; i++) {
    const src = artboards[i];
    const dst = artboards[i + 1];
    const primaryBtn =
      src.nodes.find((n) => n.type === 'button' && n.variant === 'primary') ||
      src.nodes.find((n) => n.type === 'button') ||
      src.nodes[src.nodes.length - 1];
    if (primaryBtn) {
      edges.push({
        id: `pe_gai_${ts}_${i + 1}`,
        sourceArtboardId: src.id,
        sourceNodeId: primaryBtn.id,
        targetArtboardId: dst.id,
        trigger: 'click',
        transition: 'slide-left',
        actionType: 'navigate',
      });
    }
  }
  return { artboards, edges };
}

