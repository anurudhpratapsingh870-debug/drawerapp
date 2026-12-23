import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import {
  ExcalidrawElement,
  ArrowRouting,
  ArrowheadType,
  FontFamilyId,
  ScenePage,
  CameraBookmark,
} from '../types/excalidraw';
import {
  computeSelectionCategories,
  SelectionFilterKind,
} from '../utils/usabilityEngine';
import {
  WORKSHOP_SECTION_PALETTE,
  WORKSHOP_STICKY_PALETTE,
  WorkshopClusterCriterion,
  WorkshopSectionColorSpec,
  WorkshopStickyColorSpec,
} from '../utils/workspaceModeEngine';
import { isStickyElement } from '../utils/huddleEngine';
import type { SelectionAiActionKind } from '../utils/selectionAiEngine';
import {
  IconBranch,
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconEye,
  IconEyeOff,
  IconFlipHorizontal,
  IconFlipVertical,
  IconFlowPulse,
  IconFormatPainter,
  IconImage,
  IconLink,
  IconLock,
  IconSection,
  IconSpark,
  IconSwap,
  IconTrash,
  IconUnlock,
  IconUntangle,
} from './icons/VelumIcons';
import { CalqueAiDots } from './ui/VelumPrimitives';
import { playTactileSound } from '../utils/tactileSound';

interface SelectionQuickBarProps {
  selectedElements: ExcalidrawElement[];
  screenX: number;
  screenY: number;
  viewportWidth: number;
  minLeftOffset?: number;
  recognizedShapeLabel?: string | null;
  onConvertRecognizedShape?: () => void;
  onOpenColorStudio: (mode: 'stroke' | 'fill') => void;
  onCycleArrowRouting: (routing: ArrowRouting) => void;
  onCycleStartArrowhead?: (head: ArrowheadType) => void;
  onCycleEndArrowhead: (head: ArrowheadType) => void;
  onPatchConnectorCardinality?: (patch: { startArrowhead: ArrowheadType; endArrowhead: ArrowheadType; text?: string }) => void;
  onToggleAnimatedFlow: () => void;
  onSpawnMindmapChild: () => void;
  onFlip: (axis: 'horizontal' | 'vertical') => void;
  onDuplicate: () => void;
  onToggleLock: () => void;
  onCopyPNG: () => void;
  onDelete: () => void;
  onTableAction?: (action: 'addRow' | 'addCol' | 'removeRow' | 'removeCol') => void;
  onEditErdTable?: (elementId: string) => void;
  onBlastRadius?: (elementId: string) => void;
  formatPainterArmed?: boolean;
  onToggleFormatPainter?: () => void;
  onUntangleSelection?: () => void;
  onSwapSelectedPair?: () => void;
  onPreviewConnectorStyle?: (
    patch: { arrowRouting?: ArrowRouting; startArrowhead?: ArrowheadType; endArrowhead?: ArrowheadType } | null
  ) => void;
  onFilterSelection?: (kind: SelectionFilterKind) => void;
  onVoteElement?: (elementId: string, delta: number) => void;
  pages?: ScenePage[];
  bookmarks?: CameraBookmark[];
  onSetElementLinkTarget?: (
    elementId: string,
    target: ExcalidrawElement['linkTarget'] | undefined
  ) => void;
  onSetTextAlign?: (align: 'left' | 'center' | 'right') => void;
  onToggleBold?: () => void;
  onStepFontSize?: (delta: number) => void;
  onAlign?: (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  onDistribute?: (axis: 'horizontal' | 'vertical') => void;
  onMatchSize?: (axis: 'width' | 'height' | 'both') => void;
  onUniformSpacing?: (axis: 'horizontal' | 'vertical', gapPx?: number) => void;
  onSelectSimilar?: (criterion: 'type' | 'color' | 'fill') => void;
  onSwitchShapeType?: (
    target: 'rectangle' | 'pill' | 'diamond' | 'ellipse' | 'cylinder' | 'cloud' | 'sticky'
  ) => void;
  onBringToFront?: () => void;
  onSendToBack?: () => void;
  onToggleGroup?: () => void;
  workspaceMode?: 'sketch' | 'workshop' | 'pro';
  theme?: 'light' | 'dark';
  onAutoClusterStickies?: () => void;
  onClusterStickiesBy?: (criterion: WorkshopClusterCriterion) => void;
  onSummarizeWorkshop?: () => void;
  onTidyGrid?: () => void;
  onSelectStickyPalette?: (spec: WorkshopStickyColorSpec) => void;
  onSelectSectionPalette?: (spec: WorkshopSectionColorSpec) => void;
  onSetFontFamily?: (family: FontFamilyId) => void;
  onToggleStickySize?: () => void;
  onToggleStickyAuthor?: () => void;
  onWrapInSection?: () => void;
  onToggleSectionCollapsed?: (sectionId: string) => void;
  onCopySectionLink?: (sectionId: string) => void;
  onRebalanceMindMap?: (nodeId: string) => void;
  onToggleMindMapCollapse?: (nodeId: string) => void;
  hasMindMapChildren?: boolean;
  onChangeCodeLanguage?: (lang: NonNullable<ExcalidrawElement['codeLanguage']>) => void;
  onRichTableAction?: (
    action: 'sortAsc' | 'sortDesc' | 'exportCsv' | 'importCsv' | 'mergeHeader' | 'highlightCell' | 'boldHeader'
  ) => void;
  onSyncToIssueTracker?: () => void;
  onExportWireframeCode?: () => void;
  facilitatorMode?: boolean;
  onToggleFacilitatorLock?: () => void;
  onConvertStickiesToTable?: () => void;
  onConvertTableToStickies?: () => void;
  onAddKanbanCard?: (columnId: string) => void;
  onSetKanbanWipLimit?: (columnId: string, limit: number | undefined) => void;
  onOpenEstimationModal?: (tab?: 'poker' | 'rice') => void;
  onTimelineAction?: (timelineId: string, action: 'add-milestone' | 'toggle-scale') => void;
  onUpdateTableFilter?: (
    elementId: string,
    patch: { filterText?: string; filterColumn?: number; filterValue?: string; showSummary?: boolean }
  ) => void;
  votingActive?: boolean;
  votingBlindMode?: boolean;
  myVotesByElement?: Record<string, number>;
  onRunSelectionAiAction?: (action: SelectionAiActionKind) => Promise<void> | void;
  aiActionLoading?: SelectionAiActionKind | null;
  creativeProMode?: boolean;
  onBooleanOp?: (op: 'union' | 'subtract' | 'intersect' | 'exclude') => void;
  onOpenCoDirector?: () => void;
  onOpenMotionTimeline?: () => void;
  onEditBezierNodes?: () => void;
  isEditingBezier?: boolean;
  onJumpToPortalSource?: (sceneId: string) => void;
}

const ROUTING_OPTIONS: { id: ArrowRouting; label: string; path: string }[] = [
  { id: 'straight', label: 'Straight', path: 'M2.5 11.5L13.5 4.5' },
  { id: 'curved', label: 'Curved', path: 'M2.5 12C4.5 4 11.5 12 13.5 4' },
  { id: 'elbow', label: 'Elbow', path: 'M2.5 11.5H8V4.5H13.5' },
];

const ARROWHEAD_OPTIONS: { id: ArrowheadType; label: string }[] = [
  { id: 'arrow', label: 'Arrow' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'dot', label: 'Dot' },
  { id: 'one-mandatory', label: 'One mandatory (||)' },
  { id: 'one-optional', label: 'Zero or one (o|)' },
  { id: 'many-mandatory', label: 'One or many (|<)' },
  { id: 'many-optional', label: 'Zero or many (o<)' },
  { id: 'crowsfoot', label: "Crow's foot" },
  { id: 'bar', label: 'Bar (|)' },
  { id: null, label: 'None' },
];

function ArrowheadGlyph({ type }: { type: ArrowheadType }) {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 18 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1.5 7h13" />
      {type === 'arrow' && <path d="M10.2 3.5L14 7l-3.8 3.5" />}
      {type === 'triangle' && <path d="M9.8 3.8L14.5 7l-4.7 3.2V3.8z" fill="currentColor" />}
      {type === 'diamond' && <path d="M10 7l2.5-2.6L15 7l-2.5 2.6L10 7z" fill="currentColor" />}
      {type === 'dot' && <circle cx="13.5" cy="7" r="2.2" fill="currentColor" />}
      {type === 'one-mandatory' && (
        <>
          <path d="M11.5 3.4v7.2" />
          <path d="M14.3 3.4v7.2" />
        </>
      )}
      {type === 'one-optional' && (
        <>
          <circle cx="9.6" cy="7" r="2.1" fill="var(--velum-surface)" />
          <path d="M14.2 3.4v7.2" />
        </>
      )}
      {type === 'many-mandatory' && (
        <>
          <path d="M15.8 3.5L11.5 7L15.8 10.5" />
          <path d="M10 3.4v7.2" />
        </>
      )}
      {type === 'many-optional' && (
        <>
          <path d="M15.8 3.5L11.5 7L15.8 10.5" />
          <circle cx="8.6" cy="7" r="2.1" fill="var(--velum-surface)" />
        </>
      )}
      {type === 'crowsfoot' && (
        <>
          <path d="M15.5 3.5L11 7L15.5 10.5" />
          <path d="M11 4v6" />
        </>
      )}
      {type === 'bar' && <path d="M14 3.2v7.6" />}
    </svg>
  );
}

export function SelectionQuickBar({
  selectedElements,
  screenX,
  screenY,
  viewportWidth,
  minLeftOffset = 16,
  recognizedShapeLabel,
  onConvertRecognizedShape,
  onOpenColorStudio,
  onCycleArrowRouting,
  onCycleStartArrowhead,
  onCycleEndArrowhead,
  onPatchConnectorCardinality,
  onToggleAnimatedFlow,
  onSpawnMindmapChild,
  onFlip,
  onDuplicate,
  onToggleLock,
  onCopyPNG,
  onDelete,
  onTableAction,
  onEditErdTable,
  onBlastRadius,
  formatPainterArmed,
  onToggleFormatPainter,
  onUntangleSelection,
  onSwapSelectedPair,
  onPreviewConnectorStyle,
  onFilterSelection,
  onVoteElement,
  pages = [],
  bookmarks = [],
  onSetElementLinkTarget,
  onSetTextAlign,
  onToggleBold,
  onStepFontSize,
  onAlign,
  onDistribute,
  onMatchSize,
  onUniformSpacing,
  onSelectSimilar,
  onSwitchShapeType,
  onBringToFront,
  onSendToBack,
  onToggleGroup,
  workspaceMode,
  theme = 'light',
  onAutoClusterStickies,
  onClusterStickiesBy,
  onSummarizeWorkshop,
  onTidyGrid,
  onSelectStickyPalette,
  onSelectSectionPalette,
  onSetFontFamily,
  onToggleStickySize,
  onToggleStickyAuthor,
  onWrapInSection,
  onToggleSectionCollapsed,
  onCopySectionLink,
  onRebalanceMindMap,
  onToggleMindMapCollapse,
  hasMindMapChildren,
  onChangeCodeLanguage,
  onRichTableAction,
  onSyncToIssueTracker,
  onExportWireframeCode,
  facilitatorMode = false,
  onToggleFacilitatorLock,
  onConvertStickiesToTable,
  onConvertTableToStickies,
  onAddKanbanCard,
  onSetKanbanWipLimit,
  onOpenEstimationModal,
  onTimelineAction,
  onUpdateTableFilter,
  votingActive = false,
  votingBlindMode = false,
  myVotesByElement,
  onRunSelectionAiAction,
  aiActionLoading = null,
  creativeProMode = false,
  onBooleanOp,
  onOpenCoDirector,
  onOpenMotionTimeline,
  onEditBezierNodes,
  isEditingBezier = false,
  onJumpToPortalSource,
}: SelectionQuickBarProps) {
  const [openMenu, setOpenMenu] = useState<'routing' | 'startArrowhead' | 'arrowhead' | 'link' | 'shape' | 'text' | 'align' | 'order' | 'wsColor' | 'wsOrganize' | 'wsTable' | 'ai' | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState(520);

  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setMeasuredWidth(Math.ceil(w));
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [selectedElements.length, selectedElements[0]?.id, viewportWidth]);

  useEffect(() => {
    setOpenMenu(null);
    onPreviewConnectorStyle?.(null);
  }, [selectedElements[0]?.id, selectedElements.length, onPreviewConnectorStyle]);

  useEffect(() => {
    if (!openMenu) {
      onPreviewConnectorStyle?.(null);
      return;
    }
    const onPointerDown = (e: PointerEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        onPreviewConnectorStyle?.(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpenMenu(null);
        onPreviewConnectorStyle?.(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [openMenu, onPreviewConnectorStyle]);

  if (selectedElements.length === 0) return null;

  const primary = selectedElements[0];
  const isConnector = primary.type === 'arrow' || primary.type === 'line';
  const isTable = primary.type === 'table';
  const allImages = selectedElements.every((el) => el.type === 'image');
  const allPlainText = selectedElements.every((el) => el.type === 'text');
  const showStrokeWell = !allImages || selectedElements.some((el) => el.imageMask === 'frame');
  const showFillWell = !isConnector && !allImages && !allPlainText;
  const showTextAlignControls = Boolean(onSetTextAlign) && (allPlainText || isStickyElement(primary));
  const isLocked = Boolean(primary.locked);
  const currentRouting: ArrowRouting = primary.arrowRouting || 'straight';
  const currentStartHead: ArrowheadType = primary.startArrowhead ?? null;
  const currentHead: ArrowheadType = primary.endArrowhead ?? 'arrow';

  const showTextStyleControls = !allImages && primary.type !== 'frame';
  const showAlignDistribute = selectedElements.length >= 2 && Boolean(onAlign);
  const isGrouped = selectedElements.some((el) => el.groupIds && el.groupIds.length > 0);
  const showGroupToggle = Boolean(onToggleGroup) && (selectedElements.length >= 2 || isGrouped);

  const isMobile = viewportWidth < 640;
  const minTopY = isMobile ? 16 : 12;
  const maxTopY =
    isMobile && typeof window !== 'undefined'
      ? Math.max(minTopY, window.innerHeight - 196)
      : Infinity;
  const effectiveMaxSpan = Math.max(240, viewportWidth - minLeftOffset - 24);
  const halfBarAllowance = isMobile
    ? viewportWidth / 2
    : Math.min(measuredWidth, effectiveMaxSpan) / 2;
  const minCenterX = isMobile ? viewportWidth / 2 : minLeftOffset + halfBarAllowance + 8;
  const maxCenterX = isMobile ? viewportWidth / 2 : Math.max(minCenterX, viewportWidth - halfBarAllowance - 16);
  const clampedX = Math.max(minCenterX, Math.min(maxCenterX, screenX));
  const clampedY = Math.max(minTopY, Math.min(maxTopY, screenY));

  const activeRoutingOption = ROUTING_OPTIONS.find((r) => r.id === currentRouting) || ROUTING_OPTIONS[0];
  const activeStartHeadOption = ARROWHEAD_OPTIONS.find((h) => h.id === currentStartHead) || ARROWHEAD_OPTIONS[ARROWHEAD_OPTIONS.length - 1];
  const activeHeadOption = ARROWHEAD_OPTIONS.find((h) => h.id === currentHead) || ARROWHEAD_OPTIONS[0];
  const categorySummary =
    selectedElements.length >= 2 ? computeSelectionCategories(selectedElements) : null;

  const canConnectMultiple =
    selectedElements.filter((el) => el.type !== 'arrow' && el.type !== 'line' && el.type !== 'freedraw')
      .length >= 2;

  const renderAiMenuButton = () => {
    if (!onRunSelectionAiAction) return null;
    const isBusy = Boolean(aiActionLoading);
    const items: Array<{ id: SelectionAiActionKind; label: string; hint: string; show?: boolean }> = [
      { id: 'clarify', label: 'Clarify & Tighten Copy', hint: 'Clean labels & specs', show: true },
      { id: 'expand', label: 'Expand Connected Siblings', hint: 'Add 2 linked steps', show: true },
      { id: 'connect', label: 'Wire & Label Connectors', hint: 'Bind selected nodes', show: canConnectMultiple },
      { id: 'summarize', label: 'Synthesize Summary Card', hint: 'Drop takeaway card', show: true },
      { id: 'promote-plan', label: 'Promote → Plan Tasks', hint: 'Create roadmap items', show: true },
    ];
    return (
      <div className="relative shrink-0">
        <button
          type="button"
          data-testid="quickbar-ai-actions-btn"
          aria-haspopup="true"
          aria-expanded={openMenu === 'ai'}
          disabled={isBusy}
          title="Inline AI Actions on Selection"
          onClick={() => {
            playTactileSound('pop');
            setOpenMenu((m) => (m === 'ai' ? null : 'ai'));
          }}
          className={`h-7.5 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1.5 oc-btn-push cursor-pointer whitespace-nowrap disabled:opacity-60 ${
            openMenu === 'ai'
              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
              : 'bg-[var(--velum-accent-soft)]/70 text-[var(--velum-accent-ink)] hover:bg-[var(--velum-accent-soft)]'
          }`}
        >
          <IconSpark size={13} />
          <span>AI</span>
          {isBusy && <CalqueAiDots className="text-[var(--velum-accent-ink)]" />}
          <IconChevronDown size={10} className="opacity-70" />
        </button>
        {openMenu === 'ai' && (
          <div
            data-testid="quickbar-ai-menu"
            data-side="bottom"
            className="absolute top-10 right-0 z-50 w-56 !rounded-[18px] oc-floating-paper oc-popover-panel p-1.5 space-y-0.5 text-left"
          >
            <div className="px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              AI Selection Actions
            </div>
            {items
              .filter((it) => it.show !== false)
              .map((it) => (
                <button
                  key={it.id}
                  type="button"
                  data-testid={`quickbar-ai-${it.id}`}
                  onClick={() => {
                    playTactileSound('click');
                    setOpenMenu(null);
                    void onRunSelectionAiAction(it.id);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[10px] text-left hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent-ink)] transition-colors cursor-pointer"
                >
                  <div className="text-[12px] font-medium text-[var(--velum-ink)]">{it.label}</div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)]">{it.hint}</div>
                </button>
              ))}
          </div>
        )}
      </div>
    );
  };

  if (workspaceMode === 'workshop') {
    const selectedStickies = selectedElements.filter((e) => isStickyElement(e));
    const hasSticky = selectedStickies.length > 0;
    const hasMultipleStickies = selectedStickies.length >= 2;
    const isSingleSection = selectedElements.length === 1 && primary.type === 'frame';
    const isKanbanColumn = isSingleSection && primary.shapeVariant === 'kanban-column';
    const isTimelineWidget = selectedElements.length === 1 && primary.shapeVariant === 'timeline-roadmap';
    const showWrapSection = selectedElements.length >= 2 || (selectedElements.length === 1 && !isSingleSection);
    const isWideSticky =
      hasSticky && Math.abs(primary.width) > Math.abs(primary.height) * 1.28;
    const isAuthorHidden = selectedStickies.some((e) => e.hideAuthor);
    const isMindMapNode = selectedElements.length === 1 && (Boolean(primary.mindmapParentId) || Boolean(hasMindMapChildren));
    const isCodeBlock = selectedElements.length === 1 && primary.shapeVariant === 'code-block';
    const hasWireframeSelection = selectedElements.some(
      (el) =>
        Boolean(el.shapeVariant?.startsWith('wire-')) ||
        el.frameStyle === 'device' ||
        el.frameStyle === 'artboard'
    );
    const singleVoteCount =
      selectedElements.length === 1
        ? votingBlindMode
          ? myVotesByElement?.[primary.id] ?? 0
          : primary.voteDots?.length ?? primary.votes ?? 0
        : 0;

    return (
      <div
        ref={barRef}
        data-testid="selection-quick-bar"
        role="toolbar"
        aria-label="Workshop selection actions"
        className="absolute z-40 -translate-x-1/2 flex flex-col items-center gap-1 select-none max-w-[calc(100%-1rem)]"
        style={{ left: `${clampedX}px`, top: `${clampedY}px` }}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => {
          const tag = (e.target as HTMLElement)?.tagName;
          if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'OPTION') {
            e.preventDefault();
          }
        }}
      >
        <div className="oc-floating-paper !rounded-full flex items-center gap-0.5 px-2 py-1 text-[var(--velum-ink)]">
          {selectedElements.length >= 2 && (
            <>
              <span
                data-testid="quickbar-selection-count"
                className="px-2 text-[11px] font-mono-tabular font-semibold text-[var(--velum-accent)] whitespace-nowrap"
              >
                {selectedElements.length} items selected
              </span>
              <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />
            </>
          )}
          {/* 1. FigJam-style Instant Pastel Swatch Popover (Stickies / Sections) or Color Studio */}
          <div className="relative">
            <button
              type="button"
              data-testid="quickbar-fill-btn"
              aria-haspopup="true"
              aria-expanded={openMenu === 'wsColor'}
              onClick={() => {
                if ((hasSticky && onSelectStickyPalette) || (isSingleSection && onSelectSectionPalette)) {
                  setOpenMenu((m) => (m === 'wsColor' ? null : 'wsColor'));
                } else {
                  onOpenColorStudio(isConnector || allPlainText ? 'stroke' : 'fill');
                }
              }}
              title={isSingleSection ? 'Section Color' : 'Sticky & Fill Color'}
              aria-label="Color"
              className={`h-8 px-2 rounded-full flex items-center gap-1 transition-colors cursor-pointer ${
                openMenu === 'wsColor'
                  ? 'bg-[var(--velum-accent-soft)]'
                  : 'hover:bg-[var(--velum-surface-muted)]'
              }`}
            >
              <span
                className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25 ring-1 ring-[var(--velum-border-strong)]"
                style={{
                  background:
                    isConnector || allPlainText
                      ? primary.strokeColor
                      : primary.backgroundColor === 'transparent'
                      ? primary.strokeColor
                      : primary.backgroundColor,
                }}
              />
              {(hasSticky || isSingleSection) && (
                <IconChevronDown size={11} className="text-[var(--velum-ink-muted)]" />
              )}
            </button>
            {openMenu === 'wsColor' && (
              <div
                data-testid="quickbar-ws-color-popover"
                className="oc-floating-paper oc-popover-panel !rounded-[18px] absolute top-11 left-0 z-50 w-[208px] p-3 space-y-2 text-left"
              >
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    {isSingleSection ? 'Section Tint' : 'Sticky Swatches'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenColorStudio('fill');
                    }}
                    className="text-[11px] font-medium text-[var(--velum-accent)] hover:underline cursor-pointer"
                  >
                    Custom
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {isSingleSection && onSelectSectionPalette
                    ? WORKSHOP_SECTION_PALETTE.map((spec) => {
                        const swatchFill = theme === 'dark' ? spec.darkBorder : spec.lightBorder;
                        return (
                          <button
                            key={spec.id}
                            type="button"
                            title={spec.label}
                            data-testid={`quickbar-section-color-${spec.id}`}
                            onClick={() => {
                              onSelectSectionPalette(spec);
                              setOpenMenu(null);
                            }}
                            className="w-6 h-6 rounded-full border border-black/15 dark:border-white/20 hover:scale-110 transition-transform cursor-pointer"
                            style={{ backgroundColor: swatchFill }}
                          />
                        );
                      })
                    : WORKSHOP_STICKY_PALETTE.map((spec) => {
                        const swatchFill = theme === 'dark' ? spec.darkBg : spec.lightBg;
                        const active =
                          primary.backgroundColor?.toLowerCase() === swatchFill.toLowerCase();
                        return (
                          <button
                            key={spec.id}
                            type="button"
                            title={spec.label}
                            data-testid={`quickbar-sticky-color-${spec.id}`}
                            onClick={() => {
                              onSelectStickyPalette?.(spec);
                              setOpenMenu(null);
                            }}
                            className={`w-6 h-6 rounded-full border transition-transform hover:scale-110 cursor-pointer flex items-center justify-center ${
                              active
                                ? 'ring-2 ring-[var(--velum-accent)] border-white'
                                : 'border-black/15 dark:border-white/20'
                            }`}
                            style={{ backgroundColor: swatchFill }}
                          >
                            {active && <IconCheck size={11} className="text-[var(--velum-ink)]" />}
                          </button>
                        );
                      })}
                </div>
              </div>
            )}
          </div>

          {/* 2. Font / Text Size / Font Family */}
          {!isSingleSection && (
            <div className="relative">
              <button
                type="button"
                data-testid="quickbar-text-style-btn"
                aria-haspopup="true"
                aria-expanded={openMenu === 'text'}
                title="Font Family, Size & Formatting"
                aria-label="Font and Text Size"
                onClick={() => setOpenMenu((m) => (m === 'text' ? null : 'text'))}
                className={`w-8 h-8 rounded-full text-[12px] font-semibold flex items-center justify-center transition-colors cursor-pointer ${
                  openMenu === 'text'
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                <span>Aa</span>
              </button>
              {openMenu === 'text' && (
                <div
                  data-testid="quickbar-text-style-popover"
                  className="oc-floating-paper oc-popover-panel !rounded-[18px] absolute top-11 left-1/2 -translate-x-1/2 z-50 w-52 p-2.5 space-y-2 text-left"
                >
                  {onSetFontFamily && (
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 2 as FontFamilyId, label: 'Simple' },
                          { id: 1 as FontFamilyId, label: 'Hand' },
                          { id: 3 as FontFamilyId, label: 'Code' },
                        ]
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          data-testid={`quickbar-font-${f.label.toLowerCase()}`}
                          onClick={() => onSetFontFamily(f.id)}
                          className={`h-7 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                            (primary.fontFamily || 2) === f.id
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-[var(--velum-border)]">
                    {onStepFontSize && (
                      <div className="inline-flex items-center rounded-full bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] px-0.5">
                        <button
                          type="button"
                          onClick={() => onStepFontSize(-2)}
                          aria-label="Decrease font size"
                          className="w-6 h-6 rounded-full hover:bg-[var(--velum-surface)] text-xs font-bold cursor-pointer"
                        >
                          −
                        </button>
                        <span className="px-1.5 text-[11px] font-mono-tabular font-semibold">
                          {Math.round(primary.fontSize || 15)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onStepFontSize(2)}
                          aria-label="Increase font size"
                          className="w-6 h-6 rounded-full hover:bg-[var(--velum-surface)] text-xs font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    )}
                    {onToggleBold && (
                      <button
                        type="button"
                        onClick={onToggleBold}
                        aria-pressed={primary.fontWeight === 'bold'}
                        className={`h-6.5 px-2.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                          primary.fontWeight === 'bold'
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                            : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                        }`}
                      >
                        B
                      </button>
                    )}
                  </div>
                  {onSetTextAlign && (
                    <div className="grid grid-cols-3 gap-1 pt-1.5 border-t border-[var(--velum-border)]">
                      {(['left', 'center', 'right'] as const).map((al) => (
                        <button
                          key={al}
                          type="button"
                          onClick={() => onSetTextAlign(al)}
                          className={`h-6.5 rounded-full text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                            (primary.textAlign || 'center') === al
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          {al}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 2b. Sticky Square <-> Wide Toggle & Author Signature Toggle */}
          {hasSticky && onToggleStickySize && (
            <button
              type="button"
              data-testid="quickbar-sticky-size-btn"
              onClick={onToggleStickySize}
              title={isWideSticky ? 'Switch to Square Sticky' : 'Switch to Wide Sticky'}
              className="h-8 px-2.5 rounded-full text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer whitespace-nowrap"
            >
              {isWideSticky ? 'Wide' : 'Square'}
            </button>
          )}
          {hasSticky && onToggleStickyAuthor && (
            <button
              type="button"
              data-testid="quickbar-sticky-author-btn"
              onClick={onToggleStickyAuthor}
              aria-pressed={!isAuthorHidden}
              title={isAuthorHidden ? 'Show Author Signature' : 'Hide Author Signature'}
              className={`h-8 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                !isAuthorHidden
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)]'
              }`}
            >
              @
            </button>
          )}

          {/* 3. Section Hide / Reveal & Copy Section Link */}
          {isSingleSection && onToggleSectionCollapsed && (
            <button
              type="button"
              data-testid="quickbar-section-hide-btn"
              onClick={() => onToggleSectionCollapsed(primary.id)}
              title={primary.sectionCollapsed ? 'Reveal section contents' : 'Hide section contents'}
              className={`h-8 px-2.5 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                primary.sectionCollapsed
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {primary.sectionCollapsed ? <IconEye size={14} /> : <IconEyeOff size={14} />}
              <span>{primary.sectionCollapsed ? 'Reveal' : 'Hide'}</span>
            </button>
          )}
          {isSingleSection && onCopySectionLink && (
            <button
              type="button"
              data-testid="quickbar-section-link-btn"
              onClick={() => onCopySectionLink(primary.id)}
              title="Copy direct link to this section"
              className="h-8 px-2.5 rounded-full text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer"
            >
              <IconLink size={13} />
              <span className="hidden sm:inline">Link</span>
            </button>
          )}
          {isKanbanColumn && onAddKanbanCard && (
            <button
              type="button"
              data-testid="quickbar-kanban-add-card"
              onClick={() => onAddKanbanCard(primary.id)}
              title="Add a new card stacked inside this Kanban column"
              className="h-7.5 px-2.5 rounded-full text-[11px] font-semibold bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:brightness-95 cursor-pointer whitespace-nowrap"
            >
              + Card
            </button>
          )}
          {isKanbanColumn && onSetKanbanWipLimit && (
            <label className="inline-flex items-center gap-1 px-1.5 text-[11px] font-semibold text-[var(--velum-ink-muted)]">
              <span>WIP</span>
              <select
                data-testid="quickbar-kanban-wip-select"
                aria-label="Kanban column WIP limit"
                value={primary.kanbanWipLimit ? String(primary.kanbanWipLimit) : ''}
                onChange={(e) =>
                  onSetKanbanWipLimit(
                    primary.id,
                    e.target.value ? Number(e.target.value) : undefined
                  )
                }
                className="h-7 px-2 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11px] font-mono-tabular text-[var(--velum-ink)] cursor-pointer"
              >
                <option value="">Off</option>
                {[1, 2, 3, 4, 5, 6, 8].map((n) => (
                  <option key={n} value={String(n)}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          )}
          {isTimelineWidget && onTimelineAction && (
            <>
              <button
                type="button"
                data-testid="quickbar-timeline-add-milestone"
                onClick={() => onTimelineAction(primary.id, 'add-milestone')}
                className="h-7.5 px-2.5 rounded-full text-[11px] font-semibold bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:brightness-95 cursor-pointer whitespace-nowrap"
              >
                + Milestone
              </button>
              <button
                type="button"
                data-testid="quickbar-timeline-scale-btn"
                onClick={() => onTimelineAction(primary.id, 'toggle-scale')}
                className="h-7.5 px-2.5 rounded-full text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer whitespace-nowrap"
              >
                {primary.timelineData?.scale === 'Weeks' ? 'Switch: Quarters' : 'Switch: Weeks'}
              </button>
            </>
          )}

          {/* Export Wireframe to Tailwind React Code */}
          {onExportWireframeCode && hasWireframeSelection && (
            <button
              type="button"
              data-testid="quickbar-export-code-btn"
              onClick={onExportWireframeCode}
              title="Export UI Wireframe to React + Tailwind Code"
              className="h-8 px-2.5 rounded-full text-[11px] font-semibold text-[var(--velum-accent)] bg-[var(--velum-accent-soft)] hover:brightness-95 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Export JSX</span>
            </button>
          )}
          {isCodeBlock && onChangeCodeLanguage && (
            <select
              data-testid="quickbar-code-lang-select"
              aria-label="Code block language"
              value={primary.codeLanguage || 'typescript'}
              onChange={(e) => onChangeCodeLanguage(e.target.value as NonNullable<ExcalidrawElement['codeLanguage']>)}
              className="h-7 px-2 rounded-full bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[11px] font-mono text-[var(--velum-ink)] cursor-pointer focus:outline-none"
            >
              <option value="typescript">TypeScript</option>
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
              <option value="sql">SQL</option>
              <option value="json">JSON</option>
              <option value="bash">Bash</option>
            </select>
          )}

          {/* 3b. Structured Mind Map Tree Controls */}
          {isMindMapNode && (
            <div className="flex items-center gap-0.5 px-0.5">
              <button
                type="button"
                data-testid="quickbar-mindmap-child-btn"
                onClick={onSpawnMindmapChild}
                title="Add Mind Map Child Node (Tab)"
                className="h-8 px-2.5 rounded-full text-[11px] font-medium text-[var(--velum-accent)] bg-[var(--velum-accent-soft)] hover:brightness-95 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <IconBranch size={13} />
                <span>+ Branch</span>
              </button>
              {onRebalanceMindMap && (
                <button
                  type="button"
                  data-testid="quickbar-mindmap-rebalance-btn"
                  onClick={() => onRebalanceMindMap(primary.id)}
                  title="Auto-balance Mind Map layout"
                  className="h-8 px-2.5 rounded-full text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer whitespace-nowrap"
                >
                  Rebalance
                </button>
              )}
              {hasMindMapChildren && onToggleMindMapCollapse && (
                <button
                  type="button"
                  data-testid="quickbar-mindmap-collapse-btn"
                  onClick={() => onToggleMindMapCollapse(primary.id)}
                  title={primary.mindmapCollapsed ? 'Expand sub-branches' : 'Collapse sub-branches'}
                  className="h-8 px-2.5 rounded-full text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer whitespace-nowrap"
                >
                  {primary.mindmapCollapsed ? 'Expand' : 'Collapse'}
                </button>
              )}
            </div>
          )}

          {/* 3c. Rich Table Actions (Rows/Cols, Sort, CSV Import/Export, Cell Styles, Merge) */}
          {isTable && onTableAction && (
            <div className="relative flex items-center gap-0.5">
              <button
                type="button"
                data-testid="quickbar-table-add-row"
                onClick={() => onTableAction('addRow')}
                className="h-7 px-2 rounded-full text-[11px] font-medium hover:bg-[var(--velum-surface-muted)] cursor-pointer whitespace-nowrap"
              >
                +Row
              </button>
              <button
                type="button"
                data-testid="quickbar-table-add-col"
                onClick={() => onTableAction('addCol')}
                className="h-7 px-2 rounded-full text-[11px] font-medium hover:bg-[var(--velum-surface-muted)] cursor-pointer whitespace-nowrap"
              >
                +Col
              </button>
              {onRichTableAction && (
                <>
                  <button
                    type="button"
                    data-testid="quickbar-table-menu-btn"
                    onClick={() => setOpenMenu((m) => (m === 'wsTable' ? null : 'wsTable'))}
                    className="h-7 px-2.5 rounded-full text-[11px] font-semibold text-[var(--velum-accent)] bg-[var(--velum-accent-soft)] cursor-pointer whitespace-nowrap"
                  >
                    Table Pro ▾
                  </button>
                  {openMenu === 'wsTable' && (
                    <div
                      data-testid="quickbar-table-menu"
                      className="oc-floating-paper oc-popover-panel !rounded-[18px] absolute top-11 left-0 z-50 w-60 p-2 space-y-1 text-left"
                    >
                      <div className="space-y-0.5">
                        <button type="button" data-testid="quickbar-table-sort-asc" onClick={() => { onRichTableAction('sortAsc'); setOpenMenu(null); }} className="w-full h-7.5 px-2.5 rounded-[10px] text-left text-[11.5px] hover:bg-[var(--velum-surface-muted)] cursor-pointer">Sort A → Z (Col 1)</button>
                        <button type="button" data-testid="quickbar-table-sort-desc" onClick={() => { onRichTableAction('sortDesc'); setOpenMenu(null); }} className="w-full h-7.5 px-2.5 rounded-[10px] text-left text-[11.5px] hover:bg-[var(--velum-surface-muted)] cursor-pointer">Sort Z → A (Col 1)</button>
                        <button type="button" data-testid="quickbar-table-highlight" onClick={() => { onRichTableAction('highlightCell'); setOpenMenu(null); }} className="w-full h-7.5 px-2.5 rounded-[10px] text-left text-[11.5px] hover:bg-[var(--velum-surface-muted)] cursor-pointer">Highlight Row 2</button>
                        <button type="button" data-testid="quickbar-table-merge" onClick={() => { onRichTableAction('mergeHeader'); setOpenMenu(null); }} className="w-full h-7.5 px-2.5 rounded-[10px] text-left text-[11.5px] hover:bg-[var(--velum-surface-muted)] cursor-pointer">Merge Top Cells</button>
                        <button type="button" data-testid="quickbar-table-import-csv" onClick={() => { onRichTableAction('importCsv'); setOpenMenu(null); }} className="w-full h-7.5 px-2.5 rounded-[10px] text-left text-[11.5px] hover:bg-[var(--velum-surface-muted)] cursor-pointer">Import CSV…</button>
                        <button type="button" data-testid="quickbar-table-export-csv" onClick={() => { onRichTableAction('exportCsv'); setOpenMenu(null); }} className="w-full h-7.5 px-2.5 rounded-[10px] text-left text-[11.5px] font-semibold text-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] cursor-pointer">Export CSV</button>
                      </div>
                      {onUpdateTableFilter && primary.tableData && (
                        <div className="pt-1.5 border-t border-[var(--velum-border)] space-y-1.5">
                          <button
                            type="button"
                            data-testid="quickbar-table-toggle-summary"
                            onClick={() =>
                              onUpdateTableFilter(primary.id, {
                                showSummary: !primary.tableData?.showSummary,
                              })
                            }
                            className={`w-full h-7.5 px-2.5 rounded-[10px] text-left text-[11.5px] font-semibold flex items-center justify-between cursor-pointer ${
                              primary.tableData.showSummary
                                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                                : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                            }`}
                          >
                            <span>Σ Summary Row</span>
                            <span>{primary.tableData.showSummary ? 'On' : 'Off'}</span>
                          </button>
                          <div className="space-y-1">
                            <div className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] px-0.5">
                              Filter Rows
                            </div>
                            <input
                              type="text"
                              data-testid="quickbar-table-filter-text"
                              value={primary.tableData.filterText || ''}
                              onChange={(e) =>
                                onUpdateTableFilter(primary.id, { filterText: e.target.value })
                              }
                              placeholder="Search any column..."
                              className="w-full h-7.5 px-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                            />
                            <div className="flex items-center gap-1">
                              <select
                                data-testid="quickbar-table-filter-col"
                                aria-label="Filter by column"
                                value={
                                  typeof primary.tableData.filterColumn === 'number'
                                    ? String(primary.tableData.filterColumn)
                                    : ''
                                }
                                onChange={(e) =>
                                  onUpdateTableFilter(primary.id, {
                                    filterColumn:
                                      e.target.value === '' ? undefined : Number(e.target.value),
                                  })
                                }
                                className="w-24 h-7.5 px-1.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11px] text-[var(--velum-ink)]"
                              >
                                <option value="">Column</option>
                                {(primary.tableData.rows[0] || []).map((hdr, cIdx) => (
                                  <option key={cIdx} value={String(cIdx)}>
                                    {hdr || `Col ${cIdx + 1}`}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                data-testid="quickbar-table-filter-val"
                                value={primary.tableData.filterValue || ''}
                                onChange={(e) =>
                                  onUpdateTableFilter(primary.id, { filterValue: e.target.value })
                                }
                                placeholder="Match..."
                                className="flex-1 min-w-0 h-7.5 px-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                              />
                            </div>
                            {(primary.tableData.filterText || primary.tableData.filterValue) && (
                              <button
                                type="button"
                                data-testid="quickbar-table-clear-filter"
                                onClick={() =>
                                  onUpdateTableFilter(primary.id, {
                                    filterText: '',
                                    filterColumn: undefined,
                                    filterValue: '',
                                  })
                                }
                                className="w-full h-6.5 rounded-full text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                              >
                                Clear Active Filter
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
              {onConvertTableToStickies && (
                <button
                  type="button"
                  data-testid="quickbar-table-to-stickies-btn"
                  onClick={onConvertTableToStickies}
                  title="Explode table rows into color-coded sticky notes"
                  className="h-7 px-2.5 rounded-full text-[11px] font-semibold text-[var(--velum-ink)] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] cursor-pointer whitespace-nowrap"
                >
                  → Stickies
                </button>
              )}
            </div>
          )}

          {/* 3b. Wrap Selection in Section */}
          {showWrapSection && onWrapInSection && (
            <button
              type="button"
              data-testid="quickbar-wrap-section-btn"
              onClick={onWrapInSection}
              title="Wrap selection in Section"
              aria-label="Wrap in Section"
              className="h-8 px-2.5 rounded-full text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <IconSection size={14} />
              <span className="hidden md:inline">Section</span>
            </button>
          )}

          {/* 3c. Dot Vote (+1) when Voting Active */}
          {votingActive && onVoteElement && selectedElements.length === 1 && (isStickyElement(primary) || primary.type === 'rectangle') && (
            <button
              type="button"
              data-testid="quickbar-vote-btn"
              onClick={() => onVoteElement(primary.id, 1)}
              title={votingBlindMode ? 'Cast private dot vote' : 'Cast +1 dot vote'}
              className="h-8 px-3 rounded-full bg-[var(--velum-accent)] text-[var(--velum-on-accent)] hover:brightness-95 text-[11.5px] font-mono-tabular font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-xs"
            >
              <span>
                {votingBlindMode
                  ? singleVoteCount > 0
                    ? `My vote: ${singleVoteCount} 🔒`
                    : '+1 Vote'
                  : singleVoteCount > 0
                  ? `+1 (${singleVoteCount})`
                  : '+1 Vote'}
              </span>
            </button>
          )}

          {/* 4. Unified Magic Sort & Cluster Popover */}
          {(onClusterStickiesBy || onAutoClusterStickies || onTidyGrid) && (
            <div className="relative">
              <button
                type="button"
                data-testid={hasMultipleStickies ? 'quickbar-magic-sort-btn' : 'quickbar-tidy-btn'}
                aria-haspopup="true"
                aria-expanded={openMenu === 'wsOrganize'}
                onClick={() => {
                  if (onClusterStickiesBy || onSummarizeWorkshop) {
                    setOpenMenu((m) => (m === 'wsOrganize' ? null : 'wsOrganize'));
                  } else {
                    (hasSticky && onAutoClusterStickies ? onAutoClusterStickies : onTidyGrid)?.();
                  }
                }}
                title="Magic Sort, Cluster & Summarize"
                aria-label="Magic Sort and Organize"
                className={`h-8 px-2.5 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  openMenu === 'wsOrganize'
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : hasMultipleStickies
                    ? 'bg-[var(--velum-accent-soft)]/70 text-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] font-semibold'
                    : 'hover:bg-[var(--velum-accent-soft)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)]'
                }`}
              >
                <IconUntangle size={14} />
                <span className="hidden sm:inline">{hasMultipleStickies ? 'Magic Sort' : 'Organize'}</span>
                <IconChevronDown size={11} className="opacity-70" />
              </button>
              {openMenu === 'wsOrganize' && (
                <div
                  data-testid="quickbar-ws-organize-popover"
                  className="oc-floating-paper oc-popover-panel !rounded-[18px] absolute top-11 left-1/2 -translate-x-1/2 z-50 w-56 p-1.5 space-y-0.5 text-left"
                >
                  <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Magic Sort &amp; Cluster
                  </div>
                  {(
                    [
                      { id: 'tag', label: 'Sort by Tag (#tag)' },
                      { id: 'color', label: 'Sort by Color' },
                      { id: 'author', label: 'Sort by Author' },
                      { id: 'votes', label: 'Sort by Votes' },
                      { id: 'sentiment', label: 'Cluster by Theme (Semantic)' },
                    ] as Array<{ id: WorkshopClusterCriterion; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`quickbar-cluster-${opt.id}`}
                      onClick={() => {
                        onClusterStickiesBy?.(opt.id);
                        setOpenMenu(null);
                      }}
                      className="w-full h-7.5 px-2.5 rounded-[10px] text-left text-[12px] text-[var(--velum-ink)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] cursor-pointer"
                    >
                      {opt.label}
                    </button>
                  ))}
                  {onTidyGrid && (
                    <button
                      type="button"
                      data-testid="quickbar-tidy-grid-option"
                      onClick={() => {
                        onTidyGrid();
                        setOpenMenu(null);
                      }}
                      className="w-full h-7.5 px-2.5 rounded-[10px] text-left text-[12px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      Tidy into Grid
                    </button>
                  )}
                  {onSummarizeWorkshop && (
                    <button
                      type="button"
                      data-testid="quickbar-summarize-btn"
                      onClick={() => {
                        onSummarizeWorkshop();
                        setOpenMenu(null);
                      }}
                      className="w-full h-8 px-2.5 mt-1 border-t border-[var(--velum-border)] rounded-[10px] text-left text-[12px] font-semibold text-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] flex items-center gap-1.5 cursor-pointer"
                    >
                      <IconSpark size={13} />
                      <span>Summarize Selection</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {renderAiMenuButton()}

          <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />

          {/* 5. Duplicate */}
          <button
            type="button"
            data-testid="quickbar-duplicate-btn"
            onClick={onDuplicate}
            title="Duplicate (⌘D)"
            aria-label="Duplicate"
            className="w-8 h-8 rounded-full hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center transition-colors cursor-pointer"
          >
            <IconCopy size={15} />
          </button>

          {/* Convert Selected Stickies -> Structured Table */}
          {hasSticky && onConvertStickiesToTable && (
            <button
              type="button"
              data-testid="quickbar-stickies-to-table-btn"
              onClick={onConvertStickiesToTable}
              title="Convert selected sticky notes into an editable table"
              className="h-8 px-2.5 rounded-full text-[11px] font-semibold text-[var(--velum-ink)] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>→ Table</span>
            </button>
          )}

          {/* Sync Stickies to GitHub/Linear */}
          {hasSticky && onSyncToIssueTracker && (
            <button
              type="button"
              data-testid="quickbar-sync-issue-btn"
              onClick={onSyncToIssueTracker}
              title="Sync to GitHub Issues / Linear"
              className="h-8 px-2.5 rounded-full text-[11px] font-semibold text-[var(--velum-accent)] bg-[var(--velum-accent-soft)] hover:brightness-95 flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Sync Task</span>
            </button>
          )}
          {hasSticky && onOpenEstimationModal && (
            <button
              type="button"
              data-testid="quickbar-estimate-btn"
              onClick={() => onOpenEstimationModal('poker')}
              title="Estimate with Planning Poker or RICE Scoring"
              className="h-8 px-2.5 rounded-full text-[11px] font-semibold text-[var(--velum-ink)] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Estimate</span>
            </button>
          )}

          {/* Facilitator Super-Lock (Facilitator-only lock) */}
          {facilitatorMode && onToggleFacilitatorLock && (
            <button
              type="button"
              data-testid="quickbar-facilitator-lock-btn"
              onClick={onToggleFacilitatorLock}
              aria-pressed={Boolean(primary.facilitatorLocked)}
              title={
                primary.facilitatorLocked
                  ? 'Remove Facilitator Lock (protected from participants)'
                  : 'Facilitator Lock (participants cannot unlock, move, or delete)'
              }
              className={`h-8 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                primary.facilitatorLocked
                  ? 'bg-amber-500 text-slate-950 border border-amber-400 shadow-xs'
                  : 'hover:bg-amber-500/15 text-[var(--velum-ink-secondary)] hover:text-amber-600 dark:hover:text-amber-400'
              }`}
            >
              <IconLock size={13} />
              <span>{primary.facilitatorLocked ? 'Facilitator Locked' : 'Facilitator Lock'}</span>
            </button>
          )}

          {/* 6. Lock */}
          <button
            type="button"
            data-testid="quickbar-lock-btn"
            onClick={onToggleLock}
            disabled={Boolean(primary.facilitatorLocked && !facilitatorMode)}
            title={
              primary.facilitatorLocked && !facilitatorMode
                ? 'Locked by Facilitator (Participant View cannot unlock)'
                : isLocked
                ? 'Unlock'
                : 'Lock'
            }
            aria-label={isLocked ? 'Unlock' : 'Lock'}
            aria-pressed={isLocked}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
              primary.facilitatorLocked && !facilitatorMode
                ? 'bg-amber-500/20 text-amber-500 cursor-not-allowed opacity-75'
                : primary.facilitatorLocked
                ? 'bg-amber-500/20 text-amber-500 cursor-pointer'
                : isLocked
                ? 'bg-[var(--velum-brass-soft)] text-[var(--velum-brass)] cursor-pointer'
                : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer'
            }`}
          >
            {isLocked ? <IconLock size={15} /> : <IconUnlock size={15} />}
          </button>

          {/* 7. Delete */}
          <button
            type="button"
            data-testid="quickbar-delete-btn"
            onClick={onDelete}
            title="Delete (⌫)"
            aria-label="Delete"
            className="w-8 h-8 rounded-full hover:bg-[var(--velum-danger)]/12 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-danger)] flex items-center justify-center transition-colors cursor-pointer"
          >
            <IconTrash size={15} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={barRef}
      data-testid="selection-quick-bar"
      role="toolbar"
      aria-label="Selection quick actions"
      className="absolute z-40 -translate-x-1/2 flex flex-col items-center gap-1 select-none max-w-[calc(100%-1rem)]"
      style={{ left: `${clampedX}px`, top: `${clampedY}px` }}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => {
        if ((e.target as HTMLElement)?.tagName !== 'INPUT') {
          e.preventDefault();
        }
      }}
    >
      <div className="oc-floating-paper !rounded-full flex flex-wrap sm:flex-nowrap items-center justify-center gap-0.5 px-2.5 py-1.5 text-[var(--velum-ink)] max-w-full">
      {/* Multi-selection counter */}
      {selectedElements.length > 1 && (
        <>
          <span className="px-2 text-[11px] font-mono-tabular font-semibold text-[var(--velum-accent)] whitespace-nowrap">
            {selectedElements.length} selected
          </span>
          <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />
        </>
      )}

      {/* Stroke & Fill tactile circular pigment well triggers */}
      {showStrokeWell && (
        <button
          type="button"
          data-testid="quickbar-stroke-btn"
          onClick={() => onOpenColorStudio('stroke')}
          title={allPlainText ? 'Text ink color studio' : 'Stroke color studio'}
          aria-label={allPlainText ? 'Text color studio' : 'Stroke color studio'}
          className="w-7.5 h-7.5 rounded-full hover:bg-[var(--velum-surface-muted)] flex items-center justify-center transition-colors cursor-pointer"
        >
          <span
            className="relative w-[17px] h-[17px] rounded-full ring-1 ring-[var(--velum-border-strong)] flex items-center justify-center shadow-[inset_0_1px_2px_rgba(255,255,255,0.35),inset_0_-1px_2px_rgba(0,0,0,0.2)]"
            style={{ backgroundColor: primary.strokeColor }}
          >
            <span className="w-[5px] h-[5px] rounded-full bg-[var(--velum-surface)] ring-1 ring-black/15" />
          </span>
        </button>
      )}

      {showFillWell && (
        <button
          type="button"
          data-testid="quickbar-fill-btn"
          onClick={() => onOpenColorStudio('fill')}
          title="Fill & surface color studio"
          aria-label="Fill and surface color studio"
          className="w-7.5 h-7.5 rounded-full hover:bg-[var(--velum-surface-muted)] flex items-center justify-center transition-colors cursor-pointer"
        >
          <span
            className="w-[17px] h-[17px] rounded-full border border-black/15 dark:border-white/20 ring-1 ring-[var(--velum-border-strong)]/80 shadow-xs"
            style={{
              background:
                primary.backgroundColor === 'transparent'
                  ? 'repeating-conic-gradient(#d4d7de 0% 25%, #ffffff 0% 50%) 50% / 6px 6px'
                  : primary.backgroundColor,
            }}
          />
        </button>
      )}

      {/* Text Style Quick Popover (Size, Bold, Alignment) */}
      {showTextStyleControls && (onSetTextAlign || onToggleBold || onStepFontSize) && (
        <div className="relative">
          <button
            type="button"
            data-testid="quickbar-text-style-btn"
            aria-haspopup="true"
            aria-expanded={openMenu === 'text'}
            title="Text Style (Size, Bold, Align)"
            aria-label="Text Style"
            onClick={() => setOpenMenu((m) => (m === 'text' ? null : 'text'))}
            className={`h-7.5 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
              openMenu === 'text'
                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
            }`}
          >
            <span className="font-serif font-bold text-[12px]">Aa</span>
            <span className="hidden md:inline">Text</span>
          </button>

          {openMenu === 'text' && (
            <div
              data-testid="quickbar-text-style-popover"
              className="oc-floating-paper oc-popover-panel !rounded-[18px] absolute top-10 left-0 z-50 w-52 p-2.5 space-y-2 text-left"
            >
              <div className="flex items-center justify-between gap-1">
                {onStepFontSize && (
                  <div className="inline-flex items-center rounded-full bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] px-0.5">
                    <button
                      type="button"
                      onClick={() => onStepFontSize(-2)}
                      title="Smaller text"
                      aria-label="Decrease font size"
                      className="w-6 h-6 rounded-full hover:bg-[var(--velum-surface)] text-xs font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <span className="px-1.5 text-[11px] font-mono-tabular font-semibold">
                      {Math.round(primary.fontSize || (primary.type === 'text' ? 20 : 15))}
                    </span>
                    <button
                      type="button"
                      onClick={() => onStepFontSize(2)}
                      title="Larger text"
                      aria-label="Increase font size"
                      className="w-6 h-6 rounded-full hover:bg-[var(--velum-surface)] text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                )}
                {onToggleBold && (
                  <button
                    type="button"
                    onClick={onToggleBold}
                    aria-pressed={primary.fontWeight === 'bold'}
                    title="Bold text"
                    aria-label="Toggle bold"
                    className={`h-6.5 px-2.5 rounded-full text-[11.5px] font-bold cursor-pointer ${
                      primary.fontWeight === 'bold'
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                    }`}
                  >
                    B
                  </button>
                )}
              </div>

              {onSetTextAlign && (
                <div className="flex items-center gap-1 pt-1.5 border-t border-[var(--velum-border)]">
                  {(
                    [
                      { id: 'left' as const, label: 'Left' },
                      { id: 'center' as const, label: 'Center' },
                      { id: 'right' as const, label: 'Right' },
                    ] as const
                  ).map((al) => (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => onSetTextAlign(al.id)}
                      className={`flex-1 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                        (primary.textAlign || 'center') === al.id
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      {al.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Align & Distribute Dropdown (2+ Selected) */}
      {showAlignDistribute && onAlign && (
        <div className="relative">
          <button
            type="button"
            data-testid="quickbar-align-btn"
            aria-haspopup="true"
            aria-expanded={openMenu === 'align'}
            title="Align & Distribute Selection"
            aria-label="Align and Distribute"
            onClick={() => setOpenMenu((m) => (m === 'align' ? null : 'align'))}
            className={`h-7.5 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
              openMenu === 'align'
                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
            }`}
          >
            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M2.5 2.5v11" />
              <rect x="5" y="4" width="8.5" height="3" rx="0.8" />
              <rect x="5" y="9" width="5.5" height="3" rx="0.8" />
            </svg>
            <span>Align</span>
            <IconChevronDown size={11} className="opacity-65" />
          </button>

          {openMenu === 'align' && (
            <div
              data-testid="quickbar-align-menu"
              className="oc-floating-paper oc-popover-panel !rounded-[18px] absolute top-10 left-0 z-50 w-48 p-2.5 space-y-1.5 text-left"
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-1">
                Align
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'left' as const, label: 'Left' },
                    { id: 'center' as const, label: 'Center' },
                    { id: 'right' as const, label: 'Right' },
                    { id: 'top' as const, label: 'Top' },
                    { id: 'middle' as const, label: 'Middle' },
                    { id: 'bottom' as const, label: 'Bottom' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`quickbar-align-${item.id}-opt`}
                    onClick={() => {
                      onAlign(item.id);
                      setOpenMenu(null);
                    }}
                    className="py-1 px-1.5 rounded-[10px] text-[11px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {onDistribute && selectedElements.length >= 3 && (
                <>
                  <div className="border-t border-[var(--velum-border)] pt-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-1">
                    Distribute
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      data-testid="quickbar-distribute-h"
                      onClick={() => {
                        onDistribute('horizontal');
                        setOpenMenu(null);
                      }}
                      className="py-1 px-2 rounded-[10px] text-[11px] font-medium hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] cursor-pointer"
                    >
                      Horizontal
                    </button>
                    <button
                      type="button"
                      data-testid="quickbar-distribute-v"
                      onClick={() => {
                        onDistribute('vertical');
                        setOpenMenu(null);
                      }}
                      className="py-1 px-2 rounded-[10px] text-[11px] font-medium hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] cursor-pointer"
                    >
                      Vertical
                    </button>
                  </div>
                </>
              )}
              {onMatchSize && selectedElements.length >= 2 && (
                <>
                  <div className="border-t border-[var(--velum-border)] pt-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-1">
                    Match Size
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'width' as const, label: 'Width' },
                        { id: 'height' as const, label: 'Height' },
                        { id: 'both' as const, label: 'Both' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`quickbar-match-size-${item.id}`}
                        onClick={() => {
                          onMatchSize(item.id);
                          setOpenMenu(null);
                        }}
                        className="py-1 px-1.5 rounded-[10px] text-[11px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] cursor-pointer"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {onUniformSpacing && selectedElements.length >= 2 && (
                <>
                  <div className="border-t border-[var(--velum-border)] pt-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-1">
                    Uniform Gap (24px)
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      data-testid="quickbar-uniform-gap-h"
                      onClick={() => {
                        onUniformSpacing('horizontal', 24);
                        setOpenMenu(null);
                      }}
                      className="py-1 px-2 rounded-[10px] text-[11px] font-medium hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] cursor-pointer"
                    >
                      Row Gap
                    </button>
                    <button
                      type="button"
                      data-testid="quickbar-uniform-gap-v"
                      onClick={() => {
                        onUniformSpacing('vertical', 24);
                        setOpenMenu(null);
                      }}
                      className="py-1 px-2 rounded-[10px] text-[11px] font-medium hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] cursor-pointer"
                    >
                      Col Gap
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Switch Shape Type Dropdown */}
      {onSwitchShapeType &&
        selectedElements.length === 1 &&
        !isConnector &&
        !isTable &&
        primary.type !== 'frame' &&
        primary.type !== 'image' &&
        primary.type !== 'text' && (
          <div className="relative">
            <button
              type="button"
              data-testid="quickbar-switch-shape-btn"
              onClick={() => setOpenMenu((m) => (m === 'shape' ? null : 'shape'))}
              title="Switch shape type"
              aria-haspopup="listbox"
              aria-expanded={openMenu === 'shape'}
              className={`h-7.5 px-2.5 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                openMenu === 'shape'
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <span>Shape</span>
              <IconChevronDown size={11} className="opacity-65" />
            </button>
            {openMenu === 'shape' && (
              <div
                role="listbox"
                aria-label="Switch shape type"
                className="oc-floating-paper oc-popover-panel !rounded-[18px] absolute top-10 left-0 z-50 w-40 p-1.5 space-y-0.5 text-left"
              >
                {(
                  [
                    { id: 'rectangle', label: 'Rectangle' },
                    { id: 'pill', label: 'Rounded Pill' },
                    { id: 'diamond', label: 'Diamond' },
                    { id: 'ellipse', label: 'Ellipse' },
                    { id: 'cylinder', label: 'Database' },
                    { id: 'cloud', label: 'Cloud' },
                    { id: 'sticky', label: 'Sticky Note' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSwitchShapeType(opt.id);
                      setOpenMenu(null);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-[10px] text-[12px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-left cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

      {showTextAlignControls && onSetTextAlign && (
        <>
          {(showStrokeWell || showFillWell) && <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />}
          <div className="inline-flex items-center gap-0.5" role="group" aria-label="Text alignment">
            {(
              [
                { id: 'left' as const, label: 'Align text left', paths: ['M3 4.5h10', 'M3 8h6.5', 'M3 11.5h8.5'] },
                { id: 'center' as const, label: 'Align text center', paths: ['M3 4.5h10', 'M4.75 8h6.5', 'M3.75 11.5h8.5'] },
                { id: 'right' as const, label: 'Align text right', paths: ['M3 4.5h10', 'M6.5 8h6.5', 'M4.5 11.5h8.5'] },
              ] as const
            ).map((al) => {
              const active = (primary.textAlign || 'center') === al.id;
              return (
                <button
                  key={al.id}
                  type="button"
                  data-testid={`quickbar-align-${al.id}`}
                  aria-label={al.label}
                  aria-pressed={active}
                  title={al.label}
                  onClick={() => onSetTextAlign(al.id)}
                  className={`w-7.5 h-7.5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                      : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                    {al.paths.map((d, idx) => (
                      <path key={idx} d={d} />
                    ))}
                  </svg>
                </button>
              );
            })}
          </div>
        </>
      )}

      {(showStrokeWell || showFillWell || showTextAlignControls) && (
        <div className="w-px h-4 bg-[var(--velum-border)] mx-1" />
      )}

      {/* Smart Shape Recognition One-Click Convert */}
      {recognizedShapeLabel && onConvertRecognizedShape && (
        <>
          <button
            type="button"
            onClick={onConvertRecognizedShape}
            className="h-7.5 px-3 rounded-full bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <IconSpark size={14} />
            <span>Clean to {recognizedShapeLabel}</span>
          </button>
          <div className="w-px h-4 bg-[var(--velum-border)] mx-1" />
        </>
      )}

      {/* Connector-specific aesthetic dropdowns */}
      {isConnector && (
        <>
          {/* Routing Style Dropdown */}
          <div className="relative">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={openMenu === 'routing'}
              aria-label={`Connector routing: ${activeRoutingOption.label}`}
              title="Connector path style"
              onClick={() => setOpenMenu((m) => (m === 'routing' ? null : 'routing'))}
              className={`h-7.5 px-2.5 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                openMenu === 'routing'
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
              }`}
            >
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d={activeRoutingOption.path} />
              </svg>
              <span>{activeRoutingOption.label}</span>
              <IconChevronDown
                size={12}
                className={`opacity-60 transition-transform ${openMenu === 'routing' ? 'rotate-180' : ''}`}
              />
            </button>

            {openMenu === 'routing' && (
              <div
                role="listbox"
                aria-label="Connector path style"
                className="oc-floating-paper oc-popover-panel !rounded-[18px] absolute top-10 left-0 z-50 w-40 p-1.5 space-y-0.5"
              >
                {ROUTING_OPTIONS.map((opt) => {
                  const active = currentRouting === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => onPreviewConnectorStyle?.({ arrowRouting: opt.id })}
                      onMouseLeave={() => onPreviewConnectorStyle?.(null)}
                      onClick={() => {
                        onPreviewConnectorStyle?.(null);
                        onCycleArrowRouting(opt.id);
                        setOpenMenu(null);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-[10px] flex items-center justify-between gap-2 text-[12px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          <path d={opt.path} />
                        </svg>
                        <span>{opt.label}</span>
                      </span>
                      {active && <IconCheck size={14} className="text-[var(--velum-accent)]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Start Arrowhead Dropdown */}
          {onCycleStartArrowhead && (
            <div className="relative">
              <button
                type="button"
                data-testid="quickbar-start-arrowhead-btn"
                aria-haspopup="listbox"
                aria-expanded={openMenu === 'startArrowhead'}
                aria-label={`Start arrowhead: ${activeStartHeadOption.label}`}
                title="Start arrowhead / cardinality"
                onClick={() => setOpenMenu((m) => (m === 'startArrowhead' ? null : 'startArrowhead'))}
                className={`h-7.5 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                  openMenu === 'startArrowhead'
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                }`}
              >
                <span className="scale-x-[-1] inline-flex">
                  <ArrowheadGlyph type={currentStartHead} />
                </span>
                <IconChevronDown
                  size={12}
                  className={`opacity-60 transition-transform ${openMenu === 'startArrowhead' ? 'rotate-180' : ''}`}
                />
              </button>

              {openMenu === 'startArrowhead' && (
                <div
                  role="listbox"
                  aria-label="Start arrowhead style"
                  className="oc-floating-paper oc-popover-panel !rounded-[18px] absolute top-10 left-0 z-50 w-52 max-h-72 overflow-y-auto velum-thin-scroll p-1.5 space-y-0.5"
                >
                  {ARROWHEAD_OPTIONS.map((opt) => {
                    const active = currentStartHead === opt.id;
                    return (
                      <button
                        key={`start-${String(opt.id)}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => onPreviewConnectorStyle?.({ startArrowhead: opt.id })}
                        onMouseLeave={() => onPreviewConnectorStyle?.(null)}
                        onClick={() => {
                          onPreviewConnectorStyle?.(null);
                          onCycleStartArrowhead(opt.id);
                          setOpenMenu(null);
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-[10px] flex items-center justify-between gap-2 text-[12px] transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                            : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] font-medium'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className="scale-x-[-1] inline-flex">
                            <ArrowheadGlyph type={opt.id} />
                          </span>
                          <span>{opt.label}</span>
                        </span>
                        {active && <IconCheck size={14} className="text-[var(--velum-accent)]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* End Arrowhead Dropdown */}
          <div className="relative">
            <button
              type="button"
              data-testid="quickbar-end-arrowhead-btn"
              aria-haspopup="listbox"
              aria-expanded={openMenu === 'arrowhead'}
              aria-label={`End arrowhead: ${activeHeadOption.label}`}
              title="End arrowhead / cardinality"
              onClick={() => setOpenMenu((m) => (m === 'arrowhead' ? null : 'arrowhead'))}
              className={`h-7.5 px-2.5 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                openMenu === 'arrowhead'
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
              }`}
            >
              <ArrowheadGlyph type={currentHead} />
              <IconChevronDown
                size={12}
                className={`opacity-60 transition-transform ${openMenu === 'arrowhead' ? 'rotate-180' : ''}`}
              />
            </button>

            {openMenu === 'arrowhead' && (
              <div
                role="listbox"
                aria-label="End arrowhead style"
                className="oc-floating-paper oc-popover-panel !rounded-[18px] absolute top-10 left-0 z-50 w-52 max-h-72 overflow-y-auto velum-thin-scroll p-1.5 space-y-0.5"
              >
                {ARROWHEAD_OPTIONS.map((opt) => {
                  const active = currentHead === opt.id;
                  return (
                    <button
                      key={String(opt.id)}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => onPreviewConnectorStyle?.({ endArrowhead: opt.id })}
                      onMouseLeave={() => onPreviewConnectorStyle?.(null)}
                      onClick={() => {
                        onPreviewConnectorStyle?.(null);
                        onCycleEndArrowhead(opt.id);
                        setOpenMenu(null);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-[10px] flex items-center justify-between gap-2 text-[12px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <ArrowheadGlyph type={opt.id} />
                        <span>{opt.label}</span>
                      </span>
                      {active && <IconCheck size={14} className="text-[var(--velum-accent)]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* ERD Cardinality Presets (Pro / ERD Connectors) */}
          {(workspaceMode === 'pro' ||
            currentStartHead === 'one-mandatory' ||
            currentStartHead === 'one-optional' ||
            currentStartHead === 'many-mandatory' ||
            currentStartHead === 'many-optional' ||
            currentHead === 'one-mandatory' ||
            currentHead === 'one-optional' ||
            currentHead === 'many-mandatory' ||
            currentHead === 'many-optional' ||
            currentHead === 'crowsfoot') &&
            onPatchConnectorCardinality && (
              <div className="relative">
                <button
                  type="button"
                  data-testid="quickbar-erd-cardinality-btn"
                  title="ERD Relationship Cardinality"
                  onClick={() => setOpenMenu((m) => (m === ('erdCard' as any) ? null : ('erdCard' as any)))}
                  className={`h-7.5 px-2.5 rounded-full font-mono text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                    openMenu === ('erdCard' as any)
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                      : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                  }`}
                >
                  <span>
                    {currentStartHead === 'many-mandatory' || currentStartHead === 'many-optional' || currentStartHead === 'crowsfoot'
                      ? currentHead === 'many-mandatory' || currentHead === 'many-optional' || currentHead === 'crowsfoot'
                        ? 'N:M'
                        : 'N:1'
                      : currentHead === 'many-mandatory' || currentHead === 'many-optional' || currentHead === 'crowsfoot'
                      ? '1:N'
                      : '1:1'}
                  </span>
                  <IconChevronDown size={11} className="opacity-60" />
                </button>
                {openMenu === ('erdCard' as any) && (
                  <div
                    role="listbox"
                    aria-label="ERD Relationship Cardinality"
                    className="oc-floating-paper oc-popover-panel !rounded-[18px] absolute top-10 left-0 z-50 w-52 p-1.5 space-y-0.5"
                  >
                    {(
                      [
                        { id: '1:1', label: '1:1 (One-to-One)', start: 'one-mandatory' as ArrowheadType, end: 'one-mandatory' as ArrowheadType },
                        { id: '1:N', label: '1:N (One-to-Many)', start: 'one-mandatory' as ArrowheadType, end: 'many-mandatory' as ArrowheadType },
                        { id: 'N:1', label: 'N:1 (Many-to-One)', start: 'many-mandatory' as ArrowheadType, end: 'one-mandatory' as ArrowheadType },
                        { id: 'N:M', label: 'N:M (Many-to-Many)', start: 'many-mandatory' as ArrowheadType, end: 'many-mandatory' as ArrowheadType },
                        { id: '1:0..N', label: '1:0..N (Nullable FK)', start: 'one-mandatory' as ArrowheadType, end: 'many-optional' as ArrowheadType },
                      ] as const
                    ).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`quickbar-erd-preset-${preset.id.replace(/[^a-zA-Z0-9]/g, '-')}`}
                        onMouseEnter={() =>
                          onPreviewConnectorStyle?.({
                            startArrowhead: preset.start,
                            endArrowhead: preset.end,
                          })
                        }
                        onMouseLeave={() => onPreviewConnectorStyle?.(null)}
                        onClick={() => {
                          onPreviewConnectorStyle?.(null);
                          onPatchConnectorCardinality({
                            startArrowhead: preset.start,
                            endArrowhead: preset.end,
                          });
                          setOpenMenu(null);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-[10px] flex items-center justify-between text-[11.5px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                      >
                        <span>{preset.label}</span>
                        <span className="font-mono text-[11px] text-[var(--velum-accent)]">{preset.id}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

          {/* Animated Data Flow Toggle */}
          <button
            type="button"
            onClick={onToggleAnimatedFlow}
            title="Toggle animated data flow"
            aria-label="Toggle animated data flow"
            aria-pressed={Boolean(primary.animatedFlow)}
            className={`h-7.5 px-2.5 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
              primary.animatedFlow
                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
            }`}
          >
            <IconFlowPulse size={14} />
            <span>Flow</span>
          </button>
          <div className="w-px h-4 bg-[var(--velum-border)] mx-1" />
        </>
      )}

      {/* Table controls */}
      {isTable && onTableAction && (
        <>
          {primary.shapeVariant === 'erd-table' && onEditErdTable && (
            <button
              type="button"
              data-testid="quickbar-edit-erd-btn"
              onClick={() => onEditErdTable(primary.id)}
              className="h-7.5 px-3 rounded-full bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              Edit Schema
            </button>
          )}
          <button
            type="button"
            onClick={() => onTableAction('addRow')}
            className="h-7.5 px-2.5 rounded-full hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium whitespace-nowrap cursor-pointer"
          >
            + Row
          </button>
          {primary.shapeVariant !== 'erd-table' && (
            <button
              type="button"
              onClick={() => onTableAction('addCol')}
              className="h-7.5 px-2.5 rounded-full hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium whitespace-nowrap cursor-pointer"
            >
              + Column
            </button>
          )}
          <div className="w-px h-4 bg-[var(--velum-border)] mx-1" />
        </>
      )}

      {/* Architect Blast Radius Button */}
      {workspaceMode === 'pro' &&
        selectedElements.length === 1 &&
        !isConnector &&
        !isTable &&
        primary.type !== 'frame' &&
        primary.type !== 'text' &&
        onBlastRadius && (
          <button
            type="button"
            data-testid="quickbar-blast-radius-btn"
            onClick={() => onBlastRadius(primary.id)}
            title="Highlight upstream callers & downstream dependencies"
            className="h-7.5 px-2.5 rounded-full hover:bg-amber-500/15 text-[11.5px] font-semibold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
          >
            <span>Blast Radius</span>
          </button>
        )}

      {/* Mindmap Branch Button for Single Nodes (excluded on connectors, tables, frames, images, plain text) */}
      {!isConnector &&
        !isTable &&
        primary.type !== 'frame' &&
        primary.type !== 'image' &&
        primary.type !== 'text' &&
        selectedElements.length === 1 && (
        <button
          type="button"
          onClick={onSpawnMindmapChild}
          title="Spawn connected mindmap branch (Alt+Tab)"
          aria-label="Add connected branch"
          className="h-7.5 px-2.5 rounded-full hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
        >
          <IconBranch size={14} />
          <span>Branch</span>
        </button>
      )}

      {/* Pillar 4: Format Painter Brush (1-click style stamp) */}
      {selectedElements.length === 1 && onToggleFormatPainter && (
        <button
          type="button"
          data-testid="format-painter-btn"
          onClick={onToggleFormatPainter}
          aria-pressed={Boolean(formatPainterArmed)}
          title="Format painter: click another shape to apply this style"
          aria-label="Format painter"
          className={`w-7.5 h-7.5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            formatPainterArmed
              ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
              : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
          }`}
        >
          <IconFormatPainter size={14} />
        </button>
      )}

      {/* Quick +1 Vote on single sticky/card */}
      {selectedElements.length === 1 &&
        !isConnector &&
        !isTable &&
        onVoteElement &&
        (primary.type === 'sticky' || primary.type === 'rectangle') && (
          <button
            type="button"
            data-testid="quickbar-vote-btn"
            onClick={() => onVoteElement(primary.id, 1)}
            title="Add +1 dot vote"
            aria-label={`Vote +1 (${primary.votes || 0})`}
            className={`h-7.5 px-2.5 rounded-full text-[11.5px] font-mono-tabular font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
              (primary.votes || 0) > 0
                ? 'bg-[var(--velum-brass-soft)] text-[var(--velum-brass)]'
                : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
            }`}
          >
            <span>+1</span>
            {(primary.votes || 0) > 0 && <span>({primary.votes})</span>}
          </button>
        )}

      {/* Jump-Link Portal Target (link card to any Page or Camera Bookmark) */}
      {selectedElements.length === 1 &&
        !isConnector &&
        onSetElementLinkTarget &&
        (pages.length > 1 || bookmarks.length > 0 || Boolean(primary.linkTarget)) && (
          <div className="relative">
            <button
              type="button"
              data-testid="quickbar-link-btn"
              aria-haspopup="listbox"
              aria-expanded={openMenu === 'link'}
              title={
                primary.linkTarget
                  ? `Linked to ${primary.linkTarget.label}`
                  : 'Link card to a board page or saved view'
              }
              onClick={() => setOpenMenu((m) => (m === 'link' ? null : 'link'))}
              className={`h-7.5 px-2.5 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                primary.linkTarget || openMenu === 'link'
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconLink size={14} className="shrink-0" />
              <span>{primary.linkTarget ? 'Linked' : 'Link'}</span>
            </button>

            {openMenu === 'link' && (
              <div
                role="listbox"
                aria-label="Link card destination"
                className="oc-floating-paper oc-popover-panel !rounded-[18px] absolute top-10 right-0 z-50 w-52 p-1.5 space-y-1 text-left"
              >
                {pages.length > 1 && (
                  <div>
                    <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Board pages
                    </div>
                    {pages.map((pg) => (
                      <button
                        key={pg.id}
                        type="button"
                        onClick={() => {
                          onSetElementLinkTarget(primary.id, {
                            kind: 'page',
                            targetId: pg.id,
                            label: pg.name,
                          });
                          setOpenMenu(null);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-[10px] text-[12px] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[var(--velum-ink)] text-left truncate cursor-pointer"
                      >
                        Page · {pg.name}
                      </button>
                    ))}
                  </div>
                )}
                {bookmarks.length > 0 && (
                  <div>
                    <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Saved views
                    </div>
                    {bookmarks.map((bm) => (
                      <button
                        key={bm.id}
                        type="button"
                        onClick={() => {
                          onSetElementLinkTarget(primary.id, {
                            kind: 'bookmark',
                            targetId: bm.id,
                            label: bm.name,
                          });
                          setOpenMenu(null);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-[10px] text-[12px] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[var(--velum-ink)] text-left truncate cursor-pointer"
                      >
                        View · {bm.name}
                      </button>
                    ))}
                  </div>
                )}
                {primary.linkTarget && (
                  <button
                    type="button"
                    onClick={() => {
                      onSetElementLinkTarget(primary.id, undefined);
                      setOpenMenu(null);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-[10px] text-[11.5px] font-semibold text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 text-left cursor-pointer"
                  >
                    Remove link
                  </button>
                )}
              </div>
            )}
          </div>
        )}

      {/* Pillar 4: Swap Positions when 2 non-connector shapes are selected */}
      {selectedElements.length === 2 &&
        onSwapSelectedPair &&
        selectedElements.every((e) => e.type !== 'arrow' && e.type !== 'line') && (
          <button
            type="button"
            data-testid="swap-pair-btn"
            onClick={onSwapSelectedPair}
            title="Swap positions (keeps arrows bound)"
            aria-label="Swap positions"
            className="h-7.5 px-2.5 rounded-full hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
          >
            <IconSwap size={14} />
            <span>Swap</span>
          </button>
        )}

      {/* Pillar 4: Untangle Selection when 2+ items selected */}
      {selectedElements.length >= 2 && onUntangleSelection && (
        <button
          type="button"
          data-testid="untangle-selection-btn"
          onClick={onUntangleSelection}
          title="Untangle & tidy selected shapes"
          aria-label="Untangle selection"
          className="h-7.5 px-2.5 rounded-full hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
        >
          <IconUntangle size={14} />
          <span>Untangle</span>
        </button>
      )}

      {selectedElements.length >= 2 &&
        onBooleanOp &&
        selectedElements.every((e) => e.type !== 'arrow' && e.type !== 'line' && e.type !== 'text') && (
          <div className="inline-flex items-center gap-0.5 px-1 border-r border-[var(--velum-border)] mr-0.5">
            <button
              type="button"
              data-testid="quickbar-boolean-union"
              onClick={() => onBooleanOp('union')}
              title="Pathfinder Union"
              className="h-7 px-2 rounded-full hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11px] font-semibold cursor-pointer"
            >
              Union
            </button>
            <button
              type="button"
              data-testid="quickbar-boolean-subtract"
              onClick={() => onBooleanOp('subtract')}
              title="Pathfinder Subtract"
              className="h-7 px-2 rounded-full hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11px] font-semibold cursor-pointer"
            >
              Subtract
            </button>
          </div>
        )}

      {selectedElements.length === 1 &&
        onEditBezierNodes &&
        !isConnector &&
        !isTable &&
        primary.type !== 'text' &&
        primary.type !== 'image' &&
        (creativeProMode || Boolean(primary.vectorPath)) && (
          <button
            type="button"
            data-testid="quickbar-edit-nodes-btn"
            onClick={onEditBezierNodes}
            title="Edit Bezier anchor nodes"
            className={`h-7.5 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              isEditingBezier
                ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                : 'hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[var(--velum-ink-secondary)]'
            }`}
          >
            <span>Nodes</span>
          </button>
        )}

      {selectedElements.length === 1 && primary.portalRef && onJumpToPortalSource && (
        <button
          type="button"
          data-testid="quickbar-portal-jump-btn"
          onClick={() => onJumpToPortalSource(primary.portalRef!.sourceSceneId)}
          title={`Jump to ${primary.portalRef.title}`}
          className="h-7.5 px-2.5 rounded-full bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] text-[11.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
        >
          <span>Open Source</span>
        </button>
      )}

      {onOpenMotionTimeline && (
        <button
          type="button"
          data-testid="quickbar-animate-btn"
          onClick={onOpenMotionTimeline}
          title="Animate in Motion Timeline"
          className="h-7.5 px-2.5 rounded-full hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
        >
          <span>Animate</span>
        </button>
      )}

      {onOpenCoDirector && (
        <button
          type="button"
          data-testid="quickbar-codirector-btn"
          onClick={onOpenCoDirector}
          title="Open AI Co-Director for selection"
          className="h-7.5 px-2.5 rounded-full hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11.5px] font-semibold text-[var(--velum-ink-secondary)] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
        >
          <IconSpark size={13} />
          <span>Co-Director</span>
        </button>
      )}

      {renderAiMenuButton()}

      {/* Flip H / V with crisp vector icons */}
      <button
        type="button"
        onClick={() => onFlip('horizontal')}
        title="Flip horizontal (⇧H)"
        aria-label="Flip horizontal"
        className="w-7.5 h-7.5 rounded-full hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center transition-colors cursor-pointer"
      >
        <IconFlipHorizontal size={14} />
      </button>
      <button
        type="button"
        onClick={() => onFlip('vertical')}
        title="Flip vertical (⇧V)"
        aria-label="Flip vertical"
        className="w-7.5 h-7.5 rounded-full hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center transition-colors cursor-pointer"
      >
        <IconFlipVertical size={14} />
      </button>

      <div className="w-px h-4 bg-[var(--velum-border)] mx-1" />

      {/* Layer Order (Front / Back), Group / Ungroup, Duplicate, Copy PNG, Lock, Delete */}
      {(onBringToFront || onSendToBack) && (
        <div className="relative">
          <button
            type="button"
            data-testid="quickbar-layer-order-btn"
            aria-haspopup="true"
            aria-expanded={openMenu === 'order'}
            onClick={() => setOpenMenu((m) => (m === 'order' ? null : 'order'))}
            title="Layer Order (Front / Back)"
            aria-label="Layer Order"
            className={`h-7.5 px-2 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
              openMenu === 'order'
                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
            }`}
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2.5" y="2.5" width="7" height="7" rx="1.5" fill="currentColor" fillOpacity="0.18" />
              <path d="M9.5 6.5h4v7h-7v-4" />
            </svg>
            <IconChevronDown size={10} className="opacity-65" />
          </button>
          {openMenu === 'order' && (
            <div
              data-testid="quickbar-layer-order-menu"
              className="oc-floating-paper oc-popover-panel !rounded-[18px] absolute top-10 right-0 z-50 w-40 p-1.5 space-y-0.5 text-left"
            >
              {onBringToFront && (
                <button
                  type="button"
                  data-testid="quickbar-bring-front-btn"
                  onClick={() => {
                    onBringToFront();
                    setOpenMenu(null);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[10px] text-[12px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] flex items-center justify-between cursor-pointer"
                >
                  <span>Bring to Front</span>
                  <span className="text-[11px] font-mono opacity-60">]</span>
                </button>
              )}
              {onSendToBack && (
                <button
                  type="button"
                  data-testid="quickbar-send-back-btn"
                  onClick={() => {
                    onSendToBack();
                    setOpenMenu(null);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[10px] text-[12px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] flex items-center justify-between cursor-pointer"
                >
                  <span>Send to Back</span>
                  <span className="text-[11px] font-mono opacity-60">[</span>
                </button>
              )}
              {onSelectSimilar && (
                <>
                  <div className="border-t border-[var(--velum-border)] my-1 pt-1 px-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Select Similar
                  </div>
                  {(
                    [
                      { id: 'type' as const, label: 'Same Type' },
                      { id: 'color' as const, label: 'Same Color' },
                      { id: 'fill' as const, label: 'Same Fill' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`quickbar-select-similar-${item.id}`}
                      onClick={() => {
                        onSelectSimilar(item.id);
                        setOpenMenu(null);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-[10px] text-[12px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-left cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {showGroupToggle && onToggleGroup && (
        <button
          type="button"
          data-testid="quickbar-group-btn"
          onClick={onToggleGroup}
          title={isGrouped ? 'Ungroup (⇧⌘G)' : 'Group selection (⌘G)'}
          aria-label={isGrouped ? 'Ungroup' : 'Group'}
          aria-pressed={isGrouped}
          className={`h-7.5 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
            isGrouped
              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
              : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
          }`}
        >
          <span>{isGrouped ? 'Ungroup' : 'Group'}</span>
        </button>
      )}

      <button
        type="button"
        onClick={onDuplicate}
        title="Duplicate (⌘D)"
        aria-label="Duplicate selection"
        className="w-7.5 h-7.5 rounded-full hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center transition-colors cursor-pointer"
      >
        <IconCopy size={14} />
      </button>

      <button
        type="button"
        onClick={onCopyPNG}
        title="Copy selection as PNG"
        aria-label="Copy selection as PNG"
        className="w-7.5 h-7.5 rounded-full hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center transition-colors cursor-pointer"
      >
        <IconImage size={14} />
      </button>

      <button
        type="button"
        onClick={onToggleLock}
        title={isLocked ? 'Unlock element' : 'Lock element'}
        aria-label={isLocked ? 'Unlock element' : 'Lock element'}
        aria-pressed={isLocked}
        className={`w-7.5 h-7.5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
          isLocked
            ? 'bg-[var(--velum-brass-soft)] text-[var(--velum-brass)]'
            : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
        }`}
      >
        {isLocked ? <IconLock size={14} /> : <IconUnlock size={14} />}
      </button>

      <button
        type="button"
        onClick={onDelete}
        title="Delete (⌫)"
        aria-label="Delete selection"
        className="w-7.5 h-7.5 rounded-full hover:bg-[var(--velum-danger)]/12 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-danger)] flex items-center justify-center transition-colors cursor-pointer"
      >
        <IconTrash size={14} />
      </button>
      </div>

      {/* Mixed-Marquee Selection Filter Strip */}
      {categorySummary && categorySummary.hasMixedTypes && onFilterSelection && (
        <div
          data-testid="selection-filter-strip"
          className="oc-floating-paper !rounded-full flex flex-wrap items-center justify-center gap-1 px-2.5 py-1 text-[11px] text-[var(--velum-ink-secondary)]"
        >
          <span className="text-[11px] uppercase tracking-[0.06em] font-semibold text-[var(--velum-ink-muted)] mr-0.5">
            Keep
          </span>
          {categorySummary.shapesCount > 0 && categorySummary.shapesCount < categorySummary.total && (
            <button
              type="button"
              data-testid="filter-sel-shapes"
              onClick={() => onFilterSelection('shapes')}
              className="px-2.5 py-0.5 rounded-full hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] font-medium transition-colors cursor-pointer"
            >
              Shapes · {categorySummary.shapesCount}
            </button>
          )}
          {categorySummary.arrowsCount > 0 && categorySummary.arrowsCount < categorySummary.total && (
            <button
              type="button"
              data-testid="filter-sel-arrows"
              onClick={() => onFilterSelection('arrows')}
              className="px-2.5 py-0.5 rounded-full hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] font-medium transition-colors cursor-pointer"
            >
              Arrows · {categorySummary.arrowsCount}
            </button>
          )}
          {categorySummary.textCount > 0 && categorySummary.textCount < categorySummary.total && (
            <button
              type="button"
              data-testid="filter-sel-text"
              onClick={() => onFilterSelection('text')}
              className="px-2.5 py-0.5 rounded-full hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] font-medium transition-colors cursor-pointer"
            >
              Text · {categorySummary.textCount}
            </button>
          )}
          {categorySummary.sameStrokeCount > 0 && categorySummary.sameStrokeCount < categorySummary.total && (
            <button
              type="button"
              data-testid="filter-sel-color"
              onClick={() => onFilterSelection('same-stroke')}
              className="px-2.5 py-0.5 rounded-full hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] font-medium transition-colors cursor-pointer"
            >
              Same ink · {categorySummary.sameStrokeCount}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
