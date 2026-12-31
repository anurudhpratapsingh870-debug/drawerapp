import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AspectRatioLockButton,
  BorderSideMatrix,
  type BorderPresetId,
  ColorSwatchChip,
  CornerRadiusControl,
  InspectorSection,
  MotionCurveEditor,
  ScrubbableNumberField,
} from './controls';
import {
  AlignCenter,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  BarChart3,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Eraser,
  Eye,
  EyeOff,
  Film,
  FlipHorizontal2,
  Folder,
  Highlighter,
  Image as ImageIcon,
  Layers,
  Link2,
  List,
  ListOrdered,
  Lock,
  Mic,
  Minus,
  Paintbrush,
  Palette,
  PenTool,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  RotateCw,
  Search,
  Sparkles,
  Square,
  Star,
  Table2,
  Trash2,
  Type,
  Ungroup,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import type { SceneDocument } from '../../types/excalidraw';
import {
  DECK_CANVAS_HEIGHT,
  DECK_CANVAS_WIDTH,
  DECK_FORMAT_PRESETS,
  DECK_LAYOUT_META,
  DECK_STARTER_MEDIA,
  DECK_THEME_PRESETS,
  PHOTO_FILTER_PRESETS,
  type DeckBlendMode,
  type DeckCanvasElement,
  type DeckChartType,
  type DeckEmphasisAnimation,
  type DeckEnterAnimation,
  type DeckExitAnimation,
  type DeckFontFamily,
  type DeckImageMask,
  type DeckMotionCurve,
  type DeckShapeType,
  type DeckSlide,
  type DeckSlideLayout,
  type DeckSlideTransition,
  type DeckTransitionEase,
  compileDeckImageFilter,
  getContrastRatio,
  getElementDisplayName,
  getSlideBgColor,
  getWcagBadge,
  parseChartCsv,
  pickBestContrastInk,
  serializeChartCsv,
} from '../../utils/deckEngine';
import { uploadBlobToServer } from '../../services/workspaceApi';
import { putVaultBlob } from '../../utils/offlineVault';
import {
  Button,
  Checkbox,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Textarea,
  VelumSelect,
} from '../ui';
import { DeckColorPicker } from './DeckColorPicker';
import { DeckSliderField } from './DeckSliderField';
import { DECK_VECTOR_ICONS } from './DeckVectorIcons';
import {
  DECK_CURATED_FONTS,
  canFontBeBold,
  clampFontWeight,
  ensureAllDeckFontsLoaded,
  ensureDeckFontLoaded,
  getDeckFontCss,
  getFontAvailableWeights,
} from '../../utils/deckFonts';

export interface DeckObjectInspectorProps {
  slide: DeckSlide;
  allSlides: DeckSlide[];
  allScenes: SceneDocument[];
  selectedElement: DeckCanvasElement | null;
  canvasWidth?: number;
  canvasHeight?: number;
  formatId?: string;
  showPageNumbers?: boolean;
  showFooterBar?: boolean;
  showBleed?: boolean;
  requestedTab?: { tab: 'design' | 'layers' | 'animate'; nonce: number } | null;
  onTogglePageNumbers?: (next: boolean) => void;
  onToggleFooterBar?: (next: boolean) => void;
  onToggleBleed?: (next: boolean) => void;
  hasCopiedStyle?: boolean;
  onMagicResize?: (width: number, height: number, formatId?: string) => void;
  onCopyStyle?: (el: DeckCanvasElement) => void;
  onPasteStyle?: (id: string) => void;
  onSelectElement?: (id: string) => void;
  onOpenTimeline?: () => void;
  onMagicAnimate?: () => void;
  onUpdateSlide: (patch: Partial<DeckSlide>) => void;
  onApplyThemePreset: (presetId: string, applyAll: boolean) => void;
  onUpdateElement: (id: string, patch: Partial<DeckCanvasElement>) => void;
  onDeleteElement: (id: string) => void;
  onDuplicateElement: (id: string) => void;
  onReorderElement: (id: string, dir: 'front' | 'back' | 'forward' | 'backward') => void;
  onMoveLayerToTarget?: (draggedId: string, targetId: string) => void;
  onCommitHistory?: () => void;
  onAlignElement: (id: string, align: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom') => void;
  onPreviewTransition: () => void;
  onSwitchLayout: (layout: DeckSlideLayout) => void;
  onOpenAudioRecorder: () => void;
  onCloseMobile?: () => void;
  onNotify?: (msg: string) => void;
  onPreviewAnimation?: (enter: DeckEnterAnimation) => void;
  onStartDrawMotionCurve?: (id: string) => void;
  onPropagateComponent?: (el: DeckCanvasElement) => void;
  onOpenChartDataModal?: (id: string) => void;
  onAddDiagramNode?: (groupId: string) => void;
  selectedTableCells?: string[];
  onMergeTableCells?: (elId: string, cellKeys: string[]) => void;
  onUnmergeTableCell?: (elId: string, cellKey: string) => void;
  onStyleTableCells?: (elId: string, cellKeys: string[], patch: { align?: 'left' | 'center' | 'right'; bg?: string; color?: string; bold?: boolean }) => void;
}

const STARRED_FONTS_KEY = 'calque_deck_starred_fonts_v1';
const RECENT_FONTS_KEY = 'calque_deck_recent_fonts_v1';
const CUSTOM_FONTS_KEY = 'calque_deck_custom_fonts_v1';

interface StoredCustomFont {
  name: string;
  dataUrl: string;
}

function loadFontList(key: string): string[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function saveFontList(key: string, list: string[]): void {
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

function loadCustomFonts(): StoredCustomFont[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(CUSTOM_FONTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((f): f is StoredCustomFont => Boolean(f?.name && f?.dataUrl))
      : [];
  } catch {
    return [];
  }
}

async function registerBrowserCustomFont(name: string, dataUrl: string): Promise<void> {
  if (typeof document === 'undefined' || typeof FontFace === 'undefined') return;
  try {
    const face = new FontFace(name, `url(${dataUrl})`);
    await face.load();
    document.fonts.add(face);
  } catch {
    // ignore malformed font bytes
  }
}

/**
 * Samples dominant quantized colors from an image onto an offscreen canvas.
 */
export async function extractPaletteFromImage(src: string, maxColors = 5): Promise<string[]> {
  if (typeof document === 'undefined' || !src) return [];
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not decode image for palette extraction'));
    img.src = src;
  });
  const w = 24;
  const h = 24;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 128) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const qKey = `${Math.round(r / 32) * 32},${Math.round(g / 32) * 32},${Math.round(b / 32) * 32}`;
    const existing = buckets.get(qKey);
    if (existing) {
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.count += 1;
    } else {
      buckets.set(qKey, { r, g, b, count: 1 });
    }
  }
  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const hexes: string[] = [];
  for (const b of sorted.slice(0, maxColors)) {
    const avgR = Math.round(b.r / b.count);
    const avgG = Math.round(b.g / b.count);
    const avgB = Math.round(b.b / b.count);
    const hex = `#${[avgR, avgG, avgB].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    if (!hexes.includes(hex)) hexes.push(hex);
  }
  return hexes;
}

/**
 * Local canvas corner/edge chroma background removal helper.
 */
async function removeImageBgLocal(src: string, tolerance = 42): Promise<Blob> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Image could not be loaded for background removal (CORS or invalid URL)'));
    img.src = src;
  });
  const w = Math.min(1400, Math.max(1, img.naturalWidth || img.width || 600));
  const h = Math.min(1400, Math.max(1, img.naturalHeight || img.height || 600));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Sample 4 corners to estimate dominant backdrop color
  const cornerIdx = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const idx of cornerIdx) {
    bgR += d[idx];
    bgG += d[idx + 1];
    bgB += d[idx + 2];
  }
  bgR /= cornerIdx.length;
  bgG /= cornerIdx.length;
  bgB /= cornerIdx.length;

  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.hypot(d[i] - bgR, d[i + 1] - bgG, d[i + 2] - bgB);
    if (dist <= tolerance) {
      d[i + 3] = 0;
    } else if (dist <= tolerance * 1.45) {
      const feather = (dist - tolerance) / (tolerance * 0.45);
      d[i + 3] = Math.round(d[i + 3] * Math.max(0, Math.min(1, feather)));
    }
  }
  ctx.putImageData(imgData, 0, 0);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode transparent PNG'));
    }, 'image/png');
  });
}

const WEIGHT_OPTIONS = [
  { value: '400', label: 'Regular' },
  { value: '500', label: 'Medium' },
  { value: '600', label: 'Semibold' },
  { value: '700', label: 'Bold' },
];
const BLEND_MODE_OPTIONS: { value: DeckBlendMode; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
];
const SHAPE_OPTIONS: { value: DeckShapeType; label: string }[] = [
  { value: 'rect', label: 'Rectangle' },
  { value: 'rounded', label: 'Rounded box' },
  { value: 'circle', label: 'Circle / Ellipse' },
  { value: 'triangle', label: 'Triangle' },
  { value: 'diamond', label: 'Diamond' },
  { value: 'star', label: 'Star' },
  { value: 'arch', label: 'Arch frame' },
  { value: 'badge', label: 'Badge burst' },
  { value: 'bubble', label: 'Speech bubble' },
  { value: 'pill', label: 'Pill' },
  { value: 'line', label: 'Line' },
  { value: 'arrow', label: 'Arrow' },
  { value: 'divider', label: 'Divider' },
];
const MASK_OPTIONS: { value: DeckImageMask; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'rounded', label: 'Rounded' },
  { value: 'circle', label: 'Circle' },
  { value: 'arch', label: 'Arch' },
  { value: 'diamond', label: 'Diamond' },
  { value: 'pill', label: 'Pill' },
];
const ENTER_OPTIONS: { value: DeckEnterAnimation; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'fade', label: 'Fade' },
  { value: 'rise', label: 'Rise' },
  { value: 'pop', label: 'Pop' },
  { value: 'scale', label: 'Scale' },
  { value: 'slide-left', label: 'Slide left' },
  { value: 'slide-right', label: 'Slide right' },
  { value: 'blur-in', label: 'Blur in' },
  { value: 'typewriter', label: 'Typewriter' },
];
const EMPHASIS_OPTIONS: { value: DeckEmphasisAnimation; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'pulse', label: 'Pulse' },
  { value: 'float', label: 'Float' },
  { value: 'ken-burns', label: 'Ken Burns zoom' },
  { value: 'spin', label: 'Slow spin' },
  { value: 'wiggle', label: 'Wiggle' },
];
const EXIT_OPTIONS: { value: DeckExitAnimation; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'fade', label: 'Fade out' },
  { value: 'sink', label: 'Sink down' },
  { value: 'scale-out', label: 'Scale out' },
  { value: 'slide-out', label: 'Slide out' },
];
const TRIGGER_OPTIONS: { value: 'on-click' | 'with-previous' | 'after-previous'; label: string }[] = [
  { value: 'on-click', label: 'On click' },
  { value: 'with-previous', label: 'With previous' },
  { value: 'after-previous', label: 'After previous' },
];
const TRANSITION_OPTIONS: { value: DeckSlideTransition; label: string }[] = [
  { value: 'fade', label: 'Dissolve' },
  { value: 'slide', label: 'Slide' },
  { value: 'push', label: 'Push' },
  { value: 'scale', label: 'Scale' },
  { value: 'match-move', label: 'Match & Move' },
];
const EASE_OPTIONS: { value: DeckTransitionEase; label: string }[] = [
  { value: 'out', label: 'Out' },
  { value: 'in-out', label: 'In-Out' },
  { value: 'crisp', label: 'Crisp' },
  { value: 'linear', label: 'Linear' },
];
const CHART_OPTIONS: { value: DeckChartType; label: string }[] = [
  { value: 'bar', label: 'Bar' },
  { value: 'stacked_bar', label: 'Stacked bar' },
  { value: 'line', label: 'Line' },
  { value: 'area', label: 'Area' },
  { value: 'pie', label: 'Pie' },
  { value: 'donut', label: 'Donut' },
  { value: 'scatter', label: 'Scatter' },
  { value: 'radar', label: 'Radar' },
  { value: 'funnel', label: 'Funnel' },
  { value: 'waterfall', label: 'Waterfall' },
];
const VIDEO_SPEED_OPTIONS = [
  { value: '0.5', label: '0.5×' },
  { value: '0.75', label: '0.75×' },
  { value: '1', label: '1× (Normal)' },
  { value: '1.25', label: '1.25×' },
  { value: '1.5', label: '1.5×' },
  { value: '2', label: '2×' },
];
const ANCHOR_OPTIONS = [
  { value: 'n', label: 'Top (N)' },
  { value: 'e', label: 'Right (E)' },
  { value: 's', label: 'Bottom (S)' },
  { value: 'w', label: 'Left (W)' },
];

function FontFamilyPicker({
  value,
  onChange,
  ariaLabel,
  testId,
  onNotify,
}: {
  value: DeckFontFamily;
  onChange: (font: DeckFontFamily) => void;
  ariaLabel: string;
  testId?: string;
  onNotify?: (msg: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [starred, setStarred] = useState<string[]>(() => loadFontList(STARRED_FONTS_KEY));
  const [recent, setRecent] = useState<string[]>(() => loadFontList(RECENT_FONTS_KEY));
  const [customFonts, setCustomFonts] = useState<StoredCustomFont[]>(() => loadCustomFonts());
  const fontUploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    customFonts.forEach((cf) => {
      void registerBrowserCustomFont(cf.name, cf.dataUrl);
    });
  }, [customFonts]);

  const allFonts = useMemo(() => {
    const customEntries = customFonts.map((cf) => ({
      name: cf.name,
      category: 'Custom' as const,
      css: `'${cf.name}', 'DM Sans', sans-serif`,
    }));
    return [...customEntries, ...DECK_CURATED_FONTS];
  }, [customFonts]);

  const q = search.trim().toLowerCase();
  const filteredFonts = useMemo(
    () =>
      allFonts.filter(
        (f) => !q || f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)
      ),
    [allFonts, q]
  );

  const toggleStar = (name: string) => {
    const next = starred.includes(name)
      ? starred.filter((n) => n !== name)
      : [name, ...starred];
    setStarred(next);
    saveFontList(STARRED_FONTS_KEY, next);
  };

  const selectFont = (name: string) => {
    ensureDeckFontLoaded(name);
    const nextRecent = [name, ...recent.filter((n) => n !== name)].slice(0, 5);
    setRecent(nextRecent);
    saveFontList(RECENT_FONTS_KEY, nextRecent);
    onChange(name);
    setOpen(false);
  };

  const handleUploadFontFile = async (file: File) => {
    const baseName = file.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[^a-zA-Z0-9 _-]/g, '').trim() || 'Custom Font';
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read font file'));
      reader.readAsDataURL(file);
    });
    if (!dataUrl) return;
    await registerBrowserCustomFont(baseName, dataUrl);
    const next = [{ name: baseName, dataUrl }, ...customFonts.filter((c) => c.name !== baseName)].slice(0, 8);
    setCustomFonts(next);
    try {
      window.localStorage.setItem(CUSTOM_FONTS_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
    selectFont(baseName);
    onNotify?.(`Uploaded font "${baseName}"`);
  };

  const currentCss = getDeckFontCss(value);

  const renderFontRow = (f: { name: string; category: string; css: string }, keyPrefix = '') => {
    const active = f.name === value;
    const isStarred = starred.includes(f.name);
    return (
      <div
        key={`${keyPrefix}${f.name}`}
        className={`w-full h-8 px-2 rounded-[7px] flex items-center justify-between gap-1.5 transition-colors ${
          active
            ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
            : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
        }`}
      >
        <button
          type="button"
          onClick={() => selectFont(f.name)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
        >
          <span className="w-5 text-[14px] leading-none text-center shrink-0" style={{ fontFamily: f.css }}>
            Aa
          </span>
          <span className="text-[12.5px] font-medium truncate" style={{ fontFamily: f.css }}>
            {f.name}
          </span>
        </button>
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[11px] text-[var(--velum-ink-muted)]">{f.category}</span>
          <button
            type="button"
            aria-label={isStarred ? `Unstar ${f.name}` : `Star ${f.name}`}
            onClick={(e) => {
              e.stopPropagation();
              toggleStar(f.name);
            }}
            className={`h-5 w-5 rounded flex items-center justify-center cursor-pointer ${
              isStarred ? 'text-[var(--velum-brass)]' : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
            }`}
          >
            <Star className="w-3 h-3" fill={isStarred ? 'currentColor' : 'none'} />
          </button>
          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
        </div>
      </div>
    );
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) ensureAllDeckFontsLoaded();
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid={testId}
          aria-label={ariaLabel}
          className="h-8 w-full px-2.5 rounded-[8px] bg-[var(--velum-surface-muted)]/75 hover:bg-[var(--velum-surface-hover)] flex items-center justify-between gap-2 text-[12.5px] text-[var(--velum-ink)] cursor-pointer transition-colors"
        >
          <span className="truncate" style={{ fontFamily: currentCss }}>
            {value || 'DM Sans'}
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-2 space-y-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search fonts"
            placeholder="Search fonts…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-2.5 rounded-[8px] bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] focus:outline-none focus:ring-1 focus:ring-[var(--velum-accent-brand)]"
          />
        </div>

        <div className="max-h-60 overflow-y-auto velum-thin-scroll space-y-1">
          {!q && starred.length > 0 && (
            <div className="pb-1 border-b border-[var(--velum-border)] space-y-0.5">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Starred
              </div>
              {starred
                .map((name) => allFonts.find((f) => f.name === name))
                .filter((f): f is NonNullable<typeof f> => Boolean(f))
                .map((f) => renderFontRow(f, 'star-'))}
            </div>
          )}
          {!q && recent.length > 0 && (
            <div className="pb-1 border-b border-[var(--velum-border)] space-y-0.5">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Recent
              </div>
              {recent
                .map((name) => allFonts.find((f) => f.name === name))
                .filter((f): f is NonNullable<typeof f> => Boolean(f))
                .map((f) => renderFontRow(f, 'rec-'))}
            </div>
          )}
          {filteredFonts.map((f) => renderFontRow(f))}
        </div>

        <div className="pt-1.5 border-t border-[var(--velum-border)]">
          <input
            ref={fontUploadRef}
            type="file"
            accept=".ttf,.woff2,.woff,.otf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void handleUploadFontFile(f);
            }}
          />
          <button
            type="button"
            data-testid="deck-upload-font-btn"
            onClick={() => fontUploadRef.current?.click()}
            className="w-full h-7 rounded-[6px] border border-dashed border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3 h-3" />
            <span>Upload .ttf / .woff2 font</span>
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function toggleListPrefix(text: string, mode: 'bullet' | 'number'): string {
  const lines = (text || '').split('\n');
  if (mode === 'bullet') {
    const allBulleted = lines.every((l) => !l.trim() || /^[•\-*]\s+/.test(l.trim()));
    return lines
      .map((l) => {
        const t = l.trim();
        if (!t) return l;
        const stripped = t.replace(/^(?:[•\-*]|\d+\.)\s+/, '');
        return allBulleted ? stripped : `• ${stripped}`;
      })
      .join('\n');
  }
  const allNumbered = lines.every((l) => !l.trim() || /^\d+\.\s+/.test(l.trim()));
  let idx = 0;
  return lines
    .map((l) => {
      const t = l.trim();
      if (!t) return l;
      idx += 1;
      const stripped = t.replace(/^(?:[•\-*]|\d+\.)\s+/, '');
      return allNumbered ? stripped : `${idx}. ${stripped}`;
    })
    .join('\n');
}

export function DeckObjectInspector({
  slide,
  allSlides,
  allScenes,
  selectedElement,
  canvasWidth = DECK_CANVAS_WIDTH,
  canvasHeight = DECK_CANVAS_HEIGHT,
  formatId,
  showPageNumbers = false,
  showFooterBar = false,
  showBleed = false,
  requestedTab = null,
  onTogglePageNumbers,
  onToggleFooterBar,
  onToggleBleed,
  hasCopiedStyle = false,
  onMagicResize,
  onCopyStyle,
  onPasteStyle,
  onSelectElement,
  onOpenTimeline,
  onMagicAnimate,
  onUpdateSlide,
  onApplyThemePreset,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  onReorderElement,
  onMoveLayerToTarget,
  onCommitHistory,
  onAlignElement,
  onPreviewTransition,
  onSwitchLayout,
  onOpenAudioRecorder,
  onCloseMobile,
  onNotify,
  onPreviewAnimation,
  onStartDrawMotionCurve,
  onPropagateComponent,
  onOpenChartDataModal,
  onAddDiagramNode,
  selectedTableCells = [],
  onMergeTableCells,
  onUnmergeTableCell,
  onStyleTableCells,
}: DeckObjectInspectorProps) {
  const [tab, setTab] = useState<'design' | 'layers' | 'animate'>('design');
  useEffect(() => {
    if (requestedTab) setTab(requestedTab.tab);
  }, [requestedTab]);

  const [csvDraft, setCsvDraft] = useState('');
  const [applyThemeAll, setApplyThemeAll] = useState(false);
  const [customW, setCustomW] = useState(String(canvasWidth));
  const [customH, setCustomH] = useState(String(canvasHeight));
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [dragLayerId, setDragLayerId] = useState<string | null>(null);
  const [dragOverLayerId, setDragOverLayerId] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [hoveredEnterPreset, setHoveredEnterPreset] = useState<DeckEnterAnimation | null>(null);
  const [bgRemoving, setBgRemoving] = useState(false);
  const [extractedPalette, setExtractedPalette] = useState<string[]>([]);
  const [extractingPalette, setExtractingPalette] = useState(false);
  const [capturingPoster, setCapturingPoster] = useState(false);
  const [aspectLocked, setAspectLocked] = useState(true);
  const [tableBorderPreset, setTableBorderPreset] = useState<BorderPresetId>('all');
  const [customEaseCurve, setCustomEaseCurve] = useState<[number, number, number, number]>([0.23, 1, 0.32, 1]);
  const [cornerDraft, setCornerDraft] = useState<{ tl: number; tr: number; br: number; bl: number } | null>(null);

  const toggleGroupCollapse = (gid: string) =>
    setCollapsedGroups((prev) => ({ ...prev, [gid]: !prev[gid] }));

  useEffect(() => {
    setCustomW(String(canvasWidth));
    setCustomH(String(canvasHeight));
  }, [canvasWidth, canvasHeight]);

  useEffect(() => {
    setExtractedPalette([]);
  }, [selectedElement?.id, selectedElement?.src]);

  useEffect(() => {
    if (selectedElement?.kind === 'chart' && selectedElement.chartData) {
      setCsvDraft(serializeChartCsv(selectedElement.chartData));
    }
  }, [selectedElement?.id, selectedElement?.kind, selectedElement?.chartData]);

  const bgHex = getSlideBgColor(slide);
  const sceneDuration = Math.max(1, slide.sceneDurationSec || 5);
  const displayFontEl = (slide.elements || []).find(
    (e) => e.kind === 'text' && (e.role === 'display' || e.role === 'heading')
  );
  const bodyFontEl = (slide.elements || []).find(
    (e) => e.kind === 'text' && e.role === 'body'
  );
  const activeHeadingFont: DeckFontFamily = displayFontEl?.fontFamily || 'Instrument Serif';
  const activeBodyFont: DeckFontFamily = bodyFontEl?.fontFamily || slide.bodyFont || 'DM Sans';

  const documentColors = useMemo(() => {
    const out: string[] = [bgHex, ...extractedPalette];
    for (const el of slide.elements || []) {
      if (el.color) out.push(el.color);
      if (el.fill) out.push(el.fill);
      if (el.bgFill) out.push(el.bgFill);
      if (el.gradient) {
        out.push(el.gradient.from, el.gradient.to);
      }
    }
    return out;
  }, [bgHex, slide.elements, extractedPalette]);

  const layerItems = useMemo(
    () => [...(slide.elements || [])].sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0)),
    [slide.elements]
  );

  const connectableElements = useMemo(
    () =>
      (slide.elements || []).filter(
        (el) => el.id !== selectedElement?.id && !el.hidden
      ),
    [slide.elements, selectedElement?.id]
  );

  const matchingAcrossSlidesCount = useMemo(() => {
    if (!selectedElement) return 0;
    const key = selectedElement.matchMoveKey?.trim();
    const nm = selectedElement.name?.trim().toLowerCase();
    if (!key && !nm) return 0;
    return allSlides.filter(
      (sl) =>
        sl.id !== slide.id &&
        (sl.elements || []).some(
          (e) =>
            (key && e.matchMoveKey?.trim() === key) ||
            (nm && e.name?.trim().toLowerCase() === nm && e.kind === selectedElement.kind)
        )
    ).length;
  }, [allSlides, slide.id, selectedElement]);

  const handleSetDeckFont = (role: 'body' | 'heading', font: DeckFontFamily) => {
    const nextEls = (slide.elements || []).map((el) => {
      if (el.kind !== 'text') return el;
      const isHeading = el.role === 'display' || el.role === 'heading';
      if (role === 'heading' && isHeading) {
        return { ...el, fontFamily: font, italic: font === 'Instrument Serif' ? el.italic : false };
      }
      if (role === 'body' && !isHeading) return { ...el, fontFamily: font };
      return el;
    });
    onUpdateSlide({
      ...(role === 'body' ? { bodyFont: font } : {}),
      ...(slide.elements ? { elements: nextEls } : {}),
    });
  };

  const handleUploadImageFile = (file: File, targetElId?: string) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      const uploaded = await uploadBlobToServer({
        dataUrl,
        mimeType: file.type || 'image/png',
        fileName: file.name,
      });
      const src = uploaded?.url || dataUrl;
      if (targetElId) {
        onUpdateElement(targetElId, { src, alt: file.name });
        onNotify?.('Image replaced');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLocalBgRemove = async (el: DeckCanvasElement) => {
    if (!el.src) return;
    setBgRemoving(true);
    try {
      const pngBlob = await removeImageBgLocal(el.src);
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not encode PNG'));
        reader.readAsDataURL(pngBlob);
      });
      const uploaded = await uploadBlobToServer({
        dataUrl,
        mimeType: 'image/png',
        fileName: `${(el.alt || el.name || 'cutout').replace(/[^a-z0-9_-]/gi, '_')}-nobg.png`,
      });
      const nextSrc = uploaded?.url || (await putVaultBlob(pngBlob));
      onUpdateElement(el.id, { src: nextSrc });
      onNotify?.('Removed image background');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Background removal failed');
    } finally {
      setBgRemoving(false);
    }
  };

  const handleExtractImagePalette = async (el: DeckCanvasElement) => {
    if (!el.src) return;
    setExtractingPalette(true);
    try {
      const colors = await extractPaletteFromImage(el.src, 5);
      setExtractedPalette(colors);
      if (colors.length > 0) {
        onNotify?.(`Extracted ${colors.length} palette colors from image`);
      } else {
        onNotify?.('Could not extract colors from this image');
      }
    } catch {
      onNotify?.('Cross-origin image blocked palette extraction');
    } finally {
      setExtractingPalette(false);
    }
  };

  const handleCaptureVideoPoster = async (el: DeckCanvasElement) => {
    if (!el.src) return;
    setCapturingPoster(true);
    try {
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.muted = true;
      video.playsInline = true;
      video.src = el.src;
      await new Promise<void>((resolve, reject) => {
        video.onloadeddata = () => resolve();
        video.onerror = () => reject(new Error('Could not load video frame'));
      });
      const targetTime = Math.max(0, el.videoStartSec ?? 0);
      if (targetTime > 0 && Number.isFinite(video.duration)) {
        video.currentTime = Math.min(targetTime, Math.max(0, video.duration - 0.1));
        await new Promise<void>((resolve) => {
          video.onseeked = () => resolve();
          window.setTimeout(resolve, 400);
        });
      }
      const w = Math.max(160, Math.min(1280, video.videoWidth || 640));
      const h = Math.max(90, Math.min(720, video.videoHeight || 360));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(video, 0, 0, w, h);
      const posterDataUrl = canvas.toDataURL('image/jpeg', 0.86);
      const uploaded = await uploadBlobToServer({
        dataUrl: posterDataUrl,
        mimeType: 'image/jpeg',
        fileName: `${(el.name || 'video').replace(/[^a-z0-9_-]/gi, '_')}-poster.jpg`,
      });
      onUpdateElement(el.id, { videoPoster: uploaded?.url || posterDataUrl });
      onNotify?.('Captured video poster frame');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Poster capture failed');
    } finally {
      setCapturingPoster(false);
    }
  };

  const patchAnim = (patch: Partial<NonNullable<DeckCanvasElement['animation']>>) => {
    if (!selectedElement) return;
    const prev = selectedElement.animation;
    onUpdateElement(selectedElement.id, {
      animation: {
        enter: prev?.enter || 'none',
        emphasis: prev?.emphasis || 'none',
        exit: prev?.exit || 'none',
        order: prev?.order ?? 1,
        durationMs: prev?.durationMs ?? 520,
        delayMs: prev?.delayMs ?? 0,
        startSec: prev?.startSec ?? 0,
        endSec: prev?.endSec ?? sceneDuration,
        ...patch,
      },
    });
  };

  const patchTextEffects = (patch: Partial<NonNullable<DeckCanvasElement['textEffects']>>) => {
    if (!selectedElement) return;
    onUpdateElement(selectedElement.id, {
      textEffects: { ...(selectedElement.textEffects || {}), ...patch },
    });
  };

  const patchFilters = (patch: Partial<NonNullable<DeckCanvasElement['filters']>>) => {
    if (!selectedElement) return;
    onUpdateElement(selectedElement.id, {
      filters: { ...(selectedElement.filters || {}), ...patch },
    });
  };

  const patchMotionCurve = (patch: Partial<DeckMotionCurve>) => {
    if (!selectedElement) return;
    const prev: DeckMotionCurve = selectedElement.motionCurve || {
      points: [{ x: 0, y: 0 }, { x: 160, y: -40 }],
      pacing: 'smooth',
      orientToPath: false,
    };
    onUpdateElement(selectedElement.id, {
      motionCurve: { ...prev, ...patch },
    });
  };

  const sectionCls = 'px-3.5 py-3 border-b border-[var(--velum-border)] space-y-2.5';
  const labelCls = 'text-[12px] font-semibold text-[var(--velum-ink)]';
  const fieldInputCls =
    'h-8 w-full rounded-[8px] bg-[var(--velum-surface-muted)]/75 px-2.5 text-[12px] text-[var(--velum-ink)] focus:outline-none focus:ring-1 focus:ring-[var(--velum-accent-brand)] focus:bg-[var(--velum-surface)] transition-colors';

  return (
    <aside
      data-testid="deck-inspector-panel"
      aria-label={selectedElement ? 'Element properties' : 'Slide properties'}
      className="h-full w-full shrink-0 bg-[var(--velum-surface)] flex flex-col select-none"
    >
      {/* Top Segmented Tabs */}
      <div className="h-[44px] px-2.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-1 shrink-0">
        <div role="tablist" aria-label="Inspector sections" className="flex items-center gap-0.5">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'design'}
            onClick={() => setTab('design')}
            data-testid="deck-inspector-tab-design"
            className={`h-7 px-2.5 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors ${
              tab === 'design'
                ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
            }`}
          >
            {selectedElement ? 'Design' : 'Slide'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'layers'}
            onClick={() => setTab('layers')}
            data-testid="deck-inspector-tab-layers"
            className={`h-7 px-2.5 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors ${
              tab === 'layers'
                ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
            }`}
          >
            Layers
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'animate'}
            onClick={() => setTab('animate')}
            data-testid="deck-inspector-tab-animate"
            className={`h-7 px-2.5 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors ${
              tab === 'animate'
                ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
            }`}
          >
            Animate
          </button>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close inspector"
            className="lg:hidden h-7 w-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto velum-thin-scroll">
        {/* ================= LAYERS TAB ================= */}
        {tab === 'layers' ? (
          <div className="p-2.5 space-y-1.5">
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] tabular-nums">
                Layers ({layerItems.length})
              </span>
              <span className="text-[11px] text-[var(--velum-ink-muted)]">Front → back</span>
            </div>
            {layerItems.length === 0 ? (
              <p className="text-[12px] text-[var(--velum-ink-muted)] px-1 py-4 text-center">
                No layers yet. Add text, shapes, images, or QR codes from the toolbar.
              </p>
            ) : (
              (() => {
                const seenGroups = new Set<string>();
                const groupCounts = new Map<string, DeckCanvasElement[]>();
                for (const item of layerItems) {
                  if (item.groupId) {
                    groupCounts.set(item.groupId, [...(groupCounts.get(item.groupId) || []), item]);
                  }
                }
                return layerItems.map((el) => {
                  const gid = el.groupId;
                  const members = gid ? groupCounts.get(gid) || [] : [];
                  const isGroup = Boolean(gid && members.length >= 2);
                  const renderGroupHeader = isGroup && gid && !seenGroups.has(gid);
                  if (isGroup && gid) seenGroups.add(gid);
                  const isCollapsed = Boolean(gid && collapsedGroups[gid]);
                  const allLocked = isGroup && members.every((m) => m.locked);
                  const allHidden = isGroup && members.every((m) => m.hidden);
                  const isSelected = selectedElement?.id === el.id;
                  const isRenaming = renamingId === el.id;
                  return (
                    <React.Fragment key={el.id}>
                      {renderGroupHeader && gid && (
                        <div className="rounded-[8px] px-1.5 py-1 bg-[var(--velum-surface-muted)]/80 flex items-center gap-1 text-[11.5px]">
                          <button
                            type="button"
                            aria-label={isCollapsed ? 'Expand group' : 'Collapse group'}
                            onClick={() => toggleGroupCollapse(gid)}
                            className="h-5 w-5 rounded flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer shrink-0"
                          >
                            {isCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                          <Folder className="w-3.5 h-3.5 text-[var(--velum-accent-brand)] shrink-0" />
                          <span className="font-medium truncate flex-1">
                            Group <span className="text-[var(--velum-ink-muted)] tabular-nums">({members.length})</span>
                          </span>
                          <button
                            type="button"
                            aria-label={allHidden ? 'Show group' : 'Hide group'}
                            onClick={() => members.forEach((m) => onUpdateElement(m.id, { hidden: !allHidden }))}
                            className="h-5 w-5 rounded flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                          >
                            {allHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          </button>
                          <button
                            type="button"
                            aria-label={allLocked ? 'Unlock group' : 'Lock group'}
                            onClick={() => members.forEach((m) => onUpdateElement(m.id, { locked: !allLocked }))}
                            className="h-5 w-5 rounded flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                          >
                            {allLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                          </button>
                          <button
                            type="button"
                            aria-label="Ungroup layers"
                            title="Ungroup"
                            onClick={() => members.forEach((m) => onUpdateElement(m.id, { groupId: undefined }))}
                            className="h-5 w-5 rounded flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                          >
                            <Ungroup className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                      {(!isGroup || !isCollapsed) && (
                        <div
                          draggable={Boolean(onMoveLayerToTarget) && !el.locked}
                          onDragStart={(e) => {
                            setDragLayerId(el.id);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onDragOver={(e) => {
                            if (!dragLayerId || dragLayerId === el.id) return;
                            e.preventDefault();
                            setDragOverLayerId(el.id);
                          }}
                          onDragLeave={() => {
                            if (dragOverLayerId === el.id) setDragOverLayerId(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (dragLayerId && dragLayerId !== el.id) onMoveLayerToTarget?.(dragLayerId, el.id);
                            setDragLayerId(null);
                            setDragOverLayerId(null);
                          }}
                          onDragEnd={() => {
                            setDragLayerId(null);
                            setDragOverLayerId(null);
                          }}
                          data-testid={`deck-layer-row-${el.id}`}
                          onClick={() => onSelectElement?.(el.id)}
                          className={`group rounded-[8px] px-2 py-1.5 flex items-center gap-2 ${
                            el.locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
                          } transition-colors ${isGroup ? 'ml-4' : ''} ${
                            dragOverLayerId === el.id
                              ? 'ring-1 ring-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]/60'
                              : isSelected
                                ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-ink)]'
                                : 'hover:bg-[var(--velum-surface-muted)]/75 text-[var(--velum-ink-secondary)]'
                          } ${el.hidden ? 'opacity-50' : ''}`}
                        >
                          <span
                            className={`w-6 h-6 rounded-[6px] flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-[var(--velum-surface)] text-[var(--velum-accent-brand)]'
                                : 'bg-[var(--velum-surface-muted)]/85 text-[var(--velum-ink-muted)]'
                            }`}
                            aria-hidden="true"
                          >
                            {el.kind === 'text' ? (
                              <Type className="w-3.5 h-3.5" />
                            ) : el.kind === 'image' ? (
                              <ImageIcon className="w-3.5 h-3.5" />
                            ) : el.kind === 'chart' ? (
                              <BarChart3 className="w-3.5 h-3.5" />
                            ) : el.kind === 'table' ? (
                              <Table2 className="w-3.5 h-3.5" />
                            ) : el.kind === 'video' ? (
                              <Film className="w-3.5 h-3.5" />
                            ) : el.kind === 'qr' ? (
                              <QrCode className="w-3.5 h-3.5" />
                            ) : el.kind === 'link' ? (
                              <Link2 className="w-3.5 h-3.5" />
                            ) : (
                              <Square className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            {isRenaming ? (
                              <input
                                autoFocus
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                onBlur={() => {
                                  onUpdateElement(el.id, { name: renameDraft.trim() || undefined });
                                  setRenamingId(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                                  if (e.key === 'Escape') setRenamingId(null);
                                }}
                                className="w-full h-5 px-1 rounded-[6px] bg-[var(--velum-surface)] ring-1 ring-[var(--velum-accent-brand)] text-[12px] outline-none"
                              />
                            ) : (
                              <div
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  setRenamingId(el.id);
                                  setRenameDraft(getElementDisplayName(el));
                                }}
                                className="text-[12px] font-medium truncate"
                                title="Click to select · Double-click to rename"
                              >
                                {getElementDisplayName(el)}
                              </div>
                            )}
                            <div className="text-[11px] text-[var(--velum-ink-muted)] capitalize">
                              {el.kind}
                              {el.alt ? ' · Alt' : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <div className={`items-center gap-0.5 ${isSelected ? 'flex' : 'hidden group-hover:flex group-focus-within:flex'}`}>
                              <button type="button" aria-label="Bring forward" title="Move up" onClick={() => onReorderElement(el.id, 'forward')} className="h-6 w-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)] cursor-pointer">
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button type="button" aria-label="Send backward" title="Move down" onClick={() => onReorderElement(el.id, 'backward')} className="h-6 w-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)] cursor-pointer">
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button type="button" aria-label="Delete layer" title="Delete" onClick={() => onDeleteElement(el.id)} className="h-6 w-6 rounded-[6px] flex items-center justify-center text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 cursor-pointer">
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                            <button
                              type="button"
                              aria-label={el.hidden ? 'Show layer' : 'Hide layer'}
                              title={el.hidden ? 'Show' : 'Hide'}
                              onClick={() => onUpdateElement(el.id, { hidden: !el.hidden })}
                              className={`h-6 w-6 rounded-[6px] items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)] cursor-pointer ${
                                el.hidden || isSelected ? 'flex' : 'hidden group-hover:flex group-focus-within:flex'
                              }`}
                            >
                              {el.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            </button>
                            <button
                              type="button"
                              aria-label={el.locked ? 'Unlock layer' : 'Lock layer'}
                              title={el.locked ? 'Unlock' : 'Lock'}
                              onClick={() => onUpdateElement(el.id, { locked: !el.locked })}
                              className={`h-6 w-6 rounded-[6px] items-center justify-center hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)] cursor-pointer ${
                                el.locked ? 'flex text-[var(--velum-accent-brand)]' : isSelected ? 'flex text-[var(--velum-ink-muted)]' : 'hidden group-hover:flex group-focus-within:flex text-[var(--velum-ink-muted)]'
                              }`}
                            >
                              {el.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                            </button>
                          </div>
                        </div>
                      )}
                    </React.Fragment>
                  );
                });
              })()
            )}
          </div>
        ) : tab === 'animate' ? (
          /* ================= ANIMATE TAB ================= */
          <div className="divide-y divide-[var(--velum-border)]">
            <InspectorSection title="This page" defaultOpen>
              <div className="space-y-2.5">
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={onPreviewTransition}
                    className="h-6 px-2 rounded-[5px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-surface-hover)] text-[11.5px] font-medium text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-2.5 h-2.5" />
                    <span>Preview</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {onMagicAnimate && (
                    <Button variant="secondary" size="xs" data-testid="deck-inspector-magic-animate" onClick={onMagicAnimate} className="w-full">
                      <Sparkles className="w-3 h-3 text-[var(--velum-accent-brand)]" />
                      <span>Magic</span>
                    </Button>
                  )}
                  {onOpenTimeline && (
                    <Button variant="secondary" size="xs" data-testid="deck-inspector-open-timeline" onClick={onOpenTimeline} className="w-full">
                      <Film className="w-3 h-3" />
                      <span>Timeline</span>
                    </Button>
                  )}
                </div>
                <label className="block space-y-1">
                  <span className="text-[11.5px] text-[var(--velum-ink-muted)]">Scene duration (s)</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    step={0.5}
                    value={sceneDuration}
                    onChange={(e) =>
                      onUpdateSlide({
                        sceneDurationSec: Math.max(1, Math.min(30, Number(e.target.value) || 5)),
                      })
                    }
                    className={`${fieldInputCls} tabular-nums`}
                  />
                </label>
                <VelumSelect
                  ariaLabel="Slide transition"
                  value={slide.transition || 'fade'}
                  options={TRANSITION_OPTIONS}
                  onChange={(v) => onUpdateSlide({ transition: v as DeckSlideTransition })}
                  compact
                  align="right"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="space-y-1">
                    <span className="text-[11.5px] text-[var(--velum-ink-muted)]">Time (s)</span>
                    <input
                      type="number"
                      min={0.1}
                      max={2}
                      step={0.1}
                      value={slide.transitionDurationSec ?? 0.4}
                      onChange={(e) =>
                        onUpdateSlide({
                          transitionDurationSec: Math.max(0.1, Math.min(2, Number(e.target.value) || 0.4)),
                        })
                      }
                      className={`${fieldInputCls} tabular-nums`}
                    />
                  </label>
                  <div className="space-y-1">
                    <span className="block text-[11.5px] text-[var(--velum-ink-muted)]">Ease</span>
                    <VelumSelect
                      ariaLabel="Transition easing"
                      value={slide.transitionEase || 'out'}
                      options={EASE_OPTIONS}
                      onChange={(v) => onUpdateSlide({ transitionEase: v as DeckTransitionEase })}
                      compact
                      align="right"
                    />
                  </div>
                </div>
                <MotionCurveEditor
                  value={customEaseCurve}
                  onChange={setCustomEaseCurve}
                  onSelectPreset={(presetId) => {
                    const mapped: DeckTransitionEase =
                      presetId === 'linear' ? 'linear' : presetId === 'spring' ? 'crisp' : presetId === 'ease-in-out' ? 'in-out' : 'out';
                    onUpdateSlide({ transitionEase: mapped });
                  }}
                />
              </div>
            </InspectorSection>

            {selectedElement ? (
              <InspectorSection title="Selected element" defaultOpen>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)] truncate">
                      {getElementDisplayName(selectedElement)}
                    </span>
                    {hoveredEnterPreset && hoveredEnterPreset !== 'none' && (
                      <span className="text-[11px] font-medium text-[var(--velum-accent-brand)] shrink-0">
                        Preview: {hoveredEnterPreset}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <span className="block text-[11.5px] text-[var(--velum-ink-muted)]">
                      Entrance
                    </span>
                  <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Entrance animation presets">
                    {ENTER_OPTIONS.map((opt) => {
                      const active = (selectedElement.animation?.enter || 'none') === opt.value;
                      const glyph = (() => {
                        switch (opt.value) {
                          case 'none':
                            return <Minus className="w-3.5 h-3.5 opacity-55" />;
                          case 'fade':
                            return (
                              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true">
                                <circle cx="8" cy="8" r="5" fill="currentColor" opacity="0.45" />
                              </svg>
                            );
                          case 'rise':
                            return <ArrowUp className="w-3.5 h-3.5" />;
                          case 'pop':
                            return <Sparkles className="w-3.5 h-3.5" />;
                          case 'scale':
                            return (
                              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                                <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
                                <rect x="5.5" y="5.5" width="5" height="5" rx="1" fill="currentColor" opacity="0.4" />
                              </svg>
                            );
                          case 'slide-left':
                            return (
                              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M13 8H3m3-3L3 8l3 3" />
                              </svg>
                            );
                          case 'slide-right':
                            return (
                              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M3 8h10m-3-3 3 3-3 3" />
                              </svg>
                            );
                          case 'blur-in':
                            return (
                              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true">
                                <circle cx="8" cy="8" r="5.5" fill="currentColor" opacity="0.22" />
                                <circle cx="8" cy="8" r="3" fill="currentColor" opacity="0.65" />
                              </svg>
                            );
                          case 'typewriter':
                            return (
                              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                                <path d="M3 4h10M8 4v8m-2 0h4" />
                              </svg>
                            );
                          default:
                            return <Sparkles className="w-3.5 h-3.5" />;
                        }
                      })();
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onMouseEnter={() => {
                            setHoveredEnterPreset(opt.value);
                            onPreviewAnimation?.(opt.value);
                          }}
                          onMouseLeave={() => {
                            setHoveredEnterPreset(null);
                            onPreviewAnimation?.('none');
                          }}
                          onFocus={() => {
                            setHoveredEnterPreset(opt.value);
                            onPreviewAnimation?.(opt.value);
                          }}
                          onBlur={() => {
                            setHoveredEnterPreset(null);
                            onPreviewAnimation?.('none');
                          }}
                          onClick={() => {
                            setHoveredEnterPreset(opt.value);
                            onPreviewAnimation?.(opt.value);
                            patchAnim({ enter: opt.value as DeckEnterAnimation });
                          }}
                          className={`deck-motion-tile deck-tactile-btn h-11 px-1.5 rounded-[8px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                            active
                              ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] ring-1 ring-[var(--velum-accent-brand)]'
                              : 'bg-[var(--velum-surface-muted)]/70 text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-hover)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          <span className={`deck-motion-glyph-${opt.value} inline-flex items-center justify-center`}>
                            {glyph}
                          </span>
                          <span className="truncate max-w-full leading-none">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="block text-[11.5px] text-[var(--velum-ink-muted)]">Emphasis (continuous)</span>
                  <VelumSelect
                    ariaLabel="Element emphasis animation"
                    value={selectedElement.animation?.emphasis || 'none'}
                    options={EMPHASIS_OPTIONS}
                    onChange={(v) => patchAnim({ emphasis: v as DeckEmphasisAnimation })}
                    compact
                    align="right"
                  />
                </div>
                <div className="space-y-1">
                  <span className="block text-[11.5px] text-[var(--velum-ink-muted)]">Exit</span>
                  <VelumSelect
                    ariaLabel="Element exit animation"
                    value={selectedElement.animation?.exit || 'none'}
                    options={EXIT_OPTIONS}
                    onChange={(v) => patchAnim({ exit: v as DeckExitAnimation })}
                    compact
                    align="right"
                  />
                </div>
                {(selectedElement.animation?.enter && selectedElement.animation.enter !== 'none') ||
                (selectedElement.animation?.emphasis && selectedElement.animation.emphasis !== 'none') ||
                (selectedElement.animation?.exit && selectedElement.animation.exit !== 'none') ? (
                  <>
                    <div className="space-y-1">
                      <span className="block text-[11.5px] text-[var(--velum-ink-muted)]">Trigger</span>
                      <VelumSelect
                        testId="deck-anim-trigger-select"
                        ariaLabel="Element animation trigger"
                        value={selectedElement.animation?.trigger || 'on-click'}
                        options={TRIGGER_OPTIONS}
                        onChange={(v) => patchAnim({ trigger: v as 'on-click' | 'with-previous' | 'after-previous' })}
                        compact
                        align="right"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="space-y-1">
                        <span className="text-[11.5px] text-[var(--velum-ink-muted)]">Start (s)</span>
                        <input type="number" min={0} max={sceneDuration} step={0.1} value={selectedElement.animation?.startSec ?? 0} onChange={(e) => patchAnim({ startSec: Math.max(0, Math.min(sceneDuration - 0.2, Number(e.target.value) || 0)) })} className={`${fieldInputCls} tabular-nums`} />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11.5px] text-[var(--velum-ink-muted)]">End (s)</span>
                        <input type="number" min={0.3} max={sceneDuration} step={0.1} value={selectedElement.animation?.endSec ?? sceneDuration} onChange={(e) => patchAnim({ endSec: Math.max(0.3, Math.min(sceneDuration, Number(e.target.value) || sceneDuration)) })} className={`${fieldInputCls} tabular-nums`} />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11.5px] text-[var(--velum-ink-muted)]">Speed (ms)</span>
                        <input type="number" min={150} max={3000} step={50} value={selectedElement.animation?.durationMs ?? 520} onChange={(e) => patchAnim({ durationMs: Math.max(150, Math.min(3000, Number(e.target.value) || 520)) })} className={`${fieldInputCls} tabular-nums`} />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11.5px] text-[var(--velum-ink-muted)]">Build #</span>
                        <input type="number" min={0} max={20} value={selectedElement.animation?.order ?? 0} onChange={(e) => patchAnim({ order: Math.max(0, Number(e.target.value) || 0) })} className={`${fieldInputCls} tabular-nums`} />
                      </label>
                    </div>
                  </>
                ) : null}

                {/* Freehand Motion Curve Controls */}
                <div className="pt-2 border-t border-[var(--velum-border)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink)]">Freehand motion path</span>
                    {selectedElement.motionCurve && (
                      <button
                        type="button"
                        onClick={() => onUpdateElement(selectedElement.id, { motionCurve: undefined })}
                        className="text-[11px] text-[var(--velum-danger)] hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <Button
                    variant="secondary"
                    size="xs"
                    data-testid="deck-draw-motion-curve-btn"
                    className="w-full justify-center"
                    onClick={() => {
                      if (onStartDrawMotionCurve) {
                        onStartDrawMotionCurve(selectedElement.id);
                      } else {
                        patchMotionCurve({
                          points: [{ x: 0, y: 0 }, { x: 140, y: -60 }, { x: 260, y: 0 }],
                        });
                        onNotify?.('Added curved motion path');
                      }
                    }}
                  >
                    <PenTool className="w-3 h-3" />
                    <span>{selectedElement.motionCurve ? 'Redraw motion curve' : 'Draw motion curve'}</span>
                  </Button>
                  {selectedElement.motionCurve && (
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['steady', 'smooth'] as const).map((pacing) => (
                          <button
                            key={pacing}
                            type="button"
                            onClick={() => patchMotionCurve({ pacing })}
                            className={`h-7 rounded-[6px] text-[11px] font-medium capitalize cursor-pointer ${
                              selectedElement.motionCurve?.pacing === pacing
                                ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                                : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                            }`}
                          >
                            {pacing}
                          </button>
                        ))}
                      </div>
                      <label className="flex items-center justify-between text-[11.5px] cursor-pointer">
                        <span className="text-[var(--velum-ink-secondary)]">Orient to path</span>
                        <Checkbox
                          checked={Boolean(selectedElement.motionCurve.orientToPath)}
                          onCheckedChange={(checked) => patchMotionCurve({ orientToPath: checked === true })}
                        />
                      </label>
                    </div>
                  )}
                </div>
                </div>
              </InspectorSection>
            ) : (
              <InspectorSection title="Scene choreography" defaultOpen>
                {layerItems.length === 0 ? (
                  <p className="text-[12px] text-[var(--velum-ink-muted)]">Select an element to tune enter, emphasis, and exit motion.</p>
                ) : (
                  <div className="space-y-1">
                    {layerItems.map((el) => (
                      <button key={el.id} type="button" onClick={() => onSelectElement?.(el.id)} className="w-full flex items-center justify-between gap-2 text-[12px] py-1.5 px-2 rounded-[6px] bg-[var(--velum-surface-muted)]/50 hover:bg-[var(--velum-surface-muted)] cursor-pointer text-left">
                        <span className="truncate">{getElementDisplayName(el)}</span>
                        <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                          {el.animation?.enter && el.animation.enter !== 'none' ? el.animation.enter : 'static'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </InspectorSection>
            )}
          </div>
        ) : !selectedElement ? (
          /* ================= SLIDE / CANVAS INSPECTOR ================= */
          <>
            {onMagicResize && (
              <div className={sectionCls}>
                <div className="flex items-center justify-between">
                  <span className={labelCls}>Canvas size</span>
                  <span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">{canvasWidth}×{canvasHeight}</span>
                </div>
                <VelumSelect
                  testId="deck-format-preset-select"
                  ariaLabel="Canvas format preset"
                  value={formatId || 'presentation-16x9'}
                  options={DECK_FORMAT_PRESETS.map((p) => ({ value: p.id, label: p.label, meta: `${p.width}×${p.height}` }))}
                  onChange={(id) => {
                    const preset = DECK_FORMAT_PRESETS.find((p) => p.id === id);
                    if (preset) onMagicResize(preset.width, preset.height, preset.id);
                  }}
                  compact
                  align="right"
                />
                <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
                  <input type="number" min={200} max={4000} aria-label="Custom canvas width" value={customW} onChange={(e) => setCustomW(e.target.value)} className={`${fieldInputCls} tabular-nums px-2`} />
                  <input type="number" min={200} max={4000} aria-label="Custom canvas height" value={customH} onChange={(e) => setCustomH(e.target.value)} className={`${fieldInputCls} tabular-nums px-2`} />
                  <Button variant="secondary" size="xs" className="h-8" onClick={() => onMagicResize(Math.max(200, Math.min(4000, Number(customW) || canvasWidth)), Math.max(200, Math.min(4000, Number(customH) || canvasHeight)), 'custom')}>
                    Resize
                  </Button>
                </div>
              </div>
            )}

            <div className={sectionCls}>
              <span className={labelCls}>Layout</span>
              <VelumSelect
                testId="deck-slide-layout-select"
                ariaLabel="Slide layout"
                value={slide.layout}
                options={DECK_LAYOUT_META.map((l) => ({ value: l.id, label: l.label }))}
                onChange={(v) => onSwitchLayout(v as DeckSlideLayout)}
                compact
                align="right"
              />
            </div>

            <div className={sectionCls}>
              <div className="flex items-center justify-between">
                <span className={labelCls}>Background</span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    title={slide.backgroundGradient ? 'Switch to solid fill' : 'Add gradient'}
                    onClick={() => onUpdateSlide({ backgroundGradient: slide.backgroundGradient ? null : { from: bgHex, to: '#f7dce0', angle: 135 } })}
                    className="h-6 w-6 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                  >
                    {slide.backgroundGradient ? <Minus className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label={slide.backgroundVisible === false ? 'Show background' : 'Hide background'}
                    onClick={() => onUpdateSlide({ backgroundVisible: slide.backgroundVisible === false })}
                    className="h-6 w-6 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                  >
                    {slide.backgroundVisible === false ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              {slide.backgroundGradient ? (
                <div className="grid grid-cols-[1fr_1fr_56px] gap-1.5">
                  <DeckColorPicker ariaLabel="Gradient start" value={slide.backgroundGradient.from} onChange={(hex) => onUpdateSlide({ backgroundGradient: { ...slide.backgroundGradient!, from: hex } })} documentColors={documentColors} showHexText={false} />
                  <DeckColorPicker ariaLabel="Gradient end" value={slide.backgroundGradient.to} onChange={(hex) => onUpdateSlide({ backgroundGradient: { ...slide.backgroundGradient!, to: hex } })} documentColors={documentColors} showHexText={false} />
                  <input type="number" aria-label="Gradient angle" value={slide.backgroundGradient.angle} onChange={(e) => onUpdateSlide({ backgroundGradient: { ...slide.backgroundGradient!, angle: Number(e.target.value) || 0 } })} className={`${fieldInputCls} tabular-nums px-2`} />
                </div>
              ) : (
                <DeckColorPicker
                  ariaLabel="Slide background"
                  value={bgHex}
                  onChange={(hex) => onUpdateSlide({ backgroundColor: hex, backgroundGradient: null })}
                  documentColors={documentColors}
                />
              )}
            </div>

            <div className={sectionCls}>
              <div className="flex items-center justify-between">
                <span className={labelCls}>Transition</span>
                <button type="button" onClick={onPreviewTransition} className="text-[11.5px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer">
                  Preview
                </button>
              </div>
              <VelumSelect
                ariaLabel="Transition effect"
                value={slide.transition || 'fade'}
                options={TRANSITION_OPTIONS}
                onChange={(v) => onUpdateSlide({ transition: v as DeckSlideTransition })}
                compact
                align="right"
              />
            </div>

            <div className={sectionCls}>
              <div className="flex items-center justify-between">
                <span className={labelCls}>Theme</span>
                <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--velum-ink-muted)] cursor-pointer">
                  <Checkbox checked={applyThemeAll} onCheckedChange={(checked) => setApplyThemeAll(checked === true)} />
                  <span>All pages</span>
                </label>
              </div>
              <div className="flex items-center justify-between gap-1.5 pt-0.5">
                {DECK_THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`deck-theme-swatch-${preset.id}`}
                    title={`Apply ${preset.name} theme`}
                    aria-label={`Apply ${preset.name} theme`}
                    onClick={() => onApplyThemePreset(preset.id, applyThemeAll)}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform hover:scale-110 ring-1 ring-black/10 ${
                      bgHex.toUpperCase() === preset.background.toUpperCase()
                        ? 'ring-2 ring-[var(--velum-accent-brand)] ring-offset-2 ring-offset-[var(--velum-surface)]'
                        : ''
                    }`}
                    style={{ backgroundColor: preset.swatch }}
                  />
                ))}
              </div>
            </div>

            <div className={sectionCls}>
              <span className={labelCls}>Typography</span>
              <div className="flex items-baseline gap-5 px-1 pt-0.5">
                <span className="text-[26px] font-medium leading-none text-[var(--velum-ink)]" style={{ fontFamily: "'DM Sans', sans-serif" }}>Aa</span>
                <span className="text-[28px] italic leading-none text-[var(--velum-ink)]" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>Aa</span>
              </div>
              <FontFamilyPicker testId="deck-body-font-select" ariaLabel="Body font" value={activeBodyFont} onChange={(f) => handleSetDeckFont('body', f)} onNotify={onNotify} />
              <FontFamilyPicker testId="deck-heading-font-select" ariaLabel="Heading font" value={activeHeadingFont} onChange={(f) => handleSetDeckFont('heading', f)} onNotify={onNotify} />
            </div>

            <div className={sectionCls}>
              <span className={labelCls}>Master &amp; Print</span>
              {onTogglePageNumbers && (
                <label className="flex items-center justify-between text-[12px] cursor-pointer">
                  <span className="text-[var(--velum-ink-secondary)]">Page numbers (01 / N)</span>
                  <Checkbox checked={showPageNumbers} onCheckedChange={(checked) => onTogglePageNumbers(checked === true)} />
                </label>
              )}
              {onToggleFooterBar && (
                <label className="flex items-center justify-between text-[12px] cursor-pointer">
                  <span className="text-[var(--velum-ink-secondary)]">Deck footer text</span>
                  <Checkbox checked={showFooterBar} onCheckedChange={(checked) => onToggleFooterBar(checked === true)} />
                </label>
              )}
              {onToggleBleed && (
                <label className="flex items-center justify-between text-[12px] cursor-pointer">
                  <span className="text-[var(--velum-ink-secondary)]">Print bleed &amp; crop marks</span>
                  <Checkbox checked={showBleed} onCheckedChange={(checked) => onToggleBleed(checked === true)} />
                </label>
              )}
            </div>

            <div className="px-3.5 py-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className={labelCls}>Audio</span>
                <button type="button" data-testid="deck-inspector-audio-btn" aria-label="Add slide audio narration" onClick={onOpenAudioRecorder} className="h-6 w-6 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer">
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              {slide.narration ? (
                <div className="space-y-1.5">
                  <audio controls src={slide.narration.mediaUrl} className="w-full h-8" />
                  <button type="button" onClick={() => onUpdateSlide({ narration: null })} className="text-[11.5px] text-[var(--velum-danger)] hover:underline cursor-pointer">Remove audio</button>
                </div>
              ) : (
                <button type="button" onClick={onOpenAudioRecorder} className="w-full h-8 rounded-[7px] border border-dashed border-[var(--velum-border-strong)] text-[12px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]/60 inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <Mic className="w-3.5 h-3.5" />
                  <span>Attach narration</span>
                </button>
              )}
            </div>
          </>
        ) : (
          /* ================= ELEMENT CONTEXTUAL INSPECTOR ================= */
          <>
            <div className={sectionCls}>
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <div className="min-w-0 flex items-center gap-1.5">
                  <span className={`${labelCls} truncate`}>{getElementDisplayName(selectedElement)}</span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {onCopyStyle && (
                    <button type="button" title="Copy style (⌘⇧C)" aria-label="Copy style" onClick={() => onCopyStyle(selectedElement)} className="h-6 w-6 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"><Paintbrush className="w-3.5 h-3.5" /></button>
                  )}
                  {onPasteStyle && hasCopiedStyle && (
                    <button type="button" title="Paste style (⌘⇧V)" aria-label="Paste style" onClick={() => onPasteStyle(selectedElement.id)} className="h-6 w-6 rounded-[5px] flex items-center justify-center text-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-soft)] cursor-pointer"><ClipboardPaste className="w-3.5 h-3.5" /></button>
                  )}
                  {selectedElement.groupId && (
                    <button type="button" title="Detach from group" aria-label="Detach from group" data-testid="deck-el-detach-group-btn" onClick={() => { onUpdateElement(selectedElement.id, { groupId: undefined }); onNotify?.('Detached from group'); }} className="h-6 w-6 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"><Ungroup className="w-3.5 h-3.5" /></button>
                  )}
                  <button type="button" title="Duplicate (⌘D)" aria-label="Duplicate element" onClick={() => onDuplicateElement(selectedElement.id)} className="h-6 w-6 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
                  <button
                    type="button"
                    data-testid="deck-el-position-lock"
                    aria-pressed={Boolean(selectedElement.positionLocked)}
                    title={selectedElement.positionLocked ? 'Unlock position (allow moving)' : 'Lock position only (allow text/color edits)'}
                    aria-label={selectedElement.positionLocked ? 'Unlock position' : 'Lock position only'}
                    onClick={() => onUpdateElement(selectedElement.id, { positionLocked: !selectedElement.positionLocked })}
                    className={`h-6 px-1.5 rounded-[6px] text-[11px] font-semibold cursor-pointer transition-colors ${
                      selectedElement.positionLocked
                        ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                        : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    Pos
                  </button>
                  <button type="button" title={selectedElement.locked ? 'Unlock' : 'Lock'} aria-label={selectedElement.locked ? 'Unlock element' : 'Lock element'} onClick={() => onUpdateElement(selectedElement.id, { locked: !selectedElement.locked })} className="h-6 w-6 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer">{selectedElement.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}</button>
                  <button type="button" title="Delete element" aria-label="Delete element" data-testid="deck-el-delete-btn" onClick={() => onDeleteElement(selectedElement.id)} className="h-6 w-6 rounded-[5px] flex items-center justify-center text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>

              {(selectedElement.groupId || matchingAcrossSlidesCount > 0) && (
                <div className="flex items-center justify-between gap-2 rounded-[7px] bg-[var(--velum-surface-muted)]/70 px-2.5 py-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[var(--velum-ink-secondary)] truncate">
                    <Layers className="w-3 h-3 shrink-0 text-[var(--velum-accent-brand)]" />
                    <span className="truncate">
                      {matchingAcrossSlidesCount > 0
                        ? `Matches ${matchingAcrossSlidesCount} slide(s)`
                        : 'Reusable component'}
                    </span>
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {selectedElement.groupId && onAddDiagramNode && (
                      <button
                        type="button"
                        data-testid="deck-diagram-add-node-btn"
                        onClick={() => onAddDiagramNode(selectedElement.groupId!)}
                        className="text-[11px] font-semibold text-[var(--velum-ink)] hover:text-[var(--velum-accent-brand)] cursor-pointer"
                      >
                        + Node
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="deck-propagate-component-btn"
                      onClick={() => {
                        if (onPropagateComponent) {
                          onPropagateComponent(selectedElement);
                        } else {
                          onNotify?.('Propagated component updates across matching slides');
                        }
                      }}
                      className="text-[11px] font-semibold text-[var(--velum-accent-brand)] hover:underline shrink-0 cursor-pointer"
                    >
                      Propagate
                    </button>
                  </div>
                </div>
              )}

              {/* Alignment strip */}
              <div className="grid grid-cols-6 gap-0.5">
                {[
                  { id: 'left', icon: <AlignHorizontalJustifyStart className="w-3.5 h-3.5" />, label: 'Align left' },
                  { id: 'center-h', icon: <AlignHorizontalJustifyCenter className="w-3.5 h-3.5" />, label: 'Center horizontal' },
                  { id: 'right', icon: <AlignHorizontalJustifyEnd className="w-3.5 h-3.5" />, label: 'Align right' },
                  { id: 'top', icon: <AlignVerticalJustifyStart className="w-3.5 h-3.5" />, label: 'Align top' },
                  { id: 'center-v', icon: <AlignVerticalJustifyCenter className="w-3.5 h-3.5" />, label: 'Center vertical' },
                  { id: 'bottom', icon: <AlignVerticalJustifyEnd className="w-3.5 h-3.5" />, label: 'Align bottom' },
                ].map((a) => (
                  <button key={a.id} type="button" aria-label={a.label} onClick={() => onAlignElement(selectedElement.id, a.id as never)} className="h-7 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer">{a.icon}</button>
                ))}
              </div>

              {/* Figma UI3 Scrubbable X / Y / W <-> H (Aspect Lock) / deg / Expandable Corner R */}
              <div className="space-y-1.5 text-[11.5px]">
                <div className="grid grid-cols-2 gap-1.5">
                  <ScrubbableNumberField
                    label="X"
                    value={Math.round(selectedElement.x)}
                    ariaLabel="Element X position"
                    onCommitStart={onCommitHistory}
                    onChange={(v) => onUpdateElement(selectedElement.id, { x: v })}
                  />
                  <ScrubbableNumberField
                    label="Y"
                    value={Math.round(selectedElement.y)}
                    ariaLabel="Element Y position"
                    onCommitStart={onCommitHistory}
                    onChange={(v) => onUpdateElement(selectedElement.id, { y: v })}
                  />
                </div>
                <div className="flex items-center gap-1">
                  <ScrubbableNumberField
                    label="W"
                    value={Math.round(selectedElement.width)}
                    min={16}
                    ariaLabel="Element width"
                    className="flex-1"
                    onCommitStart={onCommitHistory}
                    onChange={(v) => {
                      const ratio = selectedElement.height / Math.max(1, selectedElement.width);
                      onUpdateElement(
                        selectedElement.id,
                        aspectLocked
                          ? { width: v, height: Math.max(16, Math.round(v * ratio)) }
                          : { width: v }
                      );
                    }}
                  />
                  <AspectRatioLockButton
                    locked={aspectLocked}
                    onToggle={() => setAspectLocked((v) => !v)}
                    testId="deck-aspect-lock-btn"
                  />
                  <ScrubbableNumberField
                    label="H"
                    value={Math.round(selectedElement.height)}
                    min={16}
                    ariaLabel="Element height"
                    className="flex-1"
                    onCommitStart={onCommitHistory}
                    onChange={(v) => {
                      const ratio = selectedElement.width / Math.max(1, selectedElement.height);
                      onUpdateElement(
                        selectedElement.id,
                        aspectLocked
                          ? { height: v, width: Math.max(16, Math.round(v * ratio)) }
                          : { height: v }
                      );
                    }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5 items-start">
                  <ScrubbableNumberField
                    label={<RotateCw className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />}
                    value={Math.round(selectedElement.rotation || 0)}
                    min={-360}
                    max={360}
                    unit="°"
                    ariaLabel="Rotation degrees"
                    onCommitStart={onCommitHistory}
                    onChange={(v) => onUpdateElement(selectedElement.id, { rotation: v })}
                  />
                  <CornerRadiusControl
                    radius={Math.round(selectedElement.borderRadius || 0)}
                    corners={
                      cornerDraft || {
                        tl: Math.round(selectedElement.borderRadius || 0),
                        tr: Math.round(selectedElement.borderRadius || 0),
                        br: Math.round(selectedElement.borderRadius || 0),
                        bl: Math.round(selectedElement.borderRadius || 0),
                      }
                    }
                    onCommitStart={onCommitHistory}
                    onChangeRadius={(v) => {
                      setCornerDraft({ tl: v, tr: v, br: v, bl: v });
                      onUpdateElement(selectedElement.id, { borderRadius: Math.max(0, v) });
                    }}
                    onChangeCorners={(next) => {
                      setCornerDraft(next);
                      const avg = Math.round((next.tl + next.tr + next.br + next.bl) / 4);
                      onUpdateElement(selectedElement.id, { borderRadius: Math.max(0, avg) });
                    }}
                  />
                </div>
              </div>

              {/* Opacity slider */}
              <DeckSliderField
                label="Opacity"
                value={Math.round(selectedElement.opacity ?? 100)}
                min={0}
                max={100}
                step={1}
                defaultValue={100}
                unit="%"
                onCommitStart={onCommitHistory}
                onChange={(v) => onUpdateElement(selectedElement.id, { opacity: v })}
              />

              {/* Blend mode */}
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="text-[var(--velum-ink-muted)] shrink-0">Blend</span>
                <div className="w-[156px]">
                  <VelumSelect
                    ariaLabel="Blend mode"
                    value={selectedElement.blendMode || 'normal'}
                    options={BLEND_MODE_OPTIONS}
                    onChange={(v) => onUpdateElement(selectedElement.id, { blendMode: v as DeckBlendMode })}
                    compact
                    align="right"
                  />
                </div>
              </div>
            </div>

            {/* TEXT PROPERTIES + FULL CANVA TOOLBAR */}
            {(selectedElement.kind === 'text' || selectedElement.kind === 'link') && (
              <div className={sectionCls}>
                <span className={labelCls}>Typography</span>
                <FontFamilyPicker
                  testId="deck-el-font-select"
                  ariaLabel="Text font family"
                  value={selectedElement.fontFamily || 'DM Sans'}
                  onChange={(f) =>
                    onUpdateElement(selectedElement.id, {
                      fontFamily: f,
                      fontWeight: clampFontWeight(f, selectedElement.fontWeight),
                    })
                  }
                  onNotify={onNotify}
                />

                {/* Canva-style Font Size Stepper + Weight */}
                <div className="grid grid-cols-[1fr_1fr] gap-1.5">
                  <div className="h-8 rounded-[8px] bg-[var(--velum-surface-muted)]/75 flex items-center justify-between px-0.5">
                    <button
                      type="button"
                      aria-label="Decrease font size"
                      onClick={(e) => onUpdateElement(selectedElement.id, { fontSize: Math.max(10, (selectedElement.fontSize || 32) - (e.shiftKey ? 8 : 2)) })}
                      className="h-7 w-7 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface)] text-[var(--velum-ink)] cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      aria-label="Font size"
                      min={10}
                      max={320}
                      value={Math.round(selectedElement.fontSize || 32)}
                      onChange={(e) => onUpdateElement(selectedElement.id, { fontSize: Math.max(10, Math.min(320, Number(e.target.value) || 16)) })}
                      className="w-10 bg-transparent text-center text-[12px] font-medium tabular-nums text-[var(--velum-ink)] outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Increase font size"
                      onClick={(e) => onUpdateElement(selectedElement.id, { fontSize: Math.min(320, (selectedElement.fontSize || 32) + (e.shiftKey ? 8 : 2)) })}
                      className="h-7 w-7 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface)] text-[var(--velum-ink)] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  {(() => {
                    const availableWeights = getFontAvailableWeights(selectedElement.fontFamily);
                    const weightOpts = WEIGHT_OPTIONS.filter((opt) =>
                      availableWeights.includes(Number(opt.value) as 400 | 500 | 600 | 700)
                    );
                    const safeWeight = clampFontWeight(selectedElement.fontFamily, selectedElement.fontWeight);
                    return (
                      <VelumSelect
                        ariaLabel="Font weight"
                        value={String(safeWeight)}
                        options={weightOpts.length ? weightOpts : [WEIGHT_OPTIONS[0]]}
                        onChange={(v) => onUpdateElement(selectedElement.id, { fontWeight: Number(v) as 400 | 500 | 600 | 700 })}
                        compact
                        align="right"
                      />
                    );
                  })()}
                </div>

                {/* B / I / U / S / AA */}
                <div className="grid grid-cols-5 rounded-[8px] bg-[var(--velum-surface-muted)]/75 p-0.5 gap-0.5">
                  {(() => {
                    const boldSupported = canFontBeBold(selectedElement.fontFamily);
                    return (
                      <span
                        className="flex"
                        title={
                          boldSupported
                            ? 'Bold'
                            : `${selectedElement.fontFamily || 'This font'} ships Regular weight only`
                        }
                      >
                        <button
                          type="button"
                          aria-label="Bold"
                          disabled={!boldSupported}
                          aria-pressed={boldSupported && (selectedElement.fontWeight || 400) >= 600}
                          onClick={() => {
                            if (!boldSupported) return;
                            onUpdateElement(selectedElement.id, {
                              fontWeight: (selectedElement.fontWeight || 400) >= 600 ? 400 : 700,
                            });
                          }}
                          className={`w-full h-7 rounded-[6px] font-bold text-[12px] transition-colors disabled:opacity-40 disabled:pointer-events-none cursor-pointer ${
                            boldSupported && (selectedElement.fontWeight || 400) >= 600
                              ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                              : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          B
                        </button>
                      </span>
                    );
                  })()}
                  <button
                    type="button"
                    aria-label="Italic"
                    aria-pressed={Boolean(selectedElement.italic)}
                    onClick={() => onUpdateElement(selectedElement.id, { italic: !selectedElement.italic })}
                    className={`h-7 rounded-[6px] italic text-[12.5px] cursor-pointer transition-colors ${selectedElement.italic ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs' : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'}`}
                  >
                    I
                  </button>
                  <button
                    type="button"
                    aria-label="Underline"
                    aria-pressed={Boolean(selectedElement.underline)}
                    onClick={() => onUpdateElement(selectedElement.id, { underline: !selectedElement.underline })}
                    className={`h-7 rounded-[6px] underline text-[12px] cursor-pointer transition-colors ${selectedElement.underline ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs' : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'}`}
                  >
                    U
                  </button>
                  <button
                    type="button"
                    aria-label="Strikethrough"
                    aria-pressed={Boolean(selectedElement.strikethrough)}
                    onClick={() => onUpdateElement(selectedElement.id, { strikethrough: !selectedElement.strikethrough })}
                    className={`h-7 rounded-[6px] line-through text-[12px] cursor-pointer transition-colors ${selectedElement.strikethrough ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs' : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'}`}
                  >
                    S
                  </button>
                  <button
                    type="button"
                    aria-label="Uppercase"
                    aria-pressed={Boolean(selectedElement.textEffects?.uppercase)}
                    onClick={() => patchTextEffects({ uppercase: !selectedElement.textEffects?.uppercase })}
                    className={`h-7 rounded-[6px] text-[11px] font-semibold cursor-pointer transition-colors ${selectedElement.textEffects?.uppercase ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs' : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'}`}
                  >
                    AA
                  </button>
                </div>

                {/* Align + List Controls */}
                <div className="flex items-center justify-between gap-1.5">
                  <div className="inline-flex rounded-[8px] bg-[var(--velum-surface-muted)]/75 p-0.5 gap-0.5">
                    {(['left', 'center', 'right'] as const).map((al) => (
                      <button
                        key={al}
                        type="button"
                        aria-label={`Align ${al}`}
                        onClick={() => onUpdateElement(selectedElement.id, { align: al })}
                        className={`h-6 w-8 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors ${(selectedElement.align || 'left') === al ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs' : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'}`}
                      >
                        {al === 'left' ? <AlignLeft className="w-3.5 h-3.5" /> : al === 'center' ? <AlignCenter className="w-3.5 h-3.5" /> : <AlignRight className="w-3.5 h-3.5" />}
                      </button>
                    ))}
                  </div>
                  {selectedElement.kind === 'text' && (
                    <div className="inline-flex rounded-[8px] bg-[var(--velum-surface-muted)]/75 p-0.5 gap-0.5">
                      <button type="button" aria-label="Toggle bullet list" title="Bullet list" onClick={() => onUpdateElement(selectedElement.id, { text: toggleListPrefix(selectedElement.text || '', 'bullet') })} className="h-6 w-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)] cursor-pointer"><List className="w-3.5 h-3.5" /></button>
                      <button type="button" aria-label="Toggle numbered list" title="Numbered list" onClick={() => onUpdateElement(selectedElement.id, { text: toggleListPrefix(selectedElement.text || '', 'number') })} className="h-6 w-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)] cursor-pointer"><ListOrdered className="w-3.5 h-3.5" /></button>
                      <button
                        type="button"
                        aria-label="Toggle right-to-left text direction"
                        aria-pressed={selectedElement.direction === 'rtl'}
                        title="RTL / LTR direction"
                        onClick={() => onUpdateElement(selectedElement.id, { direction: selectedElement.direction === 'rtl' ? 'ltr' : 'rtl' })}
                        className={`h-6 px-1.5 rounded-[6px] text-[11px] font-semibold cursor-pointer ${selectedElement.direction === 'rtl' ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs' : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)]'}`}
                      >
                        {selectedElement.direction === 'rtl' ? 'RTL' : 'LTR'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Vertical anchor + Auto-fit */}
                {selectedElement.kind === 'text' && (
                  <div className="flex items-center justify-between gap-2 text-[11.5px]">
                    <div className="inline-flex rounded-[8px] bg-[var(--velum-surface-muted)]/75 p-0.5 gap-0.5">
                      {(['top', 'middle', 'bottom'] as const).map((va) => (
                        <button
                          key={va}
                          type="button"
                          aria-label={`Vertical align ${va}`}
                          onClick={() => onUpdateElement(selectedElement.id, { verticalAlign: va })}
                          className={`h-6 w-7 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors ${(selectedElement.verticalAlign || 'top') === va ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs' : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'}`}
                        >
                          {va === 'top' ? <AlignVerticalJustifyStart className="w-3.5 h-3.5" /> : va === 'middle' ? <AlignVerticalJustifyCenter className="w-3.5 h-3.5" /> : <AlignVerticalJustifyEnd className="w-3.5 h-3.5" />}
                        </button>
                      ))}
                    </div>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--velum-ink-secondary)]">
                      <Checkbox
                        aria-label="Auto-fit"
                        checked={Boolean(selectedElement.autoFitText)}
                        onCheckedChange={(checked) => onUpdateElement(selectedElement.id, { autoFitText: checked === true })}
                      />
                      <span>Auto-fit</span>
                    </label>
                  </div>
                )}

                {/* Text Color + Highlight Swatches + Live WCAG Contrast Guard */}
                <div className="space-y-1.5">
                  <div className="grid grid-cols-[1fr_auto] gap-1.5 items-center">
                    <DeckColorPicker
                      ariaLabel="Text color"
                      value={selectedElement.color || '#181a1f'}
                      onChange={(hex) => onUpdateElement(selectedElement.id, { color: hex })}
                      documentColors={documentColors}
                    />
                    {selectedElement.kind === 'text' && (
                      <DeckColorPicker
                        ariaLabel="Text highlight"
                        value={selectedElement.bgFill || 'transparent'}
                        onChange={(hex) => onUpdateElement(selectedElement.id, { bgFill: hex === 'transparent' ? undefined : hex })}
                        onClear={() => onUpdateElement(selectedElement.id, { bgFill: undefined })}
                        allowClear
                        compact
                        documentColors={documentColors}
                        swatchPreview={
                          <span className="w-full h-full rounded-[4px] flex items-center justify-center" style={{ backgroundColor: selectedElement.bgFill || 'transparent' }}>
                            <Highlighter className="w-3.5 h-3.5 text-[var(--velum-ink-secondary)]" />
                          </span>
                        }
                      />
                    )}
                  </div>
                  {(() => {
                    const bg = selectedElement.bgFill || getSlideBgColor(slide);
                    const fg = selectedElement.color || '#181a1f';
                    const ratio = getContrastRatio(fg, bg);
                    const badge = getWcagBadge(ratio);
                    const isLow = badge === 'Low';
                    return (
                      <div
                        data-testid="deck-contrast-indicator"
                        className="flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded-[6px] bg-[var(--velum-surface-muted)]/60"
                      >
                        <span className="inline-flex items-center gap-1.5 tabular-nums text-[var(--velum-ink-secondary)]">
                          <span
                            className={`px-1.5 py-0.5 rounded-[4px] font-semibold leading-none ${
                              isLow
                                ? 'bg-[var(--velum-danger)]/15 text-[var(--velum-danger)]'
                                : 'bg-[var(--velum-pine)]/15 text-[var(--velum-pine)]'
                            }`}
                          >
                            {badge}
                          </span>
                          <span>{ratio.toFixed(1)}:1 contrast</span>
                        </span>
                        {isLow && (
                          <button
                            type="button"
                            data-testid="deck-fix-contrast-btn"
                            onClick={() => onUpdateElement(selectedElement.id, { color: pickBestContrastInk(bg) })}
                            className="font-semibold text-[var(--velum-accent-brand)] hover:underline cursor-pointer"
                          >
                            Fix
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Spacing Sliders */}
                {selectedElement.kind === 'text' && (
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-2 gap-2.5">
                      <DeckSliderField
                        label="Leading"
                        value={selectedElement.lineHeight ?? 1.15}
                        min={0.8}
                        max={2.2}
                        step={0.05}
                        defaultValue={1.15}
                        onCommitStart={onCommitHistory}
                        onChange={(v) => onUpdateElement(selectedElement.id, { lineHeight: v })}
                      />
                      <DeckSliderField
                        label="Track"
                        value={selectedElement.letterSpacing ?? 0}
                        min={-0.06}
                        max={0.3}
                        step={0.01}
                        defaultValue={0}
                        unit="em"
                        onCommitStart={onCommitHistory}
                        onChange={(v) => onUpdateElement(selectedElement.id, { letterSpacing: v })}
                      />
                    </div>
                    <DeckSliderField
                      label="Paragraph spacing"
                      value={selectedElement.paragraphSpacing ?? 0}
                      min={0}
                      max={48}
                      step={2}
                      defaultValue={0}
                      unit="px"
                      onCommitStart={onCommitHistory}
                      onChange={(v) => onUpdateElement(selectedElement.id, { paragraphSpacing: v })}
                    />
                  </div>
                )}

                {/* Visual Text Effect Cards */}
                {selectedElement.kind === 'text' && (
                  <div className="pt-2 border-t border-[var(--velum-border)]/70 space-y-2">
                  <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">Effects</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => patchTextEffects({ shadow: !selectedElement.textEffects?.shadow })}
                        className={`rounded-[8px] py-2 flex flex-col items-center gap-1 cursor-pointer transition-colors ${selectedElement.textEffects?.shadow ? 'bg-[var(--velum-accent-brand-soft)] ring-1 ring-[var(--velum-accent-brand)]' : 'bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-hover)]'}`}
                      >
                        <span className="text-[18px] font-semibold leading-none" style={{ textShadow: '0 3px 6px rgba(15,23,42,0.38)' }}>Ag</span>
                        <span className="text-[11px] text-[var(--velum-ink-secondary)]">Shadow</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => patchTextEffects({ glow: !selectedElement.textEffects?.glow })}
                        className={`rounded-[8px] py-2 flex flex-col items-center gap-1 cursor-pointer transition-colors ${selectedElement.textEffects?.glow ? 'bg-[var(--velum-accent-brand-soft)] ring-1 ring-[var(--velum-accent-brand)]' : 'bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-hover)]'}`}
                      >
                        <span className="text-[18px] font-semibold leading-none text-[var(--velum-accent-brand)]" style={{ textShadow: '0 0 10px var(--velum-accent-ring)' }}>Ag</span>
                        <span className="text-[11px] text-[var(--velum-ink-secondary)]">Glow</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => patchTextEffects({ textGradient: selectedElement.textEffects?.textGradient ? null : { from: '#3b4be0', to: '#ea5216', angle: 90 } })}
                        className={`rounded-[8px] py-2 flex flex-col items-center gap-1 cursor-pointer transition-colors ${selectedElement.textEffects?.textGradient ? 'bg-[var(--velum-accent-brand-soft)] ring-1 ring-[var(--velum-accent-brand)]' : 'bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-hover)]'}`}
                      >
                        <span className="inline-flex items-center gap-1 leading-none">
                          <span className="text-[16px] font-semibold text-[var(--velum-ink)]">Ag</span>
                          <svg viewBox="0 0 14 14" className="w-3.5 h-3.5 rounded-full shrink-0" aria-hidden="true">
                            <defs>
                              <linearGradient id="deck-grad-swatch" x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0%" stopColor={selectedElement.textEffects?.textGradient?.from || '#3b4be0'} />
                                <stop offset="100%" stopColor={selectedElement.textEffects?.textGradient?.to || '#ea5216'} />
                              </linearGradient>
                            </defs>
                            <circle cx="7" cy="7" r="6.5" fill="url(#deck-grad-swatch)" />
                          </svg>
                        </span>
                        <span className="text-[11px] text-[var(--velum-ink-secondary)]">Gradient</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => patchTextEffects({ lift: !selectedElement.textEffects?.lift })}
                        className={`rounded-[8px] py-2 flex flex-col items-center gap-1 cursor-pointer transition-colors ${selectedElement.textEffects?.lift ? 'bg-[var(--velum-accent-brand-soft)] ring-1 ring-[var(--velum-accent-brand)]' : 'bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-hover)]'}`}
                      >
                        <span className="text-[18px] font-semibold leading-none" style={{ textShadow: '0 8px 14px rgba(15,23,42,0.4)' }}>Ag</span>
                        <span className="text-[11px] text-[var(--velum-ink-secondary)]">Lift</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => patchTextEffects({ hollow: !selectedElement.textEffects?.hollow })}
                        className={`rounded-[8px] py-2 flex flex-col items-center gap-1 cursor-pointer transition-colors ${selectedElement.textEffects?.hollow ? 'bg-[var(--velum-accent-brand-soft)] ring-1 ring-[var(--velum-accent-brand)]' : 'bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-hover)]'}`}
                      >
                        <span
                          className="text-[18px] font-bold leading-none text-[var(--velum-ink)]"
                          style={{
                            WebkitTextFillColor: 'transparent',
                            WebkitTextStroke: '1.25px var(--velum-ink)',
                          }}
                        >
                          Ag
                        </span>
                        <span className="text-[11px] text-[var(--velum-ink-secondary)]">Hollow</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => patchTextEffects({ echo: !selectedElement.textEffects?.echo })}
                        className={`rounded-[8px] py-2 flex flex-col items-center gap-1 cursor-pointer transition-colors ${selectedElement.textEffects?.echo ? 'bg-[var(--velum-accent-brand-soft)] ring-1 ring-[var(--velum-accent-brand)]' : 'bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-hover)]'}`}
                      >
                        <span className="text-[18px] font-semibold leading-none" style={{ textShadow: '3px 3px 0 rgba(24,26,31,0.24)' }}>Ag</span>
                        <span className="text-[11px] text-[var(--velum-ink-secondary)]">Echo</span>
                      </button>
                    </div>
                    {selectedElement.textEffects?.textGradient && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <DeckColorPicker ariaLabel="Text gradient start" value={selectedElement.textEffects.textGradient.from} onChange={(hex) => patchTextEffects({ textGradient: { ...selectedElement.textEffects!.textGradient!, from: hex } })} documentColors={documentColors} showHexText={false} />
                        <DeckColorPicker ariaLabel="Text gradient end" value={selectedElement.textEffects.textGradient.to} onChange={(hex) => patchTextEffects({ textGradient: { ...selectedElement.textEffects!.textGradient!, to: hex } })} documentColors={documentColors} showHexText={false} />
                      </div>
                    )}
                    <div className="grid grid-cols-[1fr_auto] gap-1.5 items-center">
                      <label className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--velum-ink-muted)]">
                        <span>Outline width</span>
                        <input type="number" min={0} max={8} value={selectedElement.textEffects?.outlineWidth ?? 0} onChange={(e) => patchTextEffects({ outlineWidth: Math.max(0, Math.min(8, Number(e.target.value) || 0)) })} className="h-7 w-14 rounded-[8px] bg-[var(--velum-surface-muted)]/75 px-2 text-right tabular-nums text-[var(--velum-ink)] focus:outline-none focus:ring-1 focus:ring-[var(--velum-accent-brand)]" />
                      </label>
                      <DeckColorPicker ariaLabel="Outline color" value={selectedElement.textEffects?.outlineColor || '#181a1f'} onChange={(hex) => patchTextEffects({ outlineColor: hex })} documentColors={documentColors} compact />
                    </div>
                    <DeckSliderField
                      label="Curved text arc"
                      value={selectedElement.textEffects?.curve ?? 0}
                      min={-100}
                      max={100}
                      step={5}
                      defaultValue={0}
                      onCommitStart={onCommitHistory}
                      onChange={(v) => patchTextEffects({ curve: v })}
                    />
                    <label className="flex items-center justify-between text-[11.5px] cursor-pointer">
                      <span className="text-[var(--velum-ink-secondary)]">Pill line highlight</span>
                      <Checkbox
                        checked={Boolean(selectedElement.pillHighlight)}
                        onCheckedChange={(checked) => onUpdateElement(selectedElement.id, { pillHighlight: checked === true })}
                      />
                    </label>
                    <div className="space-y-1 pt-1 border-t border-[var(--velum-border)]">
                      <label className="block text-[11.5px] text-[var(--velum-ink-muted)]">
                        Accessibility description (alt text)
                        <input
                          type="text"
                          value={selectedElement.alt || ''}
                          placeholder="Optional screen-reader summary…"
                          onChange={(e) => onUpdateElement(selectedElement.id, { alt: e.target.value || undefined })}
                          className={`${fieldInputCls} mt-1`}
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* SHAPE / LINK FILL, GRADIENT & CONNECTOR ANCHORS */}
            {(selectedElement.kind === 'shape' || selectedElement.kind === 'link') && (
              <div className={sectionCls}>
                {selectedElement.kind === 'shape' && (
                  <div className="space-y-1">
                    <span className="block text-[11.5px] text-[var(--velum-ink-muted)]">Shape geometry</span>
                    <VelumSelect
                      ariaLabel="Shape type"
                      value={selectedElement.shapeType || 'rounded'}
                      options={SHAPE_OPTIONS}
                      onChange={(v) => onUpdateElement(selectedElement.id, { shapeType: v as DeckShapeType })}
                      compact
                      align="right"
                    />
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className={labelCls}>Fill</span>
                  {selectedElement.kind === 'shape' && (
                    <button
                      type="button"
                      onClick={() => onUpdateElement(selectedElement.id, { gradient: selectedElement.gradient ? null : { from: selectedElement.fill || '#e8ecfb', to: '#f7d6e0', angle: 135 } })}
                      className="text-[11.5px] text-[var(--velum-accent-brand)] hover:underline cursor-pointer"
                    >
                      {selectedElement.gradient ? 'Solid' : 'Gradient'}
                    </button>
                  )}
                </div>
                {selectedElement.gradient ? (
                  <div className="grid grid-cols-[1fr_1fr_56px] gap-1.5">
                    <DeckColorPicker ariaLabel="Gradient start" value={selectedElement.gradient.from} onChange={(hex) => onUpdateElement(selectedElement.id, { gradient: { ...selectedElement.gradient!, from: hex } })} documentColors={documentColors} showHexText={false} />
                    <DeckColorPicker ariaLabel="Gradient end" value={selectedElement.gradient.to} onChange={(hex) => onUpdateElement(selectedElement.id, { gradient: { ...selectedElement.gradient!, to: hex } })} documentColors={documentColors} showHexText={false} />
                    <input type="number" aria-label="Gradient angle" value={selectedElement.gradient.angle} onChange={(e) => onUpdateElement(selectedElement.id, { gradient: { ...selectedElement.gradient!, angle: Number(e.target.value) || 0 } })} className={`${fieldInputCls} tabular-nums px-2`} />
                  </div>
                ) : (
                  <DeckColorPicker
                    ariaLabel="Shape fill color"
                    value={selectedElement.fill || '#e8ecfb'}
                    onChange={(hex) => onUpdateElement(selectedElement.id, { fill: hex })}
                    documentColors={documentColors}
                  />
                )}
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="space-y-1">
                    <span className="text-[11.5px] text-[var(--velum-ink-muted)]">Radius</span>
                    <input type="number" min={0} max={999} value={selectedElement.borderRadius ?? 12} onChange={(e) => onUpdateElement(selectedElement.id, { borderRadius: Math.max(0, Number(e.target.value) || 0) })} className={`${fieldInputCls} tabular-nums`} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11.5px] text-[var(--velum-ink-muted)]">Border px</span>
                    <input type="number" min={0} max={20} value={selectedElement.strokeWidth ?? 0} onChange={(e) => onUpdateElement(selectedElement.id, { strokeWidth: Math.max(0, Number(e.target.value) || 0) })} className={`${fieldInputCls} tabular-nums`} />
                  </label>
                </div>
                {(selectedElement.strokeWidth ?? 0) > 0 && (
                  <div className="space-y-1.5">
                    <DeckColorPicker ariaLabel="Border color" value={selectedElement.stroke || '#181a1f'} onChange={(hex) => onUpdateElement(selectedElement.id, { stroke: hex })} documentColors={documentColors} />
                    <div className="grid grid-cols-3 gap-1">
                      {(['solid', 'dashed', 'dotted'] as const).map((dash) => (
                        <button
                          key={dash}
                          type="button"
                          onClick={() => onUpdateElement(selectedElement.id, { strokeDash: dash })}
                          className={`h-6 rounded-[5px] text-[10.5px] font-medium capitalize cursor-pointer ${(selectedElement.strokeDash || 'solid') === dash ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]' : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'}`}
                        >
                          {dash}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <label className="inline-flex items-center gap-2 text-[12px] cursor-pointer">
                  <Checkbox checked={Boolean(selectedElement.shadow)} onCheckedChange={(checked) => onUpdateElement(selectedElement.id, { shadow: checked === true })} />
                  <span>Drop shadow</span>
                </label>

                {/* Connected Diagram Anchors */}
                {selectedElement.kind === 'shape' &&
                  (selectedElement.shapeType === 'line' ||
                    selectedElement.shapeType === 'arrow' ||
                    Boolean(selectedElement.connectorFromId || selectedElement.connectorToId)) &&
                  connectableElements.length > 0 && (
                    <div className="pt-2 border-t border-[var(--velum-border)]/70 space-y-2" data-testid="deck-connector-anchors-section">
                      <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">
                        Diagram Connector Anchors
                      </span>
                      <div className="grid grid-cols-[1fr_76px] gap-1.5">
                        <VelumSelect
                          ariaLabel="Connect from node"
                          value={selectedElement.connectorFromId || ''}
                          placeholder="From node…"
                          options={[
                            { value: '', label: 'None' },
                            ...connectableElements.map((el) => ({
                              value: el.id,
                              label: getElementDisplayName(el),
                            })),
                          ]}
                          onChange={(v) =>
                            onUpdateElement(selectedElement.id, {
                              connectorFromId: v || undefined,
                            })
                          }
                          compact
                        />
                        <VelumSelect
                          ariaLabel="From anchor side"
                          value={selectedElement.connectorFromAnchor || 'e'}
                          options={ANCHOR_OPTIONS}
                          onChange={(v) =>
                            onUpdateElement(selectedElement.id, {
                              connectorFromAnchor: v as 'n' | 'e' | 's' | 'w',
                            })
                          }
                          compact
                          align="right"
                        />
                      </div>
                      <div className="grid grid-cols-[1fr_76px] gap-1.5">
                        <VelumSelect
                          ariaLabel="Connect to node"
                          value={selectedElement.connectorToId || ''}
                          placeholder="To node…"
                          options={[
                            { value: '', label: 'None' },
                            ...connectableElements.map((el) => ({
                              value: el.id,
                              label: getElementDisplayName(el),
                            })),
                          ]}
                          onChange={(v) =>
                            onUpdateElement(selectedElement.id, {
                              connectorToId: v || undefined,
                            })
                          }
                          compact
                        />
                        <VelumSelect
                          ariaLabel="To anchor side"
                          value={selectedElement.connectorToAnchor || 'w'}
                          options={ANCHOR_OPTIONS}
                          onChange={(v) =>
                            onUpdateElement(selectedElement.id, {
                              connectorToAnchor: v as 'n' | 'e' | 's' | 'w',
                            })
                          }
                          compact
                          align="right"
                        />
                      </div>
                    </div>
                  )}

                {/* Focal Crop & Zoom inside Mask Frame */}
                <div className="pt-2 border-t border-[var(--velum-border)]/70 space-y-1.5">
                  <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">Crop &amp; Zoom</span>
                  <DeckSliderField label="Zoom" value={selectedElement.imageZoom ?? 1} min={1} max={2.5} step={0.05} defaultValue={1} unit="×" onCommitStart={onCommitHistory} onChange={(v) => onUpdateElement(selectedElement.id, { imageZoom: v, objectFit: v > 1 ? 'cover' : selectedElement.objectFit })} />
                  <div className="grid grid-cols-2 gap-2">
                    <DeckSliderField label="Pan X" value={selectedElement.cropX ?? 50} min={0} max={100} step={1} defaultValue={50} unit="%" onCommitStart={onCommitHistory} onChange={(v) => onUpdateElement(selectedElement.id, { cropX: v })} />
                    <DeckSliderField label="Pan Y" value={selectedElement.cropY ?? 50} min={0} max={100} step={1} defaultValue={50} unit="%" onCommitStart={onCommitHistory} onChange={(v) => onUpdateElement(selectedElement.id, { cropY: v })} />
                  </div>
                </div>
              </div>
            )}

            {/* IMAGE PROPERTIES + TONE, BG REMOVE, PALETTE EXTRACTION & MASK */}
            {selectedElement.kind === 'image' && (
              <div className={sectionCls}>
                <span className={labelCls}>Image</span>
                <label className="w-full h-8 rounded-[8px] bg-[var(--velum-surface-muted)]/75 hover:bg-[var(--velum-surface-hover)] inline-flex items-center justify-center gap-1.5 text-[12px] font-medium cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Replace image</span>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadImageFile(f, selectedElement.id); }} />
                </label>

                {/* Local BG Remove & Palette Extraction */}
                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    variant="secondary"
                    size="xs"
                    loading={bgRemoving}
                    data-testid="deck-image-bg-remove-btn"
                    onClick={() => void handleLocalBgRemove(selectedElement)}
                    className="w-full justify-center"
                  >
                    <Eraser className="w-3 h-3" />
                    <span>BG Remove</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="xs"
                    loading={extractingPalette}
                    data-testid="deck-image-extract-palette-btn"
                    onClick={() => void handleExtractImagePalette(selectedElement)}
                    className="w-full justify-center"
                  >
                    <Palette className="w-3 h-3" />
                    <span>Palette</span>
                  </Button>
                </div>

                {extractedPalette.length > 0 && (
                  <div className="rounded-[7px] bg-[var(--velum-surface-muted)]/60 p-2 space-y-1.5" data-testid="deck-extracted-palette-swatches">
                    <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                      Click swatch to apply slide backdrop
                    </div>
                    <div className="flex items-center gap-1.5">
                      {extractedPalette.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          title={`Set slide background to ${hex}`}
                          aria-label={`Apply extracted color ${hex}`}
                          onClick={() => {
                            onUpdateSlide({ backgroundColor: hex, backgroundGradient: null });
                            onNotify?.(`Applied ${hex} to slide background`);
                          }}
                          className="h-6 flex-1 rounded-[5px] border border-black/15 cursor-pointer hover:scale-105 transition-transform"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-1.5">
                  {DECK_STARTER_MEDIA.map((m) => (
                    <button key={m.id} type="button" onClick={() => onUpdateElement(selectedElement.id, { src: m.src, alt: m.label })} className="aspect-square rounded-[6px] overflow-hidden border border-[var(--velum-border)] hover:border-[var(--velum-accent-brand)] cursor-pointer p-0.5" style={{ backgroundColor: m.bg }}>
                      <img src={m.src} alt={m.label} className="w-full h-full object-contain" />
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="flex-1 min-w-0">
                    <VelumSelect
                      ariaLabel="Image fit"
                      value={selectedElement.objectFit || 'contain'}
                      options={[{ value: 'contain', label: 'Contain' }, { value: 'cover', label: 'Cover' }]}
                      onChange={(v) => onUpdateElement(selectedElement.id, { objectFit: v as 'cover' | 'contain' })}
                      compact
                      align="right"
                    />
                  </div>
                  <button type="button" aria-label="Flip horizontally" title="Flip horizontally" onClick={() => onUpdateElement(selectedElement.id, { flipX: !selectedElement.flipX })} className="h-8 w-8 rounded-[8px] bg-[var(--velum-surface-muted)]/75 flex items-center justify-center hover:bg-[var(--velum-surface-hover)] cursor-pointer shrink-0 transition-colors">
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-1">
                  <span className="block text-[11.5px] text-[var(--velum-ink-muted)]">Frame mask</span>
                  <VelumSelect
                    ariaLabel="Image frame mask"
                    value={selectedElement.maskShape || 'none'}
                    options={MASK_OPTIONS}
                    onChange={(v) => onUpdateElement(selectedElement.id, { maskShape: v as DeckImageMask })}
                    compact
                    align="right"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-[12px] cursor-pointer">
                  <Checkbox checked={Boolean(selectedElement.shadow)} onCheckedChange={(checked) => onUpdateElement(selectedElement.id, { shadow: checked === true })} />
                  <span>Drop shadow</span>
                </label>

                {/* Focal Crop & Zoom inside Mask Frame */}
                <div className="pt-2 border-t border-[var(--velum-border)]/70 space-y-1.5">
                  <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">Crop &amp; Zoom</span>
                  <DeckSliderField label="Zoom" value={selectedElement.imageZoom ?? 1} min={1} max={2.5} step={0.05} defaultValue={1} unit="×" onCommitStart={onCommitHistory} onChange={(v) => onUpdateElement(selectedElement.id, { imageZoom: v, objectFit: v > 1 ? 'cover' : selectedElement.objectFit })} />
                  <div className="grid grid-cols-2 gap-2">
                    <DeckSliderField label="Pan X" value={selectedElement.cropX ?? 50} min={0} max={100} step={1} defaultValue={50} unit="%" onCommitStart={onCommitHistory} onChange={(v) => onUpdateElement(selectedElement.id, { cropX: v })} />
                    <DeckSliderField label="Pan Y" value={selectedElement.cropY ?? 50} min={0} max={100} step={1} defaultValue={50} unit="%" onCommitStart={onCommitHistory} onChange={(v) => onUpdateElement(selectedElement.id, { cropY: v })} />
                  </div>
                </div>

                {/* Live Filter Preset Thumbnails & Tone Controls */}
                <div className="pt-2 border-t border-[var(--velum-border)]/70 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">Filters &amp; Tone</span>
                    <button type="button" title="Reset filters" onClick={() => onUpdateElement(selectedElement.id, { filters: undefined })} className="text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] inline-flex items-center gap-0.5 cursor-pointer">
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {PHOTO_FILTER_PRESETS.map((p) => {
                      const isActive =
                        JSON.stringify(selectedElement.filters || {}) === JSON.stringify(p.filters || {});
                      return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onUpdateElement(selectedElement.id, { filters: { ...p.filters } })}
                        className={`deck-tactile-btn group rounded-[8px] overflow-hidden cursor-pointer text-center ${
                          isActive
                            ? 'ring-2 ring-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]'
                            : 'bg-[var(--velum-surface-muted)]/65 hover:ring-1 hover:ring-[var(--velum-accent-brand)]'
                        }`}
                      >
                        <div className="h-11 w-full overflow-hidden flex items-center justify-center relative">
                          {selectedElement.src && (
                            <img src={selectedElement.src} alt="" className="w-full h-full object-cover" style={{ filter: compileDeckImageFilter(p.filters) }} />
                          )}
                          {isActive && (
                            <span className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-[var(--velum-accent-brand)] text-white inline-flex items-center justify-center shadow-xs">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                        <span className="block py-0.5 text-[11px] font-medium text-[var(--velum-ink-secondary)] truncate px-0.5">{p.label}</span>
                      </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() => onUpdateElement(selectedElement.id, { filters: { grayscale: 100, sepia: 55, hueRotate: 195, contrast: 118, brightness: 104 } })}
                      className="h-6 px-2.5 rounded-[6px] bg-[var(--velum-surface-muted)]/75 hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] text-[11px] font-medium cursor-pointer transition-colors"
                    >
                      Duotone Cobalt
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateElement(selectedElement.id, { filters: { grayscale: 100, sepia: 60, hueRotate: 315, contrast: 115, brightness: 102 } })}
                      className="h-6 px-2.5 rounded-[6px] bg-[var(--velum-surface-muted)]/75 hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] text-[11px] font-medium cursor-pointer transition-colors"
                    >
                      Duotone Rose
                    </button>
                    <button
                      type="button"
                      onClick={() => patchFilters({ contrast: Math.min(160, (selectedElement.filters?.contrast ?? 100) + 14), saturation: Math.min(200, (selectedElement.filters?.saturation ?? 100) + 12) })}
                      className="h-6 px-2.5 rounded-[6px] bg-[var(--velum-surface-muted)]/75 hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] text-[11px] font-medium cursor-pointer transition-colors"
                    >
                      +Clarity
                    </button>
                  </div>
                  {(
                    [
                      { key: 'brightness', label: 'Brightness / Highlights', min: 50, max: 160, def: 100, unit: '%' },
                      { key: 'contrast', label: 'Contrast / Clarity', min: 50, max: 160, def: 100, unit: '%' },
                      { key: 'saturation', label: 'Saturation', min: 0, max: 200, def: 100, unit: '%' },
                      { key: 'sepia', label: 'Temperature (Warmth)', min: 0, max: 100, def: 0, unit: '%' },
                      { key: 'hueRotate', label: 'Tint / Hue', min: 0, max: 360, def: 0, unit: '°' },
                      { key: 'blur', label: 'Blur', min: 0, max: 16, def: 0, unit: 'px' },
                      { key: 'grayscale', label: 'Monochrome', min: 0, max: 100, def: 0, unit: '%' },
                    ] as const
                  ).map((s) => (
                    <DeckSliderField
                      key={s.key}
                      label={s.label}
                      value={selectedElement.filters?.[s.key] ?? s.def}
                      min={s.min}
                      max={s.max}
                      step={1}
                      defaultValue={s.def}
                      unit={s.unit}
                      onCommitStart={onCommitHistory}
                      onChange={(v) => patchFilters({ [s.key]: v })}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* VECTOR ICON PROPERTIES */}
            {selectedElement.kind === 'icon' && (
              <div className={sectionCls}>
                <span className={labelCls}>Vector icon</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--velum-ink-muted)]">Icon color</span>
                    <DeckColorPicker ariaLabel="Icon stroke color" value={selectedElement.color || '#181a1f'} onChange={(hex) => onUpdateElement(selectedElement.id, { color: hex })} documentColors={documentColors} showHexText={false} />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--velum-ink-muted)]">Badge fill</span>
                    <DeckColorPicker ariaLabel="Icon badge fill" value={selectedElement.fill || 'transparent'} allowClear onClear={() => onUpdateElement(selectedElement.id, { fill: 'transparent' })} onChange={(hex) => onUpdateElement(selectedElement.id, { fill: hex })} documentColors={documentColors} showHexText={false} />
                  </div>
                </div>
                <DeckSliderField
                  label="Stroke weight"
                  value={selectedElement.strokeWidth ?? 1.75}
                  min={1}
                  max={3}
                  step={0.25}
                  defaultValue={1.75}
                  onCommitStart={onCommitHistory}
                  onChange={(v) => onUpdateElement(selectedElement.id, { strokeWidth: v })}
                />
                <div className="grid grid-cols-6 gap-1 max-h-36 overflow-y-auto velum-thin-scroll pt-1">
                  {DECK_VECTOR_ICONS.map((def) => {
                    const IconComp = def.Component;
                    const active = (selectedElement.iconName || 'Sparkles') === def.id;
                    return (
                      <button
                        key={def.id}
                        type="button"
                        title={def.label}
                        aria-label={def.label}
                        onClick={() => onUpdateElement(selectedElement.id, { iconName: def.id, name: def.label })}
                        className={`h-8 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors ${active ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]' : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'}`}
                      >
                        <IconComp size={15} strokeWidth={1.75} />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* QR CODE PROPERTIES */}
            {selectedElement.kind === 'qr' && (
              <div className={sectionCls}>
                <span className={`${labelCls} inline-flex items-center gap-1.5`}>
                  <QrCode className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                  <span>QR Code</span>
                </span>
                <label className="block space-y-1">
                  <span className="text-[11.5px] text-[var(--velum-ink-muted)]">URL or text payload</span>
                  <Input type="text" aria-label="QR code value" placeholder="https://calque.app" value={selectedElement.qrValue || ''} onChange={(e) => onUpdateElement(selectedElement.id, { qrValue: e.target.value })} className="h-8 min-h-[32px] text-[12px]" />
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--velum-ink-muted)]">Code</span>
                    <DeckColorPicker ariaLabel="QR foreground color" value={selectedElement.color || '#181a1f'} onChange={(hex) => onUpdateElement(selectedElement.id, { color: hex })} documentColors={documentColors} showHexText={false} />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--velum-ink-muted)]">Card</span>
                    <DeckColorPicker ariaLabel="QR background color" value={selectedElement.fill || '#ffffff'} onChange={(hex) => onUpdateElement(selectedElement.id, { fill: hex })} documentColors={documentColors} showHexText={false} />
                  </div>
                </div>
              </div>
            )}

            {/* VIDEO CLIP PROPERTIES (Trim, Speed, Poster Frame, SRT Captions & Vault Persistence) */}
            {selectedElement.kind === 'video' && (
              <div className={sectionCls}>
                <span className={labelCls}>Video clip</span>
                <label className="block space-y-1">
                  <span className="text-[11.5px] text-[var(--velum-ink-muted)]">Video URL (MP4 / WebM)</span>
                  <Input
                    type="url"
                    placeholder="https://example.com/demo.mp4"
                    value={selectedElement.src || ''}
                    onChange={(e) => onUpdateElement(selectedElement.id, { src: e.target.value })}
                    className="h-8 min-h-[32px] text-[12px]"
                  />
                </label>
                <label className="h-8 w-full rounded-[7px] border border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload local video (MP4/WebM/MOV)</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={async (ev) => {
                      const file = ev.target.files?.[0];
                      ev.target.value = '';
                      if (!file) return;
                      const MAX_SERVER_BLOB_BYTES = 10 * 1024 * 1024;
                      const isQuickTime =
                        file.type === 'video/quicktime' || /\.mov$/i.test(file.name);
                      onNotify?.(`Saving "${file.name}"…`);
                      try {
                        if (file.size > MAX_SERVER_BLOB_BYTES || isQuickTime) {
                          const vaultUri = await putVaultBlob(file);
                          onUpdateElement(selectedElement.id, { src: vaultUri, name: file.name });
                          onNotify?.(`Stored "${file.name}" in local Offline Vault`);
                          return;
                        }
                        const dataUrl = await new Promise<string>((resolve, reject) => {
                          const reader = new FileReader();
                          reader.onload = () => resolve(String(reader.result || ''));
                          reader.onerror = () => reject(new Error('Could not read video file'));
                          reader.readAsDataURL(file);
                        });
                        const uploaded = await uploadBlobToServer({
                          dataUrl,
                          mimeType: file.type || 'video/mp4',
                          fileName: file.name,
                        });
                        const persistentSrc = uploaded?.url || (await putVaultBlob(file));
                        onUpdateElement(selectedElement.id, { src: persistentSrc, name: file.name });
                        onNotify?.(
                          uploaded?.url
                            ? `Saved persistent video "${file.name}"`
                            : `Stored "${file.name}" in local Offline Vault`
                        );
                      } catch (err) {
                        onNotify?.(err instanceof Error ? err.message : 'Failed to upload video clip');
                      }
                    }}
                  />
                </label>

                <div className="grid grid-cols-2 gap-1.5">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--velum-ink-muted)]">Trim start (s)</span>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={selectedElement.videoStartSec ?? 0}
                      onChange={(e) =>
                        onUpdateElement(selectedElement.id, {
                          videoStartSec: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className={`${fieldInputCls} tabular-nums`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--velum-ink-muted)]">Trim end (s)</span>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      placeholder="Auto"
                      value={selectedElement.videoEndSec ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        onUpdateElement(selectedElement.id, {
                          videoEndSec: raw === '' ? undefined : Math.max(0, Number(raw) || 0),
                        });
                      }}
                      className={`${fieldInputCls} tabular-nums`}
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="text-[var(--velum-ink-muted)] shrink-0">Playback speed</span>
                  <div className="w-[136px]">
                    <VelumSelect
                      ariaLabel="Video playback speed"
                      value={String(selectedElement.videoSpeed ?? 1)}
                      options={VIDEO_SPEED_OPTIONS}
                      onChange={(v) =>
                        onUpdateElement(selectedElement.id, { videoSpeed: Number(v) || 1 })
                      }
                      compact
                      align="right"
                    />
                  </div>
                </div>

                <Button
                  variant="secondary"
                  size="xs"
                  loading={capturingPoster}
                  disabled={!selectedElement.src}
                  onClick={() => void handleCaptureVideoPoster(selectedElement)}
                  className="w-full justify-center"
                >
                  <Film className="w-3 h-3" />
                  <span>Capture poster frame</span>
                </Button>

                {selectedElement.videoPoster && (
                  <div className="flex items-center gap-2 rounded-[6px] border border-[var(--velum-border)] p-1.5">
                    <img src={selectedElement.videoPoster} alt="Video poster" className="w-12 h-8 object-cover rounded-[4px] shrink-0" />
                    <span className="text-[11px] text-[var(--velum-ink-muted)] flex-1 truncate">Poster captured</span>
                    <button
                      type="button"
                      onClick={() => onUpdateElement(selectedElement.id, { videoPoster: undefined })}
                      className="text-[11px] text-[var(--velum-danger)] hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1 text-[12px]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <Checkbox checked={Boolean(selectedElement.videoAutoplay)} onCheckedChange={(checked) => onUpdateElement(selectedElement.id, { videoAutoplay: checked === true })} />
                    <span>Autoplay</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <Checkbox checked={selectedElement.videoLoop !== false} onCheckedChange={(checked) => onUpdateElement(selectedElement.id, { videoLoop: checked === true })} />
                    <span>Loop</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <Checkbox checked={selectedElement.videoMuted !== false} onCheckedChange={(checked) => onUpdateElement(selectedElement.id, { videoMuted: checked === true })} />
                    <span>Mute</span>
                  </label>
                </div>
                <DeckSliderField
                  label="Volume"
                  value={selectedElement.videoVolume ?? 80}
                  min={0}
                  max={100}
                  step={5}
                  defaultValue={80}
                  onCommitStart={onCommitHistory}
                  onChange={(v) => onUpdateElement(selectedElement.id, { videoVolume: v })}
                />

                <div className="space-y-1 pt-1 border-t border-[var(--velum-border)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">SRT Captions</span>
                    <label className="text-[11px] text-[var(--velum-accent-brand)] hover:underline cursor-pointer">
                      Load .srt
                      <input
                        type="file"
                        accept=".srt,.vtt,text/plain"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (!f) return;
                          const srt = await f.text();
                          onUpdateElement(selectedElement.id, { videoCaptionsSrt: srt });
                          onNotify?.(`Loaded captions from ${f.name}`);
                        }}
                      />
                    </label>
                  </div>
                  <Textarea
                    rows={3}
                    aria-label="Video SRT captions"
                    placeholder={'1\n00:00:00,000 --> 00:00:03,000\nWelcome to Calque Deck'}
                    value={selectedElement.videoCaptionsSrt || ''}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        videoCaptionsSrt: e.target.value || undefined,
                      })
                    }
                    className="font-mono text-[11px] min-h-[72px]"
                  />
                </div>
              </div>
            )}

            {/* CHART PROPERTIES */}
            {selectedElement.kind === 'chart' && selectedElement.chartData && (
              <div className={sectionCls}>
                <div className="flex items-center justify-between gap-2">
                  <span className={labelCls}>Chart data</span>
                  {onOpenChartDataModal && (
                    <button
                      type="button"
                      data-testid="deck-inspector-open-chart-modal"
                      onClick={() => onOpenChartDataModal(selectedElement.id)}
                      className="text-[11.5px] font-medium text-[var(--velum-accent-brand)] hover:underline cursor-pointer"
                    >
                      Spreadsheet…
                    </button>
                  )}
                </div>
                <VelumSelect
                  ariaLabel="Chart type"
                  value={selectedElement.chartData.chartType}
                  options={CHART_OPTIONS}
                  onChange={(v) => onUpdateElement(selectedElement.id, { chartData: { ...selectedElement.chartData!, chartType: v as DeckChartType } })}
                  compact
                  align="right"
                />
                <Textarea rows={4} aria-label="Chart CSV data" value={csvDraft} onChange={(e) => setCsvDraft(e.target.value)} className="font-mono text-[11px] min-h-[96px]" />
                <Button variant="secondary" size="xs" className="w-full" onClick={() => { const parsed = parseChartCsv(csvDraft, selectedElement.chartData!.chartType); onUpdateElement(selectedElement.id, { chartData: { ...parsed, unit: selectedElement.chartData!.unit, seriesColors: selectedElement.chartData!.seriesColors, showLegend: selectedElement.chartData!.showLegend, showLabels: selectedElement.chartData!.showLabels } }); onNotify?.('Chart data updated'); }}>
                  Apply chart data
                </Button>
                <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
                  <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Series colors</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedElement.chartData.seriesNames.slice(0, 4).map((sn, si) => {
                      const defaults = ['#181a1f', '#3b4be0', '#16a34a', '#b45309'];
                      const col = selectedElement.chartData?.seriesColors?.[si] || defaults[si % defaults.length];
                      return (
                        <label key={sn} className="inline-flex items-center gap-1 text-[11px] text-[var(--velum-ink-secondary)]">
                          <input
                            type="color"
                            aria-label={`${sn} series color`}
                            value={col}
                            onChange={(ev) => {
                              const nextCols = [...(selectedElement.chartData?.seriesColors || defaults.slice(0, selectedElement.chartData!.seriesNames.length))];
                              nextCols[si] = ev.target.value;
                              onUpdateElement(selectedElement.id, {
                                chartData: { ...selectedElement.chartData!, seriesColors: nextCols },
                              });
                            }}
                            className="h-6 w-6 rounded border border-[var(--velum-border)] cursor-pointer bg-transparent p-0"
                          />
                          <span className="max-w-[68px] truncate">{sn}</span>
                        </label>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <label className="inline-flex items-center gap-1.5 text-[11.5px] cursor-pointer">
                      <Checkbox checked={selectedElement.chartData.showLegend !== false} onCheckedChange={(checked) => onUpdateElement(selectedElement.id, { chartData: { ...selectedElement.chartData!, showLegend: checked === true } })} />
                      <span>Legend</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11.5px] cursor-pointer">
                      <Checkbox checked={selectedElement.chartData.showLabels !== false} onCheckedChange={(checked) => onUpdateElement(selectedElement.id, { chartData: { ...selectedElement.chartData!, showLabels: checked === true } })} />
                      <span>Data labels</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* TABLE PROPERTIES */}
            {selectedElement.kind === 'table' && selectedElement.tableData && (
              <div className={sectionCls}>
                <span className={labelCls}>Table</span>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-[var(--velum-ink-secondary)]">Rows</span>
                    <div className="inline-flex items-center gap-1 rounded-[8px] bg-[var(--velum-surface-muted)] p-0.5">
                      <button type="button" aria-label="Remove row" disabled={selectedElement.tableData.rows.length <= 1} onClick={() => onUpdateElement(selectedElement.id, { tableData: { ...selectedElement.tableData!, rows: selectedElement.tableData!.rows.slice(0, -1) } })} className="h-6 w-6 rounded-[6px] hover:bg-[var(--velum-surface)] disabled:opacity-35 flex items-center justify-center cursor-pointer"><Minus className="w-3 h-3" /></button>
                      <span className="min-w-[24px] text-center text-[11.5px] font-medium tabular-nums">{selectedElement.tableData.rows.length}</span>
                      <button type="button" aria-label="Add row" onClick={() => onUpdateElement(selectedElement.id, { tableData: { ...selectedElement.tableData!, rows: [...selectedElement.tableData!.rows, Array(selectedElement.tableData!.headers.length).fill('—')] } })} className="h-6 w-6 rounded-[6px] hover:bg-[var(--velum-surface)] flex items-center justify-center cursor-pointer"><Plus className="w-3 h-3" /></button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-[var(--velum-ink-secondary)]">Columns</span>
                    <div className="inline-flex items-center gap-1 rounded-[8px] bg-[var(--velum-surface-muted)] p-0.5">
                      <button type="button" aria-label="Remove column" disabled={selectedElement.tableData.headers.length <= 1} onClick={() => onUpdateElement(selectedElement.id, { tableData: { headers: selectedElement.tableData!.headers.slice(0, -1), rows: selectedElement.tableData!.rows.map((r) => r.slice(0, -1)) } })} className="h-6 w-6 rounded-[6px] hover:bg-[var(--velum-surface)] disabled:opacity-35 flex items-center justify-center cursor-pointer"><Minus className="w-3 h-3" /></button>
                      <span className="min-w-[24px] text-center text-[11.5px] font-medium tabular-nums">{selectedElement.tableData.headers.length}</span>
                      <button type="button" aria-label="Add column" onClick={() => onUpdateElement(selectedElement.id, { tableData: { headers: [...selectedElement.tableData!.headers, `Col ${selectedElement.tableData!.headers.length + 1}`], rows: selectedElement.tableData!.rows.map((r) => [...r, '—']) } })} className="h-6 w-6 rounded-[6px] hover:bg-[var(--velum-surface)] flex items-center justify-center cursor-pointer"><Plus className="w-3 h-3" /></button>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Header</span>
                    <ColorSwatchChip
                      ariaLabel="Table header fill"
                      color={selectedElement.tableHeaderBg || '#f3f4f6'}
                      documentColors={documentColors}
                      onChange={(hex) => onUpdateElement(selectedElement.id, { tableHeaderBg: hex })}
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Borders</span>
                    <ColorSwatchChip
                      ariaLabel="Table border color"
                      color={selectedElement.tableBorderColor || '#e2e4e8'}
                      documentColors={documentColors}
                      onChange={(hex) => onUpdateElement(selectedElement.id, { tableBorderColor: hex })}
                    />
                  </div>
                </div>
                <div className="space-y-1 pt-1">
                  <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Border style</span>
                  <BorderSideMatrix
                    active={tableBorderPreset}
                    onSelect={(preset) => {
                      setTableBorderPreset(preset);
                      onUpdateElement(selectedElement.id, {
                        tableBorderColor: preset === 'none' ? 'transparent' : selectedElement.tableBorderColor === 'transparent' ? '#cbd5e1' : selectedElement.tableBorderColor || '#cbd5e1',
                      });
                    }}
                  />
                </div>
                <div className="space-y-2 pt-1">
                  <label className="flex items-center justify-between text-[12px] cursor-pointer">
                    <span className="text-[var(--velum-ink-secondary)]">Alternating row stripes</span>
                    <Checkbox checked={Boolean(selectedElement.tableStriped)} onCheckedChange={(checked) => onUpdateElement(selectedElement.id, { tableStriped: checked === true })} />
                  </label>
                  <label className="flex items-center justify-between text-[12px] cursor-pointer">
                    <span className="text-[var(--velum-ink-secondary)]">Merge header row</span>
                    <Checkbox data-testid="deck-table-merge-header" checked={Boolean(selectedElement.tableMergeHeader)} onCheckedChange={(checked) => onUpdateElement(selectedElement.id, { tableMergeHeader: checked === true })} />
                  </label>
                  {selectedTableCells.length > 0 && (
                    <div className="pt-2 border-t border-[var(--velum-border)] space-y-2" data-testid="deck-table-cell-controls">
                      <div className="flex items-center justify-between text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                        <span>{selectedTableCells.length} cell{selectedTableCells.length === 1 ? '' : 's'} selected</span>
                        <div className="flex items-center gap-1.5">
                          {selectedTableCells.length >= 2 && onMergeTableCells && (
                            <button
                              type="button"
                              data-testid="deck-table-merge-cells-btn"
                              onClick={() => onMergeTableCells(selectedElement.id, selectedTableCells)}
                              className="font-semibold text-[var(--velum-accent-brand)] hover:underline cursor-pointer"
                            >
                              Merge
                            </button>
                          )}
                          {selectedTableCells.length === 1 &&
                            onUnmergeTableCell &&
                            ((selectedElement.tableCellStyles?.[selectedTableCells[0]]?.colSpan || 1) > 1 ||
                              (selectedElement.tableCellStyles?.[selectedTableCells[0]]?.rowSpan || 1) > 1) && (
                              <button
                                type="button"
                                data-testid="deck-table-unmerge-cell-btn"
                                onClick={() => onUnmergeTableCell(selectedElement.id, selectedTableCells[0])}
                                className="font-semibold text-[var(--velum-accent-brand)] hover:underline cursor-pointer"
                              >
                                Unmerge
                              </button>
                            )}
                        </div>
                      </div>
                      {onStyleTableCells && (
                        <div className="flex items-center gap-1">
                          {(['left', 'center', 'right'] as const).map((al) => (
                            <button
                              key={al}
                              type="button"
                              aria-label={`Align selected cells ${al}`}
                              onClick={() => onStyleTableCells(selectedElement.id, selectedTableCells, { align: al })}
                              className="flex-1 h-7 rounded-[6px] bg-[var(--velum-surface-muted)]/75 hover:bg-[var(--velum-surface-hover)] text-[11px] capitalize cursor-pointer transition-colors"
                            >
                              {al}
                            </button>
                          ))}
                          <button
                            type="button"
                            aria-label="Toggle bold on selected cells"
                            onClick={() => {
                              const curr = Boolean(selectedElement.tableCellStyles?.[selectedTableCells[0]]?.bold);
                              onStyleTableCells(selectedElement.id, selectedTableCells, { bold: !curr });
                            }}
                            className="h-7 px-2.5 rounded-[6px] bg-[var(--velum-surface-muted)]/75 hover:bg-[var(--velum-surface-hover)] text-[11px] font-bold cursor-pointer transition-colors"
                          >
                            B
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
                  <label className="block text-[11px] font-medium text-[var(--velum-ink-muted)]">Paste CSV rows</label>
                  <textarea
                    rows={3}
                    placeholder={'Name, Q1, Q2\nCore, 120, 180'}
                    onBlur={(e) => {
                      const raw = e.target.value.trim();
                      if (!raw) return;
                      const lines = raw.split(/\r?\n/).map((l) => l.split(',').map((c) => c.trim()));
                      if (lines.length >= 2 && lines[0].length >= 1) {
                        const cols = lines[0].length;
                        onUpdateElement(selectedElement.id, {
                          tableData: {
                            headers: lines[0],
                            rows: lines.slice(1).map((r) => Array.from({ length: cols }, (_, ci) => r[ci] ?? '')),
                          },
                        });
                        e.target.value = '';
                        onNotify?.(`Imported ${lines.length - 1} table rows from CSV`);
                      }
                    }}
                    className="w-full rounded-[8px] border border-transparent bg-[var(--velum-surface-muted)] p-2.5 text-[11.5px] font-mono text-[var(--velum-ink)] focus:outline-none focus:bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)] transition-colors"
                  />
                </div>
              </div>
            )}

            {/* LINK */}
            <div className={sectionCls}>
              <div className="flex items-center justify-between">
                <span className={`${labelCls} inline-flex items-center gap-1.5`}>
                  <Link2 className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                  <span>Link</span>
                </span>
                {selectedElement.link && (
                  <button type="button" onClick={() => onUpdateElement(selectedElement.id, { link: null })} className="text-[11.5px] text-[var(--velum-danger)] hover:underline cursor-pointer">Clear</button>
                )}
              </div>
              <VelumSelect
                ariaLabel="Link type"
                value={selectedElement.link?.type || 'none'}
                options={[
                  { value: 'none', label: 'No link' },
                  { value: 'url', label: 'Web URL' },
                  { value: 'slide', label: 'Jump to slide' },
                  { value: 'board', label: 'Open Calque board' },
                ]}
                onChange={(v) => {
                  if (v === 'none') onUpdateElement(selectedElement.id, { link: null });
                  else onUpdateElement(selectedElement.id, { link: { type: v as 'url' | 'slide' | 'board', target: '' } });
                }}
                compact
                align="right"
              />
              {selectedElement.link?.type === 'url' && (
                <Input type="url" placeholder="https://example.com" value={selectedElement.link.target} onChange={(e) => onUpdateElement(selectedElement.id, { link: { ...selectedElement.link!, target: e.target.value } })} className="h-8 min-h-[32px] text-[12px]" />
              )}
              {selectedElement.link?.type === 'slide' && (
                <VelumSelect
                  ariaLabel="Target slide"
                  value={selectedElement.link.target || '1'}
                  options={allSlides.map((s, i) => ({ value: String(i + 1), label: `Slide ${i + 1}: ${s.title || 'Untitled'}` }))}
                  onChange={(v) => onUpdateElement(selectedElement.id, { link: { ...selectedElement.link!, target: v } })}
                  compact
                  align="right"
                />
              )}
              {selectedElement.link?.type === 'board' && (
                <VelumSelect
                  ariaLabel="Target board"
                  value={selectedElement.link.target || ''}
                  placeholder="Choose board…"
                  options={allScenes.filter((s) => !s.isTrashed).map((s) => ({ value: s.id, label: s.title }))}
                  onChange={(v) => onUpdateElement(selectedElement.id, { link: { ...selectedElement.link!, target: v } })}
                  compact
                  align="right"
                />
              )}
            </div>

            {/* 4-WAY LAYER ORDER */}
            <div className="px-3.5 py-3 grid grid-cols-4 gap-1">
              <Button variant="secondary" size="xs" title="Bring to front" aria-label="Bring to front" onClick={() => onReorderElement(selectedElement.id, 'front')}><ArrowUpToLine className="w-3.5 h-3.5" /></Button>
              <Button variant="secondary" size="xs" title="Bring forward" aria-label="Bring forward" onClick={() => onReorderElement(selectedElement.id, 'forward')}><ArrowUp className="w-3.5 h-3.5" /></Button>
              <Button variant="secondary" size="xs" title="Send backward" aria-label="Send backward" onClick={() => onReorderElement(selectedElement.id, 'backward')}><ArrowDown className="w-3.5 h-3.5" /></Button>
              <Button variant="secondary" size="xs" title="Send to back" aria-label="Send to back" onClick={() => onReorderElement(selectedElement.id, 'back')}><ArrowDownToLine className="w-3.5 h-3.5" /></Button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
