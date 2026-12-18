import {
  ArchitectureIconKey,
  ArrowRouting,
  ArrowheadType,
  CanvasGridStyle,
  ExcalidrawElement,
  FillStyle,
  ShapeVariant,
  StrokeStyle,
} from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';

export interface QuickStylePreset {
  id: string;
  label: string;
  role: string;
  fill: string;
  stroke: string;
  textColor: string;
  darkFill: string;
  darkStroke: string;
  darkTextColor: string;
}

/**
 * Curated 8-Color Harmonious Diagram Palette
 * Soft-fill + crisp-stroke + readable text pairs designed for Studio Paper & Obsidian Studio.
 */
export const QUICK_STYLE_PRESETS: QuickStylePreset[] = [
  {
    id: 'slate',
    label: 'Slate',
    role: 'Neutral',
    fill: '#FFFFFF',
    stroke: '#334155',
    textColor: '#0F172A',
    darkFill: '#1E293B',
    darkStroke: '#94A3B8',
    darkTextColor: '#F1F5F9',
  },
  {
    id: 'indigo',
    label: 'Indigo',
    role: 'Core Service',
    fill: '#EEF2FF',
    stroke: '#4F46E5',
    textColor: '#312E81',
    darkFill: '#1E1B4B',
    darkStroke: '#818CF8',
    darkTextColor: '#E0E7FF',
  },
  {
    id: 'sky',
    label: 'Sky',
    role: 'Client / Edge',
    fill: '#E0F2FE',
    stroke: '#0284C7',
    textColor: '#0C4A6E',
    darkFill: '#0C2D48',
    darkStroke: '#38BDF8',
    darkTextColor: '#E0F2FE',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    role: 'Database',
    fill: '#D1FAE5',
    stroke: '#059669',
    textColor: '#064E3B',
    darkFill: '#063729',
    darkStroke: '#34D399',
    darkTextColor: '#D1FAE5',
  },
  {
    id: 'amber',
    label: 'Amber',
    role: 'Queue / Cache',
    fill: '#FEF3C7',
    stroke: '#D97706',
    textColor: '#78350F',
    darkFill: '#3F2305',
    darkStroke: '#FBBF24',
    darkTextColor: '#FEF3C7',
  },
  {
    id: 'rose',
    label: 'Rose',
    role: 'Alert / Gate',
    fill: '#FFE4E6',
    stroke: '#E11D48',
    textColor: '#881337',
    darkFill: '#420F1D',
    darkStroke: '#FB7185',
    darkTextColor: '#FFE4E6',
  },
  {
    id: 'violet',
    label: 'Violet',
    role: 'AI / Event',
    fill: '#F3E8FF',
    stroke: '#7C3AED',
    textColor: '#4C1D95',
    darkFill: '#2E1065',
    darkStroke: '#A78BFA',
    darkTextColor: '#F3E8FF',
  },
  {
    id: 'sticky',
    label: 'Sticky',
    role: 'Note',
    fill: '#FEF08A',
    stroke: '#EAB308',
    textColor: '#713F12',
    darkFill: '#423306',
    darkStroke: '#FACC15',
    darkTextColor: '#FEF9C3',
  },
];

/**
 * Tactile 4x3 (12-dot) tldraw-inspired Color Dot Swatches
 */
export const COLOR_DOT_STROKES: { hex: string; label: string }[] = [
  { hex: '#0F172A', label: 'Ink Slate' },
  { hex: '#475569', label: 'Cool Gray' },
  { hex: '#4F46E5', label: 'Electric Indigo' },
  { hex: '#7C3AED', label: 'Violet' },
  { hex: '#0284C7', label: 'Sky Blue' },
  { hex: '#0891B2', label: 'Cyan' },
  { hex: '#059669', label: 'Emerald' },
  { hex: '#65A30D', label: 'Lime' },
  { hex: '#D97706', label: 'Amber' },
  { hex: '#EA580C', label: 'Orange' },
  { hex: '#E11D48', label: 'Rose' },
  { hex: '#DB2777', label: 'Pink' },
];

export const COLOR_DOT_FILLS: { hex: string; label: string }[] = [
  { hex: 'transparent', label: 'No Fill' },
  { hex: '#FFFFFF', label: 'Pure White' },
  { hex: '#F1F5F9', label: 'Soft Slate' },
  { hex: '#EEF2FF', label: 'Soft Indigo' },
  { hex: '#F3E8FF', label: 'Soft Violet' },
  { hex: '#E0F2FE', label: 'Soft Sky' },
  { hex: '#CFFAFE', label: 'Soft Cyan' },
  { hex: '#D1FAE5', label: 'Soft Emerald' },
  { hex: '#ECFCCB', label: 'Soft Lime' },
  { hex: '#FEF3C7', label: 'Soft Amber' },
  { hex: '#FFE4E6', label: 'Soft Rose' },
  { hex: '#FEF08A', label: 'Sticky Yellow' },
];

export interface CanvasTintOption {
  id: string;
  label: string;
  bg: string;
  theme: 'light' | 'dark';
  defaultGrid: CanvasGridStyle;
}

export const CANVAS_TINT_OPTIONS: CanvasTintOption[] = [
  { id: 'studio-paper', label: 'Studio Paper', bg: '#F7F8FA', theme: 'light', defaultGrid: 'dots' },
  { id: 'warm-paper', label: 'Warm Paper', bg: '#FAF8F5', theme: 'light', defaultGrid: 'dots' },
  { id: 'blueprint', label: 'Blueprint', bg: '#F0F6FF', theme: 'light', defaultGrid: 'grid' },
  { id: 'pure-white', label: 'Pure White', bg: '#FFFFFF', theme: 'light', defaultGrid: 'dots' },
  { id: 'obsidian', label: 'Obsidian', bg: '#0D1017', theme: 'dark', defaultGrid: 'dots' },
  { id: 'midnight', label: 'Midnight Grid', bg: '#111827', theme: 'dark', defaultGrid: 'grid' },
];

export interface BasicShapeCatalogItem {
  id: string;
  label: string;
  keywords: string;
  type: ExcalidrawElement['type'];
  shapeVariant?: ShapeVariant;
  borderRadius?: number;
  width: number;
  height: number;
  defaultText: string;
  presetId: string;
}

export const BASIC_FLOWCHART_SHAPES: BasicShapeCatalogItem[] = [
  {
    id: 'process-box',
    label: 'Process Box',
    keywords: 'rectangle box step node card process',
    type: 'rectangle',
    borderRadius: 12,
    width: 176,
    height: 76,
    defaultText: 'Process Step',
    presetId: 'indigo',
  },
  {
    id: 'rounded-pill',
    label: 'Rounded Pill',
    keywords: 'start end terminal pill stadium oval',
    type: 'rectangle',
    borderRadius: 999,
    width: 164,
    height: 58,
    defaultText: 'Start / End',
    presetId: 'emerald',
  },
  {
    id: 'decision-diamond',
    label: 'Decision Diamond',
    keywords: 'diamond branch condition if gate decision',
    type: 'diamond',
    width: 156,
    height: 108,
    defaultText: 'Valid?',
    presetId: 'amber',
  },
  {
    id: 'database-cylinder',
    label: 'Database Cylinder',
    keywords: 'db database storage sql cylinder postgres',
    type: 'rectangle',
    shapeVariant: 'cylinder',
    width: 152,
    height: 92,
    defaultText: 'Database',
    presetId: 'emerald',
  },
  {
    id: 'document-card',
    label: 'Document',
    keywords: 'doc file report payload artifact',
    type: 'rectangle',
    shapeVariant: 'document',
    width: 160,
    height: 88,
    defaultText: 'Spec Doc',
    presetId: 'slate',
  },
  {
    id: 'parallelogram-io',
    label: 'Parallelogram I/O',
    keywords: 'input output io data stream parallelogram',
    type: 'rectangle',
    shapeVariant: 'parallelogram',
    width: 172,
    height: 74,
    defaultText: 'Input / Output',
    presetId: 'sky',
  },
  {
    id: 'cloud-node',
    label: 'Cloud',
    keywords: 'cloud internet aws gcp azure network',
    type: 'rectangle',
    shapeVariant: 'cloud',
    width: 176,
    height: 96,
    defaultText: 'Cloud Region',
    presetId: 'sky',
  },
  {
    id: 'sticky-note',
    label: 'Sticky Note',
    keywords: 'sticky note comment retro postit yellow',
    type: 'sticky',
    width: 196,
    height: 140,
    defaultText: 'Key note or action item',
    presetId: 'sticky',
  },
  {
    id: 'container-frame',
    label: 'Container Frame',
    keywords: 'frame slide boundary group vpc section',
    type: 'frame',
    width: 560,
    height: 360,
    defaultText: 'Section Frame',
    presetId: 'slate',
  },
];

export interface ConnectorCatalogItem {
  id: string;
  label: string;
  subtitle: string;
  keywords: string;
  routing: ArrowRouting;
  startArrowhead: ArrowheadType;
  endArrowhead: ArrowheadType;
  strokeStyle: StrokeStyle;
  animatedFlow?: boolean;
  strokeColor: string;
}

export const CONNECTOR_CATALOG_ITEMS: ConnectorCatalogItem[] = [
  {
    id: 'conn-elbow',
    label: 'Elbow Connector',
    subtitle: 'Orthogonal 90°',
    keywords: 'elbow orthogonal right angle arrow connector',
    routing: 'elbow',
    startArrowhead: null,
    endArrowhead: 'arrow',
    strokeStyle: 'solid',
    strokeColor: '#334155',
  },
  {
    id: 'conn-curved',
    label: 'Curved Bezier',
    subtitle: 'Smooth organic arc',
    keywords: 'curved bezier smooth arc connector',
    routing: 'curved',
    startArrowhead: null,
    endArrowhead: 'arrow',
    strokeStyle: 'solid',
    strokeColor: '#4F46E5',
  },
  {
    id: 'conn-straight',
    label: 'Straight Arrow',
    subtitle: 'Direct point-to-point',
    keywords: 'straight direct line arrow',
    routing: 'straight',
    startArrowhead: null,
    endArrowhead: 'arrow',
    strokeStyle: 'solid',
    strokeColor: '#334155',
  },
  {
    id: 'conn-bidirectional',
    label: '2-Way Sync',
    subtitle: 'Bidirectional arrows',
    keywords: 'bidirectional two way 2-way sync duplex',
    routing: 'elbow',
    startArrowhead: 'arrow',
    endArrowhead: 'arrow',
    strokeStyle: 'solid',
    strokeColor: '#0284C7',
  },
  {
    id: 'conn-animated-flow',
    label: 'Animated Flow',
    subtitle: 'Live data stream pulse',
    keywords: 'animated flow stream pulse dashed telemetry',
    routing: 'elbow',
    startArrowhead: null,
    endArrowhead: 'triangle',
    strokeStyle: 'dashed',
    animatedFlow: true,
    strokeColor: '#4F46E5',
  },
];

export interface ArchitectureCardCatalogItem {
  id: string;
  title: string;
  subtitle: string;
  keywords: string;
  iconKey: ArchitectureIconKey;
  presetId: string;
  shapeVariant?: ShapeVariant;
  width: number;
  height: number;
}

export const C4_CLOUD_CATALOG: ArchitectureCardCatalogItem[] = [
  {
    id: 'c4-web-app',
    title: 'Web App',
    subtitle: 'React · Next.js SPA',
    keywords: 'web app frontend browser client spa ui c4',
    iconKey: 'web',
    presetId: 'sky',
    width: 196,
    height: 82,
  },
  {
    id: 'c4-mobile-client',
    title: 'Mobile Client',
    subtitle: 'iOS · Android Native',
    keywords: 'mobile phone ios android app client',
    iconKey: 'mobile',
    presetId: 'sky',
    width: 196,
    height: 82,
  },
  {
    id: 'c4-api-gateway',
    title: 'API Gateway',
    subtitle: 'REST · GraphQL · Auth',
    keywords: 'api gateway ingress edge proxy auth waf',
    iconKey: 'gateway',
    presetId: 'indigo',
    width: 204,
    height: 84,
  },
  {
    id: 'c4-microservice',
    title: 'Microservice',
    subtitle: 'Go · Node · gRPC',
    keywords: 'microservice service container pod worker api backend',
    iconKey: 'service',
    presetId: 'indigo',
    width: 196,
    height: 82,
  },
  {
    id: 'c4-postgres',
    title: 'PostgreSQL DB',
    subtitle: 'Primary · Read Replicas',
    keywords: 'postgresql postgres database sql db rds storage',
    iconKey: 'postgres',
    presetId: 'emerald',
    width: 200,
    height: 84,
  },
  {
    id: 'c4-redis',
    title: 'Redis Cache',
    subtitle: 'In-Memory · Pub/Sub',
    keywords: 'redis cache memory kv session cluster',
    iconKey: 'redis',
    presetId: 'rose',
    width: 196,
    height: 82,
  },
  {
    id: 'c4-queue',
    title: 'Message Queue',
    subtitle: 'Kafka · SQS · Events',
    keywords: 'queue kafka sqs rabbitmq event bus broker stream',
    iconKey: 'queue',
    presetId: 'amber',
    width: 200,
    height: 82,
  },
  {
    id: 'c4-load-balancer',
    title: 'Load Balancer',
    subtitle: 'L7 Edge · TLS Routing',
    keywords: 'load balancer alb elb nginx envoy cdn',
    iconKey: 'balancer',
    presetId: 'sky',
    width: 198,
    height: 82,
  },
  {
    id: 'c4-serverless',
    title: 'Serverless Fn',
    subtitle: 'Lambda · Edge Worker',
    keywords: 'serverless lambda function cloudflare worker faas',
    iconKey: 'lambda',
    presetId: 'violet',
    width: 196,
    height: 82,
  },
  {
    id: 'c4-external',
    title: 'External System',
    subtitle: 'Stripe · OAuth · 3P API',
    keywords: 'external third party stripe saas partner webhook',
    iconKey: 'external',
    presetId: 'slate',
    width: 198,
    height: 82,
  },
  {
    id: 'c4-cdn-edge',
    title: 'CDN / Edge',
    subtitle: 'Cloudflare · Fastly · Cache',
    keywords: 'cdn edge cloudflare fastly cloudfront dns pop cache',
    iconKey: 'cdn',
    presetId: 'sky',
    width: 196,
    height: 82,
  },
  {
    id: 'c4-user-actor',
    title: 'User / Actor',
    subtitle: 'Customer · Admin Persona',
    keywords: 'user actor person customer stakeholder c4',
    iconKey: 'user',
    presetId: 'slate',
    width: 184,
    height: 80,
  },
];

export function getQuickStylePreset(presetId: string): QuickStylePreset {
  return QUICK_STYLE_PRESETS.find((p) => p.id === presetId) || QUICK_STYLE_PRESETS[0];
}

export function buildQuickStylePatch(
  preset: QuickStylePreset,
  theme: 'light' | 'dark'
): Partial<ExcalidrawElement> {
  const isDark = theme === 'dark';
  return {
    backgroundColor: isDark ? preset.darkFill : preset.fill,
    strokeColor: isDark ? preset.darkStroke : preset.stroke,
    textColor: isDark ? preset.darkTextColor : preset.textColor,
    fillStyle: 'solid' as FillStyle,
  };
}

export function createBasicLibraryElement(
  item: BasicShapeCatalogItem,
  center: { x: number; y: number },
  theme: 'light' | 'dark'
): ExcalidrawElement {
  const preset = getQuickStylePreset(item.presetId);
  const stylePatch = buildQuickStylePatch(preset, theme);
  const x = Math.round(center.x - item.width / 2);
  const y = Math.round(center.y - item.height / 2);

  if (item.type === 'frame') {
    return createExcalidrawElement({
      type: 'frame',
      x,
      y,
      width: item.width,
      height: item.height,
      frameName: item.defaultText,
      strokeColor: theme === 'dark' ? '#475569' : '#94A3B8',
      backgroundColor: 'transparent',
      roughness: 0,
    });
  }

  return createExcalidrawElement({
    type: item.type,
    x,
    y,
    width: item.width,
    height: item.height,
    text: item.defaultText,
    shapeVariant: item.shapeVariant,
    borderRadius: item.borderRadius ?? 12,
    strokeWidth: 2,
    roughness: 0,
    fontFamily: 2,
    fontSize: 15,
    shadow: item.type === 'sticky' ? 'lifted' : 'subtle',
    ...stylePatch,
  });
}

export function createArchitectureCardElement(
  item: ArchitectureCardCatalogItem,
  center: { x: number; y: number },
  theme: 'light' | 'dark'
): ExcalidrawElement {
  const preset = getQuickStylePreset(item.presetId);
  const stylePatch = buildQuickStylePatch(preset, theme);

  return createExcalidrawElement({
    type: 'rectangle',
    x: Math.round(center.x - item.width / 2),
    y: Math.round(center.y - item.height / 2),
    width: item.width,
    height: item.height,
    text: item.title,
    subtitle: item.subtitle,
    iconKey: item.iconKey,
    shapeVariant: item.shapeVariant,
    borderRadius: 12,
    strokeWidth: 2,
    roughness: 0,
    fontFamily: 2,
    fontSize: 14,
    fontWeight: 'bold',
    shadow: 'subtle',
    ...stylePatch,
  });
}

export function createConnectorPresetElement(
  item: ConnectorCatalogItem,
  center: { x: number; y: number },
  theme: 'light' | 'dark'
): ExcalidrawElement {
  const startX = Math.round(center.x - 100);
  const startY = Math.round(center.y);
  const stroke =
    theme === 'dark' && item.strokeColor === '#334155' ? '#94A3B8' : item.strokeColor;

  return createExcalidrawElement({
    type: 'arrow',
    x: startX,
    y: startY,
    width: 200,
    height: item.routing === 'elbow' ? 48 : 0,
    points: [
      { x: 0, y: 0 },
      { x: 200, y: item.routing === 'elbow' ? 48 : 0 },
    ],
    arrowRouting: item.routing,
    startArrowhead: item.startArrowhead,
    endArrowhead: item.endArrowhead,
    strokeStyle: item.strokeStyle,
    animatedFlow: Boolean(item.animatedFlow),
    strokeColor: stroke,
    strokeWidth: 2,
    roughness: 0,
  });
}

export interface ScratchpadItem {
  id: string;
  label: string;
  element: ExcalidrawElement;
  createdAt: number;
}

const SCRATCHPAD_STORAGE_KEY = 'velum_studio_scratchpad_v1';

export function loadScratchpadItems(): ScratchpadItem[] {
  try {
    const raw = localStorage.getItem(SCRATCHPAD_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ScratchpadItem =>
        Boolean(item && typeof item.id === 'string' && typeof item.label === 'string' && item.element)
    );
  } catch {
    return [];
  }
}

export function saveScratchpadItems(items: ScratchpadItem[]): void {
  try {
    localStorage.setItem(SCRATCHPAD_STORAGE_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {
    // ignore storage quota errors
  }
}

export const TEXT_SIZE_CHIPS = [
  { id: 'S', label: 'S', size: 13 },
  { id: 'M', label: 'M', size: 16 },
  { id: 'L', label: 'L', size: 22 },
  { id: 'XL', label: 'XL', size: 30 },
] as const;

export const CORNER_RADIUS_PRESETS = [
  { id: 'sharp', label: 'Sharp', radius: 0 },
  { id: 'rounded', label: 'Rounded', radius: 12 },
  { id: 'pill', label: 'Pill', radius: 999 },
] as const;

export const STROKE_WIDTH_PRESETS = [
  { id: 'thin', label: '1.5', width: 1.5 },
  { id: 'medium', label: '2.5', width: 2.5 },
  { id: 'thick', label: '4', width: 4 },
] as const;

export interface UnifiedCanvasNodeTokens {
  strokeWidth: number;
  radius: number;
  surface: string;
  headerSurface: string;
  rowAltSurface: string;
  border: string;
  borderSelected: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textMono: string;
  pillBg: string;
  pillBorder: string;
  badgeNeutralBg: string;
  badgeNeutralText: string;
  badgeAccentBg: string;
  badgeAccentText: string;
  badgeSuccessBg: string;
  badgeSuccessText: string;
  badgeWarningBg: string;
  badgeWarningText: string;
  badgeDangerBg: string;
  badgeDangerText: string;
}

export function getUnifiedCanvasNodeTokens(
  theme: 'light' | 'dark',
  mode: 'sketch' | 'workshop' | 'pro' = 'pro'
): UnifiedCanvasNodeTokens {
  const isDark = theme === 'dark';
  const modeAccent =
    mode === 'sketch'
      ? isDark
        ? '#c5b0f4'
        : '#4f46e5'
      : mode === 'workshop'
      ? isDark
        ? '#dceeb1'
        : '#4f46e5'
      : isDark
      ? '#818cf8'
      : '#4f46e5';

  if (isDark) {
    return {
      strokeWidth: 1,
      radius: 10,
      surface: '#141417',
      headerSurface: '#1b1b20',
      rowAltSurface: 'rgba(255, 255, 255, 0.025)',
      border: 'rgba(255, 255, 255, 0.12)',
      borderSelected: modeAccent,
      textPrimary: '#f4f4f5',
      textSecondary: '#d4d4d8',
      textMuted: '#8b8b95',
      textMono: '#a1a1aa',
      pillBg: '#1b1b20',
      pillBorder: 'rgba(255, 255, 255, 0.14)',
      badgeNeutralBg: 'rgba(255, 255, 255, 0.07)',
      badgeNeutralText: '#d4d4d8',
      badgeAccentBg: 'rgba(129, 140, 248, 0.16)',
      badgeAccentText: '#a5b4fc',
      badgeSuccessBg: 'rgba(34, 197, 94, 0.16)',
      badgeSuccessText: '#86efac',
      badgeWarningBg: 'rgba(251, 191, 36, 0.16)',
      badgeWarningText: '#fcd34d',
      badgeDangerBg: 'rgba(248, 113, 113, 0.16)',
      badgeDangerText: '#fca5a5',
    };
  }

  return {
    strokeWidth: 1,
    radius: 10,
    surface: '#ffffff',
    headerSurface: '#f6f7f9',
    rowAltSurface: 'rgba(15, 23, 42, 0.02)',
    border: 'rgba(15, 23, 42, 0.12)',
    borderSelected: modeAccent,
    textPrimary: '#0f172a',
    textSecondary: '#334155',
    textMuted: '#64748b',
    textMono: '#475569',
    pillBg: '#ffffff',
    pillBorder: 'rgba(15, 23, 42, 0.12)',
    badgeNeutralBg: '#f1f5f9',
    badgeNeutralText: '#334155',
    badgeAccentBg: '#eef2ff',
    badgeAccentText: '#4338ca',
    badgeSuccessBg: '#ecfdf5',
    badgeSuccessText: '#047857',
    badgeWarningBg: '#fffbeb',
    badgeWarningText: '#b45309',
    badgeDangerBg: '#fef2f2',
    badgeDangerText: '#dc2626',
  };
}

