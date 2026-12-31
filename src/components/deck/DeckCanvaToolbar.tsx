import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Group,
  Highlighter,
  LayoutGrid,
  Link2,
  List,
  Lock,
  Merge,
  Minus,
  MoreHorizontal,
  Paintbrush,
  Palette,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Ungroup,
  Unlock,
  Wand2,
} from 'lucide-react';
import {
  DECK_FORMAT_PRESETS,
  DECK_LAYOUT_META,
  type DeckCanvasElement,
  type DeckChartType,
  type DeckFontFamily,
  type DeckImageMask,
  type DeckRichTextSpan,
  type DeckSlide,
  type DeckSlideLayout,
  type DeckSlideTransition,
  alignMultipleElementsOnSlide,
  getSlideBgColor,
  groupElementsOnSlide,
  sanitizeDeckLinkUrl,
  tidyUpElementsOnSlide,
  ungroupElementsOnSlide,
} from '../../utils/deckEngine';
import { localInlineRewrite } from '../../utils/deckAiDesign';
import {
  DECK_CURATED_FONTS,
  canFontBeBold,
  clampFontWeight,
  ensureAllDeckFontsLoaded,
  ensureDeckFontLoaded,
  getDeckFontCss,
} from '../../utils/deckFonts';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../ui';
import { DeckColorPicker } from './DeckColorPicker';
import {
  IconBorderAll,
  IconFlipH,
  IconFlipV,
  IconTableHeader,
  IconTableStriped,
  IconTextHighlightMarker,
} from './DeckEditorIcons';
import { DeckSliderField } from './DeckSliderField';

export type DeckAiRewriteMode = 'rewrite' | 'shorten' | 'expand' | 'grammar' | 'tone';

export interface DeckCanvaToolbarProps {
  slide: DeckSlide;
  selectedElement: DeckCanvasElement | null;
  selectedIds?: string[];
  canvasWidth: number;
  canvasHeight: number;
  formatId?: string;
  activeFormatLabel: string;
  hasCopiedStyle: boolean;
  documentColors: string[];
  onUpdateSlide: (patch: Partial<DeckSlide>) => void;
  onUpdateElement: (id: string, patch: Partial<DeckCanvasElement>) => void;
  onSwitchLayout: (layout: DeckSlideLayout) => void;
  onMagicResize: (w: number, h: number, formatId?: string) => void;
  onMagicAnimate: () => void;
  onAddPage: () => void;
  onOpenInspectorTab: (tab: 'design' | 'layers' | 'animate') => void;
  onCopyStyle: (el: DeckCanvasElement) => void;
  onPasteStyle: (id: string) => void;
  onDuplicateElement: (id: string) => void;
  onDeleteElement: (id: string) => void;
  onReorderElement: (id: string, dir: 'front' | 'back' | 'forward' | 'backward') => void;
  onTriggerReplaceImage?: () => void;
  onStartCropImage?: (id: string) => void;
  onFormatRichSpan?: (id: string, patch: Partial<DeckRichTextSpan>) => void;
  onOpenAiRewrite?: (id: string, mode: DeckAiRewriteMode) => void;
  onEditPhotoPanel?: (id: string) => void;
  onRemoveBg?: (id: string) => void;
  onMergeTableCells?: (id: string) => void;
  onOpenChartDataModal?: (id: string) => void;
  onTidyUp?: (ids: string[]) => void;
  onGroupSelected?: (ids: string[]) => void;
  onUngroupSelected?: (ids: string[]) => void;
  onAlignSelected?: (
    ids: string[],
    align: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom'
  ) => void;
  onOpenPositionPanel?: () => void;
  onOpenAnimatePanel?: () => void;
}

const MASK_OPTIONS: { id: DeckImageMask; label: string }[] = [
  { id: 'none', label: 'No mask' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'arch', label: 'Arch' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'pill', label: 'Pill' },
];

const TRANSITION_LABELS: { id: DeckSlideTransition; label: string }[] = [
  { id: 'fade', label: 'Dissolve' },
  { id: 'slide', label: 'Slide' },
  { id: 'push', label: 'Push' },
  { id: 'scale', label: 'Scale' },
  { id: 'match-move', label: 'Match & Move' },
];

const QUICK_CHART_TYPES: { id: DeckChartType; label: string }[] = [
  { id: 'bar', label: 'Bar' },
  { id: 'stacked_bar', label: 'Stacked' },
  { id: 'line', label: 'Line' },
  { id: 'area', label: 'Area' },
  { id: 'pie', label: 'Pie' },
  { id: 'donut', label: 'Donut' },
];

const CHART_PALETTE_PRESETS: { id: string; label: string; colors: string[] }[] = [
  { id: 'obsidian', label: 'Graphite & Cobalt', colors: ['#181a1f', '#3b4be0', '#15803d', '#b45309'] },
  { id: 'editorial', label: 'Vermilion & Amber', colors: ['#ea5216', '#f59e0b', '#181a1f', '#0ea5e9'] },
  { id: 'emerald', label: 'Emerald & Slate', colors: ['#15803d', '#0ea5e9', '#334155', '#8b5cf6'] },
  { id: 'berry', label: 'Berry & Indigo', colors: ['#be123c', '#6366f1', '#ec4899', '#14b8a6'] },
];

const TABLE_BORDER_PRESETS: {
  id: NonNullable<DeckCanvasElement['tableBorderPreset']>;
  label: string;
}[] = [
  { id: 'all', label: 'All borders' },
  { id: 'horizontal', label: 'Horizontal' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'none', label: 'No borders' },
];

function toggleBullets(text: string): string {
  const lines = (text || '').split('\n');
  const all = lines.every((l) => !l.trim() || /^[•\-*]\s+/.test(l.trim()));
  return lines
    .map((l) => {
      const t = l.trim();
      if (!t) return l;
      const clean = t.replace(/^(?:[•\-*]|\d+\.)\s+/, '');
      return all ? clean : `• ${clean}`;
    })
    .join('\n');
}

function preserveSelectionMouseDown(e: React.MouseEvent) {
  e.preventDefault();
}

/**
 * Canva-style horizontal contextual formatting strip pinned right below the Deck creation toolbar.
 * Shows the exact everyday controls for whatever is selected (Page, Multi-select, Text, Shape, Image, Table, Chart, Icon, QR)
 * so users never have to hunt through a tall sidebar.
 */
export function DeckCanvaToolbar({
  slide,
  selectedElement,
  selectedIds,
  canvasWidth,
  canvasHeight,
  formatId,
  activeFormatLabel,
  hasCopiedStyle,
  documentColors,
  onUpdateSlide,
  onUpdateElement,
  onSwitchLayout,
  onMagicResize,
  onMagicAnimate,
  onAddPage,
  onOpenInspectorTab,
  onCopyStyle,
  onPasteStyle,
  onDuplicateElement,
  onDeleteElement,
  onReorderElement,
  onTriggerReplaceImage,
  onStartCropImage,
  onFormatRichSpan,
  onOpenAiRewrite,
  onEditPhotoPanel,
  onRemoveBg,
  onMergeTableCells,
  onOpenChartDataModal,
  onTidyUp,
  onGroupSelected,
  onUngroupSelected,
  onAlignSelected,
  onOpenPositionPanel,
  onOpenAnimatePanel,
}: DeckCanvaToolbarProps) {
  const [fontOpen, setFontOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);
  const barRef = React.useRef<HTMLDivElement | null>(null);
  const [barWidth, setBarWidth] = useState(1200);
  React.useEffect(() => {
    const el = barRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (typeof w === 'number' && w > 0) setBarWidth(w);
    });
    ro.observe(el);
    setBarWidth(el.getBoundingClientRect().width || 1200);
    return () => ro.disconnect();
  }, []);
  const compactBar = barWidth < 820;

  const btnCls =
    'min-h-[44px] sm:min-h-0 h-7 px-2 sm:px-1.5 rounded-[6px] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors shrink-0';
  const activeBtnCls =
    'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-soft)]';
  const iconBtnCls =
    'min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 h-7 w-[26px] rounded-[6px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors shrink-0';
  const sep = (
    <span
      className="w-px h-4 bg-[var(--velum-border)] mx-0.5 shrink-0"
      aria-hidden="true"
    />
  );

  const bgHex = getSlideBgColor(slide);
  const activeIds =
    selectedIds && selectedIds.length > 0
      ? selectedIds
      : selectedElement
        ? [selectedElement.id]
        : [];
  const isMultiSelected = activeIds.length > 1;

  const openPosition = () => {
    if (onOpenPositionPanel) onOpenPositionPanel();
    else onOpenInspectorTab('design');
  };

  const openAnimate = () => {
    if (onOpenAnimatePanel) onOpenAnimatePanel();
    else onOpenInspectorTab('animate');
  };

  const handleMultiTidyUp = () => {
    if (onTidyUp) {
      onTidyUp(activeIds);
      return;
    }
    const nextSlide = tidyUpElementsOnSlide(slide, activeIds, canvasWidth, canvasHeight);
    onUpdateSlide({ elements: nextSlide.elements });
  };

  const handleMultiGroup = () => {
    if (onGroupSelected) {
      onGroupSelected(activeIds);
      return;
    }
    const res = groupElementsOnSlide(slide, activeIds);
    onUpdateSlide({ elements: res.slide.elements });
  };

  const handleMultiUngroup = () => {
    if (onUngroupSelected) {
      onUngroupSelected(activeIds);
      return;
    }
    const nextSlide = ungroupElementsOnSlide(slide, activeIds);
    onUpdateSlide({ elements: nextSlide.elements });
  };

  const handleMultiAlign = (
    align: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom'
  ) => {
    if (onAlignSelected) {
      onAlignSelected(activeIds, align);
      return;
    }
    const nextSlide = alignMultipleElementsOnSlide(
      slide,
      activeIds,
      align,
      canvasWidth,
      canvasHeight
    );
    onUpdateSlide({ elements: nextSlide.elements });
  };

  const multiGroupActive =
    isMultiSelected &&
    (slide.elements || []).some((el) => activeIds.includes(el.id) && Boolean(el.groupId));

  const handleAiRewriteAction = (mode: DeckAiRewriteMode) => {
    if (!selectedElement) return;
    if (onOpenAiRewrite) {
      onOpenAiRewrite(selectedElement.id, mode);
      return;
    }
    const nextText = localInlineRewrite(mode, selectedElement.text || '');
    if (nextText) {
      onUpdateElement(selectedElement.id, { text: nextText });
    }
  };

  const applyRichOrElement = (
    id: string,
    richPatch: Partial<DeckRichTextSpan>,
    elementPatch: Partial<DeckCanvasElement>
  ) => {
    onFormatRichSpan?.(id, richPatch);
    onUpdateElement(id, elementPatch);
  };

  return (
    <div
      ref={barRef}
      data-testid="deck-canva-context-bar"
      role="toolbar"
      aria-label={
        isMultiSelected
          ? `${activeIds.length} objects quick formatting`
          : selectedElement
            ? `${selectedElement.kind} quick formatting`
            : 'Page quick formatting'
      }
      className="w-full min-h-[44px] sm:min-h-[42px] px-2.5 sm:px-3 py-1 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center overflow-x-auto no-scrollbar sm:overflow-hidden shrink-0"
    >
      <div className="mx-auto inline-flex items-center gap-0.5 flex-nowrap shrink-0 pr-3">
        {isMultiSelected ? (
          /* ================= MULTI-SELECT EASY BAR ================= */
          <>
            <span className="px-2 py-0.5 rounded-full bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] text-[11.5px] font-semibold tabular-nums">
              {activeIds.length} selected
            </span>
            {sep}
            <button
              type="button"
              data-testid="deck-toolbar-tidy-up-btn"
              onClick={handleMultiTidyUp}
              className={btnCls}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Tidy Up</span>
            </button>
            <button
              type="button"
              data-testid="deck-toolbar-group-btn"
              onClick={multiGroupActive ? handleMultiUngroup : handleMultiGroup}
              className={btnCls}
            >
              {multiGroupActive ? (
                <>
                  <Ungroup className="w-3.5 h-3.5" />
                  <span>Ungroup</span>
                </>
              ) : (
                <>
                  <Group className="w-3.5 h-3.5" />
                  <span>Group</span>
                </>
              )}
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className={btnCls}>
                  <AlignLeft className="w-3.5 h-3.5" />
                  <span>Align</span>
                  <ChevronDown className="w-3 h-3 opacity-60" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-44">
                <DropdownMenuItem onSelect={() => handleMultiAlign('left')}>Align left</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => handleMultiAlign('center-h')}>Center horizontally</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => handleMultiAlign('right')}>Align right</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => handleMultiAlign('top')}>Align top</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => handleMultiAlign('center-v')}>Center vertically</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => handleMultiAlign('bottom')}>Align bottom</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {sep}
            <button type="button" onClick={openPosition} className={btnCls}>
              Position
            </button>
            <button type="button" onClick={openAnimate} className={btnCls}>
              <Sparkles className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" />
              <span>Animate</span>
            </button>
          </>
        ) : !selectedElement ? (
          /* ================= PAGE / SLIDE EASY BAR ================= */
          <>
            <DeckColorPicker
              ariaLabel="Page background"
              value={bgHex}
              onChange={(hex) =>
                onUpdateSlide({ backgroundColor: hex, backgroundGradient: null })
              }
              documentColors={documentColors}
              compact
            />
            <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)] mr-1 hidden sm:inline">
              Background
            </span>
            {sep}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className={`${btnCls} tabular-nums`}>
                  <span>{activeFormatLabel}</span>
                  <span className="text-[var(--velum-ink-muted)] hidden md:inline">
                    {canvasWidth}×{canvasHeight}
                  </span>
                  <ChevronDown className="w-3 h-3 opacity-60" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-64">
                <DropdownMenuLabel className="normal-case font-semibold">
                  Magic Resize
                </DropdownMenuLabel>
                {DECK_FORMAT_PRESETS.map((p) => (
                  <DropdownMenuItem
                    key={p.id}
                    onSelect={() => onMagicResize(p.width, p.height, p.id)}
                    className={`justify-between ${
                      p.id === formatId
                        ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                        : ''
                    }`}
                  >
                    <span className="truncate">{p.label}</span>
                    <span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">
                      {p.width}×{p.height}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className={btnCls}>
                  <span>Layout</span>
                  <ChevronDown className="w-3 h-3 opacity-60" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-48">
                {DECK_LAYOUT_META.map((l) => (
                  <DropdownMenuItem key={l.id} onSelect={() => onSwitchLayout(l.id)}>
                    {l.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className={btnCls}>
                  <span>Transition</span>
                  <ChevronDown className="w-3 h-3 opacity-60" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-44">
                {TRANSITION_LABELS.map((tr) => (
                  <DropdownMenuItem
                    key={tr.id}
                    onSelect={() => onUpdateSlide({ transition: tr.id })}
                    className={
                      slide.transition === tr.id
                        ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                        : ''
                    }
                  >
                    {tr.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            {sep}
            <button type="button" onClick={onMagicAnimate} className={btnCls}>
              <Sparkles className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" />
              <span>Animate</span>
            </button>
            {sep}
            <button type="button" onClick={onAddPage} className={btnCls}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add page</span>
            </button>
          </>
        ) : (
          /* ================= ELEMENT SELECTED EASY BAR ================= */
          <>
            {(selectedElement.kind === 'text' || selectedElement.kind === 'link') && (
              <>
                <Popover
                  open={fontOpen}
                  onOpenChange={(next) => {
                    setFontOpen(next);
                    if (next) ensureAllDeckFontsLoaded();
                  }}
                >
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      aria-label="Font family"
                      onMouseDown={preserveSelectionMouseDown}
                      className="h-7 max-w-[104px] px-2 rounded-[8px] bg-[var(--velum-surface-muted)]/75 hover:bg-[var(--velum-surface-hover)] text-[12px] text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                    >
                      <span
                        className="truncate"
                        style={{ fontFamily: getDeckFontCss(selectedElement.fontFamily) }}
                      >
                        {selectedElement.fontFamily || 'DM Sans'}
                      </span>
                      <ChevronDown className="w-3 h-3 opacity-60 shrink-0" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    className="w-60 p-1.5 max-h-72 overflow-y-auto velum-thin-scroll space-y-0.5"
                  >
                    {DECK_CURATED_FONTS.map((f) => (
                      <button
                        key={f.name}
                        type="button"
                        onMouseDown={preserveSelectionMouseDown}
                        onClick={() => {
                          ensureDeckFontLoaded(f.name);
                          onUpdateElement(selectedElement.id, {
                            fontFamily: f.name as DeckFontFamily,
                            fontWeight: clampFontWeight(f.name, selectedElement.fontWeight),
                          });
                          setFontOpen(false);
                        }}
                        className={`w-full h-8 px-2 rounded-[6px] flex items-center justify-between gap-2 text-left cursor-pointer ${
                          selectedElement.fontFamily === f.name
                            ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                            : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                        }`}
                      >
                        <span className="text-[12.5px] truncate" style={{ fontFamily: f.css }}>
                          {f.name}
                        </span>
                        <span className="text-[11px] text-[var(--velum-ink-muted)]">
                          {f.category}
                        </span>
                      </button>
                    ))}
                  </PopoverContent>
                </Popover>

                {/* Inline Font Size Stepper */}
                <div className="h-7 rounded-[6px] bg-[var(--velum-surface-muted)]/75 inline-flex items-center px-0.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Smaller text"
                    onMouseDown={preserveSelectionMouseDown}
                    onClick={() =>
                      onUpdateElement(selectedElement.id, {
                        fontSize: Math.max(10, (selectedElement.fontSize || 32) - 2),
                      })
                    }
                    className="h-6 w-5 rounded-[4px] flex items-center justify-center hover:bg-[var(--velum-surface)] cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="min-w-[22px] text-center text-[11.5px] font-medium tabular-nums text-[var(--velum-ink)]">
                    {Math.round(selectedElement.fontSize || 32)}
                  </span>
                  <button
                    type="button"
                    aria-label="Larger text"
                    onMouseDown={preserveSelectionMouseDown}
                    onClick={() =>
                      onUpdateElement(selectedElement.id, {
                        fontSize: Math.min(320, (selectedElement.fontSize || 32) + 2),
                      })
                    }
                    className="h-6 w-5 rounded-[4px] flex items-center justify-center hover:bg-[var(--velum-surface)] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <span onMouseDown={preserveSelectionMouseDown} className="inline-flex items-center gap-0.5">
                  <DeckColorPicker
                    ariaLabel="Text color"
                    value={selectedElement.color || '#181a1f'}
                    onChange={(hex) =>
                      applyRichOrElement(selectedElement.id, { color: hex }, { color: hex })
                    }
                    documentColors={documentColors}
                    compact
                    swatchPreview={
                      <span className="text-[12px] font-bold leading-none flex flex-col items-center">
                        <span>A</span>
                        <span
                          className="w-3.5 h-[2.5px] rounded-full mt-0.5"
                          style={{
                            backgroundColor: selectedElement.color || '#181a1f',
                            boxShadow: 'inset 0 0 0 1px var(--swatch-ring, rgb(0 0 0 / 0.14))',
                          }}
                        />
                      </span>
                    }
                  />

                  {selectedElement.kind === 'text' && (
                    <DeckColorPicker
                      ariaLabel="Highlight color"
                      value={selectedElement.bgFill || 'transparent'}
                      allowClear
                      onClear={() =>
                        applyRichOrElement(
                          selectedElement.id,
                          { bgFill: undefined },
                          { bgFill: undefined }
                        )
                      }
                      onChange={(hex) =>
                        applyRichOrElement(
                          selectedElement.id,
                          { bgFill: hex },
                          { bgFill: hex === 'transparent' ? undefined : hex }
                        )
                      }
                      documentColors={documentColors}
                      compact
                      swatchPreview={
                        <span
                          className="w-full h-full rounded-[4px] flex items-center justify-center"
                          style={{ backgroundColor: selectedElement.bgFill || 'transparent' }}
                        >
                          <IconTextHighlightMarker size={14} color={selectedElement.bgFill} className="text-[var(--velum-ink-secondary)]" />
                        </span>
                      }
                    />
                  )}
                </span>

                {sep}
                {(() => {
                  const boldSupported = canFontBeBold(selectedElement.fontFamily);
                  return (
                    <span
                      className="inline-flex"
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
                        onMouseDown={preserveSelectionMouseDown}
                        onClick={() => {
                          if (!boldSupported) return;
                          const nextBold = (selectedElement.fontWeight || 400) < 600;
                          applyRichOrElement(
                            selectedElement.id,
                            { bold: nextBold },
                            { fontWeight: nextBold ? 700 : 400 }
                          );
                        }}
                        className={`${iconBtnCls} font-bold text-[12.5px] disabled:opacity-40 disabled:pointer-events-none ${
                          boldSupported && (selectedElement.fontWeight || 400) >= 600 ? activeBtnCls : ''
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
                  onMouseDown={preserveSelectionMouseDown}
                  onClick={() => {
                    const next = !selectedElement.italic;
                    applyRichOrElement(selectedElement.id, { italic: next }, { italic: next });
                  }}
                  className={`${iconBtnCls} italic text-[13px] ${
                    selectedElement.italic ? activeBtnCls : ''
                  }`}
                >
                  I
                </button>
                <button
                  type="button"
                  aria-label="Underline"
                  onMouseDown={preserveSelectionMouseDown}
                  onClick={() => {
                    const next = !selectedElement.underline;
                    applyRichOrElement(
                      selectedElement.id,
                      { underline: next },
                      { underline: next }
                    );
                  }}
                  className={`${iconBtnCls} underline text-[12.5px] ${
                    selectedElement.underline ? activeBtnCls : ''
                  }`}
                >
                  U
                </button>
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      aria-label="More text style options"
                      title="Strikethrough, uppercase, bullets"
                      data-testid="deck-toolbar-more-text-btn"
                      onMouseDown={preserveSelectionMouseDown}
                      className={`${iconBtnCls} text-[11px] font-semibold ${
                        selectedElement.strikethrough || selectedElement.textEffects?.uppercase ? activeBtnCls : ''
                      }`}
                    >
                      Aa
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="center" className="w-44 p-1.5 space-y-0.5">
                    <button
                      type="button"
                      onMouseDown={preserveSelectionMouseDown}
                      onClick={() => {
                        const next = !selectedElement.strikethrough;
                        applyRichOrElement(selectedElement.id, { strikethrough: next }, { strikethrough: next });
                      }}
                      className={`w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-[12px] cursor-pointer ${
                        selectedElement.strikethrough
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                          : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                      }`}
                    >
                      <span className="line-through">Strikethrough</span>
                      <span className="text-[11px] text-[var(--velum-ink-muted)]">S</span>
                    </button>
                    <button
                      type="button"
                      onMouseDown={preserveSelectionMouseDown}
                      onClick={() =>
                        onUpdateElement(selectedElement.id, {
                          textEffects: {
                            ...(selectedElement.textEffects || {}),
                            uppercase: !selectedElement.textEffects?.uppercase,
                          },
                        })
                      }
                      className={`w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-[12px] cursor-pointer ${
                        selectedElement.textEffects?.uppercase
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                          : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                      }`}
                    >
                      <span>Uppercase</span>
                      <span className="text-[11px] text-[var(--velum-ink-muted)]">AA</span>
                    </button>
                    {selectedElement.kind === 'text' && (
                      <button
                        type="button"
                        onMouseDown={preserveSelectionMouseDown}
                        onClick={() => {
                          onFormatRichSpan?.(selectedElement.id, { listKind: 'bullet' });
                          onUpdateElement(selectedElement.id, {
                            text: toggleBullets(selectedElement.text || ''),
                          });
                        }}
                        className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-[12px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                      >
                        <span>Bullet list</span>
                        <List className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                      </button>
                    )}
                  </PopoverContent>
                </Popover>
                {sep}
                <button
                  type="button"
                  aria-label="Cycle text alignment"
                  title="Cycle alignment"
                  onMouseDown={preserveSelectionMouseDown}
                  onClick={() => {
                    const next =
                      selectedElement.align === 'left'
                        ? 'center'
                        : selectedElement.align === 'center'
                          ? 'right'
                          : 'left';
                    onUpdateElement(selectedElement.id, { align: next });
                  }}
                  className={iconBtnCls}
                >
                  {selectedElement.align === 'center' ? (
                    <AlignCenter className="w-3.5 h-3.5" />
                  ) : selectedElement.align === 'right' ? (
                    <AlignRight className="w-3.5 h-3.5" />
                  ) : (
                    <AlignLeft className="w-3.5 h-3.5" />
                  )}
                </button>
                {selectedElement.kind === 'text' && (
                  <>

                    {/* Rich Link Popover */}
                    <Popover
                      open={linkOpen}
                      onOpenChange={(next) => {
                        setLinkOpen(next);
                        if (next) setLinkDraft(selectedElement.link?.target || '');
                      }}
                    >
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          aria-label="Insert or edit link"
                          title="Link"
                          onMouseDown={preserveSelectionMouseDown}
                          className={`${iconBtnCls} ${selectedElement.link ? activeBtnCls : ''}`}
                        >
                          <Link2 className="w-3.5 h-3.5" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent align="center" className="w-64 p-3 space-y-2">
                        <div className="text-[11.5px] font-semibold text-[var(--velum-ink)]">
                          Text link (https:// or mailto:)
                        </div>
                        <input
                          type="url"
                          aria-label="Link URL"
                          value={linkDraft}
                          onChange={(e) => setLinkDraft(e.target.value)}
                          placeholder="https://calque.app"
                          className="w-full h-8 px-2.5 rounded-[8px] bg-[var(--velum-surface-muted)]/75 text-[12px] text-[var(--velum-ink)] focus:outline-none focus:ring-1 focus:ring-[var(--velum-accent-brand)]"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onFormatRichSpan?.(selectedElement.id, { link: undefined });
                              onUpdateElement(selectedElement.id, { link: null });
                              setLinkOpen(false);
                            }}
                            className="text-[11.5px] text-[var(--velum-danger)] hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const safe = sanitizeDeckLinkUrl(linkDraft);
                              if (!safe) return;
                              onFormatRichSpan?.(selectedElement.id, { link: safe });
                              onUpdateElement(selectedElement.id, {
                                link: { type: 'url', target: safe, openInNewTab: true },
                              });
                              setLinkOpen(false);
                            }}
                            className="h-7 px-2.5 rounded-[6px] bg-[var(--velum-ink)] text-[var(--velum-bg)] text-[11.5px] font-medium cursor-pointer"
                          >
                            Apply link
                          </button>
                        </div>
                      </PopoverContent>
                    </Popover>

                    {/* Spacing, Vertical Anchor & Auto-Fit Popover */}
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          aria-label="Text spacing and anchor"
                          title="Spacing & anchor"
                          onMouseDown={preserveSelectionMouseDown}
                          className={iconBtnCls}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent align="center" className="w-60 p-3 space-y-3">
                        <DeckSliderField
                          label="Line height"
                          value={selectedElement.lineHeight ?? 1.15}
                          min={0.8}
                          max={2.2}
                          step={0.05}
                          defaultValue={1.15}
                          onChange={(v) =>
                            onUpdateElement(selectedElement.id, { lineHeight: v })
                          }
                        />
                        <DeckSliderField
                          label="Letter spacing"
                          value={selectedElement.letterSpacing ?? 0}
                          min={-0.06}
                          max={0.3}
                          step={0.01}
                          defaultValue={0}
                          unit="em"
                          onChange={(v) =>
                            onUpdateElement(selectedElement.id, { letterSpacing: v })
                          }
                        />
                        <DeckSliderField
                          label="Paragraph gap"
                          value={selectedElement.paragraphSpacing ?? 0}
                          min={0}
                          max={48}
                          step={2}
                          defaultValue={0}
                          unit="px"
                          onChange={(v) =>
                            onUpdateElement(selectedElement.id, { paragraphSpacing: v })
                          }
                        />
                        <div className="pt-2 border-t border-[var(--velum-border)] flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[var(--velum-ink-muted)]">
                            Vertical anchor
                          </span>
                          <div className="inline-flex rounded-[6px] border border-[var(--velum-border)] p-0.5 gap-0.5">
                            {(['top', 'middle', 'bottom'] as const).map((va) => (
                              <button
                                key={va}
                                type="button"
                                aria-label={`Vertical align ${va}`}
                                onClick={() =>
                                  onUpdateElement(selectedElement.id, { verticalAlign: va })
                                }
                                className={`h-6 w-7 rounded-[4px] flex items-center justify-center cursor-pointer ${
                                  (selectedElement.verticalAlign || 'top') === va
                                    ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                                    : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                                }`}
                              >
                                {va === 'top' ? (
                                  <AlignVerticalJustifyStart className="w-3 h-3" />
                                ) : va === 'middle' ? (
                                  <AlignVerticalJustifyCenter className="w-3 h-3" />
                                ) : (
                                  <AlignVerticalJustifyEnd className="w-3 h-3" />
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                        <label className="flex items-center justify-between text-[11.5px] cursor-pointer">
                          <span className="text-[var(--velum-ink-secondary)]">
                            Auto-fit text box
                          </span>
                          <input
                            type="checkbox"
                            checked={Boolean(selectedElement.autoFitText)}
                            onChange={(e) =>
                              onUpdateElement(selectedElement.id, {
                                autoFitText: e.target.checked,
                              })
                            }
                            className="accent-[var(--velum-accent-brand)]"
                          />
                        </label>
                      </PopoverContent>
                    </Popover>

                    <button
                      type="button"
                      onMouseDown={preserveSelectionMouseDown}
                      onClick={() => onOpenInspectorTab('design')}
                      className={btnCls}
                    >
                      Effects
                    </button>

                    {/* Inline AI Rewrite Trigger */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          data-testid="deck-toolbar-ai-rewrite-btn"
                          onMouseDown={preserveSelectionMouseDown}
                          className={btnCls}
                        >
                          <Wand2 className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" />
                          <span>AI</span>
                          <ChevronDown className="w-3 h-3 opacity-60" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="center" className="w-44">
                        <DropdownMenuItem onSelect={() => handleAiRewriteAction('rewrite')}>
                          Polish phrasing
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => handleAiRewriteAction('shorten')}>
                          Make concise
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => handleAiRewriteAction('expand')}>
                          Expand detail
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => handleAiRewriteAction('grammar')}>
                          Fix grammar
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => handleAiRewriteAction('tone')}>
                          Executive tone
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </>
                )}
              </>
            )}

            {selectedElement.kind === 'shape' && (
              <>
                <DeckColorPicker
                  ariaLabel="Shape fill"
                  value={selectedElement.fill || '#e8ecfb'}
                  onChange={(hex) =>
                    onUpdateElement(selectedElement.id, { fill: hex, gradient: null })
                  }
                  documentColors={documentColors}
                  compact
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateElement(selectedElement.id, {
                      gradient: selectedElement.gradient
                        ? null
                        : {
                            from: selectedElement.fill || '#e8ecfb',
                            to: '#f7d6e0',
                            angle: 135,
                          },
                    })
                  }
                  className={`${btnCls} ${selectedElement.gradient ? activeBtnCls : ''}`}
                >
                  Gradient
                </button>

                {/* Stroke width & dash popover */}
                <Popover>
                  <PopoverTrigger asChild>
                    <button type="button" className={btnCls}>
                      <span>Stroke</span>
                      <span className="tabular-nums text-[var(--velum-ink-muted)]">
                        {selectedElement.strokeWidth ?? 0}px
                      </span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="center" className="w-56 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] text-[var(--velum-ink-muted)]">Color</span>
                      <DeckColorPicker
                        ariaLabel="Border color"
                        value={selectedElement.stroke || '#181a1f'}
                        onChange={(hex) =>
                          onUpdateElement(selectedElement.id, {
                            stroke: hex,
                            strokeWidth: Math.max(1, selectedElement.strokeWidth || 2),
                          })
                        }
                        documentColors={documentColors}
                        compact
                      />
                    </div>
                    <DeckSliderField
                      label="Width"
                      value={selectedElement.strokeWidth ?? 0}
                      min={0}
                      max={16}
                      step={1}
                      defaultValue={0}
                      unit="px"
                      onChange={(v) =>
                        onUpdateElement(selectedElement.id, { strokeWidth: v })
                      }
                    />
                    <div className="grid grid-cols-3 gap-1">
                      {(['solid', 'dashed', 'dotted'] as const).map((dash) => (
                        <button
                          key={dash}
                          type="button"
                          onClick={() =>
                            onUpdateElement(selectedElement.id, { strokeDash: dash })
                          }
                          className={`h-7 rounded-[6px] text-[11px] font-medium capitalize cursor-pointer ${
                            (selectedElement.strokeDash || 'solid') === dash
                              ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          {dash}
                        </button>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>

                {/* Corner radius popover */}
                <Popover>
                  <PopoverTrigger asChild>
                    <button type="button" className={`${btnCls} tabular-nums`}>
                      Radius {selectedElement.borderRadius ?? 12}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="center" className="w-48 p-3">
                    <DeckSliderField
                      label="Corner radius"
                      value={selectedElement.borderRadius ?? 12}
                      min={0}
                      max={200}
                      step={2}
                      defaultValue={12}
                      unit="px"
                      onChange={(v) =>
                        onUpdateElement(selectedElement.id, { borderRadius: v })
                      }
                    />
                  </PopoverContent>
                </Popover>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateElement(selectedElement.id, { shadow: !selectedElement.shadow })
                  }
                  className={`${btnCls} ${selectedElement.shadow ? activeBtnCls : ''}`}
                >
                  Shadow
                </button>
              </>
            )}

            {selectedElement.kind === 'image' && (
              <>
                {onTriggerReplaceImage && (
                  <button type="button" onClick={onTriggerReplaceImage} className={btnCls}>
                    Replace
                  </button>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" className={btnCls}>
                      <span>Mask</span>
                      <ChevronDown className="w-3 h-3 opacity-60" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="center" className="w-36">
                    {MASK_OPTIONS.map((m) => (
                      <DropdownMenuItem
                        key={m.id}
                        onSelect={() =>
                          onUpdateElement(selectedElement.id, { maskShape: m.id })
                        }
                        className={
                          (selectedElement.maskShape || 'none') === m.id
                            ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                            : ''
                        }
                      >
                        {m.label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                {onStartCropImage && (
                  <button
                    type="button"
                    data-testid="deck-toolbar-crop-btn"
                    onClick={() => onStartCropImage(selectedElement.id)}
                    className={btnCls}
                  >
                    Crop
                  </button>
                )}
                <button
                  type="button"
                  data-testid="deck-toolbar-edit-photo-btn"
                  onClick={() =>
                    onEditPhotoPanel
                      ? onEditPhotoPanel(selectedElement.id)
                      : onOpenInspectorTab('design')
                  }
                  className={btnCls}
                >
                  Edit photo
                </button>
                <button
                  type="button"
                  data-testid="deck-toolbar-bg-remove-btn"
                  onClick={() =>
                    onRemoveBg
                      ? onRemoveBg(selectedElement.id)
                      : onOpenInspectorTab('design')
                  }
                  className={btnCls}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>BG Remove</span>
                </button>
                <button
                  type="button"
                  aria-label="Flip horizontally"
                  title="Flip horizontally"
                  onClick={() =>
                    onUpdateElement(selectedElement.id, { flipX: !selectedElement.flipX })
                  }
                  className={`${iconBtnCls} ${selectedElement.flipX ? activeBtnCls : ''}`}
                >
                  <IconFlipH size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Flip vertically"
                  title="Flip vertically"
                  onClick={() =>
                    onUpdateElement(selectedElement.id, {
                      flipX: !selectedElement.flipX,
                      rotation: ((selectedElement.rotation || 0) + 180) % 360,
                    })
                  }
                  className={iconBtnCls}
                >
                  <IconFlipV size={14} />
                </button>
              </>
            )}

            {(selectedElement.kind === 'icon' || selectedElement.kind === 'qr') && (
              <>
                <DeckColorPicker
                  ariaLabel={selectedElement.kind === 'qr' ? 'QR color' : 'Icon color'}
                  value={selectedElement.color || '#181a1f'}
                  onChange={(hex) => onUpdateElement(selectedElement.id, { color: hex })}
                  documentColors={documentColors}
                  compact
                />
                <DeckColorPicker
                  ariaLabel="Background fill"
                  value={selectedElement.fill || 'transparent'}
                  allowClear
                  onClear={() =>
                    onUpdateElement(selectedElement.id, { fill: 'transparent' })
                  }
                  onChange={(hex) => onUpdateElement(selectedElement.id, { fill: hex })}
                  documentColors={documentColors}
                  compact
                />
                <button
                  type="button"
                  onClick={() => onOpenInspectorTab('design')}
                  className={btnCls}
                >
                  Edit {selectedElement.kind === 'qr' ? 'QR' : 'Icon'}
                </button>
              </>
            )}

            {selectedElement.kind === 'table' && (
              <>
                <div className="inline-flex items-center gap-0.5">
                  {(['left', 'center', 'right'] as const).map((al) => (
                    <button
                      key={al}
                      type="button"
                      aria-label={`Table align ${al}`}
                      onClick={() => onUpdateElement(selectedElement.id, { align: al })}
                      className={`${iconBtnCls} ${
                        (selectedElement.align || 'left') === al ? activeBtnCls : ''
                      }`}
                    >
                      {al === 'left' ? (
                        <AlignLeft className="w-3.5 h-3.5" />
                      ) : al === 'center' ? (
                        <AlignCenter className="w-3.5 h-3.5" />
                      ) : (
                        <AlignRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                  ))}
                </div>
                {sep}
                <button
                  type="button"
                  data-testid="deck-toolbar-merge-cells-btn"
                  onClick={() => {
                    if (onMergeTableCells) {
                      onMergeTableCells(selectedElement.id);
                    } else {
                      onUpdateElement(selectedElement.id, {
                        tableMergeHeader: !selectedElement.tableMergeHeader,
                      });
                    }
                  }}
                  className={`${btnCls} ${selectedElement.tableMergeHeader ? activeBtnCls : ''}`}
                >
                  <Merge className="w-3.5 h-3.5" />
                  <span>{selectedElement.tableMergeHeader ? 'Unmerge' : 'Merge'}</span>
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" title="Table border style" className={`${btnCls} deck-tactile-btn`}>
                      <IconBorderAll size={14} />
                      <span>Borders</span>
                      <ChevronDown className="w-3 h-3 opacity-60" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="center" className="w-40">
                    {TABLE_BORDER_PRESETS.map((bp) => (
                      <DropdownMenuItem
                        key={bp.id}
                        onSelect={() =>
                          onUpdateElement(selectedElement.id, { tableBorderPreset: bp.id })
                        }
                        className={
                          (selectedElement.tableBorderPreset || 'all') === bp.id
                            ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                            : ''
                        }
                      >
                        {bp.label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateElement(selectedElement.id, {
                      tableHeaderBg:
                        selectedElement.tableHeaderBg && selectedElement.tableHeaderBg !== 'transparent'
                          ? 'transparent'
                          : '#eef2ff',
                    })
                  }
                  className={`${btnCls} deck-tactile-btn ${
                    selectedElement.tableHeaderBg && selectedElement.tableHeaderBg !== 'transparent'
                      ? activeBtnCls
                      : ''
                  }`}
                >
                  <IconTableHeader size={14} />
                  <span>Header</span>
                </button>
                <button
                  type="button"
                  title="Toggle alternating row stripes"
                  onClick={() =>
                    onUpdateElement(selectedElement.id, {
                      tableStriped: !selectedElement.tableStriped,
                    })
                  }
                  className={`${btnCls} deck-tactile-btn ${selectedElement.tableStriped ? activeBtnCls : ''}`}
                >
                  <IconTableStriped size={14} />
                  <span>Striped</span>
                </button>
              </>
            )}

            {selectedElement.kind === 'chart' && selectedElement.chartData && (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" className={btnCls}>
                      <span className="capitalize">
                        {selectedElement.chartData.chartType.replace('_', ' ')}
                      </span>
                      <ChevronDown className="w-3 h-3 opacity-60" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="center" className="w-40">
                    {QUICK_CHART_TYPES.map((ct) => (
                      <DropdownMenuItem
                        key={ct.id}
                        onSelect={() =>
                          onUpdateElement(selectedElement.id, {
                            chartData: {
                              ...selectedElement.chartData!,
                              chartType: ct.id,
                            },
                          })
                        }
                        className={
                          selectedElement.chartData?.chartType === ct.id
                            ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                            : ''
                        }
                      >
                        {ct.label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <button
                  type="button"
                  data-testid="deck-toolbar-edit-chart-data-btn"
                  onClick={() =>
                    onOpenChartDataModal
                      ? onOpenChartDataModal(selectedElement.id)
                      : onOpenInspectorTab('design')
                  }
                  className={btnCls}
                >
                  Edit data
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" className={btnCls}>
                      <Palette className="w-3.5 h-3.5" />
                      <span>Palette</span>
                      <ChevronDown className="w-3 h-3 opacity-60" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="center" className="w-48">
                    {CHART_PALETTE_PRESETS.map((pal) => (
                      <DropdownMenuItem
                        key={pal.id}
                        onSelect={() =>
                          onUpdateElement(selectedElement.id, {
                            chartData: {
                              ...selectedElement.chartData!,
                              seriesColors: pal.colors,
                            },
                          })
                        }
                        className="justify-between"
                      >
                        <span className="truncate">{pal.label}</span>
                        <span className="inline-flex items-center gap-0.5 shrink-0">
                          {pal.colors.slice(0, 3).map((hex) => (
                            <span
                              key={hex}
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}

            {selectedElement.kind === 'video' && (
              <button
                type="button"
                onClick={() => onOpenInspectorTab('design')}
                className={btnCls}
              >
                Edit video &amp; trim
              </button>
            )}

            {sep}
            <Popover>
              <PopoverTrigger asChild>
                <button type="button" className={`${btnCls} tabular-nums`}>
                  {Math.round(selectedElement.opacity ?? 100)}%
                </button>
              </PopoverTrigger>
              <PopoverContent align="center" className="w-48 p-3">
                <DeckSliderField
                  label="Transparency"
                  value={Math.round(selectedElement.opacity ?? 100)}
                  min={0}
                  max={100}
                  defaultValue={100}
                  unit="%"
                  onChange={(v) => onUpdateElement(selectedElement.id, { opacity: v })}
                />
              </PopoverContent>
            </Popover>
            {!compactBar && (
              <>
                <button type="button" onClick={openPosition} className={btnCls}>
                  Position
                </button>
                <button type="button" onClick={openAnimate} className={btnCls}>
                  <Sparkles className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" />
                  <span className="hidden sm:inline">Animate</span>
                </button>
              </>
            )}
            {sep}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  title="More actions"
                  aria-label="More element actions"
                  data-testid="deck-toolbar-more-btn"
                  className={iconBtnCls}
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {compactBar && (
                  <>
                    <DropdownMenuItem onSelect={openPosition}>
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Position &amp; arrange</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={openAnimate}>
                      <Sparkles className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" />
                      <span>Animate</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem onSelect={() => onCopyStyle(selectedElement)}>
                  <Paintbrush className="w-3.5 h-3.5" />
                  <span>Copy style</span>
                </DropdownMenuItem>
                {hasCopiedStyle && (
                  <DropdownMenuItem onSelect={() => onPasteStyle(selectedElement.id)}>
                    <ClipboardPaste className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" />
                    <span>Paste style</span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => onReorderElement(selectedElement.id, 'forward')}>
                  <ArrowUp className="w-3.5 h-3.5" />
                  <span>Bring forward</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onReorderElement(selectedElement.id, 'backward')}>
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>Send backward</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => onUpdateElement(selectedElement.id, { locked: !selectedElement.locked })}>
                  {selectedElement.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  <span>{selectedElement.locked ? 'Unlock' : 'Lock'}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onDuplicateElement(selectedElement.id)}>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Duplicate</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => onDeleteElement(selectedElement.id)}
                  className="text-[var(--velum-danger)] focus:text-[var(--velum-danger)]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>
    </div>
  );
}
