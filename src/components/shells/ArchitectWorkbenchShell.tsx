import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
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
import { AIStudioDrawer, AIStudioTabId, ScopedAISubMode } from '../AIStudioDrawer';
import {
  IconArrow,
  IconChevronLeft,
  IconChevronRight,
  IconCode,
  IconDatabase,
  IconDownload,
  IconFlowGraph,
  IconFrame,
  IconHistory,
  IconLayers,
  IconMinus,
  IconPlus,
  IconSearch,
  IconSelect,
  IconSidebarRight,
  IconSpark,
  IconUntangle,
} from '../icons/VelumIcons';
import { ArchitectStencilBadge } from './ShellAssetGlyphs';

export interface ArchitectWorkbenchShellProps {
  theme: 'light' | 'dark';
  leftOpen: boolean;
  rightOpen: boolean;
  rightTab: 'studio' | 'inspector';
  rightWidth: number;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  onChangeRightTab: (tab: 'studio' | 'inspector') => void;
  onChangeRightWidth: (width: number) => void;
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
  onAutoLegend: () => void;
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
  onAutoLegend,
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
  zenMode = false,
  children,
}: ArchitectWorkbenchShellProps) {
  const [leftTab, setLeftTab] = useState<'stencils' | 'outline'>('stencils');
  const [searchQuery, setSearchQuery] = useState('');
  const dragStateRef = useRef<{ startX: number; startW: number } | null>(null);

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
      className="flex-1 min-h-0 w-full flex overflow-hidden bg-[var(--velum-canvas)]"
    >
      {/* LEFT COLLAPSIBLE STENCIL & OUTLINE SIDEBAR (228px, flush 1px border, OPEN BY DEFAULT) */}
      {!zenMode && leftOpen && (
        <aside
          data-testid="architect-left-sidebar"
          onPointerDown={(e) => e.stopPropagation()}
          className="hidden sm:flex w-[228px] shrink-0 h-full flex-col bg-[var(--velum-surface)] border-r border-[var(--velum-border)] select-none z-20"
        >
          {/* Tabs: [ Stencils | Outline ] */}
          <div className="h-9 px-2 border-b border-[var(--velum-border)] flex items-center justify-between gap-1 shrink-0">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'stencils' as const, label: 'Stencils' },
                  { id: 'outline' as const, label: 'Outline' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`architect-left-tab-${tab.id}`}
                  onClick={() => setLeftTab(tab.id)}
                  className={`h-7 px-2.5 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors ${
                    leftTab === tab.id
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                      : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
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

              <div className="flex-1 overflow-y-auto velum-thin-scroll p-2.5 space-y-4">
                {/* Cloud & Infra */}
                {filteredCloud.length > 0 && (
                  <section className="space-y-1.5">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-0.5">
                      Cloud &amp; Infra
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {filteredCloud.map((item) => (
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
                          className="h-[68px] px-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/60 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <ArchitectStencilBadge iconKey={item.iconKey} id={item.id} theme={theme} />
                          <span className="text-[10px] font-medium text-[var(--velum-ink)] truncate max-w-full leading-none">
                            {SHORT_STENCIL_LABELS[item.id] || item.label.split(' ')[0]}
                          </span>
                        </button>
                      ))}
                      {(!q || 'subnet'.includes(q)) && (
                        <button
                          type="button"
                          data-testid="arch-stencil-subnet"
                          title="Private Subnet Zone"
                          onClick={insertSubnet}
                          className="h-[68px] px-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/60 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <ArchitectStencilBadge iconKey="vpc" id="subnet" theme={theme} />
                          <span className="text-[10px] font-medium text-[var(--velum-ink)] truncate max-w-full leading-none">
                            Subnet
                          </span>
                        </button>
                      )}
                    </div>
                  </section>
                )}

                {/* C4 Model */}
                {filteredC4.length > 0 && (
                  <section className="space-y-1.5">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-0.5">
                      C4 Model
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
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
                          className="h-[68px] px-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/60 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <ArchitectStencilBadge iconKey={item.iconKey} id={item.id} theme={theme} />
                          <span className="text-[10px] font-medium text-[var(--velum-ink)] truncate max-w-full leading-none">
                            {SHORT_STENCIL_LABELS[item.id] || item.label.split(' ')[0]}
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {/* Database ERD & Annotations */}
                {(!q || 'erd table database sql badge pill status'.includes(q)) && (
                  <section className="space-y-1.5">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-0.5">
                      Database &amp; Badges
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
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
                        className="h-[68px] px-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/60 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <ArchitectStencilBadge id="erd-table" theme={theme} />
                        <span className="text-[10px] font-medium text-[var(--velum-ink)] leading-none">
                          ERD Table
                        </span>
                      </button>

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
                        className="h-[68px] px-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/60 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <ArchitectStencilBadge id="protocol-pill" theme={theme} />
                        <span className="text-[10px] font-medium text-[var(--velum-ink)] leading-none">
                          SLA Pill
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
                        className="h-[68px] px-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/60 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <ArchitectStencilBadge id="status-badge" theme={theme} />
                        <span className="text-[10px] font-medium text-[var(--velum-ink)] leading-none">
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

      {/* CENTER PRECISION ARCHITECTURE CANVAS */}
      <div className="relative flex-1 min-w-0 h-full overflow-hidden">
        {children}

        {!zenMode && !leftOpen && (
          <button
            type="button"
            data-testid="architect-expand-left-btn"
            onClick={onToggleLeft}
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex absolute top-3 left-3 z-30 h-8 px-2.5 rounded-[8px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-sm text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] items-center gap-1.5 cursor-pointer"
          >
            <IconLayers className="w-3.5 h-3.5" />
            <span>Stencils</span>
          </button>
        )}

        {/* BOTTOM HUD ROW: COMPACT ENGINEERING ACTION PILL + ZOOM STRIP (NEVER OVERLAP) */}
        {!zenMode && (
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-30 flex items-center justify-between gap-2">
            <div
              role="toolbar"
              aria-label="Architect Engineering Actions"
              data-testid="architect-bottom-action-pill"
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto mx-auto flex items-center gap-0.5 p-1 rounded-[12px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-[0_6px_24px_rgba(15,23,42,0.10)] select-none min-w-0 overflow-x-auto no-scrollbar"
            >
              <button
                type="button"
                data-testid="arch-tool-selection"
                title="Select (V)"
                onClick={() => onSelectTool('selection')}
                className={`h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tool === 'selection'
                    ? 'bg-[var(--velum-accent)] text-white'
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
                    ? 'bg-[var(--velum-accent)] text-white'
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
                data-testid="architect-auto-layout-lr"
                title="Auto-Layout Left → Right"
                onClick={() => onAutoLayout('horizontal')}
                className="h-7 px-1.5 rounded-[6px] inline-flex items-center gap-1 text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <IconUntangle className="w-3.5 h-3.5" />
                <span>LR</span>
              </button>

              <button
                type="button"
                data-testid="architect-auto-layout-td"
                title="Auto-Layout Top → Down"
                onClick={() => onAutoLayout('vertical')}
                className="h-7 px-1.5 rounded-[6px] inline-flex items-center gap-1 text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>TD</span>
              </button>

              <button
                type="button"
                data-testid="architect-auto-legend-btn"
                title="Generate Architecture Legend"
                onClick={onAutoLegend}
                className="h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Legend</span>
              </button>

              <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5 shrink-0" />

              <button
                type="button"
                data-testid="architect-docs-split-toggle"
                data-active={rightOpen && rightTab === 'studio' ? 'true' : 'false'}
                onClick={() => {
                  if (rightOpen && rightTab === 'studio') {
                    onToggleRight();
                  } else {
                    onChangeRightTab('studio');
                    if (!rightOpen) onToggleRight();
                  }
                }}
                className={`h-7 px-2.5 rounded-[6px] inline-flex items-center gap-1.5 text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  rightOpen && rightTab === 'studio'
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] border border-[var(--velum-accent)]/35'
                    : 'bg-[var(--velum-accent)] text-white hover:bg-[var(--velum-accent-hover)]'
                }`}
              >
                <IconCode className="w-3.5 h-3.5" />
                <span>Docs &amp; Code</span>
              </button>
            </div>

            {/* BOTTOM-RIGHT MINIMAL ZOOM STRIP */}
            <div
              data-testid="architect-zoom-strip"
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto hidden xl:flex shrink-0 h-8 px-1 rounded-[9px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-sm items-center gap-0.5 text-[11.5px] select-none"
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
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                Map
              </button>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT RESIZABLE SPLIT PANE (360px default, 260-560px draggable divider, OPEN BY DEFAULT) */}
      {!zenMode && rightOpen && (
        <aside
          data-testid="architect-right-split-pane"
          style={{ width: `${Math.max(260, Math.min(560, rightWidth))}px` }}
          onPointerDown={(e) => e.stopPropagation()}
          className="hidden md:flex shrink-0 h-full relative flex-col bg-[var(--velum-surface)] border-l border-[var(--velum-border)] select-none z-20"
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

          {/* Top Tabs: [ Docs & Code | Spec ] + Collapse */}
          <div className="h-9 px-2.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--velum-surface)]">
            <div className="flex-1 grid grid-cols-2 gap-0.5 p-0.5 rounded-[6px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
              <button
                type="button"
                data-testid="architect-right-tab-studio"
                onClick={() => onChangeRightTab('studio')}
                className={`h-6 rounded-[4px] text-[12px] font-medium cursor-pointer transition-all ${
                  rightTab === 'studio'
                    ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold shadow-xs'
                    : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                Docs &amp; Code
              </button>
              <button
                type="button"
                data-testid="architect-right-tab-inspector"
                onClick={() => onChangeRightTab('inspector')}
                className={`h-6 rounded-[4px] text-[12px] font-medium cursor-pointer transition-all ${
                  rightTab === 'inspector'
                    ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold shadow-xs'
                    : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                Spec
              </button>
            </div>
            <button
              type="button"
              title="Collapse Split Pane"
              aria-label="Collapse Right Split Pane"
              onClick={onToggleRight}
              className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0"
            >
              <IconChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Pane Content */}
          {rightTab === 'studio' ? (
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
                        </>
                      )}
                    </div>

                    {isErdTable && (
                      <button
                        type="button"
                        data-testid="arch-spec-edit-erd-btn"
                        onClick={() => onEditErdTable(primary)}
                        className="w-full h-7 px-3 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-white text-[12px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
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

                  {/* Connector Routing (Orthogonal / Curved / Straight) */}
                  {isConnector && (
                    <section className="p-3.5 space-y-2.5">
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
                      <label className="block space-y-1">
                        <span className="text-[11px] text-[var(--velum-ink-secondary)]">Protocol Label</span>
                        <input
                          type="text"
                          value={primary.text || ''}
                          placeholder="HTTPS · gRPC · SQL · Kafka"
                          onChange={(e) => onPatchSelected({ text: e.target.value }, 'Protocol Label')}
                          className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] font-mono text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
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
                      className={`w-full h-8 px-2.5 rounded-[7px] border flex items-center justify-between text-[12px] font-medium cursor-pointer ${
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
  );
}
