import { resolveEffectiveSlide, type DeckSlide, type DeckState } from './deckEngine';
import {
  type DeckCanvasElement,
  type DeckRichTextSpan,
  compileDeckImageFilter,
  evaluateElementMotionAtTime,
  getDeckCanvasSize,
  getSlideBgColor,
} from './deckCanvas';
import {
  computeMatchMovePairs,
  evaluateMotionCurveAtProgress,
  interpolateMatchMoveElement,
} from './deckMotionPaths';
import {
  computeAutoFitFontSize,
  formatListMarker,
  normalizeRichSpans,
} from './deckRichText';
import { getVaultBlob } from './offlineVault';
import { buildQrSvgString } from './qrCodeSvg';

function loadRawImage(src: string, useCrossOrigin: boolean): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (useCrossOrigin) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  if (typeof FileReader === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

export async function loadDeckImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  if (src.startsWith('velum-blob://')) {
    try {
      const resolved = await getVaultBlob(src);
      if (!resolved) return null;
      if (typeof resolved === 'string') {
        return loadRawImage(resolved, false);
      }
      const dataUrl = await blobToDataUrl(resolved);
      if (dataUrl) return loadRawImage(dataUrl, false);
      const objUrl = URL.createObjectURL(resolved);
      return loadRawImage(objUrl, false);
    } catch {
      return null;
    }
  }
  if (src.startsWith('data:') || src.startsWith('blob:')) {
    return loadRawImage(src, false);
  }
  const isExternalHttp = /^https?:\/\//i.test(src);
  const img = await loadRawImage(src, true);
  if (img) return img;
  if (isExternalHttp && !src.includes('/api/deck-media/proxy')) {
    const proxyUrl = `/api/deck-media/proxy?url=${encodeURIComponent(src)}`;
    return loadRawImage(proxyUrl, true);
  }
  return null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function applyMaskClip(ctx: CanvasRenderingContext2D, el: DeckCanvasElement, w: number, h: number) {
  const m = el.maskShape || 'none';
  if (m === 'circle') {
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.clip();
  } else if (m === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w, h / 2);
    ctx.lineTo(w / 2, h);
    ctx.lineTo(0, h / 2);
    ctx.closePath();
    ctx.clip();
  } else if (m === 'arch') {
    const r = w / 2;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, r);
    ctx.arc(r, r, r, Math.PI, 0, false);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.clip();
  } else if (m === 'pill') {
    drawRoundedRect(ctx, 0, 0, w, h, Math.min(w, h) / 2);
    ctx.clip();
  } else if (m === 'rounded' || (el.borderRadius && el.borderRadius > 0)) {
    drawRoundedRect(ctx, 0, 0, w, h, m === 'rounded' ? 28 : el.borderRadius || 0);
    ctx.clip();
  }
}

function resolveCanvasFontFamily(fontFamily?: string): string {
  if (fontFamily === 'Instrument Serif') return "'Instrument Serif', Georgia, serif";
  if (fontFamily === 'JetBrains Mono') return "'JetBrains Mono', monospace";
  return `'${fontFamily || 'DM Sans'}', 'IBM Plex Sans', sans-serif`;
}

function buildCanvasFont(
  fontFamily: string | undefined,
  fontSize: number,
  weight: number,
  italic: boolean
): string {
  return `${italic ? 'italic ' : ''}${weight} ${fontSize}px ${resolveCanvasFontFamily(fontFamily)}`;
}

function applyTextEffectStyles(ctx: CanvasRenderingContext2D, el: DeckCanvasElement, color: string) {
  if (el.textEffects?.textGradient) {
    const g = ctx.createLinearGradient(0, 0, el.width, el.height);
    g.addColorStop(0, el.textEffects.textGradient.from);
    g.addColorStop(1, el.textEffects.textGradient.to);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = color;
  }
  if (el.textEffects?.glow) {
    ctx.shadowColor = el.textEffects.glowColor || color || '#3b4be0';
    ctx.shadowBlur = 18;
  } else if (el.textEffects?.lift) {
    ctx.shadowColor = 'rgba(15,23,42,0.38)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
  } else if (el.textEffects?.shadow) {
    ctx.shadowColor = el.textEffects.shadowColor || 'rgba(15,23,42,0.28)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
  }
}

interface RichSegment {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  color: string;
  bgFill?: string;
  fontSize: number;
  link?: string;
}

interface RichWrappedLine {
  segments: RichSegment[];
  width: number;
  maxFontSize: number;
  lineHeightPx: number;
  isFirstLineOfPara: boolean;
  marker: string;
  indentPx: number;
  paragraphIndex: number;
}

function sameRichSegStyle(a: RichSegment, b: RichSegment): boolean {
  return (
    a.bold === b.bold &&
    a.italic === b.italic &&
    a.underline === b.underline &&
    a.strikethrough === b.strikethrough &&
    a.color === b.color &&
    (a.bgFill || '') === (b.bgFill || '') &&
    a.fontSize === b.fontSize &&
    (a.link || '') === (b.link || '')
  );
}

function renderRichSpansText(
  ctx: CanvasRenderingContext2D,
  el: DeckCanvasElement,
  spans: DeckRichTextSpan[]
) {
  const baseFontSize = el.fontSize || 32;
  const baseBold = (el.fontWeight || 400) >= 600;
  const baseItalic = Boolean(el.italic);
  const baseUnderline = Boolean(el.underline);
  const baseStrike = Boolean(el.strikethrough);
  const baseColor = el.color || '#181a1f';
  const lineHeightMul = el.lineHeight ?? 1.15;
  const paraGap = Math.max(0, el.paragraphSpacing ?? 0);

  // Split into paragraphs while preserving listKind/indent metadata
  interface RichPara {
    listKind: NonNullable<DeckRichTextSpan['listKind']>;
    indent: number;
    runs: RichSegment[];
  }
  const paragraphs: RichPara[] = [];
  let curRuns: RichSegment[] = [];
  let curListKind: NonNullable<DeckRichTextSpan['listKind']> = 'none';
  let curIndent = 0;

  const flushPara = () => {
    paragraphs.push({ listKind: curListKind, indent: curIndent, runs: curRuns });
    curRuns = [];
    curListKind = 'none';
    curIndent = 0;
  };

  for (const span of spans) {
    const raw = el.textEffects?.uppercase ? (span.text || '').toUpperCase() : (span.text || '');
    const parts = raw.split(/\r?\n/);
    parts.forEach((part, idx) => {
      if (idx > 0) flushPara();
      if (curRuns.length === 0 && span.listKind && span.listKind !== 'none') {
        curListKind = span.listKind;
        curIndent = span.indent ?? 0;
      }
      if (part.length > 0) {
        curRuns.push({
          text: part,
          bold: span.bold !== undefined ? Boolean(span.bold) : baseBold,
          italic: span.italic !== undefined ? Boolean(span.italic) : baseItalic,
          underline: span.underline !== undefined ? Boolean(span.underline) : baseUnderline,
          strikethrough: span.strikethrough !== undefined ? Boolean(span.strikethrough) : baseStrike,
          color: span.color || baseColor,
          bgFill: span.bgFill,
          fontSize: span.fontSize || baseFontSize,
          link: span.link,
        });
      }
    });
  }
  flushPara();

  // Assign list markers per consecutive run of matching listKind/indent
  const listCounters = new Map<string, number>();
  let prevListKey = '';
  const wrappedLines: RichWrappedLine[] = [];

  paragraphs.forEach((para, pIdx) => {
    let marker = '';
    const indentPx = para.listKind !== 'none' ? (para.indent + 1) * 24 : 0;
    if (para.listKind !== 'none') {
      const key = `${para.listKind}:${para.indent}`;
      if (prevListKey !== key && !prevListKey.startsWith(`${para.listKind}:`)) {
        listCounters.delete(key);
      }
      const nextIdx = listCounters.get(key) ?? 0;
      listCounters.set(key, nextIdx + 1);
      marker = formatListMarker(para.listKind, nextIdx, para.indent);
      prevListKey = key;
    } else {
      listCounters.clear();
      prevListKey = '';
    }

    const maxW = Math.max(24, el.width - indentPx);
    if (para.runs.length === 0) {
      wrappedLines.push({
        segments: [],
        width: 0,
        maxFontSize: baseFontSize,
        lineHeightPx: baseFontSize * lineHeightMul,
        isFirstLineOfPara: true,
        marker,
        indentPx,
        paragraphIndex: pIdx,
      });
      return;
    }

    const tokens: RichSegment[] = [];
    for (const run of para.runs) {
      const pieces = run.text.match(/\S+|\s+/g) || [run.text];
      for (const piece of pieces) {
        tokens.push({ ...run, text: piece });
      }
    }

    let lineSegs: RichSegment[] = [];
    let lineW = 0;
    let firstLine = true;

    const pushLine = () => {
      // Trim trailing whitespace on wrapped lines
      while (lineSegs.length > 0 && /^\s+$/.test(lineSegs[lineSegs.length - 1].text)) {
        const popped = lineSegs.pop()!;
        ctx.font = buildCanvasFont(el.fontFamily, popped.fontSize, popped.bold ? 700 : 400, popped.italic);
        lineW = Math.max(0, lineW - ctx.measureText(popped.text).width);
      }
      const maxFs = lineSegs.reduce((m, s) => Math.max(m, s.fontSize), baseFontSize);
      wrappedLines.push({
        segments: lineSegs,
        width: lineW,
        maxFontSize: maxFs,
        lineHeightPx: maxFs * lineHeightMul,
        isFirstLineOfPara: firstLine,
        marker: firstLine ? marker : '',
        indentPx,
        paragraphIndex: pIdx,
      });
      firstLine = false;
      lineSegs = [];
      lineW = 0;
    };

    for (const tok of tokens) {
      ctx.font = buildCanvasFont(el.fontFamily, tok.fontSize, tok.bold ? 700 : 400, tok.italic);
      const tokW = ctx.measureText(tok.text).width;
      const isSpace = /^\s+$/.test(tok.text);

      if (!isSpace && lineW > 0 && lineW + tokW > maxW) {
        pushLine();
      }
      if (lineSegs.length === 0 && isSpace) {
        continue;
      }
      const prevSeg = lineSegs[lineSegs.length - 1];
      if (prevSeg && sameRichSegStyle(prevSeg, tok)) {
        prevSeg.text += tok.text;
      } else {
        lineSegs.push({ ...tok });
      }
      lineW += tokW;
    }
    pushLine();
  });

  const totalHeight =
    wrappedLines.reduce((sum, l) => sum + l.lineHeightPx, 0) +
    Math.max(0, paragraphs.length - 1) * paraGap;

  let cursorY =
    el.verticalAlign === 'middle'
      ? Math.max(0, (el.height - totalHeight) / 2)
      : el.verticalAlign === 'bottom'
        ? Math.max(0, el.height - totalHeight)
        : 0;

  if (el.bgFill && !el.pillHighlight) {
    ctx.fillStyle = el.bgFill;
    ctx.fillRect(0, 0, el.width, Math.min(el.height, totalHeight + 8));
  }

  let lastParaIdx = 0;
  for (const line of wrappedLines) {
    if (line.paragraphIndex > lastParaIdx) {
      cursorY += paraGap;
      lastParaIdx = line.paragraphIndex;
    }
    const lineX =
      el.align === 'center'
        ? line.indentPx + Math.max(0, (el.width - line.indentPx - line.width) / 2)
        : el.align === 'right'
          ? Math.max(line.indentPx, el.width - line.width)
          : line.indentPx;

    if (el.pillHighlight && line.width > 0) {
      ctx.save();
      ctx.fillStyle = el.bgFill || 'rgba(255, 240, 188, 0.92)';
      drawRoundedRect(ctx, Math.max(0, lineX - 8), cursorY - 2, line.width + 16, line.maxFontSize * 1.18 + 4, 8);
      ctx.fill();
      ctx.restore();
    }

    if (line.isFirstLineOfPara && line.marker) {
      ctx.save();
      ctx.font = buildCanvasFont(el.fontFamily, baseFontSize, baseBold ? 700 : 400, false);
      ctx.fillStyle = baseColor;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(line.marker, Math.max(16, lineX - 8), cursorY);
      ctx.restore();
    }

    let x = lineX;
    for (const seg of line.segments) {
      ctx.save();
      ctx.font = buildCanvasFont(el.fontFamily, seg.fontSize, seg.bold ? 700 : 400, seg.italic);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const segW = ctx.measureText(seg.text).width;
      const segY = cursorY + (line.maxFontSize - seg.fontSize) * 0.85;

      if (seg.bgFill) {
        ctx.save();
        ctx.fillStyle = seg.bgFill;
        drawRoundedRect(ctx, x - 2, segY - 1, segW + 4, seg.fontSize * 1.16 + 2, el.pillHighlight ? 7 : 4);
        ctx.fill();
        ctx.restore();
      }

      applyTextEffectStyles(ctx, el, seg.color);

      if (el.textEffects?.echo) {
        ctx.save();
        ctx.globalAlpha *= 0.25;
        ctx.fillText(seg.text, x + 5, segY + 5);
        ctx.restore();
      }
      if (el.textEffects?.hollow) {
        ctx.lineWidth = Math.max(2, seg.fontSize * 0.04);
        ctx.strokeStyle = seg.color;
        ctx.strokeText(seg.text, x, segY);
      } else {
        if (el.textEffects?.outlineWidth) {
          ctx.lineWidth = el.textEffects.outlineWidth * 2;
          ctx.strokeStyle = el.textEffects.outlineColor || '#181a1f';
          ctx.strokeText(seg.text, x, segY);
        }
        ctx.fillText(seg.text, x, segY);
      }

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      if (seg.underline || (seg.link && seg.underline !== false)) {
        ctx.beginPath();
        ctx.strokeStyle = seg.color;
        ctx.lineWidth = Math.max(1.25, seg.fontSize * 0.055);
        ctx.moveTo(x, segY + seg.fontSize * 1.02);
        ctx.lineTo(x + segW, segY + seg.fontSize * 1.02);
        ctx.stroke();
      }
      if (seg.strikethrough) {
        ctx.beginPath();
        ctx.strokeStyle = seg.color;
        ctx.lineWidth = Math.max(1.5, seg.fontSize * 0.06);
        ctx.moveTo(x, segY + seg.fontSize * 0.52);
        ctx.lineTo(x + segW, segY + seg.fontSize * 0.52);
        ctx.stroke();
      }

      ctx.restore();
      x += segW;
    }

    cursorY += line.lineHeightPx;
  }
}

function renderWrappedText(
  ctx: CanvasRenderingContext2D,
  el: DeckCanvasElement,
  text: string
) {
  if (el.richSpans && el.richSpans.length > 0) {
    renderRichSpansText(ctx, el, normalizeRichSpans(el.richSpans, text));
    return;
  }

  const baseFontSize = el.fontSize || 32;
  const lhMul = el.lineHeight ?? 1.15;
  const fontSize = el.autoFitText
    ? computeAutoFitFontSize(text, el.width, el.height, baseFontSize, lhMul).fontSize
    : baseFontSize;
  const weight = el.fontWeight || 400;
  ctx.font = buildCanvasFont(el.fontFamily, fontSize, weight, Boolean(el.italic));
  ctx.textBaseline = 'top';
  ctx.textAlign = el.align || 'left';
  const lh = fontSize * lhMul;
  const paraGap = Math.max(0, el.paragraphSpacing ?? 0);
  const raw = el.textEffects?.uppercase ? text.toUpperCase() : text;
  const paragraphs = raw.split('\n');
  const lines: { text: string; paraIdx: number }[] = [];

  paragraphs.forEach((para, paraIdx) => {
    if (!para.trim()) {
      lines.push({ text: '', paraIdx });
      return;
    }
    const words = para.split(' ');
    let line = words[0] || '';
    for (let i = 1; i < words.length; i++) {
      const test = `${line} ${words[i]}`;
      if (ctx.measureText(test).width > el.width && line) {
        lines.push({ text: line, paraIdx });
        line = words[i];
      } else {
        line = test;
      }
    }
    lines.push({ text: line, paraIdx });
  });

  const totalH = lines.length * lh + Math.max(0, paragraphs.length - 1) * paraGap;
  const offsetY =
    el.verticalAlign === 'middle'
      ? Math.max(0, (el.height - totalH) / 2)
      : el.verticalAlign === 'bottom'
        ? Math.max(0, el.height - totalH)
        : 0;

  const startX = el.align === 'center' ? el.width / 2 : el.align === 'right' ? el.width : 0;
  if (el.bgFill && !el.pillHighlight) {
    ctx.fillStyle = el.bgFill;
    ctx.fillRect(0, 0, el.width, Math.min(el.height, totalH + 8));
  }

  let y = offsetY;
  let prevPara = 0;
  lines.forEach(({ text: ln, paraIdx }) => {
    if (paraIdx > prevPara) {
      y += paraGap;
      prevPara = paraIdx;
    }

    const lineW = ctx.measureText(ln).width;
    const lx = el.align === 'center' ? startX - lineW / 2 : el.align === 'right' ? startX - lineW : startX;

    if (el.pillHighlight && ln.trim()) {
      ctx.save();
      ctx.fillStyle = el.bgFill || 'rgba(255, 240, 188, 0.92)';
      drawRoundedRect(ctx, Math.max(0, lx - 8), y - 2, lineW + 16, fontSize * 1.18 + 4, 8);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    applyTextEffectStyles(ctx, el, el.color || '#181a1f');
    if (el.textEffects?.echo) {
      ctx.save();
      ctx.globalAlpha *= 0.25;
      ctx.fillText(ln, startX + 5, y + 5);
      ctx.restore();
    }
    if (el.textEffects?.hollow) {
      ctx.lineWidth = Math.max(2, fontSize * 0.04);
      ctx.strokeStyle = el.color || '#181a1f';
      ctx.strokeText(ln, startX, y);
    } else {
      if (el.textEffects?.outlineWidth) {
        ctx.lineWidth = el.textEffects.outlineWidth * 2;
        ctx.strokeStyle = el.textEffects.outlineColor || '#181a1f';
        ctx.strokeText(ln, startX, y);
      }
      ctx.fillText(ln, startX, y);
    }
    ctx.restore();

    if (el.underline) {
      ctx.beginPath();
      ctx.strokeStyle = el.color || '#181a1f';
      ctx.lineWidth = Math.max(1.25, fontSize * 0.055);
      ctx.moveTo(lx, y + fontSize * 1.02);
      ctx.lineTo(lx + lineW, y + fontSize * 1.02);
      ctx.stroke();
    }
    if (el.strikethrough) {
      ctx.beginPath();
      ctx.strokeStyle = el.color || '#181a1f';
      ctx.lineWidth = Math.max(1.5, fontSize * 0.06);
      ctx.moveTo(lx, y + fontSize * 0.52);
      ctx.lineTo(lx + lineW, y + fontSize * 0.52);
      ctx.stroke();
    }
    y += lh;
  });
}

export async function preloadSlideImages(slide: DeckSlide): Promise<Map<string, HTMLImageElement>> {
  const map = new Map<string, HTMLImageElement>();
  const tasks = (slide.elements || []).map(async (el) => {
    if (el.kind === 'image' && el.src) {
      const img = await loadDeckImage(el.src);
      if (img) map.set(el.id, img);
    } else if (el.kind === 'qr') {
      const svg = buildQrSvgString(el.qrValue || 'https://calque.app', { fg: el.color || '#181a1f', bg: el.fill || '#ffffff' });
      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      const img = await loadDeckImage(dataUrl);
      if (img) map.set(el.id, img);
    }
  });
  await Promise.all(tasks);
  return map;
}

export interface PageOverlayInfo {
  index: number;
  total: number;
  footerText?: string;
  showPageNumbers?: boolean;
  showFooterBar?: boolean;
}

function drawSlideBackground(
  ctx: CanvasRenderingContext2D,
  slide: DeckSlide,
  width: number,
  height: number
) {
  if (slide.backgroundGradient) {
    const rad = (slide.backgroundGradient.angle * Math.PI) / 180;
    const x1 = width / 2 - Math.cos(rad) * width * 0.5;
    const y1 = height / 2 - Math.sin(rad) * height * 0.5;
    const x2 = width / 2 + Math.cos(rad) * width * 0.5;
    const y2 = height / 2 + Math.sin(rad) * height * 0.5;
    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, slide.backgroundGradient.from);
    grad.addColorStop(1, slide.backgroundGradient.to);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = getSlideBgColor(slide);
  }
  ctx.fillRect(0, 0, width, height);
}

function evaluateElementMotionWithCurve(
  el: DeckCanvasElement,
  dur: number,
  timeSec: number,
  applyMotion: boolean
) {
  if (!applyMotion) {
    return {
      visible: true,
      offsetX: 0,
      offsetY: 0,
      scale: 1,
      rotationDeg: 0,
      opacity: (el.opacity ?? 100) / 100,
      blurPx: 0,
    };
  }
  const base = evaluateElementMotionAtTime(el, dur, timeSec);
  if (!base.visible || !el.motionCurve?.points?.length) {
    return base;
  }
  const start = el.animation?.startSec ?? 0;
  const end = el.animation?.endSec ?? dur;
  const span = Math.max(0.25, end - start);
  const t = Math.max(0, Math.min(1, (timeSec - start) / span));
  const curve = evaluateMotionCurveAtProgress(el.motionCurve, t);
  return {
    ...base,
    offsetX: base.offsetX + curve.dx,
    offsetY: base.offsetY + curve.dy,
    rotationDeg: base.rotationDeg + curve.angleDeg,
  };
}

function drawCanvasElement(
  ctx: CanvasRenderingContext2D,
  el: DeckCanvasElement,
  motion: ReturnType<typeof evaluateElementMotionWithCurve>,
  imgMap: Map<string, HTMLImageElement>
) {
  if (!motion.visible || motion.opacity <= 0.005) return;

  ctx.save();
  ctx.globalAlpha = ctx.globalAlpha * motion.opacity;
  if (el.blendMode && el.blendMode !== 'normal') {
    ctx.globalCompositeOperation = el.blendMode as GlobalCompositeOperation;
  }
  const cx = el.x + el.width / 2 + motion.offsetX;
  const cy = el.y + el.height / 2 + motion.offsetY;
  ctx.translate(cx, cy);
  const rot = ((el.rotation || 0) + motion.rotationDeg) * (Math.PI / 180);
  if (rot !== 0) ctx.rotate(rot);
  if (motion.scale !== 1) ctx.scale(motion.scale, motion.scale);
  ctx.translate(-el.width / 2, -el.height / 2);

  const filterParts: string[] = [];
  if (el.kind === 'image' && el.filters) {
    const f = compileDeckImageFilter(el.filters);
    if (f !== 'none') filterParts.push(f);
  }
  if (motion.blurPx > 0.2) filterParts.push(`blur(${motion.blurPx.toFixed(1)}px)`);
  if (filterParts.length > 0 && 'filter' in ctx) {
    ctx.filter = filterParts.join(' ');
  }

  if (el.kind === 'text') {
    renderWrappedText(ctx, el, el.text || '');
  } else if (el.kind === 'shape') {
    if (el.shadow) {
      ctx.shadowColor = 'rgba(20,24,31,0.2)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 10;
    }
    if (el.gradient) {
      const g = ctx.createLinearGradient(0, 0, el.width, el.height);
      g.addColorStop(0, el.gradient.from);
      g.addColorStop(1, el.gradient.to);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = el.fill || '#e8ecfb';
    }
    if (el.shapeType === 'circle') {
      ctx.beginPath();
      ctx.ellipse(el.width / 2, el.height / 2, el.width / 2, el.height / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (el.shapeType === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(el.width / 2, 0);
      ctx.lineTo(el.width, el.height);
      ctx.lineTo(0, el.height);
      ctx.closePath();
      ctx.fill();
    } else if (el.shapeType === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(el.width / 2, 0);
      ctx.lineTo(el.width, el.height / 2);
      ctx.lineTo(el.width / 2, el.height);
      ctx.lineTo(0, el.height / 2);
      ctx.closePath();
      ctx.fill();
    } else if (el.shapeType === 'star') {
      const scx = el.width / 2;
      const scy = el.height / 2;
      const outerR = Math.min(el.width, el.height) / 2;
      const innerR = outerR * 0.44;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = scx + Math.cos(a) * r;
        const py = scy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else if (el.shapeType === 'arch') {
      const r = el.width / 2;
      ctx.beginPath();
      ctx.moveTo(0, el.height);
      ctx.lineTo(0, r);
      ctx.arc(r, r, r, Math.PI, 0, false);
      ctx.lineTo(el.width, el.height);
      ctx.closePath();
      ctx.fill();
    } else if (el.shapeType === 'badge') {
      const bcx = el.width / 2;
      const bcy = el.height / 2;
      const outerR = Math.min(el.width, el.height) / 2;
      const innerR = outerR * 0.8;
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (i * Math.PI) / 12;
        const px = bcx + Math.cos(a) * r;
        const py = bcy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else if (el.shapeType === 'bubble') {
      const tailH = Math.min(18, el.height * 0.16);
      drawRoundedRect(ctx, 0, 0, el.width, el.height - tailH, el.borderRadius ?? 18);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(el.width * 0.2, el.height - tailH);
      ctx.lineTo(el.width * 0.12, el.height);
      ctx.lineTo(el.width * 0.34, el.height - tailH);
      ctx.closePath();
      ctx.fill();
    } else if (el.shapeType === 'line' || el.shapeType === 'arrow' || el.shapeType === 'divider') {
      ctx.strokeStyle = el.stroke || el.fill || '#181a1f';
      ctx.lineWidth = el.shapeType === 'divider' ? Math.max(1, el.strokeWidth || 2) : Math.max(2, el.strokeWidth || 4);
      if (el.strokeDash === 'dashed') ctx.setLineDash([10, 8]);
      else if (el.strokeDash === 'dotted') ctx.setLineDash([2, 6]);
      ctx.beginPath();
      ctx.moveTo(0, el.height / 2);
      ctx.lineTo(el.shapeType === 'arrow' ? Math.max(0, el.width - 14) : el.width, el.height / 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (el.shapeType === 'arrow') {
        ctx.fillStyle = el.stroke || el.fill || '#181a1f';
        ctx.beginPath();
        ctx.moveTo(el.width, el.height / 2);
        ctx.lineTo(el.width - 16, el.height / 2 - 8);
        ctx.lineTo(el.width - 16, el.height / 2 + 8);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      drawRoundedRect(ctx, 0, 0, el.width, el.height, el.shapeType === 'pill' ? el.height / 2 : el.borderRadius ?? 12);
      ctx.fill();
      if (el.strokeWidth && el.strokeWidth > 0 && el.stroke) {
        ctx.strokeStyle = el.stroke;
        ctx.lineWidth = el.strokeWidth;
        if (el.strokeDash === 'dashed') ctx.setLineDash([10, 8]);
        else if (el.strokeDash === 'dotted') ctx.setLineDash([2, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    if (el.label) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = el.color || '#181a1f';
      ctx.font = `500 ${el.fontSize || 20}px 'DM Sans', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.label, el.width / 2, el.height / 2);
    }
  } else if (el.kind === 'image') {
    const img = imgMap.get(el.id);
    if (img) {
      ctx.save();
      applyMaskClip(ctx, el, el.width, el.height);
      if (el.flipX) { ctx.translate(el.width, 0); ctx.scale(-1, 1); }
      const ratioImg = img.naturalWidth / Math.max(1, img.naturalHeight);
      const ratioBox = el.width / Math.max(1, el.height);
      let dx = 0; let dy = 0; let dw = el.width; let dh = el.height;
      if ((el.objectFit || 'contain') === 'contain') {
        if (ratioImg > ratioBox) { dh = el.width / ratioImg; dy = (el.height - dh) / 2; }
        else { dw = el.height * ratioImg; dx = (el.width - dw) / 2; }
      } else {
        if (ratioImg > ratioBox) { dw = el.height * ratioImg; dx = (el.width - dw) / 2; }
        else { dh = el.width / ratioImg; dy = (el.height - dh) / 2; }
      }
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
    }
  } else if (el.kind === 'qr') {
    drawRoundedRect(ctx, 0, 0, el.width, el.height, el.borderRadius ?? 12);
    ctx.fillStyle = el.fill || '#ffffff';
    ctx.fill();
    const img = imgMap.get(el.id);
    if (img) ctx.drawImage(img, 10, 10, el.width - 20, el.height - 20);
  } else if (el.kind === 'link') {
    drawRoundedRect(ctx, 0, 0, el.width, el.height, el.borderRadius ?? el.height / 2);
    ctx.fillStyle = el.fill || '#181a1f';
    ctx.fill();
    ctx.fillStyle = el.color || '#ffffff';
    ctx.font = `500 ${el.fontSize || 18}px 'DM Sans', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.text || 'Open link', el.width / 2, el.height / 2);
  }

  ctx.restore();
}

function drawSlideScene(
  ctx: CanvasRenderingContext2D,
  effectiveSlide: DeckSlide,
  width: number,
  height: number,
  timeSec: number,
  applyMotion: boolean,
  imgMap: Map<string, HTMLImageElement>,
  pageInfo?: PageOverlayInfo
) {
  drawSlideBackground(ctx, effectiveSlide, width, height);

  const dur = effectiveSlide.sceneDurationSec || 5;
  const elements = [...(effectiveSlide.elements || [])]
    .filter((el) => !el.hidden)
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

  for (const el of elements) {
    const motion = evaluateElementMotionWithCurve(el, dur, timeSec, applyMotion);
    drawCanvasElement(ctx, el, motion, imgMap);
  }

  if (pageInfo && (pageInfo.showFooterBar || pageInfo.showPageNumbers)) {
    const padX = Math.round(width * 0.05);
    const yPos = height - Math.round(height * 0.032);
    ctx.save();
    ctx.font = `500 ${Math.max(12, Math.round(Math.min(width, height) * 0.019))}px 'DM Sans', sans-serif`;
    ctx.fillStyle = effectiveSlide.surface === 'ink' && !effectiveSlide.backgroundColor ? 'rgba(255,255,255,0.65)' : 'rgba(24,26,31,0.52)';
    ctx.textBaseline = 'bottom';
    if (pageInfo.showFooterBar && pageInfo.footerText) {
      ctx.textAlign = 'left';
      ctx.fillText(pageInfo.footerText, padX, yPos);
    }
    if (pageInfo.showPageNumbers) {
      ctx.textAlign = 'right';
      ctx.fillText(`${String(pageInfo.index + 1).padStart(2, '0')} / ${String(pageInfo.total).padStart(2, '0')}`, width - padX, yPos);
    }
    ctx.restore();
  }
}

export async function renderSlideToCanvas(
  ctx: CanvasRenderingContext2D,
  slide: DeckSlide,
  width: number,
  height: number,
  timeSec = 2,
  applyMotion = false,
  preloaded?: Map<string, HTMLImageElement>,
  pageInfo?: PageOverlayInfo,
  deckState?: Pick<DeckState, 'masterSlides'>
): Promise<void> {
  const effectiveSlide = resolveEffectiveSlide(slide, deckState);
  const imgMap = preloaded || (await preloadSlideImages(effectiveSlide));
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  drawSlideScene(ctx, effectiveSlide, width, height, timeSec, applyMotion, imgMap, pageInfo);
  ctx.restore();
}

export async function renderSlideTransitionToCanvas(
  ctx: CanvasRenderingContext2D,
  fromSlide: DeckSlide,
  toSlide: DeckSlide,
  width: number,
  height: number,
  progress: number,
  preloadedFrom?: Map<string, HTMLImageElement>,
  preloadedTo?: Map<string, HTMLImageElement>,
  deckState?: Pick<DeckState, 'masterSlides'>,
  fromTimeSec?: number,
  toTimeSec = 0
): Promise<void> {
  const effFrom = resolveEffectiveSlide(fromSlide, deckState);
  const effTo = resolveEffectiveSlide(toSlide, deckState);
  const fromMap = preloadedFrom || (await preloadSlideImages(effFrom));
  const toMap = preloadedTo || (await preloadSlideImages(effTo));
  const t = Math.max(0, Math.min(1, progress));
  const eased = t * t * (3 - 2 * t);
  const transition = toSlide.transition || 'fade';
  const fromDur = effFrom.sceneDurationSec || 5;
  const fromT = fromTimeSec ?? fromDur;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  if (transition === 'match-move') {
    drawSlideBackground(ctx, effFrom, width, height);
    ctx.save();
    ctx.globalAlpha = eased;
    drawSlideBackground(ctx, effTo, width, height);
    ctx.restore();

    const { pairs, unmatchedFrom, unmatchedTo } = computeMatchMovePairs(effFrom, effTo);
    const mergedMap = new Map<string, HTMLImageElement>([...fromMap, ...toMap]);

    interface RenderItem {
      el: DeckCanvasElement;
      alphaScale: number;
    }
    const items: RenderItem[] = [
      ...unmatchedFrom.map((el) => ({ el, alphaScale: 1 - eased })),
      ...pairs.map(({ fromEl, toEl }) => ({
        el: interpolateMatchMoveElement(fromEl, toEl, t),
        alphaScale: 1,
      })),
      ...unmatchedTo.map((el) => ({ el, alphaScale: eased })),
    ].sort((a, b) => (a.el.zIndex ?? 0) - (b.el.zIndex ?? 0));

    for (const item of items) {
      if (item.alphaScale <= 0.005) continue;
      ctx.save();
      ctx.globalAlpha = item.alphaScale;
      drawCanvasElement(
        ctx,
        item.el,
        {
          visible: true,
          offsetX: 0,
          offsetY: 0,
          scale: 1,
          rotationDeg: 0,
          opacity: (item.el.opacity ?? 100) / 100,
          blurPx: 0,
        },
        mergedMap
      );
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  if (transition === 'slide') {
    drawSlideScene(ctx, effFrom, width, height, fromT, false, fromMap);
    ctx.save();
    ctx.translate((1 - eased) * width, 0);
    drawSlideScene(ctx, effTo, width, height, toTimeSec, false, toMap);
    ctx.restore();
  } else if (transition === 'push') {
    ctx.save();
    ctx.translate(-eased * width, 0);
    drawSlideScene(ctx, effFrom, width, height, fromT, false, fromMap);
    ctx.restore();
    ctx.save();
    ctx.translate((1 - eased) * width, 0);
    drawSlideScene(ctx, effTo, width, height, toTimeSec, false, toMap);
    ctx.restore();
  } else if (transition === 'scale') {
    drawSlideScene(ctx, effFrom, width, height, fromT, false, fromMap);
    ctx.save();
    ctx.globalAlpha = eased;
    const sc = 0.92 + 0.08 * eased;
    ctx.translate(width / 2, height / 2);
    ctx.scale(sc, sc);
    ctx.translate(-width / 2, -height / 2);
    drawSlideScene(ctx, effTo, width, height, toTimeSec, false, toMap);
    ctx.restore();
  } else {
    drawSlideScene(ctx, effFrom, width, height, fromT, false, fromMap);
    ctx.save();
    ctx.globalAlpha = eased;
    drawSlideScene(ctx, effTo, width, height, toTimeSec, false, toMap);
    ctx.restore();
  }

  ctx.restore();
}

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportSlideAsSvgString(state: DeckState, slide: DeckSlide): string {
  const effectiveSlide = resolveEffectiveSlide(slide, state);
  const { width, height } = getDeckCanvasSize(state);
  const defs: string[] = [];
  const parts: string[] = [];

  if (effectiveSlide.backgroundGradient) {
    const g = effectiveSlide.backgroundGradient;
    defs.push(
      `<linearGradient id="bg-grad" gradientTransform="rotate(${g.angle} 0.5 0.5)"><stop offset="0%" stop-color="${escapeXml(g.from)}"/><stop offset="100%" stop-color="${escapeXml(g.to)}"/></linearGradient>`
    );
    parts.push(`<rect width="${width}" height="${height}" fill="url(#bg-grad)"/>`);
  } else {
    parts.push(`<rect width="${width}" height="${height}" fill="${escapeXml(getSlideBgColor(effectiveSlide))}"/>`);
  }

  const elements = [...(effectiveSlide.elements || [])]
    .filter((el) => !el.hidden)
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

  for (const el of elements) {
    const opacity = Math.max(0, Math.min(1, (el.opacity ?? 100) / 100));
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    const transform = el.rotation ? ` transform="rotate(${el.rotation} ${cx} ${cy})"` : '';
    const opAttr = opacity < 1 ? ` opacity="${opacity.toFixed(3)}"` : '';

    if (el.kind === 'text') {
      const fontSize = el.fontSize || 32;
      const weight = el.fontWeight || 400;
      const family = el.fontFamily === 'Instrument Serif' ? 'Instrument Serif, Georgia, serif' : `${el.fontFamily || 'DM Sans'}, sans-serif`;
      const anchor = el.align === 'center' ? 'middle' : el.align === 'right' ? 'end' : 'start';
      const tx = el.align === 'center' ? el.x + el.width / 2 : el.align === 'right' ? el.x + el.width : el.x;
      const lh = fontSize * (el.lineHeight ?? 1.15);

      if (el.richSpans && el.richSpans.length > 0) {
        const spans = normalizeRichSpans(el.richSpans, el.text);
        const paraRuns: DeckRichTextSpan[][] = [[]];
        for (const s of spans) {
          const textVal = el.textEffects?.uppercase ? s.text.toUpperCase() : s.text;
          textVal.split(/\r?\n/).forEach((part, idx) => {
            if (idx > 0) paraRuns.push([]);
            if (part.length > 0) paraRuns[paraRuns.length - 1].push({ ...s, text: part });
          });
        }
        const tspansXml = paraRuns
          .map((runs, pIdx) => {
            const dyAttr = pIdx === 0 ? '' : ` dy="${lh}"`;
            if (runs.length === 0) return `<tspan x="${tx}"${dyAttr}> </tspan>`;
            return runs
              .map((r, rIdx) => {
                const xAttr = rIdx === 0 ? ` x="${tx}"${dyAttr}` : '';
                const rWeight = r.bold !== undefined ? (r.bold ? 700 : 400) : weight;
                const rStyle = (r.italic ?? el.italic) ? 'italic' : 'normal';
                const rColor = escapeXml(r.color || el.color || '#181a1f');
                const rFs = r.fontSize ? ` font-size="${r.fontSize}"` : '';
                const decos: string[] = [];
                if (r.underline ?? el.underline) decos.push('underline');
                if (r.strikethrough ?? el.strikethrough) decos.push('line-through');
                const decoAttr = decos.length ? ` text-decoration="${decos.join(' ')}"` : '';
                return `<tspan${xAttr} font-weight="${rWeight}" font-style="${rStyle}" fill="${rColor}"${rFs}${decoAttr}>${escapeXml(r.text)}</tspan>`;
              })
              .join('');
          })
          .join('');
        parts.push(
          `<text x="${tx}" y="${el.y + fontSize}" font-family="${escapeXml(family)}" font-size="${fontSize}" font-weight="${weight}" fill="${escapeXml(el.color || '#181a1f')}" text-anchor="${anchor}"${opAttr}${transform}>${tspansXml}</text>`
        );
      } else {
        const raw = el.textEffects?.uppercase ? (el.text || '').toUpperCase() : (el.text || '');
        const lines = raw.split('\n');
        parts.push(
          `<text x="${tx}" y="${el.y + fontSize}" font-family="${escapeXml(family)}" font-size="${fontSize}" font-weight="${weight}" font-style="${el.italic ? 'italic' : 'normal'}" fill="${escapeXml(el.color || '#181a1f')}" text-anchor="${anchor}"${opAttr}${transform}>` +
            lines.map((ln, idx) => `<tspan x="${tx}" dy="${idx === 0 ? 0 : lh}">${escapeXml(ln || ' ')}</tspan>`).join('') +
          `</text>`
        );
      }
    } else if (el.kind === 'shape') {
      let fillVal = escapeXml(el.fill || '#e8ecfb');
      if (el.gradient) {
        const gid = `sg_${escapeXml(el.id)}`;
        defs.push(`<linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${escapeXml(el.gradient.from)}"/><stop offset="100%" stop-color="${escapeXml(el.gradient.to)}"/></linearGradient>`);
        fillVal = `url(#${gid})`;
      }
      if (el.shapeType === 'circle') {
        parts.push(`<ellipse cx="${cx}" cy="${cy}" rx="${el.width / 2}" ry="${el.height / 2}" fill="${fillVal}"${opAttr}${transform}/>`);
      } else if (el.shapeType === 'line' || el.shapeType === 'arrow' || el.shapeType === 'divider') {
        parts.push(`<line x1="${el.x}" y1="${cy}" x2="${el.x + el.width}" y2="${cy}" stroke="${escapeXml(el.stroke || el.fill || '#181a1f')}" stroke-width="${Math.max(1, el.strokeWidth || 3)}"${opAttr}${transform}/>`);
      } else if (el.shapeType === 'diamond') {
        parts.push(`<polygon points="${cx},${el.y} ${el.x + el.width},${cy} ${cx},${el.y + el.height} ${el.x},${cy}" fill="${fillVal}"${opAttr}${transform}/>`);
      } else {
        const rx = el.shapeType === 'pill' ? el.height / 2 : el.borderRadius ?? 12;
        parts.push(`<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${rx}" fill="${fillVal}"${opAttr}${transform}/>`);
      }
      if (el.label) {
        parts.push(`<text x="${cx}" y="${cy}" dominant-baseline="central" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="${el.fontSize || 20}" font-weight="500" fill="${escapeXml(el.color || '#181a1f')}"${opAttr}${transform}>${escapeXml(el.label)}</text>`);
      }
    } else if (el.kind === 'image' && el.src) {
      parts.push(`<image href="${escapeXml(el.src)}" x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" preserveAspectRatio="${(el.objectFit || 'contain') === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'}"${opAttr}${transform}/>`);
    } else if (el.kind === 'qr') {
      const qrSvg = buildQrSvgString(el.qrValue || 'https://calque.app', { fg: el.color || '#181a1f', bg: el.fill || '#ffffff' });
      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`;
      parts.push(`<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${el.borderRadius ?? 12}" fill="${escapeXml(el.fill || '#ffffff')}"${opAttr}${transform}/>`);
      parts.push(`<image href="${dataUrl}" x="${el.x + 10}" y="${el.y + 10}" width="${Math.max(16, el.width - 20)}" height="${Math.max(16, el.height - 20)}"${opAttr}${transform}/>`);
    } else if (el.kind === 'link') {
      parts.push(`<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${el.borderRadius ?? el.height / 2}" fill="${escapeXml(el.fill || '#181a1f')}"${opAttr}${transform}/>`);
      parts.push(`<text x="${cx}" y="${cy}" dominant-baseline="central" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="${el.fontSize || 18}" font-weight="500" fill="${escapeXml(el.color || '#ffffff')}"${opAttr}${transform}>${escapeXml(el.text || 'Open link')}</text>`);
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${parts.join('')}</svg>`;
}

export async function exportSlideAsImageBlob(
  state: DeckState,
  slide: DeckSlide,
  format: 'png' | 'jpeg' = 'png',
  scale = 2
): Promise<Blob> {
  const { width, height } = getDeckCanvasSize(state);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.scale(scale, scale);
  await renderSlideToCanvas(ctx, slide, width, height, 2, false, undefined, undefined, state);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Failed to encode image.'))),
      format === 'jpeg' ? 'image/jpeg' : 'image/png',
      format === 'jpeg' ? 0.92 : 1
    );
  });
}

function buildPdfFromJpegPages(
  pages: { bytes: Uint8Array; pxW: number; pxH: number }[],
  ptW: number,
  ptH: number
): Blob {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteLen = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    byteLen += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    byteLen += b.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  const objCount = 2 + pages.length * 3; // Catalog, Pages, then (Page, Img, Content) per page
  const kidRefs: string[] = [];
  for (let i = 0; i < pages.length; i++) kidRefs.push(`${3 + i * 3} 0 R`);

  offsets.push(byteLen);
  pushStr(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  offsets.push(byteLen);
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [ ${kidRefs.join(' ')} ] /Count ${pages.length} >>\nendobj\n`);

  pages.forEach((p, i) => {
    const pageId = 3 + i * 3;
    const imgId = pageId + 1;
    const contentId = pageId + 2;
    const drawCmd = `q\n${ptW.toFixed(2)} 0 0 ${ptH.toFixed(2)} 0 0 cm\n/Im${i} Do\nQ\n`;
    const drawBytes = enc.encode(drawCmd);

    offsets.push(byteLen);
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW.toFixed(2)} ${ptH.toFixed(2)}] /Resources << /XObject << /Im${i} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    offsets.push(byteLen);
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.pxW} /Height ${p.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`
    );
    pushBytes(p.bytes);
    pushStr(`\nendstream\nendobj\n`);

    offsets.push(byteLen);
    pushStr(`${contentId} 0 obj\n<< /Length ${drawBytes.length} >>\nstream\n`);
    pushBytes(drawBytes);
    pushStr(`\nendstream\nendobj\n`);
  });

  const xrefOffset = byteLen;
  pushStr(`xref\n0 ${objCount + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= objCount; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${objCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const merged = new Uint8Array(byteLen);
  let pos = 0;
  for (const c of chunks) {
    merged.set(c, pos);
    pos += c.length;
  }
  return new Blob([merged], { type: 'application/pdf' });
}

/**
 * Pixel-accurate multi-page visual PDF exporter rendering the real free-canvas
 * scene graph (posters, reels, social squares, and 16:9 decks).
 */
export async function exportDeckAsVisualPdfBlob(
  state: DeckState,
  onProgress?: (pct: number) => void,
  scale = 1.5
): Promise<Blob> {
  const { width, height } = getDeckCanvasSize(state);
  const slides = state.slides.filter((s) => !s.hidden);
  const pages: { bytes: Uint8Array; pxW: number; pxH: number }[] = [];

  for (let i = 0; i < slides.length; i++) {
    const canvas = document.createElement('canvas');
    const pxW = Math.round(width * scale);
    const pxH = Math.round(height * scale);
    canvas.width = pxW;
    canvas.height = pxH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.scale(scale, scale);
    await renderSlideToCanvas(ctx, slides[i], width, height, 2, false, undefined, {
      index: i,
      total: slides.length,
      footerText: state.brandKit?.footerText,
      showPageNumbers: state.showPageNumbers,
      showFooterBar: state.showFooterBar,
    }, state);
    const jpegBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode PDF page.'))),
        'image/jpeg',
        0.92
      );
    });
    const bytes = new Uint8Array(await jpegBlob.arrayBuffer());
    pages.push({ bytes, pxW, pxH });
    onProgress?.(Math.round(((i + 1) / Math.max(1, slides.length)) * 100));
  }

  // Convert px at 96dpi -> PDF pt (72pt/in)
  const ptW = (width * 72) / 96;
  const ptH = (height * 72) / 96;
  return buildPdfFromJpegPages(pages, ptW, ptH);
}

export async function exportDeckAsWebmVideo(
  state: DeckState,
  onProgress?: (pct: number) => void,
  fps = 30
): Promise<Blob> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video recording (MediaRecorder) is not supported in this browser.');
  }
  const { width, height } = getDeckCanvasSize(state);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const slides = state.slides.filter((s) => !s.hidden);
  const preloadedBySlide = new Map<string, Map<string, HTMLImageElement>>();
  for (const s of slides) {
    preloadedBySlide.set(s.id, await preloadSlideImages(resolveEffectiveSlide(s, state)));
  }

  const stream = canvas.captureStream(fps);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_500_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };

  const totalSec = slides.reduce((sum, s) => sum + Math.max(1.5, s.sceneDurationSec || 4), 0);
  const totalFrames = Math.max(1, Math.ceil(totalSec * fps));
  let frameCount = 0;

  return new Promise<Blob>((resolve, reject) => {
    recorder.onerror = () => reject(new Error('Video recording failed.'));
    recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
    recorder.start();

    let sIdx = 0;
    let sceneElapsed = 0;
    const stepMs = 1000 / fps;
    let nextFrameAt = performance.now();

    const tick = async () => {
      if (sIdx >= slides.length) {
        recorder.stop();
        onProgress?.(100);
        return;
      }
      const sl = slides[sIdx];
      const dur = Math.max(1.5, sl.sceneDurationSec || 4);
      const transDur = sIdx > 0 && (sl.transition as string) !== 'none'
        ? Math.max(0.15, Math.min(dur * 0.45, sl.transitionDurationSec || 0.45))
        : 0;
      if (sIdx > 0 && transDur > 0 && sceneElapsed < transDur) {
        const prevSl = slides[sIdx - 1];
        await renderSlideTransitionToCanvas(
          ctx,
          prevSl,
          sl,
          width,
          height,
          sceneElapsed / transDur,
          preloadedBySlide.get(prevSl.id),
          preloadedBySlide.get(sl.id),
          state
        );
      } else {
        await renderSlideToCanvas(ctx, sl, width, height, sceneElapsed, true, preloadedBySlide.get(sl.id), undefined, state);
      }
      frameCount += 1;
      onProgress?.(Math.min(99, Math.round((frameCount / totalFrames) * 100)));
      sceneElapsed += 1 / fps;
      if (sceneElapsed >= dur) {
        sceneElapsed = 0;
        sIdx += 1;
      }
      nextFrameAt += stepMs;
      const waitMs = Math.max(0, nextFrameAt - performance.now());
      window.setTimeout(() => { void tick(); }, waitMs);
    };

    void tick();
  });
}
