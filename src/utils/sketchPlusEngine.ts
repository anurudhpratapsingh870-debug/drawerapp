import { ExcalidrawElement, Point } from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';
import { getNormalizedBounds } from './excalidrawGeometry';
import { freedrawToPptxShapeXml } from './traceInkGeometry';

export type WebEmbedProvider = 'youtube' | 'vimeo' | 'figma' | 'loom' | 'codepen' | 'web';

export interface ParsedWebEmbed {
  ok: true;
  originalUrl: string;
  embedSrc: string;
  provider: WebEmbedProvider;
  providerLabel: string;
  displayHost: string;
  title: string;
}

export interface ParsedWebEmbedError {
  ok: false;
  error: string;
}

export type WebEmbedParseResult = ParsedWebEmbed | ParsedWebEmbedError;

export function parseWebEmbedUrl(rawInput: string, customTitle?: string): WebEmbedParseResult {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a valid https:// URL to embed.' };
  }

  // Block dangerous schemes upfront
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return { ok: false, error: 'Only http:// and https:// URLs can be embedded.' };
  }

  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return { ok: false, error: 'Please enter a valid web address (e.g. https://youtu.be/...).' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Only http:// and https:// URLs can be embedded.' };
  }

  const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
  const path = parsed.pathname;

  // 1. YouTube
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com') {
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = path.replace(/^\/+/, '').split('/')[0] || '';
    } else if (path.startsWith('/embed/')) {
      videoId = path.slice('/embed/'.length).split('/')[0] || '';
    } else if (path.startsWith('/shorts/')) {
      videoId = path.slice('/shorts/'.length).split('/')[0] || '';
    } else {
      videoId = parsed.searchParams.get('v') || '';
    }
    if (videoId && /^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      return {
        ok: true,
        originalUrl: parsed.toString(),
        embedSrc: `https://www.youtube.com/embed/${videoId}`,
        provider: 'youtube',
        providerLabel: 'YouTube',
        displayHost: 'youtube.com',
        title: customTitle?.trim() || 'YouTube Video',
      };
    }
  }

  // 2. Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const match = path.match(/\/(?:video\/)?(\d{5,14})/);
    if (match) {
      return {
        ok: true,
        originalUrl: parsed.toString(),
        embedSrc: `https://player.vimeo.com/video/${match[1]}`,
        provider: 'vimeo',
        providerLabel: 'Vimeo',
        displayHost: 'vimeo.com',
        title: customTitle?.trim() || 'Vimeo Video',
      };
    }
  }

  // 3. Loom
  if (host === 'loom.com') {
    const match = path.match(/\/(?:share|embed)\/([A-Za-z0-9]+)/);
    if (match) {
      return {
        ok: true,
        originalUrl: parsed.toString(),
        embedSrc: `https://www.loom.com/embed/${match[1]}`,
        provider: 'loom',
        providerLabel: 'Loom',
        displayHost: 'loom.com',
        title: customTitle?.trim() || 'Loom Walkthrough',
      };
    }
  }

  // 4. Figma
  if (host === 'figma.com' || host.endsWith('.figma.com')) {
    const embedSrc =
      path.startsWith('/embed')
        ? parsed.toString()
        : `https://www.figma.com/embed?embed_host=velum&url=${encodeURIComponent(parsed.toString())}`;
    return {
      ok: true,
      originalUrl: parsed.toString(),
      embedSrc,
      provider: 'figma',
      providerLabel: 'Figma',
      displayHost: 'figma.com',
      title: customTitle?.trim() || 'Figma Design Embed',
    };
  }

  // 5. CodePen
  if (host === 'codepen.io') {
    const match = path.match(/^\/([^/]+)\/(?:pen|details|full|embed)\/([A-Za-z0-9]+)/);
    if (match) {
      return {
        ok: true,
        originalUrl: parsed.toString(),
        embedSrc: `https://codepen.io/${match[1]}/embed/${match[2]}?default-tab=result`,
        provider: 'codepen',
        providerLabel: 'CodePen',
        displayHost: 'codepen.io',
        title: customTitle?.trim() || `CodePen · ${match[1]}`,
      };
    }
  }

  // 6. General HTTPS web embed
  return {
    ok: true,
    originalUrl: parsed.toString(),
    embedSrc: parsed.toString(),
    provider: 'web',
    providerLabel: 'Web Embed',
    displayHost: host,
    title: customTitle?.trim() || host,
  };
}

export function createWebEmbedElement(
  parsed: ParsedWebEmbed,
  center: Point,
  theme: 'light' | 'dark' = 'light'
): ExcalidrawElement {
  const width = 520;
  const height = 332;
  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'web-embed',
    x: Math.round(center.x - width / 2),
    y: Math.round(center.y - height / 2),
    width,
    height,
    strokeColor: theme === 'dark' ? '#475569' : '#CBD5E1',
    backgroundColor: theme === 'dark' ? '#131823' : '#FFFFFF',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    roundness: true,
    borderRadius: 12,
    text: parsed.title,
    embedUrl: parsed.originalUrl,
    embedSrc: parsed.embedSrc,
    embedTitle: parsed.title,
    embedProvider: parsed.provider,
    embedInteractive: false,
    docsUrl: parsed.originalUrl,
  });
}

export interface SketchFramePreset {
  id: 'slide-16-9' | 'handout-4-3' | 'desktop-web' | 'mobile-app';
  label: string;
  dimensionsLabel: string;
  width: number;
  height: number;
}

export const SKETCH_FRAME_PRESETS: SketchFramePreset[] = [
  { id: 'slide-16-9', label: '16:9 Slide', dimensionsLabel: '960 × 540', width: 960, height: 540 },
  { id: 'handout-4-3', label: '4:3 Board', dimensionsLabel: '800 × 600', width: 800, height: 600 },
  { id: 'desktop-web', label: 'Desktop UI', dimensionsLabel: '1280 × 720', width: 1280, height: 720 },
  { id: 'mobile-app', label: 'Mobile UI', dimensionsLabel: '390 × 760', width: 390, height: 760 },
];

export function getOrderedSlideFrames(elements: ExcalidrawElement[]): ExcalidrawElement[] {
  return elements
    .filter((el) => !el.isDeleted && el.type === 'frame')
    .sort((a, b) => (a.slideOrder ?? 9999) - (b.slideOrder ?? 9999) || a.x - b.x);
}

export function createPresetFrameElement(
  presetId: SketchFramePreset['id'],
  existingElements: ExcalidrawElement[],
  viewportCenter: Point,
  theme: 'light' | 'dark' = 'light'
): ExcalidrawElement {
  const preset = SKETCH_FRAME_PRESETS.find((p) => p.id === presetId) || SKETCH_FRAME_PRESETS[0];
  const existingFrames = getOrderedSlideFrames(existingElements);
  const nextOrder = existingFrames.length + 1;

  let x = Math.round(viewportCenter.x - preset.width / 2);
  let y = Math.round(viewportCenter.y - preset.height / 2);

  if (existingFrames.length > 0) {
    const lastFrame = existingFrames[existingFrames.length - 1];
    const lastBounds = getNormalizedBounds(lastFrame);
    x = Math.round(lastBounds.maxX + 80);
    y = Math.round(lastBounds.minY);
  }

  return createExcalidrawElement({
    type: 'frame',
    x,
    y,
    width: preset.width,
    height: preset.height,
    strokeColor: theme === 'dark' ? '#64748B' : '#94A3B8',
    backgroundColor: theme === 'dark' ? '#131722' : '#FFFFFF',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    roundness: true,
    borderRadius: 12,
    frameName: `Slide ${nextOrder} · ${preset.label}`,
    slideOrder: nextOrder,
    speakerNotes: '',
  });
}

export function autoWrapBoardIntoSlideFrame(
  elements: ExcalidrawElement[],
  title = 'Slide 1 · Overview',
  theme: 'light' | 'dark' = 'light'
): ExcalidrawElement {
  const visible = elements.filter((el) => !el.isDeleted && el.type !== 'frame');
  if (visible.length === 0) {
    return createPresetFrameElement('slide-16-9', elements, { x: 480, y: 270 }, theme);
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of visible) {
    const b = getNormalizedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }
  const pad = 48;
  const width = Math.max(760, Math.round(maxX - minX + pad * 2));
  const height = Math.max(440, Math.round(maxY - minY + pad * 2));
  return createExcalidrawElement({
    type: 'frame',
    x: Math.round(minX - pad),
    y: Math.round(minY - pad),
    width,
    height,
    strokeColor: theme === 'dark' ? '#64748B' : '#94A3B8',
    backgroundColor: theme === 'dark' ? '#131722' : '#FFFFFF',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    roundness: true,
    borderRadius: 12,
    frameName: title,
    slideOrder: 1,
    speakerNotes: '',
  });
}

export function reorderSlideFrames(
  elements: ExcalidrawElement[],
  frameId: string,
  direction: 'up' | 'down'
): ExcalidrawElement[] {
  const ordered = getOrderedSlideFrames(elements);
  const idx = ordered.findIndex((f) => f.id === frameId);
  if (idx < 0) return elements;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= ordered.length) return elements;

  const swapped = [...ordered];
  const [moved] = swapped.splice(idx, 1);
  swapped.splice(targetIdx, 0, moved);

  const orderMap = new Map<string, number>();
  swapped.forEach((f, i) => orderMap.set(f.id, i + 1));

  return elements.map((el) =>
    orderMap.has(el.id) ? { ...el, slideOrder: orderMap.get(el.id)!, version: el.version + 1 } : el
  );
}

export function getSlideElementsForFrame(
  allElements: ExcalidrawElement[],
  frame: ExcalidrawElement | null
): {
  title: string;
  bounds: { minX: number; minY: number; width: number; height: number };
  items: ExcalidrawElement[];
  speakerNotes: string;
} {
  const visible = allElements.filter((e) => !e.isDeleted && !e.isHidden);
  if (frame) {
    const fb = getNormalizedBounds(frame);
    const items = visible.filter((el) => {
      if (el.id === frame.id || el.type === 'frame') return false;
      const b = getNormalizedBounds(el);
      return b.centerX >= fb.minX && b.centerX <= fb.maxX && b.centerY >= fb.minY && b.centerY <= fb.maxY;
    });
    return {
      title: frame.frameName || 'Untitled Slide',
      bounds: { minX: fb.minX, minY: fb.minY, width: Math.max(1, fb.width), height: Math.max(1, fb.height) },
      items,
      speakerNotes: frame.speakerNotes || '',
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of visible) {
    const b = getNormalizedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 960;
    maxY = 540;
  }
  const pad = 40;
  return {
    title: 'Full Board',
    bounds: {
      minX: minX - pad,
      minY: minY - pad,
      width: Math.max(320, maxX - minX + pad * 2),
      height: Math.max(200, maxY - minY + pad * 2),
    },
    items: visible.filter((e) => e.type !== 'frame'),
    speakerNotes: '',
  };
}

// =============================================================================
// REAL MULTI-SLIDE VECTOR PDF GENERATOR (%PDF-1.4)
// Zero external dependencies; renders crisp 16:9 vector pages with shapes,
// connectors, text labels, slide header, and speaker notes footer.
// =============================================================================

function hexToRgbUnit(hex?: string, fallback: [number, number, number] = [0.12, 0.16, 0.23]): [number, number, number] {
  if (!hex || hex === 'transparent') return fallback;
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [+(r / 255).toFixed(3), +(g / 255).toFixed(3), +(b / 255).toFixed(3)];
    }
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [+(r / 255).toFixed(3), +(g / 255).toFixed(3), +(b / 255).toFixed(3)];
    }
  }
  return fallback;
}

function pdfEscapeText(input: string): string {
  return (input || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export interface ProjectPagePdfInput {
  id: string;
  name: string;
  elements: ExcalidrawElement[];
}

export function buildMultiPageProjectPdfBytes(
  projectTitle: string,
  pages: ProjectPagePdfInput[],
  options?: { backgroundColor?: string; includeSpeakerNotes?: boolean }
): Uint8Array {
  interface SlideEntry {
    pageName: string;
    title: string;
    bounds: ReturnType<typeof getSlideElementsForFrame>['bounds'];
    items: ExcalidrawElement[];
    speakerNotes: string;
  }

  const slides: SlideEntry[] = [];
  for (const page of pages) {
    const pageFrames = getOrderedSlideFrames(page.elements);
    if (pageFrames.length > 0) {
      for (const f of pageFrames) {
        const frameSlide = getSlideElementsForFrame(page.elements, f);
        slides.push({
          pageName: page.name,
          title: frameSlide.title ? `${page.name} · ${frameSlide.title}` : page.name,
          bounds: frameSlide.bounds,
          items: frameSlide.items,
          speakerNotes: frameSlide.speakerNotes,
        });
      }
    } else {
      const nonDeleted = page.elements.filter((e) => !e.isDeleted);
      if (nonDeleted.length > 0) {
        const pageSlide = getSlideElementsForFrame(page.elements, null);
        slides.push({
          pageName: page.name,
          title: page.name,
          bounds: pageSlide.bounds,
          items: pageSlide.items,
          speakerNotes: pageSlide.speakerNotes,
        });
      }
    }
  }

  if (slides.length === 0) {
    const emptySlide = getSlideElementsForFrame([], null);
    slides.push({
      pageName: projectTitle,
      title: projectTitle,
      bounds: emptySlide.bounds,
      items: [],
      speakerNotes: '',
    });
  }

  // Standard 16:9 widescreen PDF page in points (960 x 540 pt)
  const pageW = 960;
  const pageH = 540;
  const headerH = 40;
  const footerH = options?.includeSpeakerNotes !== false ? 36 : 18;
  const bgRgb = hexToRgbUnit(options?.backgroundColor || '#FFFFFF', [1, 1, 1]);

  const objects: string[] = [];
  // Obj 1: Catalog, Obj 2: Pages, Obj 3: Helvetica Font, Obj 4: Helvetica-Bold Font
  objects.push(''); // placeholder 1
  objects.push(''); // placeholder 2
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageObjNums: number[] = [];

  slides.forEach((slide, slideIdx) => {
    const cmds: string[] = [];
    // Background fill
    cmds.push(`${bgRgb[0]} ${bgRgb[1]} ${bgRgb[2]} rg 0 0 ${pageW} ${pageH} re f`);

    // Subtle header divider + title
    cmds.push(`0.88 0.90 0.94 RG 0.8 w 28 ${pageH - headerH} m ${pageW - 28} ${pageH - headerH} l S`);
    cmds.push(`0.10 0.14 0.22 rg BT /F2 12 Tf 28 ${pageH - 25} Td (${pdfEscapeText(slide.title || projectTitle)}) Tj ET`);
    cmds.push(
      `0.42 0.47 0.56 rg BT /F1 10 Tf ${pageW - 140} ${pageH - 25} Td (${pdfEscapeText(
        `${projectTitle.slice(0, 18)}  ${slideIdx + 1}/${slides.length}`
      )}) Tj ET`
    );

    const drawW = pageW - 64;
    const drawH = pageH - headerH - footerH - 28;
    const scale = Math.min(drawW / slide.bounds.width, drawH / slide.bounds.height);
    const offsetX = 32 + (drawW - slide.bounds.width * scale) / 2;
    const offsetYBottom = footerH + 14 + (drawH - slide.bounds.height * scale) / 2;

    const toPdfX = (wx: number) => +(offsetX + (wx - slide.bounds.minX) * scale).toFixed(2);
    const toPdfY = (wy: number) =>
      +(offsetYBottom + (slide.bounds.height - (wy - slide.bounds.minY)) * scale).toFixed(2);

    for (const el of slide.items) {
      const b = getNormalizedBounds(el);
      const x1 = toPdfX(b.minX);
      const yTop = toPdfY(b.minY);
      const w = +(b.width * scale).toFixed(2);
      const h = +(b.height * scale).toFixed(2);
      const yBottom = +(yTop - h).toFixed(2);

      const strokeRgb = hexToRgbUnit(el.strokeColor, [0.12, 0.16, 0.23]);
      const hasFill = el.backgroundColor && el.backgroundColor !== 'transparent';
      const fillRgb = hexToRgbUnit(el.backgroundColor, [0.97, 0.98, 0.99]);
      const lw = Math.max(0.75, +((el.strokeWidth || 1.5) * Math.min(1.2, scale)).toFixed(2));

      if (el.type === 'arrow' || el.type === 'line') {
        const pts = el.points && el.points.length >= 2 ? el.points : [{ x: 0, y: 0 }, { x: el.width, y: el.height }];
        cmds.push(`${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${lw} w`);
        const p0x = toPdfX(el.x + pts[0].x);
        const p0y = toPdfY(el.y + pts[0].y);
        cmds.push(`${p0x} ${p0y} m`);
        for (let i = 1; i < pts.length; i++) {
          cmds.push(`${toPdfX(el.x + pts[i].x)} ${toPdfY(el.y + pts[i].y)} l`);
        }
        cmds.push('S');
        if (el.text && el.text.trim()) {
          const midX = toPdfX(b.centerX);
          const midY = toPdfY(b.centerY);
          cmds.push(`0.18 0.23 0.32 rg BT /F1 9 Tf ${(midX - 18).toFixed(2)} ${(midY + 4).toFixed(2)} Td (${pdfEscapeText(el.text.trim().slice(0, 32))}) Tj ET`);
        }
        continue;
      }

      if (el.type === 'freedraw') {
        if (el.points && el.points.length >= 2) {
          cmds.push(`${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${lw} w`);
          cmds.push(`${toPdfX(el.x + el.points[0].x)} ${toPdfY(el.y + el.points[0].y)} m`);
          for (let i = 1; i < el.points.length; i += Math.max(1, Math.floor(el.points.length / 80))) {
            cmds.push(`${toPdfX(el.x + el.points[i].x)} ${toPdfY(el.y + el.points[i].y)} l`);
          }
          cmds.push('S');
        }
        continue;
      }

      if (el.type === 'diamond') {
        const cx = +(x1 + w / 2).toFixed(2);
        const cy = +(yBottom + h / 2).toFixed(2);
        cmds.push(`${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${lw} w`);
        if (hasFill) cmds.push(`${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg`);
        cmds.push(`${cx} ${yTop} m ${+(x1 + w).toFixed(2)} ${cy} l ${cx} ${yBottom} l ${x1} ${cy} l h ${hasFill ? 'B' : 'S'}`);
      } else if (el.type === 'ellipse') {
        // 4-segment Bezier ellipse approximation
        const cx = x1 + w / 2;
        const cy = yBottom + h / 2;
        const rx = w / 2;
        const ry = h / 2;
        const k = 0.55228475;
        const ox = rx * k;
        const oy = ry * k;
        cmds.push(`${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${lw} w`);
        if (hasFill) cmds.push(`${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg`);
        cmds.push(
          `${(cx - rx).toFixed(2)} ${cy.toFixed(2)} m ` +
            `${(cx - rx).toFixed(2)} ${(cy + oy).toFixed(2)} ${(cx - ox).toFixed(2)} ${(cy + ry).toFixed(2)} ${cx.toFixed(2)} ${(cy + ry).toFixed(2)} c ` +
            `${(cx + ox).toFixed(2)} ${(cy + ry).toFixed(2)} ${(cx + rx).toFixed(2)} ${(cy + oy).toFixed(2)} ${(cx + rx).toFixed(2)} ${cy.toFixed(2)} c ` +
            `${(cx + rx).toFixed(2)} ${(cy - oy).toFixed(2)} ${(cx + ox).toFixed(2)} ${(cy - ry).toFixed(2)} ${cx.toFixed(2)} ${(cy - ry).toFixed(2)} c ` +
            `${(cx - ox).toFixed(2)} ${(cy - ry).toFixed(2)} ${(cx - rx).toFixed(2)} ${(cy - oy).toFixed(2)} ${(cx - rx).toFixed(2)} ${cy.toFixed(2)} c ${hasFill ? 'B' : 'S'}`
        );
      } else if (el.type !== 'text') {
        cmds.push(`${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${lw} w`);
        if (hasFill) cmds.push(`${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg`);
        cmds.push(`${x1} ${yBottom} ${w} ${h} re ${hasFill ? 'B' : 'S'}`);
      }

      const labelText = el.shapeVariant === 'web-embed' ? `${el.embedTitle || 'Web Embed'} (${el.embedUrl || ''})` : el.text || '';
      if (labelText.trim()) {
        const lines = labelText.split('\n').slice(0, 4);
        const fontSize = Math.max(8, Math.min(16, Math.round((el.fontSize || 15) * Math.min(1, scale * 0.85))));
        const textRgb = hexToRgbUnit(el.textColor || el.strokeColor, [0.1, 0.14, 0.22]);
        const startY = yBottom + h / 2 + ((lines.length - 1) * (fontSize + 3)) / 2 - fontSize * 0.3;
        lines.forEach((line, lineIdx) => {
          const ly = +(startY - lineIdx * (fontSize + 3)).toFixed(2);
          const lx = +(x1 + 8).toFixed(2);
          cmds.push(
            `${textRgb[0]} ${textRgb[1]} ${textRgb[2]} rg BT /F1 ${fontSize} Tf ${lx} ${ly} Td (${pdfEscapeText(
              line.trim().slice(0, 64)
            )}) Tj ET`
          );
        });
      }
    }

    if (options?.includeSpeakerNotes !== false && slide.speakerNotes.trim()) {
      cmds.push(
        `0.38 0.44 0.54 rg BT /F1 9 Tf 28 14 Td (Notes: ${pdfEscapeText(
          slide.speakerNotes.replace(/\s+/g, ' ').trim().slice(0, 130)
        )}) Tj ET`
      );
    }

    const stream = cmds.join('\n');
    const contentObjNum = objects.length + 1;
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);

    const pageObjNum = objects.length + 1;
    pageObjNums.push(pageObjNum);
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>`
    );
  });

  objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[1] = `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>`;

  const chunks: string[] = ['%PDF-1.4\n'];
  const offsets: number[] = [0];
  let byteOffset = chunks[0].length;

  for (let i = 0; i < objects.length; i++) {
    offsets.push(byteOffset);
    const body = `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    chunks.push(body);
    byteOffset += body.length;
  }

  const xrefOffset = byteOffset;
  chunks.push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= objects.length; i++) {
    chunks.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  chunks.push(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return new TextEncoder().encode(chunks.join(''));
}

export function buildRealPdfBytes(
  sceneTitle: string,
  elements: ExcalidrawElement[],
  options?: { backgroundColor?: string; includeSpeakerNotes?: boolean }
): Uint8Array {
  return buildMultiPageProjectPdfBytes(
    sceneTitle,
    [{ id: 'active', name: sceneTitle, elements }],
    options
  );
}

// =============================================================================
// REAL POWERPOINT (.PPTX) OOXML GENERATOR (STORE-METHOD ZIP WITH CRC32)
// Zero external dependencies; opens cleanly in PowerPoint, Keynote & Google Slides.
// =============================================================================

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC32_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildStoreZip(entries: Array<{ name: string; content: string }>): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(entry.name);
    const dataBytes = enc.encode(entry.content);
    const checksum = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0, true); // flags
    lv.setUint16(8, 0, true); // compression: STORE
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0, true); // mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central directory signature
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);
    centralParts.push(centralHeader);

    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // EOCD signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}

function xmlEscape(text: string): string {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function cleanHex6(hex?: string, fallback = '1E293B'): string {
  if (!hex || hex === 'transparent') return fallback;
  const c = hex.trim().replace(/^#/, '');
  if (c.length === 3) return (c[0] + c[0] + c[1] + c[1] + c[2] + c[2]).toUpperCase();
  if (c.length === 6) return c.toUpperCase();
  return fallback;
}

export function buildRealPptxBytes(sceneTitle: string, elements: ExcalidrawElement[]): Uint8Array {
  const frames = getOrderedSlideFrames(elements);
  const slides =
    frames.length > 0
      ? frames.map((f) => getSlideElementsForFrame(elements, f))
      : [getSlideElementsForFrame(elements, null)];

  // Widescreen 16:9 slide in EMUs (12192000 x 6858000 = 13.333" x 7.5")
  const slideW = 12192000;
  const slideH = 6858000;
  const marginX = 457200;
  const headerH = 685800;
  const drawW = slideW - marginX * 2;
  const drawH = slideH - headerH - 457200;

  const files: Array<{ name: string; content: string }> = [];

  const slideContentTypeOverrides: string[] = [];
  const presentationSlideIds: string[] = [];
  const presentationRels: string[] = [
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>`,
  ];

  slides.forEach((slide, idx) => {
    const n = idx + 1;
    const relId = `rId${n + 1}`;
    slideContentTypeOverrides.push(
      `<Override PartName="/ppt/slides/slide${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    );
    slideContentTypeOverrides.push(
      `<Override PartName="/ppt/notesSlides/notesSlide${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`
    );
    presentationSlideIds.push(`<p:sldId id="${255 + n}" r:id="${relId}"/>`);
    presentationRels.push(
      `<Relationship Id="${relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${n}.xml"/>`
    );

    const scale = Math.min(drawW / slide.bounds.width, drawH / slide.bounds.height);
    const offsetX = marginX + (drawW - slide.bounds.width * scale) / 2;
    const offsetY = headerH + (drawH - slide.bounds.height * scale) / 2;

    const shapesXml: string[] = [];
    // Slide title box
    shapesXml.push(`
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Slide Title"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="${marginX}" y="180000"/><a:ext cx="${drawW}" cy="420000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="2000" b="1"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:rPr><a:t>${xmlEscape(slide.title || sceneTitle)}</a:t></a:r></a:p></p:txBody>
      </p:sp>`);

    let shapeId = 3;
    for (const el of slide.items) {
      if (el.type === 'freedraw') {
        const inkXml = freedrawToPptxShapeXml({
          element: el,
          shapeId: shapeId++,
          scale,
          offsetX,
          offsetY,
          slideBounds: slide.bounds,
        });
        if (inkXml) shapesXml.push(inkXml);
        continue;
      }
      const b = getNormalizedBounds(el);
      const x = Math.max(0, Math.round(offsetX + (b.minX - slide.bounds.minX) * scale));
      const y = Math.max(0, Math.round(offsetY + (b.minY - slide.bounds.minY) * scale));
      const cx = Math.max(120000, Math.round(b.width * scale));
      const cy = Math.max(90000, Math.round(b.height * scale));
      const strokeHex = cleanHex6(el.strokeColor, '1E293B');
      const hasFill = Boolean(el.backgroundColor && el.backgroundColor !== 'transparent');
      const fillXml = hasFill
        ? `<a:solidFill><a:srgbClr val="${cleanHex6(el.backgroundColor, 'F8FAFC')}"/></a:solidFill>`
        : '<a:noFill/>';
      const prst =
        el.type === 'ellipse'
          ? 'ellipse'
          : el.type === 'diamond'
          ? 'diamond'
          : el.type === 'arrow' || el.type === 'line'
          ? 'line'
          : el.roundness !== false
          ? 'roundRect'
          : 'rect';
      const label =
        el.shapeVariant === 'web-embed'
          ? `${el.embedTitle || 'Web Embed'} — ${el.embedUrl || ''}`
          : (el.text || '').trim();

      shapesXml.push(`
      <p:sp>
        <p:nvSpPr><p:cNvPr id="${shapeId++}" name="${xmlEscape(el.type)} ${shapeId}"/><p:cNvSpPr${el.type === 'text' ? ' txBox="1"' : ''}/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
          <a:prstGeom prst="${prst}"><a:avLst/></a:prstGeom>
          ${el.type === 'text' ? '<a:noFill/>' : fillXml}
          ${el.type === 'text' ? '' : `<a:ln w="19050"><a:solidFill><a:srgbClr val="${strokeHex}"/></a:solidFill></a:ln>`}
        </p:spPr>
        <p:txBody>
          <a:bodyPr anchor="ctr" wrap="square"/>
          <a:lstStyle/>
          <a:p><a:pPr algn="ctr"/><a:r><a:rPr lang="en-US" sz="1300"><a:solidFill><a:srgbClr val="${cleanHex6(el.textColor || el.strokeColor, '0F172A')}"/></a:solidFill></a:rPr><a:t>${xmlEscape(label)}</a:t></a:r></a:p>
        </p:txBody>
      </p:sp>`);
    }

    files.push({
      name: `ppt/slides/slide${n}.xml`,
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      ${shapesXml.join('\n')}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`,
    });

    files.push({
      name: `ppt/slides/_rels/slide${n}.xml.rels`,
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${n}.xml"/>
</Relationships>`,
    });

    files.push({
      name: `ppt/notesSlides/notesSlide${n}.xml`,
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Notes"/><p:cNvSpPr txBox="1"/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr>
        <p:spPr/>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>${xmlEscape(slide.speakerNotes || `Slide ${n}: ${slide.title}`)}</a:t></a:r></a:p></p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:notes>`,
    });
  });

  files.unshift(
    {
      name: '[Content_Types].xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  ${slideContentTypeOverrides.join('\n  ')}
</Types>`,
    },
    {
      name: '_rels/.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`,
    },
    {
      name: 'ppt/presentation.xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${presentationSlideIds.join('')}</p:sldIdLst>
  <p:sldSz cx="${slideW}" cy="${slideH}" type="screen16x9"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`,
    },
    {
      name: 'ppt/_rels/presentation.xml.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${presentationRels.join('\n  ')}
</Relationships>`,
    },
    {
      name: 'ppt/slideMasters/slideMaster1.xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`,
    },
    {
      name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`,
    },
    {
      name: 'ppt/slideLayouts/slideLayout1.xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`,
    },
    {
      name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`,
    }
  );

  return buildStoreZip(files);
}
