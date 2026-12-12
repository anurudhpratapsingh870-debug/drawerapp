import { ExcalidrawElement, LibraryComponent } from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';

interface RawExcalidrawLibItem {
  id?: string;
  name?: string;
  status?: string;
  elements?: Partial<ExcalidrawElement>[];
}

interface RawExcalidrawLibFile {
  type?: string;
  version?: number;
  source?: string;
  libraryItems?: RawExcalidrawLibItem[];
  library?: Partial<ExcalidrawElement>[][];
}

const VALID_ELEMENT_TYPES = new Set<ExcalidrawElement['type']>([
  'rectangle',
  'diamond',
  'ellipse',
  'arrow',
  'line',
  'freedraw',
  'text',
  'sticky',
  'table',
  'frame',
  'image',
]);

function normalizeElementsToOrigin(elements: ExcalidrawElement[]): ExcalidrawElement[] {
  if (elements.length === 0) return [];
  let minX = Infinity;
  let minY = Infinity;
  for (const el of elements) {
    minX = Math.min(minX, Math.min(el.x, el.x + el.width));
    minY = Math.min(minY, Math.min(el.y, el.y + el.height));
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return elements;
  return elements.map((el) => ({
    ...el,
    x: Math.round(el.x - minX),
    y: Math.round(el.y - minY),
  }));
}

function hydrateRawLibElements(rawList: Partial<ExcalidrawElement>[]): ExcalidrawElement[] {
  const out: ExcalidrawElement[] = [];
  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object') continue;
    const rawType = raw.type as ExcalidrawElement['type'] | undefined;
    const safeType: ExcalidrawElement['type'] =
      rawType && VALID_ELEMENT_TYPES.has(rawType) ? rawType : 'rectangle';
    out.push(
      createExcalidrawElement({
        ...raw,
        type: safeType,
        x: typeof raw.x === 'number' && Number.isFinite(raw.x) ? raw.x : 0,
        y: typeof raw.y === 'number' && Number.isFinite(raw.y) ? raw.y : 0,
        width: typeof raw.width === 'number' && Number.isFinite(raw.width) ? raw.width : 120,
        height: typeof raw.height === 'number' && Number.isFinite(raw.height) ? raw.height : 64,
        isDeleted: false,
      })
    );
  }
  return normalizeElementsToOrigin(out);
}

/**
 * Parses official Excalidraw `.excalidrawlib` v1 and v2 JSON files into Velum LibraryComponents.
 */
export function parseExcalidrawLibJSON(rawJson: string): LibraryComponent[] {
  try {
    const parsed = JSON.parse(rawJson) as RawExcalidrawLibFile;
    if (!parsed || typeof parsed !== 'object') return [];

    const results: LibraryComponent[] = [];
    const ts = Date.now();

    // v2 format: libraryItems[]
    if (Array.isArray(parsed.libraryItems)) {
      parsed.libraryItems.forEach((item, idx) => {
        if (!item || !Array.isArray(item.elements) || item.elements.length === 0) return;
        const els = hydrateRawLibElements(item.elements);
        if (els.length === 0) return;
        const inferredName =
          item.name?.trim() ||
          els.find((e) => e.text?.trim())?.text?.trim().split('\n')[0]?.slice(0, 32) ||
          `Imported Kit ${idx + 1}`;
        results.push({
          id: item.id || `lib_import_${ts}_${idx}`,
          name: inferredName,
          category: 'Personal',
          elements: els,
        });
      });
      return results;
    }

    // v1 format: library: ExcalidrawElement[][]
    if (Array.isArray(parsed.library)) {
      parsed.library.forEach((group, idx) => {
        if (!Array.isArray(group) || group.length === 0) return;
        const els = hydrateRawLibElements(group);
        if (els.length === 0) return;
        const inferredName =
          els.find((e) => e.text?.trim())?.text?.trim().split('\n')[0]?.slice(0, 32) ||
          `Imported Kit ${idx + 1}`;
        results.push({
          id: `lib_v1_${ts}_${idx}`,
          name: inferredName,
          category: 'Personal',
          elements: els,
        });
      });
      return results;
    }

    return [];
  } catch {
    return [];
  }
}

/**
 * Serializes Velum libraries into official `.excalidrawlib` v2 JSON format.
 */
export function serializeToExcalidrawLibJSON(libraries: LibraryComponent[]): string {
  const payload = {
    type: 'excalidrawlib',
    version: 2,
    source: 'https://velum.studio',
    libraryItems: libraries.map((lib) => ({
      id: lib.id,
      status: 'published',
      created: Date.now(),
      name: lib.name,
      elements: normalizeElementsToOrigin(lib.elements),
    })),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Curated technical builder starter packs (replacing unfocused multi-vertical bloat).
 */
export function buildCuratedTechnicalPacks(): LibraryComponent[] {
  const makeQueueWorker = (): ExcalidrawElement[] => {
    const producer = createExcalidrawElement({
      id: 'pack_qw_1',
      type: 'rectangle',
      x: 0,
      y: 16,
      width: 140,
      height: 64,
      text: 'API Producer',
      strokeColor: '#1d4ed8',
      backgroundColor: '#eff6ff',
      fillStyle: 'solid',
      roughness: 1,
    });
    const queue = createExcalidrawElement({
      id: 'pack_qw_2',
      type: 'rectangle',
      shapeVariant: 'parallelogram',
      x: 196,
      y: 16,
      width: 140,
      height: 64,
      text: 'Event Queue',
      strokeColor: '#b45309',
      backgroundColor: '#fffbeb',
      fillStyle: 'solid',
      roughness: 1,
    });
    const worker = createExcalidrawElement({
      id: 'pack_qw_3',
      type: 'rectangle',
      x: 392,
      y: 16,
      width: 140,
      height: 64,
      text: 'Async Worker',
      strokeColor: '#15803d',
      backgroundColor: '#f0fdf4',
      fillStyle: 'solid',
      roughness: 1,
    });
    const dlq = createExcalidrawElement({
      id: 'pack_qw_4',
      type: 'rectangle',
      x: 392,
      y: 120,
      width: 140,
      height: 54,
      text: 'Dead-Letter Queue',
      strokeColor: '#b91c1c',
      backgroundColor: '#fef2f2',
      fillStyle: 'solid',
      strokeStyle: 'dashed',
      roughness: 1,
    });
    const a1 = createExcalidrawElement({
      id: 'pack_qw_a1',
      type: 'arrow',
      x: 140,
      y: 48,
      width: 56,
      height: 0,
      points: [{ x: 0, y: 0 }, { x: 56, y: 0 }],
      startBinding: { elementId: producer.id, focus: 0, gap: 4, port: 'right' },
      endBinding: { elementId: queue.id, focus: 0, gap: 4, port: 'left' },
      strokeColor: '#334155',
    });
    const a2 = createExcalidrawElement({
      id: 'pack_qw_a2',
      type: 'arrow',
      x: 336,
      y: 48,
      width: 56,
      height: 0,
      points: [{ x: 0, y: 0 }, { x: 56, y: 0 }],
      startBinding: { elementId: queue.id, focus: 0, gap: 4, port: 'right' },
      endBinding: { elementId: worker.id, focus: 0, gap: 4, port: 'left' },
      strokeColor: '#334155',
    });
    const a3 = createExcalidrawElement({
      id: 'pack_qw_a3',
      type: 'arrow',
      x: 462,
      y: 80,
      width: 0,
      height: 40,
      points: [{ x: 0, y: 0 }, { x: 0, y: 40 }],
      startBinding: { elementId: worker.id, focus: 0, gap: 4, port: 'bottom' },
      endBinding: { elementId: dlq.id, focus: 0, gap: 4, port: 'top' },
      strokeColor: '#b91c1c',
      strokeStyle: 'dashed',
      text: 'retry fail',
    });
    return [producer, queue, worker, dlq, a1, a2, a3];
  };

  const makeC4Service = (): ExcalidrawElement[] => {
    const frame = createExcalidrawElement({
      id: 'pack_c4_f',
      type: 'frame',
      x: 0,
      y: 0,
      width: 420,
      height: 220,
      frameName: 'Service Boundary (C4 Container)',
      strokeColor: '#475569',
      backgroundColor: 'transparent',
    });
    const api = createExcalidrawElement({
      id: 'pack_c4_api',
      type: 'rectangle',
      x: 28,
      y: 68,
      width: 152,
      height: 74,
      text: 'REST / gRPC API\n[Node / Go]',
      strokeColor: '#1d4ed8',
      backgroundColor: '#eff6ff',
      fillStyle: 'solid',
    });
    const db = createExcalidrawElement({
      id: 'pack_c4_db',
      type: 'rectangle',
      shapeVariant: 'cylinder',
      x: 244,
      y: 64,
      width: 146,
      height: 82,
      text: 'Primary DB\n[PostgreSQL]',
      strokeColor: '#15803d',
      backgroundColor: '#f0fdf4',
      fillStyle: 'solid',
    });
    const link = createExcalidrawElement({
      id: 'pack_c4_a',
      type: 'arrow',
      x: 180,
      y: 105,
      width: 64,
      height: 0,
      points: [{ x: 0, y: 0 }, { x: 64, y: 0 }],
      startBinding: { elementId: api.id, focus: 0, gap: 4, port: 'right' },
      endBinding: { elementId: db.id, focus: 0, gap: 4, port: 'left' },
      strokeColor: '#334155',
      text: 'SQL',
    });
    return [frame, api, db, link];
  };

  return [
    {
      id: 'kit_event_queue_dlq',
      name: 'Event Queue + Worker + DLQ',
      category: 'Architecture',
      elements: makeQueueWorker(),
    },
    {
      id: 'kit_c4_container',
      name: 'C4 Container Boundary + DB',
      category: 'Architecture',
      elements: makeC4Service(),
    },
  ];
}
