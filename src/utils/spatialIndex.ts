import { ExcalidrawElement, Point } from '../types/excalidraw';
import {
  computeConnectorGeometry,
  computePointOnConnector,
  getNormalizedBounds,
} from './excalidrawEngine';

export interface SpatialBBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface SpatialItem<T = unknown> extends SpatialBBox {
  id: string;
  zIndex: number;
  data: T;
}

interface RTreeNode<T> {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  leaf: boolean;
  children: RTreeNode<T>[];
  items: SpatialItem<T>[];
}

function bboxIntersects(a: SpatialBBox, b: SpatialBBox): boolean {
  return a.maxX >= b.minX && a.minX <= b.maxX && a.maxY >= b.minY && a.minY <= b.maxY;
}

function bboxArea(b: SpatialBBox): number {
  return Math.max(0, b.maxX - b.minX) * Math.max(0, b.maxY - b.minY);
}

function enlargedArea(a: SpatialBBox, b: SpatialBBox): number {
  return (
    Math.max(a.maxX, b.maxX) - Math.min(a.minX, b.minX)
  ) * (
    Math.max(a.maxY, b.maxY) - Math.min(a.minY, b.minY)
  );
}

function createEmptyNode<T>(leaf: boolean): RTreeNode<T> {
  return {
    minX: Infinity,
    minY: Infinity,
    maxX: -Infinity,
    maxY: -Infinity,
    leaf,
    children: [],
    items: [],
  };
}

function recomputeNodeBounds<T>(node: RTreeNode<T>): void {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  if (node.leaf) {
    for (let i = 0; i < node.items.length; i++) {
      const it = node.items[i];
      if (it.minX < minX) minX = it.minX;
      if (it.minY < minY) minY = it.minY;
      if (it.maxX > maxX) maxX = it.maxX;
      if (it.maxY > maxY) maxY = it.maxY;
    }
  } else {
    for (let i = 0; i < node.children.length; i++) {
      const ch = node.children[i];
      if (ch.minX < minX) minX = ch.minX;
      if (ch.minY < minY) minY = ch.minY;
      if (ch.maxX > maxX) maxX = ch.maxX;
      if (ch.maxY > maxY) maxY = ch.maxY;
    }
  }

  node.minX = minX;
  node.minY = minY;
  node.maxX = maxX;
  node.maxY = maxY;
}

/**
 * Sort-Tile-Recursive (STR) + dynamic insert/remove 2D R-Tree for O(log N + K) canvas spatial queries.
 */
export class RTreeIndex<T = unknown> {
  private readonly maxEntries: number;
  private readonly minEntries: number;
  private root: RTreeNode<T>;
  private itemById = new Map<string, SpatialItem<T>>();

  constructor(maxEntries = 16) {
    this.maxEntries = Math.max(4, maxEntries);
    this.minEntries = Math.max(2, Math.floor(this.maxEntries * 0.4));
    this.root = createEmptyNode<T>(true);
  }

  public get size(): number {
    return this.itemById.size;
  }

  public clear(): void {
    this.root = createEmptyNode<T>(true);
    this.itemById.clear();
  }

  public bulkLoad(items: SpatialItem<T>[]): void {
    this.clear();
    if (items.length === 0) return;

    const deduped: SpatialItem<T>[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      this.itemById.set(item.id, item);
      deduped.push(item);
    }

    this.root = this.buildSTR(deduped);
  }

  private buildSTR(items: SpatialItem<T>[]): RTreeNode<T> {
    if (items.length <= this.maxEntries) {
      const leaf = createEmptyNode<T>(true);
      leaf.items = items.slice();
      recomputeNodeBounds(leaf);
      return leaf;
    }

    const leafCount = Math.ceil(items.length / this.maxEntries);
    const slices = Math.ceil(Math.sqrt(leafCount));
    const perSlice = Math.ceil(items.length / slices);

    const sortedByX = items.slice().sort((a, b) => a.minX + a.maxX - (b.minX + b.maxX));
    const leafNodes: RTreeNode<T>[] = [];

    for (let i = 0; i < sortedByX.length; i += perSlice) {
      const slice = sortedByX
        .slice(i, i + perSlice)
        .sort((a, b) => a.minY + a.maxY - (b.minY + b.maxY));
      for (let j = 0; j < slice.length; j += this.maxEntries) {
        const leaf = createEmptyNode<T>(true);
        leaf.items = slice.slice(j, j + this.maxEntries);
        recomputeNodeBounds(leaf);
        leafNodes.push(leaf);
      }
    }

    return this.packInternalLevel(leafNodes);
  }

  private packInternalLevel(nodes: RTreeNode<T>[]): RTreeNode<T> {
    if (nodes.length === 1) return nodes[0];
    if (nodes.length <= this.maxEntries) {
      const parent = createEmptyNode<T>(false);
      parent.children = nodes;
      recomputeNodeBounds(parent);
      return parent;
    }

    const groupCount = Math.ceil(nodes.length / this.maxEntries);
    const slices = Math.ceil(Math.sqrt(groupCount));
    const perSlice = Math.ceil(nodes.length / slices);
    const sortedByX = nodes.slice().sort((a, b) => a.minX + a.maxX - (b.minX + b.maxX));
    const parents: RTreeNode<T>[] = [];

    for (let i = 0; i < sortedByX.length; i += perSlice) {
      const slice = sortedByX
        .slice(i, i + perSlice)
        .sort((a, b) => a.minY + a.maxY - (b.minY + b.maxY));
      for (let j = 0; j < slice.length; j += this.maxEntries) {
        const parent = createEmptyNode<T>(false);
        parent.children = slice.slice(j, j + this.maxEntries);
        recomputeNodeBounds(parent);
        parents.push(parent);
      }
    }

    return this.packInternalLevel(parents);
  }

  public insert(item: SpatialItem<T>): void {
    if (this.itemById.has(item.id)) {
      this.remove(item.id);
    }
    this.itemById.set(item.id, item);

    const path: RTreeNode<T>[] = [];
    let current = this.root;
    while (!current.leaf) {
      path.push(current);
      let bestChild = current.children[0];
      let bestWaste = Infinity;
      let bestArea = Infinity;

      for (let i = 0; i < current.children.length; i++) {
        const ch = current.children[i];
        const area = bboxArea(ch);
        const waste = enlargedArea(ch, item) - area;
        if (waste < bestWaste || (waste === bestWaste && area < bestArea)) {
          bestWaste = waste;
          bestArea = area;
          bestChild = ch;
        }
      }
      current = bestChild;
    }

    current.items.push(item);
    recomputeNodeBounds(current);

    let child: RTreeNode<T> = current;
    let splitNode = this.maybeSplit(child);

    for (let i = path.length - 1; i >= 0; i--) {
      const parent = path[i];
      if (splitNode) {
        parent.children.push(splitNode);
        recomputeNodeBounds(parent);
        splitNode = this.maybeSplit(parent);
      } else {
        recomputeNodeBounds(parent);
      }
      child = parent;
    }

    if (splitNode) {
      const newRoot = createEmptyNode<T>(false);
      newRoot.children = [this.root, splitNode];
      recomputeNodeBounds(newRoot);
      this.root = newRoot;
    }
  }

  private maybeSplit(node: RTreeNode<T>): RTreeNode<T> | null {
    const count = node.leaf ? node.items.length : node.children.length;
    if (count <= this.maxEntries) return null;

    const entries: SpatialBBox[] = node.leaf ? node.items : node.children;
    const axis = node.maxX - node.minX >= node.maxY - node.minY ? 'x' : 'y';
    const sorted = entries
      .slice()
      .sort((a, b) => (axis === 'x' ? a.minX - b.minX : a.minY - b.minY));

    const splitIdx = Math.max(this.minEntries, Math.min(sorted.length - this.minEntries, Math.floor(sorted.length / 2)));
    const rightNode = createEmptyNode<T>(node.leaf);

    if (node.leaf) {
      node.items = sorted.slice(0, splitIdx) as SpatialItem<T>[];
      rightNode.items = sorted.slice(splitIdx) as SpatialItem<T>[];
    } else {
      node.children = sorted.slice(0, splitIdx) as RTreeNode<T>[];
      rightNode.children = sorted.slice(splitIdx) as RTreeNode<T>[];
    }

    recomputeNodeBounds(node);
    recomputeNodeBounds(rightNode);
    return rightNode;
  }

  public remove(id: string): boolean {
    const existing = this.itemById.get(id);
    if (!existing) return false;
    this.itemById.delete(id);

    const removed = this.removeFromNode(this.root, existing);
    if (!this.root.leaf && this.root.children.length === 1) {
      this.root = this.root.children[0];
    }
    return removed;
  }

  private removeFromNode(node: RTreeNode<T>, target: SpatialItem<T>): boolean {
    if (!bboxIntersects(node, target)) return false;

    if (node.leaf) {
      const idx = node.items.findIndex((it) => it.id === target.id);
      if (idx >= 0) {
        node.items.splice(idx, 1);
        recomputeNodeBounds(node);
        return true;
      }
      return false;
    }

    for (let i = 0; i < node.children.length; i++) {
      const ch = node.children[i];
      if (this.removeFromNode(ch, target)) {
        const chCount = ch.leaf ? ch.items.length : ch.children.length;
        if (chCount === 0) {
          node.children.splice(i, 1);
        }
        recomputeNodeBounds(node);
        return true;
      }
    }
    return false;
  }

  public search(bbox: SpatialBBox): SpatialItem<T>[] {
    if (this.itemById.size === 0 || !bboxIntersects(this.root, bbox)) {
      return [];
    }

    const result: SpatialItem<T>[] = [];
    const stack: RTreeNode<T>[] = [this.root];

    while (stack.length > 0) {
      const node = stack.pop()!;
      if (!bboxIntersects(node, bbox)) continue;

      if (node.leaf) {
        for (let i = 0; i < node.items.length; i++) {
          const item = node.items[i];
          if (bboxIntersects(item, bbox)) {
            result.push(item);
          }
        }
      } else {
        for (let i = 0; i < node.children.length; i++) {
          const ch = node.children[i];
          if (bboxIntersects(ch, bbox)) {
            stack.push(ch);
          }
        }
      }
    }

    return result;
  }

  public queryPoint(point: Point, padding = 0): SpatialItem<T>[] {
    return this.search({
      minX: point.x - padding,
      minY: point.y - padding,
      maxX: point.x + padding,
      maxY: point.y + padding,
    });
  }
}

export function computeElementSpatialBounds(
  el: ExcalidrawElement,
  allElements?: ExcalidrawElement[]
): SpatialBBox {
  const b = getNormalizedBounds(el);
  let minX = b.minX;
  let minY = b.minY;
  let maxX = b.maxX;
  let maxY = b.maxY;

  if ((el.type === 'arrow' || el.type === 'line') && el.points && el.points.length >= 2) {
    const geom = computeConnectorGeometry(el, allElements);
    const pts = [geom.start, geom.end, geom.control, ...geom.elbowPoints];
    for (const pt of pts) {
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
    if (el.text && el.text.trim().length > 0) {
      const labelPt = computePointOnConnector(el, el.labelPosition ?? 0.5, allElements);
      const labelHalfW = Math.max(28, el.text.trim().length * 5.2);
      minX = Math.min(minX, labelPt.x - labelHalfW);
      maxX = Math.max(maxX, labelPt.x + labelHalfW);
      minY = Math.min(minY, labelPt.y - 18);
      maxY = Math.max(maxY, labelPt.y + 18);
    }
  }

  // Include curved connector control point + elbow padding so connectors stay indexed accurately
  if (el.controlPoint) {
    const cx = el.x + el.controlPoint.x;
    const cy = el.y + el.controlPoint.y;
    if (cx < minX) minX = cx;
    if (cy < minY) minY = cy;
    if (cx > maxX) maxX = cx;
    if (cy > maxY) maxY = cy;
  }

  if (el.shapeVariant === 'alignment-scale') {
    minY -= 72;
    maxY += 48;
  }

  const strokePad = Math.max(4, (el.strokeWidth || 2) + (el.type === 'frame' ? 28 : 6));
  return {
    minX: minX - strokePad,
    minY: minY - strokePad,
    maxX: maxX + strokePad,
    maxY: maxY + strokePad,
  };
}

/**
 * Element-aware R-tree spatial index preserving exact canvas z-order on queries.
 */
export class CanvasSpatialIndex {
  private tree = new RTreeIndex<ExcalidrawElement>(16);
  private byId = new Map<string, SpatialItem<ExcalidrawElement>>();

  public get size(): number {
    return this.tree.size;
  }

  public clear(): void {
    this.tree.clear();
    this.byId.clear();
  }

  public rebuild(elements: ExcalidrawElement[]): void {
    const items: SpatialItem<ExcalidrawElement>[] = [];
    this.byId.clear();

    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      if (el.isDeleted || el.isHidden) continue;
      const box = computeElementSpatialBounds(el, elements);
      const item: SpatialItem<ExcalidrawElement> = {
        id: el.id,
        zIndex: i,
        data: el,
        ...box,
      };
      items.push(item);
      this.byId.set(el.id, item);
    }

    this.tree.bulkLoad(items);
  }

  public queryRect(rect: SpatialBBox): ExcalidrawElement[] {
    const hits = this.tree.search(rect);
    if (hits.length <= 1) return hits.map((h) => h.data);
    hits.sort((a, b) => a.zIndex - b.zIndex);
    return hits.map((h) => h.data);
  }

  public queryPointTopDown(point: Point, tolerance = 8): ExcalidrawElement[] {
    const hits = this.tree.queryPoint(point, tolerance);
    if (hits.length <= 1) return hits.map((h) => h.data);
    // Highest z-index first for front-to-back hit-testing
    hits.sort((a, b) => b.zIndex - a.zIndex);
    return hits.map((h) => h.data);
  }

  public queryViewport(bounds: SpatialBBox, includeAlwaysIds?: Set<string>): ExcalidrawElement[] {
    const hits = this.tree.search(bounds);
    const seen = new Set<string>();
    const combined: SpatialItem<ExcalidrawElement>[] = [];

    for (let i = 0; i < hits.length; i++) {
      seen.add(hits[i].id);
      combined.push(hits[i]);
    }

    if (includeAlwaysIds && includeAlwaysIds.size > 0) {
      includeAlwaysIds.forEach((id) => {
        if (!seen.has(id)) {
          const item = this.byId.get(id);
          if (item) {
            combined.push(item);
          }
        }
      });
    }

    combined.sort((a, b) => a.zIndex - b.zIndex);
    return combined.map((c) => c.data);
  }
}
