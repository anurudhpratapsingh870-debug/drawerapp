import { Instrument } from '../icons/Instrument';
import { ToolFold } from '../ui/ToolFold';
import React, { useState, useEffect, useMemo } from 'react';
import {
  LayoutGrid,
  MessageSquare,
  Sparkles,
  Smile,
  Table2,
} from 'lucide-react';
import {
  AtIconArrow,
  AtIconFrame,
  AtIconInsert,
  AtIconPen,
  AtIconSelect,
  AtIconShape,
  AtIconSticky,
  AtIconText,
} from '../canvas-objects/TactileToolIcons';
import { AtelierObjectBoardLayer } from '../canvas-objects/AtelierObjectBoardLayer';
import { CanvasAiPopover } from '../canvas-objects/CanvasAiPopover';
import { authorizedFetch } from '../../services/clientAuth';
import {
  DockGlyphEraser,
  DockGlyphLayout,
  DockGlyphTable,
} from '../studio/TactileCanvasDock';
import {
  ElementType,
  ExcalidrawElement,
  ScenePage,
  SketchBrushStyle,
} from '../../types/excalidraw';
import {
  WORKSHOP_REACTION_STAMPS,
  WORKSHOP_STICKY_PALETTE,
  createChecklistCardElement,
  createKanbanBoard3Col,
  createPrioritizationMatrix2x2,
  createReactionStickerElement,
  createSectionHeaderBannerElement,
  createSmartStickyElement,
  createSwimlaneContainerElement,
  createUserJourneyCardElement,
} from '../../utils/workspaceModeEngine';
import {
  WORKSHOP_SHAPE_LIBRARY,
  WorkshopShapeCategory,
  WorkshopShapeSpec,
  createCodeBlockElement,
  createFaceStampElement,
  createLivePollElement,
  createMediaCardElement,
  createMindMapStarterTree,
  createProjectTrackerElement,
  createWorkshopShapeElement,
  createWashiTapeElement,
  parseTextOutlineToMindMap,
} from '../../utils/workshopProEngine';
import {
  createEmpathyMapElements,
  createIcebreakerPromptElement,
} from '../../utils/workshopPhase1Engine';
import {
  createInteractiveKanbanBoard,
  createInteractiveTimelineElement,
} from '../../utils/workshopPhase2Engine';
import { CANVAS_TEMPLATES, CanvasTemplateId } from '../../utils/canvasTemplates';
import { BulkStickyModal } from '../workshop/BulkStickyModal';
import { MagicSortPopover } from '../workshop/MagicSortPopover';
import {
  ICEBREAKER_PROMPTS,
  createWorkshopDocElement,
  createAlignmentScaleElement,
  createIcebreakerCardElement,
  createIcebreakerWithReplySpaces,
} from '../../utils/huddleEngine';
import {
  IconArrow,
  IconArrowRight,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconClose,
  IconComment,
  IconCopy,
  IconEditPencil,
  IconEraser,
  IconExpand,
  IconFlowGraph,
  IconHistory,
  IconLaser,
  IconLayers,
  IconMinus,
  IconPen,
  IconPlus,
  IconRect,
  IconSearch,
  IconSection,
  IconSelect,
  IconSpark,
  IconStamp,
  IconSticky,
  IconText,
  IconTidyGrid,
  IconTrash,
  EditorialStampId,
  VelumEditorialStampSVG,
} from '../icons/VelumIcons';
import { WorkshopWidgetGlyph } from './ShellAssetGlyphs';

const WORKSHOP_EDITORIAL_STAMPS: Record<
  (typeof WORKSHOP_REACTION_STAMPS)[number],
  { id: EditorialStampId; label: string }
> = {
  '🔥': { id: 'ship-it', label: 'Ship It' },
  '💡': { id: 'spark', label: 'Idea Spark' },
  '❤️': { id: 'review', label: 'Highlight' },
  '👍': { id: 'approved', label: 'Approved' },
  '🎯': { id: 'pin', label: 'Target Pin' },
};

type WorkshopFlyoutId =
  | 'templates'
  | 'sticky'
  | 'shapes'
  | 'draw'
  | 'widgets'
  | 'stickers'
  | 'pages'
  | null;

export interface WorkshopBoardShellProps {
  theme: 'light' | 'dark';
  tool: ElementType;
  onSelectTool: (tool: ElementType) => void;
  sketchBrushStyle?: SketchBrushStyle;
  onSelectBrushStyle?: (brush: SketchBrushStyle) => void;
  strokeWidth?: number;
  onChangeStrokeWidth?: (width: number) => void;
  strokeColor?: string;
  onChangeStrokeColor?: (color: string) => void;
  armedStamp: string | null;
  onSelectStamp: (emoji: string | null) => void;
  externalStickyFlyoutTick?: number;
  // Insertion
  viewportCenter: { x: number; y: number };
  currentUserName?: string;
  onInsertElement: (el: ExcalidrawElement, label?: string) => void;
  onInsertElements: (els: ExcalidrawElement[], label?: string) => void;
  onInsertRichTable?: () => void;
  onConvertStickiesToTable?: () => void;
  onConvertTableToStickies?: () => void;
  onOpenEstimationModal?: (tab?: 'poker' | 'rice') => void;
  onOpenWorkshopAiAssist?: (preset?: string) => void;
  onApplyTemplate: (templateId: CanvasTemplateId) => void;
  onLoadSampleBoard: () => void;
  // Pages CRUD & Navigation
  pages: ScenePage[];
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onRenamePage?: (pageId: string, name: string) => void;
  onDuplicatePage?: (pageId: string) => void;
  onDeletePage?: (pageId: string) => void;
  onReorderPage?: (pageId: string, direction: 'up' | 'down') => void;
  onAddPageDivider?: () => void;
  onCopyPageLink?: (pageId: string) => void;
  onOpenHistory: () => void;
  zoomPct: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitCanvas: () => void;
  showMinimap: boolean;
  onToggleMinimap: () => void;
  onAutoClusterByColor: () => void;
  onClusterByTheme?: () => void;
  onTidyGrid: () => void;
  onTriggerEmoteBurst?: (emoji: string) => void;
  onTriggerHighFive?: () => void;
  onToggleCursorChat?: () => void;
  cursorChatActive?: boolean;
  onInsertStickyPaletteItem?: (colorId: typeof WORKSHOP_STICKY_PALETTE[number]['id']) => void;
  onSummarizeBoard?: () => void;
  allPageElements?: ExcalidrawElement[];
  selectedElements?: ExcalidrawElement[];
  onApplyMagicSort?: (updatedStickies: ExcalidrawElement[], headers: ExcalidrawElement[]) => void;
  showStickyAuthors?: boolean;
  onToggleShowStickyAuthors?: () => void;
  onJumpToFrame?: (frame: ExcalidrawElement) => void;
  externalBulkStickyTick?: number;
  externalStickersFlyoutTick?: number;
  zenMode?: boolean;
  children: React.ReactNode;
}

const WORKSHOP_TEMPLATE_IDS: CanvasTemplateId[] = [
  'workshop-sprint-retro',
  'workshop-impact-effort',
  'workshop-customer-journey',
  'workshop-brainstorm-voting',
];

const DRAW_COLORS = [
  '#1F2937',
  '#4F46E5',
  '#059669',
  '#E11D48',
  '#D97706',
  '#7C3AED',
];

function WorkshopShapeMiniIcon({ spec }: { spec: WorkshopShapeSpec }) {
  const v = spec.shapeVariant || spec.type;
  return (
    <svg
      className="w-6 h-6 shrink-0"
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {v === 'ellipse' ? (
        <ellipse cx="14" cy="14" rx="9.5" ry="7" />
      ) : v === 'diamond' ? (
        <polygon points="14,4 24,14 14,24 4,14" />
      ) : v === 'triangle' ? (
        <polygon points="14,5 24,22 4,22" />
      ) : v === 'hexagon' ? (
        <polygon points="8,6 20,6 24,14 20,22 8,22 4,14" />
      ) : v === 'pentagon' ? (
        <polygon points="14,4 23.5,11 20,23 8,23 4.5,11" />
      ) : v === 'octagon' ? (
        <polygon points="10,4.5 18,4.5 23.5,10 23.5,18 18,23.5 10,23.5 4.5,18 4.5,10" />
      ) : v === 'star' ? (
        <polygon points="14,4 16.9,10.2 23.5,11 18.6,15.5 19.9,22.2 14,18.9 8.1,22.2 9.4,15.5 4.5,11 11.1,10.2" />
      ) : v === 'chevron' ? (
        <polygon points="4,7 19,7 24,14 19,21 4,21 9,14" />
      ) : v === 'plus-cross' ? (
        <polygon points="11,5 17,5 17,11 23,11 23,17 17,17 17,23 11,23 11,17 5,17 5,11 11,11" />
      ) : v === 'speech-bubble' ? (
        <path d="M5 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-7l-4.5 4v-4H8a3 3 0 0 1-3-3V7z" />
      ) : v === 'callout-arrow' ? (
        <polygon points="4,10 16,10 16,6 24,14 16,22 16,18 4,18" />
      ) : v === 'cylinder' ? (
        <>
          <ellipse cx="14" cy="8" rx="8" ry="3" />
          <path d="M6 8v11c0 1.7 3.6 3 8 3s8-1.3 8-3V8" />
        </>
      ) : v === 'cloud' ? (
        <path d="M8.5 20h11a3.8 3.8 0 0 0 .6-7.5 5 5 0 0 0-9.6-1.5A3.8 3.8 0 0 0 8.5 20z" />
      ) : v === 'shield' ? (
        <path d="M14 4l8 3v6.5c0 4.8-3.4 8.3-8 10.2-4.6-1.9-8-5.4-8-10.2V7l8-3z" />
      ) : (
        <rect
          x="4.5"
          y="7"
          width="19"
          height="14"
          rx={spec.id === 'rounded-pill' ? 7 : 3}
        />
      )}
    </svg>
  );
}

export function WorkshopBoardShell({
  theme,
  tool,
  onSelectTool,
  sketchBrushStyle = 'fineliner',
  onSelectBrushStyle,
  strokeWidth = 2,
  onChangeStrokeWidth,
  strokeColor = '#1F2937',
  onChangeStrokeColor,
  armedStamp,
  onSelectStamp,
  externalStickyFlyoutTick = 0,
  viewportCenter,
  currentUserName = 'Facilitator',
  onInsertElement,
  onInsertElements,
  onInsertRichTable,
  onConvertStickiesToTable,
  onConvertTableToStickies,
  onOpenEstimationModal,
  onOpenWorkshopAiAssist,
  onApplyTemplate,
  onLoadSampleBoard,
  pages,
  activePageId,
  onSelectPage,
  onAddPage,
  onRenamePage,
  onDuplicatePage,
  onDeletePage,
  onReorderPage,
  onAddPageDivider,
  onCopyPageLink,
  onOpenHistory,
  zoomPct,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitCanvas,
  showMinimap,
  onToggleMinimap,
  onAutoClusterByColor,
  onClusterByTheme,
  onTidyGrid,
  onTriggerEmoteBurst,
  onTriggerHighFive,
  onToggleCursorChat,
  cursorChatActive = false,
  onInsertStickyPaletteItem,
  onSummarizeBoard,
  allPageElements = [],
  selectedElements = [],
  onApplyMagicSort,
  showStickyAuthors = true,
  onToggleShowStickyAuthors,
  onJumpToFrame,
  externalBulkStickyTick = 0,
  externalStickersFlyoutTick = 0,
  zenMode = false,
  children,
}: WorkshopBoardShellProps) {
  const [activeFlyout, setActiveFlyout] = useState<WorkshopFlyoutId>(null);
  const [showcaseOpen, setShowcaseOpen] = useState(false);
  const [aiPopoverOpen, setAiPopoverOpen] = useState(false);
  const [bulkStickyModalOpen, setBulkStickyModalOpen] = useState(false);
  const [magicSortPopoverOpen, setMagicSortPopoverOpen] = useState(false);
  const [framesSidebarOpen, setFramesSidebarOpen] = useState(false);
  const [dockTooltip, setDockTooltip] = useState<{ label: string; shortcut?: string; topPx: number; leftPx: number } | null>(null);
  const dockTooltipTimerRef = React.useRef<number | null>(null);
  const [shapeCategory, setShapeCategory] = useState<WorkshopShapeCategory>('Basic');
  const [shapeSearch, setShapeSearch] = useState('');
  const [outlineModalOpen, setOutlineModalOpen] = useState(false);
  const [icebreakerModalOpen, setIcebreakerModalOpen] = useState(false);
  const [selectedIcebreakerIdx, setSelectedIcebreakerIdx] = useState(0);
  const [icebreakerReplyCount, setIcebreakerReplyCount] = useState(3);
  const [customIcebreakerPrompt, setCustomIcebreakerPrompt] = useState('');
  const [outlineText, setOutlineText] = useState(
    'Product Launch Plan\n  Research & Discovery\n    User Interviews\n    Competitor Audit\n  Build & QA\n    Core Prototype\n    Beta Telemetry'
  );
  const [renamingPageId, setRenamingPageId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const showDelayedDockTooltip = (
    el: HTMLElement,
    label: string,
    shortcut?: string
  ) => {
    if (dockTooltipTimerRef.current) {
      window.clearTimeout(dockTooltipTimerRef.current);
    }
    const shellRect = el.closest('[data-testid="workshop-board-shell"]')?.getBoundingClientRect();
    const btnRect = el.getBoundingClientRect();
    const topPx = shellRect ? Math.round(btnRect.top - shellRect.top + btnRect.height / 2) : 240;
    dockTooltipTimerRef.current = window.setTimeout(() => {
      setDockTooltip({ label, shortcut, topPx, leftPx: btnRect.left - (shellRect?.left ?? 0) + btnRect.width / 2 });
    }, 350);
  };

  const hideDockTooltip = () => {
    if (dockTooltipTimerRef.current) {
      window.clearTimeout(dockTooltipTimerRef.current);
      dockTooltipTimerRef.current = null;
    }
    setDockTooltip(null);
  };

  useEffect(() => {
    return () => {
      if (dockTooltipTimerRef.current) window.clearTimeout(dockTooltipTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (externalStickyFlyoutTick > 0) {
      setActiveFlyout('sticky');
      onSelectTool('sticky');
    }
  }, [externalStickyFlyoutTick]);

  useEffect(() => {
    if (externalBulkStickyTick > 0) {
      setActiveFlyout(null);
      setBulkStickyModalOpen(true);
    }
  }, [externalBulkStickyTick]);

  useEffect(() => {
    if (externalStickersFlyoutTick > 0) {
      setActiveFlyout('stickers');
    }
  }, [externalStickersFlyoutTick]);

  useEffect(() => {
    const closeAll = () => {
      setActiveFlyout(null);
      setFramesSidebarOpen(false);
    };
    window.addEventListener('velum-close-all-transient', closeAll);
    return () => window.removeEventListener('velum-close-all-transient', closeAll);
  }, []);

  useEffect(() => {
    if (!activeFlyout && !framesSidebarOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveFlyout(null);
        setFramesSidebarOpen(false);
      }
    };
    const onOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-workshop-flyout-zone="true"]')) return;
      setActiveFlyout(null);
      setFramesSidebarOpen(false);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onOutsidePointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onOutsidePointerDown, true);
    };
  }, [activeFlyout, framesSidebarOpen]);

  const toggleFlyout = (id: WorkshopFlyoutId) => {
    setDockTooltip(null);
    setActiveFlyout((prev) => (prev === id ? null : id));
  };

  const workshopFrames = useMemo(
    () =>
      (allPageElements || [])
        .filter((el) => !el.isDeleted && el.type === 'frame')
        .sort((a, b) => (a.slideOrder ?? 999) - (b.slideOrder ?? 999)),
    [allPageElements]
  );

  const workshopTemplates = CANVAS_TEMPLATES.filter((t) =>
    WORKSHOP_TEMPLATE_IDS.includes(t.id)
  );

  const filteredShapes = useMemo(() => {
    const q = shapeSearch.trim().toLowerCase();
    if (q) {
      return WORKSHOP_SHAPE_LIBRARY.filter(
        (s) =>
          s.label.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.keywords.toLowerCase().includes(q)
      );
    }
    return WORKSHOP_SHAPE_LIBRARY.filter((s) => s.category === shapeCategory);
  }, [shapeCategory, shapeSearch]);

  const activePage = pages.find((p) => p.id === activePageId) || pages[0];
  const isDrawingToolActive =
    tool === 'freedraw' || tool === 'highlighter' || tool === 'laser' || tool === 'eraser';

  return (
    <div
      data-testid="workshop-board-shell"
      className="workshop-calm-studio calque-atelier flex-1 min-h-0 w-full relative overflow-hidden bg-[var(--at-canvas)]"
    >
      {/* FULL-BLEED OPEN COLLABORATIVE CANVAS */}
      <div className="relative w-full h-full overflow-hidden">
        {children}

        {/* The dock moves to the bottom when the board has room for all tools. */}
        {!zenMode && (
          <div
            role="toolbar"
            aria-label="Workshop Creation Dock"
            data-testid="workshop-left-dock"
            data-workshop-flyout-zone="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="at-island hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-30 w-[48px] max-h-[calc(100dvh-136px)] overflow-y-auto no-scrollbar p-1.5 flex-col items-center gap-0.5 select-none"
          >
            <ToolFold label="Huddle tools" onFold={()=>{setActiveFlyout(null);hideDockTooltip()}}/>
            {/* 1. Select (V) */}
            <button
              type="button"
              data-testid="workshop-tool-selection"
              data-active={tool === 'selection' && !activeFlyout ? 'true' : 'false'}
              title="Select (V)"
              aria-label="Select"
              onMouseEnter={(e) => showDelayedDockTooltip(e.currentTarget, 'Select', 'V')}
              onMouseLeave={hideDockTooltip}
              onClick={() => {
                hideDockTooltip();
                setActiveFlyout(null);
                onSelectStamp(null);
                onSelectTool('selection');
              }}
              className="at-btn-tool at-focus-ring relative w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <Instrument name="selection" fallback={<AtIconSelect className="w-6 h-6" />} />
            </button>

            {/* 2. Text (T) */}
            <button
              type="button"
              data-testid="workshop-tool-text"
              data-active={tool === 'text' ? 'true' : 'false'}
              title="Text (T)"
              aria-label="Text"
              onMouseEnter={(e) => showDelayedDockTooltip(e.currentTarget, 'Text', 'T')}
              onMouseLeave={hideDockTooltip}
              onClick={() => {
                hideDockTooltip();
                setActiveFlyout(null);
                onSelectTool('text');
              }}
              className="at-btn-tool at-focus-ring w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <AtIconText className="w-6 h-6" />
            </button>

            {/* 3. Sticky Note (S / N) */}
            <button
              type="button"
              data-testid="workshop-tool-sticky"
              data-active={activeFlyout === 'sticky' || tool === 'sticky' ? 'true' : 'false'}
              title="Sticky Note (S / N) — Shift+S for Bulk Add"
              aria-label="Sticky Note (S or N)"
              onMouseEnter={(e) => showDelayedDockTooltip(e.currentTarget, 'Sticky Note', 'S')}
              onMouseLeave={hideDockTooltip}
              onClick={() => {
                hideDockTooltip();
                if (activeFlyout !== 'sticky') {
                  onSelectTool('sticky');
                }
                toggleFlyout('sticky');
              }}
              className="at-btn-tool at-focus-ring relative w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <Instrument name="sticky" fallback={<AtIconSticky className="w-6 h-6" />} />
            </button>

            {/* 4. Shapes (R) */}
            <button
              type="button"
              data-testid="workshop-tool-shapes"
              data-active={activeFlyout === 'shapes' || tool === 'rectangle' ? 'true' : 'false'}
              title="Shapes & Cloud Library (R)"
              aria-label="Shapes"
              onMouseEnter={(e) => showDelayedDockTooltip(e.currentTarget, 'Shapes', 'R')}
              onMouseLeave={hideDockTooltip}
              onClick={() => toggleFlyout('shapes')}
              className="at-btn-tool at-focus-ring w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <Instrument name="shapes" fallback={<AtIconShape className="w-6 h-6" />} />
            </button>

            {/* 5. Connector (A) */}
            <button
              type="button"
              data-testid="workshop-tool-arrow"
              data-active={tool === 'arrow' ? 'true' : 'false'}
              title="Connector (A)"
              aria-label="Connector"
              onMouseEnter={(e) => showDelayedDockTooltip(e.currentTarget, 'Connector', 'A')}
              onMouseLeave={hideDockTooltip}
              onClick={() => {
                hideDockTooltip();
                setActiveFlyout(null);
                onSelectTool('arrow');
              }}
              className="at-btn-tool at-focus-ring w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <Instrument name="arrow" fallback={<AtIconArrow className="w-6 h-6" />} />
            </button>

            {/* 6. Pen / Draw (P) */}
            <button
              type="button"
              data-testid="workshop-tool-freedraw"
              data-active={activeFlyout === 'draw' || isDrawingToolActive ? 'true' : 'false'}
              title="Pen, Highlighter, Washi Tape & Eraser (P)"
              aria-label="Pen and Draw"
              onMouseEnter={(e) => showDelayedDockTooltip(e.currentTarget, 'Pen & Draw', 'P')}
              onMouseLeave={hideDockTooltip}
              onClick={() => {
                hideDockTooltip();
                if (!isDrawingToolActive) {
                  onSelectTool('freedraw');
                }
                toggleFlyout('draw');
              }}
              className="at-btn-tool at-focus-ring w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer"
            >
              {tool === 'eraser' ? (
                <DockGlyphEraser className="w-5 h-5" />
              ) : tool === 'laser' ? (
                <IconLaser className="w-[18px] h-[18px] text-[var(--at-danger)]" />
              ) : (
                <Instrument name="freedraw" fallback={<AtIconPen className="w-6 h-6" />} />
              )}
            </button>

            {/* 7. Section Frame (F) */}
            <button
              type="button"
              data-testid="workshop-tool-frame"
              data-active={tool === 'frame' ? 'true' : 'false'}
              title="Section Container (F / ⇧F to wrap selection)"
              aria-label="Section Container"
              onMouseEnter={(e) => showDelayedDockTooltip(e.currentTarget, 'Section Frame', 'F')}
              onMouseLeave={hideDockTooltip}
              onClick={() => {
                hideDockTooltip();
                setActiveFlyout(null);
                onSelectTool('frame');
              }}
              className="at-btn-tool at-focus-ring w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <AtIconFrame className="w-6 h-6" />
            </button>

            <div className="w-6 h-px bg-[var(--at-border)] my-1 shrink-0" aria-hidden="true" />

            {/* Templates */}
            <button
              type="button"
              data-testid="workshop-tool-templates"
              data-active={activeFlyout === 'templates' ? 'true' : 'false'}
              title="Templates & Sample Board"
              aria-label="Templates"
              onMouseEnter={(e) => showDelayedDockTooltip(e.currentTarget, 'Templates')}
              onMouseLeave={hideDockTooltip}
              onClick={() => toggleFlyout('templates')}
              className="at-btn-tool at-focus-ring w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <LayoutGrid className="w-[18px] h-[18px]" strokeWidth={1.7} />
            </button>

            {/* Widgets */}
            <button
              type="button"
              data-testid="workshop-tool-widgets"
              data-active={activeFlyout === 'widgets' ? 'true' : 'false'}
              title="Widgets, Mind Map, Poll & Table"
              aria-label="Widgets and Matrices"
              onMouseEnter={(e) => showDelayedDockTooltip(e.currentTarget, 'Widgets')}
              onMouseLeave={hideDockTooltip}
              onClick={() => toggleFlyout('widgets')}
              className="at-btn-tool at-focus-ring w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <Table2 className="w-[18px] h-[18px]" strokeWidth={1.7} />
            </button>

            {/* Stamps */}
            <button
              type="button"
              data-testid="workshop-tool-stickers"
              data-active={activeFlyout === 'stickers' || Boolean(armedStamp) || cursorChatActive ? 'true' : 'false'}
              title="Stamps, Emotes & Cursor Chat (E)"
              aria-label="Stamps, Emotes and Cursor Chat"
              onMouseEnter={(e) => showDelayedDockTooltip(e.currentTarget, 'Stamps', 'E')}
              onMouseLeave={hideDockTooltip}
              onClick={() => toggleFlyout('stickers')}
              className="at-btn-tool at-focus-ring relative w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <Smile className="w-[18px] h-[18px]" strokeWidth={1.7} />
              {armedStamp && (
                <span className="absolute -top-0.5 -right-0.5 text-[12px] leading-none bg-[var(--at-surface)] rounded-[6px] border border-[var(--at-border-strong)] px-0.5">
                  {armedStamp}
                </span>
              )}
            </button>

            {/* Comment (C) */}
            <button
              type="button"
              data-testid="workshop-tool-comment"
              data-active={tool === 'comment' ? 'true' : 'false'}
              title="Pin Comment (C)"
              aria-label="Comment"
              onMouseEnter={(e) => showDelayedDockTooltip(e.currentTarget, 'Comment', 'C')}
              onMouseLeave={hideDockTooltip}
              onClick={() => {
                hideDockTooltip();
                setActiveFlyout(null);
                onSelectTool('comment');
              }}
              className="at-btn-tool at-focus-ring w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <MessageSquare className="w-[18px] h-[18px]" strokeWidth={1.7} />
            </button>

            {/* Insert / Cards */}
            <button
              type="button"
              data-testid="workshop-tool-insert-cards"
              data-active={showcaseOpen ? 'true' : 'false'}
              title="Toggle Rich Meeting Cards View"
              aria-label="Toggle Rich Meeting Cards View"
              onMouseEnter={(e) => showDelayedDockTooltip(e.currentTarget, 'Meeting Cards')}
              onMouseLeave={hideDockTooltip}
              onClick={() => {
                hideDockTooltip();
                setActiveFlyout(null);
                setShowcaseOpen((v) => !v);
              }}
              className="at-btn-tool at-focus-ring w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <AtIconInsert className="w-6 h-6" />
            </button>

            {onOpenWorkshopAiAssist && (
              <button
                type="button"
                data-testid="workshop-tool-ai-assist"
                title="AI Assist (Preview before Apply)"
                aria-label="Workshop AI Assist"
                onMouseEnter={(e) => showDelayedDockTooltip(e.currentTarget, 'Ask AI')}
                onMouseLeave={hideDockTooltip}
                onClick={() => {
                  hideDockTooltip();
                  setActiveFlyout(null);
                  setAiPopoverOpen((v) => !v);
                }}
                className="at-btn-tool at-focus-ring w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer text-[var(--at-accent)]"
              >
                <Sparkles className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </button>
            )}
          </div>
        )}

        {/* 350ms DELAYED LEFT DOCK HOVER TOOLTIP */}
        {!zenMode && dockTooltip && !activeFlyout && (
          <div
            data-testid="workshop-dock-tooltip"
            style={{ top: dockTooltip.topPx, '--huddle-tool-x': `${dockTooltip.leftPx}px`, borderRadius: 'var(--at-r-sm)' } as React.CSSProperties}
            className="pointer-events-none fixed sm:absolute left-[68px] -translate-y-1/2 z-40 px-2.5 py-1 bg-[var(--at-ink)] text-[var(--at-on-ink)] text-[12px] font-medium shadow-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>{dockTooltip.label}</span>
            {dockTooltip.shortcut && (
              <kbd
                className="px-1.5 py-0.5 text-[12px] leading-none opacity-80 border border-white/20"
                style={{ borderRadius: '4px', fontFamily: 'var(--at-font-mono)' }}
              >
                {dockTooltip.shortcut}
              </kbd>
            )}
          </div>
        )}

        {/* FLYOUTS ANCHORED TO LEFT DOCK (left 76px) */}
        {!zenMode && activeFlyout === 'sticky' && (
          <div
            data-testid="workshop-sticky-flyout"
            data-workshop-flyout-zone="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="oc-floating-paper absolute left-[78px] top-1/2 -translate-y-1/2 z-30 w-[238px] p-3.5 rounded-[12px] space-y-3 select-none velum-animate-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
                Drop Sticky Note
              </span>
              <button
                type="button"
                aria-label="Close Sticky Picker"
                onClick={() => setActiveFlyout(null)}
                className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {WORKSHOP_STICKY_PALETTE.map((swatch) => (
                <button
                  key={swatch.id}
                  type="button"
                  data-testid={`workshop-sticky-swatch-${swatch.id}`}
                  onClick={() => {
                    if (onInsertStickyPaletteItem) {
                      onInsertStickyPaletteItem(swatch.id);
                    } else {
                      const jitter = {
                        x: viewportCenter.x + Math.round((Math.random() - 0.5) * 36),
                        y: viewportCenter.y + Math.round((Math.random() - 0.5) * 36),
                      };
                      const sticky = createSmartStickyElement(jitter, theme, {
                        colorId: swatch.id,
                        text: '',
                        authorName: currentUserName,
                      });
                      onInsertElement(sticky, `Add ${swatch.label} Sticky`);
                    }
                    setActiveFlyout(null);
                  }}
                  className="h-14 rounded-[12px] border shadow-xs flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform hover:scale-[1.04]"
                  style={{
                    backgroundColor: theme === 'dark' ? swatch.darkBg : swatch.lightBg,
                    borderColor: theme === 'dark' ? swatch.darkStroke : swatch.lightStroke,
                    color: theme === 'dark' ? swatch.darkText : swatch.lightText,
                  }}
                >
                  <span className="text-[12px] font-semibold leading-none">{swatch.label.split(' ')[0]}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              data-testid="workshop-sticky-place-tool-btn"
              onClick={() => {
                onSelectTool('sticky');
                setActiveFlyout(null);
              }}
              className="w-full h-8 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[12px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
            >
              Click anywhere on board to place
            </button>
            <div className="pt-2 border-t border-[var(--velum-border)] grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="workshop-bulk-sticky-btn"
                onClick={() => {
                  setBulkStickyModalOpen(true);
                  setActiveFlyout(null);
                }}
                className="h-7.5 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[12px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer inline-flex items-center justify-center gap-1 transition-colors"
              >
                <IconPlus className="w-3 h-3" />
                <span>Bulk Add</span>
              </button>
              <button
                type="button"
                data-testid="workshop-magic-sort-btn"
                onClick={() => {
                  setMagicSortPopoverOpen(true);
                  setActiveFlyout(null);
                }}
                className="h-7.5 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[12px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer inline-flex items-center justify-center gap-1 transition-colors"
              >
                <IconSpark className="w-3 h-3" />
                <span>Magic Sort</span>
              </button>
              <button
                type="button"
                data-testid="workshop-cluster-color-btn"
                onClick={() => {
                  onAutoClusterByColor();
                  setActiveFlyout(null);
                }}
                className="h-7.5 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[12px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
              >
                Cluster Color
              </button>
              <button
                type="button"
                data-testid="workshop-summarize-btn"
                onClick={() => {
                  if (onSummarizeBoard) {
                    onSummarizeBoard();
                  } else {
                    onTidyGrid();
                  }
                  setActiveFlyout(null);
                }}
                className="h-7.5 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[12px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer inline-flex items-center justify-center gap-1 transition-colors"
              >
                <IconSpark className="w-3 h-3" />
                <span>{onSummarizeBoard ? 'Summarize' : 'Tidy Grid'}</span>
              </button>
            </div>
          </div>
        )}

        {/* DRAW FLYOUT: Fineliner, Marker, Highlighter, Washi Tape, Laser, Eraser + Width + Ink */}
        {!zenMode && activeFlyout === 'draw' && (
          <div
            data-testid="workshop-draw-flyout"
            data-workshop-flyout-zone="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="oc-floating-paper absolute left-[78px] top-1/2 -translate-y-1/2 z-30 w-[268px] p-3.5 rounded-[12px] space-y-3 select-none velum-animate-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
                Draw, Marker &amp; Washi Tape
              </span>
              <button
                type="button"
                aria-label="Close Draw Tools"
                onClick={() => setActiveFlyout(null)}
                className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  {
                    id: 'pen',
                    label: 'Pen',
                    active: tool === 'freedraw' && sketchBrushStyle === 'fineliner',
                    onPick: () => {
                      onSelectBrushStyle?.('fineliner');
                      onSelectTool('freedraw');
                    },
                  },
                  {
                    id: 'marker',
                    label: 'Marker',
                    active: tool === 'freedraw' && sketchBrushStyle === 'marker',
                    onPick: () => {
                      onSelectBrushStyle?.('marker');
                      onSelectTool('freedraw');
                    },
                  },
                  {
                    id: 'highlighter',
                    label: 'Highlight',
                    active: tool === 'highlighter' || (tool === 'freedraw' && sketchBrushStyle === 'highlighter'),
                    onPick: () => {
                      onSelectBrushStyle?.('highlighter');
                      onSelectTool('highlighter');
                    },
                  },
                  {
                    id: 'calligraphy',
                    label: 'Brush',
                    active: tool === 'freedraw' && sketchBrushStyle === 'calligraphy',
                    onPick: () => {
                      onSelectBrushStyle?.('calligraphy');
                      onSelectTool('freedraw');
                    },
                  },
                  {
                    id: 'laser',
                    label: 'Laser',
                    active: tool === 'laser',
                    onPick: () => onSelectTool('laser'),
                  },
                  {
                    id: 'eraser',
                    label: 'Eraser',
                    active: tool === 'eraser',
                    onPick: () => onSelectTool('eraser'),
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`workshop-draw-${item.id}`}
                  onClick={item.onPick}
                  className={`h-8 px-2 rounded-[10px] border text-[12px] font-semibold cursor-pointer transition-colors ${
                    item.active
                      ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                      : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/55 text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Stroke Width */}
            {onChangeStrokeWidth && (
              <div className="space-y-1.5 pt-1.5 border-t border-[var(--velum-border)]">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Stroke Thickness
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[2, 4, 8, 14].map((w) => (
                    <button
                      key={w}
                      type="button"
                      data-testid={`workshop-stroke-width-${w}`}
                      onClick={() => onChangeStrokeWidth(w)}
                      className={`h-7 rounded-[6px] border text-[12px] font-mono-tabular font-semibold cursor-pointer transition-colors ${
                        strokeWidth === w
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {w}px
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Ink Swatches */}
            {onChangeStrokeColor && (
              <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-[var(--velum-border)]">
                {DRAW_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Ink color ${c}`}
                    onClick={() => onChangeStrokeColor(c)}
                    className={`w-7 h-7 rounded-full border cursor-pointer transition-transform hover:scale-110 ${
                      strokeColor.toLowerCase() === c.toLowerCase()
                        ? 'ring-2 ring-[var(--velum-accent)] border-white'
                        : 'border-black/15 dark:border-white/20'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            )}

            {/* Decorative Washi Tape Strip Stamps */}
            <div className="pt-1.5 border-t border-[var(--velum-border)] space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Decorative Washi Tape
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'diagonal', label: 'Diagonal Mint', bg: '#CCFBF1' },
                    { id: 'dots', label: 'Polka Peach', bg: '#FFEDD5' },
                    { id: 'grid', label: 'Grid Sky', bg: '#E0F2FE' },
                    { id: 'stars', label: 'Starry Lilac', bg: '#F3E8FF' },
                  ] as const
                ).map((tape) => (
                  <button
                    key={tape.id}
                    type="button"
                    data-testid={`workshop-washi-${tape.id}`}
                    onClick={() => {
                      onInsertElement(
                        createWashiTapeElement(viewportCenter, theme, tape.id),
                        `Add ${tape.label} Washi Tape`
                      );
                      setActiveFlyout(null);
                    }}
                    className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] text-[12px] font-semibold text-slate-800 cursor-pointer hover:ring-1 hover:ring-[var(--velum-accent)] truncate"
                    style={{ backgroundColor: tape.bg }}
                  >
                    {tape.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* WIDGETS FLYOUT: Existing 6 + Mind Map, Outline->Mindmap, Code Block, Live Poll, Tracker, Rich Table, Media, Face Stamp */}
        {!zenMode && activeFlyout === 'widgets' && (
          <div
            data-testid="workshop-widgets-flyout"
            data-workshop-flyout-zone="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="oc-floating-paper absolute left-[78px] top-1/2 -translate-y-1/2 z-30 w-[314px] p-3.5 rounded-[12px] space-y-3 select-none velum-animate-in max-h-[82dvh] overflow-y-auto velum-thin-scroll"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
                Workshop Widgets &amp; Blocks
              </span>
              <button
                type="button"
                aria-label="Close Widgets"
                onClick={() => setActiveFlyout(null)}
                className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  id: 'doc-card',
                  label: 'Doc Card',
                  run: () =>
                    onInsertElement(
                      createWorkshopDocElement(viewportCenter, 'Workshop Brief'),
                      'Insert Workshop Doc Card'
                    ),
                },
                {
                  id: 'alignment-scale',
                  label: 'Alignment Scale',
                  run: () =>
                    onInsertElements(
                      createAlignmentScaleElement(viewportCenter, 'How aligned are we on this direction?'),
                      'Insert Alignment Scale'
                    ),
                },
                {
                  id: 'bulk-stickies',
                  label: 'Bulk Stickies',
                  run: () => setBulkStickyModalOpen(true),
                },
                {
                  id: 'icebreaker-prompt-card',
                  label: 'Icebreaker Card',
                  run: () => setIcebreakerModalOpen(true),
                },
                {
                  id: 'mind-map',
                  label: 'Mind Map',
                  run: () =>
                    onInsertElements(
                      createMindMapStarterTree(viewportCenter, theme),
                      'Insert Mind Map Tree'
                    ),
                },
                {
                  id: 'outline-mindmap',
                  label: 'Text → MindMap',
                  run: () => setOutlineModalOpen(true),
                },
                {
                  id: 'live-poll',
                  label: 'Live Poll',
                  run: () =>
                    onInsertElement(
                      createLivePollElement(viewportCenter, theme),
                      'Insert Live Poll Widget'
                    ),
                },
                {
                  id: 'project-tracker',
                  label: 'Project Tracker',
                  run: () =>
                    onInsertElement(
                      createProjectTrackerElement(viewportCenter, theme),
                      'Insert Project Tracker'
                    ),
                },
                {
                  id: 'code-block',
                  label: 'Code Block',
                  run: () =>
                    onInsertElement(
                      createCodeBlockElement(viewportCenter, 'typescript'),
                      'Insert Syntax Code Block'
                    ),
                },
                {
                  id: 'rich-table',
                  label: 'Rich Table',
                  run: () => {
                    if (onInsertRichTable) {
                      onInsertRichTable();
                    }
                  },
                },
                {
                  id: 'media-card',
                  label: 'Media Clip',
                  run: () =>
                    onInsertElement(
                      createMediaCardElement(viewportCenter, theme),
                      'Insert Media Clip Card'
                    ),
                },
                {
                  id: 'face-stamp',
                  label: 'Face Stamp',
                  run: () =>
                    onInsertElement(
                      createFaceStampElement(viewportCenter, currentUserName),
                      'Insert Face Stamp'
                    ),
                },
                {
                  id: 'matrix-2x2',
                  label: '2×2 Matrix',
                  run: () =>
                    onInsertElements(
                      createPrioritizationMatrix2x2(viewportCenter, theme),
                      'Insert 2×2 Priority Matrix'
                    ),
                },
                {
                  id: 'kanban-3',
                  label: 'Kanban Board',
                  run: () =>
                    onInsertElements(
                      createInteractiveKanbanBoard(viewportCenter, theme),
                      'Insert Interactive Kanban Board'
                    ),
                },
                {
                  id: 'timeline-roadmap',
                  label: 'Roadmap Bars',
                  run: () =>
                    onInsertElement(
                      createInteractiveTimelineElement(viewportCenter, theme),
                      'Insert Interactive Roadmap'
                    ),
                },
                ...(onOpenEstimationModal
                  ? [
                      {
                        id: 'estimation-poker',
                        label: 'Poker / RICE',
                        run: () => onOpenEstimationModal('poker'),
                      },
                    ]
                  : []),
                {
                  id: 'journey',
                  label: 'Journey Card',
                  run: () =>
                    onInsertElement(
                      createUserJourneyCardElement(viewportCenter, theme, { title: 'Stage 1 · Discovery' }),
                      'Insert User Journey Card'
                    ),
                },
                {
                  id: 'swimlane',
                  label: 'Swimlanes',
                  run: () =>
                    onInsertElement(
                      createSwimlaneContainerElement(viewportCenter, theme),
                      'Insert Swimlane Container'
                    ),
                },
                {
                  id: 'action-card',
                  label: 'Action Card',
                  run: () =>
                    onInsertElement(
                      createChecklistCardElement(viewportCenter, theme),
                      'Insert Action Item Card'
                    ),
                },
                {
                  id: 'empathy-map',
                  label: 'Empathy Map',
                  run: () =>
                    onInsertElements(
                      createEmpathyMapElements(viewportCenter, theme),
                      'Insert 4-Quadrant Empathy Map'
                    ),
                },
                {
                  id: 'icebreaker',
                  label: 'Icebreaker',
                  run: () => setIcebreakerModalOpen(true),
                },
                ...(onConvertStickiesToTable
                  ? [
                      {
                        id: 'stickies-to-table',
                        label: 'Stickies → Table',
                        run: () => onConvertStickiesToTable(),
                      },
                    ]
                  : []),
                ...(onConvertTableToStickies
                  ? [
                      {
                        id: 'table-to-stickies',
                        label: 'Table → Stickies',
                        run: () => onConvertTableToStickies(),
                      },
                    ]
                  : []),
                {
                  id: 'section-banner',
                  label: 'Section Banner',
                  run: () =>
                    onInsertElement(
                      createSectionHeaderBannerElement(viewportCenter, theme, 'Phase 1 · Ideation'),
                      'Insert Section Banner'
                    ),
                },
              ].map((w) => (
                <button
                  key={w.id}
                  type="button"
                  data-testid={`workshop-widget-${w.id}`}
                  onClick={() => {
                    w.run();
                    setActiveFlyout(null);
                  }}
                  className="h-[64px] p-2 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/55 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] flex flex-col items-center justify-center gap-1.5 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer transition-colors"
                >
                  <WorkshopWidgetGlyph id={w.id} />
                  <span className="text-[12px] font-medium leading-none truncate max-w-full">{w.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {!zenMode && activeFlyout === 'templates' && (
          <div
            data-testid="workshop-templates-flyout"
            data-workshop-flyout-zone="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="oc-floating-paper absolute left-[78px] top-1/2 -translate-y-1/2 z-30 w-[284px] p-3.5 rounded-[12px] space-y-3 select-none velum-animate-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
                Workshop Templates
              </span>
              <button
                type="button"
                aria-label="Close Templates"
                onClick={() => setActiveFlyout(null)}
                className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              data-testid="workshop-load-sample-btn"
              onClick={() => {
                onLoadSampleBoard();
                setActiveFlyout(null);
              }}
              className="w-full h-8.5 px-3 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <IconLayers className="w-3.5 h-3.5" />
              <span>Load Sample Workshop Page</span>
            </button>
            <div className="space-y-1.5 max-h-[260px] overflow-y-auto velum-thin-scroll">
              {workshopTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  data-testid={`workshop-tpl-${tpl.id}`}
                  onClick={() => {
                    onApplyTemplate(tpl.id);
                    setActiveFlyout(null);
                  }}
                  className="w-full p-2.5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 text-left cursor-pointer transition-colors"
                >
                  <div className="text-[12px] font-semibold text-[var(--velum-ink)]">{tpl.title}</div>
                  <div className="text-[12px] text-[var(--velum-ink-muted)] mt-0.5 line-clamp-2">
                    {tpl.description}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* CATEGORIZED & SEARCHABLE SHAPES FLYOUT (Basic / Flowchart / Technical Cloud) */}
        {!zenMode && activeFlyout === 'shapes' && (
          <div
            data-testid="workshop-shapes-flyout"
            data-workshop-flyout-zone="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="oc-floating-paper absolute left-[78px] top-1/2 -translate-y-1/2 z-30 w-[308px] p-3.5 rounded-[12px] space-y-2.5 select-none velum-animate-in max-h-[82dvh] flex flex-col"
          >
            <div className="flex items-center justify-between shrink-0">
              <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
                Shape &amp; Diagram Library
              </span>
              <button
                type="button"
                aria-label="Close Shapes"
                onClick={() => setActiveFlyout(null)}
                className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="relative shrink-0">
              <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                data-testid="workshop-shapes-search"
                value={shapeSearch}
                onChange={(e) => setShapeSearch(e.target.value)}
                placeholder="Search 29 shapes (AWS, K8s, Diamond...)"
                className="w-full h-8 pl-8 pr-3 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/70 text-[12px] text-[var(--velum-ink)] outline-none focus:border-[var(--velum-accent)]"
              />
            </div>

            {!shapeSearch.trim() && (
              <div className="grid grid-cols-3 gap-1 p-1 rounded-[6px] bg-[var(--velum-surface-muted)] shrink-0">
                {(
                  [
                    { id: 'Basic', label: 'Basic' },
                    { id: 'Flowchart', label: 'Flowchart' },
                    { id: 'Tech Cloud', label: 'Cloud / K8s' },
                  ] as Array<{ id: WorkshopShapeCategory; label: string }>
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    data-testid={`workshop-shapes-tab-${cat.id.toLowerCase().replace(/\s+/g, '-')}`}
                    onClick={() => setShapeCategory(cat.id)}
                    className={`h-7 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-colors ${
                      shapeCategory === cat.id
                        ? 'bg-[var(--velum-surface)] text-[var(--velum-accent)] shadow-xs'
                        : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 overflow-y-auto velum-thin-scroll pr-0.5">
              {filteredShapes.map((spec) => (
                <button
                  key={spec.id}
                  type="button"
                  data-testid={`workshop-shape-item-${spec.id}`}
                  onClick={() => {
                    onInsertElement(
                      createWorkshopShapeElement(spec, viewportCenter, theme),
                      `Insert ${spec.label}`
                    );
                    setActiveFlyout(null);
                  }}
                  className="h-[62px] px-1.5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] flex flex-col items-center justify-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer transition-all"
                >
                  <WorkshopShapeMiniIcon spec={spec} />
                  <span className="text-[12px] font-medium leading-tight text-center line-clamp-1 max-w-full">
                    {spec.label}
                  </span>
                </button>
              ))}
              {filteredShapes.length === 0 && (
                <div className="col-span-3 py-6 text-center text-[12px] text-[var(--velum-ink-muted)]">
                  No matching shapes found.
                </div>
              )}
            </div>
          </div>
        )}

        {!zenMode && activeFlyout === 'stickers' && (
          <div
            data-testid="workshop-stickers-flyout"
            data-workshop-flyout-zone="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="oc-floating-paper absolute left-[78px] top-1/2 -translate-y-1/2 z-30 w-[254px] p-3.5 rounded-[12px] space-y-2.5 select-none velum-animate-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
                Stamps, Emotes &amp; Chat
              </span>
              <button
                type="button"
                aria-label="Close Stickers"
                onClick={() => setActiveFlyout(null)}
                className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] mb-1">
                Live Emote Burst
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {(['❤️', '🔥', '👏', '🎉', '🚀'] as const).map((emoji) => (
                  <button
                    key={`emote-${emoji}`}
                    type="button"
                    data-testid={`workshop-emote-${emoji}`}
                    title={`Send ${emoji} emote burst`}
                    onClick={() => onTriggerEmoteBurst?.(emoji)}
                    className="h-9 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] text-[17px] flex items-center justify-center cursor-pointer transition-transform active:scale-90 hover:scale-105"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-1 border-t border-[var(--velum-border)]">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] mb-1">
                Drop Editorial Sticker on Board
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {WORKSHOP_REACTION_STAMPS.map((emoji) => {
                  const spec = WORKSHOP_EDITORIAL_STAMPS[emoji];
                  return (
                    <button
                      key={emoji}
                      type="button"
                      data-testid={`workshop-sticker-${emoji}`}
                      title={`Drop ${spec.label} sticker`}
                      aria-label={`Drop ${spec.label} sticker`}
                      onClick={() => {
                        const sticker = createReactionStickerElement(viewportCenter, emoji);
                        onInsertElement(sticker, `Drop ${spec.label} Sticker`);
                        setActiveFlyout(null);
                      }}
                      className="h-9 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] text-[var(--velum-ink)] flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                    >
                      <VelumEditorialStampSVG stamp={spec.id} size={22} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-1 border-t border-[var(--velum-border)]">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] mb-1">
                Arm Stamp Wheel to Tag Cards
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(['👍', '❤️', '🔥', '👀', '✅', '🎉', '💡', '🎯'] as const).map((emoji) => {
                  const spec = (WORKSHOP_EDITORIAL_STAMPS as Record<string, { id: EditorialStampId; label: string }>)[emoji];
                  return (
                    <button
                      key={`arm-${emoji}`}
                      type="button"
                      data-testid={`workshop-arm-stamp-${emoji}`}
                      title={`Arm ${spec?.label || emoji} stamp`}
                      aria-label={`Arm ${spec?.label || emoji} stamp`}
                      onClick={() => {
                        onSelectStamp(armedStamp === emoji ? null : emoji);
                        setActiveFlyout(null);
                      }}
                      className={`h-8 rounded-[10px] border flex items-center justify-center text-[15px] cursor-pointer transition-colors ${
                        armedStamp === emoji
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {spec ? <VelumEditorialStampSVG stamp={spec.id} size={17} /> : <span>{emoji}</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {onToggleCursorChat && (
              <button
                type="button"
                data-testid="workshop-cursor-chat-btn"
                onClick={() => {
                  onToggleCursorChat();
                  setActiveFlyout(null);
                }}
                className={`w-full h-8.5 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] text-[12px] font-semibold text-[var(--velum-ink)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors`}
              >
                <IconStamp size={14} />
                <span>{cursorChatActive ? 'Close Cursor Chat' : 'Open Cursor Chat'}</span>
              </button>
            )}
          </div>
        )}

        {/* BOTTOM-LEFT TINY ISLAND: Frames + Rich Cards Toggle */}
        {!zenMode && (
          <div
            data-testid="workshop-bottom-left-bar"
            data-workshop-flyout-zone="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex absolute bottom-3 left-3 z-30 items-center gap-2 select-none"
          >
            <div className="relative at-island h-[38px] px-1 flex items-center gap-0.5">
              <button
                type="button"
                data-testid="workshop-frames-sidebar-btn"
                aria-expanded={framesSidebarOpen}
                onClick={() => {
                  setActiveFlyout(null);
                  setFramesSidebarOpen((v) => !v);
                }}
                className="at-btn-tool at-focus-ring h-8 px-2.5 text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer text-[var(--at-ink)]"
              >
                <IconSection className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" />
                <span className="tabular-nums">Frames ({workshopFrames.length})</span>
              </button>

              <div className="w-px h-4 bg-[var(--at-border)] mx-0.5" aria-hidden="true" />

              <button
                type="button"
                data-testid="workshop-showcase-toggle-btn"
                aria-pressed={showcaseOpen}
                data-active={showcaseOpen ? 'true' : undefined}
                onClick={() => setShowcaseOpen((v) => !v)}
                className="at-btn-tool at-focus-ring h-8 px-2.5 text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.7} />
                <span>Board Cards</span>
              </button>

              {framesSidebarOpen && (
                <div
                  data-testid="workshop-frames-outline-sidebar"
                  data-workshop-flyout-zone="true"
                  className="calque-inspector oc-floating-paper !rounded-[12px] absolute bottom-11 left-0 z-40 w-[264px] p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Sections &amp; Frames ({workshopFrames.length})
                    </span>
                    <button
                      type="button"
                      aria-label="Close Frames Outline"
                      onClick={() => setFramesSidebarOpen(false)}
                      className="w-5 h-5 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <IconClose className="w-3 h-3" />
                    </button>
                  </div>
                  {workshopFrames.length === 0 ? (
                    <div
                      data-testid="workshop-frames-empty-state"
                      className="py-4 px-3 text-center rounded-[12px] bg-[var(--velum-surface-muted)]/55 text-[12px] text-[var(--velum-ink-muted)]"
                    >
                      No sections on this board yet. Press <kbd className="font-mono font-semibold">F</kbd> or select cards and press <kbd className="font-mono font-semibold">⇧F</kbd> to wrap them.
                    </div>
                  ) : (
                    <div className="space-y-1 max-h-[240px] overflow-y-auto velum-thin-scroll pr-0.5">
                      {workshopFrames.map((frame, idx) => (
                        <button
                          key={frame.id}
                          type="button"
                          data-testid={`workshop-frame-jump-${frame.id}`}
                          onClick={() => {
                            onJumpToFrame?.(frame);
                            setFramesSidebarOpen(false);
                          }}
                          className="w-full px-2.5 py-2 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <span className="w-5 h-5 rounded-full bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] text-[12px] font-mono-tabular font-bold flex items-center justify-center shrink-0">
                              #{idx + 1}
                            </span>
                            <span className="text-[12px] font-medium text-[var(--velum-ink)] truncate">
                              {frame.frameName?.trim() || `Section ${idx + 1}`}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-[12px] text-[var(--velum-ink-muted)] shrink-0">
                            <span>Jump</span>
                            <IconArrowRight size={11} />
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="at-island h-[38px] px-1 flex items-center gap-0.5">
              {onToggleShowStickyAuthors && (
                <button
                  type="button"
                  data-testid="workshop-toggle-authors-btn"
                  aria-pressed={showStickyAuthors}
                  title="Toggle author attributions on sticky notes"
                  onClick={onToggleShowStickyAuthors}
                  data-active={!showStickyAuthors ? 'true' : undefined}
                  className="at-btn-tool at-focus-ring h-8 px-2.5 text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{showStickyAuthors ? 'Authors' : 'Authors Off'}</span>
                </button>
              )}

              {onToggleShowStickyAuthors && onTriggerHighFive && (
                <div className="w-px h-4 bg-[var(--at-border)] mx-0.5" aria-hidden="true" />
              )}

              {onTriggerHighFive && (
                <button
                  type="button"
                  data-testid="workshop-highfive-btn"
                  title="Trigger High-Five Burst (H)"
                  onClick={onTriggerHighFive}
                  className="at-btn-tool at-focus-ring h-8 px-2.5 text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <IconSpark className="w-3.5 h-3.5 text-[var(--at-accent)]" />
                  <span className="hidden md:inline">High-Five</span>
                </button>
              )}
            </div>

            {/* 1-Click Live Reaction & Cursor Chat Capsule (FigJam / Miro / ClickUp live energy) */}
            {(onTriggerEmoteBurst || onToggleCursorChat) && (
              <div
                data-testid="workshop-quick-reactions-bar"
                className="at-island h-[38px] px-1 hidden lg:flex items-center gap-0.5"
              >
                {onTriggerEmoteBurst &&
                  (['🔥', '💡', '❤️', '👍', '🎉'] as const).map((emoji) => (
                    <button
                      key={`bar-emote-${emoji}`}
                      type="button"
                      data-testid={`workshop-bar-emote-${emoji}`}
                      aria-label={`Send ${emoji} live reaction`}
                      title={`Send ${emoji} reaction burst`}
                      onClick={() => onTriggerEmoteBurst(emoji)}
                      className="w-7.5 h-7.5 rounded-[8px] flex items-center justify-center text-[15px] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-transform duration-150 ease-out hover:scale-110 active:scale-90"
                    >
                      {emoji}
                    </button>
                  ))}
                {onTriggerEmoteBurst && onToggleCursorChat && (
                  <div className="w-px h-4 bg-[var(--at-border)] mx-0.5" aria-hidden="true" />
                )}
                {onToggleCursorChat && (
                  <button
                    type="button"
                    data-testid="workshop-bar-cursor-chat-btn"
                    aria-label="Live cursor chat (/)"
                    title="Live cursor chat (/)"
                    onClick={onToggleCursorChat}
                    className={`at-btn-tool at-focus-ring h-7.5 px-2 inline-flex items-center gap-1 text-[12px] font-medium cursor-pointer ${
                      cursorChatActive ? 'text-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]' : ''
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.8} />
                    <span>Chat</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* BOTTOM-RIGHT MINIMAL STRIP: Full Pages CRUD Popover | History | - 100% + | Fit | Map */}
        {!zenMode && (
          <div
            data-testid="workshop-bottom-right-strip"
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex absolute bottom-3.5 right-3.5 z-30 items-center gap-1.5 select-none"
          >
            {/* Pages / Dividers Popover */}
            <div className="relative huddle-page-switcher">
              <button
                type="button"
                data-testid="workshop-pages-popover-btn"
                aria-expanded={activeFlyout === 'pages'}
                data-workshop-flyout-zone="true"
                onClick={() => toggleFlyout('pages')}
                className={`oc-floating-paper h-9 px-3.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeFlyout === 'pages'
                    ? 'border-[var(--velum-accent)] text-[var(--velum-accent)]'
                    : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                <IconLayers className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                <span className="max-w-[88px] 2xl:max-w-[120px] truncate">{activePage?.name || 'Page 1'}</span>
                <IconChevronDown className="w-3.5 h-3.5" />
              </button>
              {activeFlyout === 'pages' && (
                <div
                  data-testid="workshop-pages-popover"
                  data-workshop-flyout-zone="true"
                  className="oc-floating-paper absolute bottom-11 right-0 z-40 w-[296px] p-3 rounded-[12px] space-y-2.5"
                >
                  <div className="flex items-center justify-between px-1 py-0.5">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Board Pages ({pages.filter((p) => !p.isDivider).length})
                    </span>
                    <div className="flex items-center gap-2">
                      {onAddPageDivider && (
                        <button
                          type="button"
                          data-testid="workshop-add-page-divider-btn"
                          onClick={() => onAddPageDivider()}
                          className="text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer"
                        >
                          + Divider
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="workshop-add-page-btn"
                        onClick={() => {
                          onAddPage();
                        }}
                        className="text-[12px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
                      >
                        + New Page
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1 max-h-60 overflow-y-auto velum-thin-scroll">
                    {pages.map((p, idx) => {
                      if (p.isDivider) {
                        return (
                          <div
                            key={p.id}
                            className="flex items-center gap-1.5 px-1.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]"
                          >
                            <div className="flex-1 h-px bg-[var(--velum-border)]" />
                            <span>{p.name || 'Section'}</span>
                            <div className="flex-1 h-px bg-[var(--velum-border)]" />
                            {onDeletePage && pages.length > 1 && (
                              <button
                                type="button"
                                aria-label="Remove divider"
                                onClick={() => onDeletePage(p.id)}
                                className="text-[12px] hover:text-[var(--velum-danger)] cursor-pointer"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        );
                      }

                      const isActive = p.id === activePageId;
                      const isRenaming = renamingPageId === p.id;
                      const boardPagesOnly = pages.filter((item) => !item.isDivider);

                      return (
                        <div
                          key={p.id}
                          className={`group flex items-center gap-1 px-2 py-1 rounded-[10px] transition-colors ${
                            isActive
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                              : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                          }`}
                        >
                          {isRenaming ? (
                            <input
                              type="text"
                              autoFocus
                              data-testid={`workshop-page-rename-input-${p.id}`}
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onKeyDown={(e) => {
                                e.stopPropagation();
                                if (e.key === 'Enter') {
                                  if (renameDraft.trim()) onRenamePage?.(p.id, renameDraft.trim());
                                  setRenamingPageId(null);
                                } else if (e.key === 'Escape') {
                                  setRenamingPageId(null);
                                }
                              }}
                              onBlur={() => {
                                if (renameDraft.trim()) onRenamePage?.(p.id, renameDraft.trim());
                                setRenamingPageId(null);
                              }}
                              className="flex-1 h-6.5 px-2 rounded-[8px] bg-[var(--velum-surface)] border border-[var(--velum-accent)] text-[12px] text-[var(--velum-ink)] outline-none"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectPage(p.id);
                                setActiveFlyout(null);
                              }}
                              onDoubleClick={() => {
                                if (!onRenamePage) return;
                                setRenamingPageId(p.id);
                                setRenameDraft(p.name);
                              }}
                              className={`flex-1 text-left text-[12px] truncate cursor-pointer ${
                                isActive ? 'font-semibold' : ''
                              }`}
                            >
                              {p.name}
                            </button>
                          )}

                          {!isRenaming && (
                            <div className="flex items-center gap-0.5 shrink-0 opacity-75 group-hover:opacity-100">
                              {onReorderPage && idx > 0 && (
                                <button
                                  type="button"
                                  title="Move page up"
                                  onClick={() => onReorderPage(p.id, 'up')}
                                  className="w-5 h-5 rounded flex items-center justify-center hover:bg-[var(--velum-surface)] cursor-pointer"
                                >
                                  <IconChevronUp className="w-3 h-3" />
                                </button>
                              )}
                              {onReorderPage && idx < pages.length - 1 && (
                                <button
                                  type="button"
                                  title="Move page down"
                                  onClick={() => onReorderPage(p.id, 'down')}
                                  className="w-5 h-5 rounded flex items-center justify-center hover:bg-[var(--velum-surface)] cursor-pointer"
                                >
                                  <IconChevronDown className="w-3 h-3" />
                                </button>
                              )}
                              {onCopyPageLink && (
                                <button
                                  type="button"
                                  title="Copy deep link to page"
                                  onClick={() => onCopyPageLink(p.id)}
                                  className="w-5 h-5 rounded flex items-center justify-center hover:bg-[var(--velum-surface)] cursor-pointer"
                                >
                                  <IconExpand className="w-3 h-3" />
                                </button>
                              )}
                              {onDuplicatePage && (
                                <button
                                  type="button"
                                  title="Duplicate page"
                                  onClick={() => onDuplicatePage(p.id)}
                                  className="w-5 h-5 rounded flex items-center justify-center hover:bg-[var(--velum-surface)] cursor-pointer"
                                >
                                  <IconCopy className="w-3 h-3" />
                                </button>
                              )}
                              {onRenamePage && (
                                <button
                                  type="button"
                                  title="Rename page"
                                  data-testid={`workshop-page-rename-btn-${p.id}`}
                                  onClick={() => {
                                    setRenamingPageId(p.id);
                                    setRenameDraft(p.name);
                                  }}
                                  className="w-5 h-5 rounded flex items-center justify-center hover:bg-[var(--velum-surface)] cursor-pointer"
                                >
                                  <IconEditPencil className="w-3 h-3" />
                                </button>
                              )}
                              {onDeletePage && boardPagesOnly.length > 1 && (
                                <button
                                  type="button"
                                  title="Delete page"
                                  onClick={() => onDeletePage(p.id)}
                                  className="w-5 h-5 rounded flex items-center justify-center hover:text-[var(--velum-danger)] cursor-pointer"
                                >
                                  <IconTrash className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

              <button
                type="button"
                data-testid="workshop-history-btn"
                onClick={onOpenHistory}
                title="Version History"
                className="at-island at-focus-ring h-[38px] px-3 text-[13px] font-medium text-[var(--at-ink-2)] hover:text-[var(--at-ink)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <IconHistory className="w-3.5 h-3.5" />
                <span>History</span>
              </button>

            <div className="at-island h-[38px] px-1 flex items-center gap-0.5 text-[13px]">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={onZoomOut}
                className="at-btn-tool at-focus-ring w-7 h-7 flex items-center justify-center cursor-pointer"
              >
                <IconMinus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onResetZoom}
                className="at-btn-tool at-focus-ring px-2 h-7 font-medium tabular-nums text-[var(--at-ink)] cursor-pointer"
              >
                {zoomPct}%
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={onZoomIn}
                className="at-btn-tool at-focus-ring w-7 h-7 flex items-center justify-center cursor-pointer"
              >
                <IconPlus className="w-3.5 h-3.5" />
              </button>
              <div className="w-px h-4 bg-[var(--at-border)] mx-0.5" aria-hidden="true" />
              <button
                type="button"
                onClick={onFitCanvas}
                className="at-btn-tool at-focus-ring px-2 h-7 font-medium cursor-pointer"
              >
                Fit
              </button>
              <button
                type="button"
                data-testid="workshop-toggle-map-btn"
                onClick={onToggleMinimap}
                data-active={showMinimap ? 'true' : undefined}
                className="at-btn-tool at-focus-ring px-2 h-7 font-medium cursor-pointer"
              >
                Map
              </button>
            </div>

            <button
              type="button"
              data-testid="workshop-ai-trigger-btn"
              aria-label="Open Calque Assistant"
              aria-expanded={aiPopoverOpen}
              onClick={() => {
                setActiveFlyout(null);
                setAiPopoverOpen((v) => !v);
              }}
              className="at-island at-focus-ring w-[38px] h-[38px] inline-flex items-center justify-center cursor-pointer text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)]"
              title="Calque Assistant"
            >
              <Sparkles className="w-4 h-4" strokeWidth={1.7} />
            </button>
          </div>
        )}

        {/* ATELIER RICH OBJECTS SHOWCASE LAYER */}
        <AtelierObjectBoardLayer
          open={showcaseOpen}
          aiOpen={aiPopoverOpen}
          onClose={() => setShowcaseOpen(false)}
          onAskAi={() => setAiPopoverOpen(true)}
          onPushTaskToPlan={async (task) => {
            const createRes = await authorizedFetch('/api/huddle/action-items', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fileId: activePageId || 'workshop',
                title: task.title,
                priority: task.priority,
                assigneeLabel: task.assignee?.name,
              }),
            });
            const createData = await createRes.json().catch(() => ({}));
            if (!createRes.ok || !createData?.item?.id) {
              throw new Error(createData?.error || 'Could not save action item.');
            }
            const pushRes = await authorizedFetch(`/api/huddle/action-items/${createData.item.id}/push`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ provider: 'plan' }),
            });
            if (!pushRes.ok) {
              const pushErr = await pushRes.json().catch(() => ({}));
              throw new Error(pushErr?.error || 'Could not push item to Plan.');
            }
          }}
        />

        {/* FLOATING IN-CANVAS CALQUE ASSISTANT POPOVER */}
        <CanvasAiPopover
          open={aiPopoverOpen}
          onClose={() => setAiPopoverOpen(false)}
          studio="huddle"
          boardTitle={activePage?.name || 'Workshop board'}
          selectedCount={selectedElements?.length ?? 0}
          contextMeta={(() => {
            const notes = (allPageElements || []).filter((e) => !e.isDeleted && (e.type === 'sticky' || (e.text || '').trim().length > 0)).length;
            return `${notes} note${notes === 1 ? '' : 's'}`;
          })()}
          engineLabel="Deterministic · Local"
          onRunPrompt={async (_promptText, actionId) => {
            const stickies = (allPageElements || [])
              .filter((e) => !e.isDeleted && (e.type === 'sticky' || (e.text || '').trim().length > 0))
              .slice(0, 60)
              .map((e) => ({ id: e.id, text: (e.text || '').trim(), color: e.backgroundColor }));
            if (actionId === 'cluster') {
              const res = await authorizedFetch('/api/huddle/ai/cluster', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ stickies }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) throw new Error(data?.error || 'Clustering endpoint unavailable.');
              const clusters = Array.isArray(data.clusters) ? data.clusters : [];
              if (clusters.length === 0) return 'No sticky notes found to cluster yet. Add a few cards and try again.';
              const textById = new Map(stickies.map((s) => [s.id, s.text]));
              return clusters
                .map((c: { theme?: string; stickyIds?: string[]; count?: number }) => {
                  const preview = (c.stickyIds || [])
                    .map((id) => textById.get(id))
                    .filter(Boolean)
                    .slice(0, 3)
                    .join(' · ');
                  return `${c.theme || 'Group'} (${c.count ?? c.stickyIds?.length ?? 0})${preview ? `: ${preview}` : ''}`;
                })
                .join('\n');
            }
            const res = await authorizedFetch('/api/huddle/ai/summarize', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ stickies }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data?.error || 'Summary endpoint unavailable.');
            const lines: string[] = [];
            const decisions = Array.isArray(data.decisions) ? (data.decisions as string[]) : [];
            const risks = Array.isArray(data.risks) ? (data.risks as string[]) : [];
            const actionItems = Array.isArray(data.actionItems) ? (data.actionItems as string[]) : [];
            lines.push(`Analyzed ${stickies.length} sticky note${stickies.length === 1 ? '' : 's'}.`);
            if (decisions.length > 0) lines.push('', `Decisions (${decisions.length}):`, ...decisions.map((d) => `- ${d}`));
            if (risks.length > 0) lines.push('', `Risks & Blockers (${risks.length}):`, ...risks.map((r) => `- ${r}`));
            if (actionItems.length > 0) lines.push('', `Action Items (${actionItems.length}):`, ...actionItems.map((a) => `- ${a}`));
            if (decisions.length === 0 && risks.length === 0 && actionItems.length === 0 && typeof data.summaryMarkdown === 'string') {
              lines.push('', data.summaryMarkdown.replace(/^###\s*/gm, '').replace(/\*\*/g, ''));
            }
            return lines.join('\n');
          }}
        />

        {/* TEXT OUTLINE TO MIND MAP GENERATOR DIALOG */}
        {outlineModalOpen && (
          <div
            data-testid="workshop-outline-mindmap-modal"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setOutlineModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="calque-inspector oc-floating-paper !rounded-[12px] w-full max-w-md p-6 text-[var(--velum-ink)] space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--velum-ink)]">
                  Text Outline → Mind Map
                </h3>
                <button
                  type="button"
                  aria-label="Close outline modal"
                  onClick={() => setOutlineModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-[var(--velum-surface-muted)] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-hover)] transition-colors cursor-pointer"
                >
                  <IconClose className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[12.5px] leading-[1.5] text-[var(--velum-ink-muted)]">
                Use indentation (2 spaces per level) or bullet points to build an editable Mind Map hierarchy.
              </p>
              <textarea
                rows={8}
                data-testid="workshop-outline-textarea"
                value={outlineText}
                onChange={(e) => setOutlineText(e.target.value)}
                className="w-full p-3.5 rounded-[12px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] font-mono-tabular text-[12px] text-[var(--velum-ink)] outline-none focus:border-[var(--velum-accent)] focus:ring-2 focus:ring-[var(--velum-accent-ring)] transition-colors"
              />
              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setOutlineModalOpen(false)}
                  className="h-8.5 px-4 rounded-[6px] border border-[var(--velum-border-strong)] text-[12.5px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="workshop-outline-generate-btn"
                  onClick={() => {
                    const generated = parseTextOutlineToMindMap(outlineText, viewportCenter, theme);
                    if (generated.length > 0) {
                      onInsertElements(generated, 'Generate Mind Map from Outline');
                    }
                    setOutlineModalOpen(false);
                  }}
                  className="h-8.5 px-4.5 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <IconCheck className="w-3.5 h-3.5" />
                  Generate Mind Map
                </button>
              </div>
            </div>
          </div>
        )}

        <BulkStickyModal
          isOpen={bulkStickyModalOpen}
          onClose={() => setBulkStickyModalOpen(false)}
          onInsertStickies={(stickies, label) => {
            onInsertElements(stickies, label || 'Bulk Add Stickies');
            setBulkStickyModalOpen(false);
          }}
          viewportCenter={viewportCenter}
          currentUserName={currentUserName}
        />

        <MagicSortPopover
          isOpen={magicSortPopoverOpen}
          onClose={() => setMagicSortPopoverOpen(false)}
          stickies={(() => {
            const selectedStickies = (selectedElements || []).filter(
              (el) => !el.isDeleted && (el.type === 'sticky' || el.shapeVariant === 'sticky')
            );
            return selectedStickies.length > 0 ? selectedStickies : allPageElements || [];
          })()}
          onApplySort={(updatedStickies, headers) => {
            if (onApplyMagicSort) {
              onApplyMagicSort(updatedStickies, headers);
            } else {
              onInsertElements(headers, 'Magic Sort Headers');
            }
            setMagicSortPopoverOpen(false);
          }}
          onClusterByTheme={onClusterByTheme}
          viewportCenter={viewportCenter}
        />

        {/* ICEBREAKER PROMPT DRAWER / DECK MODAL */}
        {icebreakerModalOpen && (
          <div
            data-testid="workshop-icebreaker-modal"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setIcebreakerModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
          >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="oc-floating-paper w-full max-w-lg rounded-[12px] p-5.5 text-[var(--velum-ink)] space-y-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-[16px] font-semibold text-[var(--velum-ink)]">
                        Icebreaker Prompt Deck
                      </h3>
                      <p className="text-[12px] text-[var(--velum-ink-muted)] mt-0.5">
                        Draw a random warm-up question or pick from the deck and spawn reply stickies.
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Close Icebreaker modal"
                      onClick={() => setIcebreakerModalOpen(false)}
                      className="w-7.5 h-7.5 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <IconClose className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-4 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/75 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[var(--velum-ink-secondary)]">
                        Active Check-In Prompt ({selectedIcebreakerIdx + 1}/{ICEBREAKER_PROMPTS.length})
                      </span>
                      <button
                        type="button"
                        data-testid="icebreaker-random-btn"
                        onClick={() => {
                          setCustomIcebreakerPrompt('');
                          setSelectedIcebreakerIdx((prev) => {
                            const next = Math.floor(Math.random() * ICEBREAKER_PROMPTS.length);
                            return next === prev ? (prev + 1) % ICEBREAKER_PROMPTS.length : next;
                          });
                        }}
                        className="h-7 px-3 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer"
                      >
                        Draw Random Prompt
                      </button>
                    </div>
                    <p className="text-[14px] font-semibold leading-[1.45] text-[var(--velum-ink)]">
                      {customIcebreakerPrompt.trim() || ICEBREAKER_PROMPTS[selectedIcebreakerIdx]}
                    </p>
                  </div>

                  <div className="space-y-1.5 max-h-[150px] overflow-y-auto velum-thin-scroll pr-1">
                    {ICEBREAKER_PROMPTS.map((promptItem, idx) => (
                      <button
                        key={promptItem}
                        type="button"
                        onClick={() => {
                          setCustomIcebreakerPrompt('');
                          setSelectedIcebreakerIdx(idx);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-[12px] text-[12px] border transition-colors cursor-pointer ${
                          !customIcebreakerPrompt.trim() && selectedIcebreakerIdx === idx
                            ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                            : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 text-[var(--velum-ink-secondary)] hover:border-[var(--velum-border-strong)]'
                        }`}
                      >
                        {promptItem}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="flex items-center gap-2 text-[12px] font-medium text-[var(--velum-ink-secondary)]">
                      <span>Reply Stickies:</span>
                      {[2, 3, 4].map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setIcebreakerReplyCount(cnt)}
                          className={`w-7 h-7 rounded-full text-[12px] font-semibold border cursor-pointer ${
                            icebreakerReplyCount === cnt
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] border-[var(--velum-accent)]'
                              : 'bg-[var(--velum-surface)] border-[var(--velum-border)] text-[var(--velum-ink)]'
                          }`}
                        >
                          {cnt}
                        </button>
                      ))}
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid="icebreaker-card-only-btn"
                        onClick={() => {
                          const card = createIcebreakerCardElement(viewportCenter, theme, selectedIcebreakerIdx);
                          if (customIcebreakerPrompt.trim()) {
                            card.text = `🧊 Check-In Prompt\n\n${customIcebreakerPrompt.trim()}`;
                          }
                          onInsertElement(card, 'Insert Icebreaker Card');
                          setIcebreakerModalOpen(false);
                        }}
                        className="h-8.5 px-4 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[12.5px] font-medium text-[var(--velum-ink)] cursor-pointer"
                      >
                        Card Only
                      </button>
                      <button
                        type="button"
                        data-testid="icebreaker-spawn-with-replies-btn"
                        onClick={() => {
                          const promptStr =
                            customIcebreakerPrompt.trim() || ICEBREAKER_PROMPTS[selectedIcebreakerIdx];
                          const els = createIcebreakerWithReplySpaces(
                            viewportCenter,
                            theme,
                            promptStr,
                            icebreakerReplyCount
                          );
                          onInsertElements(els, 'Insert Icebreaker & Reply Stickies');
                          setIcebreakerModalOpen(false);
                        }}
                        className="h-8.5 px-4 rounded-[6px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] hover:bg-[var(--velum-accent-hover)] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <IconCheck className="w-3.5 h-3.5" />
                        Spawn Prompt + {icebreakerReplyCount} Replies
                      </button>
                    </div>
                  </div>
                </div>
          </div>
        )}
      </div>
    </div>
  );
}
