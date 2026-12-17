import React, { useMemo, useState, useEffect, useRef } from 'react';
import { ExcalidrawElement, WorkspaceTierMode } from '../../types/excalidraw';
import {
  ArchitectureCardCatalogItem,
  BASIC_FLOWCHART_SHAPES,
  BasicShapeCatalogItem,
  C4_CLOUD_CATALOG,
  CONNECTOR_CATALOG_ITEMS,
  ConnectorCatalogItem,
  ScratchpadItem,
  createArchitectureCardElement,
  createBasicLibraryElement,
  createConnectorPresetElement,
  getQuickStylePreset,
} from '../../utils/studioPalette';
import {
  ARCHITECT_C4_CATALOG,
  ARCHITECT_CLOUD_INFRA_CATALOG,
  ARCHITECT_PROTOCOL_PILLS,
  SKETCH_WIREFRAME_CATALOG,
  STATUS_BADGE_CATALOG,
  WORKSHOP_REACTION_STAMPS,
  WORKSHOP_STICKY_PALETTE,
  createArchitectStencilElement,
  createArchitectureLegendElement,
  createCalloutPinElement,
  createChecklistCardElement,
  createDividerLineElement,
  createErdTableElement,
  createHandDrawnBracketElement,
  createIndexCardElement,
  createKanbanBoard3Col,
  createKanbanColumnElement,
  createPrioritizationMatrix2x2,
  createReactionStickerElement,
  createSectionHeaderBannerElement,
  createSlaMetricPillElement,
  createSmartStickyElement,
  createSpeechBubbleElement,
  createStatusBadgeElement,
  createStoryboardFrameElement,
  createThoughtCloudElement,
  createUserJourneyCardElement,
  createWireframeKitElement,
  formatCircledCalloutNumber,
  getNextCalloutNumber,
} from '../../utils/workspaceModeEngine';
import { getServiceIconAccent } from '../../utils/architectureCardCanvas';
import { CANVAS_TEMPLATES, CanvasTemplateId } from '../../utils/canvasTemplates';
import { IconChevronDown, IconClose, IconFlowGraph, IconPlus, IconSearch, IconSpark } from '../icons/VelumIcons';

export interface LibraryDragPayload {
  kind: 'basic' | 'c4' | 'connector' | 'scratchpad' | 'sketch-callout' | 'sketch-wireframe';
  id: string;
}

interface ShapeLibrarySidebarProps {
  isOpen: boolean;
  onClose: () => void;
  theme: 'light' | 'dark';
  workspaceMode?: WorkspaceTierMode;
  existingElements?: ExcalidrawElement[];
  selectedElements: ExcalidrawElement[];
  scratchpad: ScratchpadItem[];
  onPinSelectedToScratchpad: () => void;
  onRemoveScratchpadItem: (id: string) => void;
  onInsertElement: (el: ExcalidrawElement, label?: string) => void;
  onInsertElements?: (els: ExcalidrawElement[], label?: string) => void;
  onInsertScratchpadItem: (item: ScratchpadItem) => void;
  onApplySketchTemplate?: (templateId: CanvasTemplateId) => void;
  onOpenTemplatesGallery?: () => void;
  viewportCenter: { x: number; y: number };
}

const SHORT_BASIC_LABELS: Record<string, string> = {
  'process-box': 'Process',
  'rounded-pill': 'Pill',
  'decision-diamond': 'Decision',
  'database-cylinder': 'Database',
  'document-card': 'Document',
  'parallelogram-io': 'I/O Data',
  'cloud-node': 'Cloud',
  'sticky-note': 'Sticky',
  'container-frame': 'Frame',
};

const SHORT_ARCH_LABELS: Record<string, string> = {
  'c4-person': 'Person',
  'c4-external': 'External',
  'c4-system': 'System',
  'c4-software-system': 'System',
  'c4-container': 'Container',
  'c4-component': 'Component',
  'cloud-api-gateway': 'API GW',
  'cloud-load-balancer': 'Load Bal',
  'cloud-microservice': 'Service',
  'cloud-kafka': 'Queue',
  'cloud-kafka-queue': 'Queue',
  'cloud-redis': 'Cache',
  'cloud-redis-cache': 'Cache',
  'cloud-database': 'Database',
  'cloud-storage-cdn': 'Storage',
  'cloud-storage': 'Storage',
  'cloud-serverless': 'Function',
  'cloud-vpc-zone': 'VPC Zone',
  'cloud-vpc': 'VPC Zone',
  'cloud-swimlane': 'Swimlane',
};

function BasicShapeGlyph({ item }: { item: BasicShapeCatalogItem }) {
  return (
    <svg className="w-6 h-6" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {item.id === 'process-box' && <rect x="5" y="8" width="22" height="16" rx="2.5" />}
      {item.id === 'rounded-pill' && <rect x="4" y="9" width="24" height="14" rx="7" />}
      {item.id === 'decision-diamond' && <polygon points="16,4 28,16 16,28 4,16" />}
      {item.id === 'database-cylinder' && (
        <>
          <ellipse cx="16" cy="9" rx="9.5" ry="3.5" />
          <path d="M6.5 9v13c0 2 4.25 3.5 9.5 3.5s9.5-1.5 9.5-3.5V9" />
        </>
      )}
      {item.id === 'document-card' && (
        <path d="M7 6h18v16c-4 3-7-2-10 0s-5 2-8 0V6z" />
      )}
      {item.id === 'parallelogram-io' && <polygon points="9,8 28,8 23,24 4,24" />}
      {item.id === 'cloud-node' && (
        <path d="M9.5 23h13a4.5 4.5 0 0 0 .8-8.9A6 6 0 0 0 11.7 12a4.5 4.5 0 0 0-2.2 11z" />
      )}
      {item.id === 'sticky-note' && (
        <>
          <path d="M6 6h20v14l-6 6H6V6z" fill="#FEF08A" stroke="#CA8A04" />
          <path d="M20 26v-6h6" stroke="#CA8A04" />
        </>
      )}
      {item.id === 'container-frame' && (
        <>
          <rect x="4.5" y="6.5" width="23" height="19" rx="2.5" strokeDasharray="3 2" />
          <path d="M4.5 11.5h10l1.5-5" />
        </>
      )}
    </svg>
  );
}

function ConnectorGlyph({ item }: { item: ConnectorCatalogItem }) {
  return (
    <svg className="w-7 h-5 shrink-0" viewBox="0 0 32 18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      {item.routing === 'elbow' && (
        <>
          <path d="M3 13H15V5H28" strokeDasharray={item.animatedFlow ? '3 2.5' : undefined} />
          <path d="M24.5 2.5L28.5 5L24.5 7.5" />
          {item.startArrowhead && <path d="M6.5 10.5L2.5 13L6.5 15.5" />}
        </>
      )}
      {item.routing === 'curved' && (
        <>
          <path d="M3 14C9 4 21 14 28 4" />
          <path d="M24 3.5L28.5 4L27.5 8.5" />
        </>
      )}
      {item.routing === 'straight' && (
        <>
          <path d="M3 9H28" />
          <path d="M24.5 6L28.5 9L24.5 12" />
        </>
      )}
    </svg>
  );
}

function ArchServiceSvg({ iconKey, id }: { iconKey?: string; id: string }) {
  const accent = getServiceIconAccent((iconKey || id) as Parameters<typeof getServiceIconAccent>[0]);
  const k = (iconKey || id).toLowerCase();
  return (
    <span
      className="w-7 h-7 rounded-[8px] flex items-center justify-center shrink-0 shadow-xs"
      style={{ backgroundColor: accent.bg, color: accent.fg }}
    >
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {k.includes('user') || k.includes('person') ? (
          <>
            <circle cx="10" cy="6.5" r="2.8" />
            <path d="M4.5 16.5c.8-3 2.7-4.5 5.5-4.5s4.7 1.5 5.5 4.5" />
          </>
        ) : k.includes('db') || k.includes('database') || k.includes('postgres') ? (
          <>
            <ellipse cx="10" cy="5.5" rx="5.5" ry="2.2" />
            <path d="M4.5 5.5v9c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2v-9" />
            <path d="M4.5 10c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2" />
          </>
        ) : k.includes('queue') || k.includes('kafka') ? (
          <>
            <rect x="3" y="5" width="3.2" height="10" rx="1" />
            <rect x="8.4" y="5" width="3.2" height="10" rx="1" />
            <path d="M13.5 10h3.5M15.2 7.8L17.4 10l-2.2 2.2" />
          </>
        ) : k.includes('cache') || k.includes('redis') || k.includes('serverless') ? (
          <path d="M11 2.8L4.8 11h4.7L8.8 17.2 15.2 9h-4.7L11 2.8z" />
        ) : k.includes('gateway') || k.includes('api') || k.includes('balance') ? (
          <>
            <path d="M3 10h5M12 10h5" />
            <circle cx="10" cy="10" r="2.4" />
            <path d="M10 3.5v4.1M10 12.4v4.1" />
          </>
        ) : k.includes('cloud') || k.includes('storage') || k.includes('cdn') || k.includes('external') ? (
          <path d="M6.2 14.5h8.2a3.1 3.1 0 0 0 .5-6.1A4.2 4.2 0 0 0 6.8 7.5a3.2 3.2 0 0 0-.6 7z" />
        ) : k.includes('vpc') || k.includes('shield') || k.includes('zone') ? (
          <path d="M10 3l5.5 2.2v4.6c0 3.5-2.4 6-5.5 7.2-3.1-1.2-5.5-3.7-5.5-7.2V5.2L10 3z" />
        ) : k.includes('swimlane') ? (
          <>
            <rect x="3" y="4" width="14" height="12" rx="1.5" />
            <path d="M3 8.5h14M7 4v12" />
          </>
        ) : k.includes('component') ? (
          <>
            <rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1" />
            <rect x="11" y="3.5" width="5.5" height="5.5" rx="1" />
            <rect x="3.5" y="11" width="5.5" height="5.5" rx="1" />
            <rect x="11" y="11" width="5.5" height="5.5" rx="1" />
          </>
        ) : (
          <>
            <rect x="3.5" y="4" width="13" height="4.8" rx="1.2" />
            <rect x="3.5" y="11.2" width="13" height="4.8" rx="1.2" />
            <circle cx="6.2" cy="6.4" r="0.8" fill="currentColor" stroke="none" />
            <circle cx="6.2" cy="13.6" r="0.8" fill="currentColor" stroke="none" />
          </>
        )}
      </svg>
    </span>
  );
}

function SketchKitSvg({ kind, calloutNum }: { kind: string; calloutNum?: number }) {
  return (
    <svg className="w-6 h-6" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      {kind === 'callout' && (
        <>
          <circle cx="14" cy="14" r="9.5" fill="var(--velum-accent-soft)" stroke="var(--velum-accent)" />
          <text x="14" y="18" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--velum-accent)" stroke="none">
            {calloutNum ?? 1}
          </text>
        </>
      )}
      {kind === 'speech' && (
        <path d="M5 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-4.5 4v-4H8a3 3 0 0 1-3-3V7z" />
      )}
      {kind === 'thought' && (
        <>
          <path d="M8.5 18h10.5a3.8 3.8 0 0 0 .7-7.5 5 5 0 0 0-9.6-1.4A3.8 3.8 0 0 0 8.5 18z" />
          <circle cx="9.5" cy="21.5" r="1.3" />
          <circle cx="6.8" cy="23.8" r="0.9" />
        </>
      )}
      {kind === 'brace-l' && <path d="M17 4c-3 0-3 2.5-3 5.5S11.5 14 9.5 14c2 0 4.5 1.5 4.5 4.5S14 24 17 24" />}
      {kind === 'brace-r' && <path d="M11 4c3 0 3 2.5 3 5.5s2.5 4.5 4.5 4.5c-2 0-4.5 1.5-4.5 4.5S14 24 11 24" />}
      {kind === 'divider' && (
        <>
          <path d="M4 14h20" strokeDasharray="3.5 2.5" />
          <circle cx="14" cy="14" r="1.8" fill="currentColor" />
        </>
      )}
      {kind === 'tape' && (
        <rect x="4" y="10" width="20" height="8" rx="1.5" transform="rotate(-8 14 14)" />
      )}
      {kind === 'index-card' && (
        <>
          <rect x="4" y="6" width="20" height="16" rx="2" />
          <path d="M4 11h20M7.5 15h13M7.5 18.5h9" />
        </>
      )}
      {kind === 'storyboard' && (
        <>
          <rect x="4" y="5" width="20" height="18" rx="2" />
          <path d="M4 16.5h20M8.5 19.8h11" />
          <path d="M7.5 13l3.5-3.5 3 2.5 2.5-2 3.5 3" />
        </>
      )}
      {kind === 'wire-mobile' && (
        <>
          <rect x="8" y="3.5" width="12" height="21" rx="2.5" />
          <path d="M12 6.2h4M12 21.5h4" />
        </>
      )}
      {kind === 'wire-browser' && (
        <>
          <rect x="3.5" y="5" width="21" height="18" rx="2" />
          <path d="M3.5 9.5h21" />
          <circle cx="6.2" cy="7.2" r="0.7" fill="currentColor" stroke="none" />
          <circle cx="8.5" cy="7.2" r="0.7" fill="currentColor" stroke="none" />
        </>
      )}
      {kind === 'wire-navbar' && (
        <>
          <rect x="3.5" y="9" width="21" height="10" rx="2" />
          <circle cx="7" cy="14" r="1.5" />
          <path d="M11 14h4M17 14h4" />
        </>
      )}
      {kind === 'wire-card' && (
        <>
          <rect x="4.5" y="4.5" width="19" height="19" rx="2" />
          <path d="M4.5 13h19M7.5 16.5h11M7.5 19.5h7" />
        </>
      )}
      {kind === 'wire-form' && (
        <>
          <rect x="4" y="10" width="20" height="8" rx="2" />
          <path d="M7 14h8" />
        </>
      )}
      {kind === 'wire-button' && (
        <>
          <rect x="4.5" y="9.5" width="19" height="9" rx="4.5" fill="var(--velum-accent-soft)" stroke="var(--velum-accent)" />
          <path d="M10 14h8" stroke="var(--velum-accent)" />
        </>
      )}
      {kind === 'wire-avatar' && (
        <>
          <circle cx="14" cy="14" r="9.5" />
          <circle cx="14" cy="11.2" r="2.7" />
          <path d="M9 19.5c1.2-2.2 2.9-3.3 5-3.3s3.8 1.1 5 3.3" />
        </>
      )}
      {kind === 'wire-media' && (
        <>
          <rect x="4" y="6" width="20" height="16" rx="2" />
          <path d="M4.5 6.5l19 15M23.5 6.5l-19 15" opacity="0.55" />
        </>
      )}
    </svg>
  );
}

function WorkshopKitSvg({ kind }: { kind: string }) {
  return (
    <svg className="w-6 h-6" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      {kind === 'matrix' && (
        <>
          <rect x="4.5" y="4.5" width="19" height="19" rx="2" />
          <path d="M14 4.5v19M4.5 14h19" />
        </>
      )}
      {kind === 'kanban' && (
        <>
          <rect x="3.5" y="5" width="5.5" height="18" rx="1.5" />
          <rect x="11.25" y="5" width="5.5" height="14" rx="1.5" />
          <rect x="19" y="5" width="5.5" height="16" rx="1.5" />
        </>
      )}
      {kind === 'journey' && (
        <>
          <rect x="3.5" y="6.5" width="21" height="15" rx="2" />
          <path d="M7 16c2-3.5 4.5-3.5 7 0s5 3.5 7-1" />
        </>
      )}
      {kind === 'action' && (
        <>
          <rect x="4.5" y="5" width="19" height="18" rx="2.5" />
          <path d="M8.5 11.5l1.8 1.8 3.2-3.2M15.5 11.5h4.5M8.5 17h11.5" />
        </>
      )}
      {kind === 'banner' && (
        <>
          <rect x="3.5" y="9" width="21" height="10" rx="2.5" fill="var(--velum-accent-soft)" stroke="var(--velum-accent)" />
          <path d="M8 14h12" stroke="var(--velum-accent)" />
        </>
      )}
      {kind === 'column' && (
        <>
          <rect x="7" y="4.5" width="14" height="19" rx="2" />
          <path d="M7 9.5h14" />
        </>
      )}
    </svg>
  );
}

export function ShapeLibrarySidebar({
  isOpen,
  onClose,
  theme,
  workspaceMode = 'pro',
  existingElements = [],
  selectedElements,
  scratchpad,
  onPinSelectedToScratchpad,
  onRemoveScratchpadItem,
  onInsertElement,
  onInsertElements,
  onInsertScratchpadItem,
  onApplySketchTemplate,
  onOpenTemplatesGallery,
  viewportCenter,
}: ShapeLibrarySidebarProps) {
  const [query, setQuery] = useState('');
  const [sidebarTab, setSidebarTab] = useState<'components' | 'templates'>('components');
  const [openSections, setOpenSections] = useState({
    modekit: true,
    archC4: true,
    archCloud: true,
    archErd: true,
    archAnnotations: true,
    statusBadges: true,
    wireframes: true,
    scratchpad: false,
    basic: true,
    connectors: true,
    c4: true,
  });

  const isSketch = workspaceMode === 'sketch';
  const isWorkshop = workspaceMode === 'workshop';
  const isArchitect = workspaceMode === 'pro';
  const nextCalloutNum = useMemo(() => getNextCalloutNumber(existingElements), [existingElements]);
  const nextStoryboardNum = useMemo(() => {
    let maxScene = 0;
    for (const el of existingElements) {
      if (!el.isDeleted && el.shapeVariant === 'storyboard-frame') {
        maxScene = Math.max(maxScene, el.calloutNumber || 1);
      }
    }
    return maxScene + 1;
  }, [existingElements]);

  const sketchStarterTemplates = useMemo(
    () => CANVAS_TEMPLATES.filter((t) => t.category === 'sketch' || t.id.startsWith('sketch-')),
    []
  );

  const workshopStarterTemplates = useMemo(
    () => CANVAS_TEMPLATES.filter((t) => t.category === 'workshop' || t.id.startsWith('workshop-')),
    []
  );

  const ARCHITECT_STARTER_IDS = useMemo(
    () => ['arch-microservices', 'arch-c4-container', 'data-er-schema', 'arch-rag-ai'],
    []
  );

  const architectStarterTemplates = useMemo(
    () =>
      ARCHITECT_STARTER_IDS.map((id) => CANVAS_TEMPLATES.find((t) => t.id === id)).filter(
        (t): t is NonNullable<typeof t> => Boolean(t)
      ),
    [ARCHITECT_STARTER_IDS]
  );

  const q = query.trim().toLowerCase();

  const filteredArchC4 = useMemo(() => {
    if (!isArchitect) return [];
    if (!q) return ARCHITECT_C4_CATALOG;
    return ARCHITECT_C4_CATALOG.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        s.subtitle.toLowerCase().includes(q) ||
        s.roleLayer.toLowerCase().includes(q) ||
        s.keywords.toLowerCase().includes(q)
    );
  }, [q, isArchitect]);

  const filteredArchCloud = useMemo(() => {
    if (!isArchitect) return [];
    if (!q) return ARCHITECT_CLOUD_INFRA_CATALOG;
    return ARCHITECT_CLOUD_INFRA_CATALOG.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        s.subtitle.toLowerCase().includes(q) ||
        s.roleLayer.toLowerCase().includes(q) ||
        s.keywords.toLowerCase().includes(q)
    );
  }, [q, isArchitect]);

  const filteredArchPills = useMemo(() => {
    if (!isArchitect) return [];
    if (!q) return ARCHITECT_PROTOCOL_PILLS;
    return ARCHITECT_PROTOCOL_PILLS.filter(
      (p) => p.label.toLowerCase().includes(q) || 'protocol sla annotation pill badge'.includes(q)
    );
  }, [q, isArchitect]);

  const filteredStatusBadges = useMemo(() => {
    if (!q) return STATUS_BADGE_CATALOG;
    return STATUS_BADGE_CATALOG.filter(
      (b) =>
        b.label.toLowerCase().includes(q) ||
        'status badge draft review approved blocked stakeholder'.includes(q)
    );
  }, [q]);

  const showArchErdSection = useMemo(() => {
    if (!isArchitect) return false;
    if (!q) return true;
    return 'database erd table schema sql postgres pk fk column'.includes(q);
  }, [q, isArchitect]);

  const filteredBasic = useMemo(() => {
    const base =
      isSketch || isWorkshop
        ? BASIC_FLOWCHART_SHAPES.filter((s) => s.id !== 'database-cylinder' && s.id !== 'parallelogram-io')
        : BASIC_FLOWCHART_SHAPES;
    return !q
      ? base
      : base.filter(
          (s) => s.label.toLowerCase().includes(q) || s.keywords.toLowerCase().includes(q)
        );
  }, [q, isSketch, isWorkshop]);

  const filteredConnectors = useMemo(() => {
    const base =
      isSketch || isWorkshop
        ? CONNECTOR_CATALOG_ITEMS.filter((c) => !c.animatedFlow)
        : CONNECTOR_CATALOG_ITEMS;
    return !q
      ? base
      : base.filter(
          (c) =>
            c.label.toLowerCase().includes(q) ||
            c.subtitle.toLowerCase().includes(q) ||
            c.keywords.toLowerCase().includes(q)
        );
  }, [q, isSketch, isWorkshop]);

  const filteredC4 = useMemo(() => {
    if (isSketch || isWorkshop || isArchitect) return [];
    return !q
      ? C4_CLOUD_CATALOG
      : C4_CLOUD_CATALOG.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.subtitle.toLowerCase().includes(q) ||
            c.keywords.toLowerCase().includes(q)
        );
  }, [q, isSketch, isWorkshop, isArchitect]);

  const filteredScratchpad = useMemo(
    () =>
      !q ? scratchpad : scratchpad.filter((s) => s.label.toLowerCase().includes(q)),
    [q, scratchpad]
  );

  const filteredSketchWireframes = useMemo(() => {
    const list = SKETCH_WIREFRAME_CATALOG.filter((item) => item.id !== 'callout-pin' && item.id !== 'tape-strip');
    if (!q) return list;
    return list.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.subtitle.toLowerCase().includes(q) ||
        i.keywords.toLowerCase().includes(q)
    );
  }, [q]);

  const sidebarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent | PointerEvent) => {
      if (sidebarRef.current && !sidebarRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement;
        if (target.closest('[data-testid="toggle-shape-library-btn"]')) return;
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', handleOutside, { capture: true });
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('pointerdown', handleOutside, { capture: true });
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleSection = (key: keyof typeof openSections) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const startDrag = (e: React.DragEvent, payload: LibraryDragPayload) => {
    e.dataTransfer.setData('application/x-velum-library', JSON.stringify(payload));
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleInsertBasic = (item: BasicShapeCatalogItem) => {
    const el = createBasicLibraryElement(item, viewportCenter, theme);
    onInsertElement(el, item.label);
  };

  const handleInsertConnector = (item: ConnectorCatalogItem) => {
    const el = createConnectorPresetElement(item, viewportCenter, theme);
    onInsertElement(el, item.label);
  };

  const handleInsertC4 = (item: ArchitectureCardCatalogItem) => {
    const el = createArchitectureCardElement(item, viewportCenter, theme);
    onInsertElement(el, item.title);
  };

  const tileBaseClass =
    'flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/45 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] transition-all cursor-pointer';

  return (
    <aside
      ref={sidebarRef}
      data-testid="shape-library-sidebar"
      aria-label="Visual Assets Library"
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed left-0 top-12 bottom-0 z-40 w-[268px] bg-[var(--velum-surface)] border-r border-[var(--velum-border)] flex flex-col overflow-hidden text-[var(--velum-ink)] select-none shadow-sm"
    >
      {/* Flush Header */}
      <div className="px-3 h-10 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0">
        <span
          data-testid="sidebar-kit-title"
          className="text-[12.5px] font-semibold tracking-[-0.01em] truncate"
        >
          {isSketch ? 'Trace Assets' : isWorkshop ? 'Huddle Kit' : 'Schema Library'}
        </span>
        <button
          type="button"
          data-testid="close-shape-library-btn"
          onClick={onClose}
          title="Close Library"
          aria-label="Close Visual Assets Library"
          className="w-6.5 h-6.5 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
        >
          <IconClose size={14} />
        </button>
      </div>

      {/* Mode Kit Sub-Tabs: Components | Templates */}
      <div className="px-2.5 py-2 border-b border-[var(--velum-border)] shrink-0">
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
          <button
            type="button"
            data-testid={
              isWorkshop
                ? 'workshop-sidebar-tab-components'
                : isSketch
                ? 'sketch-sidebar-tab-components'
                : 'architect-sidebar-tab-components'
            }
            onClick={() => setSidebarTab('components')}
            className={`h-6.5 rounded-[6px] text-[11.5px] font-medium transition-all cursor-pointer ${
              sidebarTab === 'components'
                ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold shadow-xs'
                : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
            }`}
          >
            Assets
          </button>
          <button
            type="button"
            data-testid={
              isWorkshop
                ? 'workshop-sidebar-tab-templates'
                : isSketch
                ? 'sketch-sidebar-tab-templates'
                : 'architect-sidebar-tab-templates'
            }
            onClick={() => setSidebarTab('templates')}
            className={`h-6.5 rounded-[6px] text-[11.5px] font-medium transition-all cursor-pointer ${
              sidebarTab === 'templates'
                ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold shadow-xs'
                : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
            }`}
          >
            Templates
          </button>
        </div>
      </div>

      {/* Instant Search */}
      {sidebarTab === 'components' && (
        <div className="px-2.5 py-2 border-b border-[var(--velum-border)] shrink-0">
          <div className="relative flex items-center">
            <IconSearch
              size={13}
              className="absolute left-2.5 text-[var(--velum-ink-muted)] pointer-events-none"
            />
            <input
              type="text"
              data-testid="shape-library-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isWorkshop
                  ? 'Search stickies, matrix, retro...'
                  : isSketch
                  ? 'Search wireframes, bubbles, pins...'
                  : 'Search C4, Kafka, Redis, ERD, VPC...'
              }
              className="w-full h-7.5 pl-7.5 pr-7 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                <IconClose size={12} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* TEMPLATES TAB */}
      {sidebarTab === 'templates' ? (
        <div
          data-testid={
            isWorkshop
              ? 'workshop-sidebar-templates-panel'
              : isSketch
              ? 'sketch-sidebar-templates-panel'
              : 'architect-sidebar-templates-panel'
          }
          className="flex-1 overflow-y-auto velum-thin-scroll px-2.5 py-2.5 space-y-2"
        >
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-0.5">
            {isWorkshop
              ? 'Workshop Starters'
              : isSketch
              ? 'Sketch Starters'
              : 'Architecture Blueprints'}
          </div>
          {(isWorkshop
            ? workshopStarterTemplates
            : isSketch
            ? sketchStarterTemplates
            : architectStarterTemplates
          ).map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              data-testid={
                isWorkshop
                  ? `workshop-starter-tpl-${tpl.id}`
                  : isSketch
                  ? `sketch-starter-tpl-${tpl.id}`
                  : `architect-starter-tpl-${tpl.id}`
              }
              onClick={() => {
                onApplySketchTemplate?.(tpl.id);
                onClose();
              }}
              className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/35 text-left transition-all cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[var(--velum-ink)] leading-snug">
                  {tpl.title}
                </span>
                <IconFlowGraph size={13} className="text-[var(--velum-accent)] shrink-0" />
              </div>
              <p className="text-[11px] text-[var(--velum-ink-muted)] leading-relaxed line-clamp-2">
                {tpl.description}
              </p>
            </button>
          ))}
          {onOpenTemplatesGallery && (
            <button
              type="button"
              data-testid={
                isWorkshop
                  ? 'workshop-sidebar-open-gallery-btn'
                  : isSketch
                  ? 'sketch-sidebar-open-gallery-btn'
                  : 'architect-sidebar-open-gallery-btn'
              }
              onClick={() => {
                onClose();
                onOpenTemplatesGallery();
              }}
              className="w-full h-8 rounded-[8px] border border-[var(--velum-border-strong)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] transition-colors cursor-pointer"
            >
              Browse Full Template Studio
            </button>
          )}
        </div>
      ) : (
        /* SCROLLABLE VISUAL SVG ICON GRIDS */
        <div className="flex-1 overflow-y-auto velum-thin-scroll px-2.5 py-2 space-y-3">
          {/* === MODE-SPECIFIC VISUAL ICON GRIDS === */}
          <section data-testid="library-mode-kit-section">
            <button
              type="button"
              onClick={() => toggleSection('modekit')}
              className="w-full flex items-center justify-between px-0.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-accent)] cursor-pointer"
            >
              <span className="flex items-center gap-1">
                <IconChevronDown
                  size={12}
                  className={`transition-transform ${openSections.modekit ? '' : '-rotate-90'}`}
                />
                <span>
                  {workspaceMode === 'sketch'
                    ? 'Sketch & Storyboard'
                    : workspaceMode === 'workshop'
                    ? 'Workshop Kit'
                    : 'Architecture Stencils'}
                </span>
              </span>
            </button>

            {openSections.modekit && (
              <div className="mt-1.5 space-y-3">
                {/* 1. SKETCH VISUAL ICON GRID */}
                {workspaceMode === 'sketch' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        data-testid="kit-callout-pin"
                        title={`Insert Numbered Callout Pin ${formatCircledCalloutNumber(nextCalloutNum)}`}
                        onClick={() =>
                          onInsertElement(
                            createCalloutPinElement(viewportCenter, existingElements, theme),
                            `Callout Pin ${formatCircledCalloutNumber(nextCalloutNum)}`
                          )
                        }
                        className={tileBaseClass}
                      >
                        <SketchKitSvg kind="callout" calloutNum={nextCalloutNum} />
                        <span className="text-[10px] font-medium truncate max-w-full">
                          Pin #{nextCalloutNum}
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid="kit-speech-bubble"
                        title="Insert Speech Bubble"
                        onClick={() =>
                          onInsertElement(
                            createSpeechBubbleElement(viewportCenter, theme),
                            'Speech Bubble'
                          )
                        }
                        className={tileBaseClass}
                      >
                        <SketchKitSvg kind="speech" />
                        <span className="text-[10px] font-medium truncate max-w-full">Speech</span>
                      </button>

                      <button
                        type="button"
                        data-testid="kit-thought-cloud"
                        title="Insert Thought Cloud"
                        onClick={() =>
                          onInsertElement(
                            createThoughtCloudElement(viewportCenter, theme),
                            'Thought Cloud'
                          )
                        }
                        className={tileBaseClass}
                      >
                        <SketchKitSvg kind="thought" />
                        <span className="text-[10px] font-medium truncate max-w-full">Thought</span>
                      </button>

                      <button
                        type="button"
                        data-testid="kit-hand-bracket"
                        title="Insert Left Curly Brace"
                        onClick={() =>
                          onInsertElement(
                            createHandDrawnBracketElement(viewportCenter, theme, '{'),
                            'Curly Brace {'
                          )
                        }
                        className={tileBaseClass}
                      >
                        <SketchKitSvg kind="brace-l" />
                        <span className="text-[10px] font-medium truncate max-w-full">Brace {'{'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid="kit-hand-bracket-right"
                        title="Insert Right Curly Brace"
                        onClick={() =>
                          onInsertElement(
                            createHandDrawnBracketElement(viewportCenter, theme, '}'),
                            'Curly Brace }'
                          )
                        }
                        className={tileBaseClass}
                      >
                        <SketchKitSvg kind="brace-r" />
                        <span className="text-[10px] font-medium truncate max-w-full">Brace {'}'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid="kit-divider-line"
                        title="Insert Divider Line"
                        onClick={() =>
                          onInsertElement(
                            createDividerLineElement(viewportCenter, theme),
                            'Divider Line'
                          )
                        }
                        className={tileBaseClass}
                      >
                        <SketchKitSvg kind="divider" />
                        <span className="text-[10px] font-medium truncate max-w-full">Divider</span>
                      </button>

                      <button
                        type="button"
                        data-testid="kit-index-card"
                        title="Insert Index Card"
                        onClick={() =>
                          onInsertElement(
                            createIndexCardElement(viewportCenter, theme),
                            'Index Card'
                          )
                        }
                        className={tileBaseClass}
                      >
                        <SketchKitSvg kind="index-card" />
                        <span className="text-[10px] font-medium truncate max-w-full">Index</span>
                      </button>

                      <button
                        type="button"
                        data-testid="kit-storyboard-frame"
                        title="Insert Storyboard Frame"
                        onClick={() =>
                          onInsertElement(
                            createStoryboardFrameElement(
                              viewportCenter,
                              theme,
                              nextStoryboardNum,
                              `Scene ${nextStoryboardNum} — Key beat & caption`
                            ),
                            `Storyboard Scene ${nextStoryboardNum}`
                          )
                        }
                        className={tileBaseClass}
                      >
                        <SketchKitSvg kind="storyboard" />
                        <span className="text-[10px] font-medium truncate max-w-full">Scene</span>
                      </button>

                      <button
                        type="button"
                        data-testid="kit-tape-strip"
                        title="Insert Paper Tape Strip"
                        onClick={() =>
                          onInsertElement(
                            createWireframeKitElement('tape-strip', viewportCenter, existingElements, theme),
                            'Paper Tape'
                          )
                        }
                        className={tileBaseClass}
                      >
                        <SketchKitSvg kind="tape" />
                        <span className="text-[10px] font-medium truncate max-w-full">Tape</span>
                      </button>
                    </div>

                    {/* Wireframe Visual Icon Grid */}
                    {filteredSketchWireframes.length > 0 && (
                      <div className="pt-2 border-t border-[var(--velum-border)] space-y-1.5">
                        <div className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          Wireframe Blocks
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {filteredSketchWireframes.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              data-testid={`kit-${item.id}`}
                              title={`${item.label} — ${item.subtitle}`}
                              onClick={() =>
                                onInsertElement(
                                  createWireframeKitElement(item.id, viewportCenter, existingElements, theme),
                                  item.label
                                )
                              }
                              className={tileBaseClass}
                            >
                              <SketchKitSvg kind={item.id} />
                              <span className="text-[10px] font-medium truncate max-w-full leading-tight">
                                {item.label.replace(' Frame', '').replace(' Window', '').replace(' Field', '').replace(' Bar', '')}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 2. WORKSHOP VISUAL ICON GRID */}
                {workspaceMode === 'workshop' && (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          Smart Stickies
                        </span>
                        <span className="text-[9.5px] text-[var(--velum-ink-muted)]">6 pastels</span>
                      </div>
                      <div className="grid grid-cols-6 gap-1.5">
                        {WORKSHOP_STICKY_PALETTE.map((swatch) => (
                          <button
                            key={swatch.id}
                            type="button"
                            data-testid={`kit-sticky-${swatch.id}`}
                            title={`Insert ${swatch.label} Smart Sticky`}
                            aria-label={`Insert ${swatch.label} Smart Sticky`}
                            onClick={() =>
                              onInsertElement(
                                createSmartStickyElement(viewportCenter, theme, { colorId: swatch.id }),
                                `${swatch.label} Sticky`
                              )
                            }
                            className="h-8 rounded-[8px] border hover:scale-105 transition-transform cursor-pointer flex items-end justify-end overflow-hidden"
                            style={{
                              backgroundColor: theme === 'dark' ? swatch.darkBg : swatch.lightBg,
                              borderColor: theme === 'dark' ? swatch.darkStroke : swatch.lightStroke,
                            }}
                          >
                            <span
                              className="w-2.5 h-2.5 block"
                              style={{
                                backgroundColor: theme === 'dark' ? swatch.darkStroke : swatch.lightStroke,
                                opacity: 0.45,
                                clipPath: 'polygon(100% 0, 0 100%, 100% 100%)',
                              }}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        data-testid="kit-matrix-2x2"
                        title="Insert 2×2 Priority Matrix"
                        onClick={() => {
                          const items = createPrioritizationMatrix2x2(viewportCenter, theme);
                          if (onInsertElements) {
                            onInsertElements(items, '2×2 Priority Matrix');
                          } else {
                            items.forEach((c) => onInsertElement(c));
                          }
                        }}
                        className={tileBaseClass}
                      >
                        <WorkshopKitSvg kind="matrix" />
                        <span className="text-[10px] font-medium truncate max-w-full">2×2 Matrix</span>
                      </button>

                      <button
                        type="button"
                        data-testid="kit-kanban-board"
                        title="Insert 3-Column Kanban / Retro Board"
                        onClick={() => {
                          const boardEls = createKanbanBoard3Col(viewportCenter, theme);
                          if (onInsertElements) {
                            onInsertElements(boardEls, 'Kanban / Retro Board');
                          } else {
                            boardEls.forEach((c) => onInsertElement(c));
                          }
                        }}
                        className={tileBaseClass}
                      >
                        <WorkshopKitSvg kind="kanban" />
                        <span className="text-[10px] font-medium truncate max-w-full">Kanban</span>
                      </button>

                      <button
                        type="button"
                        data-testid="kit-user-journey"
                        title="Insert User Journey Stage Card"
                        onClick={() =>
                          onInsertElement(
                            createUserJourneyCardElement(viewportCenter, theme),
                            'User Journey Stage'
                          )
                        }
                        className={tileBaseClass}
                      >
                        <WorkshopKitSvg kind="journey" />
                        <span className="text-[10px] font-medium truncate max-w-full">Journey</span>
                      </button>

                      <button
                        type="button"
                        data-testid="kit-checklist-card"
                        title="Insert Action / Decision Card"
                        onClick={() =>
                          onInsertElement(
                            createChecklistCardElement(viewportCenter, theme),
                            'Action / Decision Card'
                          )
                        }
                        className={tileBaseClass}
                      >
                        <WorkshopKitSvg kind="action" />
                        <span className="text-[10px] font-medium truncate max-w-full">Action</span>
                      </button>

                      <button
                        type="button"
                        data-testid="kit-section-banner"
                        title="Insert Section Header Banner"
                        onClick={() =>
                          onInsertElement(
                            createSectionHeaderBannerElement(viewportCenter, theme),
                            'Section Header Banner'
                          )
                        }
                        className={tileBaseClass}
                      >
                        <WorkshopKitSvg kind="banner" />
                        <span className="text-[10px] font-medium truncate max-w-full">Banner</span>
                      </button>

                      <button
                        type="button"
                        data-testid="kit-kanban-column"
                        title="Insert Single Column Frame"
                        onClick={() =>
                          onInsertElement(
                            createKanbanColumnElement(viewportCenter, theme, 'Column Header'),
                            'Column Frame'
                          )
                        }
                        className={tileBaseClass}
                      >
                        <WorkshopKitSvg kind="column" />
                        <span className="text-[10px] font-medium truncate max-w-full">Column</span>
                      </button>
                    </div>

                    <div className="pt-2 border-t border-[var(--velum-border)]">
                      <span className="text-[10px] uppercase font-semibold tracking-[0.06em] text-[var(--velum-ink-muted)] block mb-1.5">
                        Reaction Stamps
                      </span>
                      <div className="grid grid-cols-5 gap-1.5">
                        {WORKSHOP_REACTION_STAMPS.map((stamp) => (
                          <button
                            key={stamp}
                            type="button"
                            data-testid={`kit-stamp-${stamp}`}
                            onClick={() =>
                              onInsertElement(
                                createReactionStickerElement(viewportCenter, stamp),
                                `Stamp ${stamp}`
                              )
                            }
                            title={`Insert ${stamp} Reaction Stamp`}
                            className="h-8 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/40 flex items-center justify-center text-[15px] cursor-pointer transition-colors"
                          >
                            {stamp}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. ARCHITECT VISUAL SVG ICON LIBRARY */}
                {workspaceMode === 'pro' && (
                  <div data-testid="architect-library-catalog" className="space-y-3">
                    {/* C4 Model Visual Icon Grid */}
                    {filteredArchC4.length > 0 && (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => toggleSection('archC4')}
                          className="w-full flex items-center justify-between px-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <span className="flex items-center gap-1">
                            <IconChevronDown
                              size={11}
                              className={`transition-transform ${openSections.archC4 ? '' : '-rotate-90'}`}
                            />
                            <span>C4 Model</span>
                          </span>
                          <span className="font-mono-tabular opacity-75">{filteredArchC4.length}</span>
                        </button>
                        {openSections.archC4 && (
                          <div className="grid grid-cols-3 gap-1.5">
                            {filteredArchC4.map((spec) => (
                              <button
                                key={spec.id}
                                type="button"
                                data-testid={`kit-arch-${spec.id}`}
                                title={`${spec.label} — ${spec.subtitle}`}
                                onClick={() =>
                                  onInsertElement(
                                    createArchitectStencilElement(spec.id, viewportCenter, theme),
                                    spec.label
                                  )
                                }
                                className={tileBaseClass}
                              >
                                <ArchServiceSvg iconKey={spec.iconKey} id={spec.id} />
                                <span className="text-[10px] font-medium text-[var(--velum-ink)] truncate max-w-full leading-tight">
                                  {SHORT_ARCH_LABELS[spec.id] || spec.label}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Cloud & Infra Visual SVG Icon Grid */}
                    {filteredArchCloud.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
                        <button
                          type="button"
                          onClick={() => toggleSection('archCloud')}
                          className="w-full flex items-center justify-between px-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <span className="flex items-center gap-1">
                            <IconChevronDown
                              size={11}
                              className={`transition-transform ${openSections.archCloud ? '' : '-rotate-90'}`}
                            />
                            <span>Cloud &amp; Infra</span>
                          </span>
                          <span className="font-mono-tabular opacity-75">{filteredArchCloud.length}</span>
                        </button>
                        {openSections.archCloud && (
                          <div className="grid grid-cols-3 gap-1.5">
                            {filteredArchCloud.map((spec) => (
                              <button
                                key={spec.id}
                                type="button"
                                data-testid={`kit-arch-${spec.id}`}
                                title={`${spec.label} — ${spec.subtitle}`}
                                onClick={() =>
                                  onInsertElement(
                                    createArchitectStencilElement(spec.id, viewportCenter, theme),
                                    spec.label
                                  )
                                }
                                className={tileBaseClass}
                              >
                                <ArchServiceSvg iconKey={spec.iconKey} id={spec.id} />
                                <span className="text-[10px] font-medium text-[var(--velum-ink)] truncate max-w-full leading-tight">
                                  {SHORT_ARCH_LABELS[spec.id] || spec.label}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Database ERD & Legend */}
                    {showArchErdSection && (
                      <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
                        <div className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          Database ERD &amp; Legend
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            data-testid="kit-erd-table"
                            title="Insert Interactive Editable ERD Table (double-click to edit PK/FK columns)"
                            onClick={() =>
                              onInsertElement(
                                createErdTableElement(viewportCenter, theme),
                                'Editable ERD Table'
                              )
                            }
                            className="flex flex-col items-center justify-center gap-1 py-2 px-1.5 rounded-[8px] border border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)]/35 hover:border-[var(--velum-accent)] text-[var(--velum-ink)] cursor-pointer transition-colors"
                          >
                            <svg className="w-6 h-6 text-[var(--velum-accent)]" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="4" y="4.5" width="20" height="19" rx="2" />
                              <path d="M4 10h20M11 10v13.5M4 15h20M4 19.5h20" />
                            </svg>
                            <span className="text-[10.5px] font-semibold truncate max-w-full">ERD Table</span>
                          </button>

                          <button
                            type="button"
                            data-testid="kit-arch-legend"
                            title="Auto-generate color-coded Diagram Legend"
                            onClick={() =>
                              onInsertElement(
                                createArchitectureLegendElement(existingElements, viewportCenter, theme),
                                'Diagram Legend'
                              )
                            }
                            className={tileBaseClass}
                          >
                            <svg className="w-6 h-6" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="4" y="5" width="20" height="18" rx="2" />
                              <circle cx="8.5" cy="10.5" r="1.5" fill="currentColor" />
                              <path d="M12.5 10.5h7.5" />
                              <circle cx="8.5" cy="15" r="1.5" fill="currentColor" />
                              <path d="M12.5 15h7.5" />
                              <circle cx="8.5" cy="19.5" r="1.5" fill="currentColor" />
                              <path d="M12.5 19.5h5.5" />
                            </svg>
                            <span className="text-[10.5px] font-medium truncate max-w-full">Legend</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Protocol / SLA Pills */}
                    {filteredArchPills.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
                        <div className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          Protocol &amp; SLA Tags
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {filteredArchPills.map((pill) => {
                            const col = theme === 'dark' ? pill.darkColor : pill.color;
                            return (
                              <button
                                key={pill.id}
                                type="button"
                                data-testid={`kit-protocol-${pill.id}`}
                                onClick={() =>
                                  onInsertElement(
                                    createSlaMetricPillElement(viewportCenter, theme, pill.label),
                                    `${pill.label} Pill`
                                  )
                                }
                                className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] font-mono text-[10px] font-semibold transition-colors cursor-pointer"
                                style={{ color: col }}
                              >
                                {pill.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* STAKEHOLDER STATUS BADGES (All Modes) */}
          {filteredStatusBadges.length > 0 && (
            <section data-testid="library-status-badges-section" className="pt-2 border-t border-[var(--velum-border)]">
              <button
                type="button"
                onClick={() => toggleSection('statusBadges')}
                className="w-full flex items-center justify-between px-0.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                <span className="flex items-center gap-1">
                  <IconChevronDown
                    size={12}
                    className={`transition-transform ${openSections.statusBadges ? '' : '-rotate-90'}`}
                  />
                  <span>Status Badges</span>
                </span>
                <span className="font-mono-tabular opacity-70">{filteredStatusBadges.length}</span>
              </button>
              {openSections.statusBadges && (
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  {filteredStatusBadges.map((badge) => (
                    <button
                      key={badge.id}
                      type="button"
                      data-testid={`kit-status-${badge.id}`}
                      onClick={() =>
                        onInsertElement(
                          createStatusBadgeElement(viewportCenter, theme, badge.id),
                          `${badge.label} Badge`
                        )
                      }
                      className="h-7.5 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: badge.dotColor }}
                      />
                      <span className="truncate">{badge.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* BASIC & FLOWCHART SHAPES (3-Col Visual SVG Grid) */}
          {filteredBasic.length > 0 && (
            <section className="pt-2 border-t border-[var(--velum-border)]">
              <button
                type="button"
                onClick={() => toggleSection('basic')}
                className="w-full flex items-center justify-between px-0.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                <span className="flex items-center gap-1">
                  <IconChevronDown
                    size={12}
                    className={`transition-transform ${openSections.basic ? '' : '-rotate-90'}`}
                  />
                  <span>Basic Shapes</span>
                </span>
                <span className="font-mono-tabular tabular-nums opacity-70">{filteredBasic.length}</span>
              </button>
              {openSections.basic && (
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {filteredBasic.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      draggable
                      data-testid={`library-basic-${item.id}`}
                      onDragStart={(e) => startDrag(e, { kind: 'basic', id: item.id })}
                      onClick={() => handleInsertBasic(item)}
                      title={`Click or drag to add ${item.label}`}
                      className={tileBaseClass}
                    >
                      <BasicShapeGlyph item={item} />
                      <span className="text-[10px] font-medium truncate max-w-full leading-tight">
                        {SHORT_BASIC_LABELS[item.id] || item.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* CONNECTORS (Visual SVG Tiles) */}
          {filteredConnectors.length > 0 && (
            <section className="pt-2 border-t border-[var(--velum-border)]">
              <button
                type="button"
                onClick={() => toggleSection('connectors')}
                className="w-full flex items-center justify-between px-0.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                <span className="flex items-center gap-1">
                  <IconChevronDown
                    size={12}
                    className={`transition-transform ${openSections.connectors ? '' : '-rotate-90'}`}
                  />
                  <span>Connectors</span>
                </span>
                <span className="font-mono-tabular tabular-nums opacity-70">
                  {filteredConnectors.length}
                </span>
              </button>
              {openSections.connectors && (
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {filteredConnectors.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      draggable
                      data-testid={`library-conn-${item.id}`}
                      onDragStart={(e) => startDrag(e, { kind: 'connector', id: item.id })}
                      onClick={() => handleInsertConnector(item)}
                      title={`${item.label} — ${item.subtitle}`}
                      className={tileBaseClass}
                    >
                      <ConnectorGlyph item={item} />
                      <span className="text-[10px] font-medium truncate max-w-full leading-tight">
                        {item.label.split(' ')[0]}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* SCRATCHPAD */}
          <section className="pt-2 border-t border-[var(--velum-border)]">
            <div className="flex items-center justify-between px-0.5 py-1">
              <button
                type="button"
                onClick={() => toggleSection('scratchpad')}
                className="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                <IconChevronDown
                  size={12}
                  className={`transition-transform ${openSections.scratchpad ? '' : '-rotate-90'}`}
                />
                <span>Saved Snippets</span>
                <span className="font-mono-tabular tabular-nums opacity-70">
                  ({filteredScratchpad.length})
                </span>
              </button>
              {selectedElements.length === 1 && (
                <button
                  type="button"
                  data-testid="pin-to-scratchpad-btn"
                  onClick={onPinSelectedToScratchpad}
                  title="Pin selected shape to Saved Snippets"
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] text-[10.5px] font-semibold transition-colors cursor-pointer"
                >
                  <IconPlus size={11} />
                  <span>Pin</span>
                </button>
              )}
            </div>

            {openSections.scratchpad && (
              <div className="mt-1">
                {filteredScratchpad.length === 0 ? (
                  <div className="px-2.5 py-2 rounded-[8px] border border-dashed border-[var(--velum-border-strong)] text-[11px] text-[var(--velum-ink-muted)] text-center leading-relaxed">
                    Select any node and click <strong>Pin</strong> to save reusable blocks.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    {filteredScratchpad.map((item) => (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={(e) => startDrag(e, { kind: 'scratchpad', id: item.id })}
                        className="group relative flex items-center gap-1.5 px-2 py-1.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] transition-colors cursor-grab active:cursor-grabbing"
                      >
                        <button
                          type="button"
                          onClick={() => onInsertScratchpadItem(item)}
                          className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-[4px] shrink-0 border"
                            style={{
                              backgroundColor:
                                item.element.backgroundColor === 'transparent'
                                  ? 'transparent'
                                  : item.element.backgroundColor,
                              borderColor: item.element.strokeColor,
                            }}
                          />
                          <span className="text-[11px] font-medium truncate">{item.label}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveScratchpadItem(item.id)}
                          aria-label={`Remove ${item.label}`}
                          className="opacity-0 group-hover:opacity-100 w-4 h-4 rounded flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] transition-opacity cursor-pointer"
                        >
                          <IconClose size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {filteredC4.length > 0 && (
            <section className="pt-2 border-t border-[var(--velum-border)]">
              <div className="grid grid-cols-3 gap-1.5">
                {filteredC4.map((item) => {
                  const preset = getQuickStylePreset(item.presetId);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      draggable
                      data-testid={`library-c4-${item.id}`}
                      onDragStart={(e) => startDrag(e, { kind: 'c4', id: item.id })}
                      onClick={() => handleInsertC4(item)}
                      title={`Click or drag to place ${item.title} (${item.subtitle})`}
                      className={tileBaseClass}
                    >
                      <span
                        className="w-7 h-7 rounded-[8px] flex items-center justify-center text-white"
                        style={{ backgroundColor: preset.stroke }}
                      >
                        <IconSpark size={13} />
                      </span>
                      <span className="text-[10px] font-medium truncate max-w-full">{item.title}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {filteredBasic.length === 0 &&
            filteredConnectors.length === 0 &&
            filteredC4.length === 0 &&
            filteredArchC4.length === 0 &&
            filteredArchCloud.length === 0 &&
            filteredArchPills.length === 0 &&
            filteredStatusBadges.length === 0 &&
            !showArchErdSection &&
            filteredScratchpad.length === 0 && (
              <div className="py-8 text-center text-[12px] text-[var(--velum-ink-muted)]">
                No matching assets for &ldquo;{query}&rdquo;
              </div>
            )}
        </div>
      )}

      {/* Minimal Footer */}
      <div className="px-3 py-1.5 border-t border-[var(--velum-border)] text-[10.5px] text-[var(--velum-ink-muted)] flex items-center justify-between shrink-0">
        <span>{isSketch ? 'Tab: branch · Enter: sibling' : 'Click or drag onto canvas'}</span>
        <span className="font-mono-tabular opacity-80">⇧L</span>
      </div>
    </aside>
  );
}
