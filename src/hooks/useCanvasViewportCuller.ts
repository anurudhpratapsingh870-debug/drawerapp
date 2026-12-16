import { useMemo } from 'react';
import { ExcalidrawElement } from '../types/excalidraw';
import {
  computeWorldViewportBounds,
  cullElementsForViewport,
  WorldViewportBounds,
} from '../utils/canvasViewportCulling';
import { CanvasSpatialIndex } from '../utils/spatialIndex';

export interface UseCanvasViewportCullerProps {
  elements: ExcalidrawElement[];
  scrollX: number;
  scrollY: number;
  zoom: number;
  viewportWidth: number;
  viewportHeight: number;
  selectedElementIds?: string[];
  padding?: number;
  spatialIndex?: CanvasSpatialIndex | null;
}

export interface UseCanvasViewportCullerResult {
  viewportBounds: WorldViewportBounds;
  inViewportElements: ExcalidrawElement[];
  isCulled: boolean;
  totalElementsCount: number;
  inViewportCount: number;
}

/**
 * React hook for high-performance spatial viewport culling on spatial canvases.
 * Prevents rendering and overlay processing bottlenecks beyond 2,500 elements.
 */
export function useCanvasViewportCuller({
  elements,
  scrollX,
  scrollY,
  zoom,
  viewportWidth,
  viewportHeight,
  selectedElementIds,
  padding = 180,
  spatialIndex,
}: UseCanvasViewportCullerProps): UseCanvasViewportCullerResult {
  const selectedSet = useMemo(
    () => (selectedElementIds && selectedElementIds.length > 0 ? new Set(selectedElementIds) : undefined),
    [selectedElementIds]
  );

  const viewportBounds = useMemo(() => {
    return computeWorldViewportBounds({
      scrollX,
      scrollY,
      zoom,
      viewportWidth,
      viewportHeight,
      padding,
    });
  }, [scrollX, scrollY, zoom, viewportWidth, viewportHeight, padding]);

  const inViewportElements = useMemo(() => {
    // Only cull if there are substantial elements to avoid unneeded allocation on small canvases
    if (elements.length < 50) {
      return elements.filter((e) => !e.isDeleted && !e.isHidden);
    }
    return cullElementsForViewport(elements, viewportBounds, selectedSet, spatialIndex);
  }, [elements, viewportBounds, selectedSet, spatialIndex]);

  return {
    viewportBounds,
    inViewportElements,
    isCulled: inViewportElements.length < elements.length,
    totalElementsCount: elements.length,
    inViewportCount: inViewportElements.length,
  };
}
