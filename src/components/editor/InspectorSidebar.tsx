import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRouting,
  ArrowheadType,
  CanvasGridStyle,
  DotVotingSession,
  ExcalidrawElement,
  FillStyle,
  FontFamilyId,
  RoughnessLevel,
  SketchHeadingFont,
  SketchPaletteId,
  StrokeStyle,
  WorkspaceTierMode,
} from '../../types/excalidraw';
import { BoundsRect } from '../../utils/excalidrawGeometry';
import {
  CANVAS_TINT_OPTIONS,
  COLOR_DOT_FILLS,
  COLOR_DOT_STROKES,
  CORNER_RADIUS_PRESETS,
  QUICK_STYLE_PRESETS,
  STROKE_WIDTH_PRESETS,
  TEXT_SIZE_CHIPS,
  buildQuickStylePatch,
} from '../../utils/studioPalette';
import {
  SKETCH_CURATED_PALETTES,
  WORKSHOP_STICKY_PALETTE,
  getWorkshopStickySpec,
} from '../../utils/workspaceModeEngine';
import { InlineFormatKind, TEXT_HIGHLIGHT_SWATCHES } from '../../utils/richTextEngine';
import { GeometryInspectorSection } from '../GeometryInspectorSection';
import { ProCreativeInspectorTabs } from '../studio/ProCreativeInspectorTabs';
import { IconClose, IconCopy, IconLock, IconTrash, IconUnlock } from '../icons/VelumIcons';

type InspectorTab = 'style' | 'text' | 'arrange';

interface InspectorSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  theme: 'light' | 'dark';
  workspaceMode?: WorkspaceTierMode;
  splitWidth?: number;
  onChangeSplitWidth?: (width: number) => void;
  onSwitchToStudio?: () => void;
  // Sketch-exclusive defaults & palette controls
  sketchRoughness?: RoughnessLevel;
  onChangeSketchRoughness?: (r: RoughnessLevel) => void;
  sketchFillStyle?: FillStyle;
  sketchFillSoftWash?: boolean;
  onChangeSketchFillTexture?: (texture: 'solid' | 'hachure' | 'cross-hatch' | 'soft-wash') => void;
  sketchPaletteId?: SketchPaletteId;
  onApplySketchPalette?: (paletteId: SketchPaletteId) => void;
  sketchHeadingFont?: SketchHeadingFont;
  onChangeSketchHeadingFont?: (font: SketchHeadingFont) => void;
  sketchStrokeColor?: string;
  onSelectSketchStrokeColor?: (hex: string) => void;
  sketchFillColor?: string;
  onSelectSketchFillColor?: (hex: string) => void;
  // Workshop-exclusive facilitation & sticky superpowers
  votingSession?: DotVotingSession;
  onToggleVotingSession?: () => void;
  onChangeVoteBudget?: (budget: number) => void;
  onHighlightTopVoted?: () => void;
  onResetVotes?: () => void;
  privateBrainstormActive?: boolean;
  onTogglePrivateBrainstorm?: () => void;
  onRevealAllBrainstorm?: () => void;
  workshopTimerSeconds?: number;
  workshopTimerRunning?: boolean;
  workshopTimerPresetMin?: number;
  onSelectTimerPreset?: (minutes: number) => void;
  onToggleTimerRunning?: () => void;
  onResetTimer?: () => void;
  onTidyGrid?: () => void;
  onAutoClusterByColor?: () => void;
  onCycleStickyColor?: () => void;
  selectedElements: ExcalidrawElement[];
  selectionBounds: BoundsRect | null;
  // Architect-exclusive precision & engineering controls
  snapToPort?: boolean;
  onToggleSnapToPort?: () => void;
  onAutoLayout?: (direction: 'horizontal' | 'vertical') => void;
  onGenerateDiagramLegend?: () => void;
  onEditErdTable?: (el: ExcalidrawElement) => void;
  // Canvas settings (Nothing Selected)
  canvasBackground: string;
  onSetCanvasBackground: (hex: string) => void;
  gridStyle: CanvasGridStyle;
  onSetGridStyle: (style: CanvasGridStyle) => void;
  gridSize: number;
  onSetGridSize: (size: number) => void;
  snapToGrid: boolean;
  onToggleSnapToGrid: () => void;
  showRulers: boolean;
  onToggleRulers: () => void;
  showMinimap: boolean;
  onToggleMinimap: () => void;
  boardLocked: boolean;
  onToggleBoardLocked: () => void;
  // Element mutations
  onPatchSelected: (patch: Partial<ExcalidrawElement>, historyLabel?: string) => void;
  onApplyInlineFormat?: (kind: InlineFormatKind, linkUrl?: string) => void;
  onToggleListPrefix?: (kind: 'bullet' | 'numbered' | 'checkbox') => void;
  onCommitSingleGeometry: (nextEl: ExcalidrawElement) => void;
  onCommitGroupMove: (dx: number, dy: number) => void;
  onCommitGroupResize: (targetWidth: number, targetHeight: number) => void;
  onCommitGroupRotate: (angleRad: number) => void;
  onFlip: (axis: 'horizontal' | 'vertical') => void;
  onTableAction: (action: 'addRow' | 'addCol' | 'removeRow' | 'removeCol') => void;
  onReorderLayer: (dir: 'front' | 'forward' | 'backward' | 'back') => void;
  onAlign: (axis: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  onDistribute: (axis: 'horizontal' | 'vertical') => void;
  onToggleGroup: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  creativeProMode?: boolean;
  onToggleCreativeProMode?: () => void;
  onBooleanOp?: (op: 'union' | 'subtract' | 'intersect' | 'exclude') => void;
  isNodeEditing?: boolean;
  onToggleNodeEditing?: () => void;
  onOpenBrandGraph?: () => void;
  onOpenMotionTimeline?: () => void;
}

const ARROWHEAD_CHOICES: { id: ArrowheadType; label: string }[] = [
  { id: null, label: 'None' },
  { id: 'arrow', label: 'Arrow' },
  { id: 'triangle', label: 'Filled' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'dot', label: 'Circle' },
];

export function InspectorSidebar({
  isOpen,
  onClose,
  theme,
  workspaceMode = 'pro',
  splitWidth,
  onChangeSplitWidth,
  onSwitchToStudio,
  sketchRoughness = 1,
  onChangeSketchRoughness,
  sketchFillStyle = 'solid',
  sketchFillSoftWash = false,
  onChangeSketchFillTexture,
  sketchPaletteId = 'ink-paper',
  onApplySketchPalette,
  sketchHeadingFont = 'editorial',
  onChangeSketchHeadingFont,
  sketchStrokeColor = '#1F2937',
  onSelectSketchStrokeColor,
  sketchFillColor = 'transparent',
  onSelectSketchFillColor,
  votingSession,
  onToggleVotingSession,
  onChangeVoteBudget,
  onHighlightTopVoted,
  onResetVotes,
  privateBrainstormActive = false,
  onTogglePrivateBrainstorm,
  onRevealAllBrainstorm,
  workshopTimerSeconds = 180,
  workshopTimerRunning = false,
  workshopTimerPresetMin = 3,
  onSelectTimerPreset,
  onToggleTimerRunning,
  onResetTimer,
  onTidyGrid,
  onAutoClusterByColor,
  onCycleStickyColor,
  selectedElements,
  selectionBounds,
  snapToPort = true,
  onToggleSnapToPort,
  onAutoLayout,
  onGenerateDiagramLegend,
  onEditErdTable,
  canvasBackground,
  onSetCanvasBackground,
  gridStyle,
  onSetGridStyle,
  gridSize,
  onSetGridSize,
  snapToGrid,
  onToggleSnapToGrid,
  showRulers,
  onToggleRulers,
  showMinimap,
  onToggleMinimap,
  boardLocked,
  onToggleBoardLocked,
  onPatchSelected,
  onApplyInlineFormat,
  onToggleListPrefix,
  onCommitSingleGeometry,
  onCommitGroupMove,
  onCommitGroupResize,
  onCommitGroupRotate,
  onFlip,
  onTableAction,
  onReorderLayer,
  onAlign,
  onDistribute,
  onToggleGroup,
  onDuplicate,
  onDelete,
  creativeProMode = false,
  onToggleCreativeProMode,
  onBooleanOp,
  isNodeEditing = false,
  onToggleNodeEditing,
  onOpenBrandGraph,
  onOpenMotionTimeline,
}: InspectorSidebarProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>('style');
  const resizeDragRef = useRef<{ startX: number; startW: number } | null>(null);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!resizeDragRef.current || !onChangeSplitWidth) return;
      const delta = resizeDragRef.current.startX - e.clientX;
      const next = Math.max(260, Math.min(540, Math.round(resizeDragRef.current.startW + delta)));
      onChangeSplitWidth(next);
    };
    const onUp = () => {
      resizeDragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [onChangeSplitWidth]);

  if (!isOpen) return null;

  const isSketch = workspaceMode === 'sketch';
  const isWorkshop = workspaceMode === 'workshop';
  const isArchitect = workspaceMode === 'pro';
  const panelWidth = isArchitect && splitWidth ? Math.max(260, Math.min(540, splitWidth)) : 268;
  const activeSketchPalette =
    SKETCH_CURATED_PALETTES.find((p) => p.id === sketchPaletteId) || SKETCH_CURATED_PALETTES[0];
  const primary = selectedElements[0] || null;
  const isConnectorOnly =
    selectedElements.length > 0 &&
    selectedElements.every((el) => el.type === 'arrow' || el.type === 'line');
  const hasStickySelected = selectedElements.some((el) => el.type === 'sticky');
  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const currentCorners = (() => {
    if (!primary) return 'rounded';
    const r = primary.borderRadius ?? (primary.roundness ? 10 : 0);
    if (r === 0) return 'sharp';
    if (r >= 24) return 'pill';
    return 'rounded';
  })();

  const currentFillPattern = (() => {
    if (!primary) return 'solid';
    if (primary.backgroundColor === 'transparent') return 'none';
    if (primary.fillStyle === 'cross-hatch') return 'cross-hatch';
    if (primary.fillStyle === 'hachure') return 'hachure';
    if ((primary.fillOpacity ?? 100) < 85) return 'soft';
    return 'solid';
  })();

  return (
    <aside
      data-testid="studio-inspector-sidebar"
      aria-label="Contextual Inspector"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
          e.preventDefault();
        }
      }}
      style={{ width: panelWidth }}
      className="fixed right-0 top-12 bottom-0 z-30 flex flex-col overflow-hidden bg-[var(--velum-surface)] border-l border-[var(--velum-border)] text-[var(--velum-ink)] select-none"
    >
      {/* Resizable left edge drag handle in Architect Split Pane */}
      {isArchitect && onChangeSplitWidth && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize Right Split Pane"
          data-testid="inspector-split-resize-handle"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            resizeDragRef.current = { startX: e.clientX, startW: panelWidth };
          }}
          className="hidden sm:block absolute left-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-[var(--velum-accent)]/40 transition-colors z-20"
        />
      )}

      {/* Architect Split Pane Switcher: Spec Inspector | Docs & Code Studio */}
      {isArchitect && onSwitchToStudio && (
        <div className="px-2.5 pt-2 pb-1.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-1.5 bg-[var(--velum-surface-muted)]/40">
          <div className="flex-1 grid grid-cols-2 gap-0.5 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
            <button
              type="button"
              data-testid="split-pane-tab-inspector"
              className="h-6.5 rounded-[6px] text-[11px] font-semibold bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs cursor-pointer"
            >
              Spec Inspector
            </button>
            <button
              type="button"
              data-testid="split-pane-tab-studio"
              onClick={onSwitchToStudio}
              className="h-6.5 rounded-[6px] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer"
            >
              Docs &amp; Code
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Close Right Panel"
            aria-label="Close Inspector"
            className="w-6.5 h-6.5 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer shrink-0"
          >
            <IconClose size={13} />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="px-3 py-2 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold tracking-[-0.01em] truncate text-[var(--velum-ink)]">
          {!primary
            ? isSketch
              ? 'Sketch Canvas'
              : isWorkshop
              ? 'Facilitation'
              : 'Architecture Canvas'
            : isConnectorOnly
            ? 'Connector'
            : selectedElements.length > 1
            ? `${selectedElements.length} Objects`
            : isSketch
            ? 'Element Style'
            : isWorkshop && primary.type === 'sticky'
            ? 'Smart Sticky'
            : primary.shapeVariant === 'erd-table'
            ? 'ERD Table'
            : 'Node Spec'}
        </span>
        {!(isArchitect && onSwitchToStudio) && (
          <button
            type="button"
            onClick={onClose}
            title="Close Inspector"
            aria-label="Close Inspector"
            className="w-6.5 h-6.5 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
          >
            <IconClose size={13} />
          </button>
        )}
      </div>

      {/* 3-Tab Bar for Shape(s) */}
      {primary && !isConnectorOnly && (
        <div className="px-2.5 pt-2 pb-1.5 border-b border-[var(--velum-border)]">
          <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
            {(['style', 'text', 'arrange'] as InspectorTab[]).map((tab) => {
              const active = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  data-testid={`inspector-tab-${tab}`}
                  onClick={() => setActiveTab(tab)}
                  className={`h-7 rounded-[8px] text-[11.5px] font-semibold capitalize transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs'
                      : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto velum-thin-scroll px-3 py-3 space-y-4">
        {/* === MODE 1: NOTHING SELECTED (CANVAS SETTINGS) === */}
        {!primary && (
          <>
            {/* SKETCH-EXCLUSIVE STUDIO SECTIONS (Curated Ink Palettes, Stroke Feel, Fill Texture, Heading Font) */}
            {isSketch ? (
              <>
                <div data-testid="inspector-sketch-palettes" className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                    Curated Ink Palettes
                  </div>
                  <div className="space-y-1.5">
                    {SKETCH_CURATED_PALETTES.map((pal) => {
                      const active = sketchPaletteId === pal.id;
                      return (
                        <button
                          key={pal.id}
                          type="button"
                          data-testid={`sketch-palette-${pal.id}`}
                          onClick={() => onApplySketchPalette?.(pal.id)}
                          className={`w-full p-2 rounded-[8px] border text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]/55'
                              : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11.5px] font-semibold text-[var(--velum-ink)]">
                              {pal.label}
                            </span>
                            <span className="flex items-center gap-1 shrink-0">
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/15"
                                style={{ backgroundColor: pal.canvasBg }}
                              />
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/15"
                                style={{ backgroundColor: pal.defaultInk }}
                              />
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/15"
                                style={{ backgroundColor: pal.accent }}
                              />
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5 truncate">
                            {pal.subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Palette Ink & Wash Swatches */}
                <div className="space-y-2 pt-1 border-t border-[var(--velum-border)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                    Ink Swatches
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {activeSketchPalette.strokeSwatches.map((sw) => {
                      const active = sketchStrokeColor.toLowerCase() === sw.hex.toLowerCase();
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.label}
                          aria-label={`Ink ${sw.label}`}
                          onClick={() => onSelectSketchStrokeColor?.(sw.hex)}
                          className={`w-7 h-7 rounded-full mx-auto border border-black/15 dark:border-white/20 transition-transform cursor-pointer ${
                            active ? 'ring-2 ring-offset-2 ring-[var(--velum-accent)] scale-110' : 'hover:scale-110'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      );
                    })}
                  </div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)] pt-1">
                    Paper Wash Fills
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {activeSketchPalette.fillSwatches.map((sw) => {
                      const active = sketchFillColor.toLowerCase() === sw.hex.toLowerCase();
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.label}
                          aria-label={`Wash ${sw.label}`}
                          onClick={() => onSelectSketchFillColor?.(sw.hex)}
                          className={`w-7 h-7 rounded-full mx-auto border border-black/15 dark:border-white/20 transition-transform cursor-pointer ${
                            active ? 'ring-2 ring-offset-2 ring-[var(--velum-accent)] scale-110' : 'hover:scale-110'
                          }`}
                          style={{
                            background:
                              sw.hex === 'transparent'
                                ? 'repeating-conic-gradient(#cbd5e1 0% 25%, #ffffff 0% 50%) 50% / 8px 8px'
                                : sw.hex,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Stroke Feel (Clean / Artist / Expressive wobble) */}
                <div data-testid="inspector-sketch-stroke-feel" className="space-y-1.5 pt-1 border-t border-[var(--velum-border)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                    Stroke Feel
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 0 as RoughnessLevel, label: 'Clean' },
                        { id: 1 as RoughnessLevel, label: 'Artist' },
                        { id: 2 as RoughnessLevel, label: 'Expressive' },
                      ] as const
                    ).map((feel) => (
                      <button
                        key={feel.id}
                        type="button"
                        data-testid={`inspector-stroke-feel-${feel.label.toLowerCase()}`}
                        onClick={() => onChangeSketchRoughness?.(feel.id)}
                        className={`h-7.5 rounded-[8px] border text-[11px] font-semibold cursor-pointer transition-colors ${
                          sketchRoughness === feel.id
                            ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                            : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        {feel.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Fill Texture (Solid / Hachure / Cross-Hatch / Soft Wash) */}
                <div data-testid="inspector-sketch-fill-texture" className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                    Fill Texture
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        { id: 'solid', label: 'Solid' },
                        { id: 'hachure', label: 'Hachure' },
                        { id: 'cross-hatch', label: 'Cross-Hatch' },
                        { id: 'soft-wash', label: 'Soft Wash' },
                      ] as const
                    ).map((tex) => {
                      const active =
                        tex.id === 'soft-wash'
                          ? sketchFillSoftWash
                          : !sketchFillSoftWash && sketchFillStyle === tex.id;
                      return (
                        <button
                          key={tex.id}
                          type="button"
                          data-testid={`inspector-fill-texture-${tex.id}`}
                          onClick={() => onChangeSketchFillTexture?.(tex.id)}
                          className={`h-7.5 rounded-[8px] border text-[11px] font-semibold cursor-pointer transition-colors ${
                            active
                              ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                              : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                          }`}
                        >
                          {tex.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Editorial / Hand-Lettered Heading Style */}
                <div className="space-y-1.5 pt-1 border-t border-[var(--velum-border)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                    Heading Voice
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'editorial' as SketchHeadingFont, label: 'Editorial' },
                        { id: 'hand' as SketchHeadingFont, label: 'Hand' },
                        { id: 'sans' as SketchHeadingFont, label: 'Clean' },
                      ] as const
                    ).map((hf) => (
                      <button
                        key={hf.id}
                        type="button"
                        data-testid={`sketch-heading-font-${hf.id}`}
                        onClick={() => onChangeSketchHeadingFont?.(hf.id)}
                        className={`h-7.5 rounded-[8px] border text-[11px] font-semibold cursor-pointer transition-colors ${
                          sketchHeadingFont === hf.id
                            ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                            : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        {hf.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Paper Dot Grid Toggle */}
                <div className="space-y-2 pt-1 border-t border-[var(--velum-border)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                    Paper Ruling
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'dots', label: 'Warm Dots' },
                        { id: 'grid', label: 'Graph' },
                        { id: 'none', label: 'Blank' },
                      ] as { id: CanvasGridStyle; label: string }[]
                    ).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => onSetGridStyle(g.id)}
                        className={`h-7.5 rounded-[8px] border text-[11px] font-semibold transition-all cursor-pointer ${
                          gridStyle === g.id
                            ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                            : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : isWorkshop ? (
              <>
                {/* WORKSHOP FACILITATION: LIVE COUNTDOWN TIMER */}
                <div data-testid="inspector-workshop-timer" className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                      Countdown Timer
                    </span>
                    <span
                      data-testid="inspector-timer-readout"
                      className={`font-mono-tabular text-[13px] font-bold ${
                        workshopTimerRunning ? 'text-[var(--velum-accent)]' : 'text-[var(--velum-ink)]'
                      }`}
                    >
                      {formatTimer(workshopTimerSeconds)}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[1, 3, 5, 10].map((min) => (
                      <button
                        key={min}
                        type="button"
                        data-testid={`inspector-timer-preset-${min}m`}
                        onClick={() => onSelectTimerPreset?.(min)}
                        className={`h-7 rounded-[8px] border text-[11px] font-semibold cursor-pointer transition-colors ${
                          workshopTimerPresetMin === min
                            ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                            : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        {min}m
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="inspector-timer-toggle"
                      onClick={() => onToggleTimerRunning?.()}
                      className={`h-8 rounded-[8px] text-[11.5px] font-semibold cursor-pointer transition-colors ${
                        workshopTimerRunning
                          ? 'bg-amber-500 hover:bg-amber-600 text-white'
                          : 'bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)]'
                      }`}
                    >
                      {workshopTimerRunning ? 'Pause' : 'Start Timer'}
                    </button>
                    <button
                      type="button"
                      data-testid="inspector-timer-reset"
                      onClick={() => onResetTimer?.()}
                      className="h-8 rounded-[8px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-semibold text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                {/* WORKSHOP FACILITATION: DOT-VOTING SESSION */}
                <div
                  data-testid="inspector-workshop-voting"
                  className="space-y-2 pt-3 border-t border-[var(--velum-border)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                      Dot-Voting Session
                    </span>
                    {votingSession?.active && (
                      <span className="text-[11px] font-mono-tabular font-semibold px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]">
                        {Math.max(0, votingSession.budgetPerUser - votingSession.votesUsed)}/{votingSession.budgetPerUser} left
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    data-testid="workshop-inspector-voting-toggle"
                    aria-pressed={Boolean(votingSession?.active)}
                    onClick={() => onToggleVotingSession?.()}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-[8px] border transition-colors cursor-pointer ${
                      votingSession?.active
                        ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                    }`}
                  >
                    <span className="text-[12px] font-semibold">
                      {votingSession?.active ? 'Voting Active' : 'Enable Dot-Voting'}
                    </span>
                    <span
                      className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition-colors ${
                        votingSession?.active
                          ? 'bg-[var(--velum-accent)] justify-end'
                          : 'bg-[var(--velum-border-strong)] justify-start'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                    </span>
                  </button>

                  {/* Votes per person: 3 or 5 */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                      Votes / person
                    </span>
                    <div className="grid grid-cols-2 gap-1 w-24">
                      {[3, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          data-testid={`workshop-vote-budget-${n}`}
                          onClick={() => onChangeVoteBudget?.(n)}
                          className={`h-7 rounded-[8px] border text-[11px] font-semibold cursor-pointer transition-colors ${
                            (votingSession?.budgetPerUser ?? 5) === n
                              ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                              : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="workshop-highlight-top-voted"
                      onClick={() => onHighlightTopVoted?.()}
                      className="h-8 px-2 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11px] font-semibold text-[var(--velum-ink)] cursor-pointer transition-colors truncate"
                    >
                      Highlight Top
                    </button>
                    <button
                      type="button"
                      data-testid="workshop-reset-votes"
                      onClick={() => onResetVotes?.()}
                      className="h-8 px-2 rounded-[8px] border border-[var(--velum-border)] hover:bg-rose-500/10 hover:text-rose-600 hover:border-rose-400/40 text-[11px] font-semibold text-[var(--velum-ink-secondary)] cursor-pointer transition-colors truncate"
                    >
                      Reset Votes
                    </button>
                  </div>
                </div>

                {/* WORKSHOP FACILITATION: PRIVATE / BLIND BRAINSTORM */}
                <div
                  data-testid="inspector-workshop-private"
                  className="space-y-2 pt-3 border-t border-[var(--velum-border)]"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                    Private Brainstorm
                  </div>
                  <button
                    type="button"
                    data-testid="workshop-inspector-private-toggle"
                    aria-pressed={privateBrainstormActive}
                    onClick={() => onTogglePrivateBrainstorm?.()}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-[8px] border transition-colors cursor-pointer ${
                      privateBrainstormActive
                        ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                    }`}
                  >
                    <span className="text-[12px] font-semibold">
                      {privateBrainstormActive ? 'Stickies Blurred' : 'Blur Sticky Text'}
                    </span>
                    <span
                      className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition-colors ${
                        privateBrainstormActive
                          ? 'bg-[var(--velum-accent)] justify-end'
                          : 'bg-[var(--velum-border-strong)] justify-start'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                    </span>
                  </button>
                  {privateBrainstormActive && (
                    <button
                      type="button"
                      data-testid="workshop-inspector-reveal-all"
                      onClick={() => onRevealAllBrainstorm?.()}
                      className="w-full h-8 rounded-[8px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold cursor-pointer transition-colors"
                    >
                      Reveal All Stickies
                    </button>
                  )}
                </div>

                {/* WORKSHOP BOARD QUICK ORGANIZE */}
                <div className="space-y-2 pt-3 border-t border-[var(--velum-border)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                    Board Organization
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="workshop-board-cluster-btn"
                      onClick={() => onAutoClusterByColor?.()}
                      className="h-8 px-2 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11px] font-semibold text-[var(--velum-ink)] cursor-pointer transition-colors truncate"
                    >
                      Cluster Colors
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetGridStyle(gridStyle === 'grid' ? 'dots' : gridStyle === 'dots' ? 'none' : 'grid')}
                      className="h-8 px-2 rounded-[8px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-semibold text-[var(--velum-ink-secondary)] cursor-pointer transition-colors truncate"
                    >
                      Grid: {gridStyle === 'grid' ? 'Open' : gridStyle === 'dots' ? 'Dots' : 'Off'}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* ARCHITECT CANVAS: GRID SELECTOR (Square / Blueprint / Dots / None) */}
                <div data-testid="inspector-architect-grid" className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                    Engineering Grid
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        { id: 'grid', label: 'Square' },
                        { id: 'blueprint', label: 'Blueprint' },
                        { id: 'dots', label: 'Dots' },
                        { id: 'none', label: 'None' },
                      ] as { id: CanvasGridStyle; label: string }[]
                    ).map((g) => {
                      const active = gridStyle === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          data-testid={`inspector-grid-${g.id}`}
                          onClick={() => onSetGridStyle(g.id)}
                          className={`h-7.5 rounded-[6px] border text-[11px] font-semibold transition-all cursor-pointer ${
                            active
                              ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                              : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                          }`}
                        >
                          {g.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* PRECISION GUIDES: Rulers, Snap-to-Port, Snap-to-Grid, Minimap, Lock */}
                <div className="space-y-1 pt-2 border-t border-[var(--velum-border)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)] pb-0.5">
                    Precision Guides
                  </div>
                  {[
                    {
                      id: 'rulers',
                      label: 'Show Rulers (⇧R)',
                      checked: showRulers,
                      onClick: onToggleRulers,
                    },
                    {
                      id: 'snap-to-port',
                      label: 'Snap-to-Port',
                      checked: snapToPort,
                      onClick: () => onToggleSnapToPort?.(),
                    },
                    {
                      id: 'snap-to-grid',
                      label: 'Snap to Grid',
                      checked: snapToGrid,
                      onClick: onToggleSnapToGrid,
                    },
                    {
                      id: 'minimap',
                      label: 'Live Minimap',
                      checked: showMinimap,
                      onClick: onToggleMinimap,
                    },
                    {
                      id: 'lock-board',
                      label: 'Lock Board',
                      checked: boardLocked,
                      onClick: onToggleBoardLocked,
                    },
                  ].map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      data-testid={`inspector-${row.id}`}
                      aria-pressed={row.checked}
                      onClick={row.onClick}
                      className="w-full flex items-center justify-between px-2 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
                    >
                      <span className="text-[12px] font-medium text-[var(--velum-ink)]">
                        {row.label}
                      </span>
                      <span
                        className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
                          row.checked ? 'bg-[var(--velum-accent)] justify-end' : 'bg-[var(--velum-border-strong)] justify-start'
                        }`}
                      >
                        <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                      </span>
                    </button>
                  ))}
                </div>

                {/* AUTO-LAYOUT LR / TD */}
                <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                    Auto-Layout Engine
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="inspector-arch-layout-lr"
                      onClick={() => onAutoLayout?.('horizontal')}
                      className="h-8 px-2 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11px] font-mono font-semibold text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      Layout LR →
                    </button>
                    <button
                      type="button"
                      data-testid="inspector-arch-layout-td"
                      onClick={() => onAutoLayout?.('vertical')}
                      className="h-8 px-2 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11px] font-mono font-semibold text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      Layout TD ↓
                    </button>
                  </div>
                </div>

                {/* 1-CLICK GENERATE DIAGRAM LEGEND */}
                <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                    Documentation
                  </div>
                  <button
                    type="button"
                    data-testid="inspector-arch-legend-btn"
                    onClick={() => onGenerateDiagramLegend?.()}
                    className="w-full h-8.5 px-3 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold transition-colors cursor-pointer"
                  >
                    Generate Diagram Legend
                  </button>
                </div>

                {/* GRID SPACING & CANVAS SURFACE */}
                <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                      Grid Spacing
                    </span>
                    <span className="text-[11px] font-mono-tabular tabular-nums text-[var(--velum-ink-secondary)]">
                      {gridSize}px
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[16, 20, 24, 32].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onSetGridSize(sz)}
                        className={`h-7 rounded-[6px] border text-[11px] font-mono-tabular font-semibold transition-all cursor-pointer ${
                          gridSize === sz
                            ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                            : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                    Canvas Surface
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {CANVAS_TINT_OPTIONS.map((opt) => {
                      const active = canvasBackground.toLowerCase() === opt.bg.toLowerCase();
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onSetCanvasBackground(opt.bg)}
                          className={`flex flex-col items-center gap-1 p-1.5 rounded-[6px] border text-[11px] font-medium transition-all cursor-pointer ${
                            active
                              ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                              : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          <span
                            className="w-full h-4.5 rounded-[4px] border border-black/10 dark:border-white/15"
                            style={{ backgroundColor: opt.bg }}
                          />
                          <span className="truncate w-full text-center">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {/* === MODE 2: CONNECTOR SELECTED === */}
        {primary && isConnectorOnly && (
          <>
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Connector Routing
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'elbow' as ArrowRouting, label: 'Orthogonal' },
                    { id: 'curved' as ArrowRouting, label: 'Curved' },
                    { id: 'straight' as ArrowRouting, label: 'Straight' },
                  ] as const
                ).map((rt) => {
                  const active = (primary.arrowRouting || 'straight') === rt.id;
                  return (
                    <button
                      key={rt.id}
                      type="button"
                      data-testid={`inspector-routing-${rt.id}`}
                      onClick={() => onPatchSelected({ arrowRouting: rt.id }, 'Change Connector Routing')}
                      className={`h-8 rounded-[6px] border text-[11px] font-semibold transition-all cursor-pointer ${
                        active
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {rt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Protocol / Flow Label
              </div>
              <input
                type="text"
                data-testid="inspector-connector-label-input"
                value={primary.text || ''}
                onChange={(e) => onPatchSelected({ text: e.target.value }, 'Edit Connector Label')}
                placeholder="e.g., HTTPS, gRPC, Kafka"
                className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
              />
              {!isSketch && !isWorkshop && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {['REST', 'gRPC', 'Kafka', 'GraphQL', 'HTTPS', 'SQL'].map((proto) => (
                    <button
                      key={proto}
                      type="button"
                      onClick={() => onPatchSelected({ text: proto }, `Tag ${proto}`)}
                      className={`h-6 px-2 rounded-[4px] border font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                        primary.text === proto
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:border-[var(--velum-accent)]'
                      }`}
                    >
                      {proto}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Start Cap
                </label>
                <select
                  value={primary.startArrowhead ?? 'none'}
                  onChange={(e) =>
                    onPatchSelected(
                      { startArrowhead: e.target.value === 'none' ? null : (e.target.value as ArrowheadType) },
                      'Change Start Arrowhead'
                    )
                  }
                  className="w-full h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                >
                  {ARROWHEAD_CHOICES.map((c) => (
                    <option key={String(c.id)} value={c.id ?? 'none'}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  End Cap
                </label>
                <select
                  value={primary.endArrowhead ?? 'none'}
                  onChange={(e) =>
                    onPatchSelected(
                      { endArrowhead: e.target.value === 'none' ? null : (e.target.value as ArrowheadType) },
                      'Change End Arrowhead'
                    )
                  }
                  className="w-full h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                >
                  {ARROWHEAD_CHOICES.map((c) => (
                    <option key={String(c.id)} value={c.id ?? 'none'}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Animated Data Flow Toggle (Architect only — zero leakage in Sketch or Workshop) */}
            {!isSketch && !isWorkshop && (
              <button
                type="button"
                data-testid="inspector-animated-flow-toggle"
                onClick={() =>
                  onPatchSelected({ animatedFlow: !primary.animatedFlow }, 'Toggle Animated Data Flow')
                }
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-[8px] border transition-colors cursor-pointer ${
                  primary.animatedFlow
                    ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                }`}
              >
                <span className="text-[12px] font-semibold">Animated Data Flow</span>
                <span
                  className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition-colors ${
                    primary.animatedFlow ? 'bg-[var(--velum-accent)] justify-end' : 'bg-[var(--velum-border-strong)] justify-start'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                </span>
              </button>
            )}

            {/* Stroke Color 4x3 Dots */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Line Color
              </div>
              <div className="grid grid-cols-4 gap-2 px-1">
                {COLOR_DOT_STROKES.map(({ hex, label }) => {
                  const active = primary.strokeColor.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onPatchSelected({ strokeColor: hex }, 'Change Connector Color')}
                      title={label}
                      aria-label={`Line color ${label}`}
                      className={`w-7 h-7 rounded-full mx-auto transition-transform cursor-pointer ${
                        active ? 'ring-2 ring-offset-2 ring-[var(--velum-accent)] scale-110' : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Stroke Width & Dash */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Width
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {STROKE_WIDTH_PRESETS.map((sw) => (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => onPatchSelected({ strokeWidth: sw.width }, 'Change Width')}
                      className={`h-7 rounded-[8px] border text-[11px] font-semibold cursor-pointer ${
                        Math.abs((primary.strokeWidth || 2) - sw.width) < 0.6
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      {sw.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Dash
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['solid', 'dashed', 'dotted'] as StrokeStyle[]).map((ds) => (
                    <button
                      key={ds}
                      type="button"
                      onClick={() => onPatchSelected({ strokeStyle: ds }, 'Change Dash Style')}
                      className={`h-7 rounded-[8px] border text-[11px] font-semibold capitalize cursor-pointer ${
                        (primary.strokeStyle || 'solid') === ds
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      {ds === 'solid' ? '—' : ds === 'dashed' ? '--' : '···'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* === MODE 3: SHAPE(S) SELECTED — STYLE TAB === */}
        {primary && !isConnectorOnly && activeTab === 'style' && (
          <>
            {/* ARCHITECT NODE SPEC FIELDS & ERD SCHEMA LAUNCHER */}
            {!isSketch && !isWorkshop && selectedElements.length === 1 && (
              <div
                data-testid="inspector-arch-spec"
                className="space-y-2 pb-3 border-b border-[var(--velum-border)]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-accent)]">
                    Architecture Spec
                  </span>
                  {primary.shapeVariant === 'erd-table' && onEditErdTable && (
                    <button
                      type="button"
                      data-testid="inspector-edit-erd-btn"
                      onClick={() => onEditErdTable(primary)}
                      className="h-6 px-2 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] font-mono text-[11px] font-semibold cursor-pointer transition-colors"
                    >
                      Edit ERD Rows
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] mb-0.5">
                      Role / Layer
                    </label>
                    <input
                      type="text"
                      data-testid="arch-spec-role-input"
                      value={primary.roleLayer || ''}
                      onChange={(e) =>
                        onPatchSelected({ roleLayer: e.target.value }, 'Update Role / Layer')
                      }
                      placeholder="e.g., C4 Container, Edge & Ingress"
                      className="w-full h-7.5 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] mb-0.5">
                      Tech Stack Subtitle
                    </label>
                    <input
                      type="text"
                      data-testid="arch-spec-subtitle-input"
                      value={primary.subtitle || ''}
                      onChange={(e) =>
                        onPatchSelected({ subtitle: e.target.value }, 'Update Tech Stack')
                      }
                      placeholder="e.g., Go · gRPC · PostgreSQL 16"
                      className="w-full h-7.5 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[11px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] mb-0.5">
                      Protocol / SLA Badge
                    </label>
                    <input
                      type="text"
                      data-testid="arch-spec-sla-input"
                      value={primary.slaMetric || ''}
                      onChange={(e) =>
                        onPatchSelected({ slaMetric: e.target.value }, 'Update Protocol / SLA')
                      }
                      placeholder="e.g., p99 < 20ms · 99.99% SLA"
                      className="w-full h-7.5 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[11px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] mb-0.5">
                      Docs URL / Notes
                    </label>
                    <input
                      type="text"
                      data-testid="arch-spec-docs-input"
                      value={primary.docsUrl || ''}
                      onChange={(e) =>
                        onPatchSelected({ docsUrl: e.target.value }, 'Update Docs URL')
                      }
                      placeholder="https://docs.internal/rfc-042"
                      className="w-full h-7.5 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[11px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)] mb-1"
                    />
                    <textarea
                      rows={2}
                      data-testid="arch-spec-notes-input"
                      value={primary.description || ''}
                      onChange={(e) =>
                        onPatchSelected({ description: e.target.value }, 'Update Architecture Notes')
                      }
                      placeholder="Service ownership, scaling notes, failover policy..."
                      className="w-full px-2.5 py-1.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)] resize-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* WORKSHOP MULTI-STICKY / SMART STICKY SUPERPOWERS */}
            {isWorkshop && (
              <div className="space-y-3 pb-3 border-b border-[var(--velum-border)]">
                {/* Multi-Selection Arrange: Tidy Grid & Auto-Cluster by Color */}
                {selectedElements.length >= 2 && (
                  <div data-testid="workshop-multi-sticky-actions" className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-accent)]">
                      Workshop Arrange
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        data-testid="workshop-tidy-grid-btn"
                        onClick={() => onTidyGrid?.()}
                        className="h-8 px-2 rounded-[8px] border border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)]/50 hover:border-[var(--velum-accent)] text-[11px] font-semibold text-[var(--velum-accent)] cursor-pointer transition-colors"
                      >
                        Tidy Grid
                      </button>
                      <button
                        type="button"
                        data-testid="workshop-auto-cluster-btn"
                        onClick={() => onAutoClusterByColor?.()}
                        className="h-8 px-2 rounded-[8px] border border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)]/50 hover:border-[var(--velum-accent)] text-[11px] font-semibold text-[var(--velum-accent)] cursor-pointer transition-colors truncate"
                      >
                        Auto-Cluster
                      </button>
                    </div>
                  </div>
                )}

                {/* Smart Sticky 6 Pastel Colors + Color-Cycle + Editable Author Tag */}
                {hasStickySelected && (
                  <div data-testid="workshop-sticky-inspector" className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                        Sticky Pastel
                      </span>
                      <button
                        type="button"
                        data-testid="workshop-cycle-sticky-color"
                        onClick={() => onCycleStickyColor?.()}
                        className="text-[11px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
                      >
                        Cycle Color →
                      </button>
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {WORKSHOP_STICKY_PALETTE.map((swatch) => {
                        const resolved = getWorkshopStickySpec(swatch.id, theme);
                        const isMatch =
                          primary.backgroundColor.toUpperCase() === swatch.lightBg.toUpperCase() ||
                          primary.backgroundColor.toUpperCase() === swatch.darkBg.toUpperCase();
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            data-testid={`inspector-sticky-color-${swatch.id}`}
                            title={swatch.label}
                            onClick={() =>
                              onPatchSelected(
                                {
                                  backgroundColor: resolved.bg,
                                  strokeColor: resolved.stroke,
                                  textColor: resolved.text,
                                },
                                `Sticky → ${swatch.label}`
                              )
                            }
                            className={`h-7 rounded-[8px] border-2 transition-transform cursor-pointer ${
                              isMatch ? 'ring-2 ring-[var(--velum-accent)] ring-offset-1 scale-105' : 'hover:scale-105'
                            }`}
                            style={{
                              backgroundColor: resolved.bg,
                              borderColor: resolved.stroke,
                            }}
                          />
                        );
                      })}
                    </div>
                    {selectedElements.length === 1 && primary.type === 'sticky' && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          Author Tag
                        </label>
                        <input
                          type="text"
                          data-testid="workshop-sticky-author-input"
                          value={primary.authorName || ''}
                          onChange={(e) =>
                            onPatchSelected({ authorName: e.target.value }, 'Update Sticky Author')
                          }
                          placeholder="e.g., Maya"
                          className="w-full h-7.5 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Action / Decision Card Owner Pill Editor */}
                {selectedElements.length === 1 &&
                  (primary.shapeVariant === 'checklist-card' || primary.shapeVariant === 'action-card') && (
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                        Decision Owner (@handle)
                      </label>
                      <input
                        type="text"
                        data-testid="workshop-action-owner-input"
                        value={primary.ownerName || ''}
                        onChange={(e) =>
                          onPatchSelected({ ownerName: e.target.value }, 'Update Action Owner')
                        }
                        placeholder="e.g., Alex"
                        className="w-full h-7.5 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                      />
                    </div>
                  )}

                {/* User Journey / Empathy Stage Card Metadata Editor */}
                {selectedElements.length === 1 && primary.shapeVariant === 'journey-card' && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Journey Stage Details
                    </div>
                    <input
                      type="text"
                      value={primary.stageEmotion || ''}
                      onChange={(e) => onPatchSelected({ stageEmotion: e.target.value }, 'Update Emotion')}
                      placeholder="Emotion (e.g., 😊 Delighted)"
                      className="w-full h-7.5 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                    <input
                      type="text"
                      value={primary.stageTouchpoint || ''}
                      onChange={(e) => onPatchSelected({ stageTouchpoint: e.target.value }, 'Update Touchpoint')}
                      placeholder="Touchpoint..."
                      className="w-full h-7.5 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                    <input
                      type="text"
                      value={primary.stagePainPoint || ''}
                      onChange={(e) => onPatchSelected({ stagePainPoint: e.target.value }, 'Update Opportunity')}
                      placeholder="Pain point / Opportunity..."
                      className="w-full h-7.5 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Quick Style Presets (2x4 Grid) */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Quick Styles
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {QUICK_STYLE_PRESETS.map((preset) => {
                  const fill = theme === 'dark' ? preset.darkFill : preset.fill;
                  const stroke = theme === 'dark' ? preset.darkStroke : preset.stroke;
                  const active =
                    primary.strokeColor.toLowerCase() === stroke.toLowerCase() &&
                    primary.backgroundColor.toLowerCase() === fill.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`quick-style-${preset.id}`}
                      title={`${preset.label} (${preset.role})`}
                      onClick={() =>
                        onPatchSelected(
                          buildQuickStylePatch(preset, theme),
                          `Apply ${preset.label} Style`
                        )
                      }
                      className={`h-8 rounded-[8px] border-2 flex items-center justify-center text-[11px] font-bold transition-transform cursor-pointer ${
                        active ? 'ring-2 ring-[var(--velum-accent)] ring-offset-1 scale-105' : 'hover:scale-105'
                      }`}
                      style={{
                        backgroundColor: fill,
                        borderColor: stroke,
                        color: theme === 'dark' ? preset.darkTextColor : preset.textColor,
                      }}
                    >
                      Aa
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Fill Color 4x3 Tactile Dots */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Fill Color
                </span>
                <input
                  type="color"
                  aria-label="Custom fill color"
                  value={primary.backgroundColor === 'transparent' ? '#eef2ff' : primary.backgroundColor}
                  onChange={(e) =>
                    onPatchSelected({ backgroundColor: e.target.value, fillStyle: 'solid' }, 'Change Fill')
                  }
                  className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                />
              </div>
              <div className="grid grid-cols-4 gap-2 px-0.5">
                {COLOR_DOT_FILLS.map(({ hex, label }) => {
                  const active = primary.backgroundColor.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      title={label}
                      aria-label={`Fill color ${label}`}
                      onClick={() =>
                        onPatchSelected(
                          { backgroundColor: hex, fillStyle: hex === 'transparent' ? 'solid' : primary.fillStyle },
                          'Change Fill Color'
                        )
                      }
                      className={`w-7 h-7 rounded-full mx-auto border border-black/15 dark:border-white/20 transition-transform cursor-pointer ${
                        active ? 'ring-2 ring-offset-2 ring-[var(--velum-accent)] scale-110' : 'hover:scale-110'
                      }`}
                      style={{
                        background:
                          hex === 'transparent'
                            ? 'repeating-conic-gradient(#cbd5e1 0% 25%, #ffffff 0% 50%) 50% / 8px 8px'
                            : hex,
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Stroke Color 4x3 Tactile Dots */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Stroke Color
                </span>
                <input
                  type="color"
                  aria-label="Custom stroke color"
                  value={primary.strokeColor}
                  onChange={(e) => onPatchSelected({ strokeColor: e.target.value }, 'Change Stroke')}
                  className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                />
              </div>
              <div className="grid grid-cols-4 gap-2 px-0.5">
                {COLOR_DOT_STROKES.map(({ hex, label }) => {
                  const active = primary.strokeColor.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      title={label}
                      aria-label={`Stroke color ${label}`}
                      onClick={() => onPatchSelected({ strokeColor: hex }, 'Change Stroke Color')}
                      className={`w-7 h-7 rounded-full mx-auto border border-black/10 transition-transform cursor-pointer ${
                        active ? 'ring-2 ring-offset-2 ring-[var(--velum-accent)] scale-110' : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Fill Texture (Sketch shows Solid / Hachure / Cross-Hatch / Soft Wash) */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                {isSketch ? 'Fill Texture' : 'Fill Pattern'}
              </div>
              {isSketch ? (
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'solid', label: 'Solid' },
                      { id: 'hachure', label: 'Hachure' },
                      { id: 'cross-hatch', label: 'Cross-Hatch' },
                      { id: 'soft', label: 'Soft Wash' },
                    ] as const
                  ).map((fp) => (
                    <button
                      key={fp.id}
                      type="button"
                      data-testid={`selected-fill-texture-${fp.id}`}
                      onClick={() => {
                        const fallbackFill = theme === 'dark' ? '#34221E' : '#FDECE8';
                        if (fp.id === 'soft') {
                          onPatchSelected(
                            {
                              backgroundColor:
                                primary.backgroundColor === 'transparent' ? fallbackFill : primary.backgroundColor,
                              fillStyle: 'solid',
                              fillOpacity: 48,
                            },
                            'Soft Wash Fill'
                          );
                        } else if (fp.id === 'hachure' || fp.id === 'cross-hatch') {
                          onPatchSelected(
                            {
                              backgroundColor:
                                primary.backgroundColor === 'transparent' ? fallbackFill : primary.backgroundColor,
                              fillStyle: fp.id as FillStyle,
                              fillOpacity: 100,
                            },
                            `Set ${fp.label} Fill`
                          );
                        } else {
                          onPatchSelected(
                            {
                              backgroundColor:
                                primary.backgroundColor === 'transparent' ? fallbackFill : primary.backgroundColor,
                              fillStyle: 'solid',
                              fillOpacity: 100,
                            },
                            'Solid Fill'
                          );
                        }
                      }}
                      className={`h-7.5 rounded-[8px] border text-[11px] font-semibold cursor-pointer ${
                        currentFillPattern === fp.id
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {fp.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-1">
                  {(
                    [
                      { id: 'solid', label: 'Solid' },
                      { id: 'soft', label: 'Tint' },
                      { id: 'hachure', label: 'Hatch' },
                      { id: 'cross-hatch', label: 'Cross' },
                      { id: 'none', label: 'None' },
                    ] as const
                  ).map((fp) => (
                    <button
                      key={fp.id}
                      type="button"
                      onClick={() => {
                        if (fp.id === 'none') {
                          onPatchSelected({ backgroundColor: 'transparent' }, 'Remove Fill');
                        } else if (fp.id === 'soft') {
                          onPatchSelected(
                            {
                              backgroundColor:
                                primary.backgroundColor === 'transparent' ? '#EEF2FF' : primary.backgroundColor,
                              fillStyle: 'solid',
                              fillOpacity: 55,
                            },
                            'Soft Tint Fill'
                          );
                        } else if (fp.id === 'hachure' || fp.id === 'cross-hatch') {
                          onPatchSelected(
                            {
                              backgroundColor:
                                primary.backgroundColor === 'transparent' ? '#EEF2FF' : primary.backgroundColor,
                              fillStyle: fp.id as FillStyle,
                              fillOpacity: 100,
                            },
                            `Set ${fp.label} Fill`
                          );
                        } else {
                          onPatchSelected(
                            {
                              backgroundColor:
                                primary.backgroundColor === 'transparent' ? '#EEF2FF' : primary.backgroundColor,
                              fillStyle: 'solid',
                              fillOpacity: 100,
                            },
                            'Solid Fill'
                          );
                        }
                      }}
                      className={`h-7 rounded-[8px] border text-[11px] font-semibold cursor-pointer ${
                        currentFillPattern === fp.id
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {fp.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Stroke Width & Dash */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Stroke
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {STROKE_WIDTH_PRESETS.map((sw) => (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => onPatchSelected({ strokeWidth: sw.width }, 'Change Stroke Width')}
                      className={`h-7 rounded-[8px] border text-[11px] font-semibold cursor-pointer ${
                        Math.abs((primary.strokeWidth || 2) - sw.width) < 0.6
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      {sw.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Dash
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['solid', 'dashed', 'dotted'] as StrokeStyle[]).map((ds) => (
                    <button
                      key={ds}
                      type="button"
                      onClick={() => onPatchSelected({ strokeStyle: ds }, 'Change Dash')}
                      className={`h-7 rounded-[8px] border text-[11px] font-semibold cursor-pointer ${
                        (primary.strokeStyle || 'solid') === ds
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      {ds === 'solid' ? '—' : ds === 'dashed' ? '--' : '···'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Corners + Render Mode (Vector vs Sketch) */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Corners
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {CORNER_RADIUS_PRESETS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        onPatchSelected(
                          { borderRadius: c.radius, roundness: c.radius > 0 },
                          `Set ${c.label} Corners`
                        )
                      }
                      className={`h-7 rounded-[8px] border text-[11px] font-semibold cursor-pointer ${
                        currentCorners === c.id
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  {isSketch ? 'Stroke Feel' : 'Line Feel'}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 0 as RoughnessLevel, label: 'Clean' },
                      { id: 1 as RoughnessLevel, label: 'Artist' },
                      { id: 2 as RoughnessLevel, label: isSketch ? 'Express' : 'Expr' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onPatchSelected({ roughness: mode.id }, `Set ${mode.label} Feel`)}
                      className={`h-7 rounded-[8px] border text-[11px] font-semibold cursor-pointer ${
                        (primary.roughness ?? 0) === mode.id
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Shadow */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Shadow
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['none', 'subtle', 'lifted'] as const).map((sh) => (
                  <button
                    key={sh}
                    type="button"
                    onClick={() => onPatchSelected({ shadow: sh }, `Set ${sh} Shadow`)}
                    className={`h-7 rounded-[8px] border text-[11px] font-semibold capitalize cursor-pointer ${
                      (primary.shadow || 'none') === sh
                        ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                    }`}
                  >
                    {sh}
                  </button>
                ))}
              </div>
            </div>

            {/* Opacity Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Opacity
                </span>
                <span className="text-[11px] font-mono-tabular tabular-nums text-[var(--velum-ink-secondary)]">
                  {primary.opacity ?? 100}%
                </span>
              </div>
              <input
                type="range"
                aria-label="Opacity"
                min={10}
                max={100}
                step={5}
                value={primary.opacity ?? 100}
                onChange={(e) => onPatchSelected({ opacity: Number(e.target.value) }, 'Change Opacity')}
                className="velum-slider w-full"
              />
            </div>

            {creativeProMode ? (
              <ProCreativeInspectorTabs
                selectedElements={selectedElements}
                onPatchSelected={onPatchSelected}
                onBooleanOp={onBooleanOp}
                isNodeEditing={isNodeEditing}
                onToggleNodeEditing={onToggleNodeEditing}
                onOpenBrandGraph={onOpenBrandGraph}
                onOpenMotionTimeline={onOpenMotionTimeline}
              />
            ) : onToggleCreativeProMode ? (
              <button
                type="button"
                data-testid="enable-pro-stack-btn"
                onClick={onToggleCreativeProMode}
                className="w-full h-8 px-2.5 rounded-[8px] border border-dashed border-[var(--velum-border-strong)] hover:border-[var(--velum-accent)] text-[11px] font-semibold text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer transition-colors"
              >
                Unlock Pro Stack (Vectors, Blend, LUTs, Masks)
              </button>
            ) : null}
          </>
        )}

        {/* === MODE 3: SHAPE(S) SELECTED — TEXT TAB === */}
        {primary && !isConnectorOnly && activeTab === 'text' && (
          <>
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Font Family
              </div>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 2 as FontFamilyId, label: 'Sans', fontCss: '"Inter", sans-serif' },
                    { id: 7 as FontFamilyId, label: 'Friendly', fontCss: '"Plus Jakarta Sans", sans-serif' },
                    { id: 5 as FontFamilyId, label: 'Hand', fontCss: '"Caveat", cursive' },
                    { id: 3 as FontFamilyId, label: 'Mono', fontCss: '"JetBrains Mono", monospace' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    data-testid={`inspector-font-${f.label.toLowerCase()}`}
                    onClick={() => onPatchSelected({ fontFamily: f.id }, `Set ${f.label} Font`)}
                    style={{ fontFamily: f.fontCss }}
                    className={`h-8 rounded-[8px] border text-[12px] font-semibold cursor-pointer ${
                      (primary.fontFamily ?? 2) === f.id
                        ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* S / M / L / XL Size Chips + Precise Stepper */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Size
                </span>
                <div className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 px-1 py-0.5">
                  <button
                    type="button"
                    data-testid="inspector-size-dec"
                    aria-label="Decrease font size"
                    onClick={() =>
                      onPatchSelected(
                        { fontSize: Math.max(12, Math.round((primary.fontSize || 15) - 2)) },
                        'Decrease Font Size'
                      )
                    }
                    className="w-5 h-5 rounded-[6px] hover:bg-[var(--velum-surface)] text-[12px] font-bold flex items-center justify-center cursor-pointer"
                  >
                    −
                  </button>
                  <span className="text-[11px] font-mono-tabular font-semibold min-w-[30px] text-center">
                    {Math.round(primary.fontSize || (primary.type === 'text' ? 20 : 15))}px
                  </span>
                  <button
                    type="button"
                    data-testid="inspector-size-inc"
                    aria-label="Increase font size"
                    onClick={() =>
                      onPatchSelected(
                        { fontSize: Math.min(64, Math.round((primary.fontSize || 15) + 2)) },
                        'Increase Font Size'
                      )
                    }
                    className="w-5 h-5 rounded-[6px] hover:bg-[var(--velum-surface)] text-[12px] font-bold flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {TEXT_SIZE_CHIPS.map((sz) => {
                  const active = Math.abs((primary.fontSize || 15) - sz.size) <= 2;
                  return (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => onPatchSelected({ fontSize: sz.size }, `Set Text Size ${sz.id}`)}
                      className={`h-8 rounded-[8px] border text-[12px] font-bold cursor-pointer ${
                        active
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      {sz.id}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bold, Italic & Rich Inline Markers */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Style &amp; Lists
              </div>
              <div className="grid grid-cols-5 gap-1">
                <button
                  type="button"
                  data-testid="inspector-bold-btn"
                  title="Bold"
                  onClick={() =>
                    onPatchSelected(
                      { fontWeight: primary.fontWeight === 'bold' ? 'normal' : 'bold' },
                      'Toggle Bold'
                    )
                  }
                  className={`h-8 rounded-[8px] border text-[12px] font-bold cursor-pointer ${
                    primary.fontWeight === 'bold'
                      ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                      : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                  }`}
                >
                  B
                </button>
                <button
                  type="button"
                  data-testid="inspector-italic-btn"
                  title="Italic"
                  onClick={() =>
                    onPatchSelected(
                      { fontStyle: primary.fontStyle === 'italic' ? 'normal' : 'italic' },
                      'Toggle Italic'
                    )
                  }
                  className={`h-8 rounded-[8px] border text-[12px] italic font-semibold cursor-pointer ${
                    primary.fontStyle === 'italic'
                      ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                      : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                  }`}
                >
                  I
                </button>
                <button
                  type="button"
                  data-testid="inspector-underline-btn"
                  title="Underline"
                  onClick={() => onApplyInlineFormat?.('underline')}
                  className="h-8 rounded-[8px] border border-[var(--velum-border)] text-[12px] underline font-semibold text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  U
                </button>
                <button
                  type="button"
                  data-testid="inspector-strike-btn"
                  title="Strikethrough"
                  onClick={() => onApplyInlineFormat?.('strike')}
                  className="h-8 rounded-[8px] border border-[var(--velum-border)] text-[12px] line-through font-semibold text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  S
                </button>
                <button
                  type="button"
                  data-testid="inspector-code-btn"
                  title="Inline Code"
                  onClick={() => onApplyInlineFormat?.('code')}
                  className="h-8 rounded-[8px] border border-[var(--velum-border)] text-[11px] font-mono-tabular font-semibold text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  {'</>'}
                </button>
              </div>
              {onToggleListPrefix && (
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => onToggleListPrefix('bullet')}
                    className="h-7 rounded-[8px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-semibold text-[var(--velum-ink-secondary)] cursor-pointer"
                  >
                    • Bullet
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleListPrefix('numbered')}
                    className="h-7 rounded-[8px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-semibold text-[var(--velum-ink-secondary)] cursor-pointer"
                  >
                    1. List
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleListPrefix('checkbox')}
                    className="h-7 rounded-[8px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-semibold text-[var(--velum-ink-secondary)] cursor-pointer"
                  >
                    ☑ Check
                  </button>
                </div>
              )}
            </div>

            {/* Highlight Pill Swatches */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Text Highlight Pill
              </div>
              <div className="grid grid-cols-6 gap-1">
                {TEXT_HIGHLIGHT_SWATCHES.map((sw) => {
                  const active = (primary.textHighlightColor || 'transparent') === sw.color;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      title={sw.label}
                      aria-label={`Text highlight ${sw.label}`}
                      onClick={() =>
                        onPatchSelected({ textHighlightColor: sw.color }, `Highlight ${sw.label}`)
                      }
                      className={`h-6 rounded-[6px] border cursor-pointer ${
                        active
                          ? 'ring-2 ring-[var(--velum-accent)] border-transparent'
                          : 'border-black/15 dark:border-white/20'
                      }`}
                      style={{
                        background:
                          sw.color === 'transparent'
                            ? 'repeating-conic-gradient(#cbd5e1 0% 25%, #ffffff 0% 50%) 50% / 6px 6px'
                            : sw.color,
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Alignment H & V */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Align H
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['left', 'center', 'right'] as const).map((al) => (
                    <button
                      key={al}
                      type="button"
                      onClick={() => onPatchSelected({ textAlign: al }, `Align Text ${al}`)}
                      className={`h-7 rounded-[8px] border text-[11px] font-semibold uppercase cursor-pointer ${
                        (primary.textAlign || 'center') === al
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      {al[0]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Align V
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['top', 'middle', 'bottom'] as const).map((va) => (
                    <button
                      key={va}
                      type="button"
                      onClick={() => onPatchSelected({ verticalAlign: va }, `Vertical Align ${va}`)}
                      className={`h-7 rounded-[8px] border text-[11px] font-semibold uppercase cursor-pointer ${
                        (primary.verticalAlign || 'middle') === va
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      {va[0]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Tech Subtitle, C4 Description & Health Status */}
            {primary.type === 'rectangle' && (
              <div className="space-y-2.5">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                    Subtitle / Tech Tag
                  </div>
                  <input
                    type="text"
                    value={primary.subtitle || ''}
                    onChange={(e) => onPatchSelected({ subtitle: e.target.value }, 'Edit Subtitle')}
                    placeholder="e.g., Go · gRPC · PostgreSQL"
                    className="w-full h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11.5px] font-mono text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                  />
                </div>

                {(primary.iconKey || primary.description !== undefined || primary.healthStatus !== undefined) && (
                  <>
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                        Description
                      </div>
                      <input
                        type="text"
                        value={primary.description || ''}
                        onChange={(e) => onPatchSelected({ description: e.target.value }, 'Edit C4 Description')}
                        placeholder="Concise service role..."
                        className="w-full h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                        Health Status
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {(['production', 'healthy', 'staging', 'degraded'] as const).map((hs) => (
                          <button
                            key={hs}
                            type="button"
                            onClick={() =>
                              onPatchSelected(
                                { healthStatus: primary.healthStatus === hs ? undefined : hs },
                                'Set Health Status'
                              )
                            }
                            className={`h-7 rounded-[8px] border text-[11px] font-semibold capitalize cursor-pointer ${
                              primary.healthStatus === hs
                                ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                                : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                            }`}
                          >
                            {hs === 'production' ? 'Prod' : hs}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {primary.shapeVariant === 'swimlane' && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                      Swimlane Actors (comma-separated)
                    </div>
                    <input
                      type="text"
                      value={(primary.swimlanes || ['Client', 'API Tier', 'Data Tier']).join(', ')}
                      onChange={(e) => {
                        const lanes = e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean);
                        if (lanes.length > 0) {
                          onPatchSelected({ swimlanes: lanes }, 'Edit Swimlanes');
                        }
                      }}
                      className="w-full h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                  </div>
                )}

                {primary.shapeVariant === 'sla-pill' && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                      SLA / Metric Text
                    </div>
                    <input
                      type="text"
                      value={primary.slaMetric || primary.text || ''}
                      onChange={(e) =>
                        onPatchSelected({ slaMetric: e.target.value, text: e.target.value }, 'Edit SLA Pill')
                      }
                      className="w-full h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11.5px] font-mono text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                  </div>
                )}

                {primary.shapeVariant === 'checklist-card' && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                      Task Priority
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['P0', 'P1', 'P2'] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => onPatchSelected({ priority: p }, `Set Priority ${p}`)}
                          className={`h-7 rounded-[8px] border text-[11px] font-bold cursor-pointer ${
                            (primary.priority || 'P1') === p
                              ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                              : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Sticky Note Author Badge */}
            {primary.type === 'sticky' && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Author Badge
                </div>
                <input
                  type="text"
                  value={primary.authorName || ''}
                  onChange={(e) => onPatchSelected({ authorName: e.target.value }, 'Edit Author')}
                  placeholder="e.g., Alex"
                  className="w-full h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                />
              </div>
            )}

            {/* Text Color 4x3 Dots */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Text Color
              </div>
              <div className="grid grid-cols-4 gap-2 px-0.5">
                {COLOR_DOT_STROKES.map(({ hex, label }) => {
                  const active = (primary.textColor || primary.strokeColor).toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        onPatchSelected(
                          primary.type === 'text' ? { textColor: hex, strokeColor: hex } : { textColor: hex },
                          'Change Text Color'
                        )
                      }
                      title={label}
                      aria-label={`Text color ${label}`}
                      className={`w-7 h-7 rounded-full mx-auto border border-black/10 transition-transform cursor-pointer ${
                        active ? 'ring-2 ring-offset-2 ring-[var(--velum-accent)] scale-110' : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* === MODE 3: SHAPE(S) SELECTED — ARRANGE TAB === */}
        {primary && !isConnectorOnly && activeTab === 'arrange' && (
          <>
            {selectionBounds && (
              <GeometryInspectorSection
                selectedElements={selectedElements}
                selectionBounds={selectionBounds}
                onCommitSinglePatch={(patch) => onPatchSelected(patch, 'Edit Geometry')}
                onCommitSingleGeometry={onCommitSingleGeometry}
                onCommitGroupMove={onCommitGroupMove}
                onCommitGroupResize={onCommitGroupResize}
                onCommitGroupRotate={onCommitGroupRotate}
                onFlip={onFlip}
                onTableAction={onTableAction}
              />
            )}

            {/* Layer Order */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Layer Order
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: 'front', label: 'Front' },
                    { id: 'forward', label: 'Up' },
                    { id: 'backward', label: 'Down' },
                    { id: 'back', label: 'Back' },
                  ] as const
                ).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onReorderLayer(l.id)}
                    className="h-7 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11px] font-semibold cursor-pointer"
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Align 6-way */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Align
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'left', label: 'Left' },
                    { id: 'center', label: 'Center H' },
                    { id: 'right', label: 'Right' },
                    { id: 'top', label: 'Top' },
                    { id: 'middle', label: 'Middle V' },
                    { id: 'bottom', label: 'Bottom' },
                  ] as const
                ).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onAlign(a.id)}
                    className="h-7 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11px] font-medium cursor-pointer"
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Distribute */}
            {selectedElements.length >= 3 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Distribute
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onDistribute('horizontal')}
                    className="h-7.5 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[11px] font-semibold cursor-pointer"
                  >
                    Distribute H
                  </button>
                  <button
                    type="button"
                    onClick={() => onDistribute('vertical')}
                    className="h-7.5 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[11px] font-semibold cursor-pointer"
                  >
                    Distribute V
                  </button>
                </div>
              </div>
            )}

            {/* Quick Object Actions */}
            <div className="pt-2 border-t border-[var(--velum-border)] grid grid-cols-2 gap-1.5">
              {selectedElements.length >= 2 && (
                <button
                  type="button"
                  onClick={onToggleGroup}
                  className="col-span-2 h-8 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[11.5px] font-semibold cursor-pointer"
                >
                  Group / Ungroup (⌘G)
                </button>
              )}
              <button
                type="button"
                onClick={() => onPatchSelected({ locked: !primary.locked }, 'Toggle Lock')}
                className="h-8 rounded-[8px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold cursor-pointer"
              >
                {primary.locked ? <IconLock size={13} /> : <IconUnlock size={13} />}
                <span>{primary.locked ? 'Unlock' : 'Lock'}</span>
              </button>
              <button
                type="button"
                onClick={onDuplicate}
                className="h-8 rounded-[8px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold cursor-pointer"
              >
                <IconCopy size={13} />
                <span>Duplicate</span>
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="col-span-2 h-8 rounded-[8px] border border-[var(--velum-danger)]/35 text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold cursor-pointer"
              >
                <IconTrash size={13} />
                <span>Delete Selection</span>
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
