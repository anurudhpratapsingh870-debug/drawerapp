import React, { useEffect, useMemo, useState } from 'react';
import {
  CanvasGridStyle,
  CommentThread,
  ElementShadow,
  ElementType,
  ExcalidrawElement,
  FillStyle,
  FontFamilyId,
  RoughnessLevel,
  ScenePage,
  SketchBrushStyle,
  SketchHeadingFont,
  SketchPaletteId,
  StrokeStyle,
} from '../../types/excalidraw';
import { getNormalizedBounds } from '../../utils/excalidrawGeometry';
import {
  BASIC_FLOWCHART_SHAPES,
  CONNECTOR_CATALOG_ITEMS,
  createBasicLibraryElement,
  createConnectorPresetElement,
} from '../../utils/studioPalette';
import {
  SKETCH_CURATED_PALETTES,
  SKETCH_WIREFRAME_CATALOG,
  createCalloutPinElement,
  createDividerLineElement,
  createHandDrawnBracketElement,
  createIndexCardElement,
  createSpeechBubbleElement,
  createStoryboardFrameElement,
  createThoughtCloudElement,
  createWireframeKitElement,
  getNextCalloutNumber,
} from '../../utils/workspaceModeEngine';
import { CANVAS_TEMPLATES, CanvasTemplateId } from '../../utils/canvasTemplates';
import {
  IconAlignBottom,
  IconAlignCenterH,
  IconAlignLeft,
  IconAlignMiddleV,
  IconAlignRight,
  IconAlignTop,
  IconArrow,
  IconCheck,
  IconChevronDown,
  IconClose,
  IconComment,
  IconCopy,
  IconDiamond,
  IconEllipse,
  IconEraser,
  IconEye,
  IconFlipHorizontal,
  IconFlipVertical,
  IconFolder,
  IconFrame,
  IconGroup,
  IconHand,
  IconHistory,
  IconImage,
  IconLaser,
  IconLayers,
  IconLibrary,
  IconLine,
  IconLock,
  IconMenu,
  IconMinus,
  IconMoreHorizontal,
  IconPen,
  IconPlay,
  IconPlus,
  IconRect,
  IconRedo,
  IconSearch,
  IconSelect,
  IconShare,
  IconSpark,
  IconSticky,
  IconText,
  IconTrash,
  IconUndo,
  IconUnlock,
  VelumBrandMark,
} from '../icons/VelumIcons';
import { SketchAssetGlyph } from './ShellAssetGlyphs';

export interface SketchDesignShellProps {
  theme: 'light' | 'dark';
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  // Pages & Layers
  pages: ScenePage[];
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onLoadSampleBoard: () => void;
  allPageElements: ExcalidrawElement[];
  selectedIds: string[];
  onSelectIds: (ids: string[]) => void;
  onFocusElement: (elementId: string) => void;
  onToggleElementHidden: (elementId: string) => void;
  onToggleElementLocked: (elementId: string) => void;
  onDeleteElement: (elementId: string) => void;
  // Assets insertion & templates
  viewportCenter: { x: number; y: number };
  onInsertElement: (el: ExcalidrawElement, label?: string) => void;
  onApplySketchTemplate?: (templateId: CanvasTemplateId) => void;
  // Excalidraw Tool Dock
  tool: ElementType;
  onSelectTool: (tool: ElementType) => void;
  toolLocked: boolean;
  onToggleToolLocked: () => void;
  onInsertTable: () => void;
  onTriggerImageUpload: () => void;
  smartShapeAssist: boolean;
  onToggleSmartShapeAssist: () => void;
  sketchBrushStyle: SketchBrushStyle;
  onSelectBrushStyle: (brush: SketchBrushStyle) => void;
  // Excalidraw Style & Sketch Palettes
  sketchRoughness: RoughnessLevel;
  onChangeSketchRoughness: (r: RoughnessLevel) => void;
  sketchFillStyle: FillStyle;
  sketchFillSoftWash: boolean;
  onChangeSketchFillTexture: (texture: 'solid' | 'hachure' | 'cross-hatch' | 'soft-wash') => void;
  sketchPaletteId: SketchPaletteId;
  onApplySketchPalette: (paletteId: SketchPaletteId) => void;
  sketchHeadingFont: SketchHeadingFont;
  onChangeSketchHeadingFont: (font: SketchHeadingFont) => void;
  sketchStrokeColor: string;
  onSelectSketchStrokeColor: (hex: string) => void;
  sketchFillColor: string;
  onSelectSketchFillColor: (hex: string) => void;
  // Undo / Redo & Zoom & Map
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  zoomPct: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitCanvas: () => void;
  showMinimap: boolean;
  onToggleMinimap: () => void;
  // Selection styling & actions
  selectedElements: ExcalidrawElement[];
  onAlign: (axis: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  onDistribute: (axis: 'horizontal' | 'vertical') => void;
  onPatchSelected: (patch: Partial<ExcalidrawElement>, historyLabel?: string) => void;
  onReorderLayer?: (dir: 'front' | 'forward' | 'backward' | 'back') => void;
  onFlip?: (axis: 'horizontal' | 'vertical') => void;
  onDuplicate?: () => void;
  onToggleGroup?: () => void;
  // Canvas defaults
  canvasBackground: string;
  onSetCanvasBackground: (hex: string) => void;
  gridStyle: CanvasGridStyle;
  onSetGridStyle: (style: CanvasGridStyle) => void;
  onOpenHistory: () => void;
  // Sketch Standalone Floating Navbar & Comments Panel
  boardTitle: string;
  onChangeBoardTitle: (title: string) => void;
  onBackToOverview: () => void;
  showMainMenu: boolean;
  onToggleMainMenu: () => void;
  onOpenShare: () => void;
  onStartPresent: () => void;
  comments: CommentThread[];
  activeCommentId?: string | null;
  onSelectComment?: (threadId: string) => void;
  onPinCommentMode: () => void;
  onReplyToComment: (threadId: string, text: string) => void;
  onToggleResolveComment: (threadId: string) => void;
  zenFocusActive?: boolean;
  onToggleZenFocus?: () => void;
  zenMode?: boolean;
  children: React.ReactNode;
}

const QUICK_STROKE_SWATCHES = [
  '#1F2937',
  '#D94E34',
  '#2563EB',
  '#059669',
  '#D97706',
  '#7C3AED',
];

const QUICK_FILL_SWATCHES = [
  'transparent',
  '#FFFFFF',
  '#FEF3C7',
  '#DBEAFE',
  '#DCFCE7',
  '#FCE7F3',
];

const CANVAS_FILL_SWATCHES = [
  { hex: '#FAF7F2', label: 'Warm Paper' },
  { hex: '#F5F6F8', label: 'Sketch Air' },
  { hex: '#FFFFFF', label: 'Pure White' },
  { hex: '#F6F0E6', label: 'Terracotta Linen' },
  { hex: '#161514', label: 'Chalk Charcoal' },
  { hex: '#0E1014', label: 'Pro Dark' },
];

function TableToolIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="14" height="12" rx="2" />
      <path d="M3 8.5h14M8 8.5V16M12.5 8.5V16" />
    </svg>
  );
}

function getLayerDisplayLabel(el: ExcalidrawElement): string {
  if (el.type === 'frame') return el.frameName || 'Frame';
  if (el.text && el.text.trim().length > 0) return el.text.split('\n')[0].trim().slice(0, 28);
  if (el.name) return el.name;
  if (el.shapeVariant) return el.shapeVariant.replace(/-/g, ' ');
  return el.type.charAt(0).toUpperCase() + el.type.slice(1);
}

function LayerTypeBadge({ type }: { type: ExcalidrawElement['type'] }) {
  const cls = 'w-3.5 h-3.5 shrink-0 text-[var(--velum-ink-muted)]';
  if (type === 'frame') return <IconFrame className={cls} />;
  if (type === 'text') return <IconText className={cls} />;
  if (type === 'diamond') return <IconDiamond className={cls} />;
  if (type === 'ellipse') return <IconEllipse className={cls} />;
  if (type === 'arrow' || type === 'line') return <IconArrow className={cls} />;
  if (type === 'freedraw') return <IconPen className={cls} />;
  if (type === 'image') return <IconImage className={cls} />;
  if (type === 'sticky') return <IconSticky className={cls} />;
  return <IconRect className={cls} />;
}

export function SketchDesignShell({
  theme,
  rightOpen,
  onToggleRight,
  pages,
  activePageId,
  onSelectPage,
  onAddPage,
  onLoadSampleBoard,
  allPageElements,
  selectedIds,
  onSelectIds,
  onFocusElement,
  onToggleElementHidden,
  onToggleElementLocked,
  onDeleteElement,
  viewportCenter,
  onInsertElement,
  onApplySketchTemplate,
  tool,
  onSelectTool,
  toolLocked,
  onToggleToolLocked,
  onInsertTable,
  onTriggerImageUpload,
  smartShapeAssist,
  onToggleSmartShapeAssist,
  sketchBrushStyle,
  onSelectBrushStyle,
  sketchRoughness,
  onChangeSketchRoughness,
  sketchFillStyle,
  sketchFillSoftWash,
  onChangeSketchFillTexture,
  sketchPaletteId,
  onApplySketchPalette,
  sketchHeadingFont,
  onChangeSketchHeadingFont,
  sketchStrokeColor,
  onSelectSketchStrokeColor,
  sketchFillColor,
  onSelectSketchFillColor,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoomPct,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitCanvas,
  showMinimap,
  onToggleMinimap,
  selectedElements,
  onAlign,
  onPatchSelected,
  onReorderLayer,
  onFlip,
  onDuplicate,
  onToggleGroup,
  canvasBackground,
  onSetCanvasBackground,
  gridStyle,
  onSetGridStyle,
  onOpenHistory,
  boardTitle,
  onChangeBoardTitle,
  onBackToOverview,
  showMainMenu,
  onToggleMainMenu,
  onOpenShare,
  onStartPresent,
  comments,
  activeCommentId = null,
  onSelectComment,
  onPinCommentMode,
  onReplyToComment,
  onToggleResolveComment,
  zenFocusActive = false,
  onToggleZenFocus,
  zenMode = false,
  children,
}: SketchDesignShellProps) {
  const [showBrushPop, setShowBrushPop] = useState(false);
  const [showMoreShapesPop, setShowMoreShapesPop] = useState(false);
  const [showLibraryDrawer, setShowLibraryDrawer] = useState(false);
  const [showCommentsPanel, setShowCommentsPanel] = useState(false);
  const [commentsQuery, setCommentsQuery] = useState('');
  const [commentsSort, setCommentsSort] = useState<'date' | 'unread'>('date');
  const [showResolvedComments, setShowResolvedComments] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [showPagesPop, setShowPagesPop] = useState(false);
  const [manualStyleOpen, setManualStyleOpen] = useState(false);
  const [libraryTab, setLibraryTab] = useState<'library' | 'templates' | 'layers'>('library');
  const [assetQuery, setAssetQuery] = useState('');

  // Auto-dismiss all non-permanent popovers / drawers when clicking canvas or pressing Escape
  useEffect(() => {
    const closeTransient = () => {
      setShowBrushPop(false);
      setShowMoreShapesPop(false);
      setShowLibraryDrawer(false);
      setShowCommentsPanel(false);
      setShowPagesPop(false);
      setManualStyleOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeTransient();
      }
    };
    window.addEventListener('velum-close-all-transient', closeTransient);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('velum-close-all-transient', closeTransient);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const closeOtherTransient = (
    keep?: 'brush' | 'more' | 'library' | 'comments' | 'pages' | 'style'
  ) => {
    if (keep !== 'brush') setShowBrushPop(false);
    if (keep !== 'more') setShowMoreShapesPop(false);
    if (keep !== 'library') setShowLibraryDrawer(false);
    if (keep !== 'comments') setShowCommentsPanel(false);
    if (keep !== 'pages') setShowPagesPop(false);
    if (keep !== 'style') setManualStyleOpen(false);
  };

  const primary = selectedElements[0] ?? null;
  const isSingle = selectedElements.length === 1 && primary !== null;
  const isDrawingToolActive =
    tool !== 'selection' && tool !== 'hand' && tool !== 'eraser' && tool !== 'laser';
  // Left Excalidraw properties card appears automatically while styling selection/drawing, or when toggled
  const showLeftStylePanel =
    !zenMode &&
    (selectedElements.length > 0 || isDrawingToolActive || manualStyleOpen);

  const unresolvedCommentCount = useMemo(
    () => comments.filter((c) => !c.resolved).length,
    [comments]
  );

  const visibleComments = useMemo(() => {
    const cq = commentsQuery.trim().toLowerCase();
    const list = comments.filter((c) => {
      if (!showResolvedComments && c.resolved) return false;
      if (!cq) return true;
      const inLabel = (c.anchoredLabel || '').toLowerCase().includes(cq);
      const inMsgs = c.messages.some(
        (m) => m.text.toLowerCase().includes(cq) || m.author.toLowerCase().includes(cq)
      );
      return inLabel || inMsgs;
    });
    if (commentsSort === 'unread') {
      return [...list].sort((a, b) => Number(a.resolved) - Number(b.resolved));
    }
    return list;
  }, [comments, commentsQuery, commentsSort, showResolvedComments]);

  const [fillHexInput, setFillHexInput] = useState('#FFFFFF');
  const [strokeHexInput, setStrokeHexInput] = useState('#1F2937');

  useEffect(() => {
    const targetStroke = primary?.strokeColor || sketchStrokeColor || '#1F2937';
    const targetFill = primary?.backgroundColor ?? sketchFillColor ?? 'transparent';
    setStrokeHexInput(targetStroke.toUpperCase());
    setFillHexInput(
      targetFill && targetFill !== 'transparent' ? targetFill.toUpperCase() : 'NONE'
    );
  }, [primary?.id, primary?.strokeColor, primary?.backgroundColor, sketchStrokeColor, sketchFillColor]);

  const commitStrokeHex = () => {
    const clean = strokeHexInput.trim();
    const normalized = clean.startsWith('#') ? clean : `#${clean}`;
    if (/^#[0-9A-Fa-f]{6}$/.test(normalized)) {
      if (primary) {
        onPatchSelected({ strokeColor: normalized }, 'Stroke Color');
      } else {
        onSelectSketchStrokeColor(normalized);
      }
    }
  };

  const commitFillHex = () => {
    const clean = fillHexInput.trim();
    if (!clean || clean.toUpperCase() === 'NONE' || clean.toLowerCase() === 'transparent') {
      if (primary) {
        onPatchSelected({ backgroundColor: 'transparent' }, 'Clear Fill');
      } else {
        onSelectSketchFillColor('transparent');
      }
      return;
    }
    const normalized = clean.startsWith('#') ? clean : `#${clean}`;
    if (/^#[0-9A-Fa-f]{6}$/.test(normalized)) {
      if (primary) {
        onPatchSelected({ backgroundColor: normalized }, 'Fill Color');
      } else {
        onSelectSketchFillColor(normalized);
      }
    }
  };

  const activePalette = useMemo(
    () => SKETCH_CURATED_PALETTES.find((p) => p.id === sketchPaletteId) || SKETCH_CURATED_PALETTES[0],
    [sketchPaletteId]
  );

  const nextCalloutNum = useMemo(
    () => getNextCalloutNumber(allPageElements),
    [allPageElements]
  );

  const activePage = pages.find((p) => p.id === activePageId) || pages[0];
  const q = assetQuery.trim().toLowerCase();

  // ALL Excalidraw & Flowchart shapes restored in Library
  const flowchartAssets = useMemo(() => {
    const list = BASIC_FLOWCHART_SHAPES.map((b) => ({
      id: b.id,
      label:
        b.id === 'process-box'
          ? 'Rectangle'
          : b.id === 'rounded-pill'
          ? 'Pill'
          : b.id === 'decision-diamond'
          ? 'Diamond'
          : b.id === 'database-cylinder'
          ? 'Cylinder'
          : b.id === 'document-card'
          ? 'Document'
          : b.id === 'parallelogram-io'
          ? 'I/O Data'
          : b.id === 'cloud-node'
          ? 'Cloud'
          : b.id === 'sticky-note'
          ? 'Sticky'
          : 'Frame',
      keywords: b.keywords,
      insert: () => {
        onInsertElement(createBasicLibraryElement(b, viewportCenter, theme), `Insert ${b.label}`);
        setShowLibraryDrawer(false);
      },
    }));
    return q
      ? list.filter((i) => i.label.toLowerCase().includes(q) || i.keywords.toLowerCase().includes(q))
      : list;
  }, [q, viewportCenter, theme, onInsertElement]);

  const connectorAssets = useMemo(() => {
    const base = CONNECTOR_CATALOG_ITEMS.filter((c) => !c.animatedFlow);
    return q
      ? base.filter(
          (c) =>
            c.label.toLowerCase().includes(q) ||
            c.subtitle.toLowerCase().includes(q) ||
            c.keywords.toLowerCase().includes(q)
        )
      : base;
  }, [q]);

  const sketchCalloutAssets = useMemo(() => {
    const items = [
      {
        id: 'callout',
        label: `Pin #${nextCalloutNum}`,
        insert: () => {
          onInsertElement(
            createCalloutPinElement(viewportCenter, allPageElements, theme, 'Annotation', 1),
            `Insert Callout #${nextCalloutNum}`
          );
          setShowLibraryDrawer(false);
        },
      },
      {
        id: 'speech',
        label: 'Speech',
        insert: () => {
          onInsertElement(
            createSpeechBubbleElement(viewportCenter, theme, 'Key takeaway or quote...', 1),
            'Insert Speech Bubble'
          );
          setShowLibraryDrawer(false);
        },
      },
      {
        id: 'thought',
        label: 'Thought',
        insert: () => {
          onInsertElement(
            createThoughtCloudElement(viewportCenter, theme, 'Key idea / hypothesis', 1),
            'Insert Thought Cloud'
          );
          setShowLibraryDrawer(false);
        },
      },
      {
        id: 'brace-l',
        label: 'Brace {',
        insert: () => {
          onInsertElement(
            createHandDrawnBracketElement(viewportCenter, theme, '{', 'Grouped notes', 1),
            'Insert Left Brace'
          );
          setShowLibraryDrawer(false);
        },
      },
      {
        id: 'brace-r',
        label: 'Brace }',
        insert: () => {
          onInsertElement(
            createHandDrawnBracketElement(viewportCenter, theme, '}', 'Grouped notes', 1),
            'Insert Right Brace'
          );
          setShowLibraryDrawer(false);
        },
      },
      {
        id: 'divider',
        label: 'Divider',
        insert: () => {
          onInsertElement(createDividerLineElement(viewportCenter, theme, '', 1), 'Insert Divider');
          setShowLibraryDrawer(false);
        },
      },
      {
        id: 'index-card',
        label: 'Index Card',
        insert: () => {
          onInsertElement(createIndexCardElement(viewportCenter, theme, undefined, 1), 'Insert Index Card');
          setShowLibraryDrawer(false);
        },
      },
      {
        id: 'storyboard',
        label: 'Storyboard',
        insert: () => {
          onInsertElement(
            createStoryboardFrameElement(viewportCenter, theme, 1, 'Scene 1 — Opening moment & user action', 1),
            'Insert Storyboard Frame'
          );
          setShowLibraryDrawer(false);
        },
      },
    ];
    return q ? items.filter((i) => i.label.toLowerCase().includes(q) || i.id.includes(q)) : items;
  }, [q, nextCalloutNum, viewportCenter, allPageElements, theme, onInsertElement]);

  const wireframeAssets = useMemo(() => {
    const items = SKETCH_WIREFRAME_CATALOG.filter((item) => item.id !== 'callout-pin').map((item) => ({
      id: item.id,
      label: item.label.replace(' Device', '').replace(' Frame', '').replace(' Window', '').replace(' Block', ''),
      insert: () => {
        onInsertElement(
          createWireframeKitElement(item.id, viewportCenter, allPageElements, theme, 1),
          `Insert ${item.label}`
        );
        setShowLibraryDrawer(false);
      },
    }));
    return q ? items.filter((i) => i.label.toLowerCase().includes(q) || 'wireframe'.includes(q)) : items;
  }, [q, viewportCenter, allPageElements, theme, onInsertElement]);

  const sketchStarterTemplates = useMemo(
    () => CANVAS_TEMPLATES.filter((t) => t.category === 'sketch' || t.id.startsWith('sketch-')),
    []
  );

  // Organize Layers Tree for Library -> Layers tab
  const layerTree = useMemo(() => {
    const frames = allPageElements.filter((el) => el.type === 'frame');
    const nonFrames = allPageElements.filter((el) => el.type !== 'frame').slice().reverse();
    const assigned = new Set<string>();
    const grouped: { frame: ExcalidrawElement; children: ExcalidrawElement[] }[] = frames.map((f) => {
      const fb = getNormalizedBounds(f);
      const kids = nonFrames.filter((el) => {
        if (assigned.has(el.id)) return false;
        const eb = getNormalizedBounds(el);
        const inside =
          eb.centerX >= fb.minX &&
          eb.centerX <= fb.maxX &&
          eb.centerY >= fb.minY &&
          eb.centerY <= fb.maxY;
        if (inside) assigned.add(el.id);
        return inside;
      });
      return { frame: f, children: kids };
    });
    const standalone = nonFrames.filter((el) => !assigned.has(el.id));
    return { grouped, standalone };
  }, [allPageElements]);

  const renderLayerRow = (el: ExcalidrawElement, indented = false) => {
    const isSel = selectedIds.includes(el.id);
    const hidden = Boolean(el.isHidden);
    const locked = Boolean(el.locked);
    return (
      <div
        key={el.id}
        data-testid={`sketch-layer-row-${el.id}`}
        onClick={(e) => {
          if (e.shiftKey) {
            onSelectIds(isSel ? selectedIds.filter((id) => id !== el.id) : [...selectedIds, el.id]);
          } else {
            onSelectIds([el.id]);
            onFocusElement(el.id);
          }
        }}
        className={`group flex items-center justify-between gap-1 h-7 px-2 rounded-[6px] text-[12px] cursor-pointer transition-colors ${
          indented ? 'pl-5' : 'pl-2'
        } ${
          isSel
            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
            : hidden
            ? 'text-[var(--velum-ink-muted)]/60 hover:bg-[var(--velum-surface-muted)]'
            : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <LayerTypeBadge type={el.type} />
          <span className={`truncate ${hidden ? 'line-through opacity-60' : ''}`}>
            {getLayerDisplayLabel(el)}
          </span>
        </div>
        <div
          className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity data-[pinned=true]:opacity-100"
          data-pinned={hidden || locked ? 'true' : 'false'}
        >
          <button
            type="button"
            data-testid={`layer-toggle-hide-${el.id}`}
            title={hidden ? 'Show Layer' : 'Hide Layer'}
            aria-label={hidden ? 'Show Layer' : 'Hide Layer'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleElementHidden(el.id);
            }}
            className={`w-5 h-5 rounded flex items-center justify-center cursor-pointer transition-colors ${
              hidden
                ? 'text-[var(--velum-accent)] bg-[var(--velum-accent-soft)]'
                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
            }`}
          >
            <IconEye className="w-3 h-3" />
          </button>
          <button
            type="button"
            data-testid={`layer-toggle-lock-${el.id}`}
            title={locked ? 'Unlock Layer' : 'Lock Layer'}
            aria-label={locked ? 'Unlock Layer' : 'Lock Layer'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleElementLocked(el.id);
            }}
            className={`w-5 h-5 rounded flex items-center justify-center cursor-pointer transition-colors ${
              locked
                ? 'text-[var(--velum-accent)] bg-[var(--velum-accent-soft)]'
                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
            }`}
          >
            {locked ? <IconLock className="w-3 h-3" /> : <IconUnlock className="w-3 h-3" />}
          </button>
        </div>
      </div>
    );
  };

  const quickFlowchartShapes = useMemo(
    () =>
      BASIC_FLOWCHART_SHAPES.filter((item) =>
        ['database-cylinder', 'document-card', 'parallelogram-io', 'cloud-node', 'rounded-pill'].includes(item.id)
      ),
    []
  );

  const activeFillTexture = useMemo(() => {
    if (primary) {
      if (primary.fillStyle === 'hachure') return 'hachure';
      if (primary.fillStyle === 'cross-hatch') return 'cross-hatch';
      if ((primary.fillOpacity ?? 100) < 75) return 'soft-wash';
      return 'solid';
    }
    if (sketchFillSoftWash) return 'soft-wash';
    if (sketchFillStyle === 'hachure') return 'hachure';
    if (sketchFillStyle === 'cross-hatch') return 'cross-hatch';
    return 'solid';
  }, [primary, sketchFillSoftWash, sketchFillStyle]);

  const activeRoughness = primary ? primary.roughness : sketchRoughness;

  const excalidrawTools: Array<{
    id: ElementType;
    label: string;
    shortcut: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'selection', label: 'Select', shortcut: '1', icon: IconSelect },
    { id: 'hand', label: 'Hand (Pan)', shortcut: 'H', icon: IconHand },
    { id: 'rectangle', label: 'Rectangle', shortcut: '2', icon: IconRect },
    { id: 'diamond', label: 'Diamond', shortcut: '3', icon: IconDiamond },
    { id: 'ellipse', label: 'Ellipse', shortcut: '4', icon: IconEllipse },
    { id: 'arrow', label: 'Arrow', shortcut: '5', icon: IconArrow },
    { id: 'line', label: 'Line', shortcut: '6', icon: IconLine },
  ];

  return (
    <div
      data-testid="sketch-design-shell"
      className="relative flex-1 min-h-0 w-full overflow-hidden bg-[var(--velum-canvas)]"
    >
      {/* FULL-BLEED OPEN EXCALIDRAW CANVAS */}
      <div className="relative w-full h-full overflow-hidden">
        {children}

        {/* TOP-LEFT EXCALIDRAW FLOATING NAVBAR: Overview + Menu + Board Title + Style */}
        {!zenMode && (
          <div
            data-testid="sketch-top-left-bar"
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex absolute top-3 left-3 z-30 items-center gap-1.5 select-none"
          >
            <div className="h-9 px-1 rounded-[10px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-sm flex items-center gap-0.5">
              <button
                type="button"
                data-testid="sketch-overview-btn"
                title="Back to Velum Overview"
                aria-label="Back to Velum Overview"
                onClick={onBackToOverview}
                className="h-7 px-2 rounded-[7px] flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
              >
                <VelumBrandMark className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline">Overview</span>
              </button>

              <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />

              <button
                type="button"
                data-testid="sketch-menu-btn"
                data-active={showMainMenu ? 'true' : 'false'}
                title="Sketch Menu"
                aria-label="Open Sketch Menu"
                onClick={() => {
                  closeOtherTransient();
                  onToggleMainMenu();
                }}
                className={`w-7 h-7 rounded-[7px] flex items-center justify-center cursor-pointer transition-colors ${
                  showMainMenu
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                <IconMenu className="w-4 h-4" />
              </button>

              <input
                type="text"
                data-testid="sketch-title-input"
                aria-label="Sketch Title"
                title={boardTitle}
                value={boardTitle}
                onChange={(e) => onChangeBoardTitle(e.target.value)}
                className="bg-transparent font-medium text-[12.5px] text-[var(--velum-ink)] w-28 md:w-36 truncate focus:outline-none focus:ring-1 focus:ring-[var(--velum-accent)] hover:bg-[var(--velum-surface-muted)]/60 rounded-[6px] px-1.5 h-7 transition-colors"
              />
            </div>

            <button
              type="button"
              data-testid="sketch-style-toggle-btn"
              title="Toggle Sketch Style & Properties"
              onClick={() => {
                const next = !manualStyleOpen;
                closeOtherTransient('style');
                setManualStyleOpen(next);
              }}
              className={`h-9 px-2.5 rounded-[10px] border shadow-sm text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                showLeftStylePanel
                  ? 'bg-[var(--velum-accent-soft)] border-[var(--velum-accent)] text-[var(--velum-accent)]'
                  : 'bg-[var(--velum-surface)] border-[var(--velum-border)] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
              }`}
            >
              <span
                className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                style={{ backgroundColor: primary?.strokeColor || sketchStrokeColor }}
              />
              <span className="hidden xl:inline">Style</span>
            </button>
          </div>
        )}

        {/* TOP-CENTER FLOATING EXCALIDRAW TOOL DOCK (ALL CORE TOOLS & SHAPES) */}
        {!zenMode && (
          <div
            role="toolbar"
            aria-label="Excalidraw Sketch Tools"
            data-testid="sketch-excalidraw-toolbar"
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex absolute top-3 left-1/2 -translate-x-1/2 z-30 items-center gap-0.5 p-1 rounded-[12px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-[0_6px_24px_rgba(15,23,42,0.10)] select-none max-w-[calc(100vw-24rem)]"
          >
            {/* Lock Tool */}
            <button
              type="button"
              data-testid="sketch-tool-lock"
              data-active={toolLocked ? 'true' : 'false'}
              title={toolLocked ? 'Keep selected tool active (Locked)' : 'Lock active tool after drawing'}
              onClick={() => {
                closeOtherTransient();
                onToggleToolLocked();
              }}
              className={`w-7.5 h-8 rounded-[7px] flex items-center justify-center cursor-pointer transition-colors ${
                toolLocked
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {toolLocked ? <IconLock className="w-3.5 h-3.5" /> : <IconUnlock className="w-3.5 h-3.5" />}
            </button>

            <div className="w-px h-5 bg-[var(--velum-border)] mx-0.5" />

            {excalidrawTools.map((item) => {
              const Icon = item.icon;
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`sketch-tool-${item.id}`}
                  data-active={active ? 'true' : 'false'}
                  title={`${item.label} (${item.shortcut})`}
                  onClick={() => {
                    closeOtherTransient();
                    onSelectTool(item.id);
                  }}
                  className={`relative w-8 h-8 rounded-[7px] flex items-center justify-center cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--velum-accent)] text-white shadow-xs'
                      : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  <Icon className="w-4 h-4 -translate-x-[1.5px] -translate-y-[1.5px]" />
                  <span className="absolute bottom-[2px] right-[3px] text-[7.5px] font-mono opacity-65 leading-none">
                    {item.shortcut}
                  </span>
                </button>
              );
            })}

            {/* Freedraw / Pen (P / 7) + Brush Popover */}
            <div className="relative">
              <button
                type="button"
                data-testid="sketch-tool-freedraw"
                data-active={tool === 'freedraw' || tool === 'highlighter' ? 'true' : 'false'}
                title="Draw / Pen (7 or P)"
                onClick={() => {
                  const wasPen = tool === 'freedraw' || tool === 'highlighter';
                  const nextPop = wasPen ? !showBrushPop : true;
                  closeOtherTransient('brush');
                  if (!wasPen) onSelectTool('freedraw');
                  setShowBrushPop(nextPop);
                }}
                className={`relative w-8 h-8 rounded-[7px] flex items-center justify-center cursor-pointer transition-colors ${
                  tool === 'freedraw' || tool === 'highlighter'
                    ? 'bg-[var(--velum-accent)] text-white shadow-xs'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                <IconPen className="w-4 h-4 -translate-x-[1.5px] -translate-y-[1.5px]" />
                <span className="absolute bottom-[2px] right-[3px] text-[7.5px] font-mono opacity-65 leading-none">
                  7
                </span>
              </button>
              {showBrushPop && (
                <div
                  data-testid="sketch-brush-popover"
                  className="absolute top-10 left-1/2 -translate-x-1/2 z-50 flex items-center gap-0.5 p-1 rounded-[10px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-xl whitespace-nowrap"
                >
                  {(
                    [
                      { id: 'fineliner' as SketchBrushStyle, label: 'Fineliner' },
                      { id: 'calligraphy' as SketchBrushStyle, label: 'Calligraphy' },
                      { id: 'highlighter' as SketchBrushStyle, label: 'Highlighter' },
                    ] as const
                  ).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      data-testid={`sketch-brush-${b.id}`}
                      onClick={() => {
                        onSelectBrushStyle(b.id);
                        setShowBrushPop(false);
                      }}
                      className={`h-7 px-2.5 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors ${
                        sketchBrushStyle === b.id
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Text (8 / T), Sticky (S), Frame (F) */}
            {(
              [
                { id: 'text' as ElementType, label: 'Text', shortcut: '8', icon: IconText },
                { id: 'sticky' as ElementType, label: 'Sticky Note', shortcut: 'S', icon: IconSticky },
                { id: 'frame' as ElementType, label: 'Frame', shortcut: 'F', icon: IconFrame },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`sketch-tool-${item.id}`}
                  data-active={active ? 'true' : 'false'}
                  title={`${item.label} (${item.shortcut})`}
                  onClick={() => {
                    closeOtherTransient();
                    onSelectTool(item.id);
                  }}
                  className={`relative w-8 h-8 rounded-[7px] flex items-center justify-center cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--velum-accent)] text-white shadow-xs'
                      : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  <Icon className="w-4 h-4 -translate-x-[1.5px] -translate-y-[1.5px]" />
                  <span className="absolute bottom-[2px] right-[3px] text-[7.5px] font-mono opacity-65 leading-none">
                    {item.shortcut}
                  </span>
                </button>
              );
            })}

            {/* Table */}
            <button
              type="button"
              data-testid="sketch-tool-table"
              title="Insert Editable Table (3×3)"
              onClick={() => {
                closeOtherTransient();
                onInsertTable();
              }}
              className="w-8 h-8 rounded-[7px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
            >
              <TableToolIcon className="w-4 h-4" />
            </button>

            {/* Image (9 / I) */}
            <button
              type="button"
              data-testid="sketch-tool-image"
              title="Insert Image (9 or I)"
              onClick={() => {
                closeOtherTransient();
                onTriggerImageUpload();
              }}
              className="relative w-8 h-8 rounded-[7px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
            >
              <IconImage className="w-4 h-4 -translate-x-[1.5px] -translate-y-[1.5px]" />
              <span className="absolute bottom-[2px] right-[3px] text-[7.5px] font-mono opacity-65 leading-none">
                9
              </span>
            </button>

            {/* Eraser (0 / E) */}
            <button
              type="button"
              data-testid="sketch-tool-eraser"
              data-active={tool === 'eraser' ? 'true' : 'false'}
              title="Eraser (0 or E)"
              onClick={() => {
                closeOtherTransient();
                onSelectTool('eraser');
              }}
              className={`relative w-8 h-8 rounded-[7px] flex items-center justify-center cursor-pointer transition-colors ${
                tool === 'eraser'
                  ? 'bg-[var(--velum-accent)] text-white shadow-xs'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconEraser className="w-4 h-4 -translate-x-[1.5px] -translate-y-[1.5px]" />
              <span className="absolute bottom-[2px] right-[3px] text-[7.5px] font-mono opacity-65 leading-none">
                0
              </span>
            </button>

            {/* Laser (K) */}
            <button
              type="button"
              data-testid="sketch-tool-laser"
              data-active={tool === 'laser' ? 'true' : 'false'}
              title="Laser Pointer (K)"
              onClick={() => {
                closeOtherTransient();
                onSelectTool('laser');
              }}
              className={`relative w-8 h-8 rounded-[7px] flex items-center justify-center cursor-pointer transition-colors ${
                tool === 'laser'
                  ? 'bg-[#E11D48] text-white shadow-xs'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconLaser className="w-4 h-4 -translate-x-[1.5px] -translate-y-[1.5px]" />
              <span className="absolute bottom-[2px] right-[3px] text-[7.5px] font-mono opacity-65 leading-none">
                K
              </span>
            </button>

            <div className="w-px h-5 bg-[var(--velum-border)] mx-0.5" />

            {/* More Flowchart & Sketch Shapes Popover */}
            <div className="relative">
              <button
                type="button"
                data-testid="sketch-more-shapes-btn"
                data-active={showMoreShapesPop ? 'true' : 'false'}
                title="More Flowchart & Sketch Shapes"
                onClick={() => {
                  const next = !showMoreShapesPop;
                  closeOtherTransient('more');
                  setShowMoreShapesPop(next);
                }}
                className={`h-8 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11.5px] font-medium cursor-pointer transition-colors ${
                  showMoreShapesPop
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                <IconMoreHorizontal className="w-4 h-4" />
              </button>

              {showMoreShapesPop && (
                <div
                  data-testid="sketch-more-shapes-popover"
                  className="absolute top-10 right-0 z-50 w-60 p-2 rounded-[12px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-xl space-y-2"
                >
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-1">
                    Flowchart &amp; Callouts
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {quickFlowchartShapes.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        data-testid={`sketch-more-shape-${b.id}`}
                        onClick={() => {
                          onInsertElement(
                            createBasicLibraryElement(b, viewportCenter, theme),
                            `Insert ${b.label}`
                          );
                          setShowMoreShapesPop(false);
                        }}
                        className="h-14 px-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] flex flex-col items-center justify-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer transition-colors"
                      >
                        <SketchAssetGlyph id={b.id} />
                        <span className="text-[10px] font-medium leading-none truncate max-w-full">
                          {b.id === 'database-cylinder'
                            ? 'Cylinder'
                            : b.id === 'document-card'
                            ? 'Document'
                            : b.id === 'parallelogram-io'
                            ? 'I/O Data'
                            : b.id === 'cloud-node'
                            ? 'Cloud'
                            : 'Pill'}
                        </span>
                      </button>
                    ))}
                    <button
                      type="button"
                      data-testid="sketch-more-shape-callout"
                      onClick={() => {
                        onInsertElement(
                          createCalloutPinElement(viewportCenter, allPageElements, theme, 'Annotation', 1),
                          `Insert Callout #${nextCalloutNum}`
                        );
                        setShowMoreShapesPop(false);
                      }}
                      className="h-14 px-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] flex flex-col items-center justify-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer transition-colors"
                    >
                      <SketchAssetGlyph id="callout" calloutNum={nextCalloutNum} />
                      <span className="text-[10px] font-medium leading-none">
                        Pin #{nextCalloutNum}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Ink -> Shape Toggle */}
            <button
              type="button"
              data-testid="sketch-bottom-ink-to-shape"
              aria-pressed={smartShapeAssist}
              title="Ink → Shape Assist"
              onClick={onToggleSmartShapeAssist}
              className={`h-8 px-2 rounded-[7px] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                smartShapeAssist
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconSpark className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Ink→Shape</span>
            </button>
          </div>
        )}

        {/* TOP-RIGHT EXCALIDRAW FLOATING CLUSTER: Pages | Share | [Library | Comments | Present] */}
        {!zenMode && (
          <div
            data-testid="sketch-top-right-bar"
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex absolute top-3 right-3 z-30 items-center gap-1.5 select-none"
          >
            {/* Pages Quick Switcher */}
            <div className="relative">
              <button
                type="button"
                data-testid="sketch-pages-btn"
                onClick={() => {
                  const next = !showPagesPop;
                  closeOtherTransient('pages');
                  setShowPagesPop(next);
                }}
                className={`h-9 px-2.5 rounded-[10px] border shadow-sm text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  showPagesPop
                    ? 'bg-[var(--velum-accent-soft)] border-[var(--velum-accent)] text-[var(--velum-accent)]'
                    : 'bg-[var(--velum-surface)] border-[var(--velum-border)] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                <IconLayers className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                <span className="max-w-[78px] truncate">{activePage?.name || 'Page 1'}</span>
                <IconChevronDown className="w-3 h-3 opacity-60" />
              </button>

              {showPagesPop && (
                <div
                  data-testid="sketch-pages-popover"
                  className="absolute top-11 right-0 z-50 w-56 p-2 rounded-[12px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-xl space-y-2"
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Pages
                    </span>
                    <button
                      type="button"
                      data-testid="sketch-add-page-btn"
                      onClick={() => {
                        onAddPage();
                        setShowPagesPop(false);
                      }}
                      className="text-[11px] font-medium text-[var(--velum-accent)] hover:underline cursor-pointer"
                    >
                      + New
                    </button>
                  </div>
                  <div className="space-y-0.5 max-h-40 overflow-y-auto velum-thin-scroll">
                    {pages.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        data-testid={`sketch-page-item-${p.id}`}
                        onClick={() => {
                          onSelectPage(p.id);
                          setShowPagesPop(false);
                        }}
                        className={`w-full h-7 px-2 rounded-[6px] flex items-center justify-between text-[12px] cursor-pointer transition-colors ${
                          p.id === activePageId
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                            : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        <span className="truncate">{p.name}</span>
                        <span className="font-mono-tabular text-[10px] opacity-70">
                          {p.id === activePageId
                            ? allPageElements.length
                            : p.elements.filter((e) => !e.isDeleted).length}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="pt-1.5 border-t border-[var(--velum-border)]">
                    <button
                      type="button"
                      data-testid="sketch-load-sample-btn"
                      onClick={() => {
                        onLoadSampleBoard();
                        setShowPagesPop(false);
                      }}
                      className="w-full h-7 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
                    >
                      Load Sample Sketch
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Share */}
            <button
              type="button"
              data-testid="sketch-share-btn"
              title="Share & Export Sketch"
              onClick={() => {
                closeOtherTransient();
                onOpenShare();
              }}
              className="h-9 px-3 rounded-[10px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-white shadow-sm text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <IconShare className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Share</span>
            </button>

            {/* Right Panel Segmented Cluster: Library | Comments | Present */}
            <div className="h-9 px-1 rounded-[10px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-sm flex items-center gap-0.5">
              <button
                type="button"
                data-testid="sketch-library-btn"
                title="Sketch Library, Templates & Layers"
                onClick={() => {
                  const next = !showLibraryDrawer;
                  closeOtherTransient('library');
                  setShowLibraryDrawer(next);
                }}
                className={`h-7 px-2 rounded-[7px] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  showLibraryDrawer
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                    : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                <IconLibrary className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Library</span>
              </button>

              <button
                type="button"
                data-testid="sketch-comments-btn"
                title="Comments & Canvas Threads (C)"
                onClick={() => {
                  const next = !showCommentsPanel;
                  closeOtherTransient('comments');
                  setShowCommentsPanel(next);
                }}
                className={`h-7 px-2 rounded-[7px] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  showCommentsPanel
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                    : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                <IconComment className="w-3.5 h-3.5" />
                {unresolvedCommentCount > 0 && (
                  <span className="font-mono-tabular text-[10px] font-semibold px-1 rounded bg-[var(--velum-accent)] text-white">
                    {unresolvedCommentCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                data-testid="sketch-present-btn"
                title="Present Frames"
                onClick={() => {
                  closeOtherTransient();
                  onStartPresent();
                }}
                className="h-7 px-2 rounded-[7px] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <IconPlay className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* LEFT FLOATING EXCALIDRAW PROPERTIES & SKETCH STYLE PANEL (NON-BLOCKING) */}
        {showLeftStylePanel && (
          <aside
            data-testid="sketch-excalidraw-inspector"
            aria-label="Excalidraw Sketch Style Properties"
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex absolute top-14 left-3 z-30 w-[248px] max-h-[calc(100dvh-160px)] flex-col rounded-[12px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-[0_8px_28px_rgba(15,23,42,0.12)] select-none overflow-hidden"
          >
            <div className="h-9 px-3 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
              <span className="text-[11.5px] font-semibold text-[var(--velum-ink)]">
                {primary
                  ? selectedElements.length > 1
                    ? `${selectedElements.length} Selected`
                    : 'Element Style'
                  : 'Sketch Style'}
              </span>
              {(manualStyleOpen || rightOpen) && (
                <button
                  type="button"
                  aria-label="Close Style Panel"
                  onClick={() => {
                    setManualStyleOpen(false);
                    if (rightOpen) onToggleRight();
                  }}
                  className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  <IconClose className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto velum-thin-scroll p-3 space-y-3 text-[11.5px]">
              {/* Stroke Color */}
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                  Stroke
                </div>
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="flex items-center gap-1 shrink-0">
                    {QUICK_STROKE_SWATCHES.map((hex) => {
                      const active =
                        (primary?.strokeColor || sketchStrokeColor).toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          title={hex}
                          onClick={() => {
                            if (primary) {
                              onPatchSelected({ strokeColor: hex }, 'Stroke Color');
                            } else {
                              onSelectSketchStrokeColor(hex);
                            }
                          }}
                          className={`w-5 h-5 rounded-[5px] border cursor-pointer transition-transform ${
                            active
                              ? 'border-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)] scale-110'
                              : 'border-black/15 dark:border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    aria-label="Stroke hex"
                    data-testid="sketch-inspector-stroke-hex"
                    value={strokeHexInput}
                    onChange={(e) => setStrokeHexInput(e.target.value)}
                    onBlur={commitStrokeHex}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        commitStrokeHex();
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                    className="min-w-0 flex-1 h-6 px-1.5 rounded-[5px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] font-mono-tabular text-[10px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                  />
                </div>
              </div>

              {/* Background Fill */}
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                  Background
                </div>
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="flex items-center gap-1 shrink-0">
                    {QUICK_FILL_SWATCHES.map((hex) => {
                      const active =
                        (primary?.backgroundColor ?? sketchFillColor).toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          title={hex === 'transparent' ? 'No Fill' : hex}
                          onClick={() => {
                            if (primary) {
                              onPatchSelected({ backgroundColor: hex }, 'Fill Color');
                            } else {
                              onSelectSketchFillColor(hex);
                            }
                          }}
                          className={`w-5 h-5 rounded-[5px] border cursor-pointer transition-transform ${
                            active
                              ? 'border-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)] scale-110'
                              : 'border-black/15 dark:border-white/20 hover:scale-105'
                          }`}
                          style={{
                            background:
                              hex === 'transparent'
                                ? 'repeating-conic-gradient(#cbd5e1 0% 25%, transparent 0% 50%) 50% / 8px 8px'
                                : hex,
                          }}
                        />
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    aria-label="Fill hex"
                    data-testid="sketch-inspector-fill-hex"
                    value={fillHexInput}
                    onChange={(e) => setFillHexInput(e.target.value)}
                    onBlur={commitFillHex}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        commitFillHex();
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                    className="min-w-0 flex-1 h-6 px-1.5 rounded-[5px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] font-mono-tabular text-[10px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                  />
                </div>
              </div>

              {/* Fill Texture: Solid / Hachure / Cross-Hatch / Soft Wash */}
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                  Fill
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      { id: 'hachure', label: 'Hatch' },
                      { id: 'cross-hatch', label: 'Cross' },
                      { id: 'solid', label: 'Solid' },
                      { id: 'soft-wash', label: 'Wash' },
                    ] as const
                  ).map((tex) => (
                    <button
                      key={tex.id}
                      type="button"
                      data-testid={`sketch-fill-texture-${tex.id}`}
                      onClick={() => {
                        if (primary) {
                          if (tex.id === 'soft-wash') {
                            onPatchSelected({ fillStyle: 'solid', fillOpacity: 44 }, 'Soft Wash');
                          } else {
                            onPatchSelected({ fillStyle: tex.id, fillOpacity: 100 }, 'Fill Texture');
                          }
                        } else {
                          onChangeSketchFillTexture(tex.id);
                        }
                      }}
                      className={`h-7 rounded-[6px] text-[10.5px] font-medium cursor-pointer transition-colors ${
                        activeFillTexture === tex.id
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      {tex.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sloppiness / Stroke Feel */}
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                  Sloppiness
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { r: 0 as RoughnessLevel, label: 'Architect' },
                      { r: 1 as RoughnessLevel, label: 'Artist' },
                      { r: 2 as RoughnessLevel, label: 'Cartoonist' },
                    ] as const
                  ).map((feel) => (
                    <button
                      key={feel.r}
                      type="button"
                      data-testid={`sketch-roughness-${feel.r}`}
                      onClick={() => {
                        if (primary) {
                          onPatchSelected({ roughness: feel.r }, 'Stroke Feel');
                        } else {
                          onChangeSketchRoughness(feel.r);
                        }
                      }}
                      className={`h-7 px-1 rounded-[6px] text-[10px] font-medium cursor-pointer transition-colors truncate ${
                        activeRoughness === feel.r
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      {feel.label}
                    </button>
                  ))}
                </div>
              </div>

              {primary ? (
                <>
                  {/* Stroke Width & Style */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                        Width
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {[1.5, 2.5, 4].map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => onPatchSelected({ strokeWidth: w }, 'Stroke Width')}
                            className={`h-6.5 rounded-[5px] font-mono-tabular text-[10px] font-medium cursor-pointer ${
                              Math.abs(primary.strokeWidth - w) < 0.3
                                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                                : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                            }`}
                          >
                            {w}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                        Edges
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onPatchSelected({ roundness: false, borderRadius: 0 }, 'Sharp Edges')
                          }
                          className={`h-6.5 rounded-[5px] text-[10px] font-medium cursor-pointer ${
                            !primary.roundness && (primary.borderRadius ?? 0) === 0
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          Sharp
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onPatchSelected({ roundness: true, borderRadius: 12 }, 'Round Edges')
                          }
                          className={`h-6.5 rounded-[5px] text-[10px] font-medium cursor-pointer ${
                            primary.roundness || (primary.borderRadius ?? 0) > 0
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          Round
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Stroke Style */}
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'solid' as StrokeStyle, label: 'Solid' },
                        { id: 'dashed' as StrokeStyle, label: 'Dashed' },
                        { id: 'dotted' as StrokeStyle, label: 'Dotted' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onPatchSelected({ strokeStyle: st.id }, 'Stroke Style')}
                        className={`h-6.5 rounded-[5px] text-[10.5px] font-medium cursor-pointer ${
                          primary.strokeStyle === st.id
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                            : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  {/* Typography */}
                  <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                      Font &amp; Text
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 1 as FontFamilyId, label: 'Hand' },
                          { id: 2 as FontFamilyId, label: 'Sans' },
                          { id: 3 as FontFamilyId, label: 'Code' },
                        ] as const
                      ).map((ff) => (
                        <button
                          key={ff.id}
                          type="button"
                          onClick={() => onPatchSelected({ fontFamily: ff.id }, 'Font Family')}
                          className={`h-6.5 rounded-[5px] text-[10.5px] font-medium cursor-pointer ${
                            (primary.fontFamily ?? 1) === ff.id
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          {ff.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="flex items-center gap-1">
                        {[14, 18, 26].map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => onPatchSelected({ fontSize: sz }, 'Font Size')}
                            className={`flex-1 h-6 rounded-[5px] font-mono-tabular text-[10px] font-medium cursor-pointer ${
                              Math.round(primary.fontSize || 16) === sz
                                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                                : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                            }`}
                          >
                            {sz === 14 ? 'S' : sz === 18 ? 'M' : 'L'}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: 'left' as const, label: 'Align Text Left', icon: IconAlignLeft },
                            { id: 'center' as const, label: 'Align Text Center', icon: IconAlignCenterH },
                            { id: 'right' as const, label: 'Align Text Right', icon: IconAlignRight },
                          ] as const
                        ).map((al) => {
                          const AlignIcon = al.icon;
                          return (
                            <button
                              key={al.id}
                              type="button"
                              title={al.label}
                              aria-label={al.label}
                              onClick={() => onPatchSelected({ textAlign: al.id }, 'Text Align')}
                              className={`flex-1 h-6 rounded-[5px] flex items-center justify-center cursor-pointer ${
                                (primary.textAlign ?? 'center') === al.id
                                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                                  : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)]'
                              }`}
                            >
                              <AlignIcon className="w-3.5 h-3.5" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Opacity & Effects */}
                  <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                        Opacity
                      </span>
                      <span className="font-mono-tabular text-[10.5px] text-[var(--velum-ink-muted)]">
                        {Math.round(primary.opacity ?? 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Opacity"
                      min={10}
                      max={100}
                      value={Math.round(primary.opacity ?? 100)}
                      onChange={(e) =>
                        onPatchSelected({ opacity: Number(e.target.value) }, 'Opacity')
                      }
                      className="w-full accent-[var(--velum-accent)] cursor-pointer"
                    />
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'none' as ElementShadow, label: 'Flat' },
                          { id: 'subtle' as ElementShadow, label: 'Soft' },
                          { id: 'lifted' as ElementShadow, label: 'Lifted' },
                        ] as const
                      ).map((sh) => (
                        <button
                          key={sh.id}
                          type="button"
                          onClick={() => onPatchSelected({ shadow: sh.id }, 'Shadow')}
                          className={`h-6 rounded-[5px] text-[10px] font-medium cursor-pointer ${
                            (primary.shadow ?? 'none') === sh.id
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          {sh.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Align & Actions */}
                  <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
                    <div className="grid grid-cols-6 gap-1">
                      {(
                        [
                          { id: 'left' as const, label: 'Align Left', icon: IconAlignLeft },
                          { id: 'center' as const, label: 'Align Center', icon: IconAlignCenterH },
                          { id: 'right' as const, label: 'Align Right', icon: IconAlignRight },
                          { id: 'top' as const, label: 'Align Top', icon: IconAlignTop },
                          { id: 'middle' as const, label: 'Align Middle', icon: IconAlignMiddleV },
                          { id: 'bottom' as const, label: 'Align Bottom', icon: IconAlignBottom },
                        ] as const
                      ).map((a) => {
                        const Icon = a.icon;
                        return (
                          <button
                            key={a.id}
                            type="button"
                            title={a.label}
                            onClick={() => onAlign(a.id)}
                            className="h-6.5 rounded-[5px] flex items-center justify-center bg-[var(--velum-surface-muted)]/60 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </button>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {onDuplicate && (
                        <button
                          type="button"
                          title="Duplicate"
                          onClick={onDuplicate}
                          className="h-7 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer"
                        >
                          <IconCopy className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {onFlip && (
                        <>
                          <button
                            type="button"
                            title="Flip Horizontal"
                            onClick={() => onFlip('horizontal')}
                            className="h-7 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer"
                          >
                            <IconFlipHorizontal className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Flip Vertical"
                            onClick={() => onFlip('vertical')}
                            className="h-7 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer"
                          >
                            <IconFlipVertical className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {onToggleGroup && (
                        <button
                          type="button"
                          title="Group / Ungroup"
                          onClick={onToggleGroup}
                          className="h-7 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer"
                        >
                          <IconGroup className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isSingle && (
                        <button
                          type="button"
                          title="Delete"
                          onClick={() => onDeleteElement(primary.id)}
                          className="h-7 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 flex items-center justify-center cursor-pointer"
                        >
                          <IconTrash className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {onReorderLayer && (
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => onReorderLayer('front')}
                          className="h-6.5 rounded-[5px] bg-[var(--velum-surface-muted)] text-[10.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          To Front
                        </button>
                        <button
                          type="button"
                          onClick={() => onReorderLayer('back')}
                          className="h-6.5 rounded-[5px] bg-[var(--velum-surface-muted)] text-[10.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          To Back
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                /* Canvas & Curated Sketch Palettes (Nothing Selected) */
                <>
                  <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                      Curated Ink Palettes
                    </div>
                    <div className="space-y-1">
                      {SKETCH_CURATED_PALETTES.map((pal) => {
                        const active = activePalette.id === pal.id;
                        return (
                          <button
                            key={pal.id}
                            type="button"
                            data-testid={`sketch-palette-${pal.id}`}
                            onClick={() => onApplySketchPalette(pal.id)}
                            className={`w-full px-2 py-1.5 rounded-[8px] border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              active
                                ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]/55'
                                : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)]'
                            }`}
                          >
                            <span className="text-[11px] font-medium text-[var(--velum-ink)] truncate">
                              {pal.label}
                            </span>
                            <span className="flex items-center gap-1 shrink-0">
                              <span
                                className="w-3 h-3 rounded-full border border-black/15"
                                style={{ backgroundColor: pal.canvasBg }}
                              />
                              <span
                                className="w-3 h-3 rounded-full border border-black/15"
                                style={{ backgroundColor: pal.defaultInk }}
                              />
                              <span
                                className="w-3 h-3 rounded-full border border-black/15"
                                style={{ backgroundColor: pal.accent }}
                              />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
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
                          onClick={() => onChangeSketchHeadingFont(hf.id)}
                          className={`h-6.5 rounded-[5px] text-[10.5px] font-medium cursor-pointer ${
                            sketchHeadingFont === hf.id
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          {hf.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                      Paper Ruling
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'dots' as CanvasGridStyle, label: 'Dots' },
                          { id: 'grid' as CanvasGridStyle, label: 'Graph' },
                          { id: 'none' as CanvasGridStyle, label: 'Blank' },
                        ] as const
                      ).map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => onSetGridStyle(g.id)}
                          className={`h-6.5 rounded-[5px] text-[10.5px] font-medium cursor-pointer ${
                            gridStyle === g.id
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                      Canvas Paper
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                      {CANVAS_FILL_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.label}
                          onClick={() => onSetCanvasBackground(sw.hex)}
                          className={`h-6 rounded-[5px] border cursor-pointer ${
                            canvasBackground.toLowerCase() === sw.hex.toLowerCase()
                              ? 'border-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]'
                              : 'border-[var(--velum-border-strong)]'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </aside>
        )}

        {/* RIGHT FLOATING EXCALIDRAW LIBRARY & SKETCH KIT DRAWER (AUTO-DISMISS ON CANVAS CLICK) */}
        {!zenMode && showLibraryDrawer && (
          <aside
            data-testid="sketch-library-drawer"
            aria-label="Sketch Shapes and Library"
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex absolute top-14 right-3 z-30 w-[280px] max-h-[calc(100dvh-160px)] flex-col rounded-[12px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-[0_8px_30px_rgba(15,23,42,0.14)] select-none overflow-hidden"
          >
            {/* Header Tabs: Library | Templates | Layers */}
            <div className="h-10 px-2 border-b border-[var(--velum-border)] flex items-center justify-between gap-1 shrink-0">
              <div className="flex items-center gap-0.5">
                {(
                  [
                    { id: 'library' as const, label: 'Library' },
                    { id: 'templates' as const, label: 'Templates' },
                    { id: 'layers' as const, label: 'Layers' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`sketch-library-tab-${tab.id}`}
                    onClick={() => setLibraryTab(tab.id)}
                    className={`h-7 px-2 rounded-[6px] text-[11.5px] font-medium cursor-pointer transition-colors ${
                      libraryTab === tab.id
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
                aria-label="Close Library"
                onClick={() => setShowLibraryDrawer(false)}
                className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            </div>

            {libraryTab === 'library' ? (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <div className="p-2.5 border-b border-[var(--velum-border)] shrink-0">
                  <div className="relative">
                    <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={assetQuery}
                      onChange={(e) => setAssetQuery(e.target.value)}
                      placeholder="Search shapes, wireframes..."
                      className="w-full h-7 pl-8 pr-2.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto velum-thin-scroll p-2.5 space-y-4">
                  {/* Flowchart & Excalidraw Shapes */}
                  {flowchartAssets.length > 0 && (
                    <section className="space-y-1.5">
                      <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-0.5">
                        Flowchart &amp; Shapes
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {flowchartAssets.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`sketch-asset-${item.id}`}
                            onClick={item.insert}
                            className="h-[64px] px-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:bg-[var(--velum-accent-soft)] hover:border-[var(--velum-accent)] flex flex-col items-center justify-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer transition-colors"
                          >
                            <SketchAssetGlyph id={item.id} />
                            <span className="text-[10px] font-medium truncate max-w-full leading-none">
                              {item.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Connectors */}
                  {connectorAssets.length > 0 && (
                    <section className="space-y-1.5">
                      <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-0.5">
                        Connectors
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {connectorAssets.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            data-testid={`sketch-connector-${c.id}`}
                            onClick={() => {
                              onInsertElement(
                                createConnectorPresetElement(c, viewportCenter, theme),
                                `Insert ${c.label}`
                              );
                              setShowLibraryDrawer(false);
                            }}
                            className="h-9 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:bg-[var(--velum-accent-soft)] hover:border-[var(--velum-accent)] flex items-center gap-1.5 text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer transition-colors"
                          >
                            <IconArrow className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{c.label}</span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Sketch Kit: Callouts, Bubbles, Braces, Storyboard */}
                  {sketchCalloutAssets.length > 0 && (
                    <section className="space-y-1.5">
                      <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-0.5">
                        Sketch Kit
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {sketchCalloutAssets.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`sketch-asset-${item.id}`}
                            onClick={item.insert}
                            className="h-[64px] px-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:bg-[var(--velum-accent-soft)] hover:border-[var(--velum-accent)] flex flex-col items-center justify-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer transition-colors"
                          >
                            <SketchAssetGlyph id={item.id} calloutNum={nextCalloutNum} />
                            <span className="text-[10px] font-medium truncate max-w-full leading-none">
                              {item.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Lo-Fi Wireframes */}
                  {wireframeAssets.length > 0 && (
                    <section className="space-y-1.5">
                      <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-0.5">
                        Lo-Fi Wireframes
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {wireframeAssets.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`sketch-asset-${item.id}`}
                            onClick={item.insert}
                            className="h-[64px] px-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:bg-[var(--velum-accent-soft)] hover:border-[var(--velum-accent)] flex flex-col items-center justify-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer transition-colors"
                          >
                            <SketchAssetGlyph id={item.id} />
                            <span className="text-[10px] font-medium truncate max-w-full leading-none">
                              {item.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              </div>
            ) : libraryTab === 'templates' ? (
              <div className="flex-1 overflow-y-auto velum-thin-scroll p-2.5 space-y-2">
                {sketchStarterTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    data-testid={`sketch-template-${tpl.id}`}
                    onClick={() => {
                      onApplySketchTemplate?.(tpl.id);
                      setShowLibraryDrawer(false);
                    }}
                    className="w-full p-2.5 rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 text-left space-y-0.5 cursor-pointer transition-colors"
                  >
                    <div className="text-[12px] font-semibold text-[var(--velum-ink)]">
                      {tpl.title}
                    </div>
                    <div className="text-[11px] text-[var(--velum-ink-secondary)] line-clamp-2">
                      {tpl.description}
                    </div>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    onLoadSampleBoard();
                    setShowLibraryDrawer(false);
                  }}
                  className="w-full h-8 rounded-[8px] border border-dashed border-[var(--velum-border-strong)] hover:border-[var(--velum-accent)] text-[11.5px] font-medium text-[var(--velum-accent)] cursor-pointer transition-colors"
                >
                  + Open Sample Sketch in New Page
                </button>
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <div className="px-3 pt-2.5 pb-1.5 flex items-center justify-between shrink-0">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Elements ({allPageElements.length})
                  </span>
                </div>
                <div
                  data-testid="sketch-layers-tree"
                  className="flex-1 overflow-y-auto velum-thin-scroll px-2 pb-3 space-y-0.5"
                >
                  {allPageElements.length === 0 ? (
                    <div className="px-2 py-6 text-center text-[11.5px] text-[var(--velum-ink-muted)]">
                      No elements on this page yet.
                    </div>
                  ) : (
                    <>
                      {layerTree.grouped.map(({ frame, children: kids }) => (
                        <div key={frame.id} className="space-y-0.5">
                          {renderLayerRow(frame, false)}
                          {kids.map((child) => renderLayerRow(child, true))}
                        </div>
                      ))}
                      {layerTree.standalone.map((el) => renderLayerRow(el, false))}
                    </>
                  )}
                </div>
              </div>
            )}
          </aside>
        )}

        {/* RIGHT FLOATING SKETCH COMMENTS PANEL (AUTO-DISMISS ON CANVAS CLICK) */}
        {!zenMode && showCommentsPanel && (
          <aside
            data-testid="sketch-comments-drawer"
            aria-label="Sketch Comments"
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex absolute top-14 right-3 z-30 w-[296px] max-h-[calc(100dvh-160px)] flex-col rounded-[12px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-[0_8px_30px_rgba(15,23,42,0.14)] select-none overflow-hidden"
          >
            <div className="h-10 px-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--velum-ink)]">
                <IconComment className="w-3.5 h-3.5 text-[var(--velum-accent)]" />
                <span>Comments</span>
                <span className="font-mono-tabular text-[10.5px] text-[var(--velum-ink-muted)]">
                  ({comments.length})
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="sketch-pin-comment-btn"
                  onClick={() => {
                    setShowCommentsPanel(false);
                    onPinCommentMode();
                  }}
                  className="h-6 px-2 rounded-[6px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-white text-[11px] font-medium cursor-pointer transition-colors"
                >
                  + Pin
                </button>
                <button
                  type="button"
                  aria-label="Close Comments"
                  onClick={() => setShowCommentsPanel(false)}
                  className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  <IconClose className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-2.5 border-b border-[var(--velum-border)] space-y-2 shrink-0">
              <div className="relative">
                <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  data-testid="sketch-comments-search"
                  value={commentsQuery}
                  onChange={(e) => setCommentsQuery(e.target.value)}
                  placeholder="Quick search..."
                  className="w-full h-7 pl-8 pr-2.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCommentsSort('date')}
                    className={`px-2 py-0.5 rounded-[5px] cursor-pointer ${
                      commentsSort === 'date'
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    Sort by date
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommentsSort('unread')}
                    className={`px-2 py-0.5 rounded-[5px] cursor-pointer ${
                      commentsSort === 'unread'
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    Unread
                  </button>
                </div>
                <label className="inline-flex items-center gap-1 text-[var(--velum-ink-muted)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showResolvedComments}
                    onChange={(e) => setShowResolvedComments(e.target.checked)}
                    className="rounded accent-[var(--velum-accent)]"
                  />
                  <span>Resolved</span>
                </label>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto velum-thin-scroll p-2.5 space-y-2">
              {visibleComments.length === 0 ? (
                <div className="py-8 px-3 text-center space-y-2">
                  <p className="text-[12px] text-[var(--velum-ink-muted)]">
                    {comments.length === 0
                      ? 'No canvas comments yet. Click + Pin and click anywhere on your sketch.'
                      : 'No matching comments in this filter.'}
                  </p>
                </div>
              ) : (
                visibleComments.map((cmt, idx) => {
                  const isActiveThread = activeCommentId === cmt.id;
                  const draft = replyDrafts[cmt.id] || '';
                  return (
                    <div
                      key={cmt.id}
                      data-testid={`sketch-comment-thread-${cmt.id}`}
                      className={`p-2.5 rounded-[9px] border space-y-2 transition-colors ${
                        isActiveThread
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]/25'
                          : cmt.resolved
                          ? 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 opacity-75'
                          : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectComment?.(cmt.id)}
                          className="text-[11.5px] font-semibold text-[var(--velum-ink)] hover:text-[var(--velum-accent)] truncate text-left cursor-pointer"
                        >
                          {cmt.anchoredLabel || `Thread #${idx + 1}`}
                        </button>
                        <button
                          type="button"
                          title={cmt.resolved ? 'Reopen thread' : 'Resolve thread'}
                          onClick={() => onToggleResolveComment(cmt.id)}
                          className="h-5 px-1.5 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[10.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <IconCheck className="w-2.5 h-2.5" />
                          <span>{cmt.resolved ? 'Reopen' : 'Resolve'}</span>
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        {cmt.messages.map((m) => (
                          <div key={m.id} className="text-[11.5px] leading-snug text-[var(--velum-ink-secondary)]">
                            <span className="font-semibold text-[var(--velum-ink)]">{m.author}</span>{' '}
                            <span className="text-[10px] text-[var(--velum-ink-muted)]">· {m.timestamp}</span>
                            <div className="mt-0.5">{m.text}</div>
                          </div>
                        ))}
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!draft.trim()) return;
                          onReplyToComment(cmt.id, draft.trim());
                          setReplyDrafts((prev) => ({ ...prev, [cmt.id]: '' }));
                        }}
                        className="flex items-center gap-1 pt-1"
                      >
                        <input
                          type="text"
                          value={draft}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [cmt.id]: e.target.value }))
                          }
                          placeholder="Reply..."
                          className="flex-1 min-w-0 h-6.5 px-2 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[11px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
                        />
                        <button
                          type="submit"
                          aria-label="Send reply"
                          className="h-6.5 px-2 rounded-[6px] bg-[var(--velum-accent)] text-white text-[10.5px] font-semibold cursor-pointer shrink-0"
                        >
                          Send
                        </button>
                      </form>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}

        {/* BOTTOM-LEFT FLOATING EXCALIDRAW ZOOM & UNDO/REDO STRIP */}
        {!zenMode && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex absolute bottom-3 left-3 z-30 items-center gap-1.5 select-none"
          >
            <div
              data-testid="sketch-zoom-strip"
              className="h-8 px-1 rounded-[9px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-sm flex items-center gap-0.5 text-[11.5px]"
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
                title="Reset zoom to 100%"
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
                data-testid="sketch-toggle-map-btn"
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

            <div className="h-8 px-1 rounded-[9px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-sm flex items-center gap-0.5">
              <button
                type="button"
                aria-label="Undo"
                title="Undo (⌘Z)"
                disabled={!canUndo}
                onClick={onUndo}
                className="w-6.5 h-6.5 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] disabled:opacity-35 cursor-pointer"
              >
                <IconUndo className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Redo"
                title="Redo (⇧⌘Z)"
                disabled={!canRedo}
                onClick={onRedo}
                className="w-6.5 h-6.5 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] disabled:opacity-35 cursor-pointer"
              >
                <IconRedo className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* BOTTOM-RIGHT FLOATING HISTORY & ZEN FOCUS STRIP */}
        {!zenMode && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex absolute bottom-3 right-3 z-30 items-center gap-1.5 select-none"
          >
            <button
              type="button"
              data-testid="sketch-history-btn"
              onClick={onOpenHistory}
              title="Version History"
              className="h-8 px-2.5 rounded-[9px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-sm text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <IconHistory className="w-3.5 h-3.5" />
              <span>History</span>
            </button>
            {onToggleZenFocus && (
              <button
                type="button"
                data-testid="sketch-zen-btn"
                aria-pressed={zenFocusActive}
                title="Zen Focus (press Z)"
                onClick={onToggleZenFocus}
                className={`h-8 px-2.5 rounded-[9px] border shadow-sm text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  zenFocusActive
                    ? 'bg-[var(--velum-accent-soft)] border-[var(--velum-accent)] text-[var(--velum-accent)]'
                    : 'bg-[var(--velum-surface)] border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                <span>Zen</span>
                <kbd className="font-mono-tabular text-[10px] opacity-65">Z</kbd>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
