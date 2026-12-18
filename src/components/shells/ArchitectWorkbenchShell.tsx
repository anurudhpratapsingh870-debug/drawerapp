import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArchitectAdrItem,
  ArchitectCustomRule,
  ArchitectFlowDefinition,
  ArchitectLayoutMode,
  ArchitectLayoutOverride,
  ArchitectureIconKey,
  ArrowRouting,
  CanvasGridStyle,
  ElementType,
  ExcalidrawElement,
  SceneDocument,
  ScenePage,
} from '../../types/excalidraw';
import { getNormalizedBounds } from '../../utils/excalidrawGeometry';
import {
  ARCHITECT_C4_CATALOG,
  ARCHITECT_CLOUD_INFRA_CATALOG,
  ARCHITECT_PROTOCOL_PILLS,
  STATUS_BADGE_CATALOG,
  createArchitectStencilElement,
  createArchitectureLegendElement,
  createErdTableElement,
  createSlaMetricPillElement,
  createStatusBadgeElement,
  createVpcBoundaryElement,
} from '../../utils/workspaceModeEngine';
import { AuditFinding } from '../../utils/aiCanvasBuilders';
import {
  ArchitectMapFilterState,
  BlastRadiusResult,
  hasActiveMapFilters,
} from '../../utils/architectMapEngine';
import { AIStudioDrawer, AIStudioTabId, ScopedAISubMode } from '../AIStudioDrawer';
import { compileArchitectDslToElements } from '../../utils/architectDslEngine';
import { ArchitectDslPanel } from '../architect/ArchitectDslPanel';
import { ArchitectDocSplitPane } from '../architect/ArchitectDocSplitPane';
import { ArchitectAdrDrawer } from '../architect/ArchitectAdrDrawer';
import {
  ArchitectFilterBar,
  ArchitectFlowPlayerBar,
  ArchitectRecordDrawer,
  ArchitectVerifyDrawer,
} from '../architect/ArchitectMapOverlays';
import {
  IconArrow,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconDatabase,
  IconDownload,
  IconFilter,
  IconFlowGraph,
  IconFrame,
  IconHistory,
  IconLayers,
  IconMinus,
  IconPlay,
  IconPlus,
  IconSearch,
  IconSelect,
  IconShield,
  IconSidebarRight,
  IconUntangle,
} from '../icons/VelumIcons';
import { ArchitectStencilBadge } from './ShellAssetGlyphs';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import { StudioPopover } from '../ui/StudioPopover';

export type ArchitectRightTab = 'dsl' | 'studio' | 'inspector';

export interface ArchitectWorkbenchShellProps {
  theme: 'light' | 'dark';
  leftOpen: boolean;
  rightOpen: boolean;
  rightTab: ArchitectRightTab;
  rightWidth: number;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  onChangeRightTab: (tab: ArchitectRightTab) => void;
  onChangeRightWidth: (width: number) => void;
  // Stage 1: Split Doc | Canvas & Edit | Present Map Mode
  layoutMode: ArchitectLayoutMode;
  onChangeLayoutMode: (mode: ArchitectLayoutMode) => void;
  presentMode: boolean;
  onChangePresentMode: (present: boolean) => void;
  onChangeProposalMarkdown: (nextMarkdown: string) => void;
  // Stage 1: Hybrid Diagram-as-Code DSL & Manual Drag-Drop Overrides
  dslCode: string;
  dslOverrides: Record<string, ArchitectLayoutOverride>;
  onChangeDslCode: (nextCode: string) => void;
  onCompileDslToCanvas: (
    elements: ExcalidrawElement[],
    options: { replaceScene: boolean; summary: string; resetOverrides?: boolean; dslCode?: string }
  ) => void;
  onResetDslOverrides: () => void;
  // Stage 1: Live Map Filters
  mapFilters: ArchitectMapFilterState;
  mapFilterMatchCount: number;
  mapFilterTotalCount: number;
  showFiltersBar: boolean;
  onToggleFiltersBar: () => void;
  onChangeMapFilters: (next: ArchitectMapFilterState) => void;
  // Stage 1: Step-by-Step Playable Flows
  flows: ArchitectFlowDefinition[];
  activeFlowId: string | null;
  activeFlowStepIndex: number;
  isFlowAutoPlaying: boolean;
  showFlowBar: boolean;
  onToggleFlowBar: () => void;
  onSelectFlow: (flowId: string | null) => void;
  onFlowStepChange: (stepIndex: number) => void;
  onToggleFlowAutoPlay: () => void;
  onAutoGenerateFlow: () => void;
  // Stage 1: Diagram Verification & Custom Team Rules
  showVerifyDrawer: boolean;
  verifyOpenIssueCount: number;
  onToggleVerifyDrawer: () => void;
  customRules?: ArchitectCustomRule[];
  dismissedRuleIds?: string[];
  onUpdateCustomRules: (next: ArchitectCustomRule[]) => void;
  onToggleDismissRule: (ruleId: string) => void;
  onFocusElements: (elementIds: string[]) => void;
  onAutoFixIssues?: () => void;
  // Stage 1: Present Mode Record Slide-Over & Drill-Down Views
  inspectedRecordElement: ExcalidrawElement | null;
  onCloseRecordDrawer: () => void;
  onDrillDownPage: (pageId: string) => void;
  drillBreadcrumbs: Array<{ id: string; name: string }>;
  onNavigateBreadcrumb: (pageId: string) => void;
  onStepUpDrill?: () => void;
  // Stencils, Pages & Outline
  pages: ScenePage[];
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onLoadSampleBoard: () => void;
  allPageElements: ExcalidrawElement[];
  selectedIds: string[];
  selectedElements: ExcalidrawElement[];
  onSelectIds: (ids: string[]) => void;
  onFocusElement: (elementId: string) => void;
  viewportCenter: { x: number; y: number };
  onInsertElement: (el: ExcalidrawElement, label?: string) => void;
  // Center Engineering Action Pill
  tool: ElementType;
  onSelectTool: (tool: ElementType) => void;
  onAutoLayout: (dir: 'horizontal' | 'vertical') => void;
  onAutoArrange?: (dir: 'TB' | 'LR') => void;
  onAutoLegend: () => void;
  onSyncSchemaToAtlas?: () => void;
  // Zoom & Map
  zoomPct: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitCanvas: () => void;
  showMinimap: boolean;
  onToggleMinimap: () => void;
  // Embedded Docs & Code Split Pane props
  scene: SceneDocument;
  visibleElements: ExcalidrawElement[];
  folderContext?: string;
  folderName?: string;
  studioInitialTab: AIStudioTabId;
  studioInitialSubMode: ScopedAISubMode;
  auditFindings: AuditFinding[];
  onSetAuditFindings: (findings: AuditFinding[]) => void;
  onStageGhostPreview: (ghostElements: ExcalidrawElement[], summary: string) => void;
  onInsertStudioElements: (
    newElements: ExcalidrawElement[],
    replaceScene?: boolean,
    options?: { keepDrawerOpen?: boolean; zoomToFit?: boolean; summary?: string }
  ) => void;
  // Spec Inspector props
  onPatchSelected: (patch: Partial<ExcalidrawElement>, historyLabel?: string) => void;
  onEditErdTable: (el: ExcalidrawElement) => void;
  snapToPort: boolean;
  onToggleSnapToPort: () => void;
  gridStyle: CanvasGridStyle;
  onSetGridStyle: (style: CanvasGridStyle) => void;
  onOpenHistory: () => void;
  onOpenExport: () => void;
  // C4 Level, ADRs, Blast Radius & Drift Highlights
  c4Level: 'L1' | 'L2' | 'L3';
  onChangeC4Level: (level: 'L1' | 'L2' | 'L3') => void;
  adrs: ArchitectAdrItem[];
  showAdrDrawer: boolean;
  onToggleAdrDrawer: () => void;
  onAddAdr: (adr: Omit<ArchitectAdrItem, 'id' | 'code' | 'updatedAt'>) => void;
  onUpdateAdr: (adrId: string, patch: Partial<ArchitectAdrItem>) => void;
  onDeleteAdr: (adrId: string) => void;
  onToggleAdrLink: (adrId: string, elementId: string) => void;
  blastRadius: BlastRadiusResult | null;
  onRunBlastRadius: (elementId: string) => void;
  onClearBlastRadius: () => void;
  onHighlightDriftNodes?: (ids: string[]) => void;
  zenMode?: boolean;
  children: React.ReactNode;
}

const SHORT_STENCIL_LABELS: Record<string, string> = {
  'c4-person': 'Person',
  'c4-external': 'External',
  'c4-system': 'System',
  'c4-software-system': 'System',
  'c4-container': 'Container',
  'c4-component': 'Comp',
  'cloud-api-gateway': 'API GW',
  'cloud-load-balancer': 'Load Bal',
  'cloud-microservice': 'Service',
  'cloud-kafka': 'Kafka',
  'cloud-kafka-queue': 'Kafka',
  'cloud-redis': 'Redis',
  'cloud-redis-cache': 'Redis',
  'cloud-database': 'Postgres',
  'cloud-storage-cdn': 'Storage',
  'cloud-storage': 'Storage',
  'cloud-serverless': 'Lambda',
  'cloud-vpc-zone': 'VPC Zone',
  'cloud-vpc': 'VPC Zone',
  'cloud-swimlane': 'Swimlane',
};

const ICON_BADGE_CHOICES: { key: ArchitectureIconKey; label: string }[] = [
  { key: 'webapp', label: 'Web' },
  { key: 'gateway', label: 'Gateway' },
  { key: 'service', label: 'Service' },
  { key: 'database', label: 'DB' },
  { key: 'cache', label: 'Cache' },
  { key: 'queue', label: 'Queue' },
  { key: 'balancer', label: 'LB' },
  { key: 'lambda', label: 'Lambda' },
  { key: 'storage', label: 'Storage' },
  { key: 'auth', label: 'Auth' },
  { key: 'ai', label: 'AI' },
  { key: 'user', label: 'User' },
];

export function ArchitectWorkbenchShell({
  theme,
  leftOpen,
  rightOpen,
  rightTab,
  rightWidth,
  onToggleLeft,
  onToggleRight,
  onChangeRightTab,
  onChangeRightWidth,
  layoutMode,
  onChangeLayoutMode,
  presentMode,
  onChangePresentMode,
  onChangeProposalMarkdown,
  dslCode,
  dslOverrides,
  onChangeDslCode,
  onCompileDslToCanvas,
  onResetDslOverrides,
  mapFilters,
  mapFilterMatchCount,
  mapFilterTotalCount,
  showFiltersBar,
  onToggleFiltersBar,
  onChangeMapFilters,
  flows,
  activeFlowId,
  activeFlowStepIndex,
  isFlowAutoPlaying,
  showFlowBar,
  onToggleFlowBar,
  onSelectFlow,
  onFlowStepChange,
  onToggleFlowAutoPlay,
  onAutoGenerateFlow,
  showVerifyDrawer,
  verifyOpenIssueCount,
  onToggleVerifyDrawer,
  customRules,
  dismissedRuleIds,
  onUpdateCustomRules,
  onToggleDismissRule,
  onFocusElements,
  onAutoFixIssues,
  inspectedRecordElement,
  onCloseRecordDrawer,
  onDrillDownPage,
  drillBreadcrumbs,
  onNavigateBreadcrumb,
  onStepUpDrill,
  pages,
  activePageId,
  onSelectPage,
  onAddPage,
  onLoadSampleBoard,
  allPageElements,
  selectedIds,
  selectedElements,
  onSelectIds,
  onFocusElement,
  viewportCenter,
  onInsertElement,
  tool,
  onSelectTool,
  onAutoLayout,
  onAutoArrange,
  onAutoLegend,
  onSyncSchemaToAtlas,
  zoomPct,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitCanvas,
  showMinimap,
  onToggleMinimap,
  scene,
  visibleElements,
  folderContext,
  folderName,
  studioInitialTab,
  studioInitialSubMode,
  auditFindings,
  onSetAuditFindings,
  onStageGhostPreview,
  onInsertStudioElements,
  onPatchSelected,
  onEditErdTable,
  snapToPort,
  onToggleSnapToPort,
  gridStyle,
  onSetGridStyle,
  onOpenHistory,
  onOpenExport,
  c4Level,
  onChangeC4Level,
  adrs,
  showAdrDrawer,
  onToggleAdrDrawer,
  onAddAdr,
  onUpdateAdr,
  onDeleteAdr,
  onToggleAdrLink,
  blastRadius,
  onRunBlastRadius,
  onClearBlastRadius,
  onHighlightDriftNodes,
  zenMode = false,
  children,
}: ArchitectWorkbenchShellProps) {
  const [leftTab, setLeftTab] = useState<'stencils' | 'outline'>('stencils');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllStencils, setShowAllStencils] = useState(false);
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const dragStateRef = useRef<{ startX: number; startW: number } | null>(null);
  const overrideCount = Object.keys(dslOverrides || {}).length;
  const filtersActive = hasActiveMapFilters(mapFilters);
  const activeInspectCount =
    (filtersActive || showFiltersBar ? 1 : 0) +
    (showFlowBar ? 1 : 0) +
    (showAdrDrawer ? 1 : 0) +
    (showVerifyDrawer || verifyOpenIssueCount > 0 ? 1 : 0);
  const activeRightPaneOffset =
    !zenMode && !presentMode && layoutMode !== 'doc' && rightOpen
      ? Math.max(260, Math.min(560, rightWidth))
      : 0;

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragStateRef.current) return;
      const dx = dragStateRef.current.startX - e.clientX;
      const next = Math.max(260, Math.min(560, dragStateRef.current.startW + dx));
      onChangeRightWidth(next);
    };
    const onUp = () => {
      dragStateRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [onChangeRightWidth]);

  const q = searchQuery.trim().toLowerCase();

  const filteredCloud = useMemo(
    () =>
      ARCHITECT_CLOUD_INFRA_CATALOG.filter(
        (item) =>
          !q ||
          item.label.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q)
      ),
    [q]
  );

  const filteredC4 = useMemo(
    () =>
      ARCHITECT_C4_CATALOG.filter(
        (item) =>
          !q ||
          item.label.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          'c4'.includes(q)
      ),
    [q]
  );

  // Build hierarchical Outline: Frames -> VPC/Subnets -> Services
  const outlineTree = useMemo(() => {
    const frames = allPageElements.filter((e) => e.type === 'frame');
    const zones = allPageElements.filter(
      (e) => e.shapeVariant === 'vpc-boundary' || e.shapeVariant === 'swimlane'
    );
    const services = allPageElements.filter(
      (e) =>
        e.type !== 'frame' &&
        e.type !== 'arrow' &&
        e.type !== 'line' &&
        e.shapeVariant !== 'vpc-boundary' &&
        e.shapeVariant !== 'swimlane' &&
        (e.iconKey || e.subtitle || e.type === 'table' || e.shapeVariant === 'erd-table' || e.type === 'rectangle')
    );

    const usedZoneIds = new Set<string>();
    const usedServiceIds = new Set<string>();

    const isInside = (child: ExcalidrawElement, parent: ExcalidrawElement) => {
      const cb = getNormalizedBounds(child);
      const pb = getNormalizedBounds(parent);
      return (
        cb.centerX >= pb.minX &&
        cb.centerX <= pb.maxX &&
        cb.centerY >= pb.minY &&
        cb.centerY <= pb.maxY
      );
    };

    const frameGroups = frames.map((frame) => {
      const frameZones = zones.filter((z) => {
        if (usedZoneIds.has(z.id)) return false;
        if (isInside(z, frame)) {
          usedZoneIds.add(z.id);
          return true;
        }
        return false;
      });
      const zoneBranches = frameZones.map((zone) => {
        const zoneServices = services.filter((s) => {
          if (usedServiceIds.has(s.id)) return false;
          if (isInside(s, zone)) {
            usedServiceIds.add(s.id);
            return true;
          }
          return false;
        });
        return { zone, services: zoneServices };
      });
      const directServices = services.filter((s) => {
        if (usedServiceIds.has(s.id)) return false;
        if (isInside(s, frame)) {
          usedServiceIds.add(s.id);
          return true;
        }
        return false;
      });
      return { frame, zoneBranches, directServices };
    });

    const orphanServices = services.filter((s) => !usedServiceIds.has(s.id));
    return { frameGroups, orphanServices };
  }, [allPageElements]);

  const primary = selectedElements[0] ?? null;
  const isConnector = primary?.type === 'arrow' || primary?.type === 'line';
  const isErdTable = primary?.type === 'table' || primary?.shapeVariant === 'erd-table';

  const insertSubnet = () => {
    const base = createVpcBoundaryElement(viewportCenter, theme);
    const subnet: ExcalidrawElement = {
      ...base,
      width: 360,
      height: 220,
      text: 'Private Subnet · 10.0.2.0/24',
      roleLayer: 'Subnet Zone',
      strokeColor: '#A7F3D0',
      backgroundColor: 'rgba(16, 185, 129, 0.03)',
      textColor: '#047857',
    };
    onInsertElement(subnet, 'Insert Subnet Zone');
  };

  return (
    <div
      data-testid="architect-workbench-shell"
      className="relative flex-1 min-h-0 w-full flex flex-col overflow-hidden bg-[var(--velum-canvas)]"
    >
      <div className="flex-1 min-h-0 w-full flex overflow-hidden">
      {/* LEFT COLLAPSIBLE STENCIL & OUTLINE SIDEBAR (responsive 204-228px, flush 1px border) */}
      {!zenMode && !presentMode && layoutMode === 'canvas' && leftOpen && (
        <aside
          data-testid="architect-left-sidebar"
          onPointerDown={(e) => e.stopPropagation()}
          className="hidden sm:flex w-[204px] 2xl:w-[228px] shrink-0 h-full flex-col bg-[var(--velum-surface)] border-r border-[var(--velum-border)] select-none z-20"
        >
          {/* Tabs: [ Stencils | Outline ] */}
          <div className="h-[40px] px-2.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-1 shrink-0">
            <StudioSegmentedControl<'stencils' | 'outline'>
              ariaLabel="Sidebar Tabs"
              size="sm"
              value={leftTab}
              onChange={setLeftTab}
              options={[
                { id: 'stencils', label: 'Stencils', testId: 'architect-left-tab-stencils' },
                { id: 'outline', label: 'Outline', testId: 'architect-left-tab-outline' },
              ]}
            />
            <button
              type="button"
              title="Collapse Sidebar (⌘\)"
              aria-label="Collapse Architect Sidebar"
              onClick={onToggleLeft}
              className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
            >
              <IconChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {leftTab === 'stencils' ? (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="p-2.5 border-b border-[var(--velum-border)] shrink-0">
                <div className="relative">
                  <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    data-testid="architect-stencil-search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search C4, Redis, ERD..."
                    className="w-full h-7 pl-8 pr-2.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto velum-thin-scroll p-3 pb-8 space-y-4">
                {/* Core Architecture Shapes — Clean 2-column spacious grid */}
                {filteredCloud.length > 0 && (
                  <section className="space-y-2">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[11px] font-semibold text-[var(--velum-ink-secondary)]">
                        Core Infrastructure
                      </span>
                      <span className="text-[10.5px] font-mono-tabular text-[var(--velum-ink-muted)]">
                        {q || showAllStencils ? filteredCloud.length : Math.min(6, filteredCloud.length)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(q || showAllStencils ? filteredCloud : filteredCloud.slice(0, 6)).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`arch-stencil-${item.id}`}
                          title={`${item.label} (${item.subtitle})`}
                          onClick={() =>
                            onInsertElement(
                              createArchitectStencilElement(item.id, viewportCenter, theme),
                              `Insert ${item.label}`
                            )
                          }
                          className="h-[66px] px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                        >
                          <ArchitectStencilBadge iconKey={item.iconKey} id={item.id} theme={theme} />
                          <span className="text-[11px] font-medium text-[var(--velum-ink)] truncate max-w-full leading-none">
                            {SHORT_STENCIL_LABELS[item.id] || item.label.split(' ')[0]}
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {/* Essential Schema & Boundaries */}
                {(!q || 'erd table database sql subnet zone'.includes(q)) && (
                  <section className="space-y-2">
                    <div className="text-[11px] font-semibold text-[var(--velum-ink-secondary)] px-0.5">
                      Data &amp; Zones
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid="arch-stencil-erd-table"
                        title="Editable ERD Table (PK / FK rows)"
                        onClick={() =>
                          onInsertElement(
                            createErdTableElement(viewportCenter, theme, 'users'),
                            'Insert ERD Table'
                          )
                        }
                        className="h-[66px] px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                      >
                        <ArchitectStencilBadge id="erd-table" theme={theme} />
                        <span className="text-[11px] font-medium text-[var(--velum-ink)] leading-none">
                          ERD Table
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid="arch-stencil-subnet"
                        title="Private Subnet Zone"
                        onClick={insertSubnet}
                        className="h-[66px] px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                      >
                        <ArchitectStencilBadge iconKey="vpc" id="subnet" theme={theme} />
                        <span className="text-[11px] font-medium text-[var(--velum-ink)] leading-none">
                          VPC / Subnet
                        </span>
                      </button>
                    </div>
                  </section>
                )}

                {/* Expandable Extended C4 & Annotation Stencils */}
                {!q && (
                  <button
                    type="button"
                    data-testid="architect-more-stencils-btn"
                    onClick={() => setShowAllStencils((v) => !v)}
                    className="w-full h-8 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer"
                  >
                    {showAllStencils ? 'Show fewer stencils' : 'More C4 & Cloud stencils'}
                  </button>
                )}

                {(q || showAllStencils) && filteredC4.length > 0 && (
                  <section className="space-y-2">
                    <div className="text-[11px] font-semibold text-[var(--velum-ink-secondary)] px-0.5">
                      C4 Model &amp; Badges
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {filteredC4.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`arch-stencil-${item.id}`}
                          title={`${item.label} (${item.subtitle})`}
                          onClick={() =>
                            onInsertElement(
                              createArchitectStencilElement(item.id, viewportCenter, theme),
                              `Insert ${item.label}`
                            )
                          }
                          className="h-[64px] px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all"
                        >
                          <ArchitectStencilBadge iconKey={item.iconKey} id={item.id} theme={theme} />
                          <span className="text-[10.5px] font-medium text-[var(--velum-ink)] truncate max-w-full leading-none">
                            {SHORT_STENCIL_LABELS[item.id] || item.label.split(' ')[0]}
                          </span>
                        </button>
                      ))}
                      <button
                        type="button"
                        data-testid="arch-stencil-protocol-pill"
                        title="Protocol / SLA Metric Pill"
                        onClick={() =>
                          onInsertElement(
                            createSlaMetricPillElement(
                              viewportCenter,
                              theme,
                              ARCHITECT_PROTOCOL_PILLS[0]?.label || 'gRPC · p99 < 15ms'
                            ),
                            'Insert Protocol Pill'
                          )
                        }
                        className="h-[64px] px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all"
                      >
                        <ArchitectStencilBadge id="protocol-pill" theme={theme} />
                        <span className="text-[10.5px] font-medium text-[var(--velum-ink)] leading-none">
                          SLA Tag
                        </span>
                      </button>
                      <button
                        type="button"
                        data-testid="arch-stencil-status-badge"
                        title="Stakeholder Status Badge"
                        onClick={() =>
                          onInsertElement(
                            createStatusBadgeElement(
                              viewportCenter,
                              theme,
                              STATUS_BADGE_CATALOG[1]?.id || 'In Review'
                            ),
                            'Insert Status Badge'
                          )
                        }
                        className="h-[64px] px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all"
                      >
                        <ArchitectStencilBadge id="status-badge" theme={theme} />
                        <span className="text-[10.5px] font-medium text-[var(--velum-ink)] leading-none">
                          Status
                        </span>
                      </button>
                    </div>
                  </section>
                )}
              </div>
            </div>
          ) : (
            /* Outline Tab: Pages Switcher + Hierarchical Frames -> VPCs -> Services Tree */
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="p-2.5 border-b border-[var(--velum-border)] space-y-1.5 shrink-0">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Pages
                  </span>
                  <button
                    type="button"
                    data-testid="architect-add-page-btn"
                    onClick={onAddPage}
                    className="h-5 px-1.5 rounded text-[11px] font-medium text-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <IconPlus className="w-3 h-3" />
                    <span>New</span>
                  </button>
                </div>
                <div className="space-y-0.5 max-h-[116px] overflow-y-auto velum-thin-scroll">
                  {pages.map((page) => (
                    <button
                      key={page.id}
                      type="button"
                      onClick={() => onSelectPage(page.id)}
                      className={`w-full h-7 px-2 rounded-[6px] flex items-center justify-between text-[12px] cursor-pointer transition-colors ${
                        page.id === activePageId
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      <span className="truncate">{page.name}</span>
                      <span className="font-mono-tabular text-[10px] opacity-70">
                        {page.id === activePageId ? allPageElements.length : page.elements.filter((e) => !e.isDeleted).length}
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  data-testid="architect-load-sample-btn"
                  onClick={onLoadSampleBoard}
                  className="w-full h-7 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
                >
                  Load Sample Architecture
                </button>
              </div>

              <div className="flex-1 overflow-y-auto velum-thin-scroll p-2.5 space-y-2 text-[12px]">
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-1">
                  Architecture Outline
                </div>
                {outlineTree.frameGroups.map(({ frame, zoneBranches, directServices }) => (
                  <div key={frame.id} className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectIds([frame.id]);
                        onFocusElement(frame.id);
                      }}
                      className={`w-full h-7 px-2 rounded-[6px] flex items-center gap-1.5 text-left font-medium cursor-pointer ${
                        selectedIds.includes(frame.id)
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <IconFrame className="w-3.5 h-3.5 shrink-0 text-[var(--velum-ink-muted)]" />
                      <span className="truncate">{frame.frameName || 'Slide Frame'}</span>
                    </button>
                    {directServices.map((svc) => (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => {
                          onSelectIds([svc.id]);
                          onFocusElement(svc.id);
                        }}
                        className={`w-full h-6.5 pl-6 pr-2 rounded-[6px] flex items-center justify-between text-[11.5px] cursor-pointer ${
                          selectedIds.includes(svc.id)
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                            : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        <span className="truncate">{svc.text?.split('\n')[0] || svc.type}</span>
                      </button>
                    ))}
                    {zoneBranches.map(({ zone, services: zSvcs }) => (
                      <div key={zone.id} className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectIds([zone.id]);
                            onFocusElement(zone.id);
                          }}
                          className={`w-full h-6.5 pl-5 pr-2 rounded-[6px] flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer ${
                            selectedIds.includes(zone.id)
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                              : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-accent)] shrink-0" />
                          <span className="truncate">{zone.text?.split('·')[0]?.trim() || 'VPC Zone'}</span>
                        </button>
                        {zSvcs.map((svc) => (
                          <button
                            key={svc.id}
                            type="button"
                            onClick={() => {
                              onSelectIds([svc.id]);
                              onFocusElement(svc.id);
                            }}
                            className={`w-full h-6.5 pl-9 pr-2 rounded-[6px] flex items-center justify-between text-[11.5px] cursor-pointer ${
                              selectedIds.includes(svc.id)
                                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                                : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                            }`}
                          >
                            <span className="truncate">{svc.text?.split('\n')[0] || svc.type}</span>
                            {svc.subtitle && (
                              <span className="font-mono text-[9.5px] text-[var(--velum-ink-muted)] truncate max-w-[64px]">
                                {svc.subtitle.split('·')[0]}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                ))}
                {outlineTree.orphanServices.map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => {
                      onSelectIds([svc.id]);
                      onFocusElement(svc.id);
                    }}
                    className={`w-full h-7 px-2 rounded-[6px] flex items-center justify-between text-[11.5px] cursor-pointer ${
                      selectedIds.includes(svc.id)
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    <span className="truncate">{svc.text?.split('\n')[0] || svc.type}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      )}

      {/* COLLAPSIBLE SPLIT DOC + CANVAS RFC PANE */}
      {layoutMode !== 'canvas' && (
        <div
          className={
            layoutMode === 'doc'
              ? 'flex-1 min-w-0 h-full overflow-hidden'
              : 'w-[38%] min-w-[300px] xl:min-w-[360px] max-w-[480px] shrink-0 h-full overflow-hidden'
          }
        >
          <ArchitectDocSplitPane
            boardTitle={scene.title}
            markdown={scene.proposalMarkdown || ''}
            pages={pages}
            activePageId={activePageId}
            allPageElements={allPageElements}
            theme={theme}
            onChangeMarkdown={onChangeProposalMarkdown}
            onSelectPage={(pageId) => {
              onSelectPage(pageId);
              if (layoutMode === 'doc') onChangeLayoutMode('split');
            }}
            onCompileDslSnippet={(snippetCode) => {
              const compiled = compileArchitectDslToElements(snippetCode, { manualOverrides: {} });
              if (compiled.elements.length > 0) {
                onCompileDslToCanvas(compiled.elements, {
                  replaceScene: true,
                  resetOverrides: true,
                  dslCode: snippetCode,
                  summary: `Compiled embedded RFC diagram (${compiled.elements.length} elements)`,
                });
                if (layoutMode === 'doc') onChangeLayoutMode('split');
              }
            }}
          />
        </div>
      )}

      {/* CENTER PRECISION ARCHITECTURE CANVAS */}
      {layoutMode !== 'doc' && (
      <div className="relative flex-1 min-w-0 h-full overflow-hidden">
        {children}

        {!zenMode && (
          <div className="pointer-events-none absolute top-3 left-3 right-3 z-30 flex items-center justify-between gap-2 select-none">
            {/* Top-left Canvas HUD: Stencils Expand + Doc/Split/Canvas Switcher */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex items-center gap-1.5 min-w-0"
            >
              {!presentMode && layoutMode === 'canvas' && !leftOpen && (
                <button
                  type="button"
                  data-testid="architect-expand-left-btn"
                  onClick={onToggleLeft}
                  className="hidden sm:flex h-8 px-2.5 rounded-[8px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-[var(--shadow-l1)] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <IconLayers className="w-3.5 h-3.5" />
                  <span>Stencils</span>
                </button>
              )}
              <StudioSegmentedControl<ArchitectLayoutMode>
                ariaLabel="Document and Canvas Layout"
                size="sm"
                value={layoutMode}
                onChange={onChangeLayoutMode}
                options={[
                  { id: 'doc', label: 'Doc', testId: 'architect-layout-doc' },
                  { id: 'split', label: 'Split', testId: 'architect-layout-split' },
                  { id: 'canvas', label: 'Canvas', testId: 'architect-layout-canvas' },
                ]}
              />
            </div>

            {/* Top-center HUD: Present Map Banner or C4 Breadcrumbs */}
            <div className="pointer-events-auto flex items-center justify-center min-w-0">
              {presentMode ? (
                <div
                  data-testid="architect-present-mode-banner"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="h-8 px-3 rounded-[8px] bg-[var(--velum-surface)]/95 backdrop-blur-md border border-[var(--velum-accent)]/35 shadow-[var(--shadow-l2)] flex items-center gap-2 text-[11.5px] text-[var(--velum-ink)]"
                >
                  <span className="w-2 h-2 rounded-full bg-[var(--velum-accent)] shrink-0" />
                  <span className="truncate">
                    <strong>Explore Map</strong> — Click any component to inspect or drill down
                  </span>
                </div>
              ) : (drillBreadcrumbs.length > 1 || c4Level !== 'L2') ? (
                <nav
                  aria-label="C4 Drill-Down Breadcrumbs"
                  data-testid="architect-c4-breadcrumb-bar"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="h-8 px-2.5 rounded-[8px] bg-[var(--velum-surface)]/95 backdrop-blur-md border border-[var(--velum-border)] shadow-[var(--shadow-l1)] flex items-center gap-2 text-[12px] text-[var(--velum-ink)] max-w-full"
                >
                  <span className="px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-mono-tabular text-[10px] font-bold shrink-0">
                    {c4Level}
                  </span>
                  <div className="flex items-center gap-1 min-w-0 truncate">
                    {drillBreadcrumbs.map((crumb, idx) => (
                      <React.Fragment key={`bar-${crumb.id}_${idx}`}>
                        {idx > 0 && <IconChevronRight className="w-3 h-3 shrink-0 text-[var(--velum-ink-muted)]" />}
                        <button
                          type="button"
                          onClick={() => onNavigateBreadcrumb(crumb.id)}
                          className={`truncate cursor-pointer hover:text-[var(--velum-accent-ink)] ${
                            idx === drillBreadcrumbs.length - 1 ? 'font-semibold text-[var(--velum-ink)]' : 'text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          {crumb.name}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                  {onStepUpDrill && (
                    <button
                      type="button"
                      data-testid="architect-drill-up-btn"
                      onClick={onStepUpDrill}
                      className="h-6 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent-ink)] text-[11px] font-semibold shrink-0 cursor-pointer transition-colors"
                    >
                      Up 1 Level
                    </button>
                  )}
                </nav>
              ) : null}
            </div>

            {/* Top-right Canvas HUD: Edit/Explore Map + View & Audit Popover */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex items-center gap-1.5 shrink-0"
            >
              <StudioSegmentedControl<'edit' | 'present'>
                ariaLabel="Architecture Map Interaction Mode"
                size="sm"
                value={presentMode ? 'present' : 'edit'}
                onChange={(m) => onChangePresentMode(m === 'present')}
                options={[
                  { id: 'edit', label: 'Edit', testId: 'architect-mode-edit' },
                  { id: 'present', label: 'Explore', testId: 'architect-mode-present' },
                ]}
              />

              <StudioPopover
                open={viewMenuOpen}
                onOpenChange={setViewMenuOpen}
                align="right"
                widthClass="w-64"
                ariaLabel="View and Architecture Inspection"
                testId="architect-view-audit-popover"
                trigger={
                  <button
                    type="button"
                    data-testid="architect-view-audit-btn"
                    aria-expanded={viewMenuOpen}
                    onClick={() => setViewMenuOpen((v) => !v)}
                    className={`h-[28px] px-2.5 rounded-[7px] border text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-[var(--shadow-l1)] ${
                      viewMenuOpen || activeInspectCount > 0 || c4Level !== 'L2'
                        ? 'border-[var(--velum-accent)]/50 bg-[var(--velum-surface)] text-[var(--velum-ink)]'
                        : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    <IconShield className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                    <span>Inspect</span>
                    {activeInspectCount > 0 && (
                      <span className="px-1.5 py-0 rounded-full bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-mono-tabular text-[10px] font-semibold">
                        {activeInspectCount}
                      </span>
                    )}
                    <IconChevronDown className="w-3 h-3 opacity-60" />
                  </button>
                }
              >
                <div className="p-1.5 space-y-2 text-[12px]">
                  <div className="space-y-1">
                    <div className="px-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      C4 Abstraction Level
                    </div>
                    <StudioSegmentedControl<'L1' | 'L2' | 'L3'>
                      ariaLabel="C4 Architecture Level"
                      size="sm"
                      className="w-full justify-between"
                      value={c4Level}
                      onChange={onChangeC4Level}
                      options={[
                        { id: 'L1', label: 'L1 Context', testId: 'architect-c4-level-L1' },
                        { id: 'L2', label: 'L2 Container', testId: 'architect-c4-level-L2' },
                        { id: 'L3', label: 'L3 Detail', testId: 'architect-c4-level-L3' },
                      ]}
                    />
                  </div>

                  <div className="h-px bg-[var(--velum-border)]" />

                  <div className="space-y-0.5">
                    <button
                      type="button"
                      data-testid="architect-toggle-filters-btn"
                      onClick={() => {
                        onToggleFiltersBar();
                        setViewMenuOpen(false);
                      }}
                      className={`w-full h-8 px-2 rounded-[6px] flex items-center justify-between cursor-pointer transition-colors ${
                        showFiltersBar || filtersActive
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                          : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconFilter className="w-3.5 h-3.5" />
                        <span>Map Filters</span>
                      </span>
                      <span className="font-mono-tabular text-[10.5px] text-[var(--velum-ink-muted)]">
                        {filtersActive ? `${mapFilterMatchCount}/${mapFilterTotalCount}` : showFiltersBar ? 'On' : 'Off'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="architect-toggle-flows-btn"
                      onClick={() => {
                        onToggleFlowBar();
                        setViewMenuOpen(false);
                      }}
                      className={`w-full h-8 px-2 rounded-[6px] flex items-center justify-between cursor-pointer transition-colors ${
                        showFlowBar
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                          : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconPlay className="w-3.5 h-3.5" />
                        <span>Playable Flows</span>
                      </span>
                      <span className="font-mono-tabular text-[10.5px] text-[var(--velum-ink-muted)]">
                        {flows.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="architect-toggle-adrs-btn"
                      onClick={() => {
                        onToggleAdrDrawer();
                        setViewMenuOpen(false);
                      }}
                      className={`w-full h-8 px-2 rounded-[6px] flex items-center justify-between cursor-pointer transition-colors ${
                        showAdrDrawer
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                          : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconLayers className="w-3.5 h-3.5" />
                        <span>Architecture Decisions (ADRs)</span>
                      </span>
                      {adrs.length > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-[var(--velum-surface-muted)] font-mono-tabular text-[10px] font-semibold">
                          {adrs.length}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid="architect-toggle-verify-btn"
                      onClick={() => {
                        onToggleVerifyDrawer();
                        setViewMenuOpen(false);
                      }}
                      className={`w-full h-8 px-2 rounded-[6px] flex items-center justify-between cursor-pointer transition-colors ${
                        showVerifyDrawer
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                          : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconShield className="w-3.5 h-3.5" />
                        <span>Diagram Verification</span>
                      </span>
                      {verifyOpenIssueCount > 0 && (
                        <span
                          data-testid="architect-verify-issue-badge"
                          className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono-tabular text-[10px] font-bold"
                        >
                          {verifyOpenIssueCount}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </StudioPopover>
            </div>
          </div>
        )}

        {/* FLOATING INTERACTIVE MAP OVERLAYS (Blast Radius, Live Filter Bar, Playable Flow Bar) */}
        {!zenMode && (blastRadius || showFiltersBar || showFlowBar) && (
          <div className="pointer-events-none absolute bottom-14 left-3 right-3 z-30 flex flex-col items-center gap-2">
            {blastRadius && (
              <div
                data-testid="architect-blast-radius-card"
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto max-w-[min(780px,calc(100%-24px))] rounded-[10px] bg-[var(--velum-surface)]/95 backdrop-blur-md border border-[var(--velum-border-strong)] shadow-[var(--shadow-l2)] px-3.5 py-2.5 flex flex-wrap items-center gap-2.5 text-[11.5px]"
              >
                <div className="flex items-center gap-1.5 font-semibold text-[var(--velum-ink)]">
                  <span className="w-2 h-2 rounded-full bg-[var(--velum-accent)]" />
                  <span>Blast Radius: {blastRadius.focusName}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="px-2 py-0.5 rounded-[4px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[var(--velum-ink)] font-mono text-[10px] font-semibold">
                    {blastRadius.upstreamList.length} Upstream
                  </span>
                  {blastRadius.upstreamList.slice(0, 3).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        onSelectIds([u.id]);
                        onFocusElement(u.id);
                      }}
                      className="px-2 py-0.5 rounded-[6px] border border-[var(--velum-border)] text-[10.5px] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      {u.name}
                    </button>
                  ))}
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-semibold ml-1">
                    {blastRadius.downstreamList.length} Downstream
                  </span>
                  {blastRadius.downstreamList.slice(0, 3).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        onSelectIds([d.id]);
                        onFocusElement(d.id);
                      }}
                      className="px-1.5 py-0.5 rounded border border-amber-500/30 text-[10.5px] text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 cursor-pointer"
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  data-testid="architect-blast-radius-clear"
                  onClick={onClearBlastRadius}
                  className="ml-auto h-6 px-2 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[10.5px] font-semibold text-[var(--velum-ink-secondary)] cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}

            {showFiltersBar && (
              <ArchitectFilterBar
                elements={allPageElements}
                filters={mapFilters}
                matchedCount={mapFilterMatchCount}
                totalModelCount={mapFilterTotalCount}
                onChangeFilters={onChangeMapFilters}
                onClose={onToggleFiltersBar}
              />
            )}

            {showFlowBar && (
              <ArchitectFlowPlayerBar
                flows={flows}
                activeFlowId={activeFlowId}
                activeStepIndex={activeFlowStepIndex}
                isAutoPlaying={isFlowAutoPlaying}
                onSelectFlow={onSelectFlow}
                onStepChange={onFlowStepChange}
                onToggleAutoPlay={onToggleFlowAutoPlay}
                onAutoGenerateFlow={onAutoGenerateFlow}
                onClose={onToggleFlowBar}
              />
            )}
          </div>
        )}

        {/* BOTTOM HUD ROW: COMPACT ENGINEERING ACTION PILL + INLINE OVERRIDE CHIP + ZOOM STRIP */}
        {!zenMode && !presentMode && (
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-30 flex items-center justify-between gap-2">
            <div className="hidden xl:block shrink-0 w-1" />

            <div
              role="toolbar"
              aria-label="Architect Engineering Actions"
              data-testid="architect-bottom-action-pill"
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto mx-auto flex items-center gap-0.5 p-1 rounded-[10px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-[var(--shadow-l2)] select-none min-w-0 max-w-[calc(100%-176px)] xl:max-w-full overflow-x-auto no-scrollbar"
            >
              <button
                type="button"
                data-testid="arch-tool-selection"
                title="Select (V)"
                onClick={() => onSelectTool('selection')}
                className={`h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tool === 'selection'
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                <IconSelect className="w-3.5 h-3.5" />
                <span className="hidden 2xl:inline">Select</span>
              </button>

              <button
                type="button"
                data-testid="arch-tool-arrow"
                title="Connect Services (A)"
                onClick={() => onSelectTool('arrow')}
                className={`h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tool === 'arrow'
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                <IconArrow className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Connect</span>
              </button>

              <button
                type="button"
                data-testid="arch-tool-zone"
                title="Insert VPC / Zone Frame (F)"
                onClick={() =>
                  onInsertElement(createVpcBoundaryElement(viewportCenter, theme), 'Insert VPC Zone Frame')
                }
                className="h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <IconFrame className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Zone</span>
              </button>

              <button
                type="button"
                data-testid="arch-tool-erd"
                title="Insert Editable ERD Table"
                onClick={() =>
                  onInsertElement(createErdTableElement(viewportCenter, theme, 'orders'), 'Insert ERD Table')
                }
                className="h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <IconDatabase className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">ERD</span>
              </button>

              <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5 shrink-0" />

              <button
                type="button"
                data-testid="architect-auto-arrange-btn"
                title="Hierarchical Auto-Arrange Graph"
                onClick={() => (onAutoArrange ? onAutoArrange('LR') : onAutoLayout('horizontal'))}
                className="h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <IconUntangle className="w-3.5 h-3.5" />
                <span>Arrange</span>
              </button>

              <button
                type="button"
                data-testid="architect-auto-layout-lr"
                title="Auto-Layout Left → Right"
                onClick={() => onAutoLayout('horizontal')}
                className="h-7 px-1.5 rounded-[6px] inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>LR</span>
              </button>

              <button
                type="button"
                data-testid="architect-auto-layout-td"
                title="Auto-Layout Top → Down"
                onClick={() => onAutoLayout('vertical')}
                className="h-7 px-1.5 rounded-[6px] inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>TD</span>
              </button>

              <button
                type="button"
                data-testid="architect-auto-legend-btn"
                title="Generate Architecture Legend"
                onClick={onAutoLegend}
                className="h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Legend</span>
              </button>
            </div>

            {/* BOTTOM-RIGHT: INLINE OVERRIDE CHIP + MINIMAL ZOOM STRIP */}
            <div className="hidden md:flex shrink-0 items-center gap-1.5">
              {overrideCount > 0 && (
                <div
                  data-testid="architect-manual-layout-banner"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="pointer-events-auto h-8 px-2.5 rounded-[8px] bg-[var(--velum-surface)] border border-amber-500/40 shadow-[var(--shadow-l1)] flex items-center gap-2 text-[11px] text-[var(--velum-ink)] select-none"
                >
                  <span className="font-mono-tabular font-medium text-amber-700 dark:text-amber-300">
                    {overrideCount} moved
                  </span>
                  <button
                    type="button"
                    data-testid="architect-canvas-reset-layout-btn"
                    onClick={onResetDslOverrides}
                    className="h-5 px-2 rounded-[5px] bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-[10.5px] font-semibold cursor-pointer transition-colors"
                  >
                    Reset
                  </button>
                </div>
              )}

              <div
                data-testid="architect-zoom-strip"
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto flex shrink-0 h-8 px-1 rounded-[8px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-[var(--shadow-l1)] items-center gap-0.5 text-[11.5px] select-none"
              >
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={onZoomOut}
                  className="w-6.5 h-6.5 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  <IconMinus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={onResetZoom}
                  className="px-1.5 h-6.5 rounded-[6px] font-mono-tabular font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  {zoomPct}%
                </button>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={onZoomIn}
                  className="w-6.5 h-6.5 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  <IconPlus className="w-3 h-3" />
                </button>
                <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />
                <button
                  type="button"
                  onClick={onFitCanvas}
                  className="px-1.5 h-6.5 rounded-[6px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                >
                  Fit
                </button>
                <button
                  type="button"
                  data-testid="architect-toggle-map-btn"
                  onClick={onToggleMinimap}
                  className={`px-1.5 h-6.5 rounded-[6px] font-medium cursor-pointer transition-colors ${
                    showMinimap
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                      : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  Map
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* PRESENT MODE RECORD SLIDE-OVER, ADRs & DIAGRAM VERIFICATION DRAWERS */}
      {presentMode && inspectedRecordElement && (
        <ArchitectRecordDrawer
          element={inspectedRecordElement}
          allElements={allPageElements}
          pages={pages}
          rightOffsetPx={activeRightPaneOffset}
          onDrillDownPage={onDrillDownPage}
          onFocusElement={(id) => {
            onSelectIds([id]);
            onFocusElement(id);
          }}
          onClose={onCloseRecordDrawer}
        />
      )}

      {showAdrDrawer && (
        <ArchitectAdrDrawer
          adrs={adrs}
          elements={allPageElements}
          selectedIds={selectedIds}
          rightOffsetPx={activeRightPaneOffset}
          onAddAdr={onAddAdr}
          onUpdateAdr={onUpdateAdr}
          onDeleteAdr={onDeleteAdr}
          onToggleLinkElement={onToggleAdrLink}
          onFocusElement={(id) => {
            onSelectIds([id]);
            onFocusElement(id);
          }}
          onClose={onToggleAdrDrawer}
        />
      )}

      {showVerifyDrawer && (
        <ArchitectVerifyDrawer
          elements={allPageElements}
          customRules={customRules}
          dismissedRuleIds={dismissedRuleIds}
          rightOffsetPx={activeRightPaneOffset}
          onUpdateCustomRules={onUpdateCustomRules}
          onToggleDismissRule={onToggleDismissRule}
          onFocusElements={onFocusElements}
          onAutoFixIssues={onAutoFixIssues}
          onClose={onToggleVerifyDrawer}
        />
      )}

      {/* RIGHT RESIZABLE SPLIT PANE (360px default, 260-560px draggable divider) */}
      {!zenMode && !presentMode && layoutMode !== 'doc' && rightOpen && (
        <aside
          data-testid="architect-right-split-pane"
          style={{ width: `${Math.max(260, Math.min(560, rightWidth))}px` }}
          onPointerDown={(e) => e.stopPropagation()}
          className="hidden md:flex max-w-[300px] 2xl:max-w-[560px] shrink-0 h-full relative flex-col bg-[var(--velum-surface)] border-l border-[var(--velum-border)] select-none z-20"
        >
          {/* Draggable Resize Divider */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize Split Pane"
            data-testid="architect-split-resizer"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              dragStateRef.current = { startX: e.clientX, startW: rightWidth };
            }}
            className="absolute left-0 top-0 bottom-0 w-1.5 -ml-0.5 cursor-col-resize hover:bg-[var(--velum-accent)]/45 transition-colors z-30"
          />

          {/* Top Tabs: [ Code & Schema | Properties ] + Collapse */}
          <div className="h-[40px] px-2.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--velum-surface)]">
            <StudioSegmentedControl<ArchitectRightTab>
              ariaLabel="Architect Right Panel Tabs"
              size="sm"
              className="flex-1"
              value={rightTab === 'studio' ? 'dsl' : rightTab}
              onChange={onChangeRightTab}
              options={[
                { id: 'dsl', label: 'Code & Schema', testId: 'architect-right-tab-dsl' },
                { id: 'inspector', label: 'Properties', testId: 'architect-right-tab-inspector' },
              ]}
            />
            <button
              type="button"
              title="Collapse Panel"
              aria-label="Collapse Right Split Pane"
              onClick={onToggleRight}
              className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0"
            >
              <IconChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Pane Content */}
          {rightTab === 'dsl' ? (
            <div className="flex-1 min-h-0 overflow-hidden">
              <ArchitectDslPanel
                boardTitle={scene.title}
                dslCode={dslCode}
                manualOverrides={dslOverrides}
                liveElements={allPageElements}
                onChangeDslCode={onChangeDslCode}
                onCompileToCanvas={onCompileDslToCanvas}
                onResetLayoutOverrides={onResetDslOverrides}
                onHighlightDriftNodes={onHighlightDriftNodes}
                onSyncSchemaToAtlas={onSyncSchemaToAtlas}
                onFocusElement={(id) => {
                  onSelectIds([id]);
                  onFocusElement(id);
                }}
              />
            </div>
          ) : rightTab === 'studio' ? (
            <div className="flex-1 min-h-0 overflow-hidden">
              <AIStudioDrawer
                isOpen={true}
                embedded={true}
                initialTab={studioInitialTab}
                initialSubMode={studioInitialSubMode}
                scene={scene}
                currentElements={visibleElements}
                selectedElements={selectedElements}
                workspaceMode="pro"
                folderContext={folderContext}
                folderName={folderName}
                appTheme={theme}
                auditFindings={auditFindings}
                onSetAuditFindings={onSetAuditFindings}
                onStageGhostPreview={onStageGhostPreview}
                onInsertElements={onInsertStudioElements}
                onClose={onToggleRight}
              />
            </div>
          ) : (
            <div
              data-testid="architect-spec-inspector"
              className="flex-1 overflow-y-auto velum-thin-scroll divide-y divide-[var(--velum-border)] text-[12px]"
            >
              {primary ? (
                <>
                  <section className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                        Node Specification
                      </span>
                      {primary.roleLayer && (
                        <span className="px-2 py-0.5 rounded bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-mono text-[10px] font-semibold">
                          {primary.roleLayer}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-[var(--velum-ink-secondary)]">Service / Zone Name</span>
                        <input
                          type="text"
                          data-testid="arch-spec-name"
                          value={primary.text || ''}
                          onChange={(e) => onPatchSelected({ text: e.target.value }, 'Rename Node')}
                          className="w-full h-7 px-2.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                        />
                      </label>

                      {!isConnector && (
                        <>
                          <label className="block space-y-1">
                            <span className="text-[11px] text-[var(--velum-ink-secondary)]">
                              Tech Stack Subtitle (Monospace)
                            </span>
                            <input
                              type="text"
                              data-testid="arch-spec-subtitle"
                              value={primary.subtitle || ''}
                              placeholder="e.g. Go · gRPC · PostgreSQL 16"
                              onChange={(e) => onPatchSelected({ subtitle: e.target.value }, 'Update Tech Stack')}
                              className="w-full h-7 px-2.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] font-mono text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                            />
                          </label>

                          <label className="block space-y-1">
                            <span className="text-[11px] text-[var(--velum-ink-secondary)]">
                              Role / CIDR Layer
                            </span>
                            <input
                              type="text"
                              data-testid="arch-spec-role"
                              value={primary.roleLayer || ''}
                              placeholder="e.g. Compute · 10.0.1.0/24"
                              onChange={(e) => onPatchSelected({ roleLayer: e.target.value }, 'Update Role Layer')}
                              className="w-full h-7 px-2.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] font-mono text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                            />
                          </label>

                          <div className="grid grid-cols-2 gap-1.5">
                            <label className="block space-y-1">
                              <span className="text-[11px] text-[var(--velum-ink-secondary)]">Owner Team</span>
                              <input
                                type="text"
                                data-testid="arch-spec-owner"
                                value={primary.ownerName || ''}
                                placeholder="Platform"
                                onChange={(e) => onPatchSelected({ ownerName: e.target.value }, 'Update Owner Team')}
                                className="w-full h-7 px-2 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-[11px] text-[var(--velum-ink-secondary)]">SLA Target</span>
                              <input
                                type="text"
                                data-testid="arch-spec-sla"
                                value={primary.slaMetric || ''}
                                placeholder="99.99%"
                                onChange={(e) => onPatchSelected({ slaMetric: e.target.value }, 'Update SLA Target')}
                                className="w-full h-7 px-2 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] font-mono text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                              />
                            </label>
                          </div>

                          <label className="block space-y-1">
                            <span className="text-[11px] text-[var(--velum-ink-secondary)]">
                              Drill-Down Linked View
                            </span>
                            <select
                              data-testid="arch-spec-drill-view"
                              value={primary.linkTarget?.kind === 'page' ? primary.linkTarget.targetId : ''}
                              onChange={(e) => {
                                const targetId = e.target.value;
                                if (!targetId) {
                                  onPatchSelected({ linkTarget: undefined }, 'Clear Drill-Down View');
                                  return;
                                }
                                const targetPage = pages.find((p) => p.id === targetId);
                                onPatchSelected(
                                  {
                                    linkTarget: {
                                      kind: 'page',
                                      targetId,
                                      label: targetPage?.name || 'Child View',
                                    },
                                  },
                                  'Bind Drill-Down View'
                                );
                              }}
                              className="w-full h-7 px-2 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                            >
                              <option value="">None (Inspect Record Only)</option>
                              {pages
                                .filter((p) => p.id !== activePageId)
                                .map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                            </select>
                          </label>

                          <label className="block space-y-1">
                            <span className="text-[11px] text-[var(--velum-ink-secondary)]">
                              Tags (comma-separated, filterable)
                            </span>
                            <input
                              type="text"
                              data-testid="arch-spec-tags"
                              value={(primary.tags || []).join(', ')}
                              placeholder="pci, edge, public-api"
                              onChange={(e) => {
                                const tags = e.target.value
                                  .split(',')
                                  .map((t) => t.trim().replace(/^#/, ''))
                                  .filter(Boolean);
                                onPatchSelected({ tags }, 'Update Node Tags');
                              }}
                              className="w-full h-7 px-2.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] font-mono text-[11px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                            />
                          </label>

                          <button
                            type="button"
                            data-testid="arch-spec-blast-radius-btn"
                            onClick={() => onRunBlastRadius(primary.id)}
                            className="w-full h-7 px-3 rounded-[6px] border border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)] hover:opacity-90 text-[var(--velum-accent)] text-[11.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <IconFlowGraph className="w-3.5 h-3.5" />
                            <span>Inspect Blast Radius Impact</span>
                          </button>
                        </>
                      )}
                    </div>

                    {isErdTable && (
                      <button
                        type="button"
                        data-testid="arch-spec-edit-erd-btn"
                        onClick={() => onEditErdTable(primary)}
                        className="w-full h-7 px-3 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <IconDatabase className="w-3.5 h-3.5" />
                        <span>Edit ERD Columns (PK / FK)</span>
                      </button>
                    )}
                  </section>

                  {/* Colored Icon Badge Picker */}
                  {!isConnector && !isErdTable && (
                    <section className="p-3.5 space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                        Service Icon Badge
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {ICON_BADGE_CHOICES.map((ic) => (
                          <button
                            key={ic.key}
                            type="button"
                            onClick={() => onPatchSelected({ iconKey: ic.key }, 'Change Service Icon')}
                            className={`p-1.5 rounded-[6px] border flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                              primary.iconKey === ic.key
                                ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]'
                                : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)]'
                            }`}
                          >
                            <ArchitectStencilBadge iconKey={ic.key} id={ic.key} theme={theme} />
                            <span className="text-[9.5px] font-medium text-[var(--velum-ink-secondary)]">
                              {ic.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Connector Routing & ERD Cardinality */}
                  {isConnector && (
                    <section className="p-3.5 space-y-3">
                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          ERD Cardinality
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {(
                            [
                              { id: '1:1', start: 'one-mandatory', end: 'one-mandatory' },
                              { id: '1:N', start: 'one-mandatory', end: 'many-mandatory' },
                              { id: 'N:1', start: 'many-mandatory', end: 'one-mandatory' },
                              { id: 'N:M', start: 'many-mandatory', end: 'many-mandatory' },
                            ] as const
                          ).map((preset) => {
                            const isActive =
                              primary.startArrowhead === preset.start &&
                              (primary.endArrowhead === preset.end ||
                                (preset.end === 'many-mandatory' && primary.endArrowhead === 'many-optional'));
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                data-testid={`arch-cardinality-${preset.id.replace(':', '-')}`}
                                onClick={() =>
                                  onPatchSelected(
                                    {
                                      startArrowhead: preset.start,
                                      endArrowhead: preset.end,
                                    },
                                    `Set Cardinality ${preset.id}`
                                  )
                                }
                                className={`h-7 rounded-[6px] font-mono text-[11px] font-semibold cursor-pointer ${
                                  isActive
                                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] border border-[var(--velum-accent)]/40'
                                    : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                                }`}
                              >
                                {preset.id}
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          data-testid="arch-cardinality-nullable"
                          onClick={() => {
                            const currentlyOptional =
                              primary.endArrowhead === 'many-optional' ||
                              primary.endArrowhead === 'one-optional' ||
                              primary.startArrowhead === 'one-optional';
                            onPatchSelected(
                              {
                                endArrowhead:
                                  primary.endArrowhead === 'many-mandatory' || primary.endArrowhead === 'crowsfoot'
                                    ? 'many-optional'
                                    : primary.endArrowhead === 'many-optional'
                                    ? 'many-mandatory'
                                    : primary.endArrowhead === 'one-optional'
                                    ? 'one-mandatory'
                                    : 'one-optional',
                              },
                              currentlyOptional ? 'Set Mandatory FK' : 'Set Nullable FK'
                            );
                          }}
                          className={`w-full h-7 px-2.5 rounded-[6px] border text-[11px] font-medium flex items-center justify-between cursor-pointer ${
                            primary.endArrowhead === 'many-optional' || primary.endArrowhead === 'one-optional'
                              ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          <span>Nullable Relationship (0..N)</span>
                          <span className="font-mono text-[10px]">
                            {primary.endArrowhead === 'many-optional' || primary.endArrowhead === 'one-optional' ? 'YES' : 'NO'}
                          </span>
                        </button>
                      </div>

                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          Connector Routing
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              { id: 'elbow' as ArrowRouting, label: 'Orthogonal' },
                              { id: 'curved' as ArrowRouting, label: 'Curved' },
                              { id: 'straight' as ArrowRouting, label: 'Straight' },
                            ] as const
                          ).map((rt) => (
                            <button
                              key={rt.id}
                              type="button"
                              data-testid={`arch-routing-${rt.id}`}
                              onClick={() => onPatchSelected({ arrowRouting: rt.id }, 'Connector Routing')}
                              className={`h-7.5 rounded-[6px] text-[11px] font-medium cursor-pointer ${
                                (primary.arrowRouting || 'elbow') === rt.id
                                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                                  : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                              }`}
                            >
                              {rt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-[var(--velum-ink-secondary)]">Protocol Label</span>
                        <input
                          type="text"
                          data-testid="arch-connector-label-input"
                          value={primary.text || ''}
                          placeholder="HTTPS · gRPC · SQL · Kafka"
                          onChange={(e) => onPatchSelected({ text: e.target.value }, 'Protocol Label')}
                          className="w-full h-8 px-2.5 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] font-mono text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                        />
                      </label>
                    </section>
                  )}
                </>
              ) : (
                /* Nothing Selected: Architecture Precision Controls */
                <>
                  <section className="p-3.5 space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Precision Engine
                    </div>
                    <button
                      type="button"
                      onClick={onToggleSnapToPort}
                      className={`w-full h-8 px-2.5 rounded-[8px] border flex items-center justify-between text-[12px] font-medium cursor-pointer ${
                        snapToPort
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      <span>Snap Connectors to Ports</span>
                      <span className="font-mono text-[10.5px]">{snapToPort ? 'ON' : 'OFF'}</span>
                    </button>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'grid' as CanvasGridStyle, label: 'Engineering Grid' },
                          { id: 'blueprint' as CanvasGridStyle, label: 'Blueprint' },
                          { id: 'dots' as CanvasGridStyle, label: 'Dot Grid' },
                          { id: 'none' as CanvasGridStyle, label: 'None' },
                        ] as const
                      ).map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => onSetGridStyle(g.id)}
                          className={`h-7 rounded-[6px] text-[11px] font-medium cursor-pointer ${
                            gridStyle === g.id
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className="p-3.5 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Diagram Actions
                    </div>
                      <button
                        type="button"
                        onClick={() => onAutoLayout('horizontal')}
                        className="w-full h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink)] flex items-center gap-2 cursor-pointer"
                      >
                        <IconFlowGraph className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                        <span>Auto-Layout Left → Right</span>
                      </button>
                      <button
                        type="button"
                        onClick={onAutoLegend}
                        className="w-full h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink)] flex items-center gap-2 cursor-pointer"
                      >
                        <IconSidebarRight className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                        <span>Generate Auto-Legend</span>
                      </button>
                      <button
                        type="button"
                        onClick={onOpenHistory}
                        className="w-full h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink)] flex items-center gap-2 cursor-pointer"
                      >
                        <IconHistory className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                        <span>Version History</span>
                      </button>
                      <button
                        type="button"
                        onClick={onOpenExport}
                        className="w-full h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink)] flex items-center gap-2 cursor-pointer"
                      >
                        <IconDownload className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                        <span>Export PNG / SVG / Markdown</span>
                      </button>
                  </section>
                </>
              )}
            </div>
          )}
        </aside>
      )}
      </div>

      {/* DOC MODE FLOATING LAYOUT SWITCHER (so user can switch back to Split or Canvas cleanly) */}
      {!zenMode && layoutMode === 'doc' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed bottom-4 right-4 z-30 pointer-events-auto shadow-[var(--shadow-l2)] rounded-[8px]"
        >
          <StudioSegmentedControl<ArchitectLayoutMode>
            ariaLabel="Document and Canvas Layout"
            size="sm"
            value={layoutMode}
            onChange={onChangeLayoutMode}
            options={[
              { id: 'doc', label: 'Doc', testId: 'architect-layout-doc' },
              { id: 'split', label: 'Split', testId: 'architect-layout-split' },
              { id: 'canvas', label: 'Canvas', testId: 'architect-layout-canvas' },
            ]}
          />
        </div>
      )}
    </div>
  );
}
