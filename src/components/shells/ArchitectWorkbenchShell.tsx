import { Instrument } from '../icons/Instrument';
import { ToolFold } from '../ui/ToolFold';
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
import { Select } from '../ui';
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
import { SchemaDiagramCatalog } from '../architect/eraser/SchemaDiagramCatalog';
import type { DeviceFrameKind } from '../architect/eraser/SchemaDeviceFrames';
import { ProCreativeInspectorTabs } from '../studio/ProCreativeInspectorTabs';
import {
  DockGlyphAiOrb,
  DockGlyphArrow,
  DockGlyphComment,
  DockGlyphDatabase,
  DockGlyphEllipse,
  DockGlyphHand,
  DockGlyphInsert,
  DockGlyphLayout,
  DockGlyphLine,
  DockGlyphPencil,
  DockGlyphSelect,
  DockGlyphShape,
  DockGlyphSticky,
  DockGlyphText,
  DockGlyphZone,
  TactileCanvasDock,
  TactileDockButton,
  TactileDockDivider,
} from '../studio/TactileCanvasDock';

function isConnectorOrTextOnly(el: ExcalidrawElement): boolean {
  return el.type === 'arrow' || el.type === 'line' || el.type === 'freedraw';
}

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
  onOpenCollabIdentity?: () => void;
  collabRoomId?: string;
  collabConnected?: boolean;
  collabPeerCount?: number;
  collaborators?: Array<{ id: string; name: string; role?: string }>;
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
  onOpenCollabIdentity,
  collabRoomId,
  collabConnected,
  collabPeerCount = 0,
  collaborators,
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
  const [mobileSplitPane, setMobileSplitPane] = useState<'doc' | 'canvas'>('doc');
  const [leftTab, setLeftTab] = useState<'stencils' | 'icons' | 'outline'>('stencils');
  const [sidebarIconPack, setSidebarIconPack] = useState<SchemaIconPackId | 'all'>('all');
  const [sidebarIconQuery, setSidebarIconQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllStencils, setShowAllStencils] = useState(false);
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
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [showExtendedNodeSpecs, setShowExtendedNodeSpecs] = useState(false);
  const [customIcons, setCustomIcons] = useState<CustomUploadedIcon[]>([]);
  const [customIconsError, setCustomIconsError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const dragStateRef = useRef<{ startX: number; startW: number } | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const docDragRef = useRef<{ startX: number; startW: number; containerW: number } | null>(null);
  const [isDocDragging, setIsDocDragging] = useState(false);
  const [docPaneWidthPx, setDocPaneWidthPx] = useState<number | null>(() => {
    try {
      const saved = window.localStorage.getItem('calque_schema_doc_width_v1');
      if (!saved) return null;
      const parsed = Number(saved);
      return Number.isFinite(parsed) && parsed >= 300 ? Math.round(parsed) : null;
    } catch {
      return null;
    }
  });
  const docPaneWidthLatestRef = useRef<number | null>(docPaneWidthPx);
  docPaneWidthLatestRef.current = docPaneWidthPx;
  const overrideCount = Object.keys(dslOverrides || {}).length;
  const filtersActive = hasActiveMapFilters(mapFilters);

  // Load custom team icons from live /api/icons endpoint (non-blocking)
  useEffect(() => {
    let active = true;
    authorizedFetch('/api/icons')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!active) return;
        if (Array.isArray(j?.custom)) {
          setCustomIcons(j.custom);
          setCustomIconsError(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setCustomIconsError(err instanceof Error ? err.message : 'Unable to load custom team icons');
      });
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
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (rightOpen && rightTab === 'studio') {
          onToggleRight();
        } else {
          onChangeRightTab('studio');
          if (!rightOpen) onToggleRight();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        e.stopPropagation();
        onToggleLeft();
      } else if (e.altKey && !e.metaKey && !e.ctrlKey && e.key === '1') {
        e.preventDefault();
        e.stopPropagation();
        onChangeLayoutMode('doc');
      } else if (e.altKey && !e.metaKey && !e.ctrlKey && e.key === '2') {
        e.preventDefault();
        e.stopPropagation();
        onChangeLayoutMode('split');
      } else if (e.altKey && !e.metaKey && !e.ctrlKey && e.key === '3') {
        e.preventDefault();
        e.stopPropagation();
        onChangeLayoutMode('canvas');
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
  }, [onChangeLayoutMode, onChangeRightTab, onToggleLeft, onToggleRight, rightOpen, rightTab]);
  const activeRightPaneOffset =
    !zenMode && !presentMode && layoutMode !== 'doc' && rightOpen
      ? Math.max(260, Math.min(560, rightWidth))
      : 0;

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (dragStateRef.current) {
        const dx = dragStateRef.current.startX - e.clientX;
        const next = Math.max(260, Math.min(560, dragStateRef.current.startW + dx));
        onChangeRightWidth(next);
      }
      if (docDragRef.current) {
        const { startX, startW, containerW } = docDragRef.current;
        const maxW = Math.max(300, Math.floor(containerW * 0.65));
        const next = Math.max(300, Math.min(maxW, Math.round(startW + (e.clientX - startX))));
        setDocPaneWidthPx(next);
      }
    };
    const onUp = () => {
      dragStateRef.current = null;
      if (docDragRef.current) {
        docDragRef.current = null;
        setIsDocDragging(false);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        const finalW = docPaneWidthLatestRef.current;
        if (finalW !== null) {
          try {
            window.localStorage.setItem('calque_schema_doc_width_v1', String(finalW));
          } catch {
            // ignore storage restrictions
          }
        }
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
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

  const isMobileDocActive =
    layoutMode === 'doc' || (layoutMode === 'split' && mobileSplitPane === 'doc');

  return (
    <div
      data-testid="architect-workbench-shell"
      data-studio="architect"
      className={`schema-eraser-studio relative flex-1 min-h-0 w-full flex flex-col overflow-hidden bg-[var(--bg-page)] ${
        !zenMode && !presentMode && layoutMode !== 'canvas' ? 'pt-[56px] sm:pt-0' : ''
      }`}
    >
      {/* Hide MobileStudioChrome bottom drawing dock when viewing Document mode on mobile (< 768px) */}
      {isMobileDocActive && (
        <style>{`@media (max-width: 767px) { [data-testid="mobile-studio-dock"] { display: none !important; } }`}</style>
      )}
      <WatercolorFilterBank instanceId={scene.id || 'schema'} />
      <input
        ref={imageInputRef}
        type="file"
        aria-label="Upload diagram image"
        accept="image/png,image/jpeg,image/gif,image/svg+xml,image/webp"
        className="hidden"
        onChange={handleImageFilePicked}
      />
      {/* MOBILE (< sm) NORMAL-FLOW SINGLE-PANE SWITCHER — never overlaps Document H1 */}
      {(layoutMode === 'split' || layoutMode === 'doc') && !zenMode && !presentMode && (
        <div
          data-testid="architect-mobile-split-toggle"
          onPointerDown={(e) => e.stopPropagation()}
          className="sm:hidden shrink-0 px-3 py-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center"
        >
          <div className="inline-flex items-center rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5 text-[12.5px]">
            {(['doc', 'canvas'] as const).map((pane) => {
              const active = layoutMode === 'doc' ? pane === 'doc' : mobileSplitPane === pane;
              return (
                <button
                  key={pane}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    if (layoutMode === 'doc' && pane === 'canvas') {
                      onChangeLayoutMode('canvas');
                    } else {
                      setMobileSplitPane(pane);
                    }
                  }}
                  className={`h-7 px-3.5 rounded-[5px] font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {pane === 'doc' ? 'Document' : 'Canvas'}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div ref={splitContainerRef} className="flex-1 min-h-0 w-full flex overflow-hidden">
      {/* LEFT FLUSH ERASER.IO EXPLORER SIDEBAR (244px, #FDFDFD/#131418, hairline underline tabs) */}
      {!zenMode && !presentMode && layoutMode === 'canvas' && leftOpen && (
        <aside
          data-testid="architect-left-sidebar"
          onPointerDown={(e) => e.stopPropagation()}
          className="hidden sm:flex absolute lg:static left-0 top-0 bottom-0 w-[244px] shrink-0 h-full flex-col bg-[var(--velum-surface)] border-r border-[var(--velum-border)] shadow-lg lg:shadow-none select-none z-40 lg:z-20"
        >
          {/* Underline Tabs: Library | Icons | Outline */}
          <div className="h-[44px] px-2.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-1 shrink-0">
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
                    className={`relative h-full px-2 inline-flex items-center gap-1 text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'text-[var(--velum-ink)] font-semibold'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] font-medium'
                    }`}
                  >
                    <span>{t.label}</span>
                    {'count' in t && (
                      <span className="tabular-nums text-[12px] font-medium text-[var(--velum-ink-muted)]">{t.count}</span>
                    )}
                    {active && (
                      <span className="absolute bottom-0 left-1.5 right-1.5 h-[2px] bg-[var(--velum-accent-brand)] rounded-t-full" />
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
              className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0 transition-colors"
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
                    aria-label="Filter architecture components"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter components..."
                    className="w-full h-8 pl-8 pr-2.5 rounded-full bg-[var(--velum-surface-muted)] border border-transparent text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:bg-[var(--velum-surface)] transition-colors"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto velum-thin-scroll px-2.5 py-2.5 pb-6 space-y-4">
                {/* Calm Component Rows */}
                {filteredCloud.length > 0 && (
                  <section className="space-y-0.5">
                    <div className="flex items-center justify-between px-2 pb-1">
                      <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                        Infrastructure
                      </span>
                      <span className="tabular-nums text-[12px] font-medium text-[var(--velum-ink-muted)]/80">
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
                        className="w-full h-8 px-2 rounded-[8px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors group"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-5 h-5 rounded-[6px] flex items-center justify-center shrink-0">
                            <ArchitectStencilBadge iconKey={item.iconKey} id={item.id} theme={theme} />
                          </span>
                          <span className="text-[12.5px] font-medium text-[var(--velum-ink)] truncate">
                            {SHORT_STENCIL_LABELS[item.id] || item.label}
                          </span>
                        </span>
                        <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)]/75 text-[12px] font-semibold tracking-[0.03em] text-[var(--velum-ink-muted)] uppercase shrink-0">
                          {(item.iconKey || item.id).toString().slice(0, 3)}
                        </span>
                      </button>
                    ))}
                  </section>
                )}

                {/* Data, Zones & Media */}
                {(!q || 'erd table database sql subnet zone image frame'.includes(q)) && (
                  <section className="space-y-0.5">
                    <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-2 pb-1">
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
                      className="w-full h-8 px-2 rounded-[8px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <IconDatabase className="w-3.5 h-3.5 text-[var(--studio-schema)]" />
                        <span className="text-[12.5px] font-medium text-[var(--velum-ink)]">ERD Table</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--studio-schema-soft)] text-[var(--studio-schema)] text-[12px] font-semibold">SQL</span>
                    </button>
                    <button
                      type="button"
                      data-testid="arch-stencil-subnet"
                      onClick={insertSubnet}
                      className="w-full h-8 px-2 rounded-[8px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <IconFrame className="w-3.5 h-3.5 text-[var(--studio-flow)]" />
                        <span className="text-[12.5px] font-medium text-[var(--velum-ink)]">VPC / Subnet</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--studio-flow-soft)] text-[var(--studio-flow)] text-[12px] font-semibold">VPC</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIconPickerOpen(true)}
                      className="w-full h-8 px-2 rounded-[8px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <IconLayers className="w-3.5 h-3.5 text-[var(--studio-frame)]" />
                        <span className="text-[12.5px] font-medium text-[var(--velum-ink)]">8-Pack Icon Library</span>
                      </span>
                      <span className="tabular-nums px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] text-[12px] font-semibold text-[var(--velum-ink-muted)]">{BUILTIN_SCHEMA_ICONS.length}</span>
                    </button>
                  </section>
                )}

                {/* Quick Media & Device Frames */}
                {!q && (
                  <section className="space-y-0.5">
                    <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-2 pb-1">
                      Media &amp; Frames
                    </div>
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="w-full h-8 px-2 rounded-[8px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between text-[12.5px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <span>Upload Image</span>
                      <span className="tabular-nums text-[12px] font-medium text-[var(--velum-ink-muted)]">10MB</span>
                    </button>
                    {(['browser', 'laptop', 'phone', 'terminal'] as DeviceFrameKind[]).map((fk) => (
                      <button
                        key={fk}
                        type="button"
                        onClick={() => handleInsertDeviceFrame(fk)}
                        className="w-full h-7 px-2 rounded-[8px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between text-[12px] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] capitalize cursor-pointer transition-colors"
                      >
                        <span>{fk} Frame</span>
                        <span className="text-[12px] font-semibold text-[var(--velum-ink-muted)]">SVG</span>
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
                    className="w-full h-8 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer"
                  >
                    {showAllStencils ? 'Hide C4 stencils' : 'Show C4 & Badges'}
                  </button>
                )}

                {(q || showAllStencils) && filteredC4.length > 0 && (
                  <section className="space-y-0.5">
                    <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-2 pb-1">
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
                        className="w-full h-8 px-2 rounded-[8px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-5 h-5 flex items-center justify-center shrink-0">
                            <ArchitectStencilBadge iconKey={item.iconKey} id={item.id} theme={theme} />
                          </span>
                          <span className="text-[12px] font-medium text-[var(--velum-ink)] truncate">
                            {SHORT_STENCIL_LABELS[item.id] || item.label}
                          </span>
                        </span>
                        <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] text-[12px] font-semibold text-[var(--velum-ink-muted)]">C4</span>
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
                      className="w-full h-8 px-2 rounded-[8px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <span>SLA Metric Pill</span>
                      <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--studio-plan-soft)] text-[var(--studio-plan)] text-[12px] font-semibold">SLA</span>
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
                      className="w-full h-8 px-2 rounded-[8px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <span>Status Badge</span>
                      <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--studio-trace-soft)] text-[var(--studio-trace)] text-[12px] font-semibold">TAG</span>
                    </button>
                  </section>
                )}
              </div>

              {/* Pinned bottom AI trigger */}
              <div className="p-2.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] shrink-0">
                <button
                  type="button"
                  onClick={() => { onChangeRightTab('studio'); if (!rightOpen) onToggleRight(); }}
                  className="w-full h-8 px-3 rounded-[6px] bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] text-[12px] font-semibold flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span>✦ Generate with AI</span>
                  <kbd className="text-[12px] font-semibold opacity-85">⌘J</kbd>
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
                    aria-label="Search architecture icons"
                    value={sidebarIconQuery}
                    onChange={(e) => setSidebarIconQuery(e.target.value)}
                    placeholder="Search AWS, K8s, GCP..."
                    className="w-full h-8 pl-8 pr-2.5 rounded-full bg-[var(--velum-surface-muted)] border border-transparent text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:bg-[var(--velum-surface)] transition-colors"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSidebarIconPack('all')}
                    className={`px-2 h-6 rounded-[6px] border text-[12px] font-medium cursor-pointer transition-colors duration-150 ${
                      sidebarIconPack === 'all'
                        ? 'border-[var(--velum-accent-brand)]/35 bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] font-semibold'
                        : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/75 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    All
                  </button>
                  {SCHEMA_ICON_PACKS.map((pk) => {
                    const packLabel =
                      pk === 'tech-logos'
                        ? 'Tech'
                        : pk === 'aws' || pk === 'gcp'
                        ? pk.toUpperCase()
                        : pk === 'k8s'
                        ? 'K8s'
                        : pk.charAt(0).toUpperCase() + pk.slice(1);
                    return (
                      <button
                        key={pk}
                        type="button"
                        onClick={() => setSidebarIconPack(pk)}
                        className={`px-2 h-6 rounded-[6px] border text-[12px] font-medium cursor-pointer transition-colors duration-150 ${
                          sidebarIconPack === pk
                            ? 'border-[var(--velum-accent-brand)]/35 bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] font-semibold'
                            : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/75 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        {packLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto velum-thin-scroll p-2.5">
                {customIconsError && (
                  <div
                    role="alert"
                    className="mb-2 px-2.5 py-1.5 rounded-[8px] border border-[var(--velum-danger)]/35 bg-[var(--velum-danger-soft)] text-[12px] text-[var(--velum-danger)]"
                  >
                    {customIconsError}
                  </div>
                )}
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
                      className="h-12 rounded-[8px] border border-transparent bg-[var(--velum-surface-muted)]/55 hover:border-[var(--velum-accent-brand)]/35 hover:bg-[var(--velum-accent-brand-soft)] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
                    >
                      <IconGlyph name={icon.id} size={18} theme={theme} customIcons={customIcons} />
                      <span className="text-[12px] tabular-nums text-[var(--velum-ink-muted)] truncate max-w-[50px] px-0.5">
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
                  <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Pages
                  </span>
                  <button
                    type="button"
                    data-testid="architect-add-page-btn"
                    onClick={onAddPage}
                    className="h-5.5 px-2 rounded-[6px] text-[12px] font-medium text-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] inline-flex items-center gap-0.5 cursor-pointer transition-colors"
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
                      <span className="tabular-nums text-[12px] opacity-70">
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
                  className="w-full h-7 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[12px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
                >
                  Load Sample Architecture
                </button>
              </div>

              <div className="flex-1 overflow-y-auto velum-thin-scroll p-2.5 space-y-2 text-[12px]">
                <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-1">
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
                        className={`w-full h-6.5 pl-6 pr-2 rounded-[10px] flex items-center justify-between text-[12px] cursor-pointer transition-colors ${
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
                          className={`w-full h-6.5 pl-5 pr-2 rounded-[10px] flex items-center gap-1.5 text-[12px] font-medium cursor-pointer transition-colors ${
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
                            className={`w-full h-6.5 pl-9 pr-2 rounded-[10px] flex items-center justify-between text-[12px] cursor-pointer transition-colors ${
                              selectedIds.includes(svc.id)
                                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                                : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                            }`}
                          >
                            <span className="truncate">{svc.text?.split('\n')[0] || svc.type}</span>
                            {svc.subtitle && (
                              <span className="tabular-nums text-[12px] text-[var(--velum-ink-muted)] truncate max-w-[64px]">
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
                    className={`w-full h-7 px-2 rounded-[10px] flex items-center justify-between text-[12px] cursor-pointer transition-colors ${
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

      {/* COLLAPSIBLE & DRAGGABLE SPLIT DOC + CANVAS PANE */}
      {layoutMode !== 'canvas' && (
        <div
          data-testid="architect-doc-pane-wrapper"
          style={
            layoutMode === 'split' && docPaneWidthPx !== null
              ? ({ '--doc-split-w': `${docPaneWidthPx}px` } as React.CSSProperties)
              : undefined
          }
          className={
            layoutMode === 'doc'
              ? 'flex-1 min-w-0 h-full overflow-hidden'
              : `${
                  mobileSplitPane === 'doc' ? 'flex-1 w-full' : 'hidden'
                } sm:block sm:flex-none sm:w-[var(--doc-split-w,38%)] sm:min-w-[300px] sm:max-w-[65%] shrink-0 h-full overflow-hidden`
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
            collaborators={collaborators}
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
            onHidePane={() => onChangeLayoutMode('canvas')}
            onDeleteDocument={() => {
              onChangeProposalMarkdown('');
              onChangeLayoutMode('canvas');
            }}
          />
        </div>
      )}

      {/* Draggable Document / Canvas Split Divider */}
      {layoutMode === 'split' && !zenMode && !presentMode && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize Document and Canvas Split"
          data-testid="architect-doc-split-resizer"
          title="Drag to resize · Double-click to reset"
          onDoubleClick={() => {
            setDocPaneWidthPx(null);
            try {
              window.localStorage.removeItem('calque_schema_doc_width_v1');
            } catch {
              // ignore storage errors
            }
          }}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const container = splitContainerRef.current;
            const docEl = container?.querySelector('[data-testid="architect-doc-pane-wrapper"]') as HTMLElement | null;
            const containerW = container ? container.getBoundingClientRect().width : window.innerWidth;
            const startW = docEl ? docEl.getBoundingClientRect().width : docPaneWidthPx ?? Math.round(containerW * 0.38);
            docDragRef.current = { startX: e.clientX, startW, containerW };
            setIsDocDragging(true);
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';
          }}
          className={`hidden sm:flex relative w-2 -mx-1 shrink-0 h-full cursor-col-resize z-30 items-center justify-center group/resizer select-none`}
        >
          <span
            className={`w-[2px] h-full transition-colors ${
              isDocDragging
                ? 'bg-[var(--accent-blue)]'
                : 'bg-transparent group-hover/resizer:bg-[var(--accent-blue)]/55'
            }`}
          />
        </div>
      )}

      {/* CENTER PRECISION ARCHITECTURE CANVAS */}
      {layoutMode !== 'doc' && (
      <div
        className={`relative flex-1 min-w-0 h-full overflow-hidden ${
          layoutMode === 'split' && mobileSplitPane !== 'canvas' ? 'hidden sm:block' : 'block'
        }`}
      >
        <SchemaCanvasBackground
          config={bgConfig}
          zoomPct={zoomPct}
          theme={theme}
        />
        {children}

        {/* MINIMAL UNIFIED FLOATING PILL TOOL RAIL (Eraser.io x Trace & Huddle calm craft) */}
        {!zenMode && !presentMode && (
          <div
            data-testid="architect-left-tool-rail"
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex flex-col items-center gap-1 p-1.5 absolute left-3 top-12 z-30 select-none bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-float)] rounded-[12px]"
          >
            <ToolFold label="Schema tools" onFold={()=>{setInsertMenuOpen(false);setIconPickerOpen(false)}}/>
            {/* Insert (/) — single crisp icon, shortcut in tooltip */}
            <div className="relative">
              <button
                type="button"
                data-testid="rail-insert-btn"
                title="Insert item (/)"
                aria-label="Insert item (/)"
                onClick={() => {
                  setInsertMenuOpen((v) => !v);
                  setIconPickerOpen(false);
                  setZoomMoreOpen(false);
                }}
                className={`w-8 h-8 rounded-[8px] flex items-center justify-center cursor-pointer transition-colors ${
                  insertMenuOpen
                    ? 'bg-[var(--bg-inverse)] text-[var(--text-on-inverse)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                <IconPlus className="w-4 h-4" />
              </button>
              {insertMenuOpen && (
                <div className="absolute left-full ml-3 top-0 z-50">
                  <SchemaInsertMenu
                    open={insertMenuOpen}
                    onClose={() => setInsertMenuOpen(false)}
                    onInsertDslTemplate={handleInsertDslTemplate}
                    onOpenCatalog={() => setCatalogOpen(true)}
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
            </div>

            {/* AI Diagram Agent (Ctrl+J) */}
            <button
              type="button"
              data-testid="schema-ai-trigger"
              title="AI Diagram Agent (Ctrl+J)"
              aria-label="AI Diagram Agent (Ctrl+J)"
              onClick={() => {
                onChangeRightTab('studio');
                if (!rightOpen) onToggleRight();
              }}
              className={`w-8 h-8 rounded-[8px] flex items-center justify-center cursor-pointer transition-colors ${
                rightOpen && rightTab === 'studio'
                  ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Instrument name="ai" fallback={<IconSpark className="w-4 h-4" />} />
            </button>

            <div className="w-5 h-px bg-[var(--border-hairline)] my-0.5" aria-hidden="true" />

            {/* Core Drawing & Icon Tools */}
            <div className="relative flex flex-col items-center gap-0.5">
              {(
                [
                  { id: 'selection' as ElementType, testId: 'arch-tool-selection', label: 'Select (V)', icon: IconSelect },
                  { id: 'rectangle' as ElementType, testId: 'arch-tool-shape', label: 'Rectangle (R)', icon: IconRect },
                  { id: 'ellipse' as ElementType, testId: 'rail-tool-ellipse', label: 'Ellipse (O)', icon: IconEllipse },
                  { id: 'arrow' as ElementType, testId: 'arch-tool-arrow', label: 'Arrow (A)', icon: IconArrow },
                  { id: 'line' as ElementType, testId: 'rail-tool-line', label: 'Line (L)', icon: IconLine },
                  { id: 'freedraw' as ElementType, testId: 'rail-tool-freedraw', label: 'Free draw (D)', icon: IconPen },
                  { id: 'text' as ElementType, testId: 'arch-tool-text', label: 'Text (T)', icon: IconText },
                ] as const
              ).map((item) => {
                const IconComp = item.icon;
                const active = tool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={item.testId}
                    title={item.label}
                    aria-pressed={active}
                    aria-label={item.label}
                    onClick={() => onSelectTool(item.id)}
                    className={`w-8 h-8 rounded-[8px] flex items-center justify-center cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Instrument name={item.id} fallback={<IconComp className="w-4 h-4" />} />
                  </button>
                );
              })}

              <button
                type="button"
                data-testid="rail-icon-picker-btn"
                title="Icon Library (I)"
                aria-label="Icon Library (I)"
                onClick={() => {
                  setIconPickerOpen((v) => !v);
                  setInsertMenuOpen(false);
                  setZoomMoreOpen(false);
                }}
                className={`w-8 h-8 rounded-[8px] flex items-center justify-center cursor-pointer transition-colors ${
                  iconPickerOpen
                    ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                <IconSearch className="w-4 h-4" />
              </button>

              {iconPickerOpen && (
                <div className="absolute left-full ml-3 bottom-0 z-50">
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
            </div>

            <div className="w-5 h-px bg-[var(--border-hairline)] my-0.5" aria-hidden="true" />

            {/* Structure: Figure (F), Comment (C), ERD Table (E) */}
            <div className="flex flex-col items-center gap-0.5">
              <button
                type="button"
                data-testid="rail-insert-figure-btn"
                title="Figure (F)"
                aria-label="Figure (F)"
                onClick={() => {
                  const placement = computeNextFigurePlacement(allPageElements);
                  const fig = createFigureContainerElement(placement, theme, {
                    title: `Figure ${allPageElements.filter((e) => e.shapeVariant === 'figure-container').length + 1}`,
                  });
                  onInsertElement(fig, 'Insert Figure Container');
                }}
                className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                <Instrument name="frame" fallback={<IconFrame className="w-4 h-4" />} />
              </button>

              <button
                type="button"
                data-testid="rail-tool-comment"
                title="Comment (C)"
                aria-label="Comment (C)"
                onClick={() => onSelectTool('comment')}
                className={`w-8 h-8 rounded-[8px] flex items-center justify-center cursor-pointer transition-colors ${
                  tool === 'comment'
                    ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Instrument name="comment" fallback={<IconComment className="w-4 h-4" />} />
              </button>

              <button
                type="button"
                data-testid="arch-tool-erd"
                title="Insert ERD Table (E)"
                aria-label="Insert ERD Table (E)"
                onClick={() =>
                  onInsertElement(createErdTableElement(viewportCenter, theme, 'orders'), 'Insert ERD Table')
                }
                className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                <Instrument name="database" fallback={<IconDatabase className="w-4 h-4" />} />
              </button>
            </div>
          </div>
        )}

        {!zenMode && (
          <div className="pointer-events-none absolute top-3 left-3 right-3 z-30 flex items-center justify-between gap-2 select-none">
            {/* Top-left Canvas HUD: quiet Library & Add Document buttons */}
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
              {!presentMode && layoutMode === 'canvas' && (
                <button
                  type="button"
                  data-testid="architect-add-document-btn"
                  onClick={() => onChangeLayoutMode('split')}
                  className="oc-floating-paper hidden sm:flex h-8 px-2.5 !rounded-[10px] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <IconPlus className="w-3.5 h-3.5" />
                  <span>{scene.proposalMarkdown?.trim() ? 'Open Document' : 'Add Document'}</span>
                </button>
              )}
            </div>

            {/* Top-center HUD: Present Map Banner or C4 Breadcrumbs */}
            <div className="pointer-events-auto flex items-center justify-center min-w-0">
              {presentMode ? (
                <div
                  data-testid="architect-present-mode-banner"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="oc-floating-paper h-8 px-3.5 !rounded-[6px] flex items-center gap-2 text-[12px] text-[var(--velum-ink)]"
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
                  className="oc-floating-paper h-8 px-3 !rounded-[6px] flex items-center gap-2 text-[12px] text-[var(--velum-ink)] max-w-full"
                >
                  <span className="px-2 py-0.5 rounded-[6px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] tabular-nums text-[12px] font-bold shrink-0">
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
                      className="h-6 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent-ink)] text-[12px] font-semibold shrink-0 cursor-pointer transition-colors"
                    >
                      Up 1 Level
                    </button>
                  )}
                </nav>
              ) : null}
            </div>

            {/* Top-right Canvas HUD: Bare `100% ▾` Zoom + Inspect Dropdown (offset below live-room-island) */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto hidden sm:flex items-center gap-1 shrink-0 mt-[52px]"
            >
              <StudioPopover
                open={zoomMoreOpen}
                onOpenChange={setZoomMoreOpen}
                align="right"
                widthClass="w-72"
                ariaLabel="Zoom, Layout and Architecture Inspection"
                testId="architect-top-zoom-popover"
                trigger={
                  <button
                    type="button"
                    data-testid="architect-top-zoom-btn"
                    aria-expanded={zoomMoreOpen}
                    onClick={() => setZoomMoreOpen((v) => !v)}
                    className="h-8 px-2.5 rounded-[6px] bg-transparent hover:bg-[var(--bg-subtle)]/90 text-[13px] font-semibold tabular-nums text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span>{zoomPct}%</span>
                    <IconChevronDown className="w-3 h-3 opacity-60" />
                  </button>
                }
              >
                <div className="p-1.5 space-y-1.5 text-[12px] max-h-[75vh] overflow-y-auto velum-thin-scroll">
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => { onSelectTool('hand'); setZoomMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Hand Tool</span>
                      <kbd className="font-mono text-[12px] text-[var(--velum-ink-muted)]">Space</kbd>
                    </button>
                    <button
                      type="button"
                      onClick={() => { onFitCanvas(); setZoomMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Zoom to fit</span>
                      <kbd className="font-mono text-[12px] text-[var(--velum-ink-muted)]">⇧ 1</kbd>
                    </button>
                    <button
                      type="button"
                      onClick={() => { onResetZoom(); setZoomMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Zoom to 100%</span>
                      <kbd className="font-mono text-[12px] text-[var(--velum-ink-muted)]">Ctrl 0</kbd>
                    </button>
                    <div className="grid grid-cols-2 gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => { onZoomOut(); setZoomMoreOpen(false); }}
                        className="h-7 px-2 rounded-[6px] border border-[var(--velum-border)] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer text-[12px]"
                      >
                        Zoom out (−)
                      </button>
                      <button
                        type="button"
                        onClick={() => { onZoomIn(); setZoomMoreOpen(false); }}
                        className="h-7 px-2 rounded-[6px] border border-[var(--velum-border)] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer text-[12px]"
                      >
                        Zoom in (+)
                      </button>
                    </div>
                  </div>

                  <div className="h-px bg-[var(--velum-border)]" />

                  <div className="space-y-1">
                    <div className="px-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Mode &amp; C4 Level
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
                      data-testid="architect-auto-arrange-btn"
                      onClick={() => {
                        if (onAutoArrange) onAutoArrange('LR');
                        else onAutoLayout('horizontal');
                        setZoomMoreOpen(false);
                      }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center gap-2 text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <IconUntangle className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                      <span>Auto-Arrange Graph</span>
                    </button>
                    <button
                      type="button"
                      data-testid="architect-auto-layout-lr"
                      onClick={() => { onAutoLayout('horizontal'); setZoomMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Flow Left → Right</span>
                      <span className="font-mono text-[12px] text-[var(--velum-ink-muted)]">LR</span>
                    </button>
                    <button
                      type="button"
                      data-testid="architect-auto-layout-td"
                      onClick={() => { onAutoLayout('vertical'); setZoomMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Flow Top → Down</span>
                      <span className="font-mono text-[12px] text-[var(--velum-ink-muted)]">TD</span>
                    </button>
                    <button
                      type="button"
                      data-testid="architect-auto-legend-btn"
                      onClick={() => { onAutoLegend(); setZoomMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Generate Legend</span>
                    </button>
                    {overrideCount > 0 && (
                      <button
                        type="button"
                        data-testid="architect-menu-reset-layout-btn"
                        onClick={() => { onResetDslOverrides(); setZoomMoreOpen(false); }}
                        className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 cursor-pointer"
                      >
                        <span>Reset Manual Layout</span>
                        <span className="tabular-nums text-[12px]">{overrideCount}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="architect-toggle-map-btn"
                      onClick={() => {
                        onToggleMinimap();
                        setZoomMoreOpen(false);
                      }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Minimap</span>
                      <span className="font-mono text-[12px] text-[var(--velum-ink-muted)]">
                        {showMinimap ? 'On' : 'Off'}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="schema-bg-switcher-btn"
                      onClick={() => { setBgSwitcherOpen((v) => !v); setZoomMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Canvas Background…</span>
                      <span className="font-mono text-[12px] capitalize text-[var(--velum-ink-muted)]">
                        {bgConfig.mode}
                      </span>
                    </button>
                  </div>

                  <div className="h-px bg-[var(--velum-border)]" />

                  <div className="space-y-0.5">
                    <button
                      type="button"
                      data-testid="architect-toggle-filters-btn"
                      onClick={() => { onToggleFiltersBar(); setZoomMoreOpen(false); }}
                      className={`w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between cursor-pointer ${
                        showFiltersBar || filtersActive
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                          : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconFilter className="w-3.5 h-3.5" />
                        <span>Map Filters</span>
                      </span>
                      <span className="tabular-nums text-[12px] text-[var(--velum-ink-muted)]">
                        {filtersActive ? `${mapFilterMatchCount}/${mapFilterTotalCount}` : showFiltersBar ? 'On' : 'Off'}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="architect-toggle-flows-btn"
                      onClick={() => { onToggleFlowBar(); setZoomMoreOpen(false); }}
                      className={`w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between cursor-pointer ${
                        showFlowBar
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                          : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconPlay className="w-3.5 h-3.5" />
                        <span>Playable Flows</span>
                      </span>
                      <span className="tabular-nums text-[12px] text-[var(--velum-ink-muted)]">{flows.length}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="architect-toggle-adrs-btn"
                      onClick={() => { onToggleAdrDrawer(); setZoomMoreOpen(false); }}
                      className={`w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between cursor-pointer ${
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
                        <span className="tabular-nums text-[12px] font-semibold">{adrs.length}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      data-testid="architect-toggle-verify-btn"
                      onClick={() => { onToggleVerifyDrawer(); setZoomMoreOpen(false); }}
                      className={`w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between cursor-pointer ${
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
                          className="px-1.5 rounded-[6px] bg-amber-500/20 text-amber-700 dark:text-amber-300 tabular-nums text-[12px] font-bold"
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
                      onClick={() => { setCommandPaletteOpen(true); setZoomMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Command Palette</span>
                      <kbd className="font-mono text-[12px] text-[var(--velum-ink-muted)]">⌘K</kbd>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setPresetsDrawerOpen(true); setZoomMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>AI Presets &amp; Rules</span>
                    </button>
                    <button
                      type="button"
                      data-testid="schema-top-styles-btn"
                      onClick={() => { setStyleModalOpen(true); setZoomMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Custom Diagram Styles</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShareModalOpen(true); setZoomMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Share &amp; Embed Token</span>
                    </button>
                    <button
                      type="button"
                      data-testid="schema-top-export-btn"
                      onClick={() => { setExportModalOpen(true); setZoomMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Export (.vsdx / .pptx / .svg)</span>
                      <kbd className="font-mono text-[12px] text-[var(--velum-ink-muted)]">⌘E</kbd>
                    </button>
                    <button
                      type="button"
                      data-testid="schema-shortcuts-btn"
                      onClick={() => { setShortcutsModalOpen(true); setZoomMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Keyboard Shortcuts</span>
                      <kbd className="font-mono text-[12px] text-[var(--velum-ink-muted)]">?</kbd>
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
                className="oc-floating-paper pointer-events-auto max-w-[min(780px,calc(100%-24px))] !rounded-[12px] px-4 py-2 flex flex-wrap items-center gap-2 text-[12px]"
              >
                <div className="flex items-center gap-1.5 font-semibold text-[var(--velum-ink)]">
                  <span className="w-2 h-2 rounded-full bg-[var(--velum-accent)]" />
                  <span>Blast Radius: {blastRadius.focusName}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="px-2 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[var(--velum-ink)] tabular-nums text-[12px] font-semibold">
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
                      className="px-2.5 py-0.5 rounded-[6px] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                    >
                      {u.name}
                    </button>
                  ))}
                  <span className="px-2 py-0.5 rounded-[6px] bg-amber-500/15 text-amber-700 dark:text-amber-300 tabular-nums text-[12px] font-semibold ml-1">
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
                      className="px-2.5 py-0.5 rounded-[6px] border border-amber-500/30 text-[12px] text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 cursor-pointer transition-colors"
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  data-testid="architect-blast-radius-clear"
                  onClick={onClearBlastRadius}
                  className="ml-auto h-6 px-2.5 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-semibold text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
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

        {/* FLOATING DIAGRAM HEADER PILLS (Eraser `<Title> | AI Chat | {} Code Editor`) */}
        {!zenMode && !presentMode && primary && !isConnectorOrTextOnly(primary) && (
          <div
            data-testid="schema-diagram-header-pills"
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-0.5 h-8 p-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-sm text-[12px]"
          >
            <button
              type="button"
              onClick={() => {
                onChangeRightTab('inspector');
                if (!rightOpen) onToggleRight();
              }}
              className="h-6 px-2.5 rounded-[5px] font-semibold text-[var(--velum-ink)] bg-[var(--velum-surface-muted)] truncate max-w-[160px] cursor-pointer"
              title={primary.text?.split('\n')[0] || 'Diagram'}
            >
              {primary.text?.split('\n')[0] || 'Diagram'}
            </button>
            <button
              type="button"
              data-testid="diagram-pill-ai-chat"
              onClick={() => {
                onChangeRightTab('studio');
                if (!rightOpen) onToggleRight();
              }}
              className="h-6 px-2.5 rounded-[5px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer whitespace-nowrap"
            >
              AI Chat
            </button>
            <button
              type="button"
              data-testid="diagram-pill-code-editor"
              onClick={() => {
                onChangeRightTab('dsl');
                if (!rightOpen) onToggleRight();
              }}
              className="h-6 px-2.5 rounded-[5px] font-medium font-mono text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer whitespace-nowrap"
            >
              {'{} Code Editor'}
            </button>
          </div>
        )}

        {/* EMPTY-CANVAS CENTERED CTA (Eraser `Generate AI Diagram Ctrl J`) */}
        {!zenMode && !presentMode && allPageElements.length === 0 && (
          <div
            data-testid="schema-canvas-empty-cta"
            className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 p-4"
          >
            <button
              type="button"
              data-testid="canvas-generate-ai-diagram-btn"
              onClick={() => {
                onChangeRightTab('studio');
                if (!rightOpen) onToggleRight();
              }}
              className="pointer-events-auto h-9 px-4 rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] shadow-sm text-[13px] font-medium text-[var(--velum-ink)] inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <IconSpark className="w-3.5 h-3.5 text-[var(--velum-accent)]" />
              <span>Generate AI Diagram</span>
              <kbd className="text-[12px] font-mono text-[var(--velum-ink-muted)] border border-[var(--velum-border)] rounded-[4px] px-1.5">
                Ctrl J
              </kbd>
            </button>
            <button
              type="button"
              onClick={() => setCatalogOpen(true)}
              className="pointer-events-auto text-[13px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] underline underline-offset-2 cursor-pointer"
            >
              or pick from Diagram Catalog
            </button>
            <p className="text-[12px] text-[var(--velum-ink-muted)]">
              Press R for shape · Press / to insert · Double-click anywhere to type
            </p>
          </div>
        )}

        {/* FLOATING CONTEXTUAL PROPERTY BAR (Hidden when nothing selected) */}
        {!zenMode && !presentMode && primary && (
          <div className="pointer-events-none absolute bottom-[78px] left-3 right-3 z-30 flex justify-center">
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
              onAutoLayout={onAutoLayout}
              onResetLayout={onResetDslOverrides}
              onDuplicate={onDuplicateSelected}
              onDelete={onDeleteSelected}
            />
          </div>
        )}

        {/* BOTTOM HUD ROW: COMPACT ENGINEERING ACTION PILL + INLINE OVERRIDE CHIP + ZOOM STRIP */}
        {!zenMode && !presentMode && (
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-30 hidden sm:flex flex-wrap xl:flex-nowrap items-center justify-center xl:justify-between gap-1.5 sm:gap-2">
            <div className="hidden xl:block shrink-0 w-1" />

            <div className="hidden" aria-hidden="true">
            <div data-testid="deprecated-dock-removed">
              <span />
            </div>
            </div>

            {/* BOTTOM-RIGHT: INLINE OVERRIDE CHIP + MINIMAL HELP `?` BUTTON */}
            <div className="hidden md:flex flex-wrap justify-end shrink-0 items-center gap-1.5 max-w-full ml-auto">
              {overrideCount > 0 && (
                <div
                  data-testid="architect-manual-layout-banner"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="pointer-events-auto h-8 px-3 rounded-[6px] border border-amber-500/40 bg-[var(--bg-surface)] shadow-[var(--shadow-float)] flex items-center gap-2 text-[12px] text-[var(--text-primary)] select-none"
                >
                  <span className="tabular-nums font-medium text-amber-800 dark:text-amber-200">
                    {overrideCount} moved
                  </span>
                  <button
                    type="button"
                    data-testid="architect-canvas-reset-layout-btn"
                    onClick={onResetDslOverrides}
                    className="h-5 px-2.5 rounded-[6px] bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 text-[12px] font-semibold cursor-pointer transition-colors"
                  >
                    Reset
                  </button>
                </div>
              )}

              <div className="pointer-events-auto h-8 px-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] inline-flex items-center gap-1.5 text-[12px] text-[var(--text-variant)]">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={onZoomOut}
                  className="w-6 h-6 rounded-[5px] flex items-center justify-center hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={onResetZoom}
                  className="px-1.5 h-6 rounded-[5px] font-mono tabular-nums font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  {zoomPct}%
                </button>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={onZoomIn}
                  className="w-6 h-6 rounded-[5px] flex items-center justify-center hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  +
                </button>
                <div className="w-px h-4 bg-[var(--border-hairline)]" aria-hidden="true" />
                <button
                  type="button"
                  aria-label="Keyboard shortcuts and Markdown syntax"
                  data-testid="architect-floating-help-btn"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setShortcutsModalOpen(true)}
                  className="w-6 h-6 rounded-[5px] flex items-center justify-center text-[13px] font-semibold text-[var(--text-variant)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
                >
                  ?
                </button>
              </div>

              <div className="hidden relative pointer-events-auto">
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
                  className="oc-floating-paper flex shrink-0 h-8 px-1 !rounded-[10px] items-center gap-0.5 text-[12px] select-none"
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
                    className="px-1.5 h-6.5 rounded-[6px] tabular-nums font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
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
                    className="px-2 h-6.5 rounded-[6px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
                  >
                    Fit
                  </button>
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
          <div className="h-[44px] px-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-1 shrink-0 bg-[var(--bg-surface)] text-[var(--accent-blue)]">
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
                        ? 'font-semibold text-[var(--accent-blue)]'
                        : 'font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {t.id === 'studio' && (
                      <IconSpark className="w-3.5 h-3.5 text-[var(--accent-blue)] shrink-0" />
                    )}
                    {t.id === 'inspector' && (
                      <IconSliders className="w-3.5 h-3.5 opacity-80 shrink-0" />
                    )}
                    <span>{t.label}</span>
                    {active && (
                      <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-[var(--accent-blue)] rounded-t-sm" />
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
                theme={theme}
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
                    <span className="text-[12px] font-medium text-[var(--velum-ink-secondary)] truncate">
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
                        className={`h-6.5 px-2 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors ${
                          primary.isLocked
                            ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                            : 'text-[var(--text-variant)] hover:bg-[var(--bg-subtle)]'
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
                            className="h-6.5 px-1.5 rounded-[6px] text-[12px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                          >
                            Front
                          </button>
                          <button
                            type="button"
                            title="Send Backward"
                            onClick={() => onReorderLayer('backward')}
                            className="h-6.5 px-1.5 rounded-[6px] text-[12px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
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
                          className="h-6.5 px-1.5 rounded-[6px] text-[12px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                        >
                          Copy
                        </button>
                      )}
                      {onDeleteSelected && (
                        <button
                          type="button"
                          title="Delete"
                          onClick={onDeleteSelected}
                          className="h-6.5 px-1.5 rounded-[6px] text-[12px] text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer transition-colors"
                        >
                          Del
                        </button>
                      )}
                    </div>
                  </section>

                  <section className="p-3.5 space-y-2.5">
                    <div className="text-[12px] font-medium text-[var(--velum-ink-secondary)]">
                      Details
                    </div>

                    <div className="space-y-2">
                      <label className="block space-y-1">
                        <span className="text-[12px] text-[var(--velum-ink-muted)]">Name</span>
                        <input
                          type="text"
                          data-testid="arch-spec-name"
                          value={primary.text || ''}
                          onChange={(e) => onPatchSelected({ text: e.target.value }, 'Rename Node')}
                          className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-blue)]"
                        />
                      </label>

                      {!isConnector && (
                        <>
                          <label className="block space-y-1">
                            <span className="text-[12px] text-[var(--text-muted)]">
                              Tech stack subtitle
                            </span>
                            <input
                              type="text"
                              data-testid="arch-spec-subtitle"
                              value={primary.subtitle || ''}
                              placeholder="e.g. Go · gRPC · PostgreSQL 16"
                              onChange={(e) => onPatchSelected({ subtitle: e.target.value }, 'Update Tech Stack')}
                              className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] tabular-nums text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-blue)]"
                            />
                          </label>

                          {/* Basic Fill & Stroke Quick Colors */}
                          <div className="grid grid-cols-2 gap-3 pt-0.5">
                            <div className="space-y-1">
                              <span className="text-[12px] text-[var(--text-muted)] block">Fill</span>
                              <div className="flex items-center gap-1.5">
                                {['#eff6ff', '#ecfdf5', '#fffbeb', '#f5f3ff', '#fef2f2', 'transparent'].map((hex) => (
                                  <button
                                    key={hex}
                                    type="button"
                                    aria-label={`Fill ${hex}`}
                                    onClick={() => onPatchSelected({ backgroundColor: hex }, 'Change Fill')}
                                    className={`w-4.5 h-4.5 rounded-[4px] border cursor-pointer transition-transform hover:scale-110 ${
                                      primary.backgroundColor?.toLowerCase() === hex
                                        ? 'border-[var(--accent-blue)] ring-1 ring-[var(--accent-blue)]'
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
                              <span className="text-[12px] text-[var(--text-muted)] block">Border</span>
                              <div className="flex items-center gap-1.5">
                                {['#2563eb', '#059669', '#d97706', '#7c3aed', '#dc2626', '#475569'].map((hex) => (
                                  <button
                                    key={hex}
                                    type="button"
                                    aria-label={`Stroke ${hex}`}
                                    onClick={() => onPatchSelected({ strokeColor: hex }, 'Change Stroke')}
                                    className={`w-4.5 h-4.5 rounded-[4px] border cursor-pointer transition-transform hover:scale-110 ${
                                      primary.strokeColor?.toLowerCase() === hex
                                        ? 'border-[var(--text-primary)] ring-1 ring-[var(--accent-blue)]'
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
                              className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/65 hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-between cursor-pointer transition-colors"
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
                                  <span className="text-[12px] font-medium text-[var(--velum-ink-muted)]">
                                    Role / CIDR layer
                                  </span>
                                  <input
                                    type="text"
                                    data-testid="arch-spec-role"
                                    value={primary.roleLayer || ''}
                                    placeholder="e.g. Compute · 10.0.1.0/24"
                                    onChange={(e) => onPatchSelected({ roleLayer: e.target.value }, 'Update Role Layer')}
                                    className="w-full h-8 px-2.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] tabular-nums text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
                                  />
                                </label>

                                <div className="grid grid-cols-2 gap-1.5">
                                  <label className="block space-y-1">
                                    <span className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Owner team</span>
                                    <input
                                      type="text"
                                      data-testid="arch-spec-owner"
                                      value={primary.ownerName || ''}
                                      placeholder="Platform"
                                      onChange={(e) => onPatchSelected({ ownerName: e.target.value }, 'Update Owner Team')}
                                      className="w-full h-8 px-2.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
                                    />
                                  </label>
                                  <label className="block space-y-1">
                                    <span className="text-[12px] font-medium text-[var(--velum-ink-muted)]">SLA target</span>
                                    <input
                                      type="text"
                                      data-testid="arch-spec-sla"
                                      value={primary.slaMetric || ''}
                                      placeholder="99.99%"
                                      onChange={(e) => onPatchSelected({ slaMetric: e.target.value }, 'Update SLA Target')}
                                      className="w-full h-8 px-2.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] tabular-nums text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
                                    />
                                  </label>
                                </div>

                                <div className="space-y-1">
                                  <span className="text-[12px] font-medium text-[var(--velum-ink-muted)] block">
                                    Drill-down linked view
                                  </span>
                                  <Select
                                    ariaLabel="Drill-down linked view"
                                    testId="arch-spec-drill-view"
                                    compact
                                    className="w-full"
                                    value={primary.linkTarget?.kind === 'page' ? primary.linkTarget.targetId : ''}
                                    onChange={(targetId) => {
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
                                    options={[
                                      { value: '', label: 'None (inspect record only)' },
                                      ...pages
                                        .filter((p) => p.id !== activePageId)
                                        .map((p) => ({ value: p.id, label: p.name })),
                                    ]}
                                  />
                                </div>

                                <label className="block space-y-1">
                                  <span className="text-[12px] font-medium text-[var(--velum-ink-muted)]">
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
                                    className="w-full h-8 px-2.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] tabular-nums text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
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
                              className="h-8 px-2.5 rounded-[7px] border border-[var(--accent-blue)]/35 bg-[var(--accent-blue-soft)] hover:opacity-90 text-[var(--accent-blue)] text-[12px] font-medium flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-opacity"
                            >
                              <IconFlowGraph className="w-3.5 h-3.5 shrink-0" />
                              <span>Blast radius</span>
                            </button>
                            <button
                              type="button"
                              onClick={onToggleAdrDrawer}
                              className="h-8 px-2.5 rounded-[7px] border border-[var(--border-default)] hover:bg-[var(--bg-subtle)] text-[var(--text-variant)] hover:text-[var(--text-primary)] text-[12px] font-medium flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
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
                        className="w-full h-8 px-3 rounded-[7px] bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] text-white text-[12px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <IconDatabase className="w-3.5 h-3.5" />
                        <span>Edit ERD columns (PK / FK)</span>
                      </button>
                    )}
                  </section>

                  {/* Colored Icon Badge Picker */}
                  {!isConnector && !isErdTable && (
                    <section className="p-3.5 space-y-2">
                      <div className="text-[12px] font-medium text-[var(--text-variant)]">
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
                                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]'
                            }`}
                          >
                            <ArchitectStencilBadge iconKey={ic.key} id={ic.key} theme={theme} />
                            <span className="text-[12px] font-medium text-[var(--text-variant)]">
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
                        <div className="text-[12px] font-medium text-[var(--text-variant)]">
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
                                className={`h-7 rounded-[6px] border tabular-nums text-[12px] font-medium cursor-pointer transition-colors ${
                                  isActive
                                    ? 'border-[var(--accent-blue)]/50 bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-variant)] hover:text-[var(--text-primary)]'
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
                          className={`w-full h-7.5 px-2.5 rounded-[7px] border text-[12px] font-medium flex items-center justify-between cursor-pointer transition-colors ${
                            primary.endArrowhead === 'many-optional' || primary.endArrowhead === 'one-optional'
                              ? 'border-[var(--accent-blue)]/50 bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                              : 'border-[var(--border-hairline)] text-[var(--text-variant)] hover:bg-[var(--bg-subtle)]'
                          }`}
                        >
                          <span>Nullable (0..N)</span>
                          <span className="tabular-nums text-[12px]">
                            {primary.endArrowhead === 'many-optional' || primary.endArrowhead === 'one-optional' ? 'On' : 'Off'}
                          </span>
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[12px] font-medium text-[var(--text-variant)]">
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
                              className={`h-7 rounded-[6px] border text-[12px] font-medium cursor-pointer transition-colors ${
                                (primary.arrowRouting || 'elbow') === rt.id
                                  ? 'border-[var(--accent-blue)]/50 bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-variant)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {rt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <label className="block space-y-1">
                        <span className="text-[12px] text-[var(--text-muted)]">Protocol label</span>
                        <input
                          type="text"
                          data-testid="arch-connector-label-input"
                          value={primary.text || ''}
                          placeholder="HTTPS · gRPC · SQL · Kafka"
                          onChange={(e) => onPatchSelected({ text: e.target.value }, 'Protocol Label')}
                          className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] tabular-nums text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-blue)]"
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
                        className="w-full h-8 px-2.5 rounded-[7px] border border-dashed border-[var(--border-strong)] hover:border-[var(--accent-blue)] text-[12px] font-medium text-[var(--text-variant)] hover:text-[var(--accent-blue)] cursor-pointer transition-colors"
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
                      className="h-7.5 px-2.5 rounded-[7px] hover:bg-[var(--bg-subtle)] text-[12px] font-medium text-[var(--text-variant)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <IconHistory className="w-3.5 h-3.5 opacity-75" />
                      <span>History</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenExport}
                      className="h-7.5 px-2.5 rounded-[7px] hover:bg-[var(--bg-subtle)] text-[12px] font-medium text-[var(--text-variant)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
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
                    <div className="text-[12px] font-medium text-[var(--text-variant)]">
                      Canvas
                    </div>
                    <button
                      type="button"
                      onClick={onToggleSnapToPort}
                      aria-pressed={snapToPort}
                      className="w-full h-8 px-2 rounded-[7px] hover:bg-[var(--bg-subtle)] flex items-center justify-between text-[12px] text-[var(--text-primary)] cursor-pointer transition-colors"
                    >
                      <span>Snap connectors to ports</span>
                      <span
                        className={`w-7.5 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                          snapToPort ? 'bg-[var(--accent-blue)] justify-end' : 'bg-[var(--border-strong)] justify-start'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full bg-white" />
                      </span>
                    </button>

                    <div className="space-y-1">
                      <span className="text-[12px] text-[var(--text-muted)] block px-1">Grid style</span>
                      <div className="grid grid-cols-4 gap-1 p-0.5 rounded-[7px] bg-[var(--bg-subtle)]">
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
                            className={`h-6.5 rounded-[5px] text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                              gridStyle === g.id
                                ? 'bg-[var(--bg-surface)] text-[var(--accent-blue)] shadow-xs'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>

                  <section className="p-3.5 space-y-1">
                    <div className="text-[12px] font-medium text-[var(--velum-ink-secondary)] pb-1">
                      Layout
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onAutoLayout('horizontal')}
                        className="h-8 px-2.5 rounded-[7px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink)] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <IconFlowGraph className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                        <span>Auto LR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onAutoLayout('vertical')}
                        className="h-8 px-2.5 rounded-[7px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink)] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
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
                    <div className="text-[12px] font-medium text-[var(--velum-ink-secondary)] pb-1">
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
                      <span className="tabular-nums text-[12px] text-[var(--velum-ink-muted)]">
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
                      <span className="text-[12px] text-[var(--velum-ink-muted)]">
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
                        <span className="tabular-nums text-[12px] text-amber-700 dark:text-amber-300">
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
                      <span className="tabular-nums text-[12px] text-[var(--velum-ink-muted)]">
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
                        <span className="tabular-nums text-[12px] text-[var(--velum-ink-muted)]">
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
        onOpenCollabIdentity={onOpenCollabIdentity}
        collabRoomId={collabRoomId}
        collabConnected={collabConnected}
        collabPeerCount={collabPeerCount}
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
      <SchemaDiagramCatalog
        open={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        onInsertDsl={(dsl, title) => {
          const compiled = compileArchitectDslToElements(dsl, { manualOverrides: {} });
          if (compiled.elements.length > 0) {
            onCompileDslToCanvas(compiled.elements, {
              replaceScene: true,
              resetOverrides: true,
              dslCode: dsl,
              summary: `Inserted catalog diagram: ${title} (${compiled.elements.length} elements)`,
            });
            onChangeRightTab('dsl');
          }
        }}
      />
    </div>
  );
}
