import type { ReactNode } from 'react';
import type { ElementType, ExcalidrawElement, SceneDocument } from '../types/excalidraw';

/**
 * Plugin contract allowing Schema, Sketch, and Workshop to inject their own
 * independent tools, renderers, inspectors, headers, and shortcut handlers into
 * the shared headless `CanvasCoreHost` without cross-importing each other.
 */
export interface CanvasPluginRenderContext {
  ctx: CanvasRenderingContext2D;
  theme: 'light' | 'dark';
  zoom: number;
  scrollX: number;
  scrollY: number;
  elements: ReadonlyArray<ExcalidrawElement>;
  selectedIds: ReadonlyArray<string>;
}

export interface CanvasPluginToolItem {
  readonly id: ElementType;
  readonly shortcut: string;
  readonly label: string;
  readonly group: string;
}

export interface CanvasStudioPlugin {
  readonly id: 'schema' | 'sketch' | 'workshop';
  readonly scopeClassName: string;
  readonly defaultBackgroundHex: { light: string; dark: string };
  readonly defaultShapeFillHex: string;
  readonly tools: ReadonlyArray<CanvasPluginToolItem>;
  /** Optional custom header slot rendered above the canvas viewport. */
  renderHeader?: (scene: SceneDocument) => ReactNode;
  /** Optional floating overlay hook painted after base geometry passes. */
  afterRenderElements?: (rc: CanvasPluginRenderContext) => void;
  /** Optional keyboard shortcut hook; return true if handled. */
  onKeyDown?: (event: KeyboardEvent) => boolean;
}

export interface CanvasCoreHostSlots {
  leftToolbar?: ReactNode;
  topOverlay?: ReactNode;
  selectionBar?: ReactNode;
  bottomRight?: ReactNode;
  emptyState?: ReactNode;
}
