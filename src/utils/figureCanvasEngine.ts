/**
 * Figure Container Engine
 *
 * Implements first-class Eraser-style labeled Figure frames on the canvas
 * so engineering documents can frame and embed multiple cohesive diagrams on one board.
 */

import type { ExcalidrawElement } from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';

export interface FigureContainerSummary {
  figure: ExcalidrawElement;
  title: string;
  tag: string;
  bounds: { x: number; y: number; width: number; height: number };
  childIds: string[];
  nodeCount: number;
  edgeCount: number;
}

export function isFigureContainerElement(el: ExcalidrawElement): boolean {
  return (
    !el.isDeleted &&
    (el.shapeVariant === 'figure-container' ||
      (el.type === 'frame' && el.shapeVariant !== 'vpc-boundary'))
  );
}

export function createFigureContainerElement(
  center: { x: number; y: number },
  theme: 'light' | 'dark',
  options?: {
    title?: string;
    tag?: string;
    width?: number;
    height?: number;
  }
): ExcalidrawElement {
  const width = options?.width ?? 560;
  const height = options?.height ?? 360;
  const title = (options?.title || 'Architecture Figure').trim();
  const isDark = theme === 'dark';

  return createExcalidrawElement({
    type: 'frame',
    x: Math.round(center.x - width / 2),
    y: Math.round(center.y - height / 2),
    width,
    height,
    frameName: title,
    text: title,
    roleLayer: options?.tag || 'Figure',
    shapeVariant: 'figure-container',
    strokeColor: isDark ? '#3a4152' : '#d0d5df',
    backgroundColor: isDark ? 'rgba(24, 27, 34, 0.45)' : 'rgba(255, 255, 255, 0.72)',
    textColor: isDark ? '#e6e8ef' : '#252932',
    strokeWidth: 1.5,
    strokeStyle: 'solid',
    roughness: 0,
    roundness: true,
    borderRadius: 10,
    opacity: 100,
  });
}

export function listFigureContainers(elements: ExcalidrawElement[]): FigureContainerSummary[] {
  const active = elements.filter((el) => !el.isDeleted);
  const figures = active.filter(isFigureContainerElement);

  return figures.map((figure) => {
    const fb = getNormalizedBounds(figure);
    const childIds: string[] = [];
    let nodeCount = 0;
    let edgeCount = 0;

    for (const el of active) {
      if (el.id === figure.id || isFigureContainerElement(el)) continue;
      const b = getNormalizedBounds(el);
      const cx = b.minX + b.width / 2;
      const cy = b.minY + b.height / 2;
      const inside =
        cx >= fb.minX &&
        cx <= fb.maxX &&
        cy >= fb.minY &&
        cy <= fb.maxY;

      if (inside) {
        childIds.push(el.id);
        if (el.type === 'arrow' || el.type === 'line') {
          edgeCount += 1;
        } else {
          nodeCount += 1;
        }
      }
    }

    return {
      figure,
      title: figure.frameName || figure.text || 'Figure',
      tag: figure.roleLayer || 'Figure',
      bounds: { x: fb.minX, y: fb.minY, width: fb.width, height: fb.height },
      childIds,
      nodeCount,
      edgeCount,
    };
  });
}

export function summarizeFigureMarkdownEmbed(summary: FigureContainerSummary): string {
  const safeTitle = summary.title.replace(/\|/g, '-').trim() || 'Figure';
  return `[[diagram:${summary.figure.id}|${safeTitle}]]`;
}

export function computeNextFigurePlacement(
  elements: ExcalidrawElement[],
  width = 560,
  height = 360,
  gap = 48
): { x: number; y: number } {
  const figures = listFigureContainers(elements);
  if (figures.length === 0) {
    return { x: 120 + width / 2, y: 100 + height / 2 };
  }
  let maxRight = -Infinity;
  let topAtMaxRight = 100;
  for (const fig of figures) {
    const right = fig.bounds.x + fig.bounds.width;
    if (right > maxRight) {
      maxRight = right;
      topAtMaxRight = fig.bounds.y;
    }
  }
  return {
    x: Math.round(maxRight + gap + width / 2),
    y: Math.round(topAtMaxRight + height / 2),
  };
}
