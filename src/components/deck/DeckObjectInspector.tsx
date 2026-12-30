import React, { useEffect, useMemo, useState } from 'react';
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
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  Film,
  FlipHorizontal2,
  Folder,
  Highlighter,
  Link2,
  List,
  ListOrdered,
  Lock,
  Mic,
  Minus,
  Paintbrush,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Sparkles,
  Trash2,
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
  type DeckShapeType,
  type DeckSlide,
  type DeckSlideLayout,
  type DeckSlideTransition,
  type DeckTransitionEase,
  compileDeckImageFilter,
  getElementDisplayName,
  getSlideBgColor,
  parseChartCsv,
  serializeChartCsv,
} from '../../utils/deckEngine';
import { uploadBlobToServer } from '../../services/workspaceApi';
import { Button, Input, Popover, PopoverContent, PopoverTrigger, Textarea, VelumSelect } from '../ui';
import { DeckColorPicker } from './DeckColorPicker';
import { DeckSliderField } from './DeckSliderField';
import { DECK_VECTOR_ICONS } from './DeckVectorIcons';
import { DECK_CURATED_FONTS, ensureAllDeckFontsLoaded, ensureDeckFontLoaded, getDeckFontCss } from '../../utils/deckFonts';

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
}

const FONT_OPTIONS: { value: DeckFontFamily; label: string; css: string; sample: string }[] = [
  { value: 'DM Sans', label: 'DM Sans', css: "'DM Sans', sans-serif", sample: 'Aa' },
  { value: 'Instrument Serif', label: 'Instrument Serif', css: "'Instrument Serif', Georgia, serif", sample: 'Aa' },
  { value: 'IBM Plex Sans', label: 'IBM Plex Sans', css: "'IBM Plex Sans', sans-serif", sample: 'Aa' },
  { value: 'JetBrains Mono', label: 'JetBrains Mono', css: "'JetBrains Mono', monospace", sample: 'Aa' },
];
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

function FontFamilyPicker({
  value,
  onChange,
  ariaLabel,
  testId,
}: {
  value: DeckFontFamily;
  onChange: (font: DeckFontFamily) => void;
  ariaLabel: string;
  testId?: string;
}) {
  const [open, setOpen] = useState(false);
  const currentCss = getDeckFontCss(value);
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
          className="h-8 w-full px-2.5 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] flex items-center justify-between gap-2 text-[12.5px] text-[var(--velum-ink)] cursor-pointer transition-colors"
        >
          <span className="truncate" style={{ fontFamily: currentCss }}>{value || 'DM Sans'}</span>
          <ChevronDown className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-1.5 max-h-72 overflow-y-auto velum-thin-scroll space-y-0.5">
        {DECK_CURATED_FONTS.map((f) => {
          const active = f.name === value;
          return (
            <button
              key={f.name}
              type="button"
              onClick={() => {
                ensureDeckFontLoaded(f.name);
                onChange(f.name);
                setOpen(false);
              }}
              className={`w-full h-9 px-2.5 rounded-[7px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="w-6 text-[16px] leading-none text-center shrink-0" style={{ fontFamily: f.css }}>Aa</span>
                <span className="text-[12.5px] font-medium truncate" style={{ fontFamily: f.css }}>{f.name}</span>
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] text-[var(--velum-ink-muted)]">{f.category}</span>
                {active && <Check className="w-3.5 h-3.5" />}
              </span>
            </button>
          );
        })}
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
  const toggleGroupCollapse = (gid: string) =>
    setCollapsedGroups((prev) => ({ ...prev, [gid]: !prev[gid] }));

  useEffect(() => {
    setCustomW(String(canvasWidth));
    setCustomH(String(canvasHeight));
  }, [canvasWidth, canvasHeight]);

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
    const out: string[] = [bgHex];
    for (const el of slide.elements || []) {
      if (el.color) out.push(el.color);
      if (el.fill) out.push(el.fill);
      if (el.bgFill) out.push(el.bgFill);
      if (el.gradient) { out.push(el.gradient.from, el.gradient.to); }
    }
    return out;
  }, [bgHex, slide.elements]);

  const layerItems = useMemo(
    () => [...(slide.elements || [])].sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0)),
    [slide.elements]
  );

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

  const sectionCls = 'px-3.5 py-3 border-b border-[var(--velum-border)] space-y-2.5';
  const labelCls = 'text-[12px] font-medium text-[var(--velum-ink)]';
  const fieldInputCls =
    'h-8 w-full rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 px-2.5 text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:bg-[var(--velum-surface)] transition-colors';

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
              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] tabular-nums">
                Stack ({layerItems.length})
              </span>
              <span className="text-[11px] text-[var(--velum-ink-muted)]">Top → back</span>
            </div>
            {layerItems.length === 0 ? (
              <p className="text-[12px] text-[var(--velum-ink-muted)] px-1 py-4 text-center">
                No layers yet. Add text, shapes, images, or QR codes from the toolbar.
              </p>
            ) : (() => {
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
                      <div className="rounded-[7px] px-1.5 py-1 bg-[var(--velum-surface-muted)]/70 border border-[var(--velum-border)] flex items-center gap-1 text-[11.5px]">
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
                        onDragStart={(e) => { setDragLayerId(el.id); e.dataTransfer.effectAllowed = 'move'; }}
                        onDragOver={(e) => { if (!dragLayerId || dragLayerId === el.id) return; e.preventDefault(); setDragOverLayerId(el.id); }}
                        onDragLeave={() => { if (dragOverLayerId === el.id) setDragOverLayerId(null); }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (dragLayerId && dragLayerId !== el.id) onMoveLayerToTarget?.(dragLayerId, el.id);
                          setDragLayerId(null);
                          setDragOverLayerId(null);
                        }}
                        onDragEnd={() => { setDragLayerId(null); setDragOverLayerId(null); }}
                        data-testid={`deck-layer-row-${el.id}`}
                        onClick={() => onSelectElement?.(el.id)}
                        className={`group rounded-[7px] px-2 py-1.5 border flex items-center gap-1.5 ${el.locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'} transition-colors ${isGroup ? 'ml-4' : ''} ${
                          dragOverLayerId === el.id
                            ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]/60'
                            : isSelected
                              ? 'bg-[var(--velum-accent-brand-soft)] border-[var(--velum-accent-brand)]/40 text-[var(--velum-ink)]'
                              : 'border-transparent hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                        } ${el.hidden ? 'opacity-50' : ''}`}
                      >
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
                              className="w-full h-5 px-1 rounded bg-[var(--velum-surface)] border border-[var(--velum-accent-brand)] text-[12px] outline-none"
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
                          <div className="text-[10.5px] text-[var(--velum-ink-muted)] capitalize">
                            {el.kind}{el.alt ? ' · Alt set' : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button type="button" aria-label="Bring forward" title="Move up" onClick={() => onReorderElement(el.id, 'forward')} className="h-5 w-5 rounded flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)] cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                          <button type="button" aria-label="Send backward" title="Move down" onClick={() => onReorderElement(el.id, 'backward')} className="h-5 w-5 rounded flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)] cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                          <button type="button" aria-label={el.hidden ? 'Show layer' : 'Hide layer'} title={el.hidden ? 'Show' : 'Hide'} onClick={() => onUpdateElement(el.id, { hidden: !el.hidden })} className="h-5 w-5 rounded flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)] cursor-pointer">{el.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}</button>
                          <button type="button" aria-label={el.locked ? 'Unlock layer' : 'Lock layer'} title={el.locked ? 'Unlock' : 'Lock'} onClick={() => onUpdateElement(el.id, { locked: !el.locked })} className="h-5 w-5 rounded flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)] cursor-pointer">{el.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}</button>
                          <button type="button" aria-label="Delete layer" title="Delete" onClick={() => onDeleteElement(el.id)} className="h-5 w-5 rounded flex items-center justify-center text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                );
              });
            })()}
          </div>
        ) : tab === 'animate' ? (
          /* ================= ANIMATE TAB ================= */
          <>
            <div className={sectionCls}>
              <div className="flex items-center justify-between gap-2">
                <span className={labelCls}>Motion Studio</span>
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
                  onChange={(e) => onUpdateSlide({ sceneDurationSec: Math.max(1, Math.min(30, Number(e.target.value) || 5)) })}
                  className={`${fieldInputCls} tabular-nums`}
                />
              </label>
            </div>

            <div className={sectionCls}>
              <span className={labelCls}>Slide transition</span>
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
                    onChange={(e) => onUpdateSlide({ transitionDurationSec: Math.max(0.1, Math.min(2, Number(e.target.value) || 0.4)) })}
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
            </div>

            {selectedElement ? (
              <div className={sectionCls}>
                <span className={labelCls}>Motion · {getElementDisplayName(selectedElement)}</span>
                <div className="space-y-1.5">
                  <span className="block text-[11.5px] text-[var(--velum-ink-muted)]">Entrance</span>
                  <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Entrance animation presets">
                    {ENTER_OPTIONS.map((opt) => {
                      const active = (selectedElement.animation?.enter || 'none') === opt.value;
                      const glyph = (() => {
                        switch (opt.value) {
                          case 'none':
                            return <Minus className="w-3.5 h-3.5 opacity-55" />;
                          case 'fade':
                            return <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true"><circle cx="8" cy="8" r="5" fill="currentColor" opacity="0.45" /></svg>;
                          case 'rise':
                            return <ArrowUp className="w-3.5 h-3.5" />;
                          case 'pop':
                            return <Sparkles className="w-3.5 h-3.5" />;
                          case 'scale':
                            return <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="2" /><rect x="5.5" y="5.5" width="5" height="5" rx="1" fill="currentColor" opacity="0.4" /></svg>;
                          case 'slide-left':
                            return <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 8H3m3-3L3 8l3 3" /></svg>;
                          case 'slide-right':
                            return <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8h10m-3-3 3 3-3 3" /></svg>;
                          case 'blur-in':
                            return <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="currentColor" opacity="0.22" /><circle cx="8" cy="8" r="3" fill="currentColor" opacity="0.65" /></svg>;
                          case 'typewriter':
                            return <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M3 4h10M8 4v8m-2 0h4" /></svg>;
                          default:
                            return <Sparkles className="w-3.5 h-3.5" />;
                        }
                      })();
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => patchAnim({ enter: opt.value as DeckEnterAnimation })}
                          className={`h-11 px-1.5 rounded-[8px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
                            active
                              ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] ring-1 ring-[var(--velum-accent-brand)]'
                              : 'bg-[var(--velum-surface-muted)]/70 text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-hover)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          {glyph}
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
              </div>
            ) : (
              <div className={sectionCls}>
                <span className={labelCls}>Scene choreography</span>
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
              </div>
            )}
          </>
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
                  <input type="checkbox" checked={applyThemeAll} onChange={(e) => setApplyThemeAll(e.target.checked)} className="rounded accent-[var(--velum-accent-brand)]" />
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
              <FontFamilyPicker testId="deck-body-font-select" ariaLabel="Body font" value={activeBodyFont} onChange={(f) => handleSetDeckFont('body', f)} />
              <FontFamilyPicker testId="deck-heading-font-select" ariaLabel="Heading font" value={activeHeadingFont} onChange={(f) => handleSetDeckFont('heading', f)} />
            </div>

            <div className={sectionCls}>
              <span className={labelCls}>Master &amp; Print</span>
              {onTogglePageNumbers && (
                <label className="flex items-center justify-between text-[12px] cursor-pointer">
                  <span className="text-[var(--velum-ink-secondary)]">Page numbers (01 / N)</span>
                  <input type="checkbox" checked={showPageNumbers} onChange={(e) => onTogglePageNumbers(e.target.checked)} className="accent-[var(--velum-accent-brand)]" />
                </label>
              )}
              {onToggleFooterBar && (
                <label className="flex items-center justify-between text-[12px] cursor-pointer">
                  <span className="text-[var(--velum-ink-secondary)]">Deck footer text</span>
                  <input type="checkbox" checked={showFooterBar} onChange={(e) => onToggleFooterBar(e.target.checked)} className="accent-[var(--velum-accent-brand)]" />
                </label>
              )}
              {onToggleBleed && (
                <label className="flex items-center justify-between text-[12px] cursor-pointer">
                  <span className="text-[var(--velum-ink-secondary)]">Print bleed &amp; crop marks</span>
                  <input type="checkbox" checked={showBleed} onChange={(e) => onToggleBleed(e.target.checked)} className="accent-[var(--velum-accent-brand)]" />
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
                  <button type="button" title={selectedElement.locked ? 'Unlock' : 'Lock'} aria-label={selectedElement.locked ? 'Unlock element' : 'Lock element'} onClick={() => onUpdateElement(selectedElement.id, { locked: !selectedElement.locked })} className="h-6 w-6 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer">{selectedElement.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}</button>
                  <button type="button" title="Delete element" aria-label="Delete element" data-testid="deck-el-delete-btn" onClick={() => onDeleteElement(selectedElement.id)} className="h-6 w-6 rounded-[5px] flex items-center justify-center text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>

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

              {/* X / Y / W / H / Rot */}
              <div className="grid grid-cols-2 gap-1.5 text-[11.5px]">
                {(['x', 'y', 'width', 'height'] as const).map((prop) => (
                  <label key={prop} className="h-7 px-2 rounded-[6px] bg-[var(--velum-surface-muted)]/70 flex items-center justify-between gap-1">
                    <span className="text-[var(--velum-ink-muted)] uppercase text-[10px]">{prop === 'width' ? 'W' : prop === 'height' ? 'H' : prop}</span>
                    <input type="number" value={Math.round(selectedElement[prop])} onChange={(e) => onUpdateElement(selectedElement.id, { [prop]: Number(e.target.value) || 0 })} className="w-14 bg-transparent text-right tabular-nums text-[var(--velum-ink)] outline-none" />
                  </label>
                ))}
                <label className="h-7 px-2 rounded-[6px] bg-[var(--velum-surface-muted)]/70 flex items-center justify-between gap-1">
                  <span className="text-[var(--velum-ink-muted)] text-[10px]">°</span>
                  <input type="number" value={Math.round(selectedElement.rotation || 0)} onChange={(e) => onUpdateElement(selectedElement.id, { rotation: Number(e.target.value) || 0 })} className="w-14 bg-transparent text-right tabular-nums text-[var(--velum-ink)] outline-none" />
                </label>
                <div className="h-7 px-2 rounded-[6px] bg-[var(--velum-surface-muted)]/70 flex items-center justify-between gap-1">
                  <span className="text-[var(--velum-ink-muted)] text-[10px]">%</span>
                  <span className="tabular-nums text-[var(--velum-ink)]">{Math.round(selectedElement.opacity ?? 100)}</span>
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
                  onChange={(f) => onUpdateElement(selectedElement.id, { fontFamily: f })}
                />

                {/* Canva-style Font Size Stepper + Weight */}
                <div className="grid grid-cols-[1fr_1fr] gap-1.5">
                  <div className="h-8 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex items-center justify-between px-0.5">
                    <button
                      type="button"
                      aria-label="Decrease font size"
                      onClick={(e) => onUpdateElement(selectedElement.id, { fontSize: Math.max(10, (selectedElement.fontSize || 32) - (e.shiftKey ? 8 : 2)) })}
                      className="h-7 w-7 rounded-[5px] flex items-center justify-center hover:bg-[var(--velum-surface)] text-[var(--velum-ink)] cursor-pointer"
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
                      className="h-7 w-7 rounded-[5px] flex items-center justify-center hover:bg-[var(--velum-surface)] text-[var(--velum-ink)] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <VelumSelect
                    ariaLabel="Font weight"
                    value={String(selectedElement.fontWeight || 400)}
                    options={WEIGHT_OPTIONS}
                    onChange={(v) => onUpdateElement(selectedElement.id, { fontWeight: Number(v) as 400 | 500 | 600 | 700 })}
                    compact
                    align="right"
                  />
                </div>

                {/* B / I / U / S / AA */}
                <div className="grid grid-cols-5 rounded-[7px] border border-[var(--velum-border)] p-0.5 gap-0.5">
                  <button
                    type="button"
                    aria-label="Bold"
                    aria-pressed={(selectedElement.fontWeight || 400) >= 600}
                    onClick={() => onUpdateElement(selectedElement.id, { fontWeight: (selectedElement.fontWeight || 400) >= 600 ? 400 : 700 })}
                    className={`h-7 rounded-[5px] font-bold text-[12px] cursor-pointer transition-colors ${(selectedElement.fontWeight || 400) >= 600 ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]' : 'hover:bg-[var(--velum-surface-muted)]'}`}
                  >
                    B
                  </button>
                  <button
                    type="button"
                    aria-label="Italic"
                    aria-pressed={Boolean(selectedElement.italic)}
                    onClick={() => onUpdateElement(selectedElement.id, { italic: !selectedElement.italic })}
                    className={`h-7 rounded-[5px] italic text-[12.5px] cursor-pointer transition-colors ${selectedElement.italic ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]' : 'hover:bg-[var(--velum-surface-muted)]'}`}
                  >
                    I
                  </button>
                  <button
                    type="button"
                    aria-label="Underline"
                    aria-pressed={Boolean(selectedElement.underline)}
                    onClick={() => onUpdateElement(selectedElement.id, { underline: !selectedElement.underline })}
                    className={`h-7 rounded-[5px] underline text-[12px] cursor-pointer transition-colors ${selectedElement.underline ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]' : 'hover:bg-[var(--velum-surface-muted)]'}`}
                  >
                    U
                  </button>
                  <button
                    type="button"
                    aria-label="Strikethrough"
                    aria-pressed={Boolean(selectedElement.strikethrough)}
                    onClick={() => onUpdateElement(selectedElement.id, { strikethrough: !selectedElement.strikethrough })}
                    className={`h-7 rounded-[5px] line-through text-[12px] cursor-pointer transition-colors ${selectedElement.strikethrough ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]' : 'hover:bg-[var(--velum-surface-muted)]'}`}
                  >
                    S
                  </button>
                  <button
                    type="button"
                    aria-label="Uppercase"
                    aria-pressed={Boolean(selectedElement.textEffects?.uppercase)}
                    onClick={() => patchTextEffects({ uppercase: !selectedElement.textEffects?.uppercase })}
                    className={`h-7 rounded-[5px] text-[10.5px] font-semibold cursor-pointer transition-colors ${selectedElement.textEffects?.uppercase ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]' : 'hover:bg-[var(--velum-surface-muted)]'}`}
                  >
                    AA
                  </button>
                </div>

                {/* Align + List Controls */}
                <div className="flex items-center justify-between gap-1.5">
                  <div className="inline-flex rounded-[7px] border border-[var(--velum-border)] p-0.5 gap-0.5">
                    {(['left', 'center', 'right'] as const).map((al) => (
                      <button
                        key={al}
                        type="button"
                        aria-label={`Align ${al}`}
                        onClick={() => onUpdateElement(selectedElement.id, { align: al })}
                        className={`h-6 w-8 rounded-[5px] flex items-center justify-center cursor-pointer ${(selectedElement.align || 'left') === al ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]' : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'}`}
                      >
                        {al === 'left' ? <AlignLeft className="w-3.5 h-3.5" /> : al === 'center' ? <AlignCenter className="w-3.5 h-3.5" /> : <AlignRight className="w-3.5 h-3.5" />}
                      </button>
                    ))}
                  </div>
                  {selectedElement.kind === 'text' && (
                    <div className="inline-flex rounded-[7px] border border-[var(--velum-border)] p-0.5 gap-0.5">
                      <button type="button" aria-label="Toggle bullet list" title="Bullet list" onClick={() => onUpdateElement(selectedElement.id, { text: toggleListPrefix(selectedElement.text || '', 'bullet') })} className="h-6 w-7 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"><List className="w-3.5 h-3.5" /></button>
                      <button type="button" aria-label="Toggle numbered list" title="Numbered list" onClick={() => onUpdateElement(selectedElement.id, { text: toggleListPrefix(selectedElement.text || '', 'number') })} className="h-6 w-7 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"><ListOrdered className="w-3.5 h-3.5" /></button>
                      <button
                        type="button"
                        aria-label="Toggle right-to-left text direction"
                        aria-pressed={selectedElement.direction === 'rtl'}
                        title="RTL / LTR direction"
                        onClick={() => onUpdateElement(selectedElement.id, { direction: selectedElement.direction === 'rtl' ? 'ltr' : 'rtl' })}
                        className={`h-6 px-1.5 rounded-[5px] text-[10px] font-semibold cursor-pointer ${selectedElement.direction === 'rtl' ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]' : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'}`}
                      >
                        {selectedElement.direction === 'rtl' ? 'RTL' : 'LTR'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Text Color + Highlight Swatches */}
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

                {/* Spacing Sliders */}
                {selectedElement.kind === 'text' && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <DeckSliderField
                      label="Line height"
                      value={selectedElement.lineHeight ?? 1.15}
                      min={0.8}
                      max={2.2}
                      step={0.05}
                      defaultValue={1.15}
                      onCommitStart={onCommitHistory}
                      onChange={(v) => onUpdateElement(selectedElement.id, { lineHeight: v })}
                    />
                    <DeckSliderField
                      label="Spacing"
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
                )}

                {/* Visual Text Effect Cards */}
                {selectedElement.kind === 'text' && (
                  <div className="pt-2 border-t border-[var(--velum-border)]/70 space-y-2">
                    <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">Effects</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => patchTextEffects({ shadow: !selectedElement.textEffects?.shadow })}
                        className={`rounded-[8px] border py-2 flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${selectedElement.textEffects?.shadow ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]' : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)]'}`}
                      >
                        <span className="text-[18px] font-semibold leading-none" style={{ textShadow: '0 3px 6px rgba(15,23,42,0.38)' }}>Ag</span>
                        <span className="text-[10.5px] text-[var(--velum-ink-muted)]">Shadow</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => patchTextEffects({ glow: !selectedElement.textEffects?.glow })}
                        className={`rounded-[8px] border py-2 flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${selectedElement.textEffects?.glow ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]' : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)]'}`}
                      >
                        <span className="text-[18px] font-semibold leading-none text-[#3b4be0]" style={{ textShadow: '0 0 10px rgba(59,75,224,0.75)' }}>Ag</span>
                        <span className="text-[10.5px] text-[var(--velum-ink-muted)]">Glow</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => patchTextEffects({ textGradient: selectedElement.textEffects?.textGradient ? null : { from: '#3b4be0', to: '#ea5216', angle: 90 } })}
                        className={`rounded-[8px] border py-2 flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${selectedElement.textEffects?.textGradient ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]' : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)]'}`}
                      >
                        <span className="text-[18px] font-semibold leading-none bg-gradient-to-r from-[#3b4be0] to-[#ea5216] bg-clip-text text-transparent">Ag</span>
                        <span className="text-[10.5px] text-[var(--velum-ink-muted)]">Gradient</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => patchTextEffects({ lift: !selectedElement.textEffects?.lift })}
                        className={`rounded-[8px] border py-2 flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${selectedElement.textEffects?.lift ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]' : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)]'}`}
                      >
                        <span className="text-[18px] font-semibold leading-none" style={{ textShadow: '0 8px 14px rgba(15,23,42,0.4)' }}>Ag</span>
                        <span className="text-[10.5px] text-[var(--velum-ink-muted)]">Lift</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => patchTextEffects({ hollow: !selectedElement.textEffects?.hollow })}
                        className={`rounded-[8px] border py-2 flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${selectedElement.textEffects?.hollow ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]' : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)]'}`}
                      >
                        <span className="text-[18px] font-bold leading-none text-transparent" style={{ WebkitTextStroke: '1.2px currentColor' }}>Ag</span>
                        <span className="text-[10.5px] text-[var(--velum-ink-muted)]">Hollow</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => patchTextEffects({ echo: !selectedElement.textEffects?.echo })}
                        className={`rounded-[8px] border py-2 flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${selectedElement.textEffects?.echo ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]' : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)]'}`}
                      >
                        <span className="text-[18px] font-semibold leading-none" style={{ textShadow: '3px 3px 0 rgba(24,26,31,0.24)' }}>Ag</span>
                        <span className="text-[10.5px] text-[var(--velum-ink-muted)]">Echo</span>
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
                        <input type="number" min={0} max={8} value={selectedElement.textEffects?.outlineWidth ?? 0} onChange={(e) => patchTextEffects({ outlineWidth: Math.max(0, Math.min(8, Number(e.target.value) || 0)) })} className="h-7 w-14 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 px-2 text-right tabular-nums text-[var(--velum-ink)]" />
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
                    {selectedElement.fontFamily && !DECK_CURATED_FONTS.some((f) => f.name === selectedElement.fontFamily) && (
                      <div className="rounded-[6px] border border-[var(--velum-brass)]/40 bg-[var(--velum-surface-muted)] px-2 py-1.5 text-[11px] text-[var(--velum-ink-secondary)]">
                        Font &ldquo;{selectedElement.fontFamily}&rdquo; isn&apos;t bundled; falling back to DM Sans until replaced.
                      </div>
                    )}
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

            {/* SHAPE / LINK FILL & GRADIENT */}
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
                  <DeckColorPicker ariaLabel="Border color" value={selectedElement.stroke || '#181a1f'} onChange={(hex) => onUpdateElement(selectedElement.id, { stroke: hex })} documentColors={documentColors} />
                )}
                <label className="inline-flex items-center gap-2 text-[12px] cursor-pointer">
                  <input type="checkbox" checked={Boolean(selectedElement.shadow)} onChange={(e) => onUpdateElement(selectedElement.id, { shadow: e.target.checked })} className="accent-[var(--velum-accent-brand)]" />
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
              </div>
            )}

            {/* IMAGE PROPERTIES + LIVE FILTER THUMBNAILS + MASK */}
            {selectedElement.kind === 'image' && (
              <div className={sectionCls}>
                <span className={labelCls}>Image</span>
                <label className="w-full h-8 rounded-[7px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] inline-flex items-center justify-center gap-1.5 text-[12px] font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Replace image</span>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadImageFile(f, selectedElement.id); }} />
                </label>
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
                  <button type="button" aria-label="Flip horizontally" title="Flip horizontally" onClick={() => onUpdateElement(selectedElement.id, { flipX: !selectedElement.flipX })} className="h-8 w-8 rounded-[7px] border border-[var(--velum-border)] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0">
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
                  <input type="checkbox" checked={Boolean(selectedElement.shadow)} onChange={(e) => onUpdateElement(selectedElement.id, { shadow: e.target.checked })} className="accent-[var(--velum-accent-brand)]" />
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

                {/* Live Filter Preset Thumbnails */}
                <div className="pt-2 border-t border-[var(--velum-border)]/70 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">Filters &amp; Tone</span>
                    <button type="button" title="Reset filters" onClick={() => onUpdateElement(selectedElement.id, { filters: undefined })} className="text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] inline-flex items-center gap-0.5 cursor-pointer">
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {PHOTO_FILTER_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onUpdateElement(selectedElement.id, { filters: { ...p.filters } })}
                        className="group rounded-[7px] overflow-hidden border border-[var(--velum-border)] hover:border-[var(--velum-accent-brand)] cursor-pointer text-center bg-[var(--velum-surface-muted)]/40"
                      >
                        <div className="h-10 w-full overflow-hidden flex items-center justify-center">
                          {selectedElement.src && (
                            <img src={selectedElement.src} alt="" className="w-full h-full object-cover" style={{ filter: compileDeckImageFilter(p.filters) }} />
                          )}
                        </div>
                        <span className="block py-0.5 text-[10.5px] font-medium text-[var(--velum-ink-secondary)] truncate px-0.5">{p.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() => onUpdateElement(selectedElement.id, { filters: { grayscale: 100, sepia: 55, hueRotate: 195, contrast: 118, brightness: 104 } })}
                      className="h-6 px-2 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent-brand)] text-[10.5px] font-medium cursor-pointer"
                    >
                      Duotone Cobalt
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateElement(selectedElement.id, { filters: { grayscale: 100, sepia: 60, hueRotate: 315, contrast: 115, brightness: 102 } })}
                      className="h-6 px-2 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent-brand)] text-[10.5px] font-medium cursor-pointer"
                    >
                      Duotone Rose
                    </button>
                    <button
                      type="button"
                      aria-pressed={Boolean(selectedElement.shadow)}
                      onClick={() => onUpdateElement(selectedElement.id, { shadow: !selectedElement.shadow })}
                      className={`h-6 px-2 rounded-[5px] border text-[10.5px] font-medium cursor-pointer ${selectedElement.shadow ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]' : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60'}`}
                    >
                      Drop Shadow
                    </button>
                  </div>
                  {(
                    [
                      { key: 'brightness', label: 'Brightness', min: 50, max: 160, def: 100, unit: '%' },
                      { key: 'contrast', label: 'Contrast', min: 50, max: 160, def: 100, unit: '%' },
                      { key: 'saturation', label: 'Saturation', min: 0, max: 200, def: 100, unit: '%' },
                      { key: 'blur', label: 'Blur', min: 0, max: 16, def: 0, unit: 'px' },
                      { key: 'sepia', label: 'Warmth', min: 0, max: 100, def: 0, unit: '%' },
                      { key: 'grayscale', label: 'Monochrome', min: 0, max: 100, def: 0, unit: '%' },
                      { key: 'hueRotate', label: 'Hue shift', min: 0, max: 360, def: 0, unit: '°' },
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

            {/* VIDEO CLIP PROPERTIES */}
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
                  <span>Upload local video</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={(ev) => {
                      const file = ev.target.files?.[0];
                      ev.target.value = '';
                      if (!file) return;
                      const url = URL.createObjectURL(file);
                      onUpdateElement(selectedElement.id, { src: url, name: file.name });
                      onNotify?.(`Attached "${file.name}"`);
                    }}
                  />
                </label>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-[12px]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={Boolean(selectedElement.videoAutoplay)} onChange={(e) => onUpdateElement(selectedElement.id, { videoAutoplay: e.target.checked })} className="accent-[var(--velum-accent-brand)]" />
                    <span>Autoplay</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={selectedElement.videoLoop !== false} onChange={(e) => onUpdateElement(selectedElement.id, { videoLoop: e.target.checked })} className="accent-[var(--velum-accent-brand)]" />
                    <span>Loop</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={selectedElement.videoMuted !== false} onChange={(e) => onUpdateElement(selectedElement.id, { videoMuted: e.target.checked })} className="accent-[var(--velum-accent-brand)]" />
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
              </div>
            )}

            {/* CHART PROPERTIES */}
            {selectedElement.kind === 'chart' && selectedElement.chartData && (
              <div className={sectionCls}>
                <span className={labelCls}>Chart data</span>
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
                      <input type="checkbox" checked={selectedElement.chartData.showLegend !== false} onChange={(e) => onUpdateElement(selectedElement.id, { chartData: { ...selectedElement.chartData!, showLegend: e.target.checked } })} className="accent-[var(--velum-accent-brand)]" />
                      <span>Legend</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11.5px] cursor-pointer">
                      <input type="checkbox" checked={selectedElement.chartData.showLabels !== false} onChange={(e) => onUpdateElement(selectedElement.id, { chartData: { ...selectedElement.chartData!, showLabels: e.target.checked } })} className="accent-[var(--velum-accent-brand)]" />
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
                    <span className="text-[11px] text-[var(--velum-ink-muted)]">Header</span>
                    <DeckColorPicker ariaLabel="Table header fill" value={selectedElement.tableHeaderBg || '#f3f4f6'} onChange={(hex) => onUpdateElement(selectedElement.id, { tableHeaderBg: hex })} documentColors={documentColors} showHexText={false} />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--velum-ink-muted)]">Borders</span>
                    <DeckColorPicker ariaLabel="Table border color" value={selectedElement.tableBorderColor || '#e2e4e8'} onChange={(hex) => onUpdateElement(selectedElement.id, { tableBorderColor: hex })} documentColors={documentColors} showHexText={false} />
                  </div>
                </div>
                <div className="space-y-2 pt-1">
                  <label className="flex items-center justify-between text-[12px] cursor-pointer">
                    <span className="text-[var(--velum-ink-secondary)]">Alternating row stripes</span>
                    <input type="checkbox" checked={Boolean(selectedElement.tableStriped)} onChange={(e) => onUpdateElement(selectedElement.id, { tableStriped: e.target.checked })} className="w-4 h-4 rounded accent-[var(--velum-accent-brand)] cursor-pointer" />
                  </label>
                  <label className="flex items-center justify-between text-[12px] cursor-pointer">
                    <span className="text-[var(--velum-ink-secondary)]">Merge header row</span>
                    <input type="checkbox" data-testid="deck-table-merge-header" checked={Boolean(selectedElement.tableMergeHeader)} onChange={(e) => onUpdateElement(selectedElement.id, { tableMergeHeader: e.target.checked })} className="w-4 h-4 rounded accent-[var(--velum-accent-brand)] cursor-pointer" />
                  </label>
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
