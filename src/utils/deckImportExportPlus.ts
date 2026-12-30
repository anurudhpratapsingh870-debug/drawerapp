import { XMLParser } from 'fast-xml-parser';
import { strFromU8, unzipSync } from 'fflate';
import type { SceneDocument } from '../types/excalidraw';
import {
  createDeckCanvasElement,
  getDeckCanvasSize,
  getSlideBgColor,
  type DeckCanvasElement,
} from './deckCanvas';
import type { DeckSlide, DeckState } from './deckEngine';

export interface SrtCue {
  startSec: number;
  endSec: number;
  text: string;
}

function parseSrtTimestamp(raw: string): number {
  const m = raw.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/);
  if (!m) return NaN;
  const [, hh, mm, ss, ms] = m;
  return Number(hh) * 3600 + Number(mm) * 60 + Number(ss) + Number(ms.padEnd(3, '0')) / 1000;
}

export function parseSrtCaptions(srt?: string): SrtCue[] {
  if (!srt || !srt.trim()) return [];
  const blocks = srt.replace(/\r\n/g, '\n').split(/\n{2,}/);
  const cues: SrtCue[] = [];
  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) continue;
    const timingIdx = lines.findIndex((l) => l.includes('-->'));
    if (timingIdx === -1) continue;
    const [startRaw, endRaw] = lines[timingIdx].split('-->');
    const startSec = parseSrtTimestamp(startRaw || '');
    const endSec = parseSrtTimestamp((endRaw || '').trim().split(/\s+/)[0] || '');
    if (!Number.isFinite(startSec) || !Number.isFinite(endSec) || endSec <= startSec) continue;
    const text = lines.slice(timingIdx + 1).join('\n').trim();
    if (!text) continue;
    cues.push({ startSec, endSec, text });
  }
  return cues.sort((a, b) => a.startSec - b.startSec);
}

export function getActiveCaptionAtTime(cues: SrtCue[], timeSec: number): string | null {
  if (!cues.length || !Number.isFinite(timeSec)) return null;
  const hit = cues.find((c) => timeSec >= c.startSec && timeSec <= c.endSec);
  return hit ? hit.text : null;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function luminanceOfHex(hex?: string): number {
  const clean = (hex || '#ffffff').trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return 1;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Exports a deck as a responsive, single-file scrollable interactive microsite (HTML).
 * Includes sticky chapter navigation, smooth CSS transitions, tables, images, and notes accordions.
 */
export function exportDeckToScrollMicrositeHtml(
  title: string,
  state: DeckState,
  _allScenes: SceneDocument[] = []
): string {
  const safeTitle = escapeHtml(title || 'Calque Presentation');
  const slides = state.slides.filter((s) => !s.hidden);
  const accent = escapeHtml(state.brandKit?.accentColor || '#3b4be0');
  const { width: canvasW, height: canvasH } = getDeckCanvasSize(state);

  const navLinks = slides
    .map(
      (sl, idx) =>
        `<a href="#section-${idx + 1}" class="nav-link"><span class="num">${String(idx + 1).padStart(2, '0')}</span><span class="lbl">${escapeHtml(sl.title || `Section ${idx + 1}`)}</span></a>`
    )
    .join('\n');

  const sections = slides
    .map((sl, idx) => {
      const bg = getSlideBgColor(sl);
      const isDark = luminanceOfHex(bg) < 0.42;
      const fg = isDark ? '#f8fafc' : '#181a1f';
      const muted = isDark ? 'rgba(248,250,252,0.72)' : 'rgba(24,26,31,0.68)';

      const els = [...(sl.elements || [])]
        .filter((e) => !e.hidden)
        .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

      const bodyParts: string[] = [];
      if (els.length > 0) {
        const textEls = els.filter((e) => e.kind === 'text' && e.text?.trim());
        const mediaEls = els.filter((e) => (e.kind === 'image' || e.kind === 'video') && e.src);
        const tableEls = els.filter((e) => e.kind === 'table' && e.tableData);
        const chartEls = els.filter((e) => e.kind === 'chart' && e.chartData);

        if (textEls.length) {
          for (const t of textEls) {
            const isHero = (t.fontSize || 18) >= 42 || t.role === 'display';
            const isSub = (t.fontSize || 18) >= 24 && !isHero;
            if (isHero) bodyParts.push(`<h2 class="hero-title">${escapeHtml(t.text || '')}</h2>`);
            else if (isSub) bodyParts.push(`<h3 class="sub-title">${escapeHtml(t.text || '')}</h3>`);
            else bodyParts.push(`<p class="body-copy">${escapeHtml(t.text || '')}</p>`);
          }
        }
        if (mediaEls.length) {
          bodyParts.push(
            `<div class="media-grid">${mediaEls
              .map((m) =>
                m.kind === 'video'
                  ? `<video controls playsinline src="${escapeHtml(m.src || '')}" ${m.videoPoster ? `poster="${escapeHtml(m.videoPoster)}"` : ''}></video>`
                  : `<img src="${escapeHtml(m.src || '')}" alt="${escapeHtml(m.alt || m.name || 'Slide visual')}" loading="lazy" />`
              )
              .join('')}</div>`
          );
        }
        for (const tb of tableEls) {
          const td = tb.tableData!;
          bodyParts.push(
            `<div class="table-wrap"><table><thead><tr>${td.headers
              .map((h) => `<th>${escapeHtml(h)}</th>`)
              .join('')}</tr></thead><tbody>${td.rows
              .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
              .join('')}</tbody></table></div>`
          );
        }
        for (const ch of chartEls) {
          const cd = ch.chartData!;
          const maxVal = Math.max(
            1,
            ...cd.rows.flatMap((row) => row.values.map((v) => Math.abs(v || 0)))
          );
          bodyParts.push(
            `<div class="chart-card"><div class="chart-meta">${escapeHtml(ch.name || cd.chartType.toUpperCase())} ${cd.unit ? `· ${escapeHtml(cd.unit)}` : ''}</div>${cd.rows
              .map((row) => {
                const v = row.values[0] ?? 0;
                const pct = Math.max(4, Math.min(100, Math.round((Math.abs(v) / maxVal) * 100)));
                return `<div class="bar-row"><span class="bar-label">${escapeHtml(row.label)}</span><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div><span class="bar-val">${escapeHtml(String(v))}</span></div>`;
              })
              .join('')}</div>`
          );
        }
      } else {
        if (sl.kicker) bodyParts.push(`<div class="kicker">${escapeHtml(sl.kicker)}</div>`);
        bodyParts.push(`<h2 class="hero-title">${escapeHtml(sl.title || `Slide ${idx + 1}`)}</h2>`);
        if (sl.subtitle) bodyParts.push(`<p class="body-copy">${escapeHtml(sl.subtitle)}</p>`);
        if (sl.bullets?.length) {
          bodyParts.push(
            `<ul class="bullets">${sl.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
          );
        }
      }

      const notesHtml = sl.speakerNotes?.trim()
        ? `<details class="notes-accordion"><summary>Speaker notes</summary><p>${escapeHtml(sl.speakerNotes)}</p></details>`
        : '';

      return `<section id="section-${idx + 1}" class="micro-section" style="background:${escapeHtml(bg)};color:${fg};--muted:${muted};">
        <div class="section-inner">
          <div class="section-eyebrow">Page ${String(idx + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}${sl.kicker ? ` · ${escapeHtml(sl.kicker)}` : ''}</div>
          ${bodyParts.join('\n')}
          ${notesHtml}
        </div>
      </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${safeTitle} — Interactive Microsite</title>
  <style>
    :root { --accent: ${accent}; }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "DM Sans", sans-serif; color: #181a1f; background: #f8f9fb; }
    .top-nav { position: sticky; top: 0; z-index: 50; display: flex; align-items: center; gap: 16px; padding: 12px 24px; background: rgba(255,255,255,0.92); backdrop-filter: blur(10px); border-bottom: 1px solid rgba(24,26,31,0.1); overflow-x: auto; }
    .brand { font-weight: 700; font-size: 14px; white-space: nowrap; color: #181a1f; margin-right: 8px; }
    .nav-links { display: flex; align-items: center; gap: 6px; }
    .nav-link { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 999px; font-size: 12px; color: #475569; text-decoration: none; white-space: nowrap; transition: background 140ms ease-out, color 140ms ease-out; }
    .nav-link:hover { background: rgba(59,75,224,0.08); color: var(--accent); }
    .nav-link .num { font-variant-numeric: tabular-nums; opacity: 0.65; }
    .micro-section { padding: clamp(56px, 9vw, 112px) clamp(20px, 6vw, 72px); border-bottom: 1px solid rgba(128,128,128,0.14); }
    .section-inner { max-width: 1020px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
    .section-eyebrow { font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); font-variant-numeric: tabular-nums; }
    .kicker { font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--accent); font-weight: 700; }
    .hero-title { margin: 0; font-size: clamp(32px, 5vw, 60px); line-height: 1.08; letter-spacing: -0.025em; white-space: pre-wrap; }
    .sub-title { margin: 0; font-size: clamp(20px, 2.5vw, 28px); line-height: 1.25; white-space: pre-wrap; }
    .body-copy { margin: 0; font-size: 17px; line-height: 1.6; max-width: 72ch; color: var(--muted); white-space: pre-wrap; }
    .bullets { margin: 0; padding-left: 22px; font-size: 17px; line-height: 1.65; display: grid; gap: 8px; }
    .media-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    .media-grid img, .media-grid video { width: 100%; border-radius: 12px; aspect-ratio: ${canvasW} / ${canvasH}; object-fit: contain; background: rgba(0,0,0,0.04); }
    .table-wrap { overflow-x: auto; border-radius: 10px; border: 1px solid rgba(128,128,128,0.22); }
    table { width: 100%; border-collapse: collapse; font-size: 14px; font-variant-numeric: tabular-nums; }
    th, td { padding: 10px 14px; text-align: left; border-bottom: 1px solid rgba(128,128,128,0.16); }
    th { font-weight: 600; background: rgba(128,128,128,0.08); }
    .chart-card { padding: 18px; border-radius: 12px; border: 1px solid rgba(128,128,128,0.2); background: rgba(128,128,128,0.04); display: grid; gap: 10px; }
    .chart-meta { font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
    .bar-row { display: grid; grid-template-columns: minmax(90px, 180px) 1fr 64px; gap: 12px; align-items: center; font-size: 13px; }
    .bar-track { height: 10px; border-radius: 999px; background: rgba(128,128,128,0.16); overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 999px; background: var(--accent); }
    .bar-val { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
    .notes-accordion { margin-top: 8px; padding-top: 12px; border-top: 1px dashed rgba(128,128,128,0.28); font-size: 13px; color: var(--muted); }
    .notes-accordion summary { cursor: pointer; font-weight: 600; }
    footer { padding: 28px 24px; text-align: center; font-size: 12px; color: #64748b; background: #fff; }
  </style>
</head>
<body>
  <header class="top-nav">
    <span class="brand">${safeTitle}</span>
    <nav class="nav-links" aria-label="Presentation sections">${navLinks}</nav>
  </header>
  <main>${sections}</main>
  <footer>${escapeHtml(state.brandKit?.footerText || safeTitle)} · Exported from Calque Deck</footer>
</body>
</html>`;
}

export interface ParsedDocxResult {
  slides: DeckSlide[];
  warnings: string[];
}

function collectNodeText(node: unknown): string {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectNodeText).join('');
  if (typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if ('w:t' in obj) return collectNodeText(obj['w:t']);
    if ('#text' in obj) return String(obj['#text']);
    return Object.values(obj).map(collectNodeText).join('');
  }
  return '';
}

/**
 * Parses a Word (.docx) ZIP archive via fflate + fast-xml-parser into editable Deck slides.
 * Splits cleanly on Heading 1/2 styles or chunks paragraphs into concise slides, surfacing warnings.
 */
export function parseDocxBytesToSlides(bytes: Uint8Array): ParsedDocxResult {
  const warnings: string[] = [];
  const entries = unzipSync(bytes);
  const docEntry = entries['word/document.xml'];
  if (!docEntry) {
    throw new Error('Missing word/document.xml — not a valid .docx document.');
  }

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    preserveOrder: false,
    parseTagValue: false,
  });

  const parsed = parser.parse(strFromU8(docEntry)) as Record<string, any>;
  const body = parsed?.['w:document']?.['w:body'];
  const rawParagraphs = body?.['w:p'];
  const pList = Array.isArray(rawParagraphs) ? rawParagraphs : rawParagraphs ? [rawParagraphs] : [];

  if (body?.['w:tbl']) {
    warnings.push('Embedded Word tables were skipped during quick slide conversion.');
  }
  if (Object.keys(entries).some((k) => k.startsWith('word/media/'))) {
    warnings.push('Embedded images inside the .docx were not extracted; add them via Uploads.');
  }

  interface DocBlock {
    isHeading: boolean;
    text: string;
  }

  const blocks: DocBlock[] = [];
  for (const p of pList) {
    const styleVal = String(p?.['w:pPr']?.['w:pStyle']?.['@_w:val'] || '');
    const isHeading = /heading\s*[12]|title/i.test(styleVal);
    const runs = p?.['w:r'];
    const runArr = Array.isArray(runs) ? runs : runs ? [runs] : [];
    const text = runArr
      .map((r) => collectNodeText(r?.['w:t'] ?? r))
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    blocks.push({ isHeading, text });
  }

  if (blocks.length === 0) {
    throw new Error('No readable text paragraphs found inside this .docx file.');
  }

  const sections: Array<{ title: string; bullets: string[] }> = [];
  let current: { title: string; bullets: string[] } | null = null;
  for (const blk of blocks) {
    if (blk.isHeading) {
      if (current) sections.push(current);
      current = { title: blk.text.slice(0, 120), bullets: [] };
    } else if (!current) {
      current = { title: blk.text.slice(0, 80), bullets: [] };
    } else if (current.bullets.length >= 6) {
      sections.push(current);
      current = { title: blk.text.slice(0, 80), bullets: [] };
    } else {
      current.bullets.push(blk.text.slice(0, 200));
    }
  }
  if (current) sections.push(current);

  const now = Date.now().toString(36);
  const slides: DeckSlide[] = sections.slice(0, 40).map((sec, idx) => ({
    id: `docx_${now}_${idx}`,
    layout: idx === 0 ? 'title' : 'split',
    surface: 'paper',
    transition: 'fade',
    kicker: `IMPORTED · ${String(idx + 1).padStart(2, '0')}`,
    title: sec.title,
    subtitle: idx === 0 ? sec.bullets.join(' ') : '',
    bullets: idx === 0 ? [] : sec.bullets,
    metrics: [],
    speakerNotes: '',
    stepBuildEnabled: false,
  }));

  if (sections.length > 40) {
    warnings.push(`Document contained ${sections.length} sections; imported the first 40 slides.`);
  }

  return { slides, warnings };
}

export interface ParsedSvgResult {
  elements: DeckCanvasElement[];
  warnings: string[];
}

function sanitizeSvgString(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, '')
    .replace(/javascript:/gi, '');
}

/**
 * Imports an SVG string into sanitized editable Calque shapes/text where supported,
 * and falls back safely to a sanitized vector image element for complex paths/gradients.
 */
export function parseSvgToDeckElements(
  svgText: string,
  canvasWidth = 1280,
  canvasHeight = 720
): ParsedSvgResult {
  const cleaned = sanitizeSvgString(String(svgText || '').trim());
  if (!/<svg[\s>]/i.test(cleaned)) {
    throw new Error('Selected file is not a valid SVG document.');
  }
  const warnings: string[] = [];
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    parseTagValue: false,
  });
  const parsed = parser.parse(cleaned) as Record<string, any>;
  const svg = parsed?.svg;
  if (!svg || typeof svg !== 'object') {
    throw new Error('Unable to parse SVG root element.');
  }

  const vbParts = String(svg['@_viewBox'] || '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const srcW =
    vbParts.length === 4 && vbParts[2] > 0
      ? vbParts[2]
      : parseFloat(String(svg['@_width'] || '')) || 400;
  const srcH =
    vbParts.length === 4 && vbParts[3] > 0
      ? vbParts[3]
      : parseFloat(String(svg['@_height'] || '')) || 300;
  const fitScale = Math.min((canvasWidth * 0.65) / srcW, (canvasHeight * 0.65) / srcH, 2.5);
  const offsetX = Math.round((canvasWidth - srcW * fitScale) / 2);
  const offsetY = Math.round((canvasHeight - srcH * fitScale) / 2);

  const hasComplex = Boolean(svg.path || svg.polygon || svg.polyline || svg.defs || svg.g);
  if (hasComplex) {
    warnings.push(
      'Complex SVG paths, groups, or gradients were imported as a crisp sanitized vector image to preserve exact geometry.'
    );
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cleaned)}`;
    return {
      elements: [
        createDeckCanvasElement('image', {
          name: 'Imported SVG',
          alt: 'Imported vector graphic',
          src: dataUrl,
          x: offsetX,
          y: offsetY,
          width: Math.max(80, Math.round(srcW * fitScale)),
          height: Math.max(80, Math.round(srcH * fitScale)),
          objectFit: 'contain',
        }),
      ],
      warnings,
    };
  }

  const elements: DeckCanvasElement[] = [];
  const rects = Array.isArray(svg.rect) ? svg.rect : svg.rect ? [svg.rect] : [];
  for (const r of rects.slice(0, 40)) {
    const x = offsetX + Math.round((Number(r['@_x']) || 0) * fitScale);
    const y = offsetY + Math.round((Number(r['@_y']) || 0) * fitScale);
    const w = Math.max(12, Math.round((Number(r['@_width']) || 60) * fitScale));
    const h = Math.max(12, Math.round((Number(r['@_height']) || 40) * fitScale));
    const rx = Math.round((Number(r['@_rx']) || 0) * fitScale);
    elements.push(
      createDeckCanvasElement('shape', {
        shapeType: rx > 0 ? 'rounded' : 'rect',
        x,
        y,
        width: w,
        height: h,
        borderRadius: rx,
        fill: typeof r['@_fill'] === 'string' && r['@_fill'] !== 'none' ? r['@_fill'] : '#e2e8f0',
        stroke: typeof r['@_stroke'] === 'string' && r['@_stroke'] !== 'none' ? r['@_stroke'] : undefined,
        strokeWidth: r['@_stroke-width'] ? Number(r['@_stroke-width']) : 0,
      })
    );
  }

  const circles = Array.isArray(svg.circle) ? svg.circle : svg.circle ? [svg.circle] : [];
  for (const c of circles.slice(0, 40)) {
    const r = Math.max(6, (Number(c['@_r']) || 24) * fitScale);
    const cx = offsetX + (Number(c['@_cx']) || 0) * fitScale;
    const cy = offsetY + (Number(c['@_cy']) || 0) * fitScale;
    elements.push(
      createDeckCanvasElement('shape', {
        shapeType: 'circle',
        x: Math.round(cx - r),
        y: Math.round(cy - r),
        width: Math.round(r * 2),
        height: Math.round(r * 2),
        fill: typeof c['@_fill'] === 'string' && c['@_fill'] !== 'none' ? c['@_fill'] : '#3b4be0',
      })
    );
  }

  const texts = Array.isArray(svg.text) ? svg.text : svg.text ? [svg.text] : [];
  for (const t of texts.slice(0, 30)) {
    const txt = collectNodeText(t).trim();
    if (!txt) continue;
    const fontSize = Math.max(12, Math.round((Number(t['@_font-size']) || 18) * fitScale));
    elements.push(
      createDeckCanvasElement('text', {
        text: txt,
        x: offsetX + Math.round((Number(t['@_x']) || 0) * fitScale),
        y: Math.max(0, offsetY + Math.round((Number(t['@_y']) || 0) * fitScale - fontSize)),
        width: Math.max(120, Math.min(canvasWidth - 40, txt.length * fontSize * 0.68)),
        height: Math.max(36, Math.round(fontSize * 1.45)),
        fontSize,
        color: typeof t['@_fill'] === 'string' ? t['@_fill'] : '#181a1f',
      })
    );
  }

  if (elements.length === 0) {
    warnings.push('No simple vector primitives matched; imported as a sanitized vector image.');
    return {
      elements: [
        createDeckCanvasElement('image', {
          name: 'Imported SVG',
          src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cleaned)}`,
          x: offsetX,
          y: offsetY,
          width: Math.max(80, Math.round(srcW * fitScale)),
          height: Math.max(80, Math.round(srcH * fitScale)),
          objectFit: 'contain',
        }),
      ],
      warnings,
    };
  }

  return { elements, warnings };
}
