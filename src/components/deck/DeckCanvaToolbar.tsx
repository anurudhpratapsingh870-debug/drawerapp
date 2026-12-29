import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Film,
  FlipHorizontal2,
  Grid,
  List,
  Lock,
  Minus,
  Paintbrush,
  Plus,
  Sparkles,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  DECK_FORMAT_PRESETS,
  DECK_LAYOUT_META,
  type DeckCanvasElement,
  type DeckFontFamily,
  type DeckImageMask,
  type DeckSlide,
  type DeckSlideLayout,
  type DeckSlideTransition,
  getSlideBgColor,
} from '../../utils/deckEngine';
import { DECK_CURATED_FONTS, ensureAllDeckFontsLoaded, ensureDeckFontLoaded, getDeckFontCss } from '../../utils/deckFonts';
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
import { DeckSliderField } from './DeckSliderField';

export interface DeckCanvaToolbarProps {
  slide: DeckSlide;
  selectedElement: DeckCanvasElement | null;
  canvasWidth: number;
  canvasHeight: number;
  formatId?: string;
  activeFormatLabel: string;
  showGuides: boolean;
  timelineOpen: boolean;
  hasCopiedStyle: boolean;
  documentColors: string[];
  onUpdateSlide: (patch: Partial<DeckSlide>) => void;
  onUpdateElement: (id: string, patch: Partial<DeckCanvasElement>) => void;
  onSwitchLayout: (layout: DeckSlideLayout) => void;
  onMagicResize: (w: number, h: number, formatId?: string) => void;
  onMagicAnimate: () => void;
  onToggleGuides: () => void;
  onToggleTimeline: () => void;
  onAddPage: () => void;
  onOpenInspectorTab: (tab: 'design' | 'layers' | 'animate') => void;
  onCopyStyle: (el: DeckCanvasElement) => void;
  onPasteStyle: (id: string) => void;
  onDuplicateElement: (id: string) => void;
  onDeleteElement: (id: string) => void;
  onReorderElement: (id: string, dir: 'front' | 'back' | 'forward' | 'backward') => void;
  onTriggerReplaceImage?: () => void;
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

/**
 * Canva-style horizontal contextual formatting strip pinned right below the Deck creation toolbar.
 * Shows the exact everyday controls for whatever is selected (Page, Text, Shape, Image, Icon, QR, Chart, Table)
 * so users never have to hunt through a tall sidebar.
 */
export function DeckCanvaToolbar({
  slide,
  selectedElement,
  canvasWidth,
  canvasHeight,
  formatId,
  activeFormatLabel,
  showGuides,
  timelineOpen,
  hasCopiedStyle,
  documentColors,
  onUpdateSlide,
  onUpdateElement,
  onSwitchLayout,
  onMagicResize,
  onMagicAnimate,
  onToggleGuides,
  onToggleTimeline,
  onAddPage,
  onOpenInspectorTab,
  onCopyStyle,
  onPasteStyle,
  onDuplicateElement,
  onDeleteElement,
  onReorderElement,
  onTriggerReplaceImage,
}: DeckCanvaToolbarProps) {
  const [fontOpen, setFontOpen] = useState(false);

  const btnCls =
    'h-7 px-2 rounded-[6px] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors shrink-0';
  const activeBtnCls = 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-soft)]';
  const iconBtnCls =
    'h-7 w-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors shrink-0';
  const sep = <span className="w-px h-4 bg-[var(--velum-border)] mx-1 shrink-0" aria-hidden="true" />;

  const bgHex = getSlideBgColor(slide);

  return (
    <div
      data-testid="deck-canva-context-bar"
      role="toolbar"
      aria-label={selectedElement ? `${selectedElement.kind} quick formatting` : 'Page quick formatting'}
      className="w-full min-h-[40px] px-3 py-1 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-center overflow-x-auto scrollbar-none shrink-0"
    >
      <div className="inline-flex items-center gap-1 max-w-full">
        {!selectedElement ? (
          /* ================= PAGE / SLIDE EASY BAR ================= */
          <>
            <DeckColorPicker
              ariaLabel="Page background"
              value={bgHex}
              onChange={(hex) => onUpdateSlide({ backgroundColor: hex, backgroundGradient: null })}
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
                  <span className="text-[var(--velum-ink-muted)] hidden md:inline">{canvasWidth}×{canvasHeight}</span>
                  <ChevronDown className="w-3 h-3 opacity-60" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-64">
                <DropdownMenuLabel className="normal-case font-semibold">Magic Resize</DropdownMenuLabel>
                {DECK_FORMAT_PRESETS.map((p) => (
                  <DropdownMenuItem
                    key={p.id}
                    onSelect={() => onMagicResize(p.width, p.height, p.id)}
                    className={`justify-between ${p.id === formatId ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]' : ''}`}
                  >
                    <span className="truncate">{p.label}</span>
                    <span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">{p.width}×{p.height}</span>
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
              <DropdownMenuContent align="center" className="w-40">
                {TRANSITION_LABELS.map((tr) => (
                  <DropdownMenuItem
                    key={tr.id}
                    onSelect={() => onUpdateSlide({ transition: tr.id })}
                    className={slide.transition === tr.id ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]' : ''}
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
            <button
              type="button"
              onClick={onToggleTimeline}
              className={`${btnCls} ${timelineOpen ? activeBtnCls : ''}`}
            >
              <Film className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Timeline</span>
            </button>
            <button
              type="button"
              onClick={onToggleGuides}
              className={`${btnCls} ${showGuides ? activeBtnCls : ''}`}
              title="Toggle rulers & guides (⇧R)"
            >
              <Grid className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Guides</span>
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
                      className="h-7 max-w-[138px] px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <span className="truncate" style={{ fontFamily: getDeckFontCss(selectedElement.fontFamily) }}>
                        {selectedElement.fontFamily || 'DM Sans'}
                      </span>
                      <ChevronDown className="w-3 h-3 opacity-60 shrink-0" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-60 p-1.5 max-h-72 overflow-y-auto velum-thin-scroll space-y-0.5">
                    {DECK_CURATED_FONTS.map((f) => (
                      <button
                        key={f.name}
                        type="button"
                        onClick={() => {
                          ensureDeckFontLoaded(f.name);
                          onUpdateElement(selectedElement.id, { fontFamily: f.name as DeckFontFamily });
                          setFontOpen(false);
                        }}
                        className={`w-full h-8 px-2 rounded-[6px] flex items-center justify-between gap-2 text-left cursor-pointer ${
                          selectedElement.fontFamily === f.name
                            ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                            : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                        }`}
                      >
                        <span className="text-[12.5px] truncate" style={{ fontFamily: f.css }}>{f.name}</span>
                        <span className="text-[10px] text-[var(--velum-ink-muted)]">{f.category}</span>
                      </button>
                    ))}
                  </PopoverContent>
                </Popover>

                {/* Inline Font Size Stepper */}
                <div className="h-7 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 inline-flex items-center px-0.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Smaller text"
                    onClick={() => onUpdateElement(selectedElement.id, { fontSize: Math.max(10, (selectedElement.fontSize || 32) - 2) })}
                    className="h-6 w-6 rounded-[4px] flex items-center justify-center hover:bg-[var(--velum-surface)] cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="min-w-[28px] text-center text-[12px] font-medium tabular-nums text-[var(--velum-ink)]">
                    {Math.round(selectedElement.fontSize || 32)}
                  </span>
                  <button
                    type="button"
                    aria-label="Larger text"
                    onClick={() => onUpdateElement(selectedElement.id, { fontSize: Math.min(320, (selectedElement.fontSize || 32) + 2) })}
                    className="h-6 w-6 rounded-[4px] flex items-center justify-center hover:bg-[var(--velum-surface)] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <DeckColorPicker
                  ariaLabel="Text color"
                  value={selectedElement.color || '#181a1f'}
                  onChange={(hex) => onUpdateElement(selectedElement.id, { color: hex })}
                  documentColors={documentColors}
                  compact
                  swatchPreview={
                    <span className="text-[12px] font-bold leading-none flex flex-col items-center">
                      <span>A</span>
                      <span className="w-3.5 h-[2.5px] rounded-full mt-0.5" style={{ backgroundColor: selectedElement.color || '#181a1f' }} />
                    </span>
                  }
                />

                {sep}
                <button
                  type="button"
                  aria-label="Bold"
                  onClick={() => onUpdateElement(selectedElement.id, { fontWeight: (selectedElement.fontWeight || 400) >= 600 ? 400 : 700 })}
                  className={`${iconBtnCls} font-bold text-[12.5px] ${(selectedElement.fontWeight || 400) >= 600 ? activeBtnCls : ''}`}
                >
                  B
                </button>
                <button
                  type="button"
                  aria-label="Italic"
                  onClick={() => onUpdateElement(selectedElement.id, { italic: !selectedElement.italic })}
                  className={`${iconBtnCls} italic text-[13px] ${selectedElement.italic ? activeBtnCls : ''}`}
                >
                  I
                </button>
                <button
                  type="button"
                  aria-label="Underline"
                  onClick={() => onUpdateElement(selectedElement.id, { underline: !selectedElement.underline })}
                  className={`${iconBtnCls} underline text-[12.5px] ${selectedElement.underline ? activeBtnCls : ''}`}
                >
                  U
                </button>
                <button
                  type="button"
                  aria-label="Strikethrough"
                  onClick={() => onUpdateElement(selectedElement.id, { strikethrough: !selectedElement.strikethrough })}
                  className={`${iconBtnCls} line-through text-[12.5px] ${selectedElement.strikethrough ? activeBtnCls : ''}`}
                >
                  S
                </button>
                <button
                  type="button"
                  aria-label="Uppercase"
                  onClick={() =>
                    onUpdateElement(selectedElement.id, {
                      textEffects: { ...(selectedElement.textEffects || {}), uppercase: !selectedElement.textEffects?.uppercase },
                    })
                  }
                  className={`${iconBtnCls} text-[10.5px] font-semibold ${selectedElement.textEffects?.uppercase ? activeBtnCls : ''}`}
                >
                  AA
                </button>
                {sep}
                <button
                  type="button"
                  aria-label="Cycle text alignment"
                  title="Cycle alignment"
                  onClick={() => {
                    const next = selectedElement.align === 'left' ? 'center' : selectedElement.align === 'center' ? 'right' : 'left';
                    onUpdateElement(selectedElement.id, { align: next });
                  }}
                  className={iconBtnCls}
                >
                  {selectedElement.align === 'center' ? <AlignCenter className="w-3.5 h-3.5" /> : selectedElement.align === 'right' ? <AlignRight className="w-3.5 h-3.5" /> : <AlignLeft className="w-3.5 h-3.5" />}
                </button>
                {selectedElement.kind === 'text' && (
                  <button
                    type="button"
                    aria-label="Toggle bullets"
                    title="Bullets"
                    onClick={() => onUpdateElement(selectedElement.id, { text: toggleBullets(selectedElement.text || '') })}
                    className={iconBtnCls}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                )}
                <button type="button" onClick={() => onOpenInspectorTab('design')} className={btnCls}>
                  Effects
                </button>
              </>
            )}

            {selectedElement.kind === 'shape' && (
              <>
                <DeckColorPicker
                  ariaLabel="Shape fill"
                  value={selectedElement.fill || '#e8ecfb'}
                  onChange={(hex) => onUpdateElement(selectedElement.id, { fill: hex, gradient: null })}
                  documentColors={documentColors}
                  compact
                />
                <span className="text-[11.5px] text-[var(--velum-ink-muted)]">Fill</span>
                <DeckColorPicker
                  ariaLabel="Border color"
                  value={selectedElement.stroke || '#181a1f'}
                  onChange={(hex) => onUpdateElement(selectedElement.id, { stroke: hex, strokeWidth: Math.max(1, selectedElement.strokeWidth || 2) })}
                  documentColors={documentColors}
                  compact
                />
                <span className="text-[11.5px] text-[var(--velum-ink-muted)]">Border</span>
                <button
                  type="button"
                  onClick={() => onUpdateElement(selectedElement.id, { shadow: !selectedElement.shadow })}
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
                        onSelect={() => onUpdateElement(selectedElement.id, { maskShape: m.id })}
                        className={(selectedElement.maskShape || 'none') === m.id ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]' : ''}
                      >
                        {m.label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <button type="button" onClick={() => onOpenInspectorTab('design')} className={btnCls}>
                  Edit image
                </button>
                <button
                  type="button"
                  aria-label="Flip horizontally"
                  onClick={() => onUpdateElement(selectedElement.id, { flipX: !selectedElement.flipX })}
                  className={`${iconBtnCls} ${selectedElement.flipX ? activeBtnCls : ''}`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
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
                  onClear={() => onUpdateElement(selectedElement.id, { fill: 'transparent' })}
                  onChange={(hex) => onUpdateElement(selectedElement.id, { fill: hex })}
                  documentColors={documentColors}
                  compact
                />
                <button type="button" onClick={() => onOpenInspectorTab('design')} className={btnCls}>
                  Edit {selectedElement.kind === 'qr' ? 'QR' : 'Icon'}
                </button>
              </>
            )}

            {(selectedElement.kind === 'chart' || selectedElement.kind === 'table') && (
              <button type="button" onClick={() => onOpenInspectorTab('design')} className={btnCls}>
                Edit {selectedElement.kind} data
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
            <button type="button" onClick={() => onOpenInspectorTab('animate')} className={btnCls}>
              <Sparkles className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" />
              <span className="hidden sm:inline">Animate</span>
            </button>
            {sep}
            <button type="button" title="Copy style (⌘⇧C)" aria-label="Copy style" onClick={() => onCopyStyle(selectedElement)} className={iconBtnCls}>
              <Paintbrush className="w-3.5 h-3.5" />
            </button>
            {hasCopiedStyle && (
              <button type="button" title="Paste style (⌘⇧V)" aria-label="Paste style" onClick={() => onPasteStyle(selectedElement.id)} className={`${iconBtnCls} text-[var(--velum-accent-brand)]`}>
                <ClipboardPaste className="w-3.5 h-3.5" />
              </button>
            )}
            <button type="button" title="Bring forward" aria-label="Bring forward" onClick={() => onReorderElement(selectedElement.id, 'forward')} className={iconBtnCls}>
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button type="button" title="Send backward" aria-label="Send backward" onClick={() => onReorderElement(selectedElement.id, 'backward')} className={iconBtnCls}>
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <button type="button" title={selectedElement.locked ? 'Unlock' : 'Lock'} aria-label={selectedElement.locked ? 'Unlock' : 'Lock'} onClick={() => onUpdateElement(selectedElement.id, { locked: !selectedElement.locked })} className={iconBtnCls}>
              {selectedElement.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            </button>
            <button type="button" title="Duplicate (⌘D)" aria-label="Duplicate" onClick={() => onDuplicateElement(selectedElement.id)} className={iconBtnCls}>
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button type="button" title="Delete (Del)" aria-label="Delete" onClick={() => onDeleteElement(selectedElement.id)} className={`${iconBtnCls} text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10`}>
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
