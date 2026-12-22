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
const AIStudioDrawer = React.lazy(() =>
  import('../AIStudioDrawer').then((m) => ({ default: m.AIStudioDrawer }))
);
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
  children,
}: ArchitectWorkbenchShellProps) {
  const [leftTab, setLeftTab] = useState<'stencils' | 'icons' | 'outline'>('stencils');
  const [sidebarIconPack, setSidebarIconPack] = useState<SchemaIconPackId | 'all'>('all');
  const [sidebarIconQuery, setSidebarIconQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllStencils, setShowAllStencils] = useState(false);
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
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
          className="hidden sm:flex absolute lg:static left-0 top-0 bottom-0 w-[244px] shrink-0 h-full flex-col bg-[var(--bg-surface-low)] border-r border-[var(--border-hairline)] shadow-lg lg:shadow-none select-none z-40 lg:z-20"
        >
          {/* Eraser.io Underline Tabs: Components | Icons · 70 | Outline */}
          <div className="h-[40px] px-2 border-b border-[var(--border-hairline)] flex items-center justify-between gap-1 shrink-0">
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
                        ? 'text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
                    }`}
                  >
                    <span>{t.label}</span>
                    {'count' in t && (
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">{t.count}</span>
                    )}
                    {active && (
                      <span className="absolute bottom-0 left-1.5 right-1.5 h-[2px] bg-[var(--accent-blue)] rounded-t-full" />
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
              className="w-6 h-6 rounded-[5px] flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer shrink-0"
            >
              <IconChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {leftTab === 'stencils' ? (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="px-2.5 py-2 border-b border-[var(--border-hairline)] shrink-0">
                <div className="relative">
                  <IconSearch className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    data-testid="architect-stencil-search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter components..."
                    className="w-full h-7 pl-8 pr-2 rounded-[5px] bg-[var(--bg-subtle)] border border-transparent text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent-blue)] focus:bg-[var(--bg-surface)]"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto velum-thin-scroll px-2 py-2.5 pb-6 space-y-4">
                {/* Compact Eraser.io Horizontal Component Rows */}
                {filteredCloud.length > 0 && (
                  <section className="space-y-0.5">
                    <div className="flex items-center justify-between px-1.5 pb-1">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                        Infrastructure
                      </span>
                      <span className="font-mono text-[10px] text-[var(--text-subtle)]">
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
                        className="w-full h-8 px-1.5 rounded-[5px] hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors group"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-5 h-5 rounded-[3px] flex items-center justify-center shrink-0">
                            <ArchitectStencilBadge iconKey={item.iconKey} id={item.id} theme={theme} />
                          </span>
                          <span className="text-[12.5px] font-medium text-[var(--text-primary)] truncate">
                            {SHORT_STENCIL_LABELS[item.id] || item.label}
                          </span>
                        </span>
                        <span className="er-kbd uppercase">
                          {(item.iconKey || item.id).toString().slice(0, 3)}
                        </span>
                      </button>
                    ))}
                  </section>
                )}

                {/* Data, Zones & Media */}
                {(!q || 'erd table database sql subnet zone image frame'.includes(q)) && (
                  <section className="space-y-0.5">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)] px-1.5 pb-1">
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
                      className="w-full h-8 px-1.5 rounded-[5px] hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <IconDatabase className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        <span className="text-[12.5px] font-medium text-[var(--text-primary)]">ERD Table</span>
                      </span>
                      <span className="er-kbd">SQL</span>
                    </button>
                    <button
                      type="button"
                      data-testid="arch-stencil-subnet"
                      onClick={insertSubnet}
                      className="w-full h-8 px-1.5 rounded-[5px] hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <IconFrame className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        <span className="text-[12.5px] font-medium text-[var(--text-primary)]">VPC / Subnet</span>
                      </span>
                      <span className="er-kbd">VPC</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIconPickerOpen(true)}
                      className="w-full h-8 px-1.5 rounded-[5px] hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <IconLayers className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        <span className="text-[12.5px] font-medium text-[var(--text-primary)]">8-Pack Icon Library</span>
                      </span>
                      <span className="er-kbd">{BUILTIN_SCHEMA_ICONS.length}</span>
                    </button>
                  </section>
                )}

                {/* Quick Media & Device Frames */}
                {!q && (
                  <section className="space-y-0.5">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)] px-1.5 pb-1">
                      Media &amp; Frames
                    </div>
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="w-full h-8 px-1.5 rounded-[5px] hover:bg-[var(--bg-subtle)] flex items-center justify-between text-[12.5px] font-medium text-[var(--text-primary)] cursor-pointer"
                    >
                      <span>Upload Image</span>
                      <span className="er-kbd">10MB</span>
                    </button>
                    {(['browser', 'laptop', 'phone', 'terminal'] as DeviceFrameKind[]).map((fk) => (
                      <button
                        key={fk}
                        type="button"
                        onClick={() => handleInsertDeviceFrame(fk)}
                        className="w-full h-7.5 px-1.5 rounded-[5px] hover:bg-[var(--bg-subtle)] flex items-center justify-between text-[12px] text-[var(--text-variant)] hover:text-[var(--text-primary)] capitalize cursor-pointer"
                      >
                        <span>{fk} Frame</span>
                        <span className="er-kbd">SVG</span>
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
                    className="w-full h-7.5 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[11.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    {showAllStencils ? 'Hide C4 stencils' : 'Show C4 & Badges'}
                  </button>
                )}

                {(q || showAllStencils) && filteredC4.length > 0 && (
                  <section className="space-y-0.5">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)] px-1.5 pb-1">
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
                        className="w-full h-8 px-1.5 rounded-[5px] hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-5 h-5 flex items-center justify-center shrink-0">
                            <ArchitectStencilBadge iconKey={item.iconKey} id={item.id} theme={theme} />
                          </span>
                          <span className="text-[12px] font-medium text-[var(--text-primary)] truncate">
                            {SHORT_STENCIL_LABELS[item.id] || item.label}
                          </span>
                        </span>
                        <span className="er-kbd">C4</span>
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
                      className="w-full h-8 px-1.5 rounded-[5px] hover:bg-[var(--bg-subtle)] flex items-center justify-between text-[12px] font-medium text-[var(--text-primary)] cursor-pointer"
                    >
                      <span>SLA Metric Pill</span>
                      <span className="er-kbd">SLA</span>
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
                      className="w-full h-8 px-1.5 rounded-[5px] hover:bg-[var(--bg-subtle)] flex items-center justify-between text-[12px] font-medium text-[var(--text-primary)] cursor-pointer"
                    >
                      <span>Status Badge</span>
                      <span className="er-kbd">TAG</span>
                    </button>
                  </section>
                )}
              </div>

              {/* Pinned bottom Eraser.io quick actions */}
              <div className="p-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1 shrink-0">
                <button
                  type="button"
                  onClick={() => { onChangeRightTab('studio'); if (!rightOpen) onToggleRight(); }}
                  className="w-full h-7.5 px-2.5 rounded-[5px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[11.5px] font-medium flex items-center justify-between cursor-pointer hover:opacity-90"
                >
                  <span>✦ Generate with AI</span>
                  <span className="font-mono text-[10px] opacity-75">⌘J</span>
                </button>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setStyleModalOpen(true)}
                    className="h-7 rounded-[5px] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] text-[11px] font-medium text-[var(--text-variant)] cursor-pointer"
                  >
                    Styles
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportModalOpen(true)}
                    className="h-7 rounded-[5px] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] text-[11px] font-medium text-[var(--text-variant)] cursor-pointer"
                  >
                    Export
                  </button>
                </div>
              </div>
            </div>
          ) : leftTab === 'icons' ? (
            /* Embedded Live 8-Pack Icon Browser (70 built-in offline SVGs + custom team icons) */
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="p-2 border-b border-[var(--border-hairline)] space-y-2 shrink-0">
                <div className="relative">
                  <IconSearch className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    data-testid="sidebar-icon-search"
                    value={sidebarIconQuery}
                    onChange={(e) => setSidebarIconQuery(e.target.value)}
                    placeholder="Search AWS, K8s, GCP..."
                    className="w-full h-7 pl-8 pr-2 rounded-[5px] bg-[var(--bg-subtle)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-blue)]"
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
                      className={`px-1.5 h-5 rounded-[3px] font-mono text-[10px] shrink-0 cursor-pointer transition-colors duration-150 ${
                        sidebarIconPack === 'all'
                          ? 'bg-[var(--bg-inverse)] text-[var(--text-on-inverse)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      all
                    </button>
                    {SCHEMA_ICON_PACKS.map((pk) => (
                      <button
                        key={pk}
                        type="button"
                        onClick={() => setSidebarIconPack(pk)}
                        className={`px-1.5 h-5 rounded-[3px] font-mono text-[10px] shrink-0 cursor-pointer transition-colors duration-150 ${
                          sidebarIconPack === pk
                            ? 'bg-[var(--bg-inverse)] text-[var(--text-on-inverse)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {pk === 'tech-logos' ? 'tech' : pk}
                      </button>
                    ))}
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[var(--bg-panel,var(--bg-surface))] to-transparent"
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto velum-thin-scroll p-2">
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
                      className="h-12 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-blue)] hover:bg-[var(--accent-blue-soft)] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
                    >
                      <IconGlyph name={icon.id} size={18} theme={theme} customIcons={customIcons} />
                      <span className="text-[9px] font-mono text-[var(--text-muted)] truncate max-w-[50px] px-0.5">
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
                      <span className="font-mono-tabular text-[11px] opacity-70">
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
              : 'w-[40%] lg:w-[38%] min-w-[230px] lg:min-w-[300px] xl:min-w-[360px] max-w-[480px] shrink-0 h-full overflow-hidden'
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
        <SchemaCanvasBackground
          config={bgConfig}
          zoomPct={zoomPct}
          theme={theme}
        />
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
                  <span className="px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-mono-tabular text-[11px] font-bold shrink-0">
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

            {/* Top-right Canvas HUD: Edit/Explore + Quick Styles/Export + Inspect */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex items-center gap-1.5 shrink-0"
            >
              <button
                type="button"
                data-testid="schema-top-styles-btn"
                onClick={() => setStyleModalOpen(true)}
                className={`${
                  layoutMode === 'split' ? 'hidden xl:inline-flex' : 'hidden lg:inline-flex'
                } h-[28px] px-2.5 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11.5px] font-medium text-[var(--text-variant)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] items-center cursor-pointer shadow-[var(--shadow-card)]`}
              >
                Styles
              </button>
              <button
                type="button"
                data-testid="schema-top-export-btn"
                onClick={() => setExportModalOpen(true)}
                className={`${
                  layoutMode === 'split' ? 'hidden xl:inline-flex' : 'hidden md:inline-flex'
                } h-[28px] px-2.5 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11.5px] font-medium text-[var(--text-variant)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] items-center gap-1 cursor-pointer shadow-[var(--shadow-card)]`}
              >
                <IconDownload className="w-3 h-3" />
                <span>Export</span>
              </button>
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
                      <span className="px-1.5 py-0 rounded-full bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-mono-tabular text-[11px] font-semibold">
                        {activeInspectCount}
                      </span>
                    )}
                    <IconChevronDown className="w-3 h-3 opacity-60" />
                  </button>
                }
              >
                <div className="p-1.5 space-y-2 text-[12px]">
                  <div className="space-y-1">
                    <div className="px-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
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
                          className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono-tabular text-[11px] font-bold"
                        >
                          {verifyOpenIssueCount}
                        </span>
                      )}
                    </button>
                  </div>

                  <div className="h-px bg-[var(--border-hairline)]" />

                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => { setCommandPaletteOpen(true); setViewMenuOpen(false); }}
                      className="w-full h-7.5 px-2 rounded-[5px] flex items-center justify-between text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <span>Command Palette</span>
                      <span className="er-kbd">⌘K</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setPresetsDrawerOpen(true); setViewMenuOpen(false); }}
                      className="w-full h-7.5 px-2 rounded-[5px] flex items-center justify-between text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <span>AI Presets &amp; Rules</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setStyleModalOpen(true); setViewMenuOpen(false); }}
                      className="w-full h-7.5 px-2 rounded-[5px] flex items-center justify-between text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <span>Custom Diagram Styles</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShareModalOpen(true); setViewMenuOpen(false); }}
                      className="w-full h-7.5 px-2 rounded-[5px] flex items-center justify-between text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <span>Share &amp; Embed Token</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setExportModalOpen(true); setViewMenuOpen(false); }}
                      className="w-full h-7.5 px-2 rounded-[5px] flex items-center justify-between text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <span>Export (.vsdx / .pptx / .svg)</span>
                      <span className="er-kbd">⌘E</span>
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
                  <span className="px-2 py-0.5 rounded-[4px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[var(--velum-ink)] font-mono text-[11px] font-semibold">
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
                      className="px-2 py-0.5 rounded-[6px] border border-[var(--velum-border)] text-[11px] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      {u.name}
                    </button>
                  ))}
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[11px] font-semibold ml-1">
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
                      className="px-1.5 py-0.5 rounded border border-amber-500/30 text-[11px] text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 cursor-pointer"
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  data-testid="architect-blast-radius-clear"
                  onClick={onClearBlastRadius}
                  className="ml-auto h-6 px-2 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-semibold text-[var(--velum-ink-secondary)] cursor-pointer"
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
              className="pointer-events-auto flex items-center gap-0.5 p-1 rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-float)] select-none min-w-0 max-w-full overflow-x-auto no-scrollbar"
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

              <div className="w-px h-4 bg-[var(--border-hairline)] mx-0.5 shrink-0" />

              <button
                type="button"
                data-testid="schema-insert-trigger"
                title="Insert Diagram, Icon, Frame, or Image (/)"
                onClick={() => {
                  setInsertMenuOpen((v) => !v);
                  setIconPickerOpen(false);
                }}
                className="h-7 px-2.5 rounded-[5px] inline-flex items-center gap-1 text-[11.5px] font-medium bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
              >
                <span>/ Insert</span>
              </button>

              <button
                type="button"
                data-testid="schema-ai-trigger"
                title="AI Diagram Generator (⌘J)"
                onClick={() => {
                  onChangeRightTab('studio');
                  if (!rightOpen) onToggleRight();
                }}
                className="h-7 px-2.5 rounded-[5px] inline-flex items-center gap-1 text-[11.5px] font-semibold bg-[var(--accent-blue-soft)] text-[#1d4ed8] dark:text-[#93c5fd] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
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
                  className="pointer-events-auto h-8 px-2.5 rounded-[8px] bg-[var(--velum-surface)] border border-amber-500/40 shadow-[var(--shadow-l1)] flex items-center gap-2 text-[11px] text-[var(--velum-ink)] select-none"
                >
                  <span className="font-mono-tabular font-medium text-amber-800 dark:text-amber-200">
                    {overrideCount} moved
                  </span>
                  <button
                    type="button"
                    data-testid="architect-canvas-reset-layout-btn"
                    onClick={onResetDslOverrides}
                    className="h-5 px-2 rounded-[5px] bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 text-[11px] font-semibold cursor-pointer transition-colors"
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
                <div className="w-px h-4 bg-[var(--border-hairline)] mx-0.5" />
                <div className="relative">
                  <button
                    type="button"
                    data-testid="schema-bg-switcher-btn"
                    title="Canvas Background (6 modes)"
                    onClick={() => setBgSwitcherOpen((v) => !v)}
                    className={`px-2 h-6.5 rounded-[5px] text-[11px] font-mono capitalize cursor-pointer ${
                      bgSwitcherOpen ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold' : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {bgConfig.mode}
                  </button>
                  {bgSwitcherOpen && (
                    <div className="absolute bottom-full mb-2 right-0 z-50">
                      <SchemaBackgroundSwitcher
                        open={bgSwitcherOpen}
                        config={bgConfig}
                        theme={theme}
                        onChange={setBgConfig}
                        onClose={() => setBgSwitcherOpen(false)}
                      />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  data-testid="schema-shortcuts-btn"
                  title="Keyboard Shortcuts (?)"
                  onClick={() => setShortcutsModalOpen(true)}
                  className="w-6 h-6.5 rounded-[5px] font-mono text-[11px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  ?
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

      {/* RIGHT RESIZABLE SPLIT PANE (420px default, 380-620px draggable divider) */}
      {!zenMode && !presentMode && layoutMode !== 'doc' && rightOpen && (
        <aside
          data-testid="architect-right-split-pane"
          style={{ width: `${Math.max(380, Math.min(620, rightWidth))}px` }}
          onPointerDown={(e) => e.stopPropagation()}
          className="hidden md:flex max-w-[46vw] xl:max-w-[620px] shrink-0 h-full relative flex-col bg-white dark:bg-[#14161b] border-l border-slate-200 dark:border-slate-800 select-none z-20"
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
            className="absolute left-0 top-0 bottom-0 w-1.5 -ml-0.5 cursor-col-resize hover:bg-indigo-500/40 transition-colors z-30"
          />

          {/* Top Tabs: [ Code & Schema | Properties ] + Collapse */}
          <div className="h-[44px] px-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-white dark:bg-[#14161b]">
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
              className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 transition-colors"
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
              <React.Suspense
                fallback={
                  <div className="p-4 space-y-2.5">
                    <div className="h-4 w-28 rounded-[5px] bg-[var(--bg-subtle)] animate-pulse" />
                    <div className="h-20 w-full rounded-[8px] bg-[var(--bg-subtle)] animate-pulse" />
                    <div className="h-8 w-full rounded-[5px] bg-[var(--bg-subtle)] animate-pulse" />
                  </div>
                }
              >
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
              </React.Suspense>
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
                        <span className="px-2 py-0.5 rounded bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-mono text-[11px] font-semibold">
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

                          <div className="pt-1">
                            <button
                              type="button"
                              data-testid="arch-spec-metadata-toggle"
                              aria-expanded={showExtendedNodeSpecs}
                              onClick={() => setShowExtendedNodeSpecs((v) => !v)}
                              className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface-muted)] text-[11px] font-semibold text-[var(--velum-ink-secondary)] flex items-center justify-between cursor-pointer transition-colors"
                            >
                              <span>Metadata, SLA &amp; Drill-Down</span>
                              <IconChevronDown
                                className={`w-3.5 h-3.5 text-[var(--velum-ink-muted)] transition-transform ${
                                  showExtendedNodeSpecs ? 'rotate-180' : ''
                                }`}
                              />
                            </button>

                            {showExtendedNodeSpecs && (
                              <div className="mt-2 pt-2 border-t border-[var(--velum-border)] space-y-2">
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
                              </div>
                            )}
                          </div>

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
                          <span className="font-mono text-[11px]">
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
                        className="w-full h-8 px-2.5 rounded-[8px] border border-dashed border-[var(--velum-border-strong)] hover:border-[var(--velum-accent)] text-[11px] font-semibold text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer transition-colors"
                      >
                        Pro Stack (Vectors, Blend, LUTs, Masks)
                      </button>
                    </section>
                  ) : null}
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
                      <span className="font-mono text-[11px]">{snapToPort ? 'ON' : 'OFF'}</span>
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
