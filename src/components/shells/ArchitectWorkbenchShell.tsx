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
  formatCompactSchemaIconLabel,
  hasActiveMapFilters,
} from '../../utils/architectMapEngine';
import type { AIStudioTabId, ScopedAISubMode } from '../AIStudioDrawer';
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
  IconComment,
  IconDatabase,
  IconDownload,
  IconEllipse,
  IconFilter,
  IconFlowGraph,
  IconFrame,
  IconFrameCard,
  IconHistory,
  IconLayers,
  IconLine,
  IconMinus,
  IconMoreHorizontal,
  IconPen,
  IconPlay,
  IconPlus,
  IconRect,
  IconSearch,
  IconSelect,
  IconShield,
  IconSidebarRight,
  IconSliders,
  IconSpark,
  IconText,
  IconUntangle,
} from '../icons/VelumIcons';
import {
  computeNextFigurePlacement,
  createFigureContainerElement,
} from '../../utils/figureCanvasEngine';
import { ContextAiAssistantPanel } from '../ai/ContextAiAssistantPanel';
import type { AiContextRef } from '../../utils/aiWorkspaceEngine';
import type { CustomStyleRecord } from '../../utils/eraserAiPlatformEngine';
import type { ProjectSpace } from '../../utils/projectSpacesEngine';
import type { WorkspaceFolder } from '../../types/excalidraw';
import { ArchitectStencilBadge } from './ShellAssetGlyphs';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import { StudioPopover } from '../ui/StudioPopover';
import { authorizedFetch } from '../../services/clientAuth';
import { SchemaActionRegistry } from '../../utils/schemaActionRegistry';
import {
  BUILTIN_SCHEMA_ICONS,
  IconGlyph,
  IconPicker,
  SCHEMA_ICON_PACKS,
  filterSchemaIcons,
  type CustomUploadedIcon,
  type SchemaIconPackId,
} from '../../../packages/icons/src';
import {
  DEFAULT_SCHEMA_BACKGROUND,
  SchemaBackgroundSwitcher,
  SchemaCanvasBackground,
  type SchemaBackgroundConfig,
} from '../architect/eraser/SchemaCanvasBackground';
import { WatercolorFilterBank } from '../architect/eraser/WatercolorFilterBank';
import { SchemaFloatingPropertyBar } from '../architect/eraser/SchemaFloatingPropertyBar';
import { SchemaInsertMenu } from '../architect/eraser/SchemaInsertMenu';
import { SchemaCommandPalette } from '../architect/eraser/SchemaCommandPalette';
import { SchemaExportModal } from '../architect/eraser/SchemaExportModal';
import { SchemaShareModal } from '../architect/eraser/SchemaShareModal';
import { SchemaCustomStyleModal } from '../architect/eraser/SchemaCustomStyleModal';
import { SchemaPresetsDrawer } from '../architect/eraser/SchemaPresetsDrawer';
import { SchemaShortcutsModal } from '../architect/eraser/SchemaShortcutsModal';
import type { DeviceFrameKind } from '../architect/eraser/SchemaDeviceFrames';
import { ProCreativeInspectorTabs } from '../studio/ProCreativeInspectorTabs';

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
  creativeProMode?: boolean;
  onToggleCreativeProMode?: () => void;
  onBooleanOp?: (op: 'union' | 'subtract' | 'intersect' | 'exclude') => void;
  isNodeEditing?: boolean;
  onToggleNodeEditing?: () => void;
  onOpenBrandGraph?: () => void;
  onOpenMotionTimeline?: () => void;
  workspaceFolders?: WorkspaceFolder[];
  workspaceProjects?: ProjectSpace[];
  activeStyle?: CustomStyleRecord | null;
  contextRefs?: AiContextRef[];
  onOpenAiSettings?: () => void;
  onDuplicateSelected?: () => void;
  onDeleteSelected?: () => void;
  onReorderLayer?: (dir: 'front' | 'forward' | 'backward' | 'back') => void;
  onToggleComments?: () => void;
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
  creativeProMode = false,
  onToggleCreativeProMode,
  onBooleanOp,
  isNodeEditing = false,
  onToggleNodeEditing,
  onOpenBrandGraph,
  onOpenMotionTimeline,
  workspaceFolders,
  workspaceProjects,
  activeStyle,
  contextRefs,
  onOpenAiSettings,
  onDuplicateSelected,
  onDeleteSelected,
  onReorderLayer,
  onToggleComments,
  children,
}: ArchitectWorkbenchShellProps) {
  const [leftTab, setLeftTab] = useState<'stencils' | 'icons' | 'outline'>('stencils');
  const [sidebarIconPack, setSidebarIconPack] = useState<SchemaIconPackId | 'all'>('all');
  const [sidebarIconQuery, setSidebarIconQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllStencils, setShowAllStencils] = useState(false);
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [layoutMenuOpen, setLayoutMenuOpen] = useState(false);
  const [zoomMoreOpen, setZoomMoreOpen] = useState(false);
  // Eraser.io Schema Studio Overlays & Modals
  const [bgConfig, setBgConfig] = useState<SchemaBackgroundConfig>(DEFAULT_SCHEMA_BACKGROUND);
  const [bgSwitcherOpen, setBgSwitcherOpen] = useState(false);
  const [insertMenuOpen, setInsertMenuOpen] = useState(false);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [styleModalOpen, setStyleModalOpen] = useState(false);
  const [presetsDrawerOpen, setPresetsDrawerOpen] = useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [showExtendedNodeSpecs, setShowExtendedNodeSpecs] = useState(false);
  const [customIcons, setCustomIcons] = useState<CustomUploadedIcon[]>([]);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const dragStateRef = useRef<{ startX: number; startW: number } | null>(null);
  const overrideCount = Object.keys(dslOverrides || {}).length;
  const filtersActive = hasActiveMapFilters(mapFilters);

  // Load custom team icons from live /api/icons endpoint (non-blocking)
  useEffect(() => {
    let active = true;
    authorizedFetch('/api/icons')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (active && Array.isArray(j?.custom)) {
          setCustomIcons(j.custom);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleUploadCustomIcon = async (name: string, rawSvg: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await authorizedFetch('/api/icons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, svg: rawSvg }),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Upload rejected.' };
      if (json.icon) {
        setCustomIcons((prev) => [json.icon, ...prev.filter((c) => c.name !== json.icon.name)]);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error uploading icon.' };
    }
  };

  const handleInsertDeviceFrame = (kind: DeviceFrameKind) => {
    const dims =
      kind === 'phone'
        ? { w: 240, h: 420 }
        : kind === 'tablet'
        ? { w: 340, h: 440 }
        : kind === 'terminal'
        ? { w: 460, h: 280 }
        : { w: 540, h: 340 };
    const titleMap: Record<DeviceFrameKind, string> = {
      browser: 'Browser Frame · calque.app',
      laptop: 'Laptop Frame · Desktop View',
      phone: 'Mobile Frame · iOS / Android',
      tablet: 'Tablet Frame · Viewport',
      terminal: 'Terminal · Shell Session',
    };
    const base = createVpcBoundaryElement(viewportCenter, theme);
    onInsertElement(
      {
        ...base,
        type: 'frame',
        width: dims.w,
        height: dims.h,
        text: titleMap[kind],
        frameName: titleMap[kind],
        roleLayer: `Frame · ${kind}`,
      },
      `Insert ${kind} device frame`
    );
  };

  const handleInsertDslTemplate = (
    kind: 'cloud-architecture-diagram' | 'flowchart-diagram' | 'entity-relationship-diagram' | 'sequence-diagram' | 'bpmn-diagram'
  ) => {
    const templates: Record<typeof kind, string> = {
      'cloud-architecture-diagram': `VPC [color: blue] {\n  API [icon: aws-api-gateway]\n  Lambda [icon: aws-lambda]\n}\nDB [icon: postgres]\nAPI > Lambda: invoke\nLambda > DB: SQL`,
      'flowchart-diagram': `Start [shape: oval]\nValidate [shape: rectangle]\nOK? [shape: diamond]\nSave [shape: rectangle]\nStart > Validate > OK?\nOK? > Save: yes`,
      'entity-relationship-diagram': `users {\n  id uuid pk\n  email string\n}\norders {\n  id uuid pk\n  user_id uuid fk\n}\nusers.id < orders.user_id`,
      'sequence-diagram': `Client > Gateway: POST /orders\nGateway > Orders: CreateOrder\nOrders > DB: INSERT\nDB --> Orders: ok\nOrders --> Client: 201 Created`,
      'bpmn-diagram': `title Checkout Flow\npool Customer {\n  Start [type: event]\n  Pay [type: activity]\n}\nStart > Pay`,
    };
    const nextCode = templates[kind];
    onChangeDslCode(nextCode);
    const compiled = compileArchitectDslToElements(nextCode, { manualOverrides: {} });
    if (compiled.elements.length > 0) {
      onCompileDslToCanvas(compiled.elements, {
        replaceScene: false,
        dslCode: nextCode,
        summary: `Inserted ${kind} template`,
      });
    } else {
      onChangeRightTab('dsl');
      if (!rightOpen) onToggleRight();
    }
  };

  const handleImageFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.size > 10 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const base = createArchitectStencilElement('cloud-microservice', viewportCenter, theme);
        onInsertElement(
          {
            ...base,
            type: 'image',
            width: 320,
            height: 200,
            text: file.name,
            dataURL: reader.result,
          } as ExcalidrawElement,
          `Insert image ${file.name}`
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Single-source-of-truth ActionRegistry powering ⌘K Command Palette
  const actionRegistry = useMemo(
    () =>
      new SchemaActionRegistry([
        { id: 'insert-menu', label: 'Open / Insert Menu', group: 'insert', shortcut: ['/'], execute: () => setInsertMenuOpen(true) },
        { id: 'icon-picker', label: 'Browse 8-Pack Icon Library', group: 'insert', keywords: ['aws', 'azure', 'gcp', 'k8s', 'cisco', 'svg'], execute: () => setIconPickerOpen(true) },
        { id: 'upload-image', label: 'Upload Canvas Image', group: 'insert', keywords: ['png', 'jpeg', 'svg', 'media'], execute: () => imageInputRef.current?.click() },
        { id: 'frame-browser', label: 'Insert Browser Device Frame', group: 'insert', execute: () => handleInsertDeviceFrame('browser') },
        { id: 'frame-laptop', label: 'Insert Laptop Device Frame', group: 'insert', execute: () => handleInsertDeviceFrame('laptop') },
        { id: 'frame-phone', label: 'Insert Mobile Phone Frame', group: 'insert', execute: () => handleInsertDeviceFrame('phone') },
        { id: 'frame-tablet', label: 'Insert Tablet Device Frame', group: 'insert', execute: () => handleInsertDeviceFrame('tablet') },
        { id: 'frame-terminal', label: 'Insert Terminal Window Frame', group: 'insert', execute: () => handleInsertDeviceFrame('terminal') },
        { id: 'bg-switcher', label: 'Switch Canvas Background (6 modes)', group: 'layout', keywords: ['dots', 'grid', 'graph', 'paper', 'solid'], execute: () => setBgSwitcherOpen(true) },
        { id: 'layout-lr', label: 'Auto-Layout Left → Right', group: 'layout', execute: () => onAutoLayout('horizontal') },
        { id: 'layout-td', label: 'Auto-Layout Top → Down', group: 'layout', execute: () => onAutoLayout('vertical') },
        { id: 'auto-legend', label: 'Generate Architecture Legend', group: 'layout', execute: onAutoLegend },
        { id: 'open-dsl', label: 'Open DSL Code & Schema Drawer', group: 'view', execute: () => { onChangeRightTab('dsl'); if (!rightOpen) onToggleRight(); } },
        { id: 'open-ai', label: 'Open AI Studio Drawer', group: 'ai', shortcut: ['⌘', 'J'], execute: () => { onChangeRightTab('studio'); if (!rightOpen) onToggleRight(); } },
        { id: 'open-verify', label: 'Run Diagram Verification', group: 'ai', execute: onToggleVerifyDrawer },
        { id: 'open-presets', label: 'AI Presets (Rules / Templates / Refs)', group: 'ai', execute: () => setPresetsDrawerOpen(true) },
        { id: 'open-styles', label: 'Custom Diagram Styles Editor', group: 'ai', execute: () => setStyleModalOpen(true) },
        { id: 'open-export', label: 'Export (.vsdx, .pptx, .drawio, .svg, .html)', group: 'file', shortcut: ['⌘', 'E'], execute: () => setExportModalOpen(true) },
        { id: 'open-share', label: 'Share & Signed Embed Token', group: 'file', execute: () => setShareModalOpen(true) },
        { id: 'open-history', label: 'Version History', group: 'governance', execute: onOpenHistory },
        { id: 'open-adrs', label: 'Architecture Decisions (ADRs)', group: 'governance', execute: onToggleAdrDrawer },
        { id: 'open-filters', label: 'Toggle Map Filters', group: 'view', shortcut: ['Ctrl', '3'], execute: onToggleFiltersBar },
        { id: 'open-flows', label: 'Toggle Playable Flows', group: 'view', shortcut: ['Ctrl', '2'], execute: onToggleFlowBar },
        { id: 'open-shortcuts', label: 'Keyboard Shortcuts', group: 'view', shortcut: ['?'], execute: () => setShortcutsModalOpen(true) },
      ]),
    [onAutoLayout, onAutoLegend, onChangeRightTab, onToggleRight, rightOpen, onToggleVerifyDrawer, onOpenHistory, onToggleAdrDrawer, onToggleFiltersBar, onToggleFlowBar]
  );

  // Scoped Schema Studio keyboard shortcuts (⌘K, ⌘E, /, ?)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setCommandPaletteOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setExportModalOpen(true);
      } else if (!inInput && e.key === '/') {
        e.preventDefault();
        e.stopPropagation();
        setInsertMenuOpen((v) => !v);
      } else if (!inInput && e.key === '?') {
        e.preventDefault();
        e.stopPropagation();
        setShortcutsModalOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);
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
      data-studio="architect"
      className="schema-eraser-studio relative flex-1 min-h-0 w-full flex flex-col overflow-hidden bg-[var(--bg-page)]"
    >
      <WatercolorFilterBank instanceId={scene.id || 'schema'} />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/svg+xml,image/webp"
        className="hidden"
        onChange={handleImageFilePicked}
      />
      <div className="flex-1 min-h-0 w-full flex overflow-hidden">
      {/* LEFT FLUSH ERASER.IO EXPLORER SIDEBAR (244px, #FDFDFD/#131418, hairline underline tabs) */}
      {!zenMode && !presentMode && layoutMode === 'canvas' && leftOpen && (
        <aside
          data-testid="architect-left-sidebar"
          onPointerDown={(e) => e.stopPropagation()}
          className="hidden sm:flex absolute lg:static left-0 top-0 bottom-0 w-[244px] shrink-0 h-full flex-col bg-[var(--velum-surface)] border-r border-[var(--velum-border)] shadow-lg lg:shadow-none select-none z-40 lg:z-20"
        >
          {/* Underline Tabs: Library | Icons | Outline */}
          <div className="h-[42px] px-2.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-1 shrink-0">
            <div className="flex items-center h-full gap-0.5 min-w-0">
              {([
                { id: 'stencils', label: 'Library', testId: 'architect-left-tab-stencils' },
                { id: 'icons', label: `Icons`, count: BUILTIN_SCHEMA_ICONS.length, testId: 'architect-left-tab-icons' },
                { id: 'outline', label: 'Outline', testId: 'architect-left-tab-outline' },
              ] as const).map((t) => {
                const active = leftTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={t.testId}
                    onClick={() => setLeftTab(t.id)}
                    className={`relative h-full px-2 inline-flex items-center gap-1 text-[11.5px] whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'text-[var(--velum-ink)] font-semibold'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] font-medium'
                    }`}
                  >
                    <span>{t.label}</span>
                    {'count' in t && (
                      <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]">{t.count}</span>
                    )}
                    {active && (
                      <span className="absolute bottom-0 left-1.5 right-1.5 h-[2px] bg-[var(--velum-accent)] rounded-t-full" />
                    )}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              title="Collapse Sidebar (⌘\)"
              aria-label="Collapse Architect Sidebar"
              onClick={onToggleLeft}
              className="w-6.5 h-6.5 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0"
            >
              <IconChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {leftTab === 'stencils' ? (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="px-2.5 py-2 border-b border-[var(--velum-border)] shrink-0">
                <div className="relative">
                  <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    data-testid="architect-stencil-search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter components..."
                    className="w-full h-7.5 pl-8 pr-2.5 rounded-full bg-[var(--velum-surface-muted)] border border-transparent text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)]"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto velum-thin-scroll px-2.5 py-2.5 pb-6 space-y-4">
                {/* Calm Component Rows */}
                {filteredCloud.length > 0 && (
                  <section className="space-y-0.5">
                    <div className="flex items-center justify-between px-2 pb-1">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                        Infrastructure
                      </span>
                      <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]/70">
                        {q || showAllStencils ? filteredCloud.length : Math.min(6, filteredCloud.length)}
                      </span>
                    </div>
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
                        className="w-full h-8 px-2 rounded-[10px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors group"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-5 h-5 rounded-[8px] flex items-center justify-center shrink-0">
                            <ArchitectStencilBadge iconKey={item.iconKey} id={item.id} theme={theme} />
                          </span>
                          <span className="text-[12.5px] font-medium text-[var(--velum-ink)] truncate">
                            {SHORT_STENCIL_LABELS[item.id] || item.label}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-[var(--velum-ink-muted)] uppercase">
                          {(item.iconKey || item.id).toString().slice(0, 3)}
                        </span>
                      </button>
                    ))}
                  </section>
                )}

                {/* Data, Zones & Media */}
                {(!q || 'erd table database sql subnet zone image frame'.includes(q)) && (
                  <section className="space-y-0.5">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-2 pb-1">
                      Data &amp; Boundaries
                    </div>
                    <button
                      type="button"
                      data-testid="arch-stencil-erd-table"
                      onClick={() =>
                        onInsertElement(
                          createErdTableElement(viewportCenter, theme, 'users'),
                          'Insert ERD Table'
                        )
                      }
                      className="w-full h-8 px-2 rounded-[10px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <IconDatabase className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                        <span className="text-[12.5px] font-medium text-[var(--velum-ink)]">ERD Table</span>
                      </span>
                      <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]">SQL</span>
                    </button>
                    <button
                      type="button"
                      data-testid="arch-stencil-subnet"
                      onClick={insertSubnet}
                      className="w-full h-8 px-2 rounded-[10px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <IconFrame className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                        <span className="text-[12.5px] font-medium text-[var(--velum-ink)]">VPC / Subnet</span>
                      </span>
                      <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]">VPC</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIconPickerOpen(true)}
                      className="w-full h-8 px-2 rounded-[10px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <IconLayers className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                        <span className="text-[12.5px] font-medium text-[var(--velum-ink)]">8-Pack Icon Library</span>
                      </span>
                      <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]">{BUILTIN_SCHEMA_ICONS.length}</span>
                    </button>
                  </section>
                )}

                {/* Quick Media & Device Frames */}
                {!q && (
                  <section className="space-y-0.5">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-2 pb-1">
                      Media &amp; Frames
                    </div>
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="w-full h-8 px-2 rounded-[10px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between text-[12.5px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <span>Upload Image</span>
                      <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]">10MB</span>
                    </button>
                    {(['browser', 'laptop', 'phone', 'terminal'] as DeviceFrameKind[]).map((fk) => (
                      <button
                        key={fk}
                        type="button"
                        onClick={() => handleInsertDeviceFrame(fk)}
                        className="w-full h-7.5 px-2 rounded-[10px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between text-[12px] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] capitalize cursor-pointer transition-colors"
                      >
                        <span>{fk} Frame</span>
                        <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]">SVG</span>
                      </button>
                    ))}
                  </section>
                )}

                {/* Extended C4 Model */}
                {!q && (
                  <button
                    type="button"
                    data-testid="architect-more-stencils-btn"
                    onClick={() => setShowAllStencils((v) => !v)}
                    className="w-full h-7.5 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer"
                  >
                    {showAllStencils ? 'Hide C4 stencils' : 'Show C4 & Badges'}
                  </button>
                )}

                {(q || showAllStencils) && filteredC4.length > 0 && (
                  <section className="space-y-0.5">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-2 pb-1">
                      C4 Model &amp; Badges
                    </div>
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
                        className="w-full h-8 px-2 rounded-[10px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-5 h-5 flex items-center justify-center shrink-0">
                            <ArchitectStencilBadge iconKey={item.iconKey} id={item.id} theme={theme} />
                          </span>
                          <span className="text-[12px] font-medium text-[var(--velum-ink)] truncate">
                            {SHORT_STENCIL_LABELS[item.id] || item.label}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]">C4</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      data-testid="arch-stencil-protocol-pill"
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
                      className="w-full h-8 px-2 rounded-[10px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <span>SLA Metric Pill</span>
                      <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]">SLA</span>
                    </button>
                    <button
                      type="button"
                      data-testid="arch-stencil-status-badge"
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
                      className="w-full h-8 px-2 rounded-[10px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <span>Status Badge</span>
                      <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]">TAG</span>
                    </button>
                  </section>
                )}
              </div>

              {/* Pinned bottom AI trigger */}
              <div className="p-2.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] shrink-0">
                <button
                  type="button"
                  onClick={() => { onChangeRightTab('studio'); if (!rightOpen) onToggleRight(); }}
                  className="w-full h-8 px-3 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span>✦ Generate with AI</span>
                  <span className="font-mono text-[10px] opacity-80">⌘J</span>
                </button>
              </div>
            </div>
          ) : leftTab === 'icons' ? (
            /* Embedded Live 8-Pack Icon Browser (70 built-in offline SVGs + custom team icons) */
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="p-2.5 border-b border-[var(--velum-border)] space-y-2 shrink-0">
                <div className="relative">
                  <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    data-testid="sidebar-icon-search"
                    value={sidebarIconQuery}
                    onChange={(e) => setSidebarIconQuery(e.target.value)}
                    placeholder="Search AWS, K8s, GCP..."
                    className="w-full h-7.5 pl-8 pr-2.5 rounded-full bg-[var(--velum-surface-muted)] border border-transparent text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)]"
                  />
                </div>
                <div className="relative">
                  <div
                    onWheel={(e) => {
                      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                        e.currentTarget.scrollLeft += e.deltaY;
                      }
                    }}
                    className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5 pr-6 scroll-smooth"
                  >
                    <button
                      type="button"
                      onClick={() => setSidebarIconPack('all')}
                      className={`px-2.5 h-5.5 rounded-full font-mono text-[10px] shrink-0 cursor-pointer transition-colors duration-150 ${
                        sidebarIconPack === 'all'
                          ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)] font-semibold'
                          : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      all
                    </button>
                    {SCHEMA_ICON_PACKS.map((pk) => (
                      <button
                        key={pk}
                        type="button"
                        onClick={() => setSidebarIconPack(pk)}
                        className={`px-2.5 h-5.5 rounded-full font-mono text-[10px] shrink-0 cursor-pointer transition-colors duration-150 ${
                          sidebarIconPack === pk
                            ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)] font-semibold'
                            : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        {pk === 'tech-logos' ? 'tech' : pk}
                      </button>
                    ))}
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[var(--velum-surface)] to-transparent"
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto velum-thin-scroll p-2.5">
                <div className="grid grid-cols-4 gap-1.5">
                  {filterSchemaIcons(sidebarIconQuery, sidebarIconPack, customIcons).builtin.map((icon) => (
                    <button
                      key={icon.id}
                      type="button"
                      title={`${icon.name} (${icon.category}) — click to insert`}
                      onClick={() => {
                        const base = createArchitectStencilElement('cloud-microservice', viewportCenter, theme);
                        onInsertElement(
                          { ...base, iconKey: icon.id as ExcalidrawElement['iconKey'], text: icon.name },
                          `Insert ${icon.name}`
                        );
                      }}
                      className="h-12 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
                    >
                      <IconGlyph name={icon.id} size={18} theme={theme} customIcons={customIcons} />
                      <span className="text-[9px] font-mono text-[var(--velum-ink-muted)] truncate max-w-[50px] px-0.5">
                        {formatCompactSchemaIconLabel(icon.name)}
                      </span>
                    </button>
                  ))}
                </div>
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
                    className="h-5.5 px-2 rounded-full text-[11px] font-medium text-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] inline-flex items-center gap-0.5 cursor-pointer transition-colors"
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
                      className={`w-full h-7 px-2.5 rounded-[10px] flex items-center justify-between text-[12px] cursor-pointer transition-colors ${
                        page.id === activePageId
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      <span className="truncate">{page.name}</span>
                      <span className="font-mono-tabular text-[11px] opacity-70">
                        {page.id === activePageId
                          ? allPageElements.length
                          : (Array.isArray(page.elements) ? page.elements : []).filter(
                              (e) => Boolean(e && typeof e === 'object' && typeof e.type === 'string' && !e.isDeleted)
                            ).length}
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  data-testid="architect-load-sample-btn"
                  onClick={onLoadSampleBoard}
                  className="w-full h-7 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
                >
                  Load Sample Architecture
                </button>
              </div>

              <div className="flex-1 overflow-y-auto velum-thin-scroll p-2.5 space-y-2 text-[12px]">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-1">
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
                      className={`w-full h-7 px-2 rounded-[10px] flex items-center gap-1.5 text-left font-medium cursor-pointer transition-colors ${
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
                        className={`w-full h-6.5 pl-6 pr-2 rounded-[10px] flex items-center justify-between text-[11.5px] cursor-pointer transition-colors ${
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
                          className={`w-full h-6.5 pl-5 pr-2 rounded-[10px] flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer transition-colors ${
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
                            className={`w-full h-6.5 pl-9 pr-2 rounded-[10px] flex items-center justify-between text-[11.5px] cursor-pointer transition-colors ${
                              selectedIds.includes(svc.id)
                                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                                : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                            }`}
                          >
                            <span className="truncate">{svc.text?.split('\n')[0] || svc.type}</span>
                            {svc.subtitle && (
                              <span className="font-mono text-[11px] text-[var(--velum-ink-muted)] truncate max-w-[64px]">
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
                    className={`w-full h-7 px-2 rounded-[10px] flex items-center justify-between text-[11.5px] cursor-pointer transition-colors ${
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
              : 'w-[40%] lg:w-[38%] min-w-[230px] lg:min-w-[300px] xl:min-w-[360px] max-w-[480px] shrink-0 h-full overflow-hidden'
          }
        >
          <ArchitectDocSplitPane
            sceneId={scene.id}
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
            onFocusElement={(elementId) => {
              onSelectIds([elementId]);
              onFocusElement(elementId);
              if (layoutMode === 'doc') onChangeLayoutMode('split');
            }}
            onOpenAiDocAssist={() => {
              onChangeRightTab('studio');
              if (!rightOpen) onToggleRight();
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
        <SchemaCanvasBackground
          config={bgConfig}
          zoomPct={zoomPct}
          theme={theme}
        />
        {children}

        {/* ERASER-STYLE LEFT VERTICAL CANVAS TOOL RAIL (+ Insert, V/R/O/A/L/D/T/F Figure/C) */}
        {!zenMode && !presentMode && (
          <div
            data-testid="architect-left-tool-rail"
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex flex-col items-center gap-1 p-1 oc-floating-paper !rounded-[11px] absolute left-3 top-14 z-30 select-none"
          >
            <button
              type="button"
              data-testid="rail-insert-btn"
              title="Insert Diagram, Icon, Figure, or Image (/)"
              onClick={() => {
                setInsertMenuOpen((v) => !v);
                setIconPickerOpen(false);
                setLayoutMenuOpen(false);
              }}
              className={`w-8 h-8 rounded-[8px] flex items-center justify-center cursor-pointer transition-colors ${
                insertMenuOpen
                  ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]'
                  : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
              }`}
            >
              <IconPlus className="w-4 h-4" />
            </button>
            <div className="w-5 h-px bg-[var(--velum-border)] my-0.5" />
            {(
              [
                { id: 'selection' as ElementType, label: 'Select (V)', icon: IconSelect, shortcut: 'V' },
                { id: 'rectangle' as ElementType, label: 'Rectangle (R)', icon: IconRect, shortcut: 'R' },
                { id: 'ellipse' as ElementType, label: 'Ellipse (O)', icon: IconEllipse, shortcut: 'O' },
                { id: 'arrow' as ElementType, label: 'Arrow (A)', icon: IconArrow, shortcut: 'A' },
                { id: 'line' as ElementType, label: 'Line (L)', icon: IconLine, shortcut: 'L' },
                { id: 'freedraw' as ElementType, label: 'Draw (D)', icon: IconPen, shortcut: 'D' },
                { id: 'text' as ElementType, label: 'Text (T)', icon: IconText, shortcut: 'T' },
                { id: 'comment' as ElementType, label: 'Comment (C)', icon: IconComment, shortcut: 'C' },
              ] as const
            ).map((item) => {
              const IconComp = item.icon;
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`rail-tool-${item.id}`}
                  title={item.label}
                  onClick={() => onSelectTool(item.id)}
                  className={`relative w-8 h-8 rounded-[8px] flex items-center justify-center cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                      : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  <IconComp className="w-4 h-4" />
                </button>
              );
            })}
            <div className="w-5 h-px bg-[var(--velum-border)] my-0.5" />
            <button
              type="button"
              data-testid="rail-insert-figure-btn"
              title="Insert Labeled Figure Container (F)"
              onClick={() => {
                const placement = computeNextFigurePlacement(allPageElements);
                const fig = createFigureContainerElement(placement, theme, {
                  title: `Figure ${allPageElements.filter((e) => e.shapeVariant === 'figure-container').length + 1}`,
                });
                onInsertElement(fig, 'Insert Figure Container');
              }}
              className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
            >
              <IconFrameCard className="w-4 h-4" />
            </button>
          </div>
        )}

        {!zenMode && (
          <div className="pointer-events-none absolute top-3 left-3 right-3 z-30 flex items-center justify-between gap-2 select-none">
            {/* Top-left Canvas HUD: quiet Library toggle only (Doc/Split/Canvas lives in top bar) */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex items-center gap-1.5 min-w-0"
            >
              {!presentMode && layoutMode === 'canvas' && !leftOpen && (
                <button
                  type="button"
                  data-testid="architect-expand-left-btn"
                  onClick={onToggleLeft}
                  className="oc-floating-paper hidden sm:flex h-8 px-2.5 !rounded-[10px] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <IconLayers className="w-3.5 h-3.5" />
                  <span>Library</span>
                </button>
              )}
            </div>

            {/* Top-center HUD: Present Map Banner or C4 Breadcrumbs */}
            <div className="pointer-events-auto flex items-center justify-center min-w-0">
              {presentMode ? (
                <div
                  data-testid="architect-present-mode-banner"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="oc-floating-paper h-8 px-3.5 !rounded-full flex items-center gap-2 text-[11.5px] text-[var(--velum-ink)]"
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
                  className="oc-floating-paper h-8 px-3 !rounded-full flex items-center gap-2 text-[12px] text-[var(--velum-ink)] max-w-full"
                >
                  <span className="px-2 py-0.5 rounded-full bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-mono-tabular text-[11px] font-bold shrink-0">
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
                      className="h-6 px-2.5 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent-ink)] text-[11px] font-semibold shrink-0 cursor-pointer transition-colors"
                    >
                      Up 1 Level
                    </button>
                  )}
                </nav>
              ) : null}
            </div>

            {/* Top-right Canvas HUD: Single quiet Inspect popover housing Edit/Explore, Styles, Export & Verification */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex items-center gap-1.5 shrink-0"
            >
              <StudioPopover
                open={viewMenuOpen}
                onOpenChange={setViewMenuOpen}
                align="right"
                widthClass="w-72"
                ariaLabel="View and Architecture Inspection"
                testId="architect-view-audit-popover"
                trigger={
                  <button
                    type="button"
                    data-testid="architect-view-audit-btn"
                    aria-expanded={viewMenuOpen}
                    onClick={() => setViewMenuOpen((v) => !v)}
                    className={`oc-floating-paper h-8 px-2.5 !rounded-[10px] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      viewMenuOpen || presentMode
                        ? '!border-[var(--velum-accent)]/50 text-[var(--velum-ink)]'
                        : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    <IconSliders className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                    <span>{presentMode ? 'Exploring' : 'Inspect'}</span>
                    {activeInspectCount > 0 && (
                      <span className="px-1.5 py-0 rounded-full bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] font-mono-tabular text-[10.5px] font-semibold">
                        {activeInspectCount}
                      </span>
                    )}
                    <IconChevronDown className="w-3 h-3 opacity-60" />
                  </button>
                }
              >
                <div className="p-1 space-y-2 text-[12px]">
                  <div className="space-y-1">
                    <div className="px-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Interaction Mode
                    </div>
                    <StudioSegmentedControl<'edit' | 'present'>
                      ariaLabel="Architecture Map Interaction Mode"
                      size="sm"
                      className="w-full justify-between"
                      value={presentMode ? 'present' : 'edit'}
                      onChange={(m) => onChangePresentMode(m === 'present')}
                      options={[
                        { id: 'edit', label: 'Edit', testId: 'architect-mode-edit' },
                        { id: 'present', label: 'Explore', testId: 'architect-mode-present' },
                      ]}
                    />
                  </div>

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
                        { id: 'L2', label: 'L2 System', testId: 'architect-c4-level-L2' },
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
                      className={`w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between cursor-pointer transition-colors ${
                        showFiltersBar || filtersActive
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                          : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconFilter className="w-3.5 h-3.5" />
                        <span>Map Filters</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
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
                      className={`w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between cursor-pointer transition-colors ${
                        showFlowBar
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                          : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconPlay className="w-3.5 h-3.5" />
                        <span>Playable Flows</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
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
                      className={`w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between cursor-pointer transition-colors ${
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
                        <span className="px-1.5 py-0.2 rounded-full bg-[var(--velum-surface-muted)] font-mono-tabular text-[11px] font-semibold">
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
                      className={`w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between cursor-pointer transition-colors ${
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
                          className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono-tabular text-[11px] font-bold"
                        >
                          {verifyOpenIssueCount}
                        </span>
                      )}
                    </button>
                  </div>

                  <div className="h-px bg-[var(--velum-border)]" />

                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => { setCommandPaletteOpen(true); setViewMenuOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                    >
                      <span>Command Palette</span>
                      <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]">⌘K</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setPresetsDrawerOpen(true); setViewMenuOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                    >
                      <span>AI Presets &amp; Rules</span>
                    </button>
                    <button
                      type="button"
                      data-testid="schema-top-styles-btn"
                      onClick={() => { setStyleModalOpen(true); setViewMenuOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                    >
                      <span>Custom Diagram Styles</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShareModalOpen(true); setViewMenuOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                    >
                      <span>Share &amp; Embed Token</span>
                    </button>
                    <button
                      type="button"
                      data-testid="schema-top-export-btn"
                      onClick={() => { setExportModalOpen(true); setViewMenuOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                    >
                      <span>Export (.vsdx / .pptx / .svg)</span>
                      <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]">⌘E</span>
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
                className="oc-floating-paper pointer-events-auto max-w-[min(780px,calc(100%-24px))] !rounded-[18px] px-4 py-2 flex flex-wrap items-center gap-2 text-[11.5px]"
              >
                <div className="flex items-center gap-1.5 font-semibold text-[var(--velum-ink)]">
                  <span className="w-2 h-2 rounded-full bg-[var(--velum-accent)]" />
                  <span>Blast Radius: {blastRadius.focusName}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="px-2 py-0.5 rounded-full bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[var(--velum-ink)] font-mono text-[11px] font-semibold">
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
                      className="px-2.5 py-0.5 rounded-full border border-[var(--velum-border)] text-[11px] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                    >
                      {u.name}
                    </button>
                  ))}
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[11px] font-semibold ml-1">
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
                      className="px-2.5 py-0.5 rounded-full border border-amber-500/30 text-[11px] text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 cursor-pointer transition-colors"
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  data-testid="architect-blast-radius-clear"
                  onClick={onClearBlastRadius}
                  className="ml-auto h-6 px-2.5 rounded-full border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-semibold text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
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

        {/* FLOATING CONTEXTUAL PROPERTY BAR (Hidden when nothing selected) */}
        {!zenMode && !presentMode && primary && (
          <div className="pointer-events-none absolute bottom-14 left-3 right-3 z-30 flex justify-center">
            <SchemaFloatingPropertyBar
              selected={primary}
              theme={theme}
              customIcons={customIcons}
              onPatch={onPatchSelected}
              onEditErdTable={onEditErdTable}
              onOpenCode={() => { onChangeRightTab('dsl'); if (!rightOpen) onToggleRight(); }}
              onOpenVerify={onToggleVerifyDrawer}
              onRunBlastRadius={onRunBlastRadius}
              onSendImageToAi={() => { onChangeRightTab('studio'); if (!rightOpen) onToggleRight(); }}
              onUploadCustomIcon={handleUploadCustomIcon}
            />
          </div>
        )}

        {/* BOTTOM HUD ROW: COMPACT ENGINEERING ACTION PILL + INLINE OVERRIDE CHIP + ZOOM STRIP */}
        {!zenMode && !presentMode && (
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-30 flex flex-wrap xl:flex-nowrap items-center justify-center xl:justify-between gap-1.5 sm:gap-2">
            <div className="hidden xl:block shrink-0 w-1" />

            <div className="relative pointer-events-auto mx-auto flex items-center gap-1.5 min-w-0 max-w-full">
              {insertMenuOpen && (
                <div className="absolute bottom-full mb-2 left-0 z-50">
                  <SchemaInsertMenu
                    open={insertMenuOpen}
                    onClose={() => setInsertMenuOpen(false)}
                    onInsertDslTemplate={handleInsertDslTemplate}
                    onInsertZone={() => onInsertElement(createVpcBoundaryElement(viewportCenter, theme), 'Insert VPC Zone Frame')}
                    onInsertErd={() => onInsertElement(createErdTableElement(viewportCenter, theme, 'orders'), 'Insert ERD Table')}
                    onOpenIconPicker={() => setIconPickerOpen(true)}
                    onUploadImage={() => imageInputRef.current?.click()}
                    onInsertDeviceFrame={handleInsertDeviceFrame}
                    onOpenAi={() => { onChangeRightTab('studio'); if (!rightOpen) onToggleRight(); }}
                    onOpenCode={() => { onChangeRightTab('dsl'); if (!rightOpen) onToggleRight(); }}
                  />
                </div>
              )}
              {iconPickerOpen && (
                <div className="absolute bottom-full mb-2 left-12 z-50">
                  <IconPicker
                    open={iconPickerOpen}
                    theme={theme}
                    customIcons={customIcons}
                    onUploadCustomIcon={handleUploadCustomIcon}
                    onSelect={(key) => {
                      const base = createArchitectStencilElement('cloud-microservice', viewportCenter, theme);
                      onInsertElement({ ...base, iconKey: key as ExcalidrawElement['iconKey'], text: key }, `Insert ${key}`);
                      setIconPickerOpen(false);
                    }}
                    onClose={() => setIconPickerOpen(false)}
                  />
                </div>
              )}

            <div
              role="toolbar"
              aria-label="Architect Engineering Actions"
              data-testid="architect-bottom-action-pill"
              onPointerDown={(e) => e.stopPropagation()}
              className="oc-floating-paper pointer-events-auto flex items-center gap-0.5 p-1 !rounded-[11px] select-none min-w-0 max-w-full overflow-x-auto no-scrollbar"
            >
              <button
                type="button"
                data-testid="arch-tool-selection"
                title="Select (V)"
                onClick={() => onSelectTool('selection')}
                className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tool === 'selection'
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                <IconSelect className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Select</span>
              </button>

              <button
                type="button"
                data-testid="arch-tool-arrow"
                title="Connect Services (A)"
                onClick={() => onSelectTool('arrow')}
                className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tool === 'arrow'
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                <IconArrow className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Connect</span>
              </button>

              <button
                type="button"
                data-testid="arch-tool-zone"
                title="Insert VPC / Zone Frame (F)"
                onClick={() =>
                  onInsertElement(createVpcBoundaryElement(viewportCenter, theme), 'Insert VPC Zone Frame')
                }
                className="h-8 px-2.5 rounded-full inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <IconFrame className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Zone</span>
              </button>

              <button
                type="button"
                data-testid="arch-tool-erd"
                title="Insert Editable ERD Table"
                onClick={() =>
                  onInsertElement(createErdTableElement(viewportCenter, theme, 'orders'), 'Insert ERD Table')
                }
                className="h-8 px-2.5 rounded-full inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <IconDatabase className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">ERD</span>
              </button>

              <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5 shrink-0" />

              <StudioPopover
                open={layoutMenuOpen}
                onOpenChange={(open) => {
                  setLayoutMenuOpen(open);
                  if (open) {
                    setInsertMenuOpen(false);
                    setIconPickerOpen(false);
                  }
                }}
                side="top"
                align="left"
                widthClass="w-52"
                ariaLabel="Diagram Layout Actions"
                testId="architect-layout-menu-popover"
                trigger={
                  <button
                    type="button"
                    data-testid="architect-layout-menu-btn"
                    aria-expanded={layoutMenuOpen}
                    title="Auto-Layout & Legend"
                    onClick={() => {
                      setLayoutMenuOpen((v) => !v);
                      setInsertMenuOpen(false);
                      setIconPickerOpen(false);
                    }}
                    className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      layoutMenuOpen
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    <IconUntangle className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Layout</span>
                    <IconChevronDown className="w-3 h-3 opacity-60" />
                  </button>
                }
              >
                <div className="p-0.5 space-y-0.5 text-[12px]">
                  <button
                    type="button"
                    data-testid="architect-auto-arrange-btn"
                    onClick={() => {
                      if (onAutoArrange) onAutoArrange('LR');
                      else onAutoLayout('horizontal');
                      setLayoutMenuOpen(false);
                    }}
                    className="w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <IconUntangle className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                      <span>Auto-Arrange Graph</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="architect-auto-layout-lr"
                    onClick={() => {
                      onAutoLayout('horizontal');
                      setLayoutMenuOpen(false);
                    }}
                    className="w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                  >
                    <span>Flow Left → Right</span>
                    <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]">LR</span>
                  </button>
                  <button
                    type="button"
                    data-testid="architect-auto-layout-td"
                    onClick={() => {
                      onAutoLayout('vertical');
                      setLayoutMenuOpen(false);
                    }}
                    className="w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                  >
                    <span>Flow Top → Down</span>
                    <span className="font-mono text-[10px] text-[var(--velum-ink-muted)]">TD</span>
                  </button>
                  <div className="h-px bg-[var(--velum-border)] my-1" />
                  <button
                    type="button"
                    data-testid="architect-auto-legend-btn"
                    onClick={() => {
                      onAutoLegend();
                      setLayoutMenuOpen(false);
                    }}
                    className="w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                  >
                    <span>Generate Legend</span>
                  </button>
                </div>
              </StudioPopover>

              <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5 shrink-0" />

              <button
                type="button"
                data-testid="schema-insert-trigger"
                title="Insert Diagram, Icon, Frame, or Image (/)"
                onClick={() => {
                  setInsertMenuOpen((v) => !v);
                  setIconPickerOpen(false);
                  setLayoutMenuOpen(false);
                }}
                className={`h-8 px-3 rounded-full inline-flex items-center gap-1 text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  insertMenuOpen
                    ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]'
                    : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                <span className="font-mono opacity-60">/</span>
                <span>Insert</span>
              </button>

              <button
                type="button"
                data-testid="schema-ai-trigger"
                title="AI Diagram Generator (⌘J)"
                onClick={() => {
                  onChangeRightTab('studio');
                  if (!rightOpen) onToggleRight();
                }}
                className="h-8 px-3 rounded-full inline-flex items-center gap-1 text-[12px] font-semibold bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
              >
                <span>✦ AI</span>
              </button>
            </div>
            </div>

            {/* BOTTOM-RIGHT: INLINE OVERRIDE CHIP + MINIMAL ZOOM STRIP */}
            <div className="hidden md:flex flex-wrap justify-center shrink-0 items-center gap-1.5 max-w-full">
              {overrideCount > 0 && (
                <div
                  data-testid="architect-manual-layout-banner"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="oc-floating-paper pointer-events-auto h-8 px-3 !rounded-full border border-amber-500/40 flex items-center gap-2 text-[11px] text-[var(--velum-ink)] select-none"
                >
                  <span className="font-mono-tabular font-medium text-amber-800 dark:text-amber-200">
                    {overrideCount} moved
                  </span>
                  <button
                    type="button"
                    data-testid="architect-canvas-reset-layout-btn"
                    onClick={onResetDslOverrides}
                    className="h-5 px-2.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 text-[11px] font-semibold cursor-pointer transition-colors"
                  >
                    Reset
                  </button>
                </div>
              )}

              <div className="relative pointer-events-auto">
                {bgSwitcherOpen && (
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute bottom-full mb-2 right-0 z-50"
                  >
                    <SchemaBackgroundSwitcher
                      open={bgSwitcherOpen}
                      config={bgConfig}
                      theme={theme}
                      onChange={setBgConfig}
                      onClose={() => setBgSwitcherOpen(false)}
                    />
                  </div>
                )}

                <div
                  data-testid="architect-zoom-strip"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="oc-floating-paper flex shrink-0 h-8 px-1 !rounded-[10px] items-center gap-0.5 text-[11.5px] select-none"
                >
                  <button
                    type="button"
                    aria-label="Zoom out"
                    onClick={onZoomOut}
                    className="w-6.5 h-6.5 rounded-full flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                  >
                    <IconMinus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={onResetZoom}
                    className="px-1.5 h-6.5 rounded-full font-mono-tabular font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                  >
                    {zoomPct}%
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={onZoomIn}
                    className="w-6.5 h-6.5 rounded-full flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                  >
                    <IconPlus className="w-3 h-3" />
                  </button>
                  <div className="w-px h-3.5 bg-[var(--velum-border)] mx-0.5" />
                  <button
                    type="button"
                    onClick={onFitCanvas}
                    className="px-2 h-6.5 rounded-full font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
                  >
                    Fit
                  </button>
                  <StudioPopover
                    open={zoomMoreOpen}
                    onOpenChange={setZoomMoreOpen}
                    side="top"
                    align="right"
                    widthClass="w-52"
                    ariaLabel="Canvas Display Options"
                    testId="architect-zoom-more-popover"
                    trigger={
                      <button
                        type="button"
                        data-testid="architect-zoom-more-btn"
                        aria-label="Canvas options"
                        aria-expanded={zoomMoreOpen}
                        onClick={() => {
                          setZoomMoreOpen((v) => !v);
                          setBgSwitcherOpen(false);
                        }}
                        className={`w-6.5 h-6.5 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                          zoomMoreOpen || bgSwitcherOpen || showMinimap
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                            : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        <IconMoreHorizontal className="w-3.5 h-3.5" />
                      </button>
                    }
                  >
                    <div className="p-0.5 space-y-0.5 text-[12px]">
                      <button
                        type="button"
                        data-testid="architect-toggle-map-btn"
                        onClick={() => {
                          onToggleMinimap();
                          setZoomMoreOpen(false);
                        }}
                        className="w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                      >
                        <span>Minimap</span>
                        <span className="font-mono text-[10.5px] text-[var(--velum-ink-muted)]">
                          {showMinimap ? 'On' : 'Off'}
                        </span>
                      </button>
                      <button
                        type="button"
                        data-testid="schema-bg-switcher-btn"
                        onClick={() => {
                          setZoomMoreOpen(false);
                          setBgSwitcherOpen(true);
                        }}
                        className="w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                      >
                        <span>Canvas Background</span>
                        <span className="font-mono text-[10.5px] capitalize text-[var(--velum-ink-muted)]">
                          {bgConfig.mode}
                        </span>
                      </button>
                      <div className="h-px bg-[var(--velum-border)] my-1" />
                      <button
                        type="button"
                        data-testid="schema-shortcuts-btn"
                        onClick={() => {
                          setZoomMoreOpen(false);
                          setShortcutsModalOpen(true);
                        }}
                        className="w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                      >
                        <span>Keyboard Shortcuts</span>
                        <span className="font-mono text-[10.5px] text-[var(--velum-ink-muted)]">?</span>
                      </button>
                    </div>
                  </StudioPopover>
                </div>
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

      {/* RIGHT RESIZABLE SPLIT PANE (420px default, 380-620px draggable divider) */}
      {!zenMode && !presentMode && layoutMode !== 'doc' && rightOpen && (
        <aside
          data-testid="architect-right-split-pane"
          style={{ width: `${Math.max(380, Math.min(620, rightWidth))}px` }}
          onPointerDown={(e) => e.stopPropagation()}
          className="hidden md:flex max-w-[46vw] xl:max-w-[620px] shrink-0 h-full relative flex-col bg-[var(--velum-surface)] border-l border-[var(--velum-border)] select-none z-20"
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
            className="absolute left-0 top-0 bottom-0 w-1.5 -ml-0.5 cursor-col-resize hover:bg-[var(--velum-accent)]/40 transition-colors z-30"
          />

          {/* Top Underline Tabs: Code | AI Copilot | Properties + Collapse */}
          <div
            style={{ color: '#3957a6' }}
            className="h-[42px] px-2.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-1 shrink-0 bg-[var(--velum-surface)]"
          >
            <div className="flex items-center h-full gap-0.5 min-w-0">
              {([
                { id: 'dsl' as ArchitectRightTab, label: 'Code & Schema', testId: 'architect-right-tab-dsl' },
                { id: 'studio' as ArchitectRightTab, label: 'AI Copilot', testId: 'architect-right-tab-studio' },
                { id: 'inspector' as ArchitectRightTab, label: 'Properties', testId: 'architect-right-tab-inspector' },
              ]).map((t) => {
                const active = rightTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={t.testId}
                    onClick={() => onChangeRightTab(t.id)}
                    className={`relative h-full px-2.5 inline-flex items-center gap-1.5 text-[12px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'font-semibold text-[#3957a6] dark:text-[#93aef5]'
                        : 'font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {t.id === 'studio' && (
                      <IconSpark className="w-3.5 h-3.5 text-[#3957a6] dark:text-[#93aef5] shrink-0" />
                    )}
                    {t.id === 'inspector' && (
                      <IconSliders className="w-3.5 h-3.5 opacity-80 shrink-0" />
                    )}
                    <span>{t.label}</span>
                    {active && (
                      <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#3957a6] dark:bg-[#93aef5] rounded-t-sm" />
                    )}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              title="Collapse Panel"
              aria-label="Collapse Right Split Pane"
              onClick={onToggleRight}
              className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0 transition-colors"
            >
              <IconChevronRight className="w-4 h-4" />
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
              <ContextAiAssistantPanel
                scene={scene}
                allElements={allPageElements}
                selectedElements={selectedElements}
                theme={theme}
                dslCode={dslCode}
                onUpdateDslCode={onChangeDslCode}
                folderContext={folderContext}
                folderName={folderName}
                projectSpaces={workspaceProjects}
                folders={workspaceFolders}
                activeStyle={activeStyle}
                contextRefs={contextRefs}
                onApplyElements={(nextEls, summary) => {
                  onInsertStudioElements(nextEls, true, {
                    keepDrawerOpen: true,
                    zoomToFit: true,
                    summary,
                  });
                }}
                onAppendMarkdown={(chunk) => {
                  const current = scene.proposalMarkdown || '';
                  onChangeProposalMarkdown(`${current.trimEnd()}\n\n${chunk.trimStart()}`);
                }}
                onFocusElements={onFocusElements}
                onOpenAiSettings={onOpenAiSettings}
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
                  {/* Compact Quick Action Bar for Selected Element */}
                  <section className="px-3 py-2 flex items-center justify-between gap-1 bg-[var(--velum-surface-muted)]/30">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)] truncate">
                      {selectedElements.length > 1
                        ? `${selectedElements.length} selected`
                        : isErdTable
                        ? 'ERD table'
                        : isConnector
                        ? 'Connector'
                        : primary.roleLayer || 'Node'}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        title={primary.isLocked ? 'Unlock' : 'Lock'}
                        onClick={() =>
                          onPatchSelected({ isLocked: !primary.isLocked }, primary.isLocked ? 'Unlock' : 'Lock')
                        }
                        className={`h-6.5 px-2 rounded-[6px] text-[11px] font-medium cursor-pointer transition-colors ${
                          primary.isLocked
                            ? 'bg-[#3957a6]/12 text-[#3957a6] dark:text-[#93aef5]'
                            : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        {primary.isLocked ? 'Locked' : 'Lock'}
                      </button>
                      {onReorderLayer && (
                        <>
                          <button
                            type="button"
                            title="Bring Forward"
                            onClick={() => onReorderLayer('forward')}
                            className="h-6.5 px-1.5 rounded-[6px] text-[11px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                          >
                            Front
                          </button>
                          <button
                            type="button"
                            title="Send Backward"
                            onClick={() => onReorderLayer('backward')}
                            className="h-6.5 px-1.5 rounded-[6px] text-[11px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                          >
                            Back
                          </button>
                        </>
                      )}
                      {onDuplicateSelected && (
                        <button
                          type="button"
                          title="Duplicate"
                          onClick={onDuplicateSelected}
                          className="h-6.5 px-1.5 rounded-[6px] text-[11px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                        >
                          Copy
                        </button>
                      )}
                      {onDeleteSelected && (
                        <button
                          type="button"
                          title="Delete"
                          onClick={onDeleteSelected}
                          className="h-6.5 px-1.5 rounded-[6px] text-[11px] text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer transition-colors"
                        >
                          Del
                        </button>
                      )}
                    </div>
                  </section>

                  <section className="p-3.5 space-y-2.5">
                    <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      Details
                    </div>

                    <div className="space-y-2">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-[var(--velum-ink-muted)]">Name</span>
                        <input
                          type="text"
                          data-testid="arch-spec-name"
                          value={primary.text || ''}
                          onChange={(e) => onPatchSelected({ text: e.target.value }, 'Rename Node')}
                          className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[#3957a6]"
                        />
                      </label>

                      {!isConnector && (
                        <>
                          <label className="block space-y-1">
                            <span className="text-[11px] text-[var(--velum-ink-muted)]">
                              Tech stack subtitle
                            </span>
                            <input
                              type="text"
                              data-testid="arch-spec-subtitle"
                              value={primary.subtitle || ''}
                              placeholder="e.g. Go · gRPC · PostgreSQL 16"
                              onChange={(e) => onPatchSelected({ subtitle: e.target.value }, 'Update Tech Stack')}
                              className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)] font-mono text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[#3957a6]"
                            />
                          </label>

                          {/* Basic Fill & Stroke Quick Colors */}
                          <div className="grid grid-cols-2 gap-3 pt-0.5">
                            <div className="space-y-1">
                              <span className="text-[11px] text-[var(--velum-ink-muted)] block">Fill</span>
                              <div className="flex items-center gap-1.5">
                                {['#eff6ff', '#ecfdf5', '#fffbeb', '#f5f3ff', '#fef2f2', 'transparent'].map((hex) => (
                                  <button
                                    key={hex}
                                    type="button"
                                    aria-label={`Fill ${hex}`}
                                    onClick={() => onPatchSelected({ backgroundColor: hex }, 'Change Fill')}
                                    className={`w-4.5 h-4.5 rounded-[4px] border cursor-pointer transition-transform hover:scale-110 ${
                                      primary.backgroundColor?.toLowerCase() === hex
                                        ? 'border-[#3957a6] ring-1 ring-[#3957a6]'
                                        : 'border-black/15 dark:border-white/20'
                                    }`}
                                    style={{
                                      background:
                                        hex === 'transparent'
                                          ? 'repeating-conic-gradient(#cbd5e1 0% 25%, #fff 0% 50%) 50% / 6px 6px'
                                          : hex,
                                    }}
                                  />
                                ))}
                              </div>
                            </div>
                            <div className="space-y-1">
                              <span className="text-[11px] text-[var(--velum-ink-muted)] block">Border</span>
                              <div className="flex items-center gap-1.5">
                                {['#2563eb', '#059669', '#d97706', '#7c3aed', '#dc2626', '#475569'].map((hex) => (
                                  <button
                                    key={hex}
                                    type="button"
                                    aria-label={`Stroke ${hex}`}
                                    onClick={() => onPatchSelected({ strokeColor: hex }, 'Change Stroke')}
                                    className={`w-4.5 h-4.5 rounded-[4px] border cursor-pointer transition-transform hover:scale-110 ${
                                      primary.strokeColor?.toLowerCase() === hex
                                        ? 'border-[var(--velum-ink)] ring-1 ring-[#3957a6]'
                                        : 'border-black/15 dark:border-white/20'
                                    }`}
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="pt-1">
                            <button
                              type="button"
                              data-testid="arch-spec-metadata-toggle"
                              aria-expanded={showExtendedNodeSpecs}
                              onClick={() => setShowExtendedNodeSpecs((v) => !v)}
                              className="w-full h-8 px-2.5 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] flex items-center justify-between cursor-pointer transition-colors"
                            >
                              <span>Metadata, SLA &amp; drill-down</span>
                              <IconChevronDown
                                className={`w-3.5 h-3.5 text-[var(--velum-ink-muted)] transition-transform ${
                                  showExtendedNodeSpecs ? 'rotate-180' : ''
                                }`}
                              />
                            </button>

                            {showExtendedNodeSpecs && (
                              <div className="mt-2 pt-2 border-t border-[var(--velum-border)] space-y-2">
                                <label className="block space-y-1">
                                  <span className="text-[11px] text-[var(--velum-ink-muted)]">
                                    Role / CIDR layer
                                  </span>
                                  <input
                                    type="text"
                                    data-testid="arch-spec-role"
                                    value={primary.roleLayer || ''}
                                    placeholder="e.g. Compute · 10.0.1.0/24"
                                    onChange={(e) => onPatchSelected({ roleLayer: e.target.value }, 'Update Role Layer')}
                                    className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)] font-mono text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[#3957a6]"
                                  />
                                </label>

                                <div className="grid grid-cols-2 gap-1.5">
                                  <label className="block space-y-1">
                                    <span className="text-[11px] text-[var(--velum-ink-muted)]">Owner team</span>
                                    <input
                                      type="text"
                                      data-testid="arch-spec-owner"
                                      value={primary.ownerName || ''}
                                      placeholder="Platform"
                                      onChange={(e) => onPatchSelected({ ownerName: e.target.value }, 'Update Owner Team')}
                                      className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[#3957a6]"
                                    />
                                  </label>
                                  <label className="block space-y-1">
                                    <span className="text-[11px] text-[var(--velum-ink-muted)]">SLA target</span>
                                    <input
                                      type="text"
                                      data-testid="arch-spec-sla"
                                      value={primary.slaMetric || ''}
                                      placeholder="99.99%"
                                      onChange={(e) => onPatchSelected({ slaMetric: e.target.value }, 'Update SLA Target')}
                                      className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)] font-mono text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[#3957a6]"
                                    />
                                  </label>
                                </div>

                                <label className="block space-y-1">
                                  <span className="text-[11px] text-[var(--velum-ink-muted)]">
                                    Drill-down linked view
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
                                    className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[#3957a6]"
                                  >
                                    <option value="">None (inspect record only)</option>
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
                                  <span className="text-[11px] text-[var(--velum-ink-muted)]">
                                    Tags (comma-separated)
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
                                    className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)] font-mono text-[11px] text-[var(--velum-ink)] focus:outline-none focus:border-[#3957a6]"
                                  />
                                </label>
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                            <button
                              type="button"
                              data-testid="arch-spec-blast-radius-btn"
                              onClick={() => onRunBlastRadius(primary.id)}
                              className="h-8 px-2.5 rounded-[7px] border border-[#3957a6]/35 bg-[#3957a6]/8 hover:bg-[#3957a6]/14 text-[#3957a6] dark:text-[#93aef5] text-[11.5px] font-medium flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                            >
                              <IconFlowGraph className="w-3.5 h-3.5 shrink-0" />
                              <span>Blast radius</span>
                            </button>
                            <button
                              type="button"
                              onClick={onToggleAdrDrawer}
                              className="h-8 px-2.5 rounded-[7px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] text-[11.5px] font-medium flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                            >
                              <span>Link ADR</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    {isErdTable && (
                      <button
                        type="button"
                        data-testid="arch-spec-edit-erd-btn"
                        onClick={() => onEditErdTable(primary)}
                        className="w-full h-8 px-3 rounded-[7px] bg-[#3957a6] hover:opacity-90 text-white text-[12px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-opacity"
                      >
                        <IconDatabase className="w-3.5 h-3.5" />
                        <span>Edit ERD columns (PK / FK)</span>
                      </button>
                    )}
                  </section>

                  {/* Colored Icon Badge Picker */}
                  {!isConnector && !isErdTable && (
                    <section className="p-3.5 space-y-2">
                      <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                        Service icon
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {ICON_BADGE_CHOICES.map((ic) => (
                          <button
                            key={ic.key}
                            type="button"
                            onClick={() => onPatchSelected({ iconKey: ic.key }, 'Change Service Icon')}
                            className={`p-1.5 rounded-[7px] border flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                              primary.iconKey === ic.key
                                ? 'border-[#3957a6] bg-[#3957a6]/10'
                                : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/30 hover:bg-[var(--velum-surface-muted)]'
                            }`}
                          >
                            <ArchitectStencilBadge iconKey={ic.key} id={ic.key} theme={theme} />
                            <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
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
                      <div className="space-y-1.5">
                        <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                          ERD cardinality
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
                                className={`h-7 rounded-[6px] border font-mono text-[11px] font-medium cursor-pointer transition-colors ${
                                  isActive
                                    ? 'border-[#3957a6]/50 bg-[#3957a6]/10 text-[#3957a6] dark:text-[#93aef5]'
                                    : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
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
                          className={`w-full h-7.5 px-2.5 rounded-[7px] border text-[11.5px] font-medium flex items-center justify-between cursor-pointer transition-colors ${
                            primary.endArrowhead === 'many-optional' || primary.endArrowhead === 'one-optional'
                              ? 'border-[#3957a6]/50 bg-[#3957a6]/10 text-[#3957a6] dark:text-[#93aef5]'
                              : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                          }`}
                        >
                          <span>Nullable (0..N)</span>
                          <span className="font-mono text-[11px]">
                            {primary.endArrowhead === 'many-optional' || primary.endArrowhead === 'one-optional' ? 'On' : 'Off'}
                          </span>
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                          Routing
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
                              className={`h-7 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors ${
                                (primary.arrowRouting || 'elbow') === rt.id
                                  ? 'border-[#3957a6]/50 bg-[#3957a6]/10 text-[#3957a6] dark:text-[#93aef5]'
                                  : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                              }`}
                            >
                              {rt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-[var(--velum-ink-muted)]">Protocol label</span>
                        <input
                          type="text"
                          data-testid="arch-connector-label-input"
                          value={primary.text || ''}
                          placeholder="HTTPS · gRPC · SQL · Kafka"
                          onChange={(e) => onPatchSelected({ text: e.target.value }, 'Protocol Label')}
                          className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)] font-mono text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[#3957a6]"
                        />
                      </label>
                    </section>
                  )}

                  {creativeProMode ? (
                    <section className="p-3.5">
                      <ProCreativeInspectorTabs
                        selectedElements={selectedElements}
                        onPatchSelected={onPatchSelected}
                        onBooleanOp={onBooleanOp}
                        isNodeEditing={isNodeEditing}
                        onToggleNodeEditing={onToggleNodeEditing}
                        onOpenBrandGraph={onOpenBrandGraph}
                        onOpenMotionTimeline={onOpenMotionTimeline}
                      />
                    </section>
                  ) : onToggleCreativeProMode ? (
                    <section className="p-3.5">
                      <button
                        type="button"
                        data-testid="arch-enable-pro-stack-btn"
                        onClick={onToggleCreativeProMode}
                        className="w-full h-8 px-2.5 rounded-[7px] border border-dashed border-[var(--velum-border-strong)] hover:border-[#3957a6] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[#3957a6] cursor-pointer transition-colors"
                      >
                        Pro stack (vectors, blend, LUTs, masks)
                      </button>
                    </section>
                  ) : null}

                  {/* Always-accessible Doc/History/Export footer strip even while selected */}
                  <section className="p-3 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={onOpenHistory}
                      className="h-7.5 px-2.5 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <IconHistory className="w-3.5 h-3.5 opacity-75" />
                      <span>History</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenExport}
                      className="h-7.5 px-2.5 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <IconDownload className="w-3.5 h-3.5 opacity-75" />
                      <span>Export</span>
                    </button>
                  </section>
                </>
              ) : (
                /* Nothing Selected: Clean Canvas Controls + Quick Access to Basic & Recent Features */
                <>
                  <section className="p-3.5 space-y-2.5">
                    <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      Canvas
                    </div>
                    <button
                      type="button"
                      onClick={onToggleSnapToPort}
                      aria-pressed={snapToPort}
                      className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between text-[12px] text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <span>Snap connectors to ports</span>
                      <span
                        className={`w-7.5 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                          snapToPort ? 'bg-[#3957a6] justify-end' : 'bg-[var(--velum-border-strong)] justify-start'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full bg-white" />
                      </span>
                    </button>

                    <div className="space-y-1">
                      <span className="text-[11px] text-[var(--velum-ink-muted)] block px-1">Grid style</span>
                      <div className="grid grid-cols-4 gap-1 p-0.5 rounded-[7px] bg-[var(--velum-surface-muted)]/70">
                        {(
                          [
                            { id: 'grid' as CanvasGridStyle, label: 'Grid' },
                            { id: 'blueprint' as CanvasGridStyle, label: 'Plan' },
                            { id: 'dots' as CanvasGridStyle, label: 'Dots' },
                            { id: 'none' as CanvasGridStyle, label: 'None' },
                          ] as const
                        ).map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => onSetGridStyle(g.id)}
                            className={`h-6.5 rounded-[5px] text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                              gridStyle === g.id
                                ? 'bg-[var(--velum-surface)] text-[#3957a6] dark:text-[#93aef5] shadow-xs'
                                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>

                  <section className="p-3.5 space-y-1">
                    <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)] pb-1">
                      Layout
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onAutoLayout('horizontal')}
                        className="h-8 px-2.5 rounded-[7px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink)] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <IconFlowGraph className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                        <span>Auto LR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onAutoLayout('vertical')}
                        className="h-8 px-2.5 rounded-[7px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink)] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <IconUntangle className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                        <span>Auto TD</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={onAutoLegend}
                      className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <IconSidebarRight className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                      <span>Generate legend</span>
                    </button>
                    <button
                      type="button"
                      onClick={onFitCanvas}
                      className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <IconFrame className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                      <span>Zoom to fit</span>
                    </button>
                  </section>

                  <section className="p-3.5 space-y-0.5">
                    <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)] pb-1">
                      Workspace &amp; tools
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!leftOpen) onToggleLeft();
                      }}
                      className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconLayers className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                        <span>Pages &amp; layers</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
                        {pages.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeLayoutMode(layoutMode === 'split' ? 'canvas' : 'split')}
                      className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconFrameCard className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                        <span>Linked document</span>
                      </span>
                      <span className="text-[11px] text-[var(--velum-ink-muted)]">
                        {layoutMode === 'split' ? 'Shown' : 'Open'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={onToggleVerifyDrawer}
                      className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconShield className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                        <span>Verify rules</span>
                      </span>
                      {verifyOpenIssueCount > 0 && (
                        <span className="font-mono-tabular text-[11px] text-amber-700 dark:text-amber-300">
                          {verifyOpenIssueCount}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleAdrDrawer}
                      className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconDatabase className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                        <span>ADR decisions</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
                        {adrs.length}
                      </span>
                    </button>
                    {onToggleComments && (
                      <button
                        type="button"
                        onClick={onToggleComments}
                        className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <IconComment className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                          <span>Comments</span>
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
                          {scene.comments?.length || 0}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onToggleFlowBar}
                      className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <IconPlay className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                      <span>Playable flows</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPresetsDrawerOpen(true)}
                      className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <IconSpark className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                      <span>Templates &amp; presets</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStyleModalOpen(true)}
                      className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <IconSliders className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                      <span>Visual styles</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenHistory}
                      className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <IconHistory className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                      <span>Version history</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenExport}
                      className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <IconDownload className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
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

      {/* ERASER.IO SCHEMA STUDIO MODALS & DRAWERS */}
      <SchemaCommandPalette
        open={commandPaletteOpen}
        registry={actionRegistry}
        onClose={() => setCommandPaletteOpen(false)}
      />
      <SchemaExportModal
        open={exportModalOpen}
        dslCode={dslCode}
        boardTitle={scene.title}
        theme={theme}
        onClose={() => setExportModalOpen(false)}
      />
      <SchemaShareModal
        open={shareModalOpen}
        fileId={scene.id}
        boardTitle={scene.title}
        onClose={() => setShareModalOpen(false)}
      />
      <SchemaCustomStyleModal
        open={styleModalOpen}
        onClose={() => setStyleModalOpen(false)}
      />
      <SchemaPresetsDrawer
        open={presetsDrawerOpen}
        onClose={() => setPresetsDrawerOpen(false)}
      />
      <SchemaShortcutsModal
        open={shortcutsModalOpen}
        onClose={() => setShortcutsModalOpen(false)}
      />
    </div>
  );
}
