import {
  ArrowRouting,
  CanvasGridStyle,
  ElementType,
  ExcalidrawAppState,
  ExcalidrawElement,
  FontFamilyId,
  HarmonizePaletteId,
  RoughnessLevel,
  WorkspaceComplexityMode,
} from '../types/excalidraw';
import { harmonizeBoardElements, untangleConnectedGraph } from './canvasFlowEngine';
import { getNormalizedBounds } from './excalidrawEngine';
import { getSelectionBounds } from './excalidrawGeometry';
import { computeFitBoundsViewport } from './shortcuts';
import { clampCanvasZoom } from './viewportZoom';

export type BoardLookId =
  | 'clean-technical'
  | 'notebook-sketch'
  | 'executive-deck'
  | 'blueprint-dark'
  | 'warm-editorial';

export interface BoardLookKit {
  id: BoardLookId;
  label: string;
  tagline: string;
  theme: 'light' | 'dark';
  paperBg: string;
  gridStyle: CanvasGridStyle;
  harmonizePalette: HarmonizePaletteId;
  fontFamily: FontFamilyId;
  roughness: RoughnessLevel;
  borderRadius: number;
  arrowRouting: ArrowRouting;
  previewSwatches: [string, string, string];
}

export const BOARD_LOOK_KITS: BoardLookKit[] = [
  {
    id: 'clean-technical',
    label: 'Clean Technical',
    tagline: 'Crisp vector lines, subtle dots & cobalt hierarchy',
    theme: 'light',
    paperBg: '#fbfbf9',
    gridStyle: 'dots',
    harmonizePalette: 'cobalt',
    fontFamily: 2,
    roughness: 0,
    borderRadius: 10,
    arrowRouting: 'elbow',
    previewSwatches: ['#fbfbf9', '#254edb', '#0d7a52'],
  },
  {
    id: 'notebook-sketch',
    label: 'Notebook Sketch',
    tagline: 'Warm paper, expressive hand-drawn ink & curved flows',
    theme: 'light',
    paperBg: '#f8f3e8',
    gridStyle: 'grid',
    harmonizePalette: 'terracotta',
    fontFamily: 1,
    roughness: 2,
    borderRadius: 12,
    arrowRouting: 'curved',
    previewSwatches: ['#f8f3e8', '#14171a', '#c97a16'],
  },
  {
    id: 'executive-deck',
    label: 'Executive Deck',
    tagline: 'High-clarity presentation cards & balanced contrast',
    theme: 'light',
    paperBg: '#ffffff',
    gridStyle: 'none',
    harmonizePalette: 'botanical',
    fontFamily: 2,
    roughness: 0,
    borderRadius: 14,
    arrowRouting: 'curved',
    previewSwatches: ['#ffffff', '#0b6e4f', '#1e293b'],
  },
  {
    id: 'blueprint-dark',
    label: 'Blueprint Dark',
    tagline: 'Obsidian drafting surface with luminous electric accents',
    theme: 'dark',
    paperBg: '#0f1115',
    gridStyle: 'grid',
    harmonizePalette: 'cobalt',
    fontFamily: 3,
    roughness: 0,
    borderRadius: 8,
    arrowRouting: 'elbow',
    previewSwatches: ['#0f1115', '#527bff', '#2cc48d'],
  },
  {
    id: 'warm-editorial',
    label: 'Warm Editorial',
    tagline: 'Calm limestone paper, subtle shadows & soft terracotta',
    theme: 'light',
    paperBg: '#f6f3ee',
    gridStyle: 'dots',
    harmonizePalette: 'terracotta',
    fontFamily: 4,
    roughness: 1,
    borderRadius: 12,
    arrowRouting: 'curved',
    previewSwatches: ['#f6f3ee', '#9a3412', '#1c1917'],
  },
];

export type ToolbarPosition = 'top' | 'bottom' | 'left';
export type UIDensity = 'compact' | 'comfortable' | 'large-touch';
export type UITextScale = 100 | 115 | 125;
export type HandednessMode = 'right' | 'left';
export type DefaultDrawingFeel = 'sketch' | 'crisp';

export interface WorkspacePersonalizationPrefs {
  toolbarPosition: ToolbarPosition;
  uiDensity: UIDensity;
  highContrast: boolean;
  uiTextScale: UITextScale;
  handedness: HandednessMode;
  defaultFeel: DefaultDrawingFeel;
  hiddenTools: ElementType[];
  defaultComplexityMode: WorkspaceComplexityMode;
}

export const STORAGE_KEY_WORKSPACE_PERSONALIZATION = 'velum_workspace_personalization_v1';
export const STORAGE_KEY_QUICK_TIPS_DISMISSED = 'velum_quick_tips_dismissed_v1';

export const CUSTOMIZABLE_TOOLBAR_TOOLS: Array<{ id: ElementType; label: string }> = [
  { id: 'diamond', label: 'Diamond' },
  { id: 'ellipse', label: 'Ellipse' },
  { id: 'line', label: 'Line' },
  { id: 'sticky', label: 'Sticky Note' },
  { id: 'frame', label: 'Slide Frame' },
  { id: 'eyedropper', label: 'Eyedropper' },
  { id: 'comment', label: 'Comment Pin' },
  { id: 'laser', label: 'Laser Pointer' },
  { id: 'eraser', label: 'Eraser' },
];

export const DEFAULT_WORKSPACE_PERSONALIZATION: WorkspacePersonalizationPrefs = {
  toolbarPosition: 'top',
  uiDensity: 'comfortable',
  highContrast: false,
  uiTextScale: 100,
  handedness: 'right',
  defaultFeel: 'sketch',
  hiddenTools: [],
  defaultComplexityMode: 'studio',
};

const VALID_TOOLBAR_POSITIONS: ToolbarPosition[] = ['top', 'bottom', 'left'];
const VALID_UI_DENSITIES: UIDensity[] = ['compact', 'comfortable', 'large-touch'];
const VALID_TEXT_SCALES: UITextScale[] = [100, 115, 125];
const VALID_HANDEDNESS: HandednessMode[] = ['right', 'left'];
const VALID_FEELS: DefaultDrawingFeel[] = ['sketch', 'crisp'];
const VALID_COMPLEXITY: WorkspaceComplexityMode[] = ['sketch', 'workshop', 'pro', 'simple', 'studio', 'focus'];

export function sanitizeWorkspacePersonalization(
  raw: Partial<WorkspacePersonalizationPrefs> | null | undefined
): WorkspacePersonalizationPrefs {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_WORKSPACE_PERSONALIZATION, hiddenTools: [] };
  }
  const allowedHideable = new Set<ElementType>(CUSTOMIZABLE_TOOLBAR_TOOLS.map((t) => t.id));
  const hiddenTools = Array.isArray(raw.hiddenTools)
    ? Array.from(new Set(raw.hiddenTools.filter((t): t is ElementType => allowedHideable.has(t))))
    : [];

  return {
    toolbarPosition: VALID_TOOLBAR_POSITIONS.includes(raw.toolbarPosition as ToolbarPosition)
      ? (raw.toolbarPosition as ToolbarPosition)
      : DEFAULT_WORKSPACE_PERSONALIZATION.toolbarPosition,
    uiDensity: VALID_UI_DENSITIES.includes(raw.uiDensity as UIDensity)
      ? (raw.uiDensity as UIDensity)
      : DEFAULT_WORKSPACE_PERSONALIZATION.uiDensity,
    highContrast: Boolean(raw.highContrast),
    uiTextScale: VALID_TEXT_SCALES.includes(raw.uiTextScale as UITextScale)
      ? (raw.uiTextScale as UITextScale)
      : DEFAULT_WORKSPACE_PERSONALIZATION.uiTextScale,
    handedness: VALID_HANDEDNESS.includes(raw.handedness as HandednessMode)
      ? (raw.handedness as HandednessMode)
      : DEFAULT_WORKSPACE_PERSONALIZATION.handedness,
    defaultFeel: VALID_FEELS.includes(raw.defaultFeel as DefaultDrawingFeel)
      ? (raw.defaultFeel as DefaultDrawingFeel)
      : DEFAULT_WORKSPACE_PERSONALIZATION.defaultFeel,
    hiddenTools,
    defaultComplexityMode: VALID_COMPLEXITY.includes(raw.defaultComplexityMode as WorkspaceComplexityMode)
      ? (raw.defaultComplexityMode as WorkspaceComplexityMode)
      : DEFAULT_WORKSPACE_PERSONALIZATION.defaultComplexityMode,
  };
}

export function loadWorkspacePersonalization(): WorkspacePersonalizationPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_WORKSPACE_PERSONALIZATION);
    if (raw) {
      return sanitizeWorkspacePersonalization(JSON.parse(raw));
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_WORKSPACE_PERSONALIZATION, hiddenTools: [] };
}

export function applyWorkspacePersonalizationToDOM(prefs: WorkspacePersonalizationPrefs): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-high-contrast', prefs.highContrast ? 'on' : 'off');
  root.setAttribute('data-ui-density', prefs.uiDensity);
  root.setAttribute('data-text-scale', String(prefs.uiTextScale));
  root.setAttribute('data-handedness', prefs.handedness);
  try {
    localStorage.setItem(STORAGE_KEY_WORKSPACE_PERSONALIZATION, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('velum-personalization-change', { detail: prefs }));
  }
}

/**
 * 1-Click "Board Look" Transformation:
 * Transforms paper tone, theme, grid style, harmonious palette, font family,
 * stroke crispness, corner radii, and arrow routing in a single undoable step.
 */
export function applyBoardLookToScene(
  elements: ExcalidrawElement[],
  appState: ExcalidrawAppState,
  lookId: BoardLookId
): {
  elements: ExcalidrawElement[];
  appStatePatch: Partial<ExcalidrawAppState>;
  kit: BoardLookKit;
} {
  const kit = BOARD_LOOK_KITS.find((k) => k.id === lookId) || BOARD_LOOK_KITS[0];
  const harmonized = harmonizeBoardElements(elements, kit.harmonizePalette, kit.theme);

  const styled: ExcalidrawElement[] = harmonized.map((el) => {
    if (el.isDeleted || el.type === 'image' || el.type === 'frame') return el;
    const isConnector = el.type === 'arrow' || el.type === 'line';
    const nextRoughness: RoughnessLevel =
      el.type === 'sticky' ? (kit.roughness === 0 ? 1 : kit.roughness) : kit.roughness;
    return {
      ...el,
      fontFamily: kit.fontFamily,
      roughness: nextRoughness,
      borderRadius: el.type === 'rectangle' ? kit.borderRadius : el.borderRadius,
      arrowRouting: isConnector ? kit.arrowRouting : el.arrowRouting,
      shadow:
        el.type === 'rectangle' || el.type === 'sticky'
          ? kit.id === 'executive-deck' || kit.id === 'warm-editorial'
            ? 'subtle'
            : el.shadow
          : el.shadow,
      version: (el.version ?? 1) + 1,
    };
  });

  return {
    elements: styled,
    appStatePatch: {
      viewBackgroundColor: kit.paperBg,
      theme: kit.theme,
      gridStyle: kit.gridStyle,
    },
    kit,
  };
}

/**
 * 1-Click "Make It Clean" (Auto-Beautify):
 * Untangles overlaps, harmonizes colors to a cohesive palette, smooths connectors,
 * and computes a centered fit-to-screen viewport—all in one safe undoable action.
 */
export function applyAutoBeautifyBoard(
  elements: ExcalidrawElement[],
  viewportWidth: number,
  viewportHeight: number,
  theme: 'light' | 'dark',
  options?: {
    direction?: 'LR' | 'TB';
    paletteId?: HarmonizePaletteId;
  }
): {
  elements: ExcalidrawElement[];
  targetViewport: { zoom: number; scrollX: number; scrollY: number } | null;
} {
  const active = elements.filter((e) => !e.isDeleted);
  if (active.length === 0) {
    return { elements, targetViewport: null };
  }

  const direction = options?.direction || 'LR';
  const paletteId: HarmonizePaletteId = options?.paletteId || 'cobalt';

  const untangled = untangleConnectedGraph(elements, null, {
    direction,
    density: 'balanced',
    connectorStyle: 'curved',
  });

  const harmonized = harmonizeBoardElements(untangled, paletteId, theme).map((el) => {
    if (el.isDeleted) return el;
    if (el.type === 'rectangle') {
      return {
        ...el,
        borderRadius: el.borderRadius ?? 10,
        shadow: el.shadow ?? 'subtle',
      };
    }
    return el;
  });

  const visible = harmonized.filter((e) => !e.isDeleted);
  const bounds = getSelectionBounds(
    visible,
    visible.map((e) => e.id)
  );
  const targetViewport = bounds
    ? computeFitBoundsViewport(bounds, Math.max(320, viewportWidth), Math.max(320, viewportHeight))
    : null;

  return { elements: harmonized, targetViewport };
}

/**
 * Returns whether reduced motion is requested either by OS (`prefers-reduced-motion: reduce`)
 * or by Velum's own `data-motion-level="reduced"` attribute.
 */
export function shouldUseReducedMotion(): boolean {
  if (typeof document !== 'undefined') {
    if (document.documentElement.getAttribute('data-motion-level') === 'reduced') {
      return true;
    }
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Spatial reading-order (top-to-bottom, left-to-right) keyboard Tab/Shift+Tab cycling
 * across visible non-locked canvas shapes for full keyboard & screen-reader accessibility.
 */
export function getNextKeyboardFocusElementId(
  elements: ExcalidrawElement[],
  currentId: string | null,
  reverse = false
): ExcalidrawElement | null {
  const candidates = elements
    .filter((el) => !el.isDeleted && el.type !== 'freedraw')
    .map((el) => ({ el, b: getNormalizedBounds(el) }))
    .sort((a, b) => {
      // Group elements into horizontal bands of 48px for natural reading order
      const rowDiff = Math.round(a.b.minY / 48) - Math.round(b.b.minY / 48);
      if (rowDiff !== 0) return rowDiff;
      return a.b.minX - b.b.minX;
    })
    .map((entry) => entry.el);

  if (candidates.length === 0) return null;
  if (!currentId) {
    return reverse ? candidates[candidates.length - 1] : candidates[0];
  }
  const idx = candidates.findIndex((el) => el.id === currentId);
  if (idx === -1) {
    return reverse ? candidates[candidates.length - 1] : candidates[0];
  }
  const nextIdx = reverse
    ? (idx - 1 + candidates.length) % candidates.length
    : (idx + 1) % candidates.length;
  return candidates[nextIdx];
}

export interface TouchPairSample {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Pure deterministic math for native two-finger pinch-to-zoom + simultaneous two-finger pan.
 * Keeps the world point underneath the initial finger midpoint locked to the moving finger midpoint.
 */
export function computeTwoFingerPinchViewport(
  startTouches: TouchPairSample,
  currentTouches: TouchPairSample,
  startViewport: { zoom: number; scrollX: number; scrollY: number }
): { zoom: number; scrollX: number; scrollY: number } {
  const startDist = Math.max(
    10,
    Math.hypot(startTouches.x2 - startTouches.x1, startTouches.y2 - startTouches.y1)
  );
  const currDist = Math.max(
    10,
    Math.hypot(currentTouches.x2 - currentTouches.x1, currentTouches.y2 - currentTouches.y1)
  );

  const startMidX = (startTouches.x1 + startTouches.x2) / 2;
  const startMidY = (startTouches.y1 + startTouches.y2) / 2;
  const currMidX = (currentTouches.x1 + currentTouches.x2) / 2;
  const currMidY = (currentTouches.y1 + currentTouches.y2) / 2;

  const scaleRatio = currDist / startDist;
  const nextZoom = clampCanvasZoom(startViewport.zoom * scaleRatio);

  // World coordinate under the initial midpoint
  const anchorWorldX = (startMidX - startViewport.scrollX) / startViewport.zoom;
  const anchorWorldY = (startMidY - startViewport.scrollY) / startViewport.zoom;

  // Position scroll so anchorWorld stays glued under currMid
  const nextScrollX = currMidX - anchorWorldX * nextZoom;
  const nextScrollY = currMidY - anchorWorldY * nextZoom;

  return {
    zoom: nextZoom,
    scrollX: nextScrollX,
    scrollY: nextScrollY,
  };
}
