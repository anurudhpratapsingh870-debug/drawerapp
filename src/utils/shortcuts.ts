import { ExcalidrawElement, Point } from '../types/excalidraw';
import { BoundsRect, recomputeBoundArrows } from './excalidrawGeometry';
import { clampCanvasZoom } from './viewportZoom';

export type ShortcutCategory = 'all' | 'tools' | 'edit' | 'view' | 'mouse';

export interface ShortcutEntry {
  id: string;
  category: Exclude<ShortcutCategory, 'all'>;
  action: string;
  description: string;
  keys: string[];
  keywords: string;
}

export const VELUM_SHORTCUT_CATALOG: ShortcutEntry[] = [
  // ---------------------------------------------------------------------------
  // 1. DRAWING TOOLS (Keyboard)
  // ---------------------------------------------------------------------------
  {
    id: 'tool-select',
    category: 'tools',
    action: 'Selection Tool',
    description: 'Select, move, resize, and rotate canvas elements',
    keys: ['V', '1'],
    keywords: 'pointer cursor select arrow',
  },
  {
    id: 'tool-hand',
    category: 'tools',
    action: 'Hand (Pan) Tool',
    description: 'Drag anywhere on the canvas to pan viewport',
    keys: ['H'],
    keywords: 'pan move hand drag',
  },
  {
    id: 'tool-rect',
    category: 'tools',
    action: 'Rectangle',
    description: 'Draw crisp or sketchy containers and cards',
    keys: ['R', '2'],
    keywords: 'box card rectangle square',
  },
  {
    id: 'tool-diamond',
    category: 'tools',
    action: 'Diamond / Decision',
    description: 'Draw flowchart decision & router nodes',
    keys: ['D', '3'],
    keywords: 'diamond rhombus flowchart decision',
  },
  {
    id: 'tool-ellipse',
    category: 'tools',
    action: 'Ellipse / Circle',
    description: 'Draw circles, actors, and database hubs',
    keys: ['O', '4'],
    keywords: 'circle oval ellipse',
  },
  {
    id: 'tool-arrow',
    category: 'tools',
    action: 'Smart Arrow Connector',
    description: 'Draw bound arrows that follow connected shapes',
    keys: ['A', '5'],
    keywords: 'arrow connector bind flow',
  },
  {
    id: 'tool-line',
    category: 'tools',
    action: 'Line Segment',
    description: 'Draw divider lines or unbound connections',
    keys: ['L', '6'],
    keywords: 'line segment divider',
  },
  {
    id: 'tool-pen',
    category: 'tools',
    action: 'Freehand Ink Pen',
    description: 'Sketch organic strokes and signatures directly',
    keys: ['P', '7'],
    keywords: 'pen draw sketch ink brush freedraw',
  },
  {
    id: 'tool-text',
    category: 'tools',
    action: 'Typography Text Node',
    description: 'Place editable serif, sans, or cursive labels',
    keys: ['T', '8'],
    keywords: 'text label font cursive',
  },
  {
    id: 'tool-image',
    category: 'tools',
    action: 'Insert Image',
    description: 'Import PNG, JPG, WebP, or SVG onto canvas',
    keys: ['9'],
    keywords: 'image photo upload picture',
  },
  {
    id: 'tool-eraser',
    category: 'tools',
    action: 'Eraser',
    description: 'Click any unlocked element to erase it instantly',
    keys: ['E', '0'],
    keywords: 'eraser delete remove',
  },
  {
    id: 'tool-sticky',
    category: 'tools',
    action: 'Sticky Note',
    description: 'Drop warm paper sticky notes for workshops',
    keys: ['S'],
    keywords: 'sticky note brainstorm postit',
  },
  {
    id: 'tool-frame',
    category: 'tools',
    action: 'Slide Frame',
    description: 'Create ordered presentation frames around diagrams',
    keys: ['F'],
    keywords: 'frame slide artboard deck',
  },
  {
    id: 'tool-comment',
    category: 'tools',
    action: 'Comment Pin',
    description: 'Drop pinned review threads anywhere on the board',
    keys: ['C'],
    keywords: 'comment review thread annotation',
  },
  {
    id: 'tool-laser',
    category: 'tools',
    action: 'Laser Pointer',
    description: 'Highlight live flows during walkthroughs and huddles',
    keys: ['K'],
    keywords: 'laser pointer highlight present',
  },
  {
    id: 'tool-highlighter',
    category: 'tools',
    action: 'Translucent Highlighter',
    description: 'Broad translucent marker ink that keeps underlying text readable',
    keys: ['M'],
    keywords: 'highlighter marker ink translucent',
  },
  {
    id: 'tool-eyedropper',
    category: 'tools',
    action: 'Canvas Eyedropper',
    description: 'Sample any color directly from shapes or images on the canvas',
    keys: ['I'],
    keywords: 'eyedropper color picker sample pipette',
  },
  {
    id: 'tool-spring-hold',
    category: 'tools',
    action: 'Spring-Loaded Hold Keys',
    description: 'Hold E (Eraser), H (Hand), A (Arrow), or K (Laser) briefly then release to snap back to Select',
    keys: ['Hold E / H / A'],
    keywords: 'spring loaded hold release eraser hand arrow laser temporary',
  },
  {
    id: 'tool-lock',
    category: 'tools',
    action: 'Toggle Keep Tool Active',
    description: 'Keep the current drawing tool active after each shape',
    keys: ['Q'],
    keywords: 'lock tool sticky repeat',
  },

  // ---------------------------------------------------------------------------
  // 2. EDITING, NUDGE & ARRANGE (Keyboard)
  // ---------------------------------------------------------------------------
  {
    id: 'edit-slash-insert',
    category: 'edit',
    action: 'Inline "/" Quick Insert & Type-to-Flow',
    description: 'Press / on canvas for /table, /sticky, /cards, or type A -> B -> C to auto-link shapes',
    keys: ['/', 'A -> B'],
    keywords: 'slash command table flow shorthand diagram quick insert',
  },
  {
    id: 'edit-tab-branch-inline',
    category: 'edit',
    action: 'Inline Tab Branch & Shift+Enter Sibling',
    description: 'Press Tab while editing a shape label to spawn and edit the next connected step; Shift+Enter spawns below',
    keys: ['Tab (edit)', '⇧ + Enter'],
    keywords: 'tab branch sibling flow zero mouse keyboard diagramming',
  },
  {
    id: 'edit-undo',
    category: 'edit',
    action: 'Undo',
    description: 'Step backward through canvas history',
    keys: ['⌘ / Ctrl', 'Z'],
    keywords: 'undo revert history',
  },
  {
    id: 'edit-redo',
    category: 'edit',
    action: 'Redo',
    description: 'Re-apply previously undone canvas edits',
    keys: ['⌘ / Ctrl', '⇧', 'Z'],
    keywords: 'redo forward history ctrl y',
  },
  {
    id: 'edit-nudge-1',
    category: 'edit',
    action: 'Fine Nudge Selection (1px)',
    description: 'Move selected nodes by 1px with arrow keys',
    keys: ['↑', '↓', '←', '→'],
    keywords: 'arrow keys move nudge 1px pixel precision',
  },
  {
    id: 'edit-nudge-10',
    category: 'edit',
    action: 'Precision Nudge (10px)',
    description: 'Move selected nodes in 10px architectural steps',
    keys: ['⇧', '↑ ↓ ← →'],
    keywords: 'shift arrow move nudge 10px step',
  },
  {
    id: 'edit-tab-cycle',
    category: 'edit',
    action: 'Cycle Next / Previous Element',
    description: 'Jump selection through elements on the canvas',
    keys: ['Tab', '⇧ + Tab'],
    keywords: 'tab focus next previous cycle selection',
  },
  {
    id: 'edit-inline-text',
    category: 'edit',
    action: 'Edit Selected Element Label',
    description: 'Open inline text editor for selected node or frame',
    keys: ['Enter'],
    keywords: 'enter rename text label edit',
  },
  {
    id: 'edit-copy-paste',
    category: 'edit',
    action: 'Copy / Cut / Paste',
    description: 'Clipboard actions for elements and pasted screenshots',
    keys: ['⌘ / Ctrl', 'C / X / V'],
    keywords: 'clipboard copy cut paste',
  },
  {
    id: 'edit-duplicate',
    category: 'edit',
    action: 'Duplicate Selection',
    description: 'Clone selected elements offset beside the original',
    keys: ['⌘ / Ctrl', 'D'],
    keywords: 'duplicate clone copy',
  },
  {
    id: 'edit-style-copy',
    category: 'edit',
    action: 'Copy & Paste Styles',
    description: 'Sample stroke, fill, texture, and font onto other nodes',
    keys: ['⌥', '⌘ / Ctrl', 'C / V'],
    keywords: 'style format painter copy paste',
  },
  {
    id: 'edit-group',
    category: 'edit',
    action: 'Group / Ungroup Selection',
    description: 'Combine multiple nodes into a synchronized group',
    keys: ['⌘ / Ctrl', 'G'],
    keywords: 'group ungroup bundle',
  },
  {
    id: 'edit-lock',
    category: 'edit',
    action: 'Lock / Unlock Selection',
    description: 'Protect reference frames or backgrounds from edits',
    keys: ['⌘ / Ctrl', '⇧', 'L'],
    keywords: 'lock unlock freeze protect',
  },
  {
    id: 'edit-layer-front-back',
    category: 'edit',
    action: 'Send to Back / Bring to Front',
    description: 'Jump Z-order to bottom or top of layer stack',
    keys: ['[', ']'],
    keywords: 'z-index layer front back order',
  },
  {
    id: 'edit-layer-step',
    category: 'edit',
    action: 'Step Backward / Forward',
    description: 'Shift Z-order one layer step at a time',
    keys: ['⌥', '[ / ]'],
    keywords: 'layer forward backward step',
  },
  {
    id: 'edit-align',
    category: 'edit',
    action: 'Align Center / Middle',
    description: 'Align 2+ selected nodes along center or middle axis',
    keys: ['⌥', 'H / V'],
    keywords: 'align center middle horizontal vertical',
  },
  {
    id: 'edit-tidy',
    category: 'edit',
    action: 'Auto-Tidy Selection into Grid',
    description: 'Arrange messy brainstorm cards into an even grid',
    keys: ['⌘ / Ctrl', '⇧', 'T'],
    keywords: 'tidy grid arrange clean align',
  },
  {
    id: 'edit-flip',
    category: 'edit',
    action: 'Flip Horizontal / Vertical',
    description: 'Mirror selected shapes or multi-element groups cleanly',
    keys: ['⇧ + H', '⇧ + V'],
    keywords: 'flip mirror horizontal vertical reflect',
  },
  {
    id: 'edit-mindmap',
    category: 'edit',
    action: 'Mindmap Child / Sibling Branch',
    description: 'Spawn a connected mindmap child (Tab) or sibling (⇧+Enter) node',
    keys: ['⌥ + Tab', '⌥ + Enter'],
    keywords: 'mindmap branch child sibling brainstorm tree',
  },
  {
    id: 'edit-find-replace',
    category: 'edit',
    action: 'Find & Replace Text',
    description: 'Search across shapes, frames, and tables and jump or replace text',
    keys: ['⌘ / Ctrl', 'F'],
    keywords: 'find search replace text jump',
  },
  {
    id: 'edit-select-all-delete',
    category: 'edit',
    action: 'Select All / Delete',
    description: 'Select all unlocked nodes or remove active selection',
    keys: ['⌘ / Ctrl + A', '⌫ / Del'],
    keywords: 'select all delete remove clear',
  },

  // ---------------------------------------------------------------------------
  // 3. VIEWPORT, ZOOM & GLOBAL APP (Keyboard)
  // ---------------------------------------------------------------------------
  {
    id: 'view-zoom-step',
    category: 'view',
    action: 'Zoom In / Zoom Out',
    description: 'Step canvas magnification smoothly toward center',
    keys: ['+', '-'],
    keywords: 'zoom in out plus minus scale',
  },
  {
    id: 'view-zoom-100',
    category: 'view',
    action: 'Reset Zoom to 100%',
    description: 'Snap magnification back to crisp 1:1 scale',
    keys: ['⌘ / Ctrl', '0'],
    keywords: 'zoom reset 100%',
  },
  {
    id: 'view-zoom-fit',
    category: 'view',
    action: 'Zoom to Fit All Elements',
    description: 'Frame every node on the board cleanly in view',
    keys: ['⇧', '1'],
    keywords: 'fit all screen overview frame',
  },
  {
    id: 'view-zoom-selection',
    category: 'view',
    action: 'Zoom to Selection',
    description: 'Focus viewport onto currently selected nodes',
    keys: ['Z', '⇧', '2'],
    keywords: 'zoom selection focus center z key',
  },
  {
    id: 'view-grid',
    category: 'view',
    action: 'Cycle Drafting Grid',
    description: 'Switch between Dots, Blueprint, Isometric 30°, and Off',
    keys: ["'", '⇧ + G'],
    keywords: 'grid isometric dots blueprint background',
  },
  {
    id: 'view-rulers',
    category: 'view',
    action: 'Toggle Pixel Rulers & Guides',
    description: 'Show top/left calibrated rulers and drag out snap guide lines',
    keys: ['⇧ + R'],
    keywords: 'rulers guides pixel measure snap',
  },
  {
    id: 'view-panels',
    category: 'view',
    action: 'Toggle Radar Map / Layers',
    description: 'Show or hide Spatial Radar minimap and Layers drawer',
    keys: ['⌥ + R', '⌥ + L'],
    keywords: 'radar minimap layers panel outline',
  },
  {
    id: 'view-zen-present',
    category: 'view',
    action: 'Zen Mode / Present Deck',
    description: 'Hide chrome for deep work or launch slide walkthrough',
    keys: ['⌥ + Z', '⌥ + P'],
    keywords: 'zen mode focus present slides deck',
  },
  {
    id: 'view-command-palette',
    category: 'view',
    action: 'Command Palette',
    description: 'Search AI generators, layouts, stamps, and exports',
    keys: ['⌘ / Ctrl', 'K'],
    keywords: 'command palette search actions',
  },
  {
    id: 'view-studio-ai-copilot',
    category: 'view',
    action: 'Studio AI Copilot',
    description: 'Contextual AI audits, BPMN/DDL healing, smart expansions, and cross-studio bridges',
    keys: ['⌘ / Ctrl', 'J'],
    keywords: 'copilot ai assistant audit heal transform bpmn ddl bridge',
  },
  {
    id: 'view-files',
    category: 'view',
    action: 'Open / Save JSON / Export Modal',
    description: 'Import .excalidraw, download v2 JSON, or export assets',
    keys: ['⌘O', '⌘S', '⇧⌘E'],
    keywords: 'open save export json svg png',
  },
  {
    id: 'view-theme-style',
    category: 'view',
    action: 'Light/Dark Theme & Font Drawer',
    description: 'Switch studio theme anywhere or open Typography Studio',
    keys: ['⇧ + D', '⌥ + T'],
    keywords: 'theme dark light font typography cursive motion drawer',
  },
  {
    id: 'view-nav-pages',
    category: 'view',
    action: 'Quick View Switcher',
    description: 'Jump to Overview, Workspace, Studio, Pricing, or Releases',
    keys: ['⌥', '1 – 5'],
    keywords: 'navigate overview workspace studio pricing roadmap',
  },
  {
    id: 'view-shortcuts-help',
    category: 'view',
    action: 'Keyboard & Mouse Atlas',
    description: 'Open or close this interactive shortcut reference anytime',
    keys: ['?', '⌘ / Ctrl + /'],
    keywords: 'help shortcuts modal reference',
  },

  // ---------------------------------------------------------------------------
  // 4. MOUSE & TRACKPAD GESTURES
  // ---------------------------------------------------------------------------
  {
    id: 'mouse-click-select',
    category: 'mouse',
    action: 'Select Element or Group',
    description: 'Click any node to select it (or its parent group)',
    keys: ['Left-Click'],
    keywords: 'mouse click select node',
  },
  {
    id: 'mouse-deep-select',
    category: 'mouse',
    action: 'Deep-Select Inside Group',
    description: 'Bypass group selection to pick a single child shape',
    keys: ['⌘ / Ctrl', 'Left-Click'],
    keywords: 'deep select group child mouse click',
  },
  {
    id: 'mouse-shift-click',
    category: 'mouse',
    action: 'Toggle Multi-Selection',
    description: 'Add or remove individual nodes from active selection',
    keys: ['⇧', 'Left-Click'],
    keywords: 'shift click multi select toggle',
  },
  {
    id: 'mouse-marquee',
    category: 'mouse',
    action: 'Rubber-Band Marquee Select',
    description: 'Drag across empty canvas to enclose multiple objects',
    keys: ['Left-Drag (Empty)'],
    keywords: 'marquee lasso box select drag',
  },
  {
    id: 'mouse-alt-clone',
    category: 'mouse',
    action: 'Alt+Drag Clone Duplicate',
    description: 'Hold Option/Alt before dragging a shape to clone & move',
    keys: ['⌥ / Alt', 'Left-Drag'],
    keywords: 'alt option drag clone duplicate copy',
  },
  {
    id: 'mouse-shift-axis',
    category: 'mouse',
    action: 'Axis-Locked Move',
    description: 'Hold Shift while moving elements to lock X or Y axis',
    keys: ['⇧', 'Left-Drag (Move)'],
    keywords: 'shift drag axis lock straight move',
  },
  {
    id: 'mouse-shift-draw',
    category: 'mouse',
    action: '1:1 Square / Circle & 15° Arrow',
    description: 'Hold Shift while drawing shapes or snapping connectors',
    keys: ['⇧', 'Left-Drag (Draw)'],
    keywords: 'shift draw square circle 15 degree snap angle arrow line',
  },
  {
    id: 'mouse-shift-transform',
    category: 'mouse',
    action: 'Lock Aspect & Snap Rotate 15°',
    description: 'Hold Shift while dragging corner resize or top rotation handles',
    keys: ['⇧', 'Handle Drag'],
    keywords: 'shift resize aspect rotate 15 degree handle',
  },
  {
    id: 'mouse-alt-unsnap',
    category: 'mouse',
    action: 'Bypass Smart Snap Guides',
    description: 'Hold Alt mid-drag for sub-pixel freehand placement',
    keys: ['Hold ⌥', 'Mid-Drag'],
    keywords: 'alt disable snap guides free move',
  },
  {
    id: 'mouse-double-click',
    category: 'mouse',
    action: 'Edit Label or Create Text',
    description: 'Double-click a shape to edit label, or empty canvas for text',
    keys: ['Double-Click'],
    keywords: 'double click text label edit create',
  },
  {
    id: 'mouse-right-click',
    category: 'mouse',
    action: 'Contextual Action Menu',
    description: 'Right-click element or canvas for layering, styles & grid',
    keys: ['Right-Click'],
    keywords: 'right click context menu',
  },
  {
    id: 'mouse-pan',
    category: 'mouse',
    action: 'Space+Drag or Middle-Click Pan',
    description: 'Pan seamlessly with Spacebar or middle mouse button drag',
    keys: ['Space + Drag', 'Middle-Drag'],
    keywords: 'pan middle mouse click wheel button spacebar drag',
  },
  {
    id: 'mouse-wheel-pan',
    category: 'mouse',
    action: 'Wheel Pan & Shift+Wheel Horizontal',
    description: 'Scroll vertically, or hold Shift + Wheel to pan sideways',
    keys: ['Wheel', '⇧ + Wheel'],
    keywords: 'mouse wheel scroll horizontal vertical pan',
  },
  {
    id: 'mouse-wheel-zoom',
    category: 'mouse',
    action: 'Cursor-Anchored Zoom',
    description: 'Scroll while holding Ctrl/Cmd or pinch on trackpad',
    keys: ['⌘ / Ctrl', 'Wheel / Pinch'],
    keywords: 'zoom wheel trackpad pinch cursor',
  },
];

export function filterShortcuts(
  catalog: ShortcutEntry[],
  query: string,
  category: ShortcutCategory
): ShortcutEntry[] {
  const normalized = query.trim().toLowerCase();
  return catalog.filter((entry) => {
    if (category !== 'all' && entry.category !== category) return false;
    if (!normalized) return true;
    const haystack = `${entry.action} ${entry.description} ${entry.keys.join(' ')} ${entry.keywords}`.toLowerCase();
    return haystack.includes(normalized);
  });
}

export function nudgeElements(
  elements: ExcalidrawElement[],
  selectedIds: string[],
  dx: number,
  dy: number
): ExcalidrawElement[] {
  if (selectedIds.length === 0 || (dx === 0 && dy === 0)) return elements;
  const idSet = new Set(selectedIds);
  const moved = elements.map((el) => {
    if (!idSet.has(el.id) || el.locked || el.isDeleted) return el;
    return {
      ...el,
      x: el.x + dx,
      y: el.y + dy,
      version: el.version + 1,
    };
  });
  return recomputeBoundArrows(moved, idSet);
}

export function constrainDragAxis(dx: number, dy: number): Point {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return { x: dx, y: 0 };
  }
  return { x: 0, y: dy };
}

export function snapLineEndpointAngle(dx: number, dy: number, stepRad = Math.PI / 12): Point {
  const len = Math.hypot(dx, dy);
  if (len < 1) return { x: dx, y: dy };
  const angle = Math.atan2(dy, dx);
  const snappedAngle = Math.round(angle / stepRad) * stepRad;
  return {
    x: Math.round(len * Math.cos(snappedAngle)),
    y: Math.round(len * Math.sin(snappedAngle)),
  };
}

export function computeFitBoundsViewport(
  bounds: BoundsRect | null,
  viewportWidth: number,
  viewportHeight: number,
  padding = 88,
  maxZoom = 2.0
): { zoom: number; scrollX: number; scrollY: number } {
  const vw = Math.max(300, viewportWidth);
  const vh = Math.max(240, viewportHeight);
  if (!bounds || bounds.width <= 0 || bounds.height <= 0) {
    return { zoom: 1, scrollX: Math.round(vw * 0.12), scrollY: 40 };
  }
  const effectivePad = Math.min(padding, Math.round(Math.min(vw, vh) * 0.14));
  const availW = Math.max(120, vw - effectivePad * 2);
  const availH = Math.max(120, vh - effectivePad * 2);
  const rawZoom = Math.min(availW / bounds.width, availH / bounds.height, maxZoom);
  const zoom = clampCanvasZoom(rawZoom);
  return {
    zoom,
    scrollX: Math.round(vw / 2 - bounds.centerX * zoom),
    scrollY: Math.round(vh / 2 - bounds.centerY * zoom),
  };
}

export function cycleNextElementId(
  visibleElements: ExcalidrawElement[],
  selectedIds: string[],
  reverse = false
): string | null {
  const candidates = visibleElements.filter((el) => !el.isDeleted && !el.locked);
  if (candidates.length === 0) return null;
  if (selectedIds.length === 0) {
    return reverse ? candidates[candidates.length - 1].id : candidates[0].id;
  }
  const currentId = selectedIds[selectedIds.length - 1];
  const idx = candidates.findIndex((el) => el.id === currentId);
  if (idx === -1) return candidates[0].id;
  const nextIdx = reverse
    ? (idx - 1 + candidates.length) % candidates.length
    : (idx + 1) % candidates.length;
  return candidates[nextIdx].id;
}
