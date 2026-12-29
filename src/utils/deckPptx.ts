import { XMLParser } from 'fast-xml-parser';
import { strFromU8 } from 'fflate';
import { createDeckCanvasElement, nextDeckElId, type DeckCanvasElement, type DeckShapeType } from './deckCanvas';

type Xml = { [key: string]: Xml[] } & { ':@'?: Record<string, string>, '#text'?: string };
const parser = new XMLParser({
  preserveOrder: true, ignoreAttributes: false, attributeNamePrefix: '',
  parseTagValue: false, trimValues: false,
});

function read(data?: Uint8Array): Xml[] {
  if (!data) return [];
  const xml = strFromU8(data);
  if (/<!DOCTYPE/i.test(xml)) throw new Error('Unsupported PowerPoint XML document type.');
  return parser.parse(xml);
}

function tag(node: Xml) {
  return Object.keys(node)[0];
}

function children(node?: Xml): Xml[] {
  return node && Array.isArray(node[tag(node)]) ? node[tag(node)] : [];
}

function all(nodes: Xml[], name: string): Xml[] {
  return nodes.flatMap(node => tag(node) === name ? [node] : all(children(node), name));
}

function attrs(nodes: Xml[], name: string) {
  return all(nodes, name)[0]?.[':@'] ?? {};
}

function color(nodes: Xml[]) {
  const hex = attrs(nodes, 'a:srgbClr').val;
  return /^[0-9a-f]{6}$/i.test(hex) ? '#' + hex : undefined;
}

function links(data?: Uint8Array) {
  const result = new Map<string, string>();
  for (const node of all(read(data), 'Relationship')) {
    const rel = node[':@'];
    if (rel?.Target && rel.TargetMode !== 'External') result.set(rel.Id, rel.Target);
  }
  return result;
}

const presets = new Map<string, DeckShapeType>([
  ['rect', 'rect'], ['roundRect', 'rounded'], ['ellipse', 'circle'],
  ['triangle', 'triangle'], ['diamond', 'diamond'], ['star5', 'star'],
]);

type Box = Pick<DeckCanvasElement, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'groupId'>;

// Map child coordinates through the group viewport, then rotate about its center.
function project(box: Box, transforms: Xml[], sx: number, sy: number) {
  for (const transform of transforms) {
    const parts = children(transform);
    const off = attrs(parts, 'a:off');
    const ext = attrs(parts, 'a:ext');
    const origin = attrs(parts, 'a:chOff');
    const range = attrs(parts, 'a:chExt');
    const width = Number(ext.cx) * sx;
    const height = Number(ext.cy) * sy;
    const kx = Number(ext.cx) / Number(range.cx);
    const ky = Number(ext.cy) / Number(range.cy);
    if (![kx, ky].every(n => Number.isFinite(n) && n > 0)) continue;
    const x = (box.x + box.width / 2 - Number(origin.x || 0) * sx) * kx - width / 2;
    const y = (box.y + box.height / 2 - Number(origin.y || 0) * sy) * ky - height / 2;
    const degrees = Number(transform[':@']?.rot || 0) / 60000;
    const angle = degrees * Math.PI / 180;
    box.width *= kx;
    box.height *= ky;
    box.x = Number(off.x || 0) * sx + width / 2 + x * Math.cos(angle) - y * Math.sin(angle) - box.width / 2;
    box.y = Number(off.y || 0) * sy + height / 2 + x * Math.sin(angle) + y * Math.cos(angle) - box.height / 2;
    box.rotation = (box.rotation || 0) + degrees;
  }
}

function* layers(nodes: Xml[], transforms: Xml[] = [], groupId?: string):
  Generator<{ node: Xml; transforms: Xml[]; groupId?: string }> {
  for (const node of nodes) {
    if (tag(node) === 'p:grpSp') {
      const parts = children(node);
      const transform = all(children(parts.find(p => tag(p) === 'p:grpSpPr')), 'a:xfrm')[0];
      yield* layers(parts, transform ? [transform, ...transforms] : transforms, groupId || nextDeckElId('group'));
    } else if (['p:sp', 'p:pic'].includes(tag(node))) {
      yield { node, transforms, groupId };
    }
  }
}

export function pptxCanvas(archive: Record<string, Uint8Array>, paths: string[]) {
  const presentation = read(archive['ppt/presentation.xml']);
  const rels = links(archive['ppt/_rels/presentation.xml.rels']);
  const ordered = all(presentation, 'p:sldId').map(node => {
    const target = rels.get(node[':@']?.['r:id'] ?? '') ?? '';
    return target.startsWith('/') ? target.slice(1) : 'ppt/' + target;
  });
  const size = attrs(presentation, 'p:sldSz');
  const cx = Number(size.cx) > 0 && Number.isFinite(Number(size.cx)) ? Number(size.cx) : 12192000;
  const cy = Number(size.cy) > 0 && Number.isFinite(Number(size.cy)) ? Number(size.cy) : 6858000;
  const canvasWidth = Math.max(200, Math.round(cx / 9525));
  const canvasHeight = Math.max(200, Math.round(cy / 9525));
  const sx = canvasWidth / cx;
  const sy = canvasHeight / cy;
  const images = new Map<string, string>();

  function convert(path: string) {
    const slide = read(archive[path]);
    const tree = children(all(slide, 'p:spTree')[0]);
    const media = links(archive[path.replace('slides/', 'slides/_rels/') + '.rels']);
    const layoutPath = [...media.values()].find(target => /\/slideLayouts\/[^/]+\.xml$/i.test(target));
    const placeholders = new Map<string, Xml>();
    if (layoutPath) {
      const layout = read(archive[layoutPath.replace(/^(\.\.\/|\/ppt\/)/, 'ppt/')]);
      for (const shape of all(layout, 'p:sp')) {
        const ph = all(children(shape), 'p:ph')[0];
        const transform = all(children(shape), 'a:xfrm')[0];
        if (ph && transform) placeholders.set(ph[':@']?.idx || '0', transform);
      }
    }
    const elements: DeckCanvasElement[] = [];
    let textIndex = 0;
    for (const { node, transforms, groupId } of layers(tree)) {
      const parts = children(node);
      const props = children(all(parts, 'p:spPr')[0]);
      const ph = all(parts, 'p:ph')[0];
      const transform = all(props, 'a:xfrm')[0] ?? (ph && placeholders.get(ph[':@']?.idx || '0'));
      const off = attrs(children(transform), 'a:off');
      const ext = attrs(children(transform), 'a:ext');
      const text = all(parts, 'a:p').map(p => all(children(p), 'a:t')
        .map(t => children(t)[0]?.['#text'] ?? '').join('')).join('\n').trim();
      const positioned = Number(ext.cx) > 0 && Number(ext.cy) > 0;
      const box = {
        x: positioned ? Number(off.x || 0) * sx : canvasWidth * 0.05,
        y: positioned ? Number(off.y || 0) * sy : 48 + textIndex * 96,
        width: positioned ? Number(ext.cx) * sx : canvasWidth * 0.9,
        height: positioned ? Number(ext.cy) * sy : 88,
        rotation: Number(transform?.[':@']?.rot || 0) / 60000,
        zIndex: elements.length + 1,
      };
      if (positioned) project(box, transforms, sx, sy);
      if (!Object.values(box).every(Number.isFinite)) continue;
      if (groupId) Object.assign(box, { groupId });
      if (tag(node) === 'p:pic' && positioned) {
        const target = media.get(attrs(parts, 'a:blip')['r:embed']);
        const key = target?.replace(/^(\.\.\/|\/ppt\/)/, 'ppt/');
        const format = key?.match(/^ppt\/media\/[^/]+\.(png|jpe?g|gif|webp)$/i)?.[1];
        if (!key || !format || !archive[key]) continue;
        if (!images.has(key)) {
          const bytes = archive[key];
          let binary = '';
          for (let i = 0; i < bytes.length; i += 8192) {
            binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
          }
          images.set(key, 'data:image/' + format.toLowerCase().replace(/^jpg$/, 'jpeg') + ';base64,' + btoa(binary));
        }
        elements.push(createDeckCanvasElement('image', {
          ...box, src: images.get(key), alt: attrs(parts, 'p:cNvPr').descr || '', borderRadius: 0,
        }));
        continue;
      }
      const shapeType = presets.get(attrs(props, 'a:prstGeom').prst);
      const fill = color(props.filter(p => tag(p) === 'a:solidFill'));
      const line = all(props, 'a:ln')[0];
      const stroke = color(children(line));
      if (positioned && shapeType && (fill || stroke)) {
        elements.push(createDeckCanvasElement('shape', {
          ...box, shapeType, fill: fill || 'transparent', stroke,
          strokeWidth: stroke ? Number(line?.[':@']?.w || 12700) * sx : 0,
          borderRadius: shapeType === 'rounded' ? 16 : 0,
        }));
      }
      if (!text) continue;
      const run = all(parts, 'a:rPr')[0] || all(parts, 'a:defRPr')[0];
      const style = run?.[':@'] ?? {};
      const align = attrs(parts, 'a:pPr').algn;
      elements.push(createDeckCanvasElement('text', {
        ...box, text, zIndex: elements.length + 1,
        fontSize: Math.max(1, Math.round((Number(style.sz) || 1800) * 127 * sy)),
        fontWeight: ['1', 'true'].includes(style.b) ? 700 : 400,
        italic: ['1', 'true'].includes(style.i),
        align: align === 'ctr' ? 'center' : align === 'r' ? 'right' : 'left',
        color: color(children(run)) || '#181a1f',
      }));
      textIndex++;
    }
    return elements.length ? { elements, backgroundColor: color(all(slide, 'p:bg')) || '#ffffff' } : {};
  }
  return { paths: ordered.length && ordered.every(p => archive[p]) ? ordered : paths, convert, canvasWidth, canvasHeight };
}
