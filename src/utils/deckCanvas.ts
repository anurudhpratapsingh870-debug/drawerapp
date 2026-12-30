import type { DeckChartData, DeckSlide, DeckState, DeckSlideTransition } from './deckEngine';

const swallowtailImg = '/deck-media/swallowtail.webp';
const poppyImg = '/deck-media/poppy.webp';
const petalImg = '/deck-media/petal.webp';

export const DECK_CANVAS_WIDTH = 1280;
export const DECK_CANVAS_HEIGHT = 720;

export type DeckFormatCategory = 'presentation' | 'print' | 'social' | 'video';

export interface DeckFormatPreset {
  id: string;
  label: string;
  shortLabel: string;
  category: DeckFormatCategory;
  width: number;
  height: number;
  ratioLabel: string;
}

export const DECK_FORMAT_PRESETS: DeckFormatPreset[] = [
  { id: 'presentation-16x9', label: 'Presentation (16:9)', shortLabel: '16:9 Deck', category: 'presentation', width: 1280, height: 720, ratioLabel: '16:9' },
  { id: 'poster-a3', label: 'Exhibition Poster (A3)', shortLabel: 'A3 Poster', category: 'print', width: 1080, height: 1528, ratioLabel: '1:1.41' },
  { id: 'flyer-portrait', label: 'Flyer (Portrait)', shortLabel: 'Flyer', category: 'print', width: 1080, height: 1400, ratioLabel: '3:4' },
  { id: 'instagram-post', label: 'Instagram Post (1:1)', shortLabel: 'Square 1:1', category: 'social', width: 1080, height: 1080, ratioLabel: '1:1' },
  { id: 'carousel-4x5', label: 'Carousel Post (4:5)', shortLabel: 'Carousel 4:5', category: 'social', width: 1080, height: 1350, ratioLabel: '4:5' },
  { id: 'story-reel', label: 'Story / Reel (9:16)', shortLabel: 'Reel 9:16', category: 'video', width: 1080, height: 1920, ratioLabel: '9:16' },
  { id: 'social-banner', label: 'Social Header Banner', shortLabel: 'Banner', category: 'social', width: 1500, height: 500, ratioLabel: '3:1' },
  { id: 'youtube-thumb', label: 'YouTube Thumbnail', shortLabel: 'YT Thumb', category: 'video', width: 1280, height: 720, ratioLabel: '16:9' },
];

export function getDeckCanvasSize(state?: Pick<DeckState, 'canvasWidth' | 'canvasHeight'>): { width: number; height: number } {
  const width = Math.max(200, Math.round(state?.canvasWidth || DECK_CANVAS_WIDTH));
  const height = Math.max(200, Math.round(state?.canvasHeight || DECK_CANVAS_HEIGHT));
  return { width, height };
}

export type DeckElementKind = 'text' | 'shape' | 'image' | 'video' | 'chart' | 'table' | 'link' | 'portal' | 'qr' | 'icon';
export type DeckShapeType =
  | 'rect'
  | 'rounded'
  | 'circle'
  | 'triangle'
  | 'diamond'
  | 'star'
  | 'arch'
  | 'badge'
  | 'bubble'
  | 'pill'
  | 'line'
  | 'arrow'
  | 'divider';
export type DeckFontFamily = string;
export type DeckEnterAnimation = 'none' | 'fade' | 'rise' | 'pop' | 'scale' | 'slide-left' | 'slide-right' | 'blur-in' | 'typewriter';
export type DeckEmphasisAnimation = 'none' | 'pulse' | 'float' | 'ken-burns' | 'spin' | 'wiggle';
export type DeckExitAnimation = 'none' | 'fade' | 'sink' | 'scale-out' | 'slide-out';
export type DeckTransitionEase = 'out' | 'in-out' | 'linear' | 'crisp';
export type DeckBlendMode = 'normal' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten';
export type DeckImageMask = 'none' | 'rounded' | 'circle' | 'arch' | 'diamond' | 'pill';

export interface DeckPositionKeyframe {
  timeSec: number;
  offsetX: number;
  offsetY: number;
  easing: 'linear' | 'smooth' | 'out' | 'hold';
}

export interface DeckElementGradient {
  from: string;
  to: string;
  angle: number;
}

export interface DeckElementLink {
  type: 'url' | 'slide' | 'board';
  target: string;
  label?: string;
  openInNewTab?: boolean;
}

export interface DeckElementAnimation {
  enter: DeckEnterAnimation;
  emphasis?: DeckEmphasisAnimation;
  exit?: DeckExitAnimation;
  trigger?: 'on-click' | 'with-previous' | 'after-previous';
  order: number;
  durationMs: number;
  delayMs: number;
  startSec?: number;
  endSec?: number;
}

export interface DeckImageFilters {
  brightness?: number; // 0..200 (default 100)
  contrast?: number;   // 0..200 (default 100)
  saturation?: number; // 0..200 (default 100)
  blur?: number;       // 0..24 px (default 0)
  grayscale?: number;  // 0..100 (default 0)
  sepia?: number;      // 0..100 (default 0)
  hueRotate?: number;  // 0..360 deg (default 0)
}

export interface DeckTextEffects {
  shadow?: boolean;
  shadowColor?: string;
  curve?: number; // -100..100 SVG textPath arc intensity
  lift?: boolean;
  hollow?: boolean;
  echo?: boolean;
  glow?: boolean;
  glowColor?: string;
  outlineWidth?: number;
  outlineColor?: string;
  textGradient?: DeckElementGradient | null;
  uppercase?: boolean;
}

export const PHOTO_FILTER_PRESETS: { id: string; label: string; filters: DeckImageFilters }[] = [
  { id: 'none', label: 'Original', filters: { brightness: 100, contrast: 100, saturation: 100, blur: 0, grayscale: 0, sepia: 0, hueRotate: 0 } },
  { id: 'editorial', label: 'Editorial', filters: { brightness: 104, contrast: 112, saturation: 110, sepia: 8, grayscale: 0, blur: 0, hueRotate: 0 } },
  { id: 'mono', label: 'Noir B&W', filters: { brightness: 105, contrast: 122, saturation: 0, grayscale: 100, sepia: 0, blur: 0, hueRotate: 0 } },
  { id: 'warm', label: 'Golden', filters: { brightness: 106, contrast: 108, saturation: 124, sepia: 28, grayscale: 0, blur: 0, hueRotate: 0 } },
  { id: 'cool', label: 'Nordic', filters: { brightness: 104, contrast: 106, saturation: 86, sepia: 0, grayscale: 0, blur: 0, hueRotate: 190 } },
  { id: 'fade', label: 'Matte', filters: { brightness: 110, contrast: 88, saturation: 78, sepia: 12, grayscale: 0, blur: 0, hueRotate: 0 } },
];

export function compileDeckImageFilter(filters?: DeckImageFilters): string {
  if (!filters) return 'none';
  const parts: string[] = [];
  if (filters.brightness !== undefined && filters.brightness !== 100) parts.push(`brightness(${filters.brightness}%)`);
  if (filters.contrast !== undefined && filters.contrast !== 100) parts.push(`contrast(${filters.contrast}%)`);
  if (filters.saturation !== undefined && filters.saturation !== 100) parts.push(`saturate(${filters.saturation}%)`);
  if (filters.blur && filters.blur > 0) parts.push(`blur(${filters.blur}px)`);
  if (filters.grayscale && filters.grayscale > 0) parts.push(`grayscale(${filters.grayscale}%)`);
  if (filters.sepia && filters.sepia > 0) parts.push(`sepia(${filters.sepia}%)`);
  if (filters.hueRotate && filters.hueRotate !== 0) parts.push(`hue-rotate(${filters.hueRotate}deg)`);
  return parts.length ? parts.join(' ') : 'none';
}

export function getImageMaskClipPath(mask?: DeckImageMask): string | undefined {
  switch (mask) {
    case 'circle': return 'circle(50% at 50% 50%)';
    case 'diamond': return 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)';
    case 'arch': return 'inset(0% 0% 0% 0% round 999px 999px 12px 12px)';
    case 'pill': return 'inset(0% 0% 0% 0% round 999px)';
    case 'rounded': return 'inset(0% 0% 0% 0% round 28px)';
    default: return undefined;
  }
}

export interface DeckRichTextSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  color?: string;
  bgFill?: string;
  fontSize?: number;
  link?: string;
  listKind?: 'none' | 'bullet' | 'number' | 'alpha' | 'roman';
  indent?: number;
}

export interface DeckMotionCurve {
  points: { x: number; y: number }[];
  pacing: 'steady' | 'smooth';
  orientToPath?: boolean;
}

export interface DeckTableCellStyle {
  align?: 'left' | 'center' | 'right';
  bg?: string;
  color?: string;
  bold?: boolean;
  colSpan?: number;
  rowSpan?: number;
  hiddenByMerge?: boolean;
}

function parseTableCellKey(key: string): { isHeader: boolean; row: number; col: number } | null {
  const m = key.match(/^(h|\d+):(\d+)$/);
  if (!m) return null;
  if (m[1] === 'h') return { isHeader: true, row: -1, col: Number(m[2]) };
  return { isHeader: false, row: Number(m[1]), col: Number(m[2]) };
}

/**
 * Merges a rectangular selection of body or header table cells (using DeckCanvasStage's "h:c" / "r:c" keys).
 */
export function mergeSelectedTableCells(
  el: DeckCanvasElement,
  cellKeys: string[]
): Partial<DeckCanvasElement> {
  if (el.kind !== 'table' || !el.tableData || cellKeys.length < 2) return {};
  const parsed = cellKeys.map(parseTableCellKey).filter((v): v is NonNullable<typeof v> => Boolean(v));
  if (parsed.length < 2) return {};
  const headerOnly = parsed.every((p) => p.isHeader);
  const bodyOnly = parsed.every((p) => !p.isHeader);
  if (!headerOnly && !bodyOnly) return {};

  const nextStyles: Record<string, DeckTableCellStyle> = { ...(el.tableCellStyles || {}) };
  if (headerOnly) {
    const cols = parsed.map((p) => p.col);
    const minC = Math.min(...cols);
    const maxC = Math.max(...cols);
    const anchorKey = `h:${minC}`;
    nextStyles[anchorKey] = {
      ...(nextStyles[anchorKey] || {}),
      colSpan: maxC - minC + 1,
      rowSpan: 1,
      hiddenByMerge: false,
    };
    for (let c = minC + 1; c <= maxC; c++) {
      nextStyles[`h:${c}`] = { ...(nextStyles[`h:${c}`] || {}), hiddenByMerge: true, colSpan: 1, rowSpan: 1 };
    }
    return { tableCellStyles: nextStyles };
  }

  const minR = Math.min(...parsed.map((p) => p.row));
  const maxR = Math.max(...parsed.map((p) => p.row));
  const minC = Math.min(...parsed.map((p) => p.col));
  const maxC = Math.max(...parsed.map((p) => p.col));
  const anchorKey = `${minR}:${minC}`;
  nextStyles[anchorKey] = {
    ...(nextStyles[anchorKey] || {}),
    rowSpan: maxR - minR + 1,
    colSpan: maxC - minC + 1,
    hiddenByMerge: false,
  };
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      if (r === minR && c === minC) continue;
      nextStyles[`${r}:${c}`] = {
        ...(nextStyles[`${r}:${c}`] || {}),
        hiddenByMerge: true,
        rowSpan: 1,
        colSpan: 1,
      };
    }
  }
  return { tableCellStyles: nextStyles };
}

export function unmergeTableCell(
  el: DeckCanvasElement,
  cellKey: string
): Partial<DeckCanvasElement> {
  if (el.kind !== 'table' || !el.tableCellStyles?.[cellKey]) return {};
  const parsed = parseTableCellKey(cellKey);
  if (!parsed) return {};
  const anchor = el.tableCellStyles[cellKey];
  const rSpan = Math.max(1, anchor.rowSpan || 1);
  const cSpan = Math.max(1, anchor.colSpan || 1);
  const nextStyles: Record<string, DeckTableCellStyle> = { ...el.tableCellStyles };
  nextStyles[cellKey] = { ...anchor, rowSpan: 1, colSpan: 1, hiddenByMerge: false };
  if (parsed.isHeader) {
    for (let c = parsed.col + 1; c < parsed.col + cSpan; c++) {
      const k = `h:${c}`;
      if (nextStyles[k]) nextStyles[k] = { ...nextStyles[k], hiddenByMerge: false, colSpan: 1, rowSpan: 1 };
    }
  } else {
    for (let r = parsed.row; r < parsed.row + rSpan; r++) {
      for (let c = parsed.col; c < parsed.col + cSpan; c++) {
        if (r === parsed.row && c === parsed.col) continue;
        const k = `${r}:${c}`;
        if (nextStyles[k]) nextStyles[k] = { ...nextStyles[k], hiddenByMerge: false, colSpan: 1, rowSpan: 1 };
      }
    }
  }
  return { tableCellStyles: nextStyles };
}

export function applyStyleToTableCells(
  el: DeckCanvasElement,
  cellKeys: string[],
  patch: Partial<DeckTableCellStyle>
): Partial<DeckCanvasElement> {
  if (el.kind !== 'table' || cellKeys.length === 0) return {};
  const nextStyles: Record<string, DeckTableCellStyle> = { ...(el.tableCellStyles || {}) };
  for (const key of cellKeys) {
    nextStyles[key] = { ...(nextStyles[key] || {}), ...patch };
  }
  return { tableCellStyles: nextStyles };
}

export function sanitizeDeckLinkUrl(url?: string): string | undefined {
  if (typeof url !== 'string') return undefined;
  const cleaned = url.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!cleaned) return undefined;
  try {
    const parsed = new URL(cleaned);
    const proto = parsed.protocol.toLowerCase();
    if (proto === 'http:' || proto === 'https:') {
      return parsed.hostname ? cleaned : undefined;
    }
    if (proto === 'mailto:') {
      return parsed.pathname ? cleaned : undefined;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export interface DeckCanvasElement {
  id: string;
  kind: DeckElementKind;
  name?: string;
  groupId?: string;
  iconName?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  opacity?: number; // 0..100
  blendMode?: DeckBlendMode;
  zIndex?: number;
  locked?: boolean;
  positionLocked?: boolean;
  hidden?: boolean;
  link?: DeckElementLink | null;
  animation?: DeckElementAnimation;
  motionPath?: DeckPositionKeyframe[];
  motionCurve?: DeckMotionCurve;
  matchMoveKey?: string;
  // Text
  text?: string;
  richSpans?: DeckRichTextSpan[];
  role?: 'display' | 'heading' | 'body' | 'caption' | 'kicker';
  fontFamily?: DeckFontFamily;
  fontSize?: number;
  fontWeight?: 400 | 500 | 600 | 700;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  color?: string;
  align?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  direction?: 'ltr' | 'rtl';
  lineHeight?: number;
  letterSpacing?: number;
  paragraphSpacing?: number;
  autoFitText?: boolean;
  pillHighlight?: boolean;
  bgFill?: string;
  textEffects?: DeckTextEffects;
  // Shape & Connectors
  shapeType?: DeckShapeType;
  fill?: string;
  gradient?: DeckElementGradient | null;
  stroke?: string;
  strokeWidth?: number;
  strokeDash?: 'solid' | 'dashed' | 'dotted';
  borderRadius?: number;
  shadow?: boolean;
  label?: string;
  connectorFromId?: string;
  connectorToId?: string;
  connectorFromAnchor?: 'n' | 'e' | 's' | 'w';
  connectorToAnchor?: 'n' | 'e' | 's' | 'w';
  // Image & Photo Frames
  src?: string;
  alt?: string;
  objectFit?: 'cover' | 'contain';
  flipX?: boolean;
  cropX?: number;     // 0..100% focal point X
  cropY?: number;     // 0..100% focal point Y
  imageZoom?: number; // 1..2.5 inside frame mask
  filters?: DeckImageFilters;
  maskShape?: DeckImageMask;
  isPhotoFrame?: boolean;
  frameShape?: 'circle' | 'arch' | 'diamond' | 'pill' | 'rounded' | 'collage-2x2';
  // Chart / Table / Portal / QR
  chartData?: DeckChartData;
  tableData?: { headers: string[]; rows: string[][] };
  tableHeaderBg?: string;
  tableStriped?: boolean;
  tableBorderColor?: string;
  tableMergeHeader?: boolean;
  tableColWidths?: number[];
  tableBorderPreset?: 'all' | 'horizontal' | 'minimal' | 'none';
  tableCellStyles?: Record<string, DeckTableCellStyle>;
  portalSceneId?: string;
  qrValue?: string;
  // Video clip
  videoLoop?: boolean;
  videoMuted?: boolean;
  videoAutoplay?: boolean;
  videoVolume?: number; // 0..100
  videoPoster?: string;
  videoStartSec?: number;
  videoEndSec?: number;
  videoSpeed?: number;
  videoCaptionsSrt?: string;
}

export interface DeckThemePreset {
  id: string;
  name: string;
  swatch: string;
  background: string;
  ink: string;
  muted: string;
  accent: string;
  secondary: string;
  surface: string;
  headingFont: DeckFontFamily;
  bodyFont: DeckFontFamily;
}

export const DECK_THEME_PRESETS: DeckThemePreset[] = [
  { id: 'obsidian', name: 'Graphite', swatch: '#1c1d21', background: '#ffffff', ink: '#181a1f', muted: '#5d6370', accent: '#181a1f', secondary: '#eceef2', surface: '#f6f7f9', headingFont: 'DM Sans', bodyFont: 'DM Sans' },
  { id: 'midnight-cobalt', name: 'Midnight Cobalt', swatch: '#11162a', background: '#0e1324', ink: '#f4f6fb', muted: '#a9b3c9', accent: '#8090ff', secondary: '#1b2340', surface: '#141a31', headingFont: 'DM Sans', bodyFont: 'DM Sans' },
  { id: 'obsidian-emerald', name: 'Obsidian Pine', swatch: '#0e1c18', background: '#0c1613', ink: '#f1f7f4', muted: '#9fb5aa', accent: '#34d399', secondary: '#152822', surface: '#11201b', headingFont: 'Instrument Serif', bodyFont: 'DM Sans' },
  { id: 'nordic-sage', name: 'Nordic Sage', swatch: '#d6e3da', background: '#f2f6f3', ink: '#18241d', muted: '#4f6256', accent: '#15803d', secondary: '#dfe9e2', surface: '#ffffff', headingFont: 'DM Sans', bodyFont: 'DM Sans' },
  { id: 'terracotta', name: 'Terracotta Linen', swatch: '#c25736', background: '#faf3ed', ink: '#261813', muted: '#6e5248', accent: '#c25736', secondary: '#f2e0d5', surface: '#fffcfa', headingFont: 'Instrument Serif', bodyFont: 'DM Sans' },
  { id: 'vermilion', name: 'Vermilion', swatch: '#ea5216', background: '#faf6f0', ink: '#1e1917', muted: '#6c5a52', accent: '#ea5216', secondary: '#fce4d9', surface: '#fffdfb', headingFont: 'Instrument Serif', bodyFont: 'DM Sans' },
  { id: 'blush', name: 'Rosewater', swatch: '#f5a59e', background: '#fdf2f2', ink: '#24191c', muted: '#6f595e', accent: '#c94a4a', secondary: '#f9dad9', surface: '#ffffff', headingFont: 'Instrument Serif', bodyFont: 'DM Sans' },
  { id: 'marigold', name: 'Marigold', swatch: '#f6ce56', background: '#fff8db', ink: '#201c13', muted: '#685e46', accent: '#b87700', secondary: '#fdeeb2', surface: '#fffdf4', headingFont: 'Instrument Serif', bodyFont: 'DM Sans' },
  { id: 'mist', name: 'Periwinkle', swatch: '#e1e7fb', background: '#eef2fc', ink: '#181e30', muted: '#525b78', accent: '#3b4be0', secondary: '#dbe3f9', surface: '#ffffff', headingFont: 'Instrument Serif', bodyFont: 'DM Sans' },
  { id: 'butter', name: 'Butter Cream', swatch: '#fff0bc', background: '#fff0bc', ink: '#181a1f', muted: '#5e5640', accent: '#181a1f', secondary: '#f5e19d', surface: '#fff9e0', headingFont: 'Instrument Serif', bodyFont: 'DM Sans' },
];

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = (hex || '').trim().replace('#', '');
  if (clean.length !== 3 && clean.length !== 6) return null;
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return null;
  return [r, g, b];
}

function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 1;
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb[0]) + 0.7152 * toLinear(rgb[1]) + 0.0722 * toLinear(rgb[2]);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function getWcagBadge(ratio: number): 'AAA' | 'AA' | 'AA Large' | 'Low' {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA Large';
  return 'Low';
}

export function pickBestContrastInk(bgHex: string): string {
  const lightInk = '#f4f6fb';
  const darkInk = '#181a1f';
  return getContrastRatio(lightInk, bgHex) >= getContrastRatio(darkInk, bgHex) ? lightInk : darkInk;
}

export function shuffleDeckPalette(state: DeckState): { state: DeckState; preset: DeckThemePreset } {
  const currentBg = (state.slides[0]?.backgroundColor || '').toLowerCase();
  const idx = DECK_THEME_PRESETS.findIndex((p) => p.background.toLowerCase() === currentBg);
  const nextPreset = DECK_THEME_PRESETS[(idx + 1) % DECK_THEME_PRESETS.length];
  return {
    preset: nextPreset,
    state: {
      ...state,
      brandKit: {
        ...state.brandKit,
        accentColor: nextPreset.accent,
      },
      slides: state.slides.map((sl) => applyThemePresetToSlide(sl, nextPreset)),
    },
  };
}

export function isDarkHex(hex: string): boolean {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  return lum < 0.45;
}

/**
 * Automatically adapts dark text to crisp light ink when switching onto a dark
 * background (and vice versa) so switching themes never hides slide content.
 */
export function adaptSlideInkToBackground(
  elements: DeckCanvasElement[] | undefined,
  nextBgHex: string
): DeckCanvasElement[] | undefined {
  if (!elements) return elements;
  const darkBg = isDarkHex(nextBgHex);
  return elements.map((el) => {
    if (el.kind !== 'text') return el;
    const inkDark = isDarkHex(el.color || (darkBg ? '#181a1f' : '#f4f6fb'));
    if (darkBg && inkDark) {
      const isMuted = el.role === 'caption' || el.role === 'kicker' || (el.color || '').toLowerCase() === '#6b7280' || (el.color || '').toLowerCase() === '#5d6370';
      return { ...el, color: isMuted ? '#b8becb' : '#f4f6fb' };
    }
    if (!darkBg && !inkDark) {
      const isMuted = el.role === 'caption' || el.role === 'kicker';
      return { ...el, color: isMuted ? '#5d6370' : '#181a1f' };
    }
    return el;
  });
}

export const DECK_STARTER_MEDIA: { id: string; label: string; src: string; bg: string }[] = [
  { id: 'media_swallowtail', label: 'Tiger Swallowtail', src: swallowtailImg, bg: '#fff0bc' },
  { id: 'media_poppy', label: 'Oriental Poppy', src: poppyImg, bg: '#faf8f2' },
  { id: 'media_petal', label: 'Crimson Petal', src: petalImg, bg: '#fdf4f2' },
];

export function nextDeckElId(prefix = 'del'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getSlideBgColor(slide: DeckSlide): string {
  if (slide.backgroundColor && slide.backgroundColor.trim()) return slide.backgroundColor;
  if (slide.surface === 'ink') return '#181a1f';
  if (slide.surface === 'cream') return '#faf7ef';
  return '#ffffff';
}

export function getSlideBgCss(slide: DeckSlide): string {
  if (slide.backgroundGradient) {
    const g = slide.backgroundGradient;
    return `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`;
  }
  return getSlideBgColor(slide);
}

export function createDeckCanvasElement(
  kind: DeckElementKind,
  overrides: Partial<DeckCanvasElement> = {}
): DeckCanvasElement {
  const id = overrides.id || nextDeckElId(kind);
  const baseZ = overrides.zIndex ?? 10;

  switch (kind) {
    case 'text':
      return {
        id, kind: 'text', x: 96, y: 240, width: 520, height: 100, rotation: 0, opacity: 100, zIndex: baseZ,
        text: 'Type something…', role: 'heading', fontFamily: 'DM Sans', fontSize: 44, fontWeight: 600,
        italic: false, underline: false, color: '#181a1f', align: 'left', lineHeight: 1.15, letterSpacing: -0.02,
        ...overrides,
      };
    case 'shape':
      return {
        id, kind: 'shape', x: 420, y: 220, width: 240, height: 150, rotation: 0, opacity: 100, zIndex: baseZ,
        shapeType: 'rounded', fill: '#e8ecfb', stroke: '#3b4be0', strokeWidth: 0, strokeDash: 'solid',
        borderRadius: 16, shadow: false, label: '', color: '#181a1f', fontSize: 20, fontFamily: 'DM Sans',
        ...overrides,
      };
    case 'image':
      return {
        id, kind: 'image', x: 660, y: 120, width: 460, height: 460, rotation: 0, opacity: 100, zIndex: baseZ,
        src: swallowtailImg, alt: 'Slide visual', objectFit: 'contain', borderRadius: 12,
        ...overrides,
      };
    case 'video':
      return {
        id, kind: 'video', name: 'Video clip', x: 260, y: 160, width: 640, height: 360, rotation: 0, opacity: 100, zIndex: baseZ,
        src: '', alt: 'Embedded video clip', borderRadius: 12, videoLoop: true, videoMuted: true, videoAutoplay: false, videoVolume: 80,
        ...overrides,
      };
    case 'qr':
      return {
        id, kind: 'qr', name: 'QR Code', x: 940, y: 460, width: 170, height: 170, rotation: 0, opacity: 100, zIndex: baseZ,
        qrValue: 'https://calque.app', fill: '#ffffff', color: '#181a1f', borderRadius: 12,
        ...overrides,
      };
    case 'icon':
      return {
        id, kind: 'icon', name: overrides.iconName || 'Sparkles', iconName: overrides.iconName || 'Sparkles',
        x: 560, y: 280, width: 104, height: 104, rotation: 0, opacity: 100, zIndex: baseZ,
        color: '#181a1f', strokeWidth: 1.75, fill: 'transparent', borderRadius: 16,
        ...overrides,
      };
    case 'chart':
      return {
        id, kind: 'chart', x: 100, y: 180, width: 680, height: 360, rotation: 0, opacity: 100, zIndex: baseZ,
        fill: '#ffffff', stroke: '#e4e5e8', strokeWidth: 1, borderRadius: 14,
        chartData: {
          chartType: 'bar', unit: '', seriesNames: ['Target', 'Actual'],
          rows: [
            { label: 'Q1', values: [42, 48] },
            { label: 'Q2', values: [58, 66] },
            { label: 'Q3', values: [70, 84] },
            { label: 'Q4', values: [86, 94] },
          ],
        },
        ...overrides,
      };
    case 'table':
      return {
        id, kind: 'table', x: 100, y: 200, width: 720, height: 260, rotation: 0, opacity: 100, zIndex: baseZ,
        fill: '#ffffff', stroke: '#e2e4e8', strokeWidth: 1, borderRadius: 10, color: '#181a1f',
        fontFamily: 'DM Sans', fontSize: 16,
        tableData: {
          headers: ['Milestone', 'Owner', 'Status'],
          rows: [
            ['Design review', 'Design', 'Done'],
            ['Motion export', 'Product', 'In progress'],
            ['Launch preview', 'Team', 'Next'],
          ],
        },
        ...overrides,
      };
    case 'link':
      return {
        id, kind: 'link', x: 100, y: 520, width: 248, height: 52, rotation: 0, opacity: 100, zIndex: baseZ,
        text: 'Open linked resource →', fill: '#181a1f', color: '#ffffff', borderRadius: 999,
        fontFamily: 'DM Sans', fontSize: 17, fontWeight: 500,
        link: { type: 'url', target: 'https://calque.app', openInNewTab: true },
        ...overrides,
      };
    case 'portal':
      return {
        id, kind: 'portal', x: 120, y: 160, width: 1040, height: 440, rotation: 0, opacity: 100, zIndex: baseZ,
        fill: '#ffffff', stroke: '#e2e4e8', strokeWidth: 1, borderRadius: 16,
        portalSceneId: overrides.portalSceneId || '',
        ...overrides,
      };
  }
}

export function getElementDisplayName(el: DeckCanvasElement): string {
  if (el.name?.trim()) return el.name;
  if (el.kind === 'text') return (el.text || 'Text').replace(/\s+/g, ' ').trim().slice(0, 26) || 'Text';
  if (el.kind === 'shape') return el.label?.trim() || `${(el.shapeType || 'shape').replace(/^\w/, (c) => c.toUpperCase())}`;
  if (el.kind === 'image') return el.alt?.trim() || 'Image';
  if (el.kind === 'qr') return 'QR Code';
  if (el.kind === 'icon') return el.iconName || 'Icon';
  if (el.kind === 'chart') return `${(el.chartData?.chartType || 'Bar').toUpperCase()} Chart`;
  if (el.kind === 'table') return 'Table';
  if (el.kind === 'link') return el.text?.trim() || 'Link Button';
  return 'Live Portal';
}

export function getMaxElementZ(elements: DeckCanvasElement[]): number {
  return elements.reduce((max, el, idx) => Math.max(max, el.zIndex ?? idx + 1), 0);
}

export function insertDeckObject(slide: DeckSlide, element: DeckCanvasElement, font: DeckFontFamily = 'DM Sans'): DeckSlide {
  const canvas = Array.isArray(slide.elements) ? slide : convertSlideToFreeCanvas(slide, font);
  return addElementToSlide(canvas, { ...element, zIndex: getMaxElementZ(canvas.elements ?? []) + 1 });
}

export function addElementToSlide(slide: DeckSlide, element: DeckCanvasElement): DeckSlide {
  const existing = slide.elements || [];
  const nextZ = element.zIndex ?? getMaxElementZ(existing) + 1;
  return { ...slide, elements: [...existing, { ...element, zIndex: nextZ }] };
}

export function updateElementOnSlide(slide: DeckSlide, elementId: string, patch: Partial<DeckCanvasElement>): DeckSlide {
  const normalizedPatch =
    patch.text !== undefined && patch.richSpans === undefined
      ? { ...patch, richSpans: undefined }
      : patch;
  return {
    ...slide,
    elements: (slide.elements || []).map((el) => (el.id === elementId ? { ...el, ...normalizedPatch } : el)),
  };
}

export function findOpenCanvasPosition(
  existing: DeckCanvasElement[],
  width: number,
  height: number,
  canvasWidth: number,
  canvasHeight: number,
  preferred?: { x?: number; y?: number }
): { x: number; y: number } {
  const baseX = preferred?.x ?? Math.round(Math.max(40, (canvasWidth - width) / 2));
  const baseY = preferred?.y ?? Math.round(Math.max(40, (canvasHeight - height) / 2));
  const overlaps = (cx: number, cy: number) =>
    existing.some(
      (el) =>
        !el.hidden &&
        cx < el.x + el.width - 12 &&
        cx + width > el.x + 12 &&
        cy < el.y + el.height - 12 &&
        cy + height > el.y + 12
    );
  if (!overlaps(baseX, baseY)) return { x: baseX, y: baseY };
  // Search a clean 3x3 grid of open zones before cascading diagonally over text
  const rightX = Math.max(24, canvasWidth - width - 56);
  const midX = Math.max(24, Math.round((canvasWidth - width) / 2));
  const midY = Math.max(24, Math.round((canvasHeight - height) / 2));
  const botY = Math.max(24, canvasHeight - height - 48);
  const candidates: Array<{ x: number; y: number }> = [
    { x: rightX, y: midY },
    { x: rightX, y: 56 },
    { x: rightX, y: botY },
    { x: midX, y: botY },
    { x: 56, y: midY },
    { x: 56, y: botY },
    { x: 56, y: 56 },
    { x: midX, y: 56 },
  ];
  for (const c of candidates) {
    if (!overlaps(c.x, c.y)) return c;
  }
  for (let step = 1; step <= 8; step++) {
    const cx = Math.min(Math.max(24, canvasWidth - width - 24), baseX + step * 36);
    const cy = Math.min(Math.max(24, canvasHeight - height - 24), baseY + step * 36);
    if (!overlaps(cx, cy)) return { x: cx, y: cy };
  }
  const offset = (existing.length % 6) * 28;
  return {
    x: Math.min(Math.max(24, canvasWidth - width - 24), baseX + offset),
    y: Math.min(Math.max(24, canvasHeight - height - 24), baseY + offset),
  };
}

export function tidyUpElementsOnSlide(
  slide: DeckSlide,
  ids: string[],
  canvasWidth: number,
  canvasHeight: number
): DeckSlide {
  const list = slide.elements || [];
  const targets = list.filter((el) => ids.includes(el.id) && !el.locked && !el.positionLocked);
  if (targets.length < 2) return slide;
  const minX = Math.min(...targets.map((t) => t.x));
  const maxX = Math.max(...targets.map((t) => t.x + t.width));
  const minY = Math.min(...targets.map((t) => t.y));
  const maxY = Math.max(...targets.map((t) => t.y + t.height));
  const horizontal = maxX - minX >= maxY - minY;
  const sorted = [...targets].sort((a, b) => (horizontal ? a.x - b.x : a.y - b.y));
  const gap = 24;
  const patches = new Map<string, { x: number; y: number }>();
  if (horizontal) {
    const avgCy = Math.round(targets.reduce((s, t) => s + t.y + t.height / 2, 0) / targets.length);
    let cursorX = Math.max(32, Math.min(canvasWidth - 64, minX));
    for (const el of sorted) {
      patches.set(el.id, {
        x: Math.round(cursorX),
        y: Math.round(Math.max(24, Math.min(canvasHeight - el.height - 24, avgCy - el.height / 2))),
      });
      cursorX += el.width + gap;
    }
  } else {
    const avgCx = Math.round(targets.reduce((s, t) => s + t.x + t.width / 2, 0) / targets.length);
    let cursorY = Math.max(32, Math.min(canvasHeight - 64, minY));
    for (const el of sorted) {
      patches.set(el.id, {
        x: Math.round(Math.max(24, Math.min(canvasWidth - el.width - 24, avgCx - el.width / 2))),
        y: Math.round(cursorY),
      });
      cursorY += el.height + gap;
    }
  }
  return {
    ...slide,
    elements: list.map((el) => (patches.has(el.id) ? { ...el, ...patches.get(el.id)! } : el)),
  };
}

export function deleteElementsFromSlide(slide: DeckSlide, elementIds: string[]): DeckSlide {
  const ids = new Set(elementIds);
  return { ...slide, elements: (slide.elements || []).filter((el) => !ids.has(el.id)) };
}

export function duplicateElementsOnSlide(slide: DeckSlide, elementIds: string[]): { slide: DeckSlide; newIds: string[] } {
  const existing = slide.elements || [];
  const ids = new Set(elementIds);
  let maxZ = getMaxElementZ(existing);
  const copies: DeckCanvasElement[] = [];
  const newIds: string[] = [];
  for (const el of existing) {
    if (!ids.has(el.id)) continue;
    const copyId = nextDeckElId(el.kind);
    maxZ += 1;
    copies.push({ ...structuredClone(el), id: copyId, x: el.x + 28, y: el.y + 28, zIndex: maxZ });
    newIds.push(copyId);
  }
  return { slide: { ...slide, elements: [...existing, ...copies] }, newIds };
}

export function reorderElementZ(slide: DeckSlide, elementId: string, direction: 'front' | 'back' | 'forward' | 'backward'): DeckSlide {
  const sorted = [...(slide.elements || [])].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
  const idx = sorted.findIndex((el) => el.id === elementId);
  if (idx === -1) return slide;
  const [item] = sorted.splice(idx, 1);
  if (direction === 'front') sorted.push(item);
  else if (direction === 'back') sorted.unshift(item);
  else if (direction === 'forward') sorted.splice(Math.min(sorted.length, idx + 1), 0, item);
  else sorted.splice(Math.max(0, idx - 1), 0, item);
  return { ...slide, elements: sorted.map((el, i) => ({ ...el, zIndex: i + 1 })) };
}

export function alignElementOnSlide(
  slide: DeckSlide,
  elementId: string,
  alignment: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom',
  canvasW = DECK_CANVAS_WIDTH,
  canvasH = DECK_CANVAS_HEIGHT
): DeckSlide {
  const pad = Math.round(Math.min(canvasW, canvasH) * 0.06);
  return {
    ...slide,
    elements: (slide.elements || []).map((el) => {
      if (el.id !== elementId) return el;
      switch (alignment) {
        case 'left': return { ...el, x: pad };
        case 'center-h': return { ...el, x: Math.round((canvasW - el.width) / 2) };
        case 'right': return { ...el, x: Math.round(canvasW - el.width - pad) };
        case 'top': return { ...el, y: pad };
        case 'center-v': return { ...el, y: Math.round((canvasH - el.height) / 2) };
        case 'bottom': return { ...el, y: Math.round(canvasH - el.height - pad) };
      }
    }),
  };
}

export function groupElementsOnSlide(slide: DeckSlide, elementIds: string[]): { slide: DeckSlide; groupId: string | null } {
  if (elementIds.length < 2) return { slide, groupId: null };
  const gid = nextDeckElId('grp');
  const set = new Set(elementIds);
  return {
    groupId: gid,
    slide: {
      ...slide,
      elements: (slide.elements || []).map((el) => (set.has(el.id) ? { ...el, groupId: gid } : el)),
    },
  };
}

export function ungroupElementsOnSlide(slide: DeckSlide, elementIds: string[]): DeckSlide {
  const gids = new Set(
    (slide.elements || []).filter((el) => elementIds.includes(el.id) && el.groupId).map((el) => el.groupId!)
  );
  if (gids.size === 0) return slide;
  return {
    ...slide,
    elements: (slide.elements || []).map((el) =>
      el.groupId && gids.has(el.groupId) ? { ...el, groupId: undefined } : el
    ),
  };
}

export function moveElementToLayerTarget(slide: DeckSlide, draggedId: string, targetId: string): DeckSlide {
  if (draggedId === targetId) return slide;
  const sortedDesc = [...(slide.elements || [])].sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0));
  const fromIdx = sortedDesc.findIndex((el) => el.id === draggedId);
  const toIdx = sortedDesc.findIndex((el) => el.id === targetId);
  if (fromIdx === -1 || toIdx === -1) return slide;
  const [item] = sortedDesc.splice(fromIdx, 1);
  sortedDesc.splice(toIdx, 0, item);
  const total = sortedDesc.length;
  return {
    ...slide,
    elements: sortedDesc.map((el, i) => ({ ...el, zIndex: total - i })),
  };
}

export function distributeElementsOnSlide(
  slide: DeckSlide,
  elementIds: string[],
  axis: 'horizontal' | 'vertical'
): DeckSlide {
  if (elementIds.length < 3) return slide;
  const items = (slide.elements || [])
    .filter((el) => elementIds.includes(el.id) && !el.locked)
    .sort((a, b) => (axis === 'horizontal' ? a.x - b.x : a.y - b.y));
  if (items.length < 3) return slide;

  const first = items[0];
  const last = items[items.length - 1];
  const span = axis === 'horizontal' ? (last.x + last.width) - first.x : (last.y + last.height) - first.y;
  const totalItemSize = items.reduce((sum, el) => sum + (axis === 'horizontal' ? el.width : el.height), 0);
  const gap = (span - totalItemSize) / (items.length - 1);

  const posById = new Map<string, number>();
  let cursor = axis === 'horizontal' ? first.x : first.y;
  for (const item of items) {
    posById.set(item.id, Math.round(cursor));
    cursor += (axis === 'horizontal' ? item.width : item.height) + gap;
  }

  return {
    ...slide,
    elements: (slide.elements || []).map((el) => {
      const nextPos = posById.get(el.id);
      if (nextPos === undefined) return el;
      return axis === 'horizontal' ? { ...el, x: nextPos } : { ...el, y: nextPos };
    }),
  };
}

export function alignMultipleElementsOnSlide(
  slide: DeckSlide,
  elementIds: string[],
  alignment: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom',
  canvasW = DECK_CANVAS_WIDTH,
  canvasH = DECK_CANVAS_HEIGHT
): DeckSlide {
  if (elementIds.length <= 1) {
    return elementIds[0] ? alignElementOnSlide(slide, elementIds[0], alignment, canvasW, canvasH) : slide;
  }
  const set = new Set(elementIds);
  const selected = (slide.elements || []).filter((el) => set.has(el.id));
  if (selected.length === 0) return slide;
  const minX = Math.min(...selected.map((e) => e.x));
  const maxX = Math.max(...selected.map((e) => e.x + e.width));
  const minY = Math.min(...selected.map((e) => e.y));
  const maxY = Math.max(...selected.map((e) => e.y + e.height));
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  return {
    ...slide,
    elements: (slide.elements || []).map((el) => {
      if (!set.has(el.id) || el.locked) return el;
      switch (alignment) {
        case 'left': return { ...el, x: Math.round(minX) };
        case 'center-h': return { ...el, x: Math.round(midX - el.width / 2) };
        case 'right': return { ...el, x: Math.round(maxX - el.width) };
        case 'top': return { ...el, y: Math.round(minY) };
        case 'center-v': return { ...el, y: Math.round(midY - el.height / 2) };
        case 'bottom': return { ...el, y: Math.round(maxY - el.height) };
      }
    }),
  };
}

export interface DeckSpacingBadge {
  axis: 'x' | 'y';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  px: number;
}

export function computeSpacingBadges(
  moving: { x: number; y: number; width: number; height: number },
  others: DeckCanvasElement[]
): DeckSpacingBadge[] {
  const badges: DeckSpacingBadge[] = [];
  let bestRight: DeckSpacingBadge | null = null;
  let bestLeft: DeckSpacingBadge | null = null;
  let bestDown: DeckSpacingBadge | null = null;
  let bestUp: DeckSpacingBadge | null = null;

  for (const o of others) {
    if (o.hidden) continue;
    const overlapY = Math.min(moving.y + moving.height, o.y + o.height) - Math.max(moving.y, o.y);
    if (overlapY > 6) {
      const midY = Math.round((Math.max(moving.y, o.y) + Math.min(moving.y + moving.height, o.y + o.height)) / 2);
      if (o.x >= moving.x + moving.width + 2) {
        const px = Math.round(o.x - (moving.x + moving.width));
        if (px <= 420 && (!bestRight || px < bestRight.px)) {
          bestRight = { axis: 'x', x1: moving.x + moving.width, y1: midY, x2: o.x, y2: midY, px };
        }
      } else if (moving.x >= o.x + o.width + 2) {
        const px = Math.round(moving.x - (o.x + o.width));
        if (px <= 420 && (!bestLeft || px < bestLeft.px)) {
          bestLeft = { axis: 'x', x1: o.x + o.width, y1: midY, x2: moving.x, y2: midY, px };
        }
      }
    }

    const overlapX = Math.min(moving.x + moving.width, o.x + o.width) - Math.max(moving.x, o.x);
    if (overlapX > 6) {
      const midX = Math.round((Math.max(moving.x, o.x) + Math.min(moving.x + moving.width, o.x + o.width)) / 2);
      if (o.y >= moving.y + moving.height + 2) {
        const px = Math.round(o.y - (moving.y + moving.height));
        if (px <= 360 && (!bestDown || px < bestDown.px)) {
          bestDown = { axis: 'y', x1: midX, y1: moving.y + moving.height, x2: midX, y2: o.y, px };
        }
      } else if (moving.y >= o.y + o.height + 2) {
        const px = Math.round(moving.y - (o.y + o.height));
        if (px <= 360 && (!bestUp || px < bestUp.px)) {
          bestUp = { axis: 'y', x1: midX, y1: o.y + o.height, x2: midX, y2: moving.y, px };
        }
      }
    }
  }
  if (bestLeft) badges.push(bestLeft);
  if (bestRight) badges.push(bestRight);
  if (bestUp) badges.push(bestUp);
  if (bestDown) badges.push(bestDown);
  return badges;
}

export interface DeckTextPreset {
  id: string;
  label: string;
  sample: string;
  element: Partial<DeckCanvasElement>;
}

export const DECK_TEXT_PRESETS: DeckTextPreset[] = [
  { id: 'display', label: 'Display Headline', sample: 'Display', element: { text: 'Big editorial headline', role: 'display', fontFamily: 'Instrument Serif', fontSize: 108, fontWeight: 400, italic: true, lineHeight: 0.96, width: 760, height: 150 } },
  { id: 'heading', label: 'Section Heading', sample: 'Heading', element: { text: 'Add a section title', role: 'heading', fontFamily: 'DM Sans', fontSize: 52, fontWeight: 600, lineHeight: 1.08, width: 640, height: 80 } },
  { id: 'subheading', label: 'Subheading', sample: 'Subheading', element: { text: 'Supporting point or tagline goes here', role: 'body', fontFamily: 'DM Sans', fontSize: 28, fontWeight: 500, color: '#4b5563', lineHeight: 1.3, width: 580, height: 64 } },
  { id: 'body', label: 'Body Paragraph', sample: 'Body copy', element: { text: 'Write clear, concise sentences that explain the insight directly on the page.', role: 'body', fontFamily: 'DM Sans', fontSize: 20, fontWeight: 400, color: '#374151', lineHeight: 1.48, width: 520, height: 96 } },
  { id: 'kicker', label: 'Eyebrow / Kicker', sample: 'LABEL 01', element: { text: 'CHAPTER 01  ·  OVERVIEW', role: 'kicker', fontFamily: 'DM Sans', fontSize: 15, fontWeight: 600, color: '#3b4be0', letterSpacing: 0.08, textEffects: { uppercase: true }, width: 420, height: 32 } },
  { id: 'quote', label: 'Pull Quote', sample: '“Quote”', element: { text: '“Good design feels obvious the moment you use it.”', role: 'heading', fontFamily: 'Instrument Serif', fontSize: 58, fontWeight: 400, italic: true, color: '#181a1f', align: 'center', lineHeight: 1.12, width: 780, height: 170 } },
];

export function findAndReplaceInDeck(
  state: DeckState,
  query: string,
  replacement: string,
  caseSensitive = false
): { state: DeckState; count: number } {
  const q = query;
  if (!q) return { state, count: 0 };
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
  let count = 0;
  const swap = (val?: string): string | undefined => {
    if (!val) return val;
    const matches = val.match(re);
    if (!matches) return val;
    count += matches.length;
    return val.replace(re, replacement);
  };

  const slides = state.slides.map((sl) => ({
    ...sl,
    title: swap(sl.title) ?? sl.title,
    subtitle: swap(sl.subtitle) ?? sl.subtitle,
    bullets: sl.bullets.map((b) => swap(b) ?? b),
    elements: sl.elements?.map((el) => {
      const nextText = el.text !== undefined ? swap(el.text) : undefined;
      const textMutated = el.text !== undefined && nextText !== el.text;
      return {
        ...el,
        text: nextText,
        ...(textMutated ? { richSpans: undefined } : {}),
        label: el.label !== undefined ? swap(el.label) : undefined,
        tableData: el.tableData
          ? {
              headers: el.tableData.headers.map((h) => swap(h) ?? h),
              rows: el.tableData.rows.map((r) => r.map((c) => swap(c) ?? c)),
            }
          : undefined,
      };
    }),
  }));

  return { state: { ...state, slides }, count };
}

export function copyElementStyle(el: DeckCanvasElement): Partial<DeckCanvasElement> {
  return {
    opacity: el.opacity,
    blendMode: el.blendMode,
    fontFamily: el.fontFamily,
    fontWeight: el.fontWeight,
    italic: el.italic,
    underline: el.underline,
    color: el.color,
    fill: el.fill,
    gradient: el.gradient ? structuredClone(el.gradient) : null,
    stroke: el.stroke,
    strokeWidth: el.strokeWidth,
    strokeDash: el.strokeDash,
    borderRadius: el.borderRadius,
    shadow: el.shadow,
    textEffects: el.textEffects ? structuredClone(el.textEffects) : undefined,
    filters: el.filters ? structuredClone(el.filters) : undefined,
    maskShape: el.maskShape,
  };
}

/**
 * Magic Resize — proportionally reflows every slide element when changing format
 * (e.g., 16:9 Presentation → A3 Poster, 1:1 Instagram Post, or 9:16 Video Reel).
 */
export function resizeDeckStateMagic(
  state: DeckState,
  targetWidth: number,
  targetHeight: number,
  formatId?: string
): DeckState {
  const prev = getDeckCanvasSize(state);
  const scaleX = targetWidth / prev.width;
  const scaleY = targetHeight / prev.height;
  const uniform = Math.min(scaleX, scaleY);
  const padX = (targetWidth - prev.width * uniform) / 2;
  const padY = (targetHeight - prev.height * uniform) / 2;

  const nextSlides = state.slides.map((slide) => {
    if (!slide.elements || slide.elements.length === 0) return slide;
    const nextEls = slide.elements.map((el) => ({
      ...el,
      x: Math.round(padX + el.x * uniform),
      y: Math.round(padY + el.y * uniform),
      motionPath: el.motionPath?.map(point => ({
        ...point,
        offsetX: point.offsetX * uniform,
        offsetY: point.offsetY * uniform,
      })),
      width: Math.max(24, Math.round(el.width * uniform)),
      height: Math.max(18, Math.round(el.height * uniform)),
      ...(el.fontSize ? { fontSize: Math.max(12, Math.round(el.fontSize * uniform)) } : {}),
    }));
    return { ...slide, elements: nextEls };
  });

  return {
    ...state,
    formatId: formatId || state.formatId,
    canvasWidth: Math.round(targetWidth),
    canvasHeight: Math.round(targetHeight),
    slides: nextSlides,
  };
}

export interface DeckSnapGuide {
  axis: 'x' | 'y';
  position: number;
}

export function computeDeckSnap(
  moving: { x: number; y: number; width: number; height: number },
  others: DeckCanvasElement[],
  threshold = 8,
  canvasW = DECK_CANVAS_WIDTH,
  canvasH = DECK_CANVAS_HEIGHT
): { x: number; y: number; guides: DeckSnapGuide[] } {
  const xTargets = [0, canvasW / 2, canvasW, Math.round(canvasW * 0.05), Math.round(canvasW * 0.95)];
  const yTargets = [0, canvasH / 2, canvasH, Math.round(canvasH * 0.06), Math.round(canvasH * 0.94)];
  for (const o of others) {
    if (o.hidden) continue;
    xTargets.push(o.x, o.x + o.width / 2, o.x + o.width);
    yTargets.push(o.y, o.y + o.height / 2, o.y + o.height);
  }
  const guides: DeckSnapGuide[] = [];
  let snappedX = moving.x;
  let snappedY = moving.y;
  let bestDx = threshold + 1;
  let bestDy = threshold + 1;

  for (const edgeOffset of [0, moving.width / 2, moving.width]) {
    const val = moving.x + edgeOffset;
    for (const target of xTargets) {
      const dist = Math.abs(val - target);
      if (dist <= threshold && dist < bestDx) { bestDx = dist; snappedX = target - edgeOffset; }
    }
  }
  if (bestDx <= threshold) {
    const hitX = [snappedX, snappedX + moving.width / 2, snappedX + moving.width].find((v) =>
      xTargets.some((t) => Math.abs(t - v) < 0.5)
    );
    if (hitX !== undefined) guides.push({ axis: 'x', position: Math.round(hitX) });
  }

  for (const edgeOffset of [0, moving.height / 2, moving.height]) {
    const val = moving.y + edgeOffset;
    for (const target of yTargets) {
      const dist = Math.abs(val - target);
      if (dist <= threshold && dist < bestDy) { bestDy = dist; snappedY = target - edgeOffset; }
    }
  }
  if (bestDy <= threshold) {
    const hitY = [snappedY, snappedY + moving.height / 2, snappedY + moving.height].find((v) =>
      yTargets.some((t) => Math.abs(t - v) < 0.5)
    );
    if (hitY !== undefined) guides.push({ axis: 'y', position: Math.round(hitY) });
  }

  return { x: Math.round(snappedX), y: Math.round(snappedY), guides };
}

// Offsets are relative to the layer, so dragging a layer moves its entire path.
// Easing belongs to the destination. An implicit origin at t=0 lets one later
// keyframe animate a slide without changing the resting position in the editor.
export function sampleDeckPosition(path: DeckPositionKeyframe[], timeSec: number) {
  let previous = { timeSec: 0, offsetX: 0, offsetY: 0 };
  for (const point of path) {
    if (timeSec < point.timeSec) {
      const t = Math.max(0, (timeSec - previous.timeSec) / (point.timeSec - previous.timeSec));
      const progress = point.easing === 'smooth' ? t * t * (3 - 2 * t)
        : point.easing === 'out' ? easeOutCubic(t)
        : point.easing === 'hold' ? 0 : t;
      return {
        offsetX: previous.offsetX + progress * (point.offsetX - previous.offsetX),
        offsetY: previous.offsetY + progress * (point.offsetY - previous.offsetY),
      };
    }
    previous = point;
  }
  return { offsetX: previous.offsetX, offsetY: previous.offsetY };
}

export interface EvaluatedMotionTransform {
  visible: boolean;
  offsetX: number;
  offsetY: number;
  scale: number;
  rotationDeg: number;
  opacity: number; // 0..1
  blurPx: number;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Pure frame-accurate motion evaluator shared by BOTH live DOM timeline playback
 * and the offline HTML5 Canvas .webm video exporter.
 */
export function evaluateElementMotionAtTime(
  el: DeckCanvasElement,
  sceneDurationSec: number,
  timeSec: number
): EvaluatedMotionTransform {
  const baseOpacity = Math.max(0, Math.min(1, (el.opacity ?? 100) / 100));
  const anim = el.animation;
  const start = anim?.startSec ?? 0;
  const end = anim?.endSec ?? sceneDurationSec;

  if (timeSec < start - 0.001 || timeSec > end + 0.001) {
    return { visible: false, offsetX: 0, offsetY: 0, scale: 1, rotationDeg: 0, opacity: 0, blurPx: 0 };
  }

  const localT = Math.max(0, timeSec - start);
  const remaining = Math.max(0, end - timeSec);
  const enterDur = Math.max(0.15, (anim?.durationMs ?? 550) / 1000);
  const exitDur = 0.35;

  const position = el.motionPath?.length ? sampleDeckPosition(el.motionPath, timeSec) : undefined;
  let offsetX = position?.offsetX ?? 0;
  let offsetY = position?.offsetY ?? 0;
  let scale = 1;
  let rotationDeg = 0;
  let opacity = baseOpacity;
  let blurPx = 0;

  // Enter preset
  if (anim?.enter && anim.enter !== 'none' && localT < enterDur) {
    const p = easeOutCubic(localT / enterDur);
    if (anim.enter === 'fade') opacity *= p;
    else if (anim.enter === 'rise') { opacity *= p; offsetY += (1 - p) * 48; }
    else if (anim.enter === 'pop') { opacity *= Math.min(1, p * 1.4); scale *= 0.65 + p * 0.35; }
    else if (anim.enter === 'scale') { opacity *= p; scale *= 0.85 + p * 0.15; }
    else if (anim.enter === 'slide-left') { opacity *= p; offsetX += (1 - p) * -72; }
    else if (anim.enter === 'slide-right') { opacity *= p; offsetX += (1 - p) * 72; }
    else if (anim.enter === 'blur-in') { opacity *= p; blurPx += (1 - p) * 14; }
  }

  // Continuous emphasis preset
  const emph = anim?.emphasis || 'none';
  if (emph === 'pulse') {
    scale *= 1 + Math.sin(timeSec * Math.PI * 1.8) * 0.035;
  } else if (emph === 'float') {
    offsetY += Math.sin(timeSec * Math.PI * 1.1) * 10;
  } else if (emph === 'ken-burns') {
    const span = Math.max(0.5, end - start);
    scale *= 1 + Math.min(1, localT / span) * 0.12;
  } else if (emph === 'spin') {
    rotationDeg += (localT * 36) % 360;
  } else if (emph === 'wiggle') {
    rotationDeg += Math.sin(timeSec * Math.PI * 3.5) * 3.5;
  }

  // Exit preset
  if (anim?.exit && anim.exit !== 'none' && remaining < exitDur) {
    const p = easeOutCubic(remaining / exitDur);
    if (anim.exit === 'fade') opacity *= p;
    else if (anim.exit === 'sink') { opacity *= p; offsetY += (1 - p) * 36; }
    else if (anim.exit === 'scale-out') { opacity *= p; scale *= 0.82 + p * 0.18; }
    else if (anim.exit === 'slide-out') { opacity *= p; offsetX += (1 - p) * 64; }
  }

  return { visible: true, offsetX, offsetY, scale, rotationDeg, opacity, blurPx };
}

/**
 * Magic Animate — assigns tasteful staggered editorial motion choreography
 * across every element on a slide in 1 click.
 */
export function applyMagicAnimateChoreography(slide: DeckSlide): DeckSlide {
  const dur = slide.sceneDurationSec || 5;
  const sorted = [...(slide.elements || [])].sort((a, b) => a.y - b.y || a.x - b.x);
  const byId = new Map<string, DeckElementAnimation>();
  sorted.forEach((el, idx) => {
    const startSec = Number(Math.min(dur * 0.55, idx * 0.22).toFixed(2));
    const enter: DeckEnterAnimation =
      el.kind === 'image' ? 'blur-in' : el.kind === 'shape' ? 'pop' : el.kind === 'text' ? 'rise' : 'fade';
    const emphasis: DeckEmphasisAnimation = el.kind === 'image' ? 'ken-burns' : 'none';
    byId.set(el.id, {
      enter,
      emphasis,
      exit: 'fade',
      order: idx + 1,
      durationMs: el.kind === 'image' ? 700 : 520,
      delayMs: 0,
      startSec,
      endSec: dur,
    });
  });

  return {
    ...slide,
    sceneDurationSec: dur,
    elements: (slide.elements || []).map((el) => ({
      ...el,
      animation: byId.get(el.id) || el.animation,
    })),
  };
}

export function convertSlideToFreeCanvas(slide: DeckSlide, headingFont: DeckFontFamily = 'DM Sans'): DeckSlide {
  if (slide.elements && slide.elements.length > 0) return slide;
  const isDark = slide.surface === 'ink';
  const ink = isDark ? '#f5f6f8' : '#181a1f';
  const muted = isDark ? '#b4bac6' : '#565d6a';
  const accent = isDark ? '#ffffff' : '#181a1f';
  const cardFill = isDark ? '#23262e' : '#f4f5f7';
  const elements: DeckCanvasElement[] = [];
  let z = 1;

  if (slide.kicker) {
    elements.push(createDeckCanvasElement('text', { x: 84, y: 60, width: 640, height: 34, zIndex: z++, text: slide.kicker, role: 'kicker', fontFamily: 'DM Sans', fontSize: 16, fontWeight: 600, color: muted, letterSpacing: 0.08 }));
  }

  if (slide.layout === 'title') {
    elements.push(createDeckCanvasElement('text', { x: 84, y: 185, width: slide.mediaUrl ? 620 : 1080, height: 220, zIndex: z++, text: slide.title || 'Untitled presentation', role: 'display', fontFamily: headingFont, fontSize: 96, fontWeight: 400, italic: headingFont === 'Instrument Serif', color: ink, lineHeight: 0.98 }));
    if (slide.subtitle) elements.push(createDeckCanvasElement('text', { x: 84, y: 500, width: 720, height: 76, zIndex: z++, text: slide.subtitle, role: 'body', fontFamily: 'DM Sans', fontSize: 26, fontWeight: 400, color: muted, lineHeight: 1.35 }));
    if (slide.mediaUrl) elements.push(createDeckCanvasElement('image', { x: 730, y: 110, width: 470, height: 500, zIndex: z++, src: slide.mediaUrl, alt: slide.title, objectFit: 'contain', borderRadius: 16 }));
  } else {
    elements.push(createDeckCanvasElement('text', { x: 84, y: 110, width: 1080, height: 96, zIndex: z++, text: slide.title || 'Slide title', role: 'heading', fontFamily: headingFont, fontSize: 54, fontWeight: headingFont === 'Instrument Serif' ? 400 : 600, color: ink, lineHeight: 1.08 }));
    if (slide.subtitle) elements.push(createDeckCanvasElement('text', { x: 84, y: 212, width: 920, height: 58, zIndex: z++, text: slide.subtitle, role: 'body', fontFamily: 'DM Sans', fontSize: 22, fontWeight: 400, color: muted, lineHeight: 1.4 }));
    if (slide.layout === 'metrics' && slide.metrics.length > 0) {
      const cols = Math.min(3, slide.metrics.length);
      const gap = 28;
      const cardW = Math.floor((1112 - gap * (cols - 1)) / cols);
      slide.metrics.slice(0, 3).forEach((m, i) => {
        const cx = 84 + i * (cardW + gap);
        elements.push(
          createDeckCanvasElement('shape', { x: cx, y: 310, width: cardW, height: 220, zIndex: z++, shapeType: 'rounded', fill: cardFill, borderRadius: 18, strokeWidth: 0 }),
          createDeckCanvasElement('text', { x: cx + 28, y: 342, width: cardW - 56, height: 32, zIndex: z++, text: m.label, role: 'caption', fontSize: 17, fontWeight: 500, color: muted }),
          createDeckCanvasElement('text', { x: cx + 28, y: 386, width: cardW - 56, height: 74, zIndex: z++, text: m.value, role: 'display', fontFamily: headingFont, fontSize: 60, fontWeight: 600, color: accent }),
          createDeckCanvasElement('text', { x: cx + 28, y: 472, width: cardW - 56, height: 30, zIndex: z++, text: m.delta, role: 'caption', fontSize: 16, fontWeight: 500, color: '#15803d' })
        );
      });
    } else if (slide.chartData) {
      elements.push(createDeckCanvasElement('chart', { x: 84, y: 290, width: 1112, height: 340, zIndex: z++, chartData: structuredClone(slide.chartData), fill: isDark ? '#1e2128' : '#ffffff' }));
    } else if (slide.tableData) {
      elements.push(createDeckCanvasElement('table', { x: 84, y: 290, width: 1112, height: 300, zIndex: z++, tableData: structuredClone(slide.tableData), color: ink, fill: isDark ? '#1e2128' : '#ffffff' }));
    } else if (slide.bullets.length > 0) {
      elements.push(createDeckCanvasElement('text', { x: 84, y: 296, width: slide.mediaUrl ? 620 : 1040, height: 320, zIndex: z++, text: slide.bullets.map((b) => `•  ${b}`).join('\n\n'), role: 'body', fontFamily: 'DM Sans', fontSize: 24, fontWeight: 400, color: ink, lineHeight: 1.45 }));
    }
    if (slide.mediaUrl) elements.push(createDeckCanvasElement('image', { x: 740, y: 240, width: 456, height: 390, zIndex: z++, src: slide.mediaUrl, alt: slide.title, objectFit: 'contain', borderRadius: 16 }));
  }

  return { ...slide, backgroundColor: getSlideBgColor(slide), elements };
}

export function applyThemePresetToSlide(slide: DeckSlide, preset: DeckThemePreset): DeckSlide {
  const nextEls = slide.elements?.map((el) => {
    if (el.kind === 'text') {
      const isDisplay = el.role === 'display' || el.role === 'heading';
      const isMuted = el.role === 'caption' || el.role === 'kicker';
      return { ...el, color: isMuted ? preset.muted : preset.ink, fontFamily: isDisplay ? preset.headingFont : el.role === 'body' ? preset.bodyFont : el.fontFamily };
    }
    if (el.kind === 'shape' && el.shapeType !== 'line' && el.shapeType !== 'arrow' && el.shapeType !== 'divider') {
      return { ...el, fill: preset.secondary };
    }
    if (el.kind === 'link') return { ...el, fill: preset.accent, color: '#ffffff' };
    return el;
  });
  return { ...slide, backgroundColor: preset.background, backgroundGradient: null, surface: isDarkHex(preset.background) ? 'ink' : 'paper', elements: nextEls };
}

function makeEditorialHeader(brandLabel: string, section: string, num: string, color: string): DeckCanvasElement[] {
  return [
    createDeckCanvasElement('text', { x: 76, y: 52, width: 220, height: 34, zIndex: 2, text: brandLabel, role: 'kicker', fontFamily: 'DM Sans', fontSize: 19, fontWeight: 600, color }),
    createDeckCanvasElement('text', { x: 740, y: 54, width: 464, height: 34, zIndex: 2, text: `${section}  /  ${num}`, role: 'caption', fontFamily: 'DM Sans', fontSize: 17, fontWeight: 400, color, align: 'right' }),
  ];
}

export function createEditorialShowcaseDeckState(): DeckState {
  const slides: DeckSlide[] = [
    {
      id: 'ed_1', layout: 'title', surface: 'cream', backgroundColor: '#FFF0BC', transition: 'fade', transitionDurationSec: 0.4, transitionEase: 'out', sceneDurationSec: 5,
      status: 'approved', owner: 'Studio', kicker: 'Flora', title: 'Form in motion.', subtitle: 'An exhibition of shape, color and movement', bullets: [], metrics: [], mediaUrl: swallowtailImg,
      speakerNotes: 'Open with the swallowtail study. Invite the audience to notice the symmetry and warm color accent along each wing edge.', stepBuildEnabled: false,
      elements: [
        ...makeEditorialHeader('Flora', 'Botanical studies', '01', '#181a1f'),
        createDeckCanvasElement('text', { x: 74, y: 180, width: 620, height: 330, zIndex: 5, text: 'Form in\nmotion.', role: 'display', fontFamily: 'Instrument Serif', fontSize: 162, fontWeight: 400, italic: true, color: '#181a1f', lineHeight: 0.94, letterSpacing: -0.02, animation: { enter: 'rise', emphasis: 'none', exit: 'fade', order: 1, durationMs: 600, delayMs: 0, startSec: 0, endSec: 5 } }),
        createDeckCanvasElement('text', { x: 78, y: 604, width: 600, height: 42, zIndex: 5, text: 'An exhibition of shape, color and movement', role: 'body', fontFamily: 'DM Sans', fontSize: 23, fontWeight: 400, color: '#2b2a25', animation: { enter: 'fade', emphasis: 'none', exit: 'fade', order: 2, durationMs: 500, delayMs: 0, startSec: 0.25, endSec: 5 } }),
        createDeckCanvasElement('image', { x: 615, y: 120, width: 590, height: 530, zIndex: 4, src: swallowtailImg, alt: 'Tiger swallowtail botanical study', objectFit: 'contain', borderRadius: 0, animation: { enter: 'blur-in', emphasis: 'ken-burns', exit: 'fade', order: 3, durationMs: 750, delayMs: 0, startSec: 0.15, endSec: 5 } }),
      ],
    },
    {
      id: 'ed_2', layout: 'split', surface: 'cream', backgroundColor: '#FAF7F0', transition: 'fade', transitionDurationSec: 0.4, transitionEase: 'out', sceneDurationSec: 5,
      status: 'approved', owner: 'Studio', kicker: 'Flora', title: 'Living color.', subtitle: 'Backlit petals reveal layered crimson and amber pigment structures.', bullets: [], metrics: [], mediaUrl: poppyImg,
      speakerNotes: 'Highlight how translucent scarlet petals change warmth from morning gallery light to evening spotlights.', stepBuildEnabled: false,
      elements: [
        ...makeEditorialHeader('Flora', 'Pigment studies', '02', '#261d1a'),
        createDeckCanvasElement('text', { x: 74, y: 175, width: 520, height: 280, zIndex: 5, text: 'Living\ncolor.', role: 'display', fontFamily: 'Instrument Serif', fontSize: 148, fontWeight: 400, italic: true, color: '#1f1816', lineHeight: 0.94 }),
        createDeckCanvasElement('text', { x: 78, y: 510, width: 470, height: 110, zIndex: 5, text: 'Paper-thin poppy petals act like natural stained glass, shifting between vermilion and warm saffron under gallery daylight.', role: 'body', fontFamily: 'DM Sans', fontSize: 22, fontWeight: 400, color: '#4c3f3a', lineHeight: 1.42 }),
        createDeckCanvasElement('image', { x: 590, y: 100, width: 620, height: 550, zIndex: 4, src: poppyImg, alt: 'Oriental poppy flower study', objectFit: 'contain', borderRadius: 12 }),
      ],
    },
    {
      id: 'ed_3', layout: 'split', surface: 'paper', backgroundColor: '#FDF1EE', transition: 'slide', transitionDurationSec: 0.45, transitionEase: 'out', sceneDurationSec: 4.5,
      status: 'review', owner: 'Studio', kicker: 'Flora', title: 'Soft structures.', subtitle: 'Delicate curvature balances strength and air flow.', bullets: [], metrics: [], mediaUrl: petalImg,
      speakerNotes: 'Use this pause slide to transition from color theory into tactile material composition.', stepBuildEnabled: false,
      elements: [
        ...makeEditorialHeader('Flora', 'Surface geometry', '03', '#2e1d1a'),
        createDeckCanvasElement('text', { x: 74, y: 185, width: 540, height: 260, zIndex: 5, text: 'Soft\nstructures.', role: 'display', fontFamily: 'Instrument Serif', fontSize: 136, fontWeight: 400, italic: true, color: '#241816', lineHeight: 0.96 }),
        createDeckCanvasElement('text', { x: 78, y: 518, width: 470, height: 96, zIndex: 5, text: 'A single petal spans over forty times its thickness without rigid framing—guided only by micro-ribs along its edge.', role: 'body', fontFamily: 'DM Sans', fontSize: 22, fontWeight: 400, color: '#59423e', lineHeight: 1.42 }),
        createDeckCanvasElement('image', { x: 610, y: 145, width: 590, height: 470, zIndex: 4, src: petalImg, alt: 'Crimson petal surface study', objectFit: 'contain', borderRadius: 16 }),
      ],
    },
    {
      id: 'ed_4', layout: 'metrics', surface: 'paper', backgroundColor: '#F2F5EE', transition: 'fade', transitionDurationSec: 0.4, transitionEase: 'out', sceneDurationSec: 5,
      status: 'approved', owner: 'Curatorial', kicker: 'Flora', title: 'A closer look.', subtitle: 'Archive scale prepared for the spring exhibition', bullets: [], metrics: [],
      speakerNotes: 'Walk briefly through the collection numbers before switching to attendance forecast.', stepBuildEnabled: false,
      elements: [
        ...makeEditorialHeader('Flora', 'Archive index', '04', '#1d241b'),
        createDeckCanvasElement('text', { x: 76, y: 148, width: 760, height: 120, zIndex: 5, text: 'A closer look.', role: 'display', fontFamily: 'Instrument Serif', fontSize: 112, fontWeight: 400, italic: true, color: '#1a2018', lineHeight: 1.0 }),
        ...[
          { x: 76, label: 'Pressed specimens', val: '1,240', note: 'Cataloged high-res plates', bg: '#e3ebd9' },
          { x: 462, label: 'Field recordings', val: '64', note: 'Ambient habitat audio clips', bg: '#e8e4f3' },
          { x: 848, label: 'Gallery rooms', val: '05', note: 'Daylight-tuned spaces', bg: '#f9e6d6' },
        ].flatMap((c, i) => [
          createDeckCanvasElement('shape', { x: c.x, y: 340, width: 356, height: 256, zIndex: 3 + i, shapeType: 'rounded', fill: c.bg, borderRadius: 20, strokeWidth: 0 }),
          createDeckCanvasElement('text', { x: c.x + 32, y: 382, width: 292, height: 34, zIndex: 10 + i, text: c.label, role: 'caption', fontFamily: 'DM Sans', fontSize: 18, fontWeight: 500, color: '#3b4036' }),
          createDeckCanvasElement('text', { x: c.x + 32, y: 428, width: 292, height: 92, zIndex: 10 + i, text: c.val, role: 'display', fontFamily: 'Instrument Serif', fontSize: 82, fontWeight: 400, color: '#181a1f' }),
          createDeckCanvasElement('text', { x: c.x + 32, y: 530, width: 292, height: 32, zIndex: 10 + i, text: c.note, role: 'caption', fontFamily: 'DM Sans', fontSize: 16, fontWeight: 400, color: '#53594d' }),
        ]),
      ],
    },
    {
      id: 'ed_5', layout: 'chart', surface: 'paper', backgroundColor: '#EEF2FC', transition: 'push', transitionDurationSec: 0.45, transitionEase: 'out', sceneDurationSec: 5,
      status: 'draft', owner: 'Operations', kicker: 'Flora', title: 'Visitor flow.', subtitle: 'Projected weekly attendance across opening month', bullets: [], metrics: [],
      speakerNotes: 'Click the chart directly to edit data rows or switch to Line/Donut.', stepBuildEnabled: false,
      elements: [
        ...makeEditorialHeader('Flora', 'Opening schedule', '05', '#1b2136'),
        createDeckCanvasElement('text', { x: 76, y: 122, width: 640, height: 110, zIndex: 5, text: 'Visitor flow.', role: 'display', fontFamily: 'Instrument Serif', fontSize: 98, fontWeight: 400, italic: true, color: '#181e30', lineHeight: 1.0 }),
        createDeckCanvasElement('chart', { x: 76, y: 266, width: 1128, height: 360, zIndex: 4, fill: '#ffffff', stroke: '#dce2f2', strokeWidth: 1, borderRadius: 18, chartData: { chartType: 'bar', unit: 'visitors', seriesNames: ['Daytime', 'Evening'], rows: [{ label: 'Week 1', values: [1420, 680] }, { label: 'Week 2', values: [1680, 740] }, { label: 'Week 3', values: [1950, 920] }, { label: 'Week 4', values: [2240, 1180] }] } }),
      ],
    },
    {
      id: 'ed_6', layout: 'closing', surface: 'paper', backgroundColor: '#FAF4FF', transition: 'fade', transitionDurationSec: 0.4, transitionEase: 'out', sceneDurationSec: 5,
      status: 'approved', owner: 'Studio', kicker: 'Flora', title: 'Field notes.', subtitle: 'Press preview opens Thursday at 6:00 PM', bullets: [], metrics: [], mediaUrl: poppyImg,
      speakerNotes: 'Close with Q&A and invite guests to explore the digital field guide.', stepBuildEnabled: false,
      elements: [
        ...makeEditorialHeader('Flora', 'Closing note', '06', '#261a33'),
        createDeckCanvasElement('text', { x: 74, y: 185, width: 560, height: 280, zIndex: 5, text: 'Field\nnotes.', role: 'display', fontFamily: 'Instrument Serif', fontSize: 152, fontWeight: 400, italic: true, color: '#1e1528', lineHeight: 0.94 }),
        createDeckCanvasElement('text', { x: 78, y: 495, width: 470, height: 72, zIndex: 5, text: 'Press preview opens Thursday at 6:00 PM in the North Conservatory.', role: 'body', fontFamily: 'DM Sans', fontSize: 22, fontWeight: 400, color: '#4d3e5e', lineHeight: 1.4 }),
        createDeckCanvasElement('link', { x: 78, y: 586, width: 256, height: 54, zIndex: 6, text: 'Back to cover →', fill: '#181a1f', color: '#ffffff', borderRadius: 999, fontSize: 18, fontWeight: 500, link: { type: 'slide', target: '1', label: 'Back to cover' } }),
        createDeckCanvasElement('image', { x: 615, y: 118, width: 590, height: 520, zIndex: 4, src: poppyImg, alt: 'Closing botanical study', objectFit: 'contain', borderRadius: 12 }),
      ],
    },
  ];
  return {
    version: 2, mode: 'edit', viewFormat: 'slides', formatId: 'presentation-16x9', canvasWidth: 1280, canvasHeight: 720,
    brandKit: { locked: false, footerText: 'Flora · Opening night', logoLabel: 'Flora', accentColor: '#181a1f', headingFont: 'editorial' },
    reviewRoom: { roomId: 'flora_opening_night', title: 'Flora — Opening night', subtitle: 'An exhibition of shape, color and movement', ctaLabel: 'Confirm RSVP', linkedBoardIds: [] },
    slides, walkthroughChapters: [], aspectRatio: '16:9',
  };
}

export function createPosterShowcaseDeckState(): DeckState {
  return {
    version: 2, mode: 'edit', viewFormat: 'slides', formatId: 'poster-a3', canvasWidth: 1080, canvasHeight: 1528,
    brandKit: { locked: false, footerText: 'Exhibition Poster', logoLabel: 'Flora', accentColor: '#181a1f', headingFont: 'editorial' },
    reviewRoom: { roomId: `poster_${Date.now().toString(36)}`, title: 'Exhibition Poster', subtitle: 'Print-ready A3 poster', ctaLabel: 'RSVP', linkedBoardIds: [] },
    slides: [{
      id: nextDeckElId('sl'), layout: 'title', surface: 'cream', backgroundColor: '#FAF5E8', transition: 'fade', sceneDurationSec: 5,
      status: 'approved', owner: 'Studio', kicker: 'SPRING 2027', title: 'Flora Exhibition', subtitle: 'Botanical studies in light and movement', bullets: [], metrics: [], speakerNotes: 'Export as 2x PNG or PDF for print.', stepBuildEnabled: false,
      elements: [
        createDeckCanvasElement('text', { x: 84, y: 82, width: 500, height: 38, zIndex: 2, text: 'NORTH CONSERVATORY  ·  MAY 14–AUG 30', role: 'kicker', fontFamily: 'DM Sans', fontSize: 20, fontWeight: 600, color: '#5c5243', letterSpacing: 0.08 }),
        createDeckCanvasElement('text', { x: 80, y: 150, width: 920, height: 360, zIndex: 5, text: 'Wild\nColor.', role: 'display', fontFamily: 'Instrument Serif', fontSize: 224, fontWeight: 400, italic: true, color: '#1d1915', lineHeight: 0.88 }),
        createDeckCanvasElement('image', { x: 160, y: 510, width: 760, height: 720, zIndex: 4, src: poppyImg, alt: 'Poppy poster centerpiece', objectFit: 'contain', maskShape: 'arch' }),
        createDeckCanvasElement('text', { x: 84, y: 1270, width: 640, height: 110, zIndex: 5, text: 'Opening night preview\nThursday at 6:00 PM · Free entry', role: 'body', fontFamily: 'DM Sans', fontSize: 32, fontWeight: 500, color: '#2b251f', lineHeight: 1.32 }),
        createDeckCanvasElement('qr', { x: 816, y: 1244, width: 180, height: 180, zIndex: 6, qrValue: 'https://calque.app/deck', fill: '#ffffff', color: '#1d1915', borderRadius: 16 }),
      ],
    }],
    walkthroughChapters: [], aspectRatio: '16:9',
  };
}

export function createSocialSquareDeckState(): DeckState {
  return {
    version: 2, mode: 'edit', viewFormat: 'slides', formatId: 'instagram-post', canvasWidth: 1080, canvasHeight: 1080,
    brandKit: { locked: false, footerText: 'Social Post', logoLabel: 'CALQUE', accentColor: '#3b4be0', headingFont: 'editorial' },
    reviewRoom: { roomId: `social_${Date.now().toString(36)}`, title: 'Instagram Post', subtitle: '1:1 launch graphic', ctaLabel: 'View post', linkedBoardIds: [] },
    slides: [{
      id: nextDeckElId('sl'), layout: 'title', surface: 'cream', backgroundColor: '#FFF0BC', transition: 'fade', sceneDurationSec: 4,
      status: 'approved', owner: 'Studio', kicker: 'LAUNCH', title: 'Form in motion.', subtitle: 'Now open through August', bullets: [], metrics: [], speakerNotes: 'Square 1080x1080 export ready for Instagram & LinkedIn.', stepBuildEnabled: false,
      elements: [
        createDeckCanvasElement('shape', { x: 76, y: 76, width: 220, height: 52, zIndex: 3, shapeType: 'pill', fill: '#181a1f', label: 'NOW OPEN', color: '#ffffff', fontSize: 20, borderRadius: 999 }),
        createDeckCanvasElement('text', { x: 76, y: 170, width: 640, height: 290, zIndex: 5, text: 'Form in\nmotion.', role: 'display', fontFamily: 'Instrument Serif', fontSize: 156, fontWeight: 400, italic: true, color: '#181a1f', lineHeight: 0.92 }),
        createDeckCanvasElement('image', { x: 430, y: 310, width: 610, height: 610, zIndex: 4, src: swallowtailImg, alt: 'Swallowtail social graphic', objectFit: 'contain' }),
        createDeckCanvasElement('text', { x: 76, y: 928, width: 640, height: 56, zIndex: 5, text: 'May 14 – Aug 30  ·  North Conservatory', role: 'body', fontFamily: 'DM Sans', fontSize: 28, fontWeight: 500, color: '#3b372c' }),
      ],
    }],
    walkthroughChapters: [], aspectRatio: '16:9',
  };
}

export function createReelMotionDeckState(): DeckState {
  return {
    version: 2, mode: 'edit', viewFormat: 'slides', formatId: 'story-reel', canvasWidth: 1080, canvasHeight: 1920,
    brandKit: { locked: false, footerText: 'Animated Reel', logoLabel: 'Flora', accentColor: '#ea5216', headingFont: 'editorial' },
    reviewRoom: { roomId: `reel_${Date.now().toString(36)}`, title: 'Animated Reel', subtitle: '9:16 vertical motion video', ctaLabel: 'Watch', linkedBoardIds: [] },
    slides: [
      {
        id: nextDeckElId('sl'), layout: 'title', surface: 'cream', backgroundColor: '#FFF0BC', transition: 'fade', transitionDurationSec: 0.4, transitionEase: 'out', sceneDurationSec: 4,
        status: 'approved', owner: 'Studio', kicker: 'REEL 01', title: 'Form in motion.', subtitle: 'Opening Friday', bullets: [], metrics: [], speakerNotes: 'Press Play in Timeline or export .webm video!', stepBuildEnabled: false,
        elements: [
          createDeckCanvasElement('text', { x: 96, y: 200, width: 888, height: 42, zIndex: 2, text: 'BOTANICAL ARCHIVE  ·  01', role: 'kicker', fontFamily: 'DM Sans', fontSize: 26, fontWeight: 600, color: '#5e5640', align: 'center', animation: { enter: 'fade', emphasis: 'none', exit: 'fade', order: 1, durationMs: 450, delayMs: 0, startSec: 0, endSec: 4 } }),
          createDeckCanvasElement('text', { x: 80, y: 290, width: 920, height: 340, zIndex: 5, text: 'Form in\nmotion.', role: 'display', fontFamily: 'Instrument Serif', fontSize: 184, fontWeight: 400, italic: true, color: '#181a1f', align: 'center', lineHeight: 0.9, animation: { enter: 'rise', emphasis: 'none', exit: 'sink', order: 2, durationMs: 650, delayMs: 0, startSec: 0.15, endSec: 4 } }),
          createDeckCanvasElement('image', { x: 90, y: 690, width: 900, height: 820, zIndex: 4, src: swallowtailImg, alt: 'Swallowtail hero', objectFit: 'contain', animation: { enter: 'blur-in', emphasis: 'ken-burns', exit: 'fade', order: 3, durationMs: 800, delayMs: 0, startSec: 0.2, endSec: 4 } }),
          createDeckCanvasElement('shape', { x: 240, y: 1580, width: 600, height: 108, zIndex: 6, shapeType: 'pill', fill: '#181a1f', label: 'Opening Friday →', color: '#ffffff', fontSize: 38, borderRadius: 999, animation: { enter: 'pop', emphasis: 'pulse', exit: 'fade', order: 4, durationMs: 550, delayMs: 0, startSec: 0.65, endSec: 4 } }),
        ],
      },
      {
        id: nextDeckElId('sl'), layout: 'split', surface: 'cream', backgroundColor: '#FDF1EE', transition: 'slide', transitionDurationSec: 0.4, transitionEase: 'out', sceneDurationSec: 4,
        status: 'approved', owner: 'Studio', kicker: 'REEL 02', title: 'Living color.', subtitle: 'North Conservatory', bullets: [], metrics: [], speakerNotes: 'Scene 2 of animated vertical promo.', stepBuildEnabled: false,
        elements: [
          createDeckCanvasElement('text', { x: 80, y: 260, width: 920, height: 340, zIndex: 5, text: 'Living\ncolor.', role: 'display', fontFamily: 'Instrument Serif', fontSize: 196, fontWeight: 400, italic: true, color: '#241816', align: 'center', lineHeight: 0.9, animation: { enter: 'rise', emphasis: 'none', exit: 'fade', order: 1, durationMs: 600, delayMs: 0, startSec: 0.1, endSec: 4 } }),
          createDeckCanvasElement('image', { x: 110, y: 680, width: 860, height: 860, zIndex: 4, src: poppyImg, alt: 'Oriental poppy', objectFit: 'contain', maskShape: 'circle', animation: { enter: 'pop', emphasis: 'float', exit: 'scale-out', order: 2, durationMs: 700, delayMs: 0, startSec: 0.25, endSec: 4 } }),
          createDeckCanvasElement('text', { x: 120, y: 1620, width: 840, height: 64, zIndex: 5, text: 'Reserve free entry · calque.app', role: 'body', fontFamily: 'DM Sans', fontSize: 34, fontWeight: 500, color: '#59423e', align: 'center', animation: { enter: 'fade', emphasis: 'none', exit: 'fade', order: 3, durationMs: 500, delayMs: 0, startSec: 0.7, endSec: 4 } }),
        ],
      },
    ],
    walkthroughChapters: [], aspectRatio: '16:9',
  };
}

export function createBlankDeckState(title = 'Untitled deck', formatId = 'presentation-16x9'): DeckState {
  const preset = DECK_FORMAT_PRESETS.find((f) => f.id === formatId) || DECK_FORMAT_PRESETS[0];
  const w = preset.width;
  const h = preset.height;
  return {
    version: 2, mode: 'edit', viewFormat: 'slides', formatId: preset.id, canvasWidth: w, canvasHeight: h,
    brandKit: { locked: false, footerText: title, logoLabel: 'CALQUE', accentColor: '#181a1f', headingFont: 'geometric' },
    reviewRoom: { roomId: `deck_${Date.now().toString(36)}`, title, subtitle: 'Presentation deck', ctaLabel: 'Share feedback', linkedBoardIds: [] },
    slides: [{
      id: nextDeckElId('sl'), layout: 'title', surface: 'paper', backgroundColor: '#ffffff', transition: 'fade', transitionDurationSec: 0.35, transitionEase: 'out', sceneDurationSec: 5,
      status: 'draft', owner: 'You', kicker: '', title, subtitle: 'Add a subtitle', bullets: [], metrics: [], speakerNotes: '', stepBuildEnabled: false,
      elements: [
        createDeckCanvasElement('text', { x: Math.round(w * 0.14), y: Math.round(h * 0.32), width: Math.round(w * 0.72), height: Math.round(h * 0.2), zIndex: 2, text: title, role: 'display', fontFamily: 'Instrument Serif', fontSize: Math.round(Math.min(w, h) * 0.14), fontWeight: 400, color: '#181a1f', align: 'center', lineHeight: 1.0 }),
        createDeckCanvasElement('text', { x: Math.round(w * 0.22), y: Math.round(h * 0.56), width: Math.round(w * 0.56), height: 54, zIndex: 3, text: 'Add a subtitle', role: 'body', fontFamily: 'DM Sans', fontSize: Math.max(18, Math.round(Math.min(w, h) * 0.03)), fontWeight: 400, color: '#6b7280', align: 'center' }),
      ],
    }],
    walkthroughChapters: [], aspectRatio: '16:9',
  };
}

export function getSlideTransitionStyle(
  transition: DeckSlideTransition | 'none',
  durationSec = 0.4,
  ease: DeckTransitionEase = 'out'
): { animation: string; transitionDuration: string } {
  const dur = `${Math.max(0.1, Math.min(2, durationSec))}s`;
  const timing =
    ease === 'in-out' ? 'cubic-bezier(0.45, 0, 0.55, 1)'
      : ease === 'linear' ? 'linear'
      : ease === 'crisp' ? 'cubic-bezier(0.16, 1, 0.3, 1)'
      : 'cubic-bezier(0.23, 1, 0.32, 1)';
  if (transition === 'none') return { animation: 'none', transitionDuration: '0s' };
  const name =
    transition === 'slide' ? 'deckSlideInRight'
      : transition === 'push' ? 'deckSlidePush'
      : transition === 'scale' ? 'deckSlideScale'
      : 'deckSlideFade';
  return { animation: `${name} ${dur} ${timing} both`, transitionDuration: dur };
}
