import type { DeckSlide, DeckState } from './deckEngine';
import {
  type DeckCanvasElement,
  compileDeckImageFilter,
  evaluateElementMotionAtTime,
  getDeckCanvasSize,
  getSlideBgColor,
} from './deckCanvas';
import { buildQrSvgString } from './qrCodeSvg';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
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

function renderWrappedText(
  ctx: CanvasRenderingContext2D,
  el: DeckCanvasElement,
  text: string
) {
  const fontSize = el.fontSize || 32;
  const weight = el.fontWeight || 400;
  const style = el.italic ? 'italic ' : '';
  const family =
    el.fontFamily === 'Instrument Serif'
      ? "'Instrument Serif', Georgia, serif"
      : el.fontFamily === 'JetBrains Mono'
        ? "'JetBrains Mono', monospace"
        : `'${el.fontFamily || 'DM Sans'}', 'IBM Plex Sans', sans-serif`;
  ctx.font = `${style}${weight} ${fontSize}px ${family}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = el.align || 'left';
  const lh = fontSize * (el.lineHeight ?? 1.15);
  const raw = el.textEffects?.uppercase ? text.toUpperCase() : text;
  const paragraphs = raw.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para.trim()) { lines.push(''); continue; }
    const words = para.split(' ');
    let line = words[0] || '';
    for (let i = 1; i < words.length; i++) {
      const test = `${line} ${words[i]}`;
      if (ctx.measureText(test).width > el.width && line) {
        lines.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    lines.push(line);
  }

  const startX = el.align === 'center' ? el.width / 2 : el.align === 'right' ? el.width : 0;
  if (el.bgFill) {
    ctx.fillStyle = el.bgFill;
    ctx.fillRect(0, 0, el.width, Math.min(el.height, lines.length * lh + 8));
  }
  if (el.textEffects?.textGradient) {
    const g = ctx.createLinearGradient(0, 0, el.width, el.height);
    g.addColorStop(0, el.textEffects.textGradient.from);
    g.addColorStop(1, el.textEffects.textGradient.to);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = el.color || '#181a1f';
  }
  if (el.textEffects?.glow) {
    ctx.shadowColor = el.textEffects.glowColor || el.color || '#3b4be0';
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

  lines.forEach((ln, i) => {
    const y = i * lh;
    if (el.textEffects?.echo) {
      ctx.save();
      ctx.globalAlpha = 0.25;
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
    if (el.strikethrough) {
      const m = ctx.measureText(ln).width;
      const lx = el.align === 'center' ? startX - m / 2 : el.align === 'right' ? startX - m : startX;
      ctx.beginPath();
      ctx.strokeStyle = el.color || '#181a1f';
      ctx.lineWidth = Math.max(1.5, fontSize * 0.06);
      ctx.moveTo(lx, y + fontSize * 0.52);
      ctx.lineTo(lx + m, y + fontSize * 0.52);
      ctx.stroke();
    }
  });
}

async function preloadSlideImages(slide: DeckSlide): Promise<Map<string, HTMLImageElement>> {
  const map = new Map<string, HTMLImageElement>();
  const tasks = (slide.elements || []).map(async (el) => {
    if (el.kind === 'image' && el.src) {
      const img = await loadImage(el.src);
      if (img) map.set(el.id, img);
    } else if (el.kind === 'qr') {
      const svg = buildQrSvgString(el.qrValue || 'https://calque.app', { fg: el.color || '#181a1f', bg: el.fill || '#ffffff' });
      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      const img = await loadImage(dataUrl);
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

export async function renderSlideToCanvas(
  ctx: CanvasRenderingContext2D,
  slide: DeckSlide,
  width: number,
  height: number,
  timeSec = 2,
  applyMotion = false,
  preloaded?: Map<string, HTMLImageElement>,
  pageInfo?: PageOverlayInfo
): Promise<void> {
  const imgMap = preloaded || (await preloadSlideImages(slide));
  ctx.save();
  ctx.clearRect(0, 0, width, height);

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

  const dur = slide.sceneDurationSec || 5;
  const elements = [...(slide.elements || [])]
    .filter((el) => !el.hidden)
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

  for (const el of elements) {
    const motion = applyMotion
      ? evaluateElementMotionAtTime(el, dur, timeSec)
      : { visible: true, offsetX: 0, offsetY: 0, scale: 1, rotationDeg: 0, opacity: (el.opacity ?? 100) / 100, blurPx: 0 };
    if (!motion.visible || motion.opacity <= 0.005) continue;

    ctx.save();
    ctx.globalAlpha = motion.opacity;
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
        const cx = el.width / 2;
        const cy = el.height / 2;
        const outerR = Math.min(el.width, el.height) / 2;
        const innerR = outerR * 0.44;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? outerR : innerR;
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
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
        const cx = el.width / 2;
        const cy = el.height / 2;
        const outerR = Math.min(el.width, el.height) / 2;
        const innerR = outerR * 0.8;
        ctx.beginPath();
        for (let i = 0; i < 24; i++) {
          const r = i % 2 === 0 ? outerR : innerR;
          const a = (i * Math.PI) / 12;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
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
          ctx.stroke();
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

  // Optional Master Footer & Page Numbers overlay
  if (pageInfo && (pageInfo.showFooterBar || pageInfo.showPageNumbers)) {
    const padX = Math.round(width * 0.05);
    const yPos = height - Math.round(height * 0.032);
    ctx.save();
    ctx.font = `500 ${Math.max(12, Math.round(Math.min(width, height) * 0.019))}px 'DM Sans', sans-serif`;
    ctx.fillStyle = slide.surface === 'ink' && !slide.backgroundColor ? 'rgba(255,255,255,0.65)' : 'rgba(24,26,31,0.52)';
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
  const { width, height } = getDeckCanvasSize(state);
  const defs: string[] = [];
  const parts: string[] = [];

  if (slide.backgroundGradient) {
    const g = slide.backgroundGradient;
    defs.push(
      `<linearGradient id="bg-grad" gradientTransform="rotate(${g.angle} 0.5 0.5)"><stop offset="0%" stop-color="${escapeXml(g.from)}"/><stop offset="100%" stop-color="${escapeXml(g.to)}"/></linearGradient>`
    );
    parts.push(`<rect width="${width}" height="${height}" fill="url(#bg-grad)"/>`);
  } else {
    parts.push(`<rect width="${width}" height="${height}" fill="${escapeXml(getSlideBgColor(slide))}"/>`);
  }

  const elements = [...(slide.elements || [])]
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
      const raw = el.textEffects?.uppercase ? (el.text || '').toUpperCase() : (el.text || '');
      const lines = raw.split('\n');
      parts.push(
        `<text x="${tx}" y="${el.y + fontSize}" font-family="${escapeXml(family)}" font-size="${fontSize}" font-weight="${weight}" font-style="${el.italic ? 'italic' : 'normal'}" fill="${escapeXml(el.color || '#181a1f')}" text-anchor="${anchor}"${opAttr}${transform}>` +
          lines.map((ln, idx) => `<tspan x="${tx}" dy="${idx === 0 ? 0 : lh}">${escapeXml(ln || ' ')}</tspan>`).join('') +
        `</text>`
      );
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
  await renderSlideToCanvas(ctx, slide, width, height, 2, false);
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
    });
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
    preloadedBySlide.set(s.id, await preloadSlideImages(s));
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
      await renderSlideToCanvas(ctx, sl, width, height, sceneElapsed, true, preloadedBySlide.get(sl.id));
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
