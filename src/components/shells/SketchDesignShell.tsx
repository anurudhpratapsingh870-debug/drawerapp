import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Lock,
  Menu,
  MessageSquare,
  Moon,
  MoreHorizontal,
  Play,
  Redo2,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Undo2,
} from 'lucide-react';
import { HdStudioBadge } from '../icons/HdUiIcons';
import { CanvasAiPopover } from '../canvas-objects/CanvasAiPopover';
import { authorizedFetch } from '../../services/clientAuth';
import { appendE2eeKeyToUrl, generateTraceE2eeKey } from '../../utils/traceE2ee';
import {
  ArrowheadType,
  ArrowRouting,
  CanvasGridStyle,
  CommentThread,
  ElementShadow,
  ElementType,
  ExcalidrawElement,
  FillStyle,
  FontFamilyId,
  LibraryComponent,
  LocalSaveStatus,
  RoughnessLevel,
  ScenePage,
  SketchBrushStyle,
  SketchHeadingFont,
  SketchPaletteId,
  StrokeStyle,
} from '../../types/excalidraw';
import {
  SKETCH_FONT_FAMILIES,
  SKETCH_FONT_SIZE_PRESETS,
  SKETCH_STROKE_WIDTHS,
} from '../../utils/sketchDefaults';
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
import { CalqueAccordionItem, CalqueCheckbox } from '../ui/VelumPrimitives';
import { Select } from '@/src/components/ui';
import { CANVAS_TEMPLATES, CanvasTemplateId } from '../../utils/canvasTemplates';
import { SKETCH_FRAME_PRESETS, SketchFramePreset, getOrderedSlideFrames } from '../../utils/sketchPlusEngine';
import {
  buildCuratedTechnicalPacks,
  parseExcalidrawLibJSON,
  serializeToExcalidrawLibJSON,
} from '../../utils/excalidrawLib';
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
  IconSun,
  IconMoon,
  IconText,
  IconTrash,
  IconUndo,
  IconUnlock,
  VelumBrandMark,
} from '../icons/VelumIcons';
import { SketchAssetGlyph } from './ShellAssetGlyphs';
import { StudioSyncIndicator } from '../ui/StudioSyncIndicator';
import { ProCreativeInspectorTabs } from '../studio/ProCreativeInspectorTabs';
import {
  DockGlyphArrow,
  DockGlyphDiamond,
  DockGlyphEllipse,
  DockGlyphEraser,
  DockGlyphHand,
  DockGlyphImage,
  DockGlyphLine,
  DockGlyphPencil,
  DockGlyphSelect,
  DockGlyphShape,
  DockGlyphSticky,
  DockGlyphText,
  DockGlyphZone,
} from '../studio/TactileCanvasDock';

export interface SketchDesignShellProps {
  theme: 'light' | 'dark';
  onToggleTheme?: () => void;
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
  onChangeSketchFillTexture: (texture: 'solid' | 'hachure' | 'cross-hatch' | 'zigzag' | 'soft-wash') => void;
  sketchStrokeWidth: number;
  onChangeSketchStrokeWidth: (w: number) => void;
  sketchStrokeStyle: StrokeStyle;
  onChangeSketchStrokeStyle: (s: StrokeStyle) => void;
  sketchRoundness: boolean;
  onChangeSketchRoundness: (r: boolean) => void;
  sketchOpacity: number;
  onChangeSketchOpacity: (op: number) => void;
  sketchFontFamily: FontFamilyId;
  onChangeSketchFontFamily: (ff: FontFamilyId) => void;
  sketchFontSize: number;
  onChangeSketchFontSize: (sz: number) => void;
  sketchTextAlign: 'left' | 'center' | 'right';
  onChangeSketchTextAlign: (al: 'left' | 'center' | 'right') => void;
  sketchArrowRouting: ArrowRouting;
  onChangeSketchArrowRouting: (r: ArrowRouting) => void;
  sketchStartArrowhead: ArrowheadType;
  onChangeSketchStartArrowhead: (ah: ArrowheadType) => void;
  sketchEndArrowhead: ArrowheadType;
  onChangeSketchEndArrowhead: (ah: ArrowheadType) => void;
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
  onMatchSize?: (axis: 'width' | 'height' | 'both') => void;
  onUniformSpacing?: (axis: 'horizontal' | 'vertical', gapPx?: number) => void;
  onSelectSimilar?: (criterion: 'type' | 'color' | 'fill') => void;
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
  onDeleteComment?: (threadId: string) => void;
  collaborators?: Array<{ id: string; name: string; color: string; initial?: string }>;
  zenFocusActive?: boolean;
  onToggleZenFocus?: () => void;
  zenMode?: boolean;
  // Layer 2: Sketch Plus Super-Tools (Web Embed, AI/Code, Find, Slides/PDF/PPTX)
  onOpenWebEmbed?: () => void;
  onOpenSketchAI?: (tab: 'diagram' | 'mermaid' | 'wireframe') => void;
  onOpenFindReplace?: () => void;
  onInsertPresetFrame?: (presetId: SketchFramePreset['id']) => void;
  onAutoWrapBoardAsSlide?: () => void;
  onReorderSlideFrame?: (frameId: string, direction: 'up' | 'down') => void;
  onUpdateFrameMeta?: (frameId: string, patch: { frameName?: string; speakerNotes?: string }) => void;
  onExportPDF?: () => void;
  onExportPPTX?: () => void;
  // Phase F: Calque Trace upgrades (ink stabilizer, eraser mode, trace reference, beautify, .excalidrawlib)
  inkSmoothing?: number;
  onChangeInkSmoothing?: (pct: number) => void;
  eraserMode?: 'object' | 'stroke';
  onChangeEraserMode?: (mode: 'object' | 'stroke') => void;
  onOpenTraceReference?: () => void;
  onBeautifySelection?: () => void;
  lastRecognizedLabel?: string | null;
  onConvertLastStrokeToShape?: () => void;
  onDismissRecognizedShape?: () => void;
  customLibraries?: LibraryComponent[];
  onInsertLibraryKit?: (kit: LibraryComponent) => void;
  onSaveSelectionToLibrary?: (name: string, elements: ExcalidrawElement[]) => void;
  onImportLibraries?: (libs: LibraryComponent[]) => void;
  sketchWashiPattern?: 'diagonal' | 'grid' | 'botanical';
  onChangeWashiPattern?: (pattern: 'diagonal' | 'grid' | 'botanical') => void;
  onEnterImageCropMode?: (elementId: string) => void;
  localSaveStatus?: LocalSaveStatus;
  cloudSyncStatus?: 'guest' | 'loading' | 'saving' | 'synced' | 'offline';
  creativeProMode?: boolean;
  onToggleCreativeProMode?: () => void;
  onBooleanOp?: (op: 'union' | 'subtract' | 'intersect' | 'exclude') => void;
  isNodeEditing?: boolean;
  onToggleNodeEditing?: () => void;
  onOpenBrandGraph?: () => void;
  onOpenMotionTimeline?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenMagicResize?: () => void;
  onOpenCoDirector?: () => void;
  showMotionTimeline?: boolean;
  children: React.ReactNode;
}

const QUICK_STROKE_SWATCHES_LIGHT = [
  '#1e1e1e', // Black
  '#e03131', // Red
  '#2f9e44', // Green
  '#1971c2', // Blue
  '#f08c00', // Orange
  '#e8590c', // Deep Orange
];

const QUICK_STROKE_SWATCHES_DARK = [
  '#f5f2eb', // Ivory Chalk
  '#ff6b6b', // Coral Red
  '#51cf66', // Chalk Green
  '#4dabf7', // Sky Blue
  '#fcc419', // Warm Gold
  '#ff922b', // Bright Orange
];

const QUICK_FILL_SWATCHES = [
  'transparent', // Transparent
  '#ffc9c9',    // Soft Red
  '#b2f2bb',    // Soft Green
  '#a5d8ff',    // Soft Blue
  '#ffec99',    // Soft Yellow
  '#d0bfff',    // Soft Purple
];

const QUICK_FILL_SWATCHES_DARK = [
  'transparent', // Transparent
  '#5a2c2c',    // Dark Crimson Tint
  '#043b0c',    // Dark Forest Tint
  '#154162',    // Dark Cobalt Tint
  '#453408',    // Dark Ochre Tint
  '#352459',    // Dark Violet Tint
];

// tldraw-inspired 1-click Stroke -> Harmonized Translucent Fill pairs
const HARMONY_FILL_PAIR_LIGHT: Record<string, string> = {
  '#1e1e1e': '#f1f3f6',
  '#e03131': '#ffc9c9',
  '#2f9e44': '#b2f2bb',
  '#1971c2': '#a5d8ff',
  '#f08c00': '#ffec99',
  '#e8590c': '#ffd8a8',
};

const HARMONY_FILL_PAIR_DARK: Record<string, string> = {
  '#f5f2eb': '#24262b',
  '#ff6b6b': '#5a2c2c',
  '#51cf66': '#043b0c',
  '#4dabf7': '#154162',
  '#fcc419': '#453408',
  '#ff922b': '#4a2b12',
};

function IconFillHachure({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <rect x="2" y="2" width="12" height="12" rx="1.5" strokeWidth="1.25" />
      <line x1="3" y1="9" x2="9" y2="3" strokeWidth="1.25" strokeLinecap="round" />
      <line x1="5" y1="13" x2="13" y2="5" strokeWidth="1.25" strokeLinecap="round" />
      <line x1="9" y1="13" x2="13" y2="9" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

function IconFillCrossHatch({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <rect x="2" y="2" width="12" height="12" rx="1.5" strokeWidth="1.25" />
      <line x1="3" y1="8" x2="13" y2="8" strokeWidth="1.25" strokeLinecap="round" />
      <line x1="8" y1="3" x2="8" y2="13" strokeWidth="1.25" strokeLinecap="round" />
      <line x1="3" y1="5.5" x2="13" y2="5.5" strokeWidth="1" strokeLinecap="round" strokeDasharray="1 1.5" />
      <line x1="3" y1="10.5" x2="13" y2="10.5" strokeWidth="1" strokeLinecap="round" strokeDasharray="1 1.5" />
    </svg>
  );
}

function IconFillSolid({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className}>
      <rect x="2" y="2" width="12" height="12" rx="1.5" fill="currentColor" />
    </svg>
  );
}

function IconSloppinessArchitect({ className = 'w-5 h-2.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 8" className={className} fill="none" stroke="currentColor">
      <line x1="2" y1="4" x2="18" y2="4" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function IconSloppinessArtist({ className = 'w-5 h-2.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 8" className={className} fill="none" stroke="currentColor">
      <path d="M2 4.5 Q6 1.5 10 4.5 T18 4.5" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function IconSloppinessCartoonist({ className = 'w-5 h-2.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 8" className={className} fill="none" stroke="currentColor">
      <path d="M2 5 Q5 1 9 5 T14 2 T18 6" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function IconEdgesSharp({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <path d="M3 13V3h10" strokeWidth="1.75" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}

function IconEdgesRound({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <path d="M3 13V7a4 4 0 0 1 4-4h6" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function IconLayerSendToBack({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <path d="M8 2v8M5 7l3 3 3-3M2 13h12" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconLayerSendBackward({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <path d="M8 3v10M4 9l4 4 4-4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconLayerBringForward({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <path d="M8 13V3M4 7l4-4 4 4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconLayerBringToFront({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <path d="M8 14V6M5 9l3-3 3 3M2 3h12" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconStrokeWidthThin({ className = 'w-5 h-2.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 8" className={className} fill="none" stroke="currentColor">
      <line x1="2" y1="4" x2="18" y2="4" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

function IconStrokeWidthMedium({ className = 'w-5 h-2.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 8" className={className} fill="none" stroke="currentColor">
      <line x1="2" y1="4" x2="18" y2="4" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function IconStrokeWidthBold({ className = 'w-5 h-2.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 8" className={className} fill="none" stroke="currentColor">
      <line x1="2" y1="4" x2="18" y2="4" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function IconStrokeStyleSolid({ className = 'w-5 h-2.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 8" className={className} fill="none" stroke="currentColor">
      <line x1="2" y1="4" x2="18" y2="4" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function IconStrokeStyleDashed({ className = 'w-5 h-2.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 8" className={className} fill="none" stroke="currentColor">
      <line x1="2" y1="4" x2="18" y2="4" strokeWidth="1.75" strokeLinecap="round" strokeDasharray="3.5 2.5" />
    </svg>
  );
}

function IconStrokeStyleDotted({ className = 'w-5 h-2.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 8" className={className} fill="none" stroke="currentColor">
      <line x1="2" y1="4" x2="18" y2="4" strokeWidth="2" strokeLinecap="round" strokeDasharray="1 3" />
    </svg>
  );
}

function IconDistributeHorizontal({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <rect x="2" y="4" width="2" height="8" rx="0.5" fill="currentColor" />
      <rect x="12" y="4" width="2" height="8" rx="0.5" fill="currentColor" />
      <line x1="7" y1="2" x2="7" y2="14" strokeWidth="1.25" strokeLinecap="round" />
      <line x1="9" y1="2" x2="9" y2="14" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

function IconDistributeVertical({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <rect x="4" y="2" width="8" height="2" rx="0.5" fill="currentColor" />
      <rect x="4" y="12" width="8" height="2" rx="0.5" fill="currentColor" />
      <line x1="2" y1="7" x2="14" y2="7" strokeWidth="1.25" strokeLinecap="round" />
      <line x1="2" y1="9" x2="14" y2="9" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

function IconSidebarToggle({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <rect x="2" y="2.5" width="12" height="11" rx="2" strokeWidth="1.3" />
      <line x1="6.5" y1="2.5" x2="6.5" y2="13.5" strokeWidth="1.3" />
    </svg>
  );
}

function IconLinkGlyph({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <path d="M6.5 9.5a3 3 0 0 0 4.24 0l2-2a3 3 0 0 0-4.24-4.24L7.5 4.26" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M9.5 6.5a3 3 0 0 0-4.24 0l-2 2a3 3 0 0 0 4.24 4.24L8.5 11.74" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function IconEyedropper({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <path d="M13.5 2.5a1.414 1.414 0 0 0-2 0L9.7 4.3l2 2 1.8-1.8a1.414 1.414 0 0 0 0-2z" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.7 5.3 4.2 9.8a1 1 0 0 0-.27.53L3.5 12.5l2.17-.43a1 1 0 0 0 .53-.27l4.5-4.5-2-2z" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconHelpGlyph({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor">
      <circle cx="8" cy="8" r="6" strokeWidth="1.3" />
      <path d="M6.5 6.2a1.8 1.8 0 0 1 3.3.9c0 .9-.9 1.3-1.4 1.7-.3.2-.4.5-.4.9" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="8" cy="11.8" r="0.65" fill="currentColor" stroke="none" />
    </svg>
  );
}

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
  onToggleTheme,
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
  sketchStrokeWidth,
  onChangeSketchStrokeWidth,
  sketchStrokeStyle,
  onChangeSketchStrokeStyle,
  sketchRoundness,
  onChangeSketchRoundness,
  sketchOpacity,
  onChangeSketchOpacity,
  sketchFontFamily,
  onChangeSketchFontFamily,
  sketchFontSize,
  onChangeSketchFontSize,
  sketchTextAlign,
  onChangeSketchTextAlign,
  sketchArrowRouting,
  onChangeSketchArrowRouting,
  sketchStartArrowhead,
  onChangeSketchStartArrowhead,
  sketchEndArrowhead,
  onChangeSketchEndArrowhead,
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
  onDistribute,
  onMatchSize,
  onUniformSpacing,
  onSelectSimilar,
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
  onDeleteComment,
  collaborators = [],
  zenFocusActive = false,
  onToggleZenFocus,
  zenMode = false,
  onOpenWebEmbed,
  onOpenSketchAI,
  onOpenFindReplace,
  onInsertPresetFrame,
  onAutoWrapBoardAsSlide,
  onReorderSlideFrame,
  onUpdateFrameMeta,
  onExportPDF,
  onExportPPTX,
  inkSmoothing = 45,
  onChangeInkSmoothing,
  eraserMode = 'stroke',
  onChangeEraserMode,
  onOpenTraceReference,
  onBeautifySelection,
  lastRecognizedLabel,
  onConvertLastStrokeToShape,
  onDismissRecognizedShape,
  customLibraries = [],
  onInsertLibraryKit,
  onSaveSelectionToLibrary,
  onImportLibraries,
  sketchWashiPattern = 'diagonal',
  onChangeWashiPattern,
  onEnterImageCropMode,
  localSaveStatus = 'saved',
  cloudSyncStatus = 'guest',
  creativeProMode = false,
  onToggleCreativeProMode,
  onBooleanOp,
  isNodeEditing = false,
  onToggleNodeEditing,
  onOpenBrandGraph,
  onOpenMotionTimeline,
  onOpenCommandPalette,
  onOpenMagicResize,
  onOpenCoDirector,
  showMotionTimeline = false,
  children,
}: SketchDesignShellProps) {
  const [showBrushPop, setShowBrushPop] = useState(false);
  const [showEraserPop, setShowEraserPop] = useState(false);
  const [showMoreShapesPop, setShowMoreShapesPop] = useState(false);
  const [showLibraryDrawer, setShowLibraryDrawer] = useState(false);
  const [pinLibraryOpen, setPinLibraryOpen] = useState(true);
  const pinLibraryOpenRef = useRef(true);
  useEffect(() => {
    pinLibraryOpenRef.current = pinLibraryOpen;
  }, [pinLibraryOpen]);
  const [showCommentsPanel, setShowCommentsPanel] = useState(false);
  const [commentsQuery, setCommentsQuery] = useState('');
  const [commentsSort, setCommentsSort] = useState<'date' | 'unread'>('date');
  const [showResolvedComments, setShowResolvedComments] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [showPagesPop, setShowPagesPop] = useState(false);
  const [showThemeGridPop, setShowThemeGridPop] = useState(false);
  const [showCollaboratorsPop, setShowCollaboratorsPop] = useState(false);
  const [showHelpShortcutsPop, setShowHelpShortcutsPop] = useState(false);
  const [showMoreMenuPop, setShowMoreMenuPop] = useState(false);
  const [aiPopoverOpen, setAiPopoverOpen] = useState(false);
  const [e2eeNotice, setE2eeNotice] = useState<string | null>(null);
  const [manualStyleOpen, setManualStyleOpen] = useState(false);
  const [autoHarmonyFill, setAutoHarmonyFill] = useState(true);
  const [libraryTab, setLibraryTab] = useState<'library' | 'slides' | 'templates' | 'layers'>('library');
  const [assetQuery, setAssetQuery] = useState('');
  const [linkEditorOpen, setLinkEditorOpen] = useState(false);
  const [linkUrlDraft, setLinkUrlDraft] = useState('');
  const [expandedNotesFrameId, setExpandedNotesFrameId] = useState<string | null>(null);
  const [savingKitName, setSavingKitName] = useState('');
  const [showSaveKitForm, setShowSaveKitForm] = useState(false);
  const [libStatusMsg, setLibStatusMsg] = useState<string | null>(null);
  const [styleAccordions, setStyleAccordions] = useState<{
    fill: boolean;
    strokeDetail: boolean;
    typography: boolean;
    arrange: boolean;
    canvasPaper: boolean;
  }>({
    fill: true,
    strokeDetail: false,
    typography: true,
    arrange: false,
    canvasPaper: true,
  });
  const toggleStyleAccordion = (key: keyof typeof styleAccordions) => {
    setStyleAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const uniqueLibraryKits = useMemo(() => {
    const byId = new Map<string, LibraryComponent>();
    for (const kit of [...customLibraries, ...buildCuratedTechnicalPacks()]) {
      if (!byId.has(kit.id)) {
        byId.set(kit.id, kit);
      }
    }
    return Array.from(byId.values());
  }, [customLibraries]);

  // Auto-dismiss all non-permanent popovers / drawers when clicking canvas or pressing Escape
  useEffect(() => {
    const closeTransient = () => {
      setShowBrushPop(false);
      setShowEraserPop(false);
      setShowMoreShapesPop(false);
      if (!pinLibraryOpenRef.current) {
        setShowLibraryDrawer(false);
      }
      setShowCommentsPanel(false);
      setShowPagesPop(false);
      setShowThemeGridPop(false);
      setShowCollaboratorsPop(false);
      setShowHelpShortcutsPop(false);
      setShowMoreMenuPop(false);
      setManualStyleOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowBrushPop(false);
        setShowEraserPop(false);
        setShowMoreShapesPop(false);
        setShowLibraryDrawer(false);
        setShowCommentsPanel(false);
        setShowPagesPop(false);
        setShowThemeGridPop(false);
        setShowCollaboratorsPop(false);
        setShowHelpShortcutsPop(false);
        setShowMoreMenuPop(false);
        setManualStyleOpen(false);
      }
    };
    const toggleComments = () => {
      setShowCommentsPanel((prev) => {
        const next = !prev;
        if (next) {
          setShowBrushPop(false);
          setShowEraserPop(false);
          setShowMoreShapesPop(false);
          setShowLibraryDrawer(false);
          setShowPagesPop(false);
          setShowThemeGridPop(false);
          setShowCollaboratorsPop(false);
          setShowHelpShortcutsPop(false);
        }
        return next;
      });
    };
    const toggleSketchLibrary = () => {
      setShowLibraryDrawer((prev) => {
        const next = !prev;
        if (next) {
          setShowBrushPop(false);
          setShowEraserPop(false);
          setShowMoreShapesPop(false);
          setShowCommentsPanel(false);
          setShowPagesPop(false);
          setShowThemeGridPop(false);
          setShowCollaboratorsPop(false);
          setShowHelpShortcutsPop(false);
        }
        return next;
      });
    };
    window.addEventListener('velum-close-all-transient', closeTransient);
    window.addEventListener('velum-toggle-sketch-comments', toggleComments);
    window.addEventListener('velum-toggle-sketch-library', toggleSketchLibrary);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('velum-close-all-transient', closeTransient);
      window.removeEventListener('velum-toggle-sketch-comments', toggleComments);
      window.removeEventListener('velum-toggle-sketch-library', toggleSketchLibrary);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const closeOtherTransient = (
    keep?: 'brush' | 'eraser' | 'more' | 'library' | 'comments' | 'pages' | 'style' | 'themeGrid' | 'collabs' | 'help' | 'menu'
  ) => {
    if (keep !== 'brush') setShowBrushPop(false);
    if (keep !== 'eraser') setShowEraserPop(false);
    if (keep !== 'more') setShowMoreShapesPop(false);
    if (keep === 'comments' || (keep !== 'library' && !pinLibraryOpenRef.current)) {
      setShowLibraryDrawer(false);
    }
    if (keep !== 'comments') setShowCommentsPanel(false);
    if (keep !== 'pages') setShowPagesPop(false);
    if (keep !== 'themeGrid') setShowThemeGridPop(false);
    if (keep !== 'collabs') setShowCollaboratorsPop(false);
    if (keep !== 'help') setShowHelpShortcutsPop(false);
    if (keep !== 'menu') setShowMoreMenuPop(false);
    if (keep !== 'style') setManualStyleOpen(false);
  };

  const triggerEyedropper = async (target: 'stroke' | 'fill') => {
    if (typeof window !== 'undefined' && 'EyeDropper' in window) {
      try {
        const eye = new (window as any).EyeDropper();
        const res = await eye.open();
        if (res?.sRGBHex) {
          if (target === 'stroke') {
            if (primary) onPatchSelected({ strokeColor: res.sRGBHex }, 'Stroke Color');
            else onSelectSketchStrokeColor(res.sRGBHex);
            setStrokeHexInput(res.sRGBHex.toUpperCase());
          } else {
            if (primary) onPatchSelected({ backgroundColor: res.sRGBHex }, 'Fill Color');
            else onSelectSketchFillColor(res.sRGBHex);
            setFillHexInput(res.sRGBHex.toUpperCase());
          }
        }
      } catch {
        // user canceled
      }
    } else {
      const input = document.createElement('input');
      input.type = 'color';
      input.value = target === 'stroke' ? (primary?.strokeColor || sketchStrokeColor || '#1e1e1e') : (primary?.backgroundColor || '#ffffff');
      input.onchange = (e) => {
        const val = (e.target as HTMLInputElement).value;
        if (target === 'stroke') {
          if (primary) onPatchSelected({ strokeColor: val }, 'Stroke Color');
          else onSelectSketchStrokeColor(val);
          setStrokeHexInput(val.toUpperCase());
        } else {
          if (primary) onPatchSelected({ backgroundColor: val }, 'Fill Color');
          else onSelectSketchFillColor(val);
          setFillHexInput(val.toUpperCase());
        }
      };
      input.click();
    }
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
    setLinkUrlDraft(primary?.docsUrl || '');
    setLinkEditorOpen(false);
  }, [primary?.id, primary?.strokeColor, primary?.backgroundColor, primary?.docsUrl, sketchStrokeColor, sketchFillColor]);

  const orderedSlides = useMemo(() => getOrderedSlideFrames(allPageElements), [allPageElements]);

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
        if (!pinLibraryOpenRef.current) setShowLibraryDrawer(false);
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
          if (!pinLibraryOpenRef.current) setShowLibraryDrawer(false);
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
          if (!pinLibraryOpenRef.current) setShowLibraryDrawer(false);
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
          if (!pinLibraryOpenRef.current) setShowLibraryDrawer(false);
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
          if (!pinLibraryOpenRef.current) setShowLibraryDrawer(false);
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
          if (!pinLibraryOpenRef.current) setShowLibraryDrawer(false);
        },
      },
      {
        id: 'divider',
        label: 'Divider',
        insert: () => {
          onInsertElement(createDividerLineElement(viewportCenter, theme, '', 1), 'Insert Divider');
          if (!pinLibraryOpenRef.current) setShowLibraryDrawer(false);
        },
      },
      {
        id: 'index-card',
        label: 'Index Card',
        insert: () => {
          onInsertElement(createIndexCardElement(viewportCenter, theme, undefined, 1), 'Insert Index Card');
          if (!pinLibraryOpenRef.current) setShowLibraryDrawer(false);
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
          if (!pinLibraryOpenRef.current) setShowLibraryDrawer(false);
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
        if (!pinLibraryOpenRef.current) setShowLibraryDrawer(false);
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
        className={`group flex items-center justify-between gap-1 h-7.5 px-2 rounded-[10px] text-[12px] cursor-pointer transition-colors ${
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
            className={`w-5 h-5 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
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
            className={`w-5 h-5 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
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
      if (primary.fillStyle === 'zigzag') return 'zigzag';
      if ((primary.fillOpacity ?? 100) < 75) return 'soft-wash';
      return 'solid';
    }
    if (sketchFillSoftWash) return 'soft-wash';
    if (sketchFillStyle === 'hachure') return 'hachure';
    if (sketchFillStyle === 'cross-hatch') return 'cross-hatch';
    if (sketchFillStyle === 'zigzag') return 'zigzag';
    return 'solid';
  }, [primary, sketchFillSoftWash, sketchFillStyle]);

  const activeRoughness = primary ? primary.roughness : sketchRoughness;
  const activeStrokeWidth = primary ? primary.strokeWidth : sketchStrokeWidth;
  const activeStrokeStyle = primary ? primary.strokeStyle : sketchStrokeStyle;
  const activeRoundness = primary
    ? primary.roundness !== false && (primary.borderRadius ?? 1) > 0
    : sketchRoundness;
  const activeOpacity = primary ? primary.opacity ?? 100 : sketchOpacity;
  const activeFontFamily = primary ? primary.fontFamily ?? 1 : sketchFontFamily;
  const activeFontSize = primary ? primary.fontSize ?? 20 : sketchFontSize;
  const activeTextAlign = primary ? primary.textAlign ?? 'center' : sketchTextAlign;
  const activeArrowRouting = primary ? primary.arrowRouting ?? 'straight' : sketchArrowRouting;
  const activeStartArrowhead = primary ? primary.startArrowhead ?? null : sketchStartArrowhead;
  const activeEndArrowhead = primary
    ? primary.endArrowhead ?? (primary.type === 'arrow' ? 'arrow' : null)
    : sketchEndArrowhead;

  const subjectType = primary ? primary.type : tool === 'cylinder' ? 'rectangle' : tool;
  const hasFillableShape =
    subjectType === 'rectangle' ||
    subjectType === 'diamond' ||
    subjectType === 'ellipse' ||
    subjectType === 'sticky';
  const isConnectorSubject = subjectType === 'arrow' || subjectType === 'line';
  const isArrowSubject = subjectType === 'arrow';
  const isFreehandSubject = subjectType === 'freedraw' || subjectType === 'highlighter';
  const isTextSubject =
    subjectType === 'text' || Boolean(primary && primary.text && primary.text.trim().length > 0);
  const isShapeWithEdges =
    subjectType === 'rectangle' ||
    subjectType === 'diamond' ||
    subjectType === 'sticky' ||
    (isConnectorSubject && activeArrowRouting === 'elbow');
  const isStrokeCapable =
    subjectType !== 'text' && subjectType !== 'image' && subjectType !== 'frame';

  const hasMixedProp = <T,>(getter: (el: ExcalidrawElement) => T): boolean => {
    if (selectedElements.length <= 1) return false;
    const first = getter(selectedElements[0]);
    return selectedElements.some((el) => getter(el) !== first);
  };
  const mixedStroke = hasMixedProp((el) => el.strokeColor.toLowerCase());
  const mixedFill = hasMixedProp((el) => (el.backgroundColor || 'transparent').toLowerCase());
  const mixedFillStyle = hasMixedProp((el) =>
    el.fillStyle === 'hachure'
      ? 'hachure'
      : el.fillStyle === 'cross-hatch'
      ? 'cross-hatch'
      : el.fillStyle === 'zigzag'
      ? 'zigzag'
      : (el.fillOpacity ?? 100) < 75
      ? 'soft-wash'
      : 'solid'
  );
  const mixedStrokeWidth = hasMixedProp((el) => el.strokeWidth);
  const mixedStrokeStyle = hasMixedProp((el) => el.strokeStyle);
  const mixedRoughness = hasMixedProp((el) => el.roughness);
  const mixedRoundness = hasMixedProp(
    (el) => el.roundness !== false && (el.borderRadius ?? 1) > 0
  );
  const mixedFontFamily = hasMixedProp((el) => el.fontFamily ?? 1);
  const mixedFontSize = hasMixedProp((el) => el.fontSize ?? 20);
  const mixedTextAlign = hasMixedProp((el) => el.textAlign ?? 'center');
  const mixedOpacity = hasMixedProp((el) => Math.round(el.opacity ?? 100));

  const excalidrawTools: Array<{
    id: ElementType;
    label: string;
    shortcut: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'selection', label: 'Select', shortcut: '1', icon: DockGlyphSelect },
    { id: 'hand', label: 'Hand (Pan)', shortcut: 'H', icon: DockGlyphHand },
    { id: 'rectangle', label: 'Rectangle', shortcut: '2', icon: DockGlyphShape },
    { id: 'diamond', label: 'Diamond', shortcut: '3', icon: DockGlyphDiamond },
    { id: 'ellipse', label: 'Ellipse', shortcut: '4', icon: DockGlyphEllipse },
    { id: 'arrow', label: 'Arrow', shortcut: '5', icon: DockGlyphArrow },
    { id: 'line', label: 'Line', shortcut: '6', icon: DockGlyphLine },
  ];

  return (
    <div
      data-testid="sketch-design-shell"
      className="sketch-calm-studio calque-atelier relative flex-1 min-h-0 w-full overflow-hidden bg-[var(--at-canvas)]"
    >
      {/* FULL-BLEED OPEN TRACE CANVAS (GALLERY MIST #F3F4F6) */}
      <div className="relative w-full h-full overflow-hidden">
        {children}

        {/* NON-OVERLAPPING TOP HEADER DOCK: Left Island | Centered Tactile Dock | Right Island */}
        {!zenMode && (
          <div className="hidden sm:flex sm:flex-wrap xl:grid xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start justify-between gap-2 xl:gap-2.5 absolute top-3 left-3 right-3 z-30 pointer-events-none select-none">
          <div
            data-testid="sketch-top-left-bar"
            onPointerDown={(e) => e.stopPropagation()}
            className="order-1 pointer-events-auto xl:justify-self-start flex items-center gap-1.5 min-w-0 max-w-full"
          >
            <div className="at-island h-[44px] px-2 flex items-center gap-1 min-w-0">
              <button
                type="button"
                data-testid="sketch-overview-btn"
                title="Back to Calque Overview"
                aria-label="Back to Calque Overview"
                onClick={onBackToOverview}
                className="at-icon-btn at-focus-ring text-[var(--at-ink)]"
              >
                <HdStudioBadge appType="sketch" size={20} />
              </button>

              <input
                type="text"
                data-testid="sketch-title-input"
                aria-label="Sketch Title"
                title={boardTitle}
                value={boardTitle}
                onChange={(e) => onChangeBoardTitle(e.target.value)}
                className="bg-transparent font-semibold text-[15px] tracking-[-0.02em] text-[var(--at-ink)] w-28 md:w-44 xl:w-52 2xl:w-60 min-w-0 truncate focus:outline-none focus:ring-2 focus:ring-[var(--at-accent)] hover:bg-[var(--at-surface-hover)] rounded-[6px] px-2 h-8 transition-colors"
              />
              <StudioSyncIndicator localSaveStatus={localSaveStatus} cloudSyncStatus={cloudSyncStatus} />
            </div>
          </div>

          {/* TOP-CENTER FLOATING ATELIER TACTILE TOOL DOCK */}
          <div
            className="order-3 basis-full xl:basis-auto xl:order-2 pointer-events-auto xl:justify-self-center flex flex-col items-center select-none"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div
              role="toolbar"
              aria-label="Trace Drafting Tools"
              data-testid="sketch-excalidraw-toolbar"
              className="at-island h-[44px] flex items-center gap-0.5 px-1.5"
            >
            {/* Lock Tool */}
            <button
              type="button"
              data-testid="sketch-tool-lock"
              data-active={toolLocked ? 'true' : 'false'}
              title={toolLocked ? 'Keep selected tool active (Locked · Q)' : 'Lock active tool after drawing (Q)'}
              onClick={() => {
                closeOtherTransient();
                onToggleToolLocked();
              }}
              className="at-btn-tool at-focus-ring w-8 h-8 flex items-center justify-center cursor-pointer"
            >
              {toolLocked ? <IconLock className="w-4 h-4" /> : <IconUnlock className="w-4 h-4" />}
            </button>

            <div className="w-px h-5 bg-[var(--at-border)] mx-0.5" />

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
                  className="at-btn-tool at-focus-ring w-8 h-8 flex items-center justify-center cursor-pointer"
                >
                  <Icon className="w-[21px] h-[21px]" />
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
                className="at-btn-tool at-focus-ring w-8 h-8 flex items-center justify-center cursor-pointer"
              >
                <DockGlyphPencil className="w-[21px] h-[21px]" />
              </button>
              {showBrushPop && (
                <div
                  data-testid="sketch-brush-popover"
                  className="oc-floating-paper oc-popover-panel rounded-[12px] absolute top-12 left-1/2 -translate-x-1/2 z-50 p-3 space-y-2.5 min-w-[292px]"
                >
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'fineliner' as SketchBrushStyle, label: 'Fineliner' },
                        { id: 'marker' as SketchBrushStyle, label: 'Marker' },
                        { id: 'calligraphy' as SketchBrushStyle, label: 'Calligraphy' },
                        { id: 'highlighter' as SketchBrushStyle, label: 'Highlight' },
                        { id: 'washi' as SketchBrushStyle, label: 'Washi Tape' },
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
                        className={`h-7 px-2 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                          sketchBrushStyle === b.id
                            ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                            : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                  {sketchBrushStyle === 'washi' && onChangeWashiPattern && (
                    <div className="pt-1.5 border-t border-[var(--velum-border)] space-y-1">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--velum-ink-muted)]">
                        Washi Tape Pattern
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            { id: 'diagonal' as const, label: 'Diagonal' },
                            { id: 'grid' as const, label: 'Grid' },
                            { id: 'botanical' as const, label: 'Botanical' },
                          ] as const
                        ).map((pat) => (
                          <button
                            key={pat.id}
                            type="button"
                            data-testid={`sketch-washi-pattern-${pat.id}`}
                            onClick={() => onChangeWashiPattern(pat.id)}
                            className={`h-6.5 px-1.5 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors ${
                              sketchWashiPattern === pat.id
                                ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                                : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                            }`}
                          >
                            {pat.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {onChangeInkSmoothing && (
                    <div className="pt-1.5 border-t border-[var(--velum-border)] space-y-1">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-semibold uppercase tracking-[0.04em] text-[var(--velum-ink-muted)]">
                          Ink Stabilizer
                        </span>
                        <span className="tabular-nums font-semibold text-[var(--velum-ink)]">
                          {inkSmoothing}%
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label="Ink Stabilizer Smoothing"
                        data-testid="sketch-ink-smoothing-slider"
                        min={0}
                        max={100}
                        step={5}
                        value={inkSmoothing}
                        onChange={(e) => onChangeInkSmoothing(Number(e.target.value))}
                        className="w-full accent-[var(--velum-accent-brand)] cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Text (8 / T) */}
            <button
              type="button"
              data-testid="sketch-tool-text"
              data-active={tool === 'text' ? 'true' : 'false'}
              title="Text (8 or T)"
              onClick={() => {
                closeOtherTransient();
                onSelectTool('text');
              }}
              className="calque-tool-btn !rounded-[6px]"
            >
              <DockGlyphText className="w-[21px] h-[21px]" />
            </button>

            {/* Image (9) */}
            <button
              type="button"
              data-testid="sketch-tool-image"
              title="Insert Image (9)"
              onClick={() => {
                closeOtherTransient();
                onTriggerImageUpload();
              }}
              className="calque-tool-btn !rounded-[6px]"
            >
              <DockGlyphImage className="w-[21px] h-[21px]" />
            </button>

            {/* Eyedropper (I) */}
            <button
              type="button"
              data-testid="sketch-tool-eyedropper"
              data-active={tool === 'eyedropper' ? 'true' : 'false'}
              title="Eyedropper Color Sampler (I)"
              onClick={() => {
                closeOtherTransient();
                onSelectTool('eyedropper');
              }}
              className="calque-tool-btn !rounded-[6px]"
            >
              <IconEyedropper className="w-4 h-4" />
            </button>

            {/* Eraser (0 / E) + Mode Popover */}
            <div className="relative">
              <button
                type="button"
                data-testid="sketch-tool-eraser"
                data-active={tool === 'eraser' ? 'true' : 'false'}
                title="Eraser (0 or E)"
                onClick={() => {
                  const wasEraser = tool === 'eraser';
                  const nextPop = wasEraser ? !showEraserPop : true;
                  closeOtherTransient('eraser');
                  if (!wasEraser) onSelectTool('eraser');
                  setShowEraserPop(nextPop);
                }}
                className="calque-tool-btn !rounded-[6px]"
              >
                <DockGlyphEraser className="w-[21px] h-[21px]" />
              </button>
              {showEraserPop && onChangeEraserMode && (
                <div
                  data-testid="sketch-eraser-popover"
                  className="oc-floating-paper oc-popover-panel rounded-[6px] absolute top-12 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1 p-1.5 whitespace-nowrap"
                >
                  {(
                    [
                      { id: 'stroke' as const, label: 'Slice Ink' },
                      { id: 'object' as const, label: 'Whole Shape' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      data-testid={`sketch-eraser-mode-${m.id}`}
                      onClick={() => {
                        onChangeEraserMode(m.id);
                        setShowEraserPop(false);
                      }}
                      className={`h-7 px-3 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors ${
                        eraserMode === m.id
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                          : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="w-px h-5 bg-[var(--velum-border)] mx-0.5" />

            {/* More Tools & Clean Shapes Popover */}
            <div className="relative">
              <button
                type="button"
                data-testid="sketch-more-shapes-btn"
                data-active={showMoreShapesPop ? 'true' : 'false'}
                title="More Tools & Shapes"
                aria-label="More Tools and Shapes"
                onClick={() => {
                  const next = !showMoreShapesPop;
                  closeOtherTransient('more');
                  setShowMoreShapesPop(next);
                }}
                className="calque-tool-btn !rounded-[6px]"
              >
                <IconMoreHorizontal className="w-4 h-4" />
              </button>

              {showMoreShapesPop && (
                <div
                  data-testid="sketch-more-shapes-popover"
                  className="oc-floating-paper oc-popover-panel absolute top-12 right-0 z-50 w-72 p-3 rounded-[12px] space-y-2.5"
                >
                  <div className="text-[12px] font-semibold text-[var(--velum-ink-secondary)] px-1">
                    Extra Tools
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="sketch-tool-frame"
                      onClick={() => {
                        onSelectTool('frame');
                        setShowMoreShapesPop(false);
                      }}
                      className="h-8 px-2.5 rounded-[10px] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] flex items-center gap-2 text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <DockGlyphZone className="w-4 h-4 shrink-0" />
                      <span>Frame (F)</span>
                    </button>
                    {onInsertPresetFrame && (
                      <button
                        type="button"
                        data-testid="sketch-tool-slide-frame"
                        onClick={() => {
                          onInsertPresetFrame('slide-16-9');
                          setShowMoreShapesPop(false);
                        }}
                        className="h-8 px-2.5 rounded-[10px] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] flex items-center gap-2 text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                      >
                        <IconPlay className="w-3.5 h-3.5" />
                        <span>16:9 Slide</span>
                      </button>
                    )}
                    {onOpenWebEmbed && (
                      <button
                        type="button"
                        data-testid="sketch-tool-web-embed"
                        onClick={() => {
                          setShowMoreShapesPop(false);
                          onOpenWebEmbed();
                        }}
                        className="h-8 px-2.5 rounded-[10px] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] flex items-center gap-2 text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                      >
                        <IconLinkGlyph className="w-3.5 h-3.5" />
                        <span>Web Embed</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="sketch-tool-laser"
                      onClick={() => {
                        onSelectTool('laser');
                        setShowMoreShapesPop(false);
                      }}
                      className="h-8 px-2.5 rounded-[10px] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] flex items-center gap-2 text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <IconLaser className="w-3.5 h-3.5" />
                      <span>Laser (K)</span>
                    </button>
                    <button
                      type="button"
                      data-testid="sketch-tool-sticky"
                      onClick={() => {
                        onSelectTool('sticky');
                        setShowMoreShapesPop(false);
                      }}
                      className="h-8 px-2.5 rounded-[10px] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] flex items-center gap-2 text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <DockGlyphSticky className="w-4 h-4 shrink-0" />
                      <span>Sticky (S)</span>
                    </button>
                    <button
                      type="button"
                      data-testid="sketch-tool-callout"
                      onClick={() => {
                        onSelectTool('callout');
                        setShowMoreShapesPop(false);
                      }}
                      className="h-8 px-2.5 rounded-[10px] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] flex items-center gap-2 text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <span className="w-3.5 h-3.5 rounded-full bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] text-[12px] font-bold flex items-center justify-center shrink-0">
                        {nextCalloutNum}
                      </span>
                      <span>Callout Pin (C)</span>
                    </button>
                    <button
                      type="button"
                      data-testid="sketch-tool-table"
                      onClick={() => {
                        onInsertTable();
                        setShowMoreShapesPop(false);
                      }}
                      className="h-8 px-2.5 rounded-[10px] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] flex items-center gap-2 text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <TableToolIcon className="w-3.5 h-3.5" />
                      <span>Table</span>
                    </button>
                  </div>

                  {onOpenSketchAI && (
                    <div className="pt-1.5 border-t border-[var(--velum-border)] space-y-1">
                      <div className="text-[12px] font-semibold text-[var(--velum-ink-secondary)] px-1">
                        Generate &amp; Code
                      </div>
                      <button
                        type="button"
                        data-testid="sketch-ai-text-to-diagram"
                        onClick={() => {
                          setShowMoreShapesPop(false);
                          onOpenSketchAI('diagram');
                        }}
                        className="w-full h-8 px-2.5 rounded-[10px] hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] flex items-center justify-between text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <IconSpark className="w-3.5 h-3.5 text-[var(--velum-ink)]" />
                          <span>Text to Diagram</span>
                        </span>
                        <span className="text-[12px] text-[var(--velum-ink-muted)]">AI</span>
                      </button>
                      <button
                        type="button"
                        data-testid="sketch-ai-mermaid"
                        onClick={() => {
                          setShowMoreShapesPop(false);
                          onOpenSketchAI('mermaid');
                        }}
                        className="w-full h-8 px-2.5 rounded-[10px] hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] flex items-center justify-between text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <IconLayers className="w-3.5 h-3.5 text-[var(--velum-ink-secondary)]" />
                          <span>Mermaid to Sketch</span>
                        </span>
                        <span className="text-[12px] tabular-nums text-[var(--velum-ink-muted)]">.mmd</span>
                      </button>
                      <button
                        type="button"
                        data-testid="sketch-ai-wireframe-code"
                        onClick={() => {
                          setShowMoreShapesPop(false);
                          onOpenSketchAI('wireframe');
                        }}
                        className="w-full h-8 px-2.5 rounded-[10px] hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] flex items-center justify-between text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <IconFrame className="w-3.5 h-3.5 text-[var(--velum-ink-secondary)]" />
                          <span>Wireframe to Code</span>
                        </span>
                        <span className="text-[12px] tabular-nums text-[var(--velum-ink-muted)]">TSX</span>
                      </button>
                    </div>
                  )}

                  <div className="pt-1.5 border-t border-[var(--velum-border)]">
                    <div className="text-[12px] font-semibold text-[var(--velum-ink-secondary)] px-1 mb-1.5">
                      Diagram Shapes
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {quickFlowchartShapes.slice(0, 3).map((b) => (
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
                          className="h-14 px-1 rounded-[12px] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-accent-brand-soft)] flex flex-col items-center justify-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent-brand)] cursor-pointer transition-colors"
                        >
                          <SketchAssetGlyph id={b.id} />
                          <span className="text-[12px] font-medium leading-none truncate max-w-full">
                            {b.id === 'database-cylinder'
                              ? 'Cylinder'
                              : b.id === 'document-card'
                              ? 'Document'
                              : 'I/O'}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-1.5 border-t border-[var(--velum-border)] space-y-1">
                    {onOpenTraceReference && (
                      <button
                        type="button"
                        data-testid="sketch-tool-trace-image"
                        onClick={() => {
                          setShowMoreShapesPop(false);
                          onOpenTraceReference();
                        }}
                        className="w-full h-8 px-2.5 rounded-[10px] text-[12px] font-medium flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <IconImage className="w-3.5 h-3.5" />
                          <span>Trace Image / Vectorize</span>
                        </span>
                        <span className="text-[12px] text-[var(--velum-ink-muted)]">PNG</span>
                      </button>
                    )}
                    {onBeautifySelection && (
                      <button
                        type="button"
                        data-testid="sketch-tool-beautify"
                        onClick={() => {
                          setShowMoreShapesPop(false);
                          onBeautifySelection();
                        }}
                        className="w-full h-8 px-2.5 rounded-[10px] text-[12px] font-medium flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <IconSpark className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" />
                          <span>Clean Up Sketch</span>
                        </span>
                        <span className="text-[12px] text-[var(--velum-ink-muted)]">Shapes</span>
                      </button>
                    )}
                    {onOpenFindReplace && (
                      <button
                        type="button"
                        data-testid="sketch-tool-find"
                        onClick={() => {
                          setShowMoreShapesPop(false);
                          onOpenFindReplace();
                        }}
                        className="w-full h-8 px-2.5 rounded-[10px] text-[12px] font-medium flex items-center justify-between text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <IconSearch className="w-3.5 h-3.5" />
                          <span>Find on Canvas</span>
                        </span>
                        <span className="text-[12px] tabular-nums">⌘F</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="sketch-bottom-ink-to-shape"
                      aria-pressed={smartShapeAssist}
                      onClick={() => {
                        onToggleSmartShapeAssist();
                        setShowMoreShapesPop(false);
                      }}
                      className={`w-full h-8 px-2.5 rounded-[10px] text-[12px] font-medium flex items-center justify-between cursor-pointer transition-colors ${
                        smartShapeAssist
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                          : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <span>Auto-straighten ink</span>
                      <span className="text-[12px] font-mono">{smartShapeAssist ? 'ON' : 'OFF'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
            </div>
            {toolLocked && (
              <div className="mt-1.5 flex items-center justify-center select-none">
                <button
                  type="button"
                  data-testid="sketch-tool-lock-badge"
                  onClick={onToggleToolLocked}
                  title="Tool Lock Active (Press Q to unlock)"
                  className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-[6px] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] text-[12px] font-semibold shadow-xs cursor-pointer"
                >
                  <IconLock className="w-2.5 h-2.5" />
                  <span>Tool Locked · Q</span>
                </button>
              </div>
            )}
          </div>

        {/* TOP-RIGHT UNIFIED SWISS DRAFT ISLAND: Avatars · Search · Present · Share · ⋯ */}
          <div
            data-testid="sketch-top-right-bar"
            onPointerDown={(e) => e.stopPropagation()}
            className="order-2 xl:order-3 pointer-events-auto xl:justify-self-end flex items-center gap-1.5 select-none relative"
          >
            {/* Popover hosts anchored to the right island (triggered cleanly from ⋯ menu) */}
            {showPagesPop && (
              <div
                data-testid="sketch-pages-popover"
                className="at-popover fixed top-[64px] right-3 z-50 w-56 p-3 space-y-2"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-[12px] font-medium text-[var(--at-ink-muted)]">Pages</span>
                  <button
                    type="button"
                    data-testid="sketch-add-page-btn"
                    onClick={() => {
                      onAddPage();
                      setShowPagesPop(false);
                    }}
                    className="text-[12px] font-medium text-[var(--at-accent)] hover:underline cursor-pointer"
                  >
                    + New
                  </button>
                </div>
                <div className="space-y-0.5 max-h-40 overflow-y-auto at-thin-scroll">
                  {pages.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      data-testid={`sketch-page-item-${p.id}`}
                      onClick={() => {
                        onSelectPage(p.id);
                        setShowPagesPop(false);
                      }}
                      className={`w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-[12px] cursor-pointer transition-colors ${
                        p.id === activePageId
                          ? 'bg-[var(--at-accent-soft)] text-[var(--at-accent)] font-semibold'
                          : 'text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)]'
                      }`}
                    >
                      <span className="truncate">{p.name}</span>
                      <span className="tabular-nums text-[12px] text-[var(--at-ink-muted)]">
                        {p.id === activePageId
                          ? allPageElements.length
                          : p.elements.filter((e) => !e.isDeleted).length}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="pt-1.5 border-t border-[var(--at-border)]">
                  <button
                    type="button"
                    data-testid="sketch-load-sample-btn"
                    onClick={() => {
                      onLoadSampleBoard();
                      setShowPagesPop(false);
                    }}
                    className="w-full h-8 rounded-[6px] bg-[var(--at-surface-sub)] hover:bg-[var(--at-accent-soft)] hover:text-[var(--at-accent)] text-[12px] font-medium text-[var(--at-ink-2)] cursor-pointer transition-colors"
                  >
                    Load Sample Sketch
                  </button>
                </div>
              </div>
            )}

            {showThemeGridPop && (
              <div
                data-testid="sketch-theme-grid-popover"
                className="at-popover fixed top-[64px] right-3 z-50 w-64 p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[var(--at-border)]">
                  <span className="text-[12px] font-semibold text-[var(--at-ink)]">Theme &amp; Canvas</span>
                  {onToggleTheme && (
                    <button
                      type="button"
                      data-testid="sketch-toggle-theme-btn"
                      onClick={onToggleTheme}
                      className="px-2.5 py-1 rounded-[6px] bg-[var(--at-surface-sub)] hover:bg-[var(--at-accent-soft)] hover:text-[var(--at-accent)] text-[12px] font-medium text-[var(--at-ink)] inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {theme === 'dark' ? <Sun className="w-3.5 h-3.5" strokeWidth={1.7} /> : <Moon className="w-3.5 h-3.5" strokeWidth={1.7} />}
                      <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  <span className="text-[12px] font-medium text-[var(--at-ink-muted)]">Canvas Grid</span>
                  <div className="grid grid-cols-4 gap-1">
                    {(['dots', 'mesh', 'cross', 'none'] as CanvasGridStyle[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        data-testid={`sketch-grid-${st}`}
                        onClick={() => onSetGridStyle(st)}
                        className={`h-7 rounded-[6px] text-[12px] font-medium capitalize cursor-pointer transition-colors ${
                          gridStyle === st
                            ? 'bg-[var(--at-accent-soft)] text-[var(--at-accent)] font-semibold'
                            : 'bg-[var(--at-surface-sub)] hover:bg-[var(--at-surface-hover)] text-[var(--at-ink-2)]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[12px] font-medium text-[var(--at-ink-muted)]">Surface Tint</span>
                  <div className="grid grid-cols-6 gap-1.5">
                    {CANVAS_FILL_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        title={sw.label}
                        onClick={() => onSetCanvasBackground(sw.hex)}
                        className={`h-6 w-6 mx-auto rounded-[6px] border cursor-pointer transition-transform hover:scale-105 ${
                          canvasBackground.toLowerCase() === sw.hex.toLowerCase()
                            ? 'ring-2 ring-[var(--at-accent)] border-transparent'
                            : 'border-[var(--at-border-strong)]'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Right Island: Avatars · Search (⌘K) · Present · Solid Graphite Share · ⋯ */}
            <div className="at-island h-[44px] flex items-center gap-1 px-1.5">
              {collaborators.length > 0 && (
                <div className="relative pr-1.5 mr-0.5 border-r border-[var(--at-border)]">
                  <div
                    data-testid="sketch-collab-stack"
                    onClick={() => {
                      const next = !showCollaboratorsPop;
                      closeOtherTransient('collabs');
                      setShowCollaboratorsPop(next);
                    }}
                    className="flex items-center -space-x-1.5 cursor-pointer hover:opacity-90 transition-opacity"
                    title="Active Collaborators"
                  >
                    {collaborators.slice(0, 3).map((c, i) => (
                      <div
                        key={c.id || i}
                        className="w-6 h-6 rounded-full ring-2 ring-[var(--at-surface)] flex items-center justify-center text-[12px] font-semibold text-white"
                        style={{ backgroundColor: c.color }}
                      >
                        {c.initial || c.name.charAt(0).toUpperCase()}
                      </div>
                    ))}
                    {collaborators.length > 3 && (
                      <div className="w-6 h-6 rounded-full ring-2 ring-[var(--at-surface)] bg-[var(--at-surface-sub)] flex items-center justify-center text-[12px] font-semibold text-[var(--at-ink)] tabular-nums">
                        +{collaborators.length - 3}
                      </div>
                    )}
                  </div>
                  {showCollaboratorsPop && (
                    <div
                      data-testid="sketch-collaborators-popover"
                      className="at-popover absolute top-11 right-0 z-50 w-52 p-2 space-y-1 text-[12px]"
                    >
                      <div className="px-2 py-1 text-[12px] font-medium text-[var(--at-ink-muted)]">
                        Active Collaborators
                      </div>
                      {collaborators.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center gap-2 px-2 py-1.5 rounded-[6px] hover:bg-[var(--at-surface-hover)] transition-colors"
                        >
                          <div
                            className="w-6 h-6 rounded-full flex items-center justify-center text-[12px] font-semibold text-white shrink-0"
                            style={{ backgroundColor: c.color }}
                          >
                            {c.initial || c.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-medium text-[var(--at-ink)] truncate flex-1">{c.name}</span>
                          <span className="w-2 h-2 rounded-full bg-[var(--at-success)] shrink-0" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                data-testid="top-command-palette-btn"
                title="Quick Finder & Commands (⌘K)"
                aria-label="Search commands ⌘K"
                onClick={() => {
                  closeOtherTransient();
                  onOpenCommandPalette?.();
                }}
                className="at-icon-btn at-focus-ring"
              >
                <Search className="w-4 h-4" strokeWidth={1.7} />
              </button>

              <button
                type="button"
                data-testid="sketch-present-btn"
                title="Present Frames"
                aria-label="Present Frames"
                onClick={() => {
                  closeOtherTransient();
                  onStartPresent();
                }}
                className="at-icon-btn at-focus-ring"
              >
                <Play className="w-4 h-4" strokeWidth={1.7} />
              </button>

              <button
                type="button"
                data-testid="sketch-share-btn"
                title="Share & Export Sketch"
                onClick={() => {
                  closeOtherTransient();
                  onOpenShare();
                }}
                className="at-btn-primary at-focus-ring h-8 px-3.5 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <span>Share</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  data-testid="sketch-header-more-btn"
                  data-active={showMoreMenuPop ? 'true' : 'false'}
                  title="Style, mode, library, pages & tools"
                  aria-label="More Sketch options"
                  aria-expanded={showMoreMenuPop}
                  onClick={() => {
                    const next = !showMoreMenuPop;
                    closeOtherTransient('menu');
                    setShowMoreMenuPop(next);
                  }}
                  className="at-icon-btn at-focus-ring relative"
                >
                  <MoreHorizontal className="w-4 h-4" strokeWidth={1.7} />
                  {unresolvedCommentCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[var(--at-accent)]" aria-hidden="true" />
                  )}
                </button>

                {showMoreMenuPop && (
                  <div
                    data-testid="sketch-header-more-popover"
                    className="at-popover fixed top-[64px] right-3 z-50 w-64 p-1.5 space-y-0.5 text-[13px]"
                  >
                    <button
                      type="button"
                      data-testid="sketch-menu-btn"
                      data-active={showMainMenu ? 'true' : 'false'}
                      onClick={() => {
                        setShowMoreMenuPop(false);
                        onToggleMainMenu();
                      }}
                      className="w-full h-8 px-2.5 rounded-[6px] flex items-center gap-2 text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                    >
                      <Menu className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} />
                      <span>Board &amp; File Menu</span>
                    </button>

                    <button
                      type="button"
                      data-testid="sketch-mode-toggle-btn"
                      aria-pressed={sketchRoughness > 0}
                      onClick={() => {
                        onChangeSketchRoughness(sketchRoughness > 0 ? 0 : 1);
                      }}
                      className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} />
                        <span>Drawing Feel</span>
                      </span>
                      <span className="text-[var(--at-ink-muted)]">{sketchRoughness > 0 ? 'Sketch' : 'Crisp'}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="sketch-style-toggle-btn"
                      onClick={() => {
                        const next = !manualStyleOpen;
                        closeOtherTransient('style');
                        setManualStyleOpen(next);
                      }}
                      className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} />
                        <span>Style &amp; Properties</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="sketch-library-btn"
                      onClick={() => {
                        const next = !showLibraryDrawer;
                        closeOtherTransient('library');
                        setShowLibraryDrawer(next);
                      }}
                      className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconLibrary className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" />
                        <span>Library &amp; Layers</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="sketch-pages-btn"
                      onClick={() => {
                        closeOtherTransient('pages');
                        setShowPagesPop(true);
                      }}
                      className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <IconLayers className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" />
                        <span>Pages</span>
                      </span>
                      <span className="tabular-nums text-[var(--at-ink-muted)]">{pages.length}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="sketch-comments-btn"
                      onClick={() => {
                        const next = !showCommentsPanel;
                        closeOtherTransient('comments');
                        setShowCommentsPanel(next);
                      }}
                      className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <MessageSquare className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} />
                        <span>Comments</span>
                      </span>
                      {unresolvedCommentCount > 0 && (
                        <span className="tabular-nums text-[var(--at-ink-muted)]">{unresolvedCommentCount}</span>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid="sketch-theme-grid-btn"
                      onClick={() => {
                        closeOtherTransient('themeGrid');
                        setShowThemeGridPop(true);
                      }}
                      className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} /> : <Moon className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} />}
                        <span>Theme &amp; Grid</span>
                      </span>
                      <span className="text-[var(--at-ink-muted)]">{theme === 'dark' ? 'Dark' : 'Light'}</span>
                    </button>

                    {(onToggleCreativeProMode || onOpenBrandGraph || onOpenMagicResize || onOpenMotionTimeline || onOpenCoDirector) && (
                      <>
                        <div className="h-px bg-[var(--at-border)] my-1" />
                        <div className="px-2.5 pt-1 pb-0.5 text-[12px] font-medium text-[var(--at-ink-muted)]">
                          Creative Tools
                        </div>
                        {onToggleCreativeProMode && (
                          <button
                            type="button"
                            data-testid="creative-pro-toggle"
                            onClick={() => {
                              setShowMoreMenuPop(false);
                              onToggleCreativeProMode();
                            }}
                            className="w-full h-8 px-2.5 rounded-[6px] flex items-center text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                          >
                            {creativeProMode ? 'Mode: Pro Stack' : 'Mode: Easy'}
                          </button>
                        )}
                        {onOpenBrandGraph && (
                          <button
                            type="button"
                            data-testid="open-brand-graph-btn"
                            onClick={() => {
                              setShowMoreMenuPop(false);
                              onOpenBrandGraph();
                            }}
                            className="w-full h-8 px-2.5 rounded-[6px] flex items-center text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                          >
                            Brand &amp; Graph
                          </button>
                        )}
                        {onOpenMagicResize && (
                          <button
                            type="button"
                            data-testid="open-magic-resize-btn"
                            onClick={() => {
                              setShowMoreMenuPop(false);
                              onOpenMagicResize();
                            }}
                            className="w-full h-8 px-2.5 rounded-[6px] flex items-center text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                          >
                            Magic Resize
                          </button>
                        )}
                        {onOpenMotionTimeline && (
                          <button
                            type="button"
                            data-testid="open-motion-timeline-btn"
                            onClick={() => {
                              setShowMoreMenuPop(false);
                              onOpenMotionTimeline();
                            }}
                            className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                          >
                            <span>Motion Timeline</span>
                            {showMotionTimeline && <span className="w-1.5 h-1.5 rounded-full bg-[var(--at-accent)]" />}
                          </button>
                        )}
                        {onOpenCoDirector && (
                          <button
                            type="button"
                            data-testid="open-codirector-btn"
                            onClick={() => {
                              setShowMoreMenuPop(false);
                              onOpenCoDirector();
                            }}
                            className="w-full h-8 px-2.5 rounded-[6px] flex items-center text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                          >
                            Co-Director
                          </button>
                        )}
                      </>
                    )}

                    <div className="h-px bg-[var(--at-border)] my-1" />
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        disabled={!canUndo}
                        onClick={() => {
                          onUndo();
                          setShowMoreMenuPop(false);
                        }}
                        className="h-8 px-2 rounded-[6px] flex items-center justify-center gap-1.5 text-[12px] text-[var(--at-ink-2)] hover:bg-[var(--at-surface-hover)] hover:text-[var(--at-ink)] disabled:opacity-35 cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5" strokeWidth={1.7} />
                        <span>Undo</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canRedo}
                        onClick={() => {
                          onRedo();
                          setShowMoreMenuPop(false);
                        }}
                        className="h-8 px-2 rounded-[6px] flex items-center justify-center gap-1.5 text-[12px] text-[var(--at-ink-2)] hover:bg-[var(--at-surface-hover)] hover:text-[var(--at-ink)] disabled:opacity-35 cursor-pointer"
                      >
                        <Redo2 className="w-3.5 h-3.5" strokeWidth={1.7} />
                        <span>Redo</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          </div>
        )}

        {/* LEFT FLOATING EXCALIDRAW PROPERTIES & SKETCH STYLE PANEL (CALM PROGRESSIVE INSPECTOR) */}
        {showLeftStylePanel && (
          <aside
            data-testid="sketch-excalidraw-inspector"
            aria-label="Excalidraw Sketch Style Properties"
            onPointerDown={(e) => e.stopPropagation()}
            className="oc-floating-paper hidden sm:flex absolute top-[72px] left-3.5 z-30 w-[224px] 2xl:w-[236px] max-h-[calc(100dvh-136px)] rounded-[12px] flex-col select-none overflow-hidden"
          >
            <div className="h-11 px-4 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
              <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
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
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  <IconClose className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto velum-thin-scroll p-3 pb-5 space-y-3 text-[12px]">
              {/* Brush Presets inside Sketch Style when Freehand / Pen is active */}
              {isFreehandSubject && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                    Brush Preset
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'fineliner' as SketchBrushStyle, label: 'Fineliner' },
                        { id: 'calligraphy' as SketchBrushStyle, label: 'Calligraphy' },
                        { id: 'highlighter' as SketchBrushStyle, label: 'Highlighter' },
                        { id: 'marker' as SketchBrushStyle, label: 'Marker' },
                        { id: 'washi' as SketchBrushStyle, label: 'Washi Tape' },
                      ] as const
                    ).map((b) => {
                      const active = primary
                        ? (primary.brushStyle || (primary.isHighlighter ? 'highlighter' : 'calligraphy')) === b.id
                        : sketchBrushStyle === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          data-testid={`sketch-inspector-brush-${b.id}`}
                          onClick={() => {
                            if (primary) {
                              onPatchSelected(
                                {
                                  brushStyle: b.id,
                                  isHighlighter: b.id === 'highlighter',
                                },
                                `${b.label} Brush`
                              );
                            } else {
                              onSelectBrushStyle(b.id);
                            }
                          }}
                          className={`h-7 px-2 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] border border-[var(--velum-accent)]/40 font-semibold'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          {b.label}
                        </button>
                      );
                    })}
                  </div>
                  {(primary
                    ? primary.brushStyle === 'washi'
                    : sketchBrushStyle === 'washi') &&
                    onChangeWashiPattern && (
                      <div className="pt-1 space-y-1">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                          Washi Pattern
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              { id: 'diagonal' as const, label: 'Diagonal' },
                              { id: 'grid' as const, label: 'Grid' },
                              { id: 'botanical' as const, label: 'Botanical' },
                            ] as const
                          ).map((pat) => {
                            const activePat = primary?.washiPattern || sketchWashiPattern;
                            return (
                              <button
                                key={pat.id}
                                type="button"
                                data-testid={`sketch-inspector-washi-pattern-${pat.id}`}
                                onClick={() => {
                                  if (primary) {
                                    onPatchSelected({ washiPattern: pat.id }, `${pat.label} Washi`);
                                  } else {
                                    onChangeWashiPattern(pat.id);
                                  }
                                }}
                                className={`h-6.5 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors ${
                                  activePat === pat.id
                                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] border border-[var(--velum-accent)]/40 font-semibold'
                                    : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                                }`}
                              >
                                {pat.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                </div>
              )}

              {/* Image Masking, Crop & Aspect Lock (when an image is selected) */}
              {isSingle && primary?.type === 'image' && (
                <div className="space-y-2 pb-2 border-b border-[var(--velum-border)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                      Image Crop Masks
                    </span>
                    {primary.naturalWidth && primary.naturalHeight && (
                      <button
                        type="button"
                        data-testid="sketch-image-reset-size"
                        onClick={() => {
                          const maxResetW = 480;
                          const sc = primary.naturalWidth! > maxResetW ? maxResetW / primary.naturalWidth! : 1;
                          onPatchSelected(
                            {
                              width: Math.max(48, Math.round(primary.naturalWidth! * sc)),
                              height: Math.max(36, Math.round(primary.naturalHeight! * sc)),
                              aspectRatioLocked: true,
                              imageCrop: undefined,
                            },
                            'Reset Image Size'
                          );
                        }}
                        className="px-2.5 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[12px] font-medium cursor-pointer transition-colors"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {(
                      [
                        { id: 'rect' as const, label: 'Rect' },
                        { id: 'rounded' as const, label: 'Round' },
                        { id: 'circle' as const, label: 'Circle' },
                        { id: 'squircle' as const, label: 'Sqrcl' },
                        { id: 'frame' as const, label: 'Frame' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        data-testid={`sketch-image-mask-${m.id}`}
                        onClick={() => onPatchSelected({ imageMask: m.id }, `${m.label} Mask`)}
                        className={`h-7 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors ${
                          (primary.imageMask || 'rect') === m.id
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] border border-[var(--velum-accent)]/40 font-semibold'
                            : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    data-testid="sketch-image-interactive-crop"
                    onClick={() => {
                      if (onEnterImageCropMode) {
                        onEnterImageCropMode(primary.id);
                      } else {
                        window.dispatchEvent(
                          new CustomEvent('velum-enter-image-crop', { detail: { elementId: primary.id } })
                        );
                      }
                    }}
                    className="w-full h-7.5 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[12px] font-semibold text-[var(--velum-ink)] cursor-pointer transition-colors"
                  >
                    Interactive Crop Handles (Double-Click)
                  </button>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[12px] text-[var(--velum-ink-muted)]">
                      <span>Crop zoom</span>
                      <span className="tabular-nums">{Math.round((primary.imageCrop?.left || 0) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Image crop zoom"
                      data-testid="sketch-image-crop-zoom"
                      min={0}
                      max={35}
                      value={Math.round((primary.imageCrop?.left || 0) * 100)}
                      onChange={(e) => {
                        const inset = Number(e.target.value) / 100;
                        onPatchSelected(
                          {
                            imageCrop:
                              inset <= 0 ? undefined : { left: inset, top: inset, right: inset, bottom: inset },
                          },
                          'Crop Image'
                        );
                      }}
                      className="w-full accent-[var(--velum-accent)] cursor-pointer"
                    />
                  </div>
                  <button
                    type="button"
                    data-testid="sketch-image-aspect-lock"
                    aria-pressed={Boolean(primary.aspectRatioLocked)}
                    onClick={() =>
                      onPatchSelected(
                        { aspectRatioLocked: !primary.aspectRatioLocked },
                        primary.aspectRatioLocked ? 'Unlock Aspect Ratio' : 'Lock Aspect Ratio'
                      )
                    }
                    className={`w-full h-7.5 rounded-[6px] px-3 text-[12px] font-medium flex items-center justify-between cursor-pointer transition-colors ${
                      primary.aspectRatioLocked
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] border border-[var(--velum-accent)]/40 font-semibold'
                        : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    <span>Aspect Ratio Lock</span>
                    <span>{primary.aspectRatioLocked ? 'Locked' : 'Free (Shift locks)'}</span>
                  </button>
                </div>
              )}

              {/* Stroke Color + tldraw Auto-Harmony Toggle */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                    Stroke
                  </span>
                  <div className="flex items-center gap-1">
                    {mixedStroke && (
                      <span
                        data-testid="sketch-mixed-stroke"
                        className="px-2 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink-muted)]"
                      >
                        Mixed
                      </span>
                    )}
                    {hasFillableShape && (
                      <button
                        type="button"
                        data-testid="sketch-auto-harmony-toggle"
                        aria-pressed={autoHarmonyFill}
                        title="Auto-Harmony Fill (pairs stroke with matching soft fill in 1 click)"
                        onClick={() => setAutoHarmonyFill((v) => !v)}
                        className={`px-2 py-0.5 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-colors ${
                          autoHarmonyFill
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                            : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        Harmony
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1">
                  {(theme === 'dark' ? QUICK_STROKE_SWATCHES_DARK : QUICK_STROKE_SWATCHES_LIGHT).map((hex) => {
                    const active =
                      !mixedStroke &&
                      (primary?.strokeColor || sketchStrokeColor).toLowerCase() === hex.toLowerCase();
                    const pairedFill =
                      theme === 'dark'
                        ? HARMONY_FILL_PAIR_DARK[hex.toLowerCase()]
                        : HARMONY_FILL_PAIR_LIGHT[hex.toLowerCase()];
                    return (
                      <button
                        key={hex}
                        type="button"
                        title={hex}
                        onClick={() => {
                          if (autoHarmonyFill && hasFillableShape && pairedFill) {
                            if (primary) {
                              onPatchSelected({ strokeColor: hex, backgroundColor: pairedFill }, 'Harmonized Style');
                            } else {
                              onSelectSketchStrokeColor(hex);
                              onSelectSketchFillColor(pairedFill);
                            }
                            return;
                          }
                          if (primary) {
                            onPatchSelected({ strokeColor: hex }, 'Stroke Color');
                          } else {
                            onSelectSketchStrokeColor(hex);
                          }
                        }}
                        className={`w-[22px] h-[22px] rounded-[6px] border cursor-pointer transition-transform ${
                          active
                            ? 'border-[var(--velum-accent)] ring-2 ring-[var(--velum-accent)]/35 scale-110'
                            : 'border-black/15 dark:border-white/25 hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    aria-label="Stroke hex"
                    data-testid="sketch-inspector-stroke-hex"
                    value={mixedStroke ? 'MIXED' : strokeHexInput}
                    onChange={(e) => setStrokeHexInput(e.target.value)}
                    onBlur={commitStrokeHex}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        commitStrokeHex();
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                    className="min-w-0 flex-1 h-7.5 px-2.5 rounded-[10px] bg-[var(--velum-surface-muted)] border border-transparent tabular-nums text-[12px] text-[var(--velum-ink)] focus:outline-none focus:bg-[var(--velum-surface)] focus:border-[var(--velum-accent)] transition-colors"
                  />
                  <button
                    type="button"
                    title="Pick Stroke Color (Eyedropper)"
                    aria-label="Pick Stroke Color"
                    onClick={() => triggerEyedropper('stroke')}
                    className="w-7.5 h-7.5 rounded-[6px] flex items-center justify-center bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[var(--velum-ink-muted)] cursor-pointer shrink-0 transition-colors"
                  >
                    <IconEyedropper className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Background Fill & Fill Texture (progressive accordion) */}
              {(hasFillableShape || (!primary && subjectType === 'selection')) && (
                <CalqueAccordionItem
                  open={styleAccordions.fill}
                  onToggle={() => toggleStyleAccordion('fill')}
                  className="pt-2 border-t border-[var(--velum-border)]"
                  buttonClassName="py-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]"
                  contentClassName="pt-2 space-y-2.5"
                  title={
                    <span className="inline-flex items-center gap-1.5">
                      <span>Fill & Background</span>
                      {(mixedFill || mixedFillStyle) && (
                        <span
                          data-testid={mixedFill ? 'sketch-mixed-fill' : 'sketch-mixed-fill-style'}
                          className="px-1.5 py-0.2 rounded-[6px] bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink-muted)] normal-case tracking-normal"
                        >
                          Mixed
                        </span>
                      )}
                    </span>
                  }
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      {(theme === 'dark' ? QUICK_FILL_SWATCHES_DARK : QUICK_FILL_SWATCHES).map((hex) => {
                        const active =
                          !mixedFill &&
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
                            className={`w-[22px] h-[22px] rounded-[6px] border cursor-pointer transition-transform ${
                              active
                                ? 'border-[var(--velum-accent)] ring-2 ring-[var(--velum-accent)]/35 scale-110'
                                : 'border-black/15 dark:border-white/25 hover:scale-105'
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
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        aria-label="Fill hex"
                        data-testid="sketch-inspector-fill-hex"
                        value={mixedFill ? 'MIXED' : fillHexInput}
                        onChange={(e) => setFillHexInput(e.target.value)}
                        onBlur={commitFillHex}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            commitFillHex();
                            (e.target as HTMLInputElement).blur();
                          }
                        }}
                        className="min-w-0 flex-1 h-7.5 px-2.5 rounded-[10px] bg-[var(--velum-surface-muted)] border border-transparent tabular-nums text-[12px] text-[var(--velum-ink)] focus:outline-none focus:bg-[var(--velum-surface)] focus:border-[var(--velum-accent)] transition-colors"
                      />
                      <button
                        type="button"
                        title="Pick Fill Color (Eyedropper)"
                        aria-label="Pick Fill Color"
                        onClick={() => triggerEyedropper('fill')}
                        className="w-7.5 h-7.5 rounded-[6px] flex items-center justify-center bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[var(--velum-ink-muted)] cursor-pointer shrink-0 transition-colors"
                      >
                        <IconEyedropper className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Progressive Fill Texture: hidden when Background is Transparent */}
                  {(mixedFill || (primary?.backgroundColor ?? sketchFillColor).toLowerCase() !== 'transparent') && (
                    <div className="space-y-1.5">
                      <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Texture</div>
                      <div className="grid grid-cols-4 gap-1.5">
                        <button
                          type="button"
                          data-testid="sketch-fill-texture-hachure"
                          title="Hachure"
                          onClick={() => {
                            if (primary) onPatchSelected({ fillStyle: 'hachure', fillOpacity: 100 }, 'Hachure Fill');
                            else onChangeSketchFillTexture('hachure');
                          }}
                          className={`h-7.5 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                            !mixedFillStyle && activeFillTexture === 'hachure'
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          <IconFillHachure className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          data-testid="sketch-fill-texture-cross-hatch"
                          title="Cross-hatch"
                          onClick={() => {
                            if (primary) onPatchSelected({ fillStyle: 'cross-hatch', fillOpacity: 100 }, 'Cross-hatch Fill');
                            else onChangeSketchFillTexture('cross-hatch');
                          }}
                          className={`h-7.5 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                            !mixedFillStyle && activeFillTexture === 'cross-hatch'
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          <IconFillCrossHatch className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          data-testid="sketch-fill-texture-zigzag"
                          title="Zigzag"
                          aria-label="Zigzag fill texture"
                          onClick={() => {
                            if (primary) onPatchSelected({ fillStyle: 'zigzag', fillOpacity: 100 }, 'Zigzag Fill');
                            else onChangeSketchFillTexture('zigzag');
                          }}
                          className={`h-7.5 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                            !mixedFillStyle && activeFillTexture === 'zigzag'
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="2.25" y="2.25" width="11.5" height="11.5" rx="2.2" />
                            <path d="M4.2 6.2 6.1 4.4l1.9 1.8 1.9-1.8 1.9 1.8" />
                            <path d="M4.2 10.2 6.1 8.4l1.9 1.8 1.9-1.8 1.9 1.8" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          data-testid="sketch-fill-texture-solid"
                          title="Solid"
                          onClick={() => {
                            if (primary) onPatchSelected({ fillStyle: 'solid', fillOpacity: 100 }, 'Solid Fill');
                            else onChangeSketchFillTexture('solid');
                          }}
                          className={`h-7.5 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                            !mixedFillStyle && activeFillTexture === 'solid'
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          <IconFillSolid className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </CalqueAccordionItem>
              )}

              {/* Progressive Stroke Width, Style, Sloppiness, Edges, Arrow routing */}
              {(isStrokeCapable || isShapeWithEdges || isConnectorSubject || !primary) && (
                <CalqueAccordionItem
                  open={styleAccordions.strokeDetail}
                  onToggle={() => toggleStyleAccordion('strokeDetail')}
                  className="pt-2 border-t border-[var(--velum-border)]"
                  buttonClassName="py-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]"
                  contentClassName="pt-2 space-y-2.5"
                  title="Stroke & Edges"
                >
                  {isStrokeCapable && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Stroke width</span>
                        {mixedStrokeWidth && (
                          <span
                            data-testid="sketch-mixed-stroke-width"
                            className="px-1.5 py-0.2 rounded-[6px] bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink-muted)]"
                          >
                            Mixed
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {SKETCH_STROKE_WIDTHS.map((w, idx) => {
                          const active =
                            !mixedStrokeWidth &&
                            (idx === 0
                              ? activeStrokeWidth <= 1.4
                              : idx === 1
                              ? activeStrokeWidth > 1.4 && activeStrokeWidth <= 3
                              : activeStrokeWidth > 3);
                          const title = idx === 0 ? 'Thin (1px)' : idx === 1 ? 'Bold (2px)' : 'Extra bold (4px)';
                          return (
                            <button
                              key={w}
                              type="button"
                              data-testid={`sketch-stroke-width-${w}`}
                              title={title}
                              onClick={() => {
                                if (primary) onPatchSelected({ strokeWidth: w }, title);
                                else onChangeSketchStrokeWidth(w);
                              }}
                              className={`h-7.5 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35'
                                  : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                              }`}
                            >
                              {idx === 0 ? (
                                <IconStrokeWidthThin className="w-5 h-2.5" />
                              ) : idx === 1 ? (
                                <IconStrokeWidthMedium className="w-5 h-2.5" />
                              ) : (
                                <IconStrokeWidthBold className="w-5 h-2.5" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {isStrokeCapable && !isFreehandSubject && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Stroke style</span>
                        {mixedStrokeStyle && (
                          <span
                            data-testid="sketch-mixed-stroke-style"
                            className="px-1.5 py-0.2 rounded-[6px] bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink-muted)]"
                          >
                            Mixed
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'solid' as StrokeStyle, title: 'Solid', Icon: IconStrokeStyleSolid },
                            { id: 'dashed' as StrokeStyle, title: 'Dashed', Icon: IconStrokeStyleDashed },
                            { id: 'dotted' as StrokeStyle, title: 'Dotted', Icon: IconStrokeStyleDotted },
                          ] as const
                        ).map(({ id, title, Icon }) => (
                          <button
                            key={id}
                            type="button"
                            data-testid={`sketch-stroke-style-${id}`}
                            title={title}
                            onClick={() => {
                              if (primary) onPatchSelected({ strokeStyle: id }, `${title} Stroke`);
                              else onChangeSketchStrokeStyle(id);
                            }}
                            className={`h-7.5 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                              !mixedStrokeStyle && activeStrokeStyle === id
                                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35'
                                : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                            }`}
                          >
                            <Icon className="w-5 h-2.5" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {(isStrokeCapable || !primary) && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Sloppiness</span>
                        <span className="text-[12px] text-[var(--velum-ink-muted)]">
                          {mixedRoughness ? (
                            <span
                              data-testid="sketch-mixed-roughness"
                              className="px-1.5 py-0.2 rounded-[6px] bg-[var(--velum-surface-muted)] text-[12px] font-medium"
                            >
                              Mixed
                            </span>
                          ) : activeRoughness === 0 ? (
                            'Architectural'
                          ) : activeRoughness === 1 ? (
                            'Organic'
                          ) : (
                            'Sketchy'
                          )}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          data-testid="sketch-roughness-0"
                          title="Architect (Straight)"
                          onClick={() => {
                            if (primary) onPatchSelected({ roughness: 0 }, 'Architect Feel');
                            else onChangeSketchRoughness(0);
                          }}
                          className={`h-7.5 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                            !mixedRoughness && activeRoughness === 0
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          <IconSloppinessArchitect className="w-5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          data-testid="sketch-roughness-1"
                          title="Artist (Slight curve)"
                          onClick={() => {
                            if (primary) onPatchSelected({ roughness: 1 }, 'Artist Feel');
                            else onChangeSketchRoughness(1);
                          }}
                          className={`h-7.5 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                            !mixedRoughness && activeRoughness === 1
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          <IconSloppinessArtist className="w-5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          data-testid="sketch-roughness-2"
                          title="Cartoonist (Rough curve)"
                          onClick={() => {
                            if (primary) onPatchSelected({ roughness: 2 }, 'Cartoonist Feel');
                            else onChangeSketchRoughness(2);
                          }}
                          className={`h-7.5 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                            !mixedRoughness && activeRoughness === 2
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          <IconSloppinessCartoonist className="w-5 h-2.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {isShapeWithEdges && (
                    <div className="space-y-1.5">
                      <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Edges</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          data-testid="sketch-edges-sharp"
                          title="Sharp Edges"
                          onClick={() => {
                            if (primary) onPatchSelected({ roundness: false, borderRadius: 0 }, 'Sharp Edges');
                            else onChangeSketchRoundness(false);
                          }}
                          className={`h-7.5 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                            !mixedRoundness && !activeRoundness
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          <IconEdgesSharp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          data-testid="sketch-edges-round"
                          title="Round Edges"
                          onClick={() => {
                            if (primary) onPatchSelected({ roundness: true, borderRadius: undefined }, 'Round Edges');
                            else onChangeSketchRoundness(true);
                          }}
                          className={`h-7.5 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                            !mixedRoundness && activeRoundness
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          <IconEdgesRound className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {isConnectorSubject && (
                    <div className="space-y-2">
                      <div className="space-y-1.5">
                        <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Arrow type</div>
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              { id: 'straight' as ArrowRouting, label: 'Sharp' },
                              { id: 'curved' as ArrowRouting, label: 'Curved' },
                              { id: 'elbow' as ArrowRouting, label: 'Elbow' },
                            ] as const
                          ).map((rt) => (
                            <button
                              key={rt.id}
                              type="button"
                              data-testid={`sketch-arrow-routing-${rt.id}`}
                              onClick={() => {
                                if (primary) onPatchSelected({ arrowRouting: rt.id }, `${rt.label} Arrow`);
                                else onChangeSketchArrowRouting(rt.id);
                              }}
                              className={`h-7 rounded-[10px] text-[12px] font-medium cursor-pointer transition-colors ${
                                activeArrowRouting === rt.id
                                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35 font-semibold'
                                  : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                              }`}
                            >
                              {rt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {isArrowSubject && (
                        <div className="space-y-1.5">
                          <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Arrowheads</div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <div className="flex flex-col gap-0.5 text-[12px] text-[var(--velum-ink-muted)]">
                              <span>Start</span>
                              <Select
                                ariaLabel="Start arrowhead"
                                testId="sketch-start-arrowhead"
                                value={activeStartArrowhead || 'none'}
                                onChange={(raw) => {
                                  const val = raw === 'none' ? null : (raw as ArrowheadType);
                                  if (primary) onPatchSelected({ startArrowhead: val }, 'Start Arrowhead');
                                  else onChangeSketchStartArrowhead(val);
                                }}
                                compact
                                className="w-full"
                                options={[
                                  { value: 'none', label: 'None' },
                                  { value: 'arrow', label: 'Arrow' },
                                  { value: 'triangle', label: 'Triangle' },
                                  { value: 'bar', label: 'Bar' },
                                  { value: 'dot', label: 'Dot' },
                                  { value: 'diamond', label: 'Diamond' },
                                ]}
                              />
                            </div>
                            <div className="flex flex-col gap-0.5 text-[12px] text-[var(--velum-ink-muted)]">
                              <span>End</span>
                              <Select
                                ariaLabel="End arrowhead"
                                testId="sketch-end-arrowhead"
                                value={activeEndArrowhead || 'none'}
                                onChange={(raw) => {
                                  const val = raw === 'none' ? null : (raw as ArrowheadType);
                                  if (primary) onPatchSelected({ endArrowhead: val }, 'End Arrowhead');
                                  else onChangeSketchEndArrowhead(val);
                                }}
                                compact
                                className="w-full"
                                options={[
                                  { value: 'none', label: 'None' },
                                  { value: 'arrow', label: 'Arrow' },
                                  { value: 'triangle', label: 'Triangle' },
                                  { value: 'bar', label: 'Bar' },
                                  { value: 'dot', label: 'Dot' },
                                  { value: 'diamond', label: 'Diamond' },
                                ]}
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </CalqueAccordionItem>
              )}

              {/* Typography: Progressive Accordion */}
              {isTextSubject && (
                <CalqueAccordionItem
                  open={styleAccordions.typography}
                  onToggle={() => toggleStyleAccordion('typography')}
                  className="pt-2 border-t border-[var(--velum-border)]"
                  buttonClassName="py-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]"
                  contentClassName="pt-2 space-y-2.5"
                  title="Typography"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Font family</span>
                      {mixedFontFamily && (
                        <span
                          data-testid="sketch-mixed-font-family"
                          className="px-1.5 py-0.2 rounded-[6px] bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink-muted)]"
                        >
                          Mixed
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {SKETCH_FONT_FAMILIES.map((ff) => (
                        <button
                          key={ff.id}
                          type="button"
                          data-testid={`sketch-font-family-${ff.id}`}
                          title={ff.label}
                          onClick={() => {
                            if (primary) onPatchSelected({ fontFamily: ff.id }, ff.label);
                            else onChangeSketchFontFamily(ff.id);
                          }}
                          className={`h-7 rounded-[10px] text-[12px] font-medium cursor-pointer transition-colors ${
                            !mixedFontFamily && activeFontFamily === ff.id
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35 font-semibold'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          {ff.shortLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Font size</span>
                      {mixedFontSize && (
                        <span
                          data-testid="sketch-mixed-font-size"
                          className="px-1.5 py-0.2 rounded-[6px] bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink-muted)]"
                        >
                          Mixed
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {SKETCH_FONT_SIZE_PRESETS.map((preset) => {
                        const active = !mixedFontSize && Math.abs(activeFontSize - preset.size) <= 2;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            data-testid={`sketch-font-size-${preset.id}`}
                            title={`${preset.label} (${preset.size}px)`}
                            onClick={() => {
                              if (primary) onPatchSelected({ fontSize: preset.size }, `${preset.label} Text`);
                              else onChangeSketchFontSize(preset.size);
                            }}
                            className={`h-7 rounded-[10px] text-[12px] font-medium cursor-pointer transition-colors ${
                              active
                                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35 font-semibold'
                                : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                            }`}
                          >
                            {preset.id}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Text align</span>
                      {mixedTextAlign && (
                        <span
                          data-testid="sketch-mixed-text-align"
                          className="px-1.5 py-0.2 rounded-[6px] bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink-muted)]"
                        >
                          Mixed
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['left', 'center', 'right'] as const).map((al) => (
                        <button
                          key={al}
                          type="button"
                          data-testid={`sketch-text-align-${al}`}
                          onClick={() => {
                            if (primary) onPatchSelected({ textAlign: al }, `Align ${al}`);
                            else onChangeSketchTextAlign(al);
                          }}
                          className={`h-7 rounded-[10px] text-[12px] font-medium capitalize cursor-pointer transition-colors ${
                            !mixedTextAlign && activeTextAlign === al
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] ring-1 ring-[var(--velum-accent)]/35 font-semibold'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          {al}
                        </button>
                      ))}
                    </div>
                  </div>
                </CalqueAccordionItem>
              )}

              {/* Opacity */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                    Opacity
                  </span>
                  <span className="tabular-nums text-[12px] text-[var(--velum-ink-muted)]">
                    {mixedOpacity ? (
                      <span
                        data-testid="sketch-mixed-opacity"
                        className="px-1.5 py-0.2 rounded bg-[var(--velum-surface-muted)] text-[12px] font-medium"
                      >
                        Mixed
                      </span>
                    ) : (
                      Math.round(activeOpacity)
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-[var(--velum-ink-muted)]">0</span>
                  <input
                    type="range"
                    aria-label="Opacity"
                    data-testid="sketch-opacity-slider"
                    min={0}
                    max={100}
                    value={Math.round(activeOpacity)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (primary) onPatchSelected({ opacity: val }, 'Opacity');
                      else onChangeSketchOpacity(val);
                    }}
                    className="flex-1 accent-[var(--velum-accent)] cursor-pointer"
                  />
                  <span className="tabular-nums text-[12px] font-medium text-[var(--velum-ink)]">
                    {mixedOpacity ? '—' : Math.round(activeOpacity)}
                  </span>
                </div>
              </div>

              {primary && (
                <CalqueAccordionItem
                  open={styleAccordions.arrange}
                  onToggle={() => toggleStyleAccordion('arrange')}
                  className="pt-2 border-t border-[var(--velum-border)]"
                  buttonClassName="py-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]"
                  contentClassName="pt-2 space-y-2.5"
                  title="Arrange & Actions"
                >
                  {onReorderLayer && (
                    <div className="space-y-1.5">
                      <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Layers</div>
                      <div className="grid grid-cols-4 gap-1">
                        <button
                          type="button"
                          title="Send to back"
                          aria-label="Send to back"
                          onClick={() => onReorderLayer('back')}
                          className="h-7 rounded-[10px] flex items-center justify-center bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <IconLayerSendToBack className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Send backward"
                          aria-label="Send backward"
                          onClick={() => onReorderLayer('backward')}
                          className="h-7 rounded-[10px] flex items-center justify-center bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <IconLayerSendBackward className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Bring forward"
                          aria-label="Bring forward"
                          onClick={() => onReorderLayer('forward')}
                          className="h-7 rounded-[10px] flex items-center justify-center bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <IconLayerBringForward className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Bring to front"
                          aria-label="Bring to front"
                          onClick={() => onReorderLayer('front')}
                          className="h-7 rounded-[10px] flex items-center justify-center bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <IconLayerBringToFront className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedElements.length > 1 && (
                    <div className="space-y-1.5">
                      <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Align & Distribute</div>
                      <div className="grid grid-cols-4 gap-1">
                        <button
                          type="button"
                          title="Align Left"
                          onClick={() => onAlign('left')}
                          className="h-7 rounded-[10px] flex items-center justify-center bg-[var(--velum-surface-muted)]/70 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <IconAlignLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Align Center H"
                          onClick={() => onAlign('center')}
                          className="h-7 rounded-[10px] flex items-center justify-center bg-[var(--velum-surface-muted)]/70 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <IconAlignCenterH className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Align Right"
                          onClick={() => onAlign('right')}
                          className="h-7 rounded-[10px] flex items-center justify-center bg-[var(--velum-surface-muted)]/70 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <IconAlignRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Align Top"
                          onClick={() => onAlign('top')}
                          className="h-7 rounded-[10px] flex items-center justify-center bg-[var(--velum-surface-muted)]/70 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <IconAlignTop className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Align Middle V"
                          onClick={() => onAlign('middle')}
                          className="h-7 rounded-[10px] flex items-center justify-center bg-[var(--velum-surface-muted)]/70 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <IconAlignMiddleV className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Align Bottom"
                          onClick={() => onAlign('bottom')}
                          className="h-7 rounded-[10px] flex items-center justify-center bg-[var(--velum-surface-muted)]/70 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <IconAlignBottom className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Distribute Horizontally"
                          onClick={() => onDistribute('horizontal')}
                          className="h-7 rounded-[10px] flex items-center justify-center bg-[var(--velum-surface-muted)]/70 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <IconDistributeHorizontal className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Distribute Vertically"
                          onClick={() => onDistribute('vertical')}
                          className="h-7 rounded-[10px] flex items-center justify-center bg-[var(--velum-surface-muted)]/70 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          <IconDistributeVertical className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {(onMatchSize || onUniformSpacing) && (
                        <div className="pt-1 space-y-1">
                          {onMatchSize && (
                            <div className="grid grid-cols-3 gap-1">
                              {(
                                [
                                  { id: 'width' as const, label: 'Match W' },
                                  { id: 'height' as const, label: 'Match H' },
                                  { id: 'both' as const, label: 'Match' },
                                ] as const
                              ).map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  data-testid={`sketch-match-size-${item.id}`}
                                  onClick={() => onMatchSize(item.id)}
                                  className="h-6.5 rounded-[10px] bg-[var(--velum-surface-muted)]/80 hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[12px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
                                >
                                  {item.label}
                                </button>
                              ))}
                            </div>
                          )}
                          {onUniformSpacing && (
                            <div className="grid grid-cols-2 gap-1">
                              <button
                                type="button"
                                data-testid="sketch-uniform-gap-h"
                                onClick={() => onUniformSpacing('horizontal', 24)}
                                className="h-6.5 rounded-[10px] bg-[var(--velum-surface-muted)]/80 hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[12px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
                              >
                                24px Row Gap
                              </button>
                              <button
                                type="button"
                                data-testid="sketch-uniform-gap-v"
                                onClick={() => onUniformSpacing('vertical', 24)}
                                className="h-6.5 rounded-[10px] bg-[var(--velum-surface-muted)]/80 hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[12px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
                              >
                                24px Col Gap
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {onSelectSimilar && selectedElements.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Select Similar</div>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            { id: 'type' as const, label: 'Type' },
                            { id: 'color' as const, label: 'Stroke' },
                            { id: 'fill' as const, label: 'Fill' },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`sketch-select-similar-${item.id}`}
                            onClick={() => onSelectSimilar(item.id)}
                            className="h-6.5 rounded-[10px] bg-[var(--velum-surface-muted)]/80 hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[12px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Actions</div>
                    <div className="flex items-center gap-1.5">
                      {onDuplicate && (
                        <button
                          type="button"
                          title="Duplicate"
                          onClick={onDuplicate}
                          className="w-7.5 h-7.5 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <IconCopy className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isSingle && (
                        <button
                          type="button"
                          title="Delete"
                          onClick={() => onDeleteElement(primary.id)}
                          className="w-7.5 h-7.5 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <IconTrash className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {onToggleGroup && selectedElements.length > 1 && (
                        <button
                          type="button"
                          title="Group / Ungroup"
                          onClick={onToggleGroup}
                          className="w-7.5 h-7.5 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <IconGroup className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="sketch-element-link-btn"
                        title={primary.docsUrl ? `Edit URL (${primary.docsUrl})` : 'Attach URL link to shape'}
                        onClick={() => setLinkEditorOpen((v) => !v)}
                        className={`w-7.5 h-7.5 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors ${
                          linkEditorOpen || primary.docsUrl
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                            : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        <IconLinkGlyph className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {onOpenSketchAI && (
                      <button
                        type="button"
                        data-testid="sketch-selection-wireframe-to-code"
                        onClick={() => onOpenSketchAI('wireframe')}
                        className="w-full h-7.5 px-3 rounded-[6px] bg-[var(--velum-accent-soft)] hover:bg-[var(--velum-accent)] text-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <IconFrame className="w-3.5 h-3.5" />
                        <span>AI Wireframe-to-Code</span>
                      </button>
                    )}

                    {linkEditorOpen && (
                      <form
                        data-testid="sketch-element-link-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const raw = linkUrlDraft.trim();
                          if (!raw) {
                            onPatchSelected({ docsUrl: undefined }, 'Clear Link');
                            setLinkEditorOpen(false);
                            return;
                          }
                          if (/^(javascript|data|vbscript):/i.test(raw)) return;
                          const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
                          onPatchSelected({ docsUrl: normalized }, 'Attach Link');
                          setLinkEditorOpen(false);
                        }}
                        className="space-y-1.5 pt-1"
                      >
                        <input
                          type="text"
                          data-testid="sketch-element-link-input"
                          value={linkUrlDraft}
                          onChange={(e) => setLinkUrlDraft(e.target.value)}
                          placeholder="https://docs.example.com"
                          className="w-full h-7.5 px-2.5 rounded-[10px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border-strong)] text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                        />
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="submit"
                            data-testid="sketch-element-link-save"
                            className="flex-1 h-7 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer transition-colors"
                          >
                            Save link
                          </button>
                          {primary.docsUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                onPatchSelected({ docsUrl: undefined }, 'Remove Link');
                                setLinkUrlDraft('');
                                setLinkEditorOpen(false);
                              }}
                              className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] text-[12px] text-[var(--velum-danger)] cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </form>
                    )}

                    {primary.docsUrl && !linkEditorOpen && (
                      <div className="flex items-center justify-between gap-1 px-2.5 py-1 rounded-[10px] bg-[var(--velum-accent-soft)]/50 text-[12px]">
                        <a
                          href={primary.docsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[var(--velum-accent)] font-medium truncate hover:underline"
                        >
                          {primary.docsUrl.replace(/^https?:\/\//i, '')}
                        </a>
                      </div>
                    )}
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
                    <div className="pt-1">
                      <button
                        type="button"
                        data-testid="sketch-enable-pro-stack-btn"
                        onClick={onToggleCreativeProMode}
                        className="w-full h-8 px-3 rounded-[6px] border border-dashed border-[var(--velum-border-strong)] hover:border-[var(--velum-accent)] text-[12px] font-semibold text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer transition-colors"
                      >
                        Pro Stack (Vectors, Blend, LUTs, Masks)
                      </button>
                    </div>
                  ) : null}
                </CalqueAccordionItem>
              )}

              {!primary && (tool === 'selection' || tool === 'hand') && (
                <CalqueAccordionItem
                  open={styleAccordions.canvasPaper}
                  onToggle={() => toggleStyleAccordion('canvasPaper')}
                  className="pt-2 border-t border-[var(--velum-border)]"
                  buttonClassName="py-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]"
                  contentClassName="pt-2 space-y-3"
                  title="Paper & Surface"
                >
                  <div className="space-y-1.5">
                    <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Curated Ink Palettes</div>
                    <div className="space-y-1">
                      {SKETCH_CURATED_PALETTES.map((pal) => {
                        const active = activePalette.id === pal.id;
                        return (
                          <button
                            key={pal.id}
                            type="button"
                            data-testid={`sketch-palette-${pal.id}`}
                            onClick={() => onApplySketchPalette(pal.id)}
                            className={`w-full px-2.5 py-1.5 rounded-[12px] border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              active
                                ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]/55'
                                : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)]'
                            }`}
                          >
                            <span className="text-[12px] font-medium text-[var(--velum-ink)] truncate">
                              {pal.label}
                            </span>
                            <span className="flex items-center gap-1 shrink-0">
                              <span
                                className="w-3 h-3 rounded-full border border-black/15 dark:border-white/25"
                                style={{ backgroundColor: pal.canvasBg }}
                              />
                              <span
                                className="w-3 h-3 rounded-full border border-black/15 dark:border-white/25"
                                style={{ backgroundColor: pal.defaultInk }}
                              />
                              <span
                                className="w-3 h-3 rounded-full border border-black/15 dark:border-white/25"
                                style={{ backgroundColor: pal.accent }}
                              />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Heading Voice</div>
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
                          className={`h-7 rounded-[10px] text-[12px] font-medium cursor-pointer transition-colors ${
                            sketchHeadingFont === hf.id
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          {hf.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Paper Ruling</div>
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
                          className={`h-7 rounded-[10px] text-[12px] font-medium cursor-pointer transition-colors ${
                            gridStyle === g.id
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Canvas Paper</div>
                    <div className="flex items-center justify-between gap-1">
                      {CANVAS_FILL_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.label}
                          onClick={() => onSetCanvasBackground(sw.hex)}
                          className={`w-[24px] h-[24px] rounded-[6px] border cursor-pointer transition-transform ${
                            canvasBackground.toLowerCase() === sw.hex.toLowerCase()
                              ? 'border-[var(--velum-accent)] ring-2 ring-[var(--velum-accent)]/35 scale-110'
                              : 'border-[var(--velum-border-strong)] hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                    </div>
                  </div>
                </CalqueAccordionItem>
              )}
            </div>
          </aside>
        )}

        {/* RIGHT FLOATING EXCALIDRAW LIBRARY & SKETCH KIT DRAWER (CALM PROGRESSIVE GLASS) */}
        {!zenMode && showLibraryDrawer && (
          <aside
            data-testid="sketch-library-drawer"
            aria-label="Sketch Shapes and Library"
            onPointerDown={(e) => e.stopPropagation()}
            className="oc-floating-paper hidden sm:flex absolute top-[72px] right-3.5 z-30 w-[284px] max-h-[calc(100dvh-136px)] flex-col rounded-[12px] select-none overflow-hidden"
          >
            {/* Header Tabs: Library | Slides | Templates | Layers */}
            <div className="h-11 px-2.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-1 shrink-0">
              <div className="flex items-center gap-0.5 min-w-0">
                {(
                  [
                    { id: 'library' as const, label: 'Library' },
                    { id: 'slides' as const, label: `Slides${orderedSlides.length > 0 ? ` (${orderedSlides.length})` : ''}` },
                    { id: 'templates' as const, label: 'Templates' },
                    { id: 'layers' as const, label: 'Layers' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`sketch-library-tab-${tab.id}`}
                    onClick={() => setLibraryTab(tab.id)}
                    className={`h-7 px-2 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                      libraryTab === tab.id
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                        : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  data-testid="sketch-library-pin"
                  aria-pressed={pinLibraryOpen}
                  title={pinLibraryOpen ? 'Pinned open (click to auto-close on insert)' : 'Pin Library open'}
                  onClick={() => setPinLibraryOpen((v) => !v)}
                  className={`h-6.5 px-2 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-colors ${
                    pinLibraryOpen
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                      : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)]'
                  }`}
                >
                  {pinLibraryOpen ? 'Pinned' : 'Pin'}
                </button>
                <button
                  type="button"
                  aria-label="Close Library"
                  onClick={() => setShowLibraryDrawer(false)}
                  className="w-6.5 h-6.5 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0"
                >
                  <IconClose className="w-3.5 h-3.5" />
                </button>
              </div>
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
                      className="w-full h-8 pl-8 pr-3 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto velum-thin-scroll p-2.5 space-y-4">
                  {/* Flowchart & Excalidraw Shapes */}
                  {flowchartAssets.length > 0 && (
                    <section className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-0.5">
                        Flowchart &amp; Shapes
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {flowchartAssets.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                'application/x-velum-library',
                                JSON.stringify({ kind: 'basic', id: item.id })
                              );
                              e.dataTransfer.setData('text/plain', item.label);
                            }}
                            data-testid={`sketch-asset-${item.id}`}
                            onClick={item.insert}
                            className="h-[64px] px-1 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:bg-[var(--velum-accent-soft)] hover:border-[var(--velum-accent)] flex flex-col items-center justify-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-grab active:cursor-grabbing transition-colors"
                          >
                            <SketchAssetGlyph id={item.id} />
                            <span className="text-[12px] font-medium truncate max-w-full leading-none">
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
                      <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-0.5">
                        Connectors
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {connectorAssets.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                'application/x-velum-library',
                                JSON.stringify({ kind: 'connector', id: c.id })
                              );
                              e.dataTransfer.setData('text/plain', c.label);
                            }}
                            data-testid={`sketch-connector-${c.id}`}
                            onClick={() => {
                              onInsertElement(
                                createConnectorPresetElement(c, viewportCenter, theme),
                                `Insert ${c.label}`
                              );
                              if (!pinLibraryOpenRef.current) setShowLibraryDrawer(false);
                            }}
                            className="h-9 px-2.5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:bg-[var(--velum-accent-soft)] hover:border-[var(--velum-accent)] flex items-center gap-1.5 text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-grab active:cursor-grabbing transition-colors"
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
                      <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-0.5">
                        Sketch Kit
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {sketchCalloutAssets.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                'application/x-velum-library',
                                JSON.stringify({ kind: 'sketch-callout', id: item.id })
                              );
                              e.dataTransfer.setData('text/plain', item.label);
                            }}
                            data-testid={`sketch-asset-${item.id}`}
                            onClick={item.insert}
                            className="h-[64px] px-1 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:bg-[var(--velum-accent-soft)] hover:border-[var(--velum-accent)] flex flex-col items-center justify-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-grab active:cursor-grabbing transition-colors"
                          >
                            <SketchAssetGlyph id={item.id} calloutNum={nextCalloutNum} />
                            <span className="text-[12px] font-medium truncate max-w-full leading-none">
                              {item.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* UI Wireframe Kit */}
                  {wireframeAssets.length > 0 && (
                    <section className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-0.5">
                        UI Wireframe Kit
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {wireframeAssets.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                'application/x-velum-library',
                                JSON.stringify({ kind: 'sketch-wireframe', id: item.id })
                              );
                              e.dataTransfer.setData('text/plain', item.label);
                            }}
                            data-testid={`sketch-asset-${item.id}`}
                            onClick={item.insert}
                            className="h-[64px] px-1 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:bg-[var(--velum-accent-soft)] hover:border-[var(--velum-accent)] flex flex-col items-center justify-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-grab active:cursor-grabbing transition-colors"
                          >
                            <SketchAssetGlyph id={item.id} />
                            <span className="text-[12px] font-medium truncate max-w-full leading-none">
                              {item.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Excalidraw Library Kits (.excalidrawlib) */}
                  <section className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                        Kits (.excalidrawlib)
                      </span>
                      <div className="flex items-center gap-1">
                        <label
                          data-testid="sketch-import-lib-btn"
                          className="h-6 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] text-[12px] font-medium cursor-pointer inline-flex items-center"
                        >
                          Import
                          <input
                            type="file"
                            accept=".excalidrawlib,.json"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file || !onImportLibraries) return;
                              const reader = new FileReader();
                              reader.onload = () => {
                                const parsed = parseExcalidrawLibJSON(String(reader.result || ''));
                                if (parsed.length > 0) {
                                  onImportLibraries(parsed);
                                  setLibStatusMsg(`Imported ${parsed.length} kit${parsed.length > 1 ? 's' : ''}`);
                                } else {
                                  setLibStatusMsg('No valid items in .excalidrawlib file');
                                }
                              };
                              reader.readAsText(file);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          data-testid="sketch-export-lib-btn"
                          onClick={() => {
                            const json = serializeToExcalidrawLibJSON(uniqueLibraryKits);
                            const blob = new Blob([json], { type: 'application/json' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = 'calque-trace-kits.excalidrawlib';
                            a.click();
                            setTimeout(() => URL.revokeObjectURL(url), 1000);
                          }}
                          className="h-6 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] text-[12px] font-medium cursor-pointer"
                        >
                          Export
                        </button>
                      </div>
                    </div>

                    {onSaveSelectionToLibrary && selectedElements.length > 0 && (
                      showSaveKitForm ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const name = savingKitName.trim() || `Sketch Kit ${customLibraries.length + 1}`;
                            onSaveSelectionToLibrary(name, selectedElements);
                            setSavingKitName('');
                            setShowSaveKitForm(false);
                            setLibStatusMsg(`Saved "${name}"`);
                          }}
                          className="flex items-center gap-1"
                        >
                          <input
                            type="text"
                            value={savingKitName}
                            onChange={(e) => setSavingKitName(e.target.value)}
                            placeholder="Kit name..."
                            className="flex-1 min-w-0 h-7 px-2.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12px]"
                            autoFocus
                          />
                          <button
                            type="submit"
                            className="h-7 px-3 rounded-[6px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer"
                          >
                            Save
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          data-testid="sketch-save-selection-lib-btn"
                          onClick={() => setShowSaveKitForm(true)}
                          className="w-full h-7.5 rounded-[6px] border border-dashed border-[var(--velum-accent)]/50 bg-[var(--velum-accent-soft)]/35 hover:bg-[var(--velum-accent-soft)] text-[12px] font-semibold text-[var(--velum-accent)] cursor-pointer"
                        >
                          + Save Selection ({selectedElements.length}) to Kits
                        </button>
                      )
                    )}

                    {libStatusMsg && (
                      <div className="text-[12px] text-[var(--velum-accent)] font-medium px-0.5">
                        {libStatusMsg}
                      </div>
                    )}

                    <div className="space-y-1">
                      {uniqueLibraryKits
                        .filter((kit) =>
                          !assetQuery.trim() ||
                          kit.name.toLowerCase().includes(assetQuery.toLowerCase())
                        )
                        .map((kit) => (
                          <button
                            key={kit.id}
                            type="button"
                            data-testid={`sketch-lib-kit-${kit.id}`}
                            onClick={() => {
                              onInsertLibraryKit?.(kit);
                              setShowLibraryDrawer(false);
                            }}
                            className="w-full px-3 py-2 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/45 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                          >
                            <span className="text-[12px] font-medium text-[var(--velum-ink)] truncate">
                              {kit.name}
                            </span>
                            <span className="tabular-nums text-[12px] text-[var(--velum-ink-muted)] shrink-0">
                              {kit.elements.length} el
                            </span>
                          </button>
                        ))}
                    </div>
                  </section>
                </div>
              </div>
            ) : libraryTab === 'slides' ? (
              <div data-testid="sketch-slides-panel" className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <div className="p-2.5 border-b border-[var(--velum-border)] space-y-2 shrink-0">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                    Add Slide Frame
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SKETCH_FRAME_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`sketch-add-frame-${preset.id}`}
                        onClick={() => onInsertPresetFrame?.(preset.id)}
                        className="px-2.5 py-2 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/55 text-left cursor-pointer transition-colors"
                      >
                        <div className="text-[12px] font-semibold text-[var(--velum-ink)] leading-tight">
                          + {preset.label}
                        </div>
                        <div className="text-[12px] tabular-nums text-[var(--velum-ink-muted)]">
                          {preset.dimensionsLabel}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto velum-thin-scroll p-2.5 space-y-2">
                  {orderedSlides.length === 0 ? (
                    <div className="py-5 px-3 text-center space-y-2.5 rounded-[12px] border border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)]/35">
                      <div className="text-[12px] font-semibold text-[var(--velum-ink)]">
                        No slide frames yet
                      </div>
                      <p className="text-[12px] text-[var(--velum-ink-muted)] leading-relaxed">
                        Wrap your current sketch into Slide 1 or drop 16:9 frames to present and export to PDF &amp; PPTX.
                      </p>
                      {onAutoWrapBoardAsSlide && (
                        <button
                          type="button"
                          data-testid="sketch-wrap-board-slide-btn"
                          onClick={onAutoWrapBoardAsSlide}
                          className="w-full h-8 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer transition-all active:scale-[0.97]"
                        >
                          Wrap Board as Slide 1
                        </button>
                      )}
                    </div>
                  ) : (
                    orderedSlides.map((frame, idx) => {
                      const notesOpen = expandedNotesFrameId === frame.id;
                      return (
                        <div
                          key={frame.id}
                          data-testid={`sketch-slide-card-${idx + 1}`}
                          className="p-2.5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 space-y-2"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="tabular-nums text-[12px] font-bold text-[var(--velum-accent)] w-5 shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <input
                              type="text"
                              aria-label={`Slide ${idx + 1} title`}
                              value={frame.frameName || `Slide ${idx + 1}`}
                              onChange={(e) =>
                                onUpdateFrameMeta?.(frame.id, { frameName: e.target.value })
                              }
                              className="flex-1 min-w-0 h-7 px-2.5 rounded-[10px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[12px] font-medium text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                            />
                            <button
                              type="button"
                              title="Focus slide"
                              onClick={() => {
                                onSelectIds([frame.id]);
                                onFocusElement(frame.id);
                              }}
                              className="h-6 px-2.5 rounded-[6px] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface)] cursor-pointer"
                            >
                              Go
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-1 text-[12px]">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => onReorderSlideFrame?.(frame.id, 'up')}
                                className="h-6 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] disabled:opacity-35 cursor-pointer"
                              >
                                Up
                              </button>
                              <button
                                type="button"
                                disabled={idx === orderedSlides.length - 1}
                                onClick={() => onReorderSlideFrame?.(frame.id, 'down')}
                                className="h-6 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] disabled:opacity-35 cursor-pointer"
                              >
                                Down
                              </button>
                              <button
                                type="button"
                                onClick={() => setExpandedNotesFrameId(notesOpen ? null : frame.id)}
                                className={`h-6 px-2.5 rounded-[6px] border cursor-pointer ${
                                  notesOpen || frame.speakerNotes
                                    ? 'border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                                    : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)]'
                                }`}
                              >
                                Notes
                              </button>
                            </div>
                            <button
                              type="button"
                              aria-label={`Delete Slide ${idx + 1}`}
                              onClick={() => onDeleteElement(frame.id)}
                              className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] cursor-pointer"
                            >
                              <IconTrash className="w-3 h-3" />
                            </button>
                          </div>

                          {notesOpen && (
                            <textarea
                              rows={2}
                              aria-label={`Speaker notes for Slide ${idx + 1}`}
                              value={frame.speakerNotes || ''}
                              onChange={(e) =>
                                onUpdateFrameMeta?.(frame.id, { speakerNotes: e.target.value })
                              }
                              placeholder="Speaker notes shown during presentation and exported to PDF/PPTX..."
                              className="w-full p-2.5 rounded-[10px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)] resize-none"
                            />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="p-2.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 space-y-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="sketch-slides-present-btn"
                    onClick={() => {
                      setShowLibraryDrawer(false);
                      onStartPresent();
                    }}
                    className="w-full h-8 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.97]"
                  >
                    <IconPlay className="w-3.5 h-3.5" />
                    <span>Present Slides</span>
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    {onExportPDF && (
                      <button
                        type="button"
                        data-testid="sketch-slides-export-pdf"
                        onClick={onExportPDF}
                        className="h-7.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[12px] font-semibold text-[var(--velum-ink)] cursor-pointer transition-colors"
                      >
                        Export PDF
                      </button>
                    )}
                    {onExportPPTX && (
                      <button
                        type="button"
                        data-testid="sketch-slides-export-pptx"
                        onClick={onExportPPTX}
                        className="h-7.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[12px] font-semibold text-[var(--velum-ink)] cursor-pointer transition-colors"
                      >
                        Export PPTX
                      </button>
                    )}
                  </div>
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
                    className="w-full p-2.5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 text-left space-y-0.5 cursor-pointer transition-colors"
                  >
                    <div className="text-[12px] font-semibold text-[var(--velum-ink)]">
                      {tpl.title}
                    </div>
                    <div className="text-[12px] text-[var(--velum-ink-secondary)] line-clamp-2">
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
                  className="w-full h-8 rounded-[6px] border border-dashed border-[var(--velum-border-strong)] hover:border-[var(--velum-accent)] text-[12px] font-medium text-[var(--velum-accent)] cursor-pointer transition-colors"
                >
                  + Open Sample Sketch in New Page
                </button>
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <div className="px-3 pt-2.5 pb-1.5 flex items-center justify-between shrink-0">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Elements ({allPageElements.length})
                  </span>
                </div>
                <div
                  data-testid="sketch-layers-tree"
                  className="flex-1 overflow-y-auto velum-thin-scroll px-2 pb-3 space-y-0.5"
                >
                  {allPageElements.length === 0 ? (
                    <div className="px-2 py-6 text-center text-[12px] text-[var(--velum-ink-muted)]">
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
            className="oc-floating-paper hidden sm:flex absolute top-[72px] right-3.5 z-30 w-[296px] max-h-[calc(100dvh-160px)] flex-col rounded-[12px] select-none overflow-hidden"
          >
            <div className="h-11 px-3.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--velum-ink)]">
                <IconComment className="w-3.5 h-3.5 text-[var(--velum-accent)]" />
                <span>Comments</span>
                <span className="tabular-nums text-[12px] text-[var(--velum-ink-muted)]">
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
                  className="h-6.5 px-2.5 rounded-[6px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] text-[12px] font-medium cursor-pointer transition-colors"
                >
                  + Pin
                </button>
                <button
                  type="button"
                  aria-label="Close Comments"
                  onClick={() => setShowCommentsPanel(false)}
                  className="w-6.5 h-6.5 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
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
                  className="w-full h-8 pl-8 pr-3 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCommentsSort('date')}
                    className={`px-2.5 py-0.5 rounded-[6px] cursor-pointer ${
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
                    className={`px-2.5 py-0.5 rounded-[6px] cursor-pointer ${
                      commentsSort === 'unread'
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    Unread
                  </button>
                </div>
                <CalqueCheckbox
                  checked={showResolvedComments}
                  onChange={setShowResolvedComments}
                  label="Resolved"
                  className="text-[12px] text-[var(--velum-ink-muted)]"
                />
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
                      className={`p-3 rounded-[12px] border space-y-2 transition-colors ${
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
                          className="text-[12px] font-semibold text-[var(--velum-ink)] hover:text-[var(--velum-accent)] truncate text-left cursor-pointer"
                        >
                          {cmt.anchoredLabel || `Thread #${idx + 1}`}
                        </button>
                        <button
                          type="button"
                          title={cmt.resolved ? 'Reopen thread' : 'Resolve thread'}
                          onClick={() => onToggleResolveComment(cmt.id)}
                          className="h-5.5 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <IconCheck className="w-2.5 h-2.5" />
                          <span>{cmt.resolved ? 'Reopen' : 'Resolve'}</span>
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        {cmt.messages.map((m) => (
                          <div key={m.id} className="text-[12px] leading-snug text-[var(--velum-ink-secondary)]">
                            <span className="font-semibold text-[var(--velum-ink)]">{m.author}</span>{' '}
                            <span className="text-[12px] text-[var(--velum-ink-muted)]">· {m.timestamp}</span>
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
                          className="flex-1 min-w-0 h-7 px-2.5 rounded-[10px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
                        />
                        <button
                          type="submit"
                          aria-label="Send reply"
                          className="h-7 px-3 rounded-[6px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer shrink-0"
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
            className="hidden sm:flex absolute bottom-3.5 left-3.5 z-30 items-center gap-2 select-none"
          >
            <div
              data-testid="sketch-zoom-strip"
              className="calque-dock h-[38px] !px-1.5 !rounded-[10px] flex items-center gap-0.5 text-[13px]"
            >
              <button
                type="button"
                aria-label="Zoom out"
                onClick={onZoomOut}
                className="w-8 h-8 rounded-[6px] flex items-center justify-center text-[var(--at-ink-2)] hover:bg-[var(--at-surface-hover)] hover:text-[var(--at-ink)] cursor-pointer"
              >
                <IconMinus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onResetZoom}
                title="Reset zoom to 100%"
                className="px-2 h-8 rounded-[6px] tabular-nums font-medium text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
              >
                {zoomPct}%
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={onZoomIn}
                className="w-8 h-8 rounded-[6px] flex items-center justify-center text-[var(--at-ink-2)] hover:bg-[var(--at-surface-hover)] hover:text-[var(--at-ink)] cursor-pointer"
              >
                <IconPlus className="w-4 h-4" />
              </button>
              <div className="w-px h-4 bg-[var(--at-border)] mx-0.5" />
              <button
                type="button"
                onClick={onFitCanvas}
                className="px-2.5 h-8 rounded-[6px] font-medium text-[var(--at-ink-2)] hover:bg-[var(--at-surface-hover)] hover:text-[var(--at-ink)] cursor-pointer"
              >
                Fit
              </button>
              <button
                type="button"
                data-testid="sketch-toggle-map-btn"
                onClick={onToggleMinimap}
                className={`px-2.5 h-8 rounded-[6px] font-medium cursor-pointer transition-colors ${
                  showMinimap
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                    : 'text-[var(--at-ink-2)] hover:bg-[var(--at-surface-hover)] hover:text-[var(--at-ink)]'
                }`}
              >
                Map
              </button>
            </div>

            <div className="calque-dock h-[38px] !px-1.5 !rounded-[10px] flex items-center gap-0.5">
              <button
                type="button"
                aria-label="Undo"
                title="Undo (⌘Z)"
                disabled={!canUndo}
                onClick={onUndo}
                className="w-8 h-8 rounded-[6px] flex items-center justify-center text-[var(--at-ink-2)] hover:bg-[var(--at-surface-hover)] disabled:opacity-45 cursor-pointer"
              >
                <IconUndo className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Redo"
                title="Redo (⇧⌘Z)"
                disabled={!canRedo}
                onClick={onRedo}
                className="w-8 h-8 rounded-[6px] flex items-center justify-center text-[var(--at-ink-2)] hover:bg-[var(--at-surface-hover)] disabled:opacity-45 cursor-pointer"
              >
                <IconRedo className="w-4 h-4" />
              </button>
              <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />
              <button
                type="button"
                aria-label="Toggle comments"
                title="Comments (⇧C)"
                onClick={() => {
                  const next = !showCommentsPanel;
                  closeOtherTransient('comments');
                  setShowCommentsPanel(next);
                }}
                className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  showCommentsPanel
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                <IconComment className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* NON-BLOCKING INK-TO-SHAPE CLEANUP CHIP (WHEN ROUGH STROKE RECOGNIZED) */}
        {!zenMode && lastRecognizedLabel && onConvertLastStrokeToShape && (
          <div
            data-testid="sketch-convert-shape-chip"
            onPointerDown={(e) => e.stopPropagation()}
            className="oc-floating-paper hidden sm:flex absolute bottom-14 left-1/2 -translate-x-1/2 z-30 h-9 px-3 rounded-[6px] items-center gap-2 text-[12px] select-none"
          >
            <IconSpark className="w-3.5 h-3.5 text-[var(--velum-accent)] shrink-0" />
            <span className="text-[var(--velum-ink-secondary)]">Recognized stroke:</span>
            <button
              type="button"
              data-testid="sketch-convert-shape-btn"
              onClick={onConvertLastStrokeToShape}
              className="h-6.5 px-2.5 rounded-[6px] bg-[var(--velum-accent)] hover:opacity-95 text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer"
            >
              Clean to {lastRecognizedLabel}
            </button>
            {onDismissRecognizedShape && (
              <button
                type="button"
                aria-label="Dismiss shape suggestion"
                onClick={onDismissRecognizedShape}
                className="w-5.5 h-5.5 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                <IconClose className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {/* BOTTOM-RIGHT FLOATING HISTORY & HELP STRIP */}
        {!zenMode && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex absolute bottom-3.5 right-3.5 z-30 items-center gap-1.5 select-none"
          >
            {/* Trace+ Zero-Knowledge E2EE Share Link */}
            <button
              type="button"
              data-testid="sketch-e2ee-btn"
              title="Copy zero-knowledge E2EE link (#key= stays in browser fragment)"
              aria-label="Copy end-to-end encrypted share link"
              onClick={() => {
                void (async () => {
                  try {
                    const key = await generateTraceE2eeKey();
                    const url = appendE2eeKeyToUrl(window.location.href, key);
                    await navigator.clipboard.writeText(url);
                    setE2eeNotice('E2EE link copied');
                  } catch {
                    setE2eeNotice('Key ready (clipboard blocked)');
                  }
                  window.setTimeout(() => setE2eeNotice(null), 2400);
                })();
              }}
              className="at-island at-focus-ring h-[38px] px-3 text-[13px] font-medium text-[var(--at-ink-2)] hover:text-[var(--at-ink)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>{e2eeNotice || 'E2EE Link'}</span>
            </button>

            <button
              type="button"
              data-testid="sketch-history-btn"
              onClick={onOpenHistory}
              title="Version History"
              className="at-island at-focus-ring h-[38px] px-3 text-[13px] font-medium text-[var(--at-ink-2)] hover:text-[var(--at-ink)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <IconHistory className="w-3.5 h-3.5" />
              <span>History</span>
            </button>
            {onToggleZenFocus && (
              <button
                type="button"
                data-testid="sketch-zen-btn"
                aria-pressed={zenFocusActive}
                title="Zen Focus (Z / Alt+Z / Esc)"
                onClick={onToggleZenFocus}
                className={`at-island at-focus-ring h-[38px] px-3 text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                  zenFocusActive
                    ? 'text-[var(--at-accent)] font-semibold'
                    : 'text-[var(--at-ink-2)] hover:text-[var(--at-ink)]'
                }`}
              >
                <span>Zen</span>
              </button>
            )}

            {/* Keyboard Shortcuts Help (?) */}
            <div className="relative">
              <button
                type="button"
                data-testid="sketch-help-btn"
                title="Keyboard Shortcuts & Help"
                aria-label="Help"
                onClick={() => {
                  const next = !showHelpShortcutsPop;
                  closeOtherTransient('help');
                  setShowHelpShortcutsPop(next);
                }}
                className={`at-island at-focus-ring w-[38px] h-[38px] flex items-center justify-center cursor-pointer ${
                  showHelpShortcutsPop
                    ? 'text-[var(--at-accent)]'
                    : 'text-[var(--at-ink-2)] hover:text-[var(--at-ink)]'
                }`}
              >
                <IconHelpGlyph className="w-4 h-4" />
              </button>

              {showHelpShortcutsPop && (
                <div
                  data-testid="sketch-help-popover"
                  className="oc-floating-paper absolute bottom-11 right-0 z-50 w-72 p-3.5 rounded-[12px] space-y-2 text-[12px]"
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-[var(--velum-border)] font-semibold text-[var(--velum-ink)]">
                    <span>Keyboard Shortcuts</span>
                    <button
                      type="button"
                      onClick={() => setShowHelpShortcutsPop(false)}
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <IconClose className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-[var(--velum-ink-secondary)]">
                    <div className="flex items-center justify-between"><span>Select</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">1</kbd></div>
                    <div className="flex items-center justify-between"><span>Rectangle</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">2</kbd></div>
                    <div className="flex items-center justify-between"><span>Diamond</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">3</kbd></div>
                    <div className="flex items-center justify-between"><span>Ellipse</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">4</kbd></div>
                    <div className="flex items-center justify-between"><span>Arrow</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">5</kbd></div>
                    <div className="flex items-center justify-between"><span>Line</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">6</kbd></div>
                    <div className="flex items-center justify-between"><span>Draw</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">7 / P</kbd></div>
                    <div className="flex items-center justify-between"><span>Text</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">8 / T</kbd></div>
                    <div className="flex items-center justify-between"><span>Image</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">9</kbd></div>
                    <div className="flex items-center justify-between"><span>Eyedropper</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">I</kbd></div>
                    <div className="flex items-center justify-between"><span>Eraser</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">0 / E</kbd></div>
                    <div className="flex items-center justify-between"><span>Tool Lock</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">Q</kbd></div>
                    <div className="flex items-center justify-between"><span>Callout Pin</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">C</kbd></div>
                    <div className="flex items-center justify-between"><span>Library</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">⇧L</kbd></div>
                    <div className="flex items-center justify-between"><span>Export</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">⌘E</kbd></div>
                    <div className="flex items-center justify-between"><span>Pan</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">Space</kbd></div>
                    <div className="col-span-2 flex items-center justify-between"><span>Zen Focus</span><kbd className="font-mono bg-[var(--velum-surface-muted)] px-1 rounded">Z / ⌥Z / Esc</kbd></div>
                  </div>
                </div>
              )}
            </div>

            {/* Ask Calque Assistant Trigger (⌘J) */}
            <button
              type="button"
              data-testid="sketch-ai-trigger-btn"
              aria-label="Open Calque Assistant"
              aria-expanded={aiPopoverOpen}
              onClick={() => {
                closeOtherTransient();
                setAiPopoverOpen((v) => !v);
              }}
              className="at-island at-focus-ring w-[38px] h-[38px] inline-flex items-center justify-center cursor-pointer text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)]"
              title="Calque Assistant (⌘J)"
            >
              <Sparkles className="w-4 h-4" strokeWidth={1.7} />
            </button>
          </div>
        )}

        {/* FLOATING IN-CANVAS CALQUE ASSISTANT POPOVER (TRACE+) */}
        <CanvasAiPopover
          open={aiPopoverOpen}
          onClose={() => setAiPopoverOpen(false)}
          studio="trace"
          boardTitle={boardTitle}
          selectedCount={selectedIds.length}
          contextMeta={(() => {
            const live = allPageElements.filter((e) => !e.isDeleted);
            const edges = live.filter((e) => e.type === 'arrow' || e.type === 'line').length;
            const nodes = live.length - edges;
            return `${nodes} node${nodes === 1 ? '' : 's'} · ${edges} edge${edges === 1 ? '' : 's'}`;
          })()}
          engineLabel="Deterministic · Local"
          onApplyResult={async (output, actionId) => {
            if (actionId === 'to-schema') {
              try {
                await navigator.clipboard.writeText(output);
              } catch {
                // ignore clipboard failure
              }
              if (onOpenSketchAI) onOpenSketchAI('diagram');
              setAiPopoverOpen(false);
              return;
            }
            if (actionId === 'beautify' && onBeautifySelection) {
              onBeautifySelection();
              setAiPopoverOpen(false);
              return;
            }
            try {
              await navigator.clipboard.writeText(output);
            } catch {
              // ignore clipboard failure
            }
          }}
          onRunPrompt={async (_promptText, actionId) => {
            const elements = allPageElements
              .filter((e) => !e.isDeleted)
              .slice(0, 80)
              .map((e) => ({
                id: e.id,
                type: e.type,
                x: e.x,
                y: e.y,
                width: e.width,
                height: e.height,
                text: e.text || '',
              }));
            if (actionId === 'to-react') {
              const res = await authorizedFetch('/api/trace/ai/sketch-to-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title: boardTitle, elements }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) throw new Error(data?.error || 'Sketch-to-React endpoint unavailable.');
              return String(data.code || 'No elements selected.');
            }
            if (actionId === 'to-schema') {
              const res = await authorizedFetch('/api/trace/ai/sketch-to-schema', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title: boardTitle, elements }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) throw new Error(data?.error || 'Sketch-to-Schema endpoint unavailable.');
              return String(data.dsl || 'No elements found to convert.');
            }
            if (actionId === 'beautify') {
              const res = await authorizedFetch('/api/trace/ai/beautify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ elements }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) throw new Error(data?.error || 'Beautify endpoint unavailable.');
              return `Normalized ${data.count ?? elements.length} elements to crisp vector styling (roughness: 0, strokeWidth: 1.5, solid fill).`;
            }
            return `Board "${boardTitle}" contains ${elements.length} element${elements.length === 1 ? '' : 's'} (${selectedIds.length} selected). Choose Sketch → React, Sketch → Schema DSL, or Beautify for live output.`;
          }}
        />
      </div>
    </div>
  );
}
