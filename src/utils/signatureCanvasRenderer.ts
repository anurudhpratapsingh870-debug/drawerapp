import { DotVotingSession, ExcalidrawElement } from '../types/excalidraw';
import {
  BoundsRect,
  adaptColorForTheme,
  computeErdTableMetrics,
  getErdTableRowCenterY,
} from './excalidrawGeometry';
import { computeStickySmartFontSize } from './richTextEngine';
import { MOBILE_FRAME_SAFE_AREA_TOP } from './workspaceModeEngine';
export { computeErdTableMetrics, getErdTableRowCenterY };

function resolveElTextColor(el: ExcalidrawElement, theme: 'light' | 'dark', fallback: string): string {
  return el.textColor ? adaptColorForTheme(el.textColor, theme, 'stroke') : fallback;
}

function drawWrappedCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxBottomY: number,
  align: CanvasTextAlign = 'left'
): number {
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  let curY = startY;
  const paragraphs = text.split('\n');
  for (const para of paragraphs) {
    if (curY + lineHeight * 0.7 > maxBottomY) break;
    if (!para.trim()) {
      curY += lineHeight * 0.65;
      continue;
    }
    const words = para.split(/\s+/);
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, curY, maxWidth);
        curY += lineHeight;
        line = word;
        if (curY + lineHeight * 0.7 > maxBottomY) break;
      } else {
        line = test;
      }
    }
    if (line && curY + lineHeight * 0.7 <= maxBottomY) {
      ctx.fillText(line, x, curY, maxWidth);
      curY += lineHeight;
    }
  }
  return curY;
}

export type EditableTextSlot = 'main' | 'subtitle' | 'description';

export interface SignatureRenderCtx {
  ctx: CanvasRenderingContext2D;
  el: ExcalidrawElement;
  b: BoundsRect;
  theme: 'light' | 'dark';
  stroke: string;
  fill: string;
  accentHex: string;
  elemOpacity: number;
  fontName: string;
  editingElementId: string | null;
  editingTextSlot?: EditableTextSlot;
  matrixQuadrantCount?: number;
  highlightedErdColumns?: Set<string> | null;
  hoveredErdColumn?: string | null;
}

/**
 * Draws an interactive Prisma/SQL ERD table card with dark header bar,
 * column names, monospace data types, and high-contrast PK / FK / UQ badges.
 */
export function drawErdTableCard(params: SignatureRenderCtx): boolean {
  const { ctx, el, b, theme, fontName, highlightedErdColumns, hoveredErdColumn } = params;
  const rows = el.tableData?.rows;
  if (!rows || rows.length === 0) return false;

  const isErd =
    el.shapeVariant === 'erd-table' ||
    rows.some((r, idx) => idx > 0 && r.length >= 3 && /^(PK|FK)/i.test((r[2] || '').trim()));
  if (!isErd) return false;

  const headerText = rows[0]?.[0] || el.name || 'Table';
  const bodyRows = rows.slice(1);
  const { headerH, rowH } = computeErdTableMetrics(b.height, bodyRows.length);
  const rad = 10;
  const accentStroke = el.strokeColor && el.strokeColor.startsWith('#') ? el.strokeColor : '#4F46E5';

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
  ctx.clip();

  // Body surface
  ctx.fillStyle = theme === 'dark' ? '#131722' : '#FFFFFF';
  ctx.fillRect(b.minX, b.minY, b.width, b.height);

  // Semantic colored table header bar (Eraser ERD style)
  ctx.fillStyle = theme === 'dark' ? '#1A2234' : '#0F172A';
  ctx.fillRect(b.minX, b.minY, b.width, headerH);
  // Crisp 3px top accent bar inside header
  ctx.fillStyle = accentStroke;
  ctx.fillRect(b.minX, b.minY, b.width, 3);

  // Header accent dot
  ctx.fillStyle = accentStroke;
  ctx.beginPath();
  ctx.arc(b.minX + 14, b.minY + headerH / 2 + 1, 4, 0, Math.PI * 2);
  ctx.fill();

  // Render optional compliance/domain tags (#pci, #pii, etc.) cleanly inside header bar (never overlapping column rows)
  let rightCursor = b.maxX - 10;
  if (bodyRows.length > 0) {
    const colCountLabel = `${bodyRows.length} cols`;
    ctx.fillStyle = theme === 'dark' ? 'rgba(226, 232, 240, 0.72)' : 'rgba(248, 250, 252, 0.65)';
    ctx.font = '600 9.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(colCountLabel, rightCursor, b.minY + headerH / 2 + 1);
    rightCursor -= ctx.measureText(colCountLabel).width + 8;
  }

  if (el.tags && el.tags.length > 0) {
    const hdrTag = el.tags[0].startsWith('#') ? el.tags[0] : `#${el.tags[0]}`;
    ctx.font = '700 8.5px "JetBrains Mono", ui-monospace, monospace';
    const tw = Math.min(68, ctx.measureText(hdrTag).width + 10);
    const tx = rightCursor - tw;
    const ty = b.minY + headerH / 2 - 6.5;
    if (tx > b.minX + 90) {
      ctx.fillStyle = theme === 'dark' ? 'rgba(14, 165, 233, 0.25)' : 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, 15, 4);
      ctx.fill();
      ctx.fillStyle = '#BAE6FD';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hdrTag, tx + tw / 2, ty + 8, tw - 6);
      rightCursor = tx - 6;
    }
  }

  const titleMaxW = Math.max(60, rightCursor - (b.minX + 25));
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `700 12.5px "Plus Jakarta Sans", ${fontName}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(headerText, b.minX + 25, b.minY + headerH / 2 + 1, titleMaxW);

  // Rows
  bodyRows.forEach((row, rIdx) => {
    const ry = b.minY + headerH + rIdx * rowH;
    const colName = row[0] || '';
    const colLower = colName.trim().toLowerCase();
    const isHoveredCol = hoveredErdColumn ? hoveredErdColumn.toLowerCase() === colLower : false;
    const isLinkedCol = highlightedErdColumns ? highlightedErdColumns.has(colLower) : false;

    if (isHoveredCol || isLinkedCol) {
      ctx.fillStyle =
        theme === 'dark'
          ? isHoveredCol
            ? 'rgba(56, 189, 248, 0.22)'
            : 'rgba(129, 140, 248, 0.16)'
          : isHoveredCol
          ? 'rgba(37, 99, 235, 0.12)'
          : 'rgba(79, 70, 229, 0.08)';
      ctx.fillRect(b.minX, ry, b.width, rowH);
      ctx.fillStyle = theme === 'dark' ? '#38BDF8' : '#2563EB';
      ctx.fillRect(b.minX, ry + 1, 3, Math.max(4, rowH - 2));
    } else if (rIdx % 2 === 1) {
      ctx.fillStyle = theme === 'dark' ? 'rgba(255,255,255,0.028)' : '#F8FAFC';
      ctx.fillRect(b.minX, ry, b.width, rowH);
    }

    ctx.strokeStyle = theme === 'dark' ? 'rgba(255,255,255,0.08)' : '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(b.minX, ry);
    ctx.lineTo(b.maxX, ry);
    ctx.stroke();

    const colType = row[1] || '';
    const keyTag = (row[2] || '').trim().toUpperCase();
    const midY = ry + rowH / 2;

    let leftPad = b.minX + 11;
    const badgeSpec: Record<string, { bgLight: string; bgDark: string; fgLight: string; fgDark: string; text: string }> = {
      PK: { bgLight: '#FEF3C7', bgDark: '#451A03', fgLight: '#B45309', fgDark: '#FDE68A', text: 'PK' },
      FK: { bgLight: '#EEF2FF', bgDark: '#172554', fgLight: '#4338CA', fgDark: '#BAE6FD', text: 'FK' },
      UQ: { bgLight: '#CCFBF1', bgDark: '#134E4A', fgLight: '#0F766E', fgDark: '#99F6E4', text: 'UQ' },
      NN: { bgLight: '#F1F5F9', bgDark: '#1E293B', fgLight: '#334155', fgDark: '#CBD5E1', text: 'NN' },
    };
    const tag =
      badgeSpec[keyTag] ||
      (keyTag.includes('PK')
        ? badgeSpec.PK
        : keyTag.includes('FK')
        ? badgeSpec.FK
        : keyTag.includes('UQ')
        ? badgeSpec.UQ
        : null);
    if (tag) {
      ctx.fillStyle = theme === 'dark' ? tag.bgDark : tag.bgLight;
      ctx.beginPath();
      ctx.roundRect(leftPad, midY - 8, 24, 16, 4);
      ctx.fill();
      ctx.fillStyle = theme === 'dark' ? tag.fgDark : tag.fgLight;
      ctx.font = '700 9px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(tag.text, leftPad + 12, midY + 0.5);
      leftPad += 30;
    }

    ctx.fillStyle = theme === 'dark' ? '#F1F5F9' : '#0F172A';
    ctx.font = `${isHoveredCol || isLinkedCol ? '700' : '600'} 11.5px ${fontName}`;
    ctx.textAlign = 'left';
    ctx.fillText(colName, leftPad, midY, b.width * 0.52);

    if (colType) {
      ctx.fillStyle = theme === 'dark' ? '#CBD5E1' : '#475569';
      ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(colType, b.maxX - 10, midY, b.width * 0.38);
    }
  });

  ctx.restore();

  // Crisp outer border
  ctx.save();
  ctx.strokeStyle = theme === 'dark' ? 'rgba(148,163,184,0.42)' : accentStroke;
  ctx.lineWidth = Math.max(1.5, el.strokeWidth);
  ctx.beginPath();
  ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
  ctx.stroke();
  ctx.restore();
  return true;
}

/**
 * Draws mode-exclusive signature shapeVariants completely on Canvas 2D
 * and returns true when handled (so generic shape/text fallbacks skip duplicate drawing).
 */
export function drawSignatureShapeVariant(params: SignatureRenderCtx): boolean {
  const { ctx, el, b, theme, stroke, fill, accentHex, elemOpacity, fontName, editingElementId } = params;
  const variant = el.shapeVariant;
  if (!variant) return false;

  const textHidden = editingElementId === el.id;

  // 1. Sketch Callout Pin (Numbered Circular Badge + Curved Leader Line + Caption Card)
  if (variant === 'callout') {
    const offset = el.leaderOffset || { x: -48, y: 24 };
    const pinCx = b.minX + offset.x;
    const pinCy = b.minY + offset.y;
    const ctrlX = (pinCx + b.minX) / 2;
    const ctrlY = Math.min(pinCy, b.minY) - 18;

    ctx.save();
    // Leader line
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.75, el.strokeWidth);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pinCx, pinCy);
    ctx.quadraticCurveTo(ctrlX, ctrlY, b.minX + 4, b.centerY);
    ctx.stroke();

    // Small anchor dot on caption edge
    ctx.fillStyle = stroke;
    ctx.beginPath();
    ctx.arc(b.minX + 4, b.centerY, 3, 0, Math.PI * 2);
    ctx.fill();

    // Caption Pill
    ctx.fillStyle = fill || (theme === 'dark' ? '#1E293B' : '#FFFFFF');
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.5, el.strokeWidth);
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, 10);
    ctx.fill();
    ctx.stroke();

    // Circular numbered pin badge
    const badgeR = 15;
    ctx.fillStyle = el.strokeColor || accentHex;
    ctx.beginPath();
    ctx.arc(pinCx, pinCy, badgeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme === 'dark' ? '#161514' : '#FAF7F2';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 13px ${fontName}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(el.calloutNumber ?? 1), pinCx, pinCy + 0.5);

    if (!textHidden && el.text) {
      ctx.fillStyle = resolveElTextColor(el, theme, theme === 'dark' ? '#F5F2EB' : '#1F2937');
      ctx.font = `600 ${el.fontSize || 13}px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.fillText(el.text.split('\n')[0], b.minX + 12, b.centerY, Math.max(30, b.width - 22));
    }
    ctx.restore();
    return true;
  }

  // 1b. Mobile Device Frame (Guaranteed top safe-area padding cleanly BELOW speaker notch)
  if (variant === 'phone') {
    const rad = Math.min(28, el.borderRadius ?? 24);
    const notchW = Math.min(68, b.width * 0.34);
    const notchH = 12;
    const notchX = b.centerX - notchW / 2;
    const notchY = b.minY + 10;
    const safeTopY = b.minY + MOBILE_FRAME_SAFE_AREA_TOP;
    const bottomSafeY = b.maxY - 24;

    ctx.save();
    // Outer phone chassis
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : theme === 'dark' ? '#211F1D' : '#FFFDF9';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(2, el.strokeWidth);
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
    ctx.fill();
    ctx.stroke();

    // Subtle status bar tint above safe-area divider
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(b.minX + 1, b.minY + 1, b.width - 2, b.height - 2, rad - 1);
    ctx.clip();
    ctx.fillStyle = theme === 'dark' ? 'rgba(255,255,255,0.035)' : 'rgba(31,41,55,0.035)';
    ctx.fillRect(b.minX, b.minY, b.width, MOBILE_FRAME_SAFE_AREA_TOP - 8);

    // Speaker notch pill
    ctx.fillStyle = stroke;
    ctx.beginPath();
    ctx.roundRect(notchX, notchY, notchW, notchH, 6);
    ctx.fill();

    // Safe-area divider hairline cleanly below speaker notch
    ctx.strokeStyle = theme === 'dark' ? 'rgba(245,242,235,0.12)' : 'rgba(31,41,55,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(b.minX + 10, safeTopY - 8);
    ctx.lineTo(b.maxX - 10, safeTopY - 8);
    ctx.stroke();

    // Bottom home indicator bar
    const homeW = Math.min(64, b.width * 0.32);
    ctx.fillStyle = theme === 'dark' ? 'rgba(245,242,235,0.28)' : 'rgba(31,41,55,0.25)';
    ctx.beginPath();
    ctx.roundRect(b.centerX - homeW / 2, b.maxY - 12, homeW, 4, 2);
    ctx.fill();
    ctx.restore();

    // Text content rendered cleanly BELOW speaker notch safe-area
    if (!textHidden && el.text) {
      const lines = el.text.split('\n');
      const heading = lines[0] || '';
      const body = lines.slice(1).join('\n').trim();
      const padX = 16;
      const contentW = Math.max(40, b.width - padX * 2);
      const textCol = resolveElTextColor(el, theme, theme === 'dark' ? '#F5F2EB' : '#1F2937');

      ctx.fillStyle = textCol;
      ctx.font = `700 ${(el.fontSize || 13) + 1}px ${fontName}`;
      const afterTitleY = drawWrappedCanvasLines(
        ctx,
        heading,
        b.minX + padX,
        safeTopY,
        contentW,
        (el.fontSize || 13) * 1.35,
        bottomSafeY,
        'left'
      );

      if (body) {
        ctx.fillStyle = theme === 'dark' ? '#C9C2B7' : '#4B5563';
        ctx.font = `500 ${Math.max(11.5, (el.fontSize || 13) - 1)}px ${fontName}`;
        drawWrappedCanvasLines(
          ctx,
          body,
          b.minX + padX,
          afterTitleY + 6,
          contentW,
          Math.max(15, (el.fontSize || 13) * 1.28),
          bottomSafeY,
          'left'
        );
      }
    }
    ctx.restore();
    return true;
  }

  // 1c. Browser Window Wireframe
  if (variant === 'browser') {
    const rad = Math.min(14, el.borderRadius ?? 12);
    const barH = 30;
    ctx.save();
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : theme === 'dark' ? '#211F1D' : '#FFFDF9';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.75, el.strokeWidth);
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
    ctx.fill();
    ctx.stroke();

    // Chrome top bar
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(b.minX + 1, b.minY + 1, b.width - 2, b.height - 2, rad - 1);
    ctx.clip();
    ctx.fillStyle = theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(31,41,55,0.045)';
    ctx.fillRect(b.minX, b.minY, b.width, barH);
    ctx.restore();

    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(b.minX, b.minY + barH);
    ctx.lineTo(b.maxX, b.minY + barH);
    ctx.stroke();

    // 3 window dots
    const dotColors = ['#E57368', '#E9B949', '#6BB384'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = dotColors[i];
      ctx.beginPath();
      ctx.arc(b.minX + 14 + i * 12, b.minY + barH / 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // URL pill
    const urlX = b.minX + 54;
    const urlW = Math.max(40, b.width - 68);
    ctx.fillStyle = theme === 'dark' ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.roundRect(urlX, b.minY + 6, urlW, 18, 5);
    ctx.fill();

    const lines = (el.text || '').split('\n');
    const urlLine = lines[0] || 'https://sketch.velum.studio';
    const bodyText = lines.slice(1).join('\n').trim();

    if (!textHidden) {
      ctx.fillStyle = theme === 'dark' ? '#A89F94' : '#6B7280';
      ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(urlLine, urlX + 8, b.minY + barH / 2, urlW - 14);

      if (bodyText) {
        ctx.fillStyle = resolveElTextColor(el, theme, theme === 'dark' ? '#F5F2EB' : '#1F2937');
        ctx.font = `600 ${el.fontSize || 13}px ${fontName}`;
        drawWrappedCanvasLines(
          ctx,
          bodyText,
          b.minX + 16,
          b.minY + barH + 14,
          Math.max(40, b.width - 32),
          (el.fontSize || 13) * 1.4,
          b.maxY - 12,
          'left'
        );
      }
    }
    ctx.restore();
    return true;
  }

  // 1d. Lo-Fi Content Card
  if (variant === 'wire-card') {
    const rad = Math.min(14, el.borderRadius ?? 12);
    const mediaH = Math.round(b.height * 0.44);
    ctx.save();
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : theme === 'dark' ? '#211F1D' : '#FFFDF9';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.5, el.strokeWidth);
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
    ctx.fill();
    ctx.stroke();

    // Media header area
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(b.minX + 1, b.minY + 1, b.width - 2, mediaH, [rad - 1, rad - 1, 0, 0]);
    ctx.clip();
    ctx.fillStyle = theme === 'dark' ? 'rgba(245,242,235,0.06)' : 'rgba(31,41,55,0.05)';
    ctx.fillRect(b.minX, b.minY, b.width, mediaH);
    ctx.strokeStyle = theme === 'dark' ? 'rgba(245,242,235,0.16)' : 'rgba(31,41,55,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(b.minX + 8, b.minY + 8);
    ctx.lineTo(b.maxX - 8, b.minY + mediaH - 8);
    ctx.moveTo(b.maxX - 8, b.minY + 8);
    ctx.lineTo(b.minX + 8, b.minY + mediaH - 8);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(b.minX, b.minY + mediaH);
    ctx.lineTo(b.maxX, b.minY + mediaH);
    ctx.stroke();

    if (!textHidden && el.text) {
      const lines = el.text.split('\n');
      const title = lines[0] || 'Content Card';
      const subtitle = lines.slice(1).join('\n').trim();
      const padX = 12;
      const maxW = Math.max(36, b.width - padX * 2);
      ctx.fillStyle = resolveElTextColor(el, theme, theme === 'dark' ? '#F5F2EB' : '#1F2937');
      ctx.font = `700 ${el.fontSize || 13}px ${fontName}`;
      const nextY = drawWrappedCanvasLines(
        ctx,
        title,
        b.minX + padX,
        b.minY + mediaH + 10,
        maxW,
        18,
        b.maxY - 10,
        'left'
      );
      if (subtitle) {
        ctx.fillStyle = theme === 'dark' ? '#B5ACA0' : '#6B7280';
        ctx.font = `500 11.5px ${fontName}`;
        drawWrappedCanvasLines(ctx, subtitle, b.minX + padX, nextY + 3, maxW, 15, b.maxY - 8, 'left');
      }
    }
    ctx.restore();
    return true;
  }

  // 1e. Speech Bubble (Rounded Editorial Bubble + Curved Tail)
  if (variant === 'speech-bubble') {
    const tailH = Math.min(20, b.height * 0.2);
    const bodyH = Math.max(36, b.height - tailH);
    const r = Math.min(18, bodyH / 2.4, b.width / 4);
    const x0 = b.minX;
    const y0 = b.minY;
    const x1 = b.maxX;
    const y1 = y0 + bodyH;
    const tailBaseX = x0 + Math.min(46, b.width * 0.24);

    ctx.save();
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : theme === 'dark' ? '#24201D' : '#FFFDF9';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.75, el.strokeWidth);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.lineTo(x1 - r, y0);
    ctx.quadraticCurveTo(x1, y0, x1, y0 + r);
    ctx.lineTo(x1, y1 - r);
    ctx.quadraticCurveTo(x1, y1, x1 - r, y1);
    ctx.lineTo(tailBaseX + 18, y1);
    ctx.quadraticCurveTo(tailBaseX + 4, y1 + tailH * 0.65, tailBaseX - 10, b.maxY);
    ctx.quadraticCurveTo(tailBaseX - 2, y1 + tailH * 0.3, tailBaseX - 4, y1);
    ctx.lineTo(x0 + r, y1);
    ctx.quadraticCurveTo(x0, y1, x0, y1 - r);
    ctx.lineTo(x0, y0 + r);
    ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!textHidden && el.text) {
      ctx.fillStyle = resolveElTextColor(el, theme, theme === 'dark' ? '#F5F2EB' : '#1F2937');
      ctx.font = `600 ${el.fontSize || 14}px ${fontName}`;
      drawWrappedCanvasLines(
        ctx,
        el.text,
        b.centerX,
        y0 + 16,
        Math.max(40, b.width - 28),
        (el.fontSize || 14) * 1.35,
        y1 - 10,
        'center'
      );
    }
    ctx.restore();
    return true;
  }

  // 1f. Thought Cloud (Scalloped Cloud + Trailing Thought Dots)
  if (variant === 'cloud') {
    const cloudH = b.height * 0.84;
    const cx = b.centerX;
    const cy = b.minY + cloudH * 0.52;
    const rx = b.width * 0.46;
    const ry = cloudH * 0.42;

    ctx.save();
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : theme === 'dark' ? '#23211E' : '#FFFBF2';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.75, el.strokeWidth);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const lobes = 10;
    for (let i = 0; i < lobes; i++) {
      const a0 = (i / lobes) * Math.PI * 2;
      const a1 = ((i + 1) / lobes) * Math.PI * 2;
      const am = (a0 + a1) / 2;
      const xStart = cx + Math.cos(a0) * rx;
      const yStart = cy + Math.sin(a0) * ry;
      const xEnd = cx + Math.cos(a1) * rx;
      const yEnd = cy + Math.sin(a1) * ry;
      const bulge = i % 2 === 0 ? 1.2 : 1.15;
      const xCtrl = cx + Math.cos(am) * rx * bulge;
      const yCtrl = cy + Math.sin(am) * ry * bulge;
      if (i === 0) ctx.moveTo(xStart, yStart);
      ctx.quadraticCurveTo(xCtrl, yCtrl, xEnd, yEnd);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Trailing thought dots bottom-left
    const d1x = b.minX + b.width * 0.24;
    const d1y = b.minY + cloudH + 3;
    ctx.beginPath();
    ctx.arc(d1x, d1y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(d1x - 10, Math.min(b.maxY - 3, d1y + 10), 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!textHidden && el.text) {
      ctx.fillStyle = resolveElTextColor(el, theme, theme === 'dark' ? '#F5F2EB' : '#1F2937');
      ctx.font = `600 ${el.fontSize || 14}px ${fontName}`;
      drawWrappedCanvasLines(
        ctx,
        el.text,
        cx,
        b.minY + cloudH * 0.24,
        Math.max(40, b.width * 0.72),
        (el.fontSize || 14) * 1.32,
        b.minY + cloudH * 0.85,
        'center'
      );
    }
    ctx.restore();
    return true;
  }

  // 1g. Hand-Drawn Curly Bracket / Brace
  if (variant === 'curly-brace') {
    const rawText = el.text || '{';
    const trimmed = rawText.trim();
    const isRight = trimmed.startsWith('}');
    const caption = trimmed.replace(/^[{}]\s*/, '').trim();
    const braceW = Math.min(26, b.width * 0.22);
    const topY = b.minY + 6;
    const botY = b.maxY - 6;
    const midY = (topY + botY) / 2;

    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(2.2, el.strokeWidth);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (!isRight) {
      const tipX = b.minX + 4;
      const spineX = b.minX + braceW * 0.55;
      const endX = b.minX + braceW;
      ctx.moveTo(endX, topY);
      ctx.bezierCurveTo(spineX, topY, spineX, midY - 12, tipX, midY);
      ctx.bezierCurveTo(spineX, midY + 12, spineX, botY, endX, botY);
    } else {
      const tipX = b.maxX - 4;
      const spineX = b.maxX - braceW * 0.55;
      const endX = b.maxX - braceW;
      ctx.moveTo(endX, topY);
      ctx.bezierCurveTo(spineX, topY, spineX, midY - 12, tipX, midY);
      ctx.bezierCurveTo(spineX, midY + 12, spineX, botY, endX, botY);
    }
    ctx.stroke();

    if (!textHidden && caption) {
      ctx.fillStyle = resolveElTextColor(el, theme, theme === 'dark' ? '#F5F2EB' : '#1F2937');
      ctx.font = `600 ${el.fontSize || 14}px ${fontName}`;
      const textX = isRight ? b.minX + 6 : b.minX + braceW + 10;
      const maxW = Math.max(40, b.width - braceW - 18);
      drawWrappedCanvasLines(
        ctx,
        caption,
        textX,
        b.centerY - 18,
        maxW,
        (el.fontSize || 14) * 1.35,
        b.maxY - 6,
        isRight ? 'right' : 'left'
      );
    }
    ctx.restore();
    return true;
  }

  // 1h. Hand-Drawn Divider Line
  if (variant === 'divider-line') {
    const midY = b.centerY;
    const isSketchy = (el.roughness ?? 1) > 0;
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.5, el.strokeWidth);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isSketchy) {
      const steps = Math.max(12, Math.floor(b.width / 18));
      const dx = b.width / steps;
      ctx.moveTo(b.minX, midY);
      for (let i = 1; i <= steps; i++) {
        const px = b.minX + i * dx;
        const amp = (el.roughness ?? 1) >= 2 ? 2.4 : 1.25;
        const py = midY + Math.sin(i * 1.35) * amp;
        ctx.lineTo(px, py);
      }
    } else {
      ctx.moveTo(b.minX, midY);
      ctx.lineTo(b.maxX, midY);
    }
    ctx.stroke();

    // Small diamond flourish at center if no text
    if (!el.text?.trim()) {
      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.moveTo(b.centerX, midY - 4);
      ctx.lineTo(b.centerX + 5, midY);
      ctx.lineTo(b.centerX, midY + 4);
      ctx.lineTo(b.centerX - 5, midY);
      ctx.closePath();
      ctx.fill();
    } else if (!textHidden) {
      const label = el.text.split('\n')[0];
      ctx.font = `600 ${el.fontSize || 12}px ${fontName}`;
      const tw = ctx.measureText(label).width + 18;
      ctx.fillStyle = theme === 'dark' ? '#161514' : '#FAF7F2';
      ctx.fillRect(b.centerX - tw / 2, midY - 10, tw, 20);
      ctx.fillStyle = resolveElTextColor(el, theme, stroke);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, b.centerX, midY);
    }
    ctx.restore();
    return true;
  }

  // 1i. Ruled Stationery Index Card
  if (variant === 'index-card') {
    const rad = Math.min(12, el.borderRadius ?? 10);
    const headerY = b.minY + 38;
    ctx.save();
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : theme === 'dark' ? '#23211E' : '#FFFDF9';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.5, el.strokeWidth);
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
    ctx.fill();
    ctx.stroke();

    // Terracotta / Coral top header rule
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(b.minX + 12, headerY);
    ctx.lineTo(b.maxX - 12, headerY);
    ctx.stroke();

    // Subtle ruled notebook lines
    ctx.strokeStyle = theme === 'dark' ? 'rgba(245,242,235,0.09)' : 'rgba(120,113,108,0.16)';
    ctx.lineWidth = 1;
    for (let ly = headerY + 24; ly < b.maxY - 10; ly += 24) {
      ctx.beginPath();
      ctx.moveTo(b.minX + 12, ly);
      ctx.lineTo(b.maxX - 12, ly);
      ctx.stroke();
    }

    if (!textHidden && el.text) {
      const lines = el.text.split('\n');
      const title = lines[0] || 'Index Card';
      const notes = lines.slice(1).join('\n').trim();
      const padX = 14;
      const maxW = Math.max(40, b.width - padX * 2);

      ctx.fillStyle = resolveElTextColor(el, theme, theme === 'dark' ? '#F5F2EB' : '#1F2937');
      ctx.font = `700 ${(el.fontSize || 13.5) + 0.5}px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, b.minX + padX, b.minY + 20, maxW);

      if (notes) {
        ctx.fillStyle = theme === 'dark' ? '#D6CFC4' : '#374151';
        ctx.font = `500 ${el.fontSize || 13}px ${fontName}`;
        drawWrappedCanvasLines(ctx, notes, b.minX + padX, headerY + 7, maxW, 24, b.maxY - 6, 'left');
      }
    }
    ctx.restore();
    return true;
  }

  // 1j. Storyboard Frame (16:9 Scene Viewport + Caption Strip)
  if (variant === 'storyboard-frame') {
    const rad = Math.min(12, el.borderRadius ?? 10);
    const captionH = Math.max(44, Math.round(b.height * 0.27));
    const stageH = b.height - captionH;
    const sceneIdx = el.calloutNumber ?? 1;

    ctx.save();
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : theme === 'dark' ? '#211F1D' : '#FFFDF9';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.75, el.strokeWidth);
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
    ctx.fill();
    ctx.stroke();

    // Subtle paper stage tint
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(b.minX + 1, b.minY + 1, b.width - 2, stageH, [rad - 1, rad - 1, 0, 0]);
    ctx.clip();
    ctx.fillStyle = theme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(217,78,52,0.03)';
    ctx.fillRect(b.minX, b.minY, b.width, stageH);
    ctx.restore();

    // Camera viewfinder corner ticks
    ctx.strokeStyle = theme === 'dark' ? 'rgba(245,242,235,0.28)' : 'rgba(31,41,55,0.22)';
    ctx.lineWidth = 1.25;
    const t = 10;
    const inset = 12;
    ctx.beginPath();
    // top-right
    ctx.moveTo(b.maxX - inset - t, b.minY + inset);
    ctx.lineTo(b.maxX - inset, b.minY + inset);
    ctx.lineTo(b.maxX - inset, b.minY + inset + t);
    // bottom-left
    ctx.moveTo(b.minX + inset, b.minY + stageH - inset - t);
    ctx.lineTo(b.minX + inset, b.minY + stageH - inset);
    ctx.lineTo(b.minX + inset + t, b.minY + stageH - inset);
    // bottom-right
    ctx.moveTo(b.maxX - inset - t, b.minY + stageH - inset);
    ctx.lineTo(b.maxX - inset, b.minY + stageH - inset);
    ctx.lineTo(b.maxX - inset, b.minY + stageH - inset - t);
    ctx.stroke();

    // Scene badge top-left
    const badgeLabel = `SCENE ${String(sceneIdx).padStart(2, '0')}`;
    ctx.font = '700 9.5px "JetBrains Mono", ui-monospace, monospace';
    const bw = ctx.measureText(badgeLabel).width + 14;
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(b.minX + 10, b.minY + 10, bw, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeLabel, b.minX + 10 + bw / 2, b.minY + 19.5);

    // Caption strip divider
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(b.minX, b.minY + stageH);
    ctx.lineTo(b.maxX, b.minY + stageH);
    ctx.stroke();

    if (!textHidden && el.text) {
      ctx.fillStyle = resolveElTextColor(el, theme, theme === 'dark' ? '#F5F2EB' : '#1F2937');
      ctx.font = `600 ${el.fontSize || 12.5}px ${fontName}`;
      drawWrappedCanvasLines(
        ctx,
        el.text,
        b.minX + 12,
        b.minY + stageH + 8,
        Math.max(40, b.width - 24),
        16,
        b.maxY - 6,
        'left'
      );
    }
    ctx.restore();
    return true;
  }

  // 2. Lo-Fi Wireframe Input Field
  if (variant === 'wire-input') {
    ctx.save();
    ctx.fillStyle = fill || (theme === 'dark' ? '#151922' : '#FFFFFF');
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.5, el.strokeWidth);
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, 8);
    ctx.fill();
    ctx.stroke();

    if (!textHidden && el.text) {
      ctx.fillStyle = resolveElTextColor(el, theme, theme === 'dark' ? '#94A3B8' : '#64748B');
      ctx.font = `500 ${el.fontSize || 13}px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.text.split('\n')[0], b.minX + 12, b.centerY, Math.max(32, b.width - 34));
    }
    // Thin vertical cursor bar near right/text
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(b.maxX - 16, b.minY + 12);
    ctx.lineTo(b.maxX - 16, b.maxY - 12);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  // 2b. Lo-Fi Wireframe Modal Dialog
  if (variant === 'wire-modal') {
    const isDark = theme === 'dark';
    ctx.save();
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : isDark ? '#161B22' : '#FFFFFF';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.6, el.strokeWidth);
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, el.borderRadius ?? 14);
    ctx.fill();
    ctx.stroke();

    // Header divider & Close X
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(b.minX + 12, b.minY + 38);
    ctx.lineTo(b.maxX - 12, b.minY + 38);
    ctx.stroke();

    ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
    ctx.font = `600 11px ${fontName}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✕', b.maxX - 18, b.minY + 20);

    // Footer action buttons
    const footerY = b.maxY - 22;
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.22)';
    ctx.beginPath();
    ctx.roundRect(b.maxX - 134, footerY - 11, 56, 22, 6);
    ctx.stroke();
    ctx.fillStyle = isDark ? '#CBD5E1' : '#475569';
    ctx.font = `600 10px ${fontName}`;
    ctx.fillText('Cancel', b.maxX - 106, footerY);

    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(b.maxX - 70, footerY - 11, 58, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('Confirm', b.maxX - 41, footerY);

    if (!textHidden && el.text) {
      const lines = el.text.split('\n');
      ctx.fillStyle = resolveElTextColor(el, theme, isDark ? '#F8FAFC' : '#0F172A');
      ctx.font = `700 ${el.fontSize || 13}px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.fillText(lines[0] || '', b.minX + 16, b.minY + 21, Math.max(40, b.width - 52));
      if (lines.length > 1) {
        ctx.fillStyle = isDark ? '#94A3B8' : '#475569';
        ctx.font = `500 ${Math.max(11, (el.fontSize || 13) - 1.5)}px ${fontName}`;
        drawWrappedCanvasLines(
          ctx,
          lines.slice(1).join('\n'),
          b.minX + 16,
          b.minY + 52,
          Math.max(40, b.width - 32),
          17,
          b.maxY - 38,
          'left'
        );
      }
    }
    ctx.restore();
    return true;
  }

  // 3. Lo-Fi Wireframe Primary Button
  if (variant === 'wire-button') {
    ctx.save();
    ctx.fillStyle = fill || accentHex;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.5, el.strokeWidth);
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, 10);
    ctx.fill();
    ctx.stroke();

    // Subtle bottom bevel
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.minX + 6, b.maxY - 2);
    ctx.lineTo(b.maxX - 6, b.maxY - 2);
    ctx.stroke();

    if (!textHidden && el.text) {
      ctx.fillStyle = resolveElTextColor(el, theme, '#FFFFFF');
      ctx.font = `700 ${el.fontSize || 14}px ${fontName}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.text.split('\n')[0], b.centerX, b.centerY, Math.max(32, b.width - 16));
    }
    ctx.restore();
    return true;
  }

  // 4. Lo-Fi Wireframe Image Placeholder
  if (variant === 'wire-image') {
    ctx.save();
    ctx.fillStyle = fill || (theme === 'dark' ? '#1A202C' : '#F1F5F9');
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.5, el.strokeWidth);
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, 10);
    ctx.fill();
    ctx.stroke();

    // Crossed diagonals
    ctx.save();
    ctx.globalAlpha = elemOpacity * 0.25;
    ctx.beginPath();
    ctx.moveTo(b.minX + 6, b.minY + 6);
    ctx.lineTo(b.maxX - 6, b.maxY - 6);
    ctx.moveTo(b.maxX - 6, b.minY + 6);
    ctx.lineTo(b.minX + 6, b.maxY - 6);
    ctx.stroke();
    ctx.restore();

    // Mountain + Sun vector glyph at center
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    const gx = b.centerX - 16;
    const gy = b.centerY - 14;
    ctx.beginPath();
    ctx.roundRect(gx, gy, 32, 24, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx + 9, gy + 8, 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx + 4, gy + 20);
    ctx.lineTo(gx + 13, gy + 12);
    ctx.lineTo(gx + 19, gy + 17);
    ctx.lineTo(gx + 24, gy + 11);
    ctx.lineTo(gx + 29, gy + 20);
    ctx.stroke();

    if (!textHidden && el.text) {
      ctx.fillStyle = theme === 'dark' ? '#CBD5E1' : '#475569';
      ctx.font = `600 11.5px ${fontName}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.text.split('\n')[0], b.centerX, b.centerY + 20, b.width - 16);
    }
    ctx.restore();
    return true;
  }

  // 5. Sketch Translucent Paper-Tape Strip
  if (variant === 'tape') {
    ctx.save();
    ctx.globalAlpha = elemOpacity * 0.72;
    ctx.fillStyle = fill || '#FDE68A';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.25;
    // Serrated tape left & right ends
    ctx.beginPath();
    ctx.moveTo(b.minX, b.minY);
    ctx.lineTo(b.maxX, b.minY);
    const teeth = 4;
    const step = b.height / teeth;
    for (let i = 0; i < teeth; i++) {
      ctx.lineTo(b.maxX - 4, b.minY + step * (i + 0.5));
      ctx.lineTo(b.maxX, b.minY + step * (i + 1));
    }
    ctx.lineTo(b.minX, b.maxY);
    for (let i = teeth; i > 0; i--) {
      ctx.lineTo(b.minX + 4, b.minY + step * (i - 0.5));
      ctx.lineTo(b.minX, b.minY + step * (i - 1));
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!textHidden && el.text) {
      ctx.globalAlpha = elemOpacity;
      ctx.fillStyle = theme === 'dark' ? '#F8FAFC' : '#78350F';
      ctx.font = `600 ${el.fontSize || 11.5}px ${fontName}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.text.split('\n')[0], b.centerX, b.centerY, Math.max(30, b.width - 16));
    }
    ctx.restore();
    return true;
  }

  // 6. Workshop Interactive Action Item / Decision Card (Checkbox + Owner Pill + Priority)
  if (variant === 'checklist-card' || variant === 'action-card') {
    const items = el.checklistItems || [];
    const doneCount = items.filter((it) => it.checked).length;
    const priority = el.priority || 'P1';
    const pStyle =
      priority === 'P0'
        ? { bg: theme === 'dark' ? '#451A1A' : '#FEE2E2', text: theme === 'dark' ? '#FCA5A5' : '#DC2626' }
        : priority === 'P1'
        ? { bg: theme === 'dark' ? '#3B2F14' : '#FEF3C7', text: theme === 'dark' ? '#FCD34D' : '#B45309' }
        : { bg: theme === 'dark' ? '#242938' : '#F1F5F9', text: theme === 'dark' ? '#CBD5E1' : '#475569' };
    const radius = Math.max(14, el.borderRadius ?? 16);

    ctx.save();
    ctx.shadowColor = theme === 'dark' ? 'rgba(0,0,0,0.44)' : 'rgba(17,24,39,0.08)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : theme === 'dark' ? '#1A1C26' : '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, radius);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.5, el.strokeWidth);
    ctx.stroke();

    // Header title
    if (!textHidden) {
      ctx.fillStyle = theme === 'dark' ? '#F8FAFC' : '#111827';
      ctx.font = `700 ${el.fontSize || 14}px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText((el.text || 'Action Item / Decision').split('\n')[0], b.minX + 14, b.minY + 22, b.width - 74);
    }

    // Priority pill top-right
    const pw = 30;
    const ph = 18;
    const px = b.maxX - pw - 12;
    const py = b.minY + 13;
    ctx.fillStyle = pStyle.bg;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 6);
    ctx.fill();
    ctx.fillStyle = pStyle.text;
    ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(priority, px + pw / 2, py + ph / 2 + 0.5);

    // Live Progress bar
    const barX = b.minX + 14;
    const barY = b.minY + 40;
    const barW = Math.max(40, b.width - 72);
    ctx.fillStyle = theme === 'dark' ? '#2A2E40' : '#E5E7EB';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 5, 3);
    ctx.fill();

    const pct = items.length > 0 ? doneCount / items.length : 0;
    if (pct > 0) {
      ctx.fillStyle = pct === 1 ? '#10B981' : accentHex;
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(6, barW * pct), 5, 3);
      ctx.fill();
    }
    ctx.fillStyle = theme === 'dark' ? '#94A3B8' : '#6B7280';
    ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${doneCount}/${items.length}`, b.maxX - 14, barY + 2.5);

    // Interactive Checkbox Rows
    const listTop = b.minY + 60;
    const rowStep = 26;
    const footerReserve = el.ownerName ? 34 : 14;
    items.forEach((item, idx) => {
      const iy = listTop + idx * rowStep;
      if (iy > b.maxY - footerReserve) return;
      const boxX = b.minX + 14;
      const boxY = iy - 7;
      ctx.strokeStyle = item.checked ? '#10B981' : theme === 'dark' ? '#64748B' : '#9CA3AF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, 14, 14, 4);
      if (item.checked) {
        ctx.fillStyle = '#10B981';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(boxX + 3, iy);
        ctx.lineTo(boxX + 6, iy + 3);
        ctx.lineTo(boxX + 11, iy - 3);
        ctx.stroke();
      } else {
        ctx.stroke();
      }

      ctx.fillStyle = item.checked
        ? theme === 'dark'
          ? '#94A3B8'
          : '#9CA3AF'
        : theme === 'dark'
        ? '#E2E8F0'
        : '#1F2937';
      ctx.font = `500 12.5px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.text, boxX + 22, iy, b.width - 48);
      if (item.checked) {
        const tw = Math.min(b.width - 48, ctx.measureText(item.text).width);
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(boxX + 22, iy);
        ctx.lineTo(boxX + 22 + tw, iy);
        ctx.stroke();
      }
    });

    // Owner Pill Footer
    if (el.ownerName) {
      const ownerLabel = `Owner: @${el.ownerName}`;
      ctx.font = `600 10.5px ${fontName}`;
      const ow = Math.min(b.width - 28, ctx.measureText(ownerLabel).width + 18);
      const oy = b.maxY - 28;
      ctx.fillStyle = theme === 'dark' ? 'rgba(129, 140, 248, 0.2)' : '#EEF2FF';
      ctx.beginPath();
      ctx.roundRect(b.minX + 14, oy, ow, 20, 10);
      ctx.fill();
      ctx.fillStyle = theme === 'dark' ? '#C7D2FE' : '#4F46E5';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(ownerLabel, b.minX + 23, oy + 10.5, ow - 14);
    }

    ctx.restore();
    return true;
  }

  // 6b. Workshop User Journey / Empathy Stage Card
  if (variant === 'journey-card') {
    const radius = Math.max(14, el.borderRadius ?? 16);
    ctx.save();
    ctx.shadowColor = theme === 'dark' ? 'rgba(0,0,0,0.44)' : 'rgba(17,24,39,0.08)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : theme === 'dark' ? '#1A1C26' : '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, radius);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = theme === 'dark' ? '#2E3348' : '#E5E7EB';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Colored top stage ribbon
    ctx.fillStyle = stroke || accentHex;
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, 8, [radius, radius, 0, 0]);
    ctx.fill();

    // Stage Title
    if (!textHidden) {
      ctx.fillStyle = theme === 'dark' ? '#F8FAFC' : '#111827';
      ctx.font = `700 ${el.fontSize || 14.5}px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText((el.text || 'Stage 1 · Discovery').split('\n')[0], b.minX + 16, b.minY + 20, b.width - 32);
    }

    // Emotion chip
    const emotionText = el.stageEmotion || '😊 Curious & hopeful';
    ctx.font = `600 11px ${fontName}`;
    const ew = Math.min(b.width - 32, ctx.measureText(emotionText).width + 18);
    ctx.fillStyle = theme === 'dark' ? 'rgba(129,140,248,0.18)' : '#EEF2FF';
    ctx.beginPath();
    ctx.roundRect(b.minX + 16, b.minY + 46, ew, 22, 11);
    ctx.fill();
    ctx.fillStyle = theme === 'dark' ? '#C7D2FE' : '#4338CA';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(emotionText, b.minX + 25, b.minY + 57.5, ew - 14);

    // Touchpoint section
    const sections = [
      { label: 'TOUCHPOINT', value: el.stageTouchpoint || 'Landing page & interactive tour', y: b.minY + 84 },
      { label: 'OPPORTUNITY', value: el.stagePainPoint || 'Clarify value & next step', y: b.minY + 150 },
    ];
    sections.forEach((sec) => {
      if (sec.y + 44 > b.maxY) return;
      ctx.fillStyle = theme === 'dark' ? '#232635' : '#F9FAFB';
      ctx.beginPath();
      ctx.roundRect(b.minX + 14, sec.y, b.width - 28, 56, 10);
      ctx.fill();
      ctx.fillStyle = theme === 'dark' ? '#94A3B8' : '#6B7280';
      ctx.font = '700 9.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(sec.label, b.minX + 24, sec.y + 8);
      ctx.fillStyle = theme === 'dark' ? '#E2E8F0' : '#1F2937';
      ctx.font = `500 12px ${fontName}`;
      ctx.fillText(sec.value, b.minX + 24, sec.y + 24, b.width - 48);
    });

    ctx.restore();
    return true;
  }

  // 6c. Workshop Section Header Banner
  if (variant === 'section-banner') {
    const radius = Math.max(14, el.borderRadius ?? 15);
    ctx.save();
    ctx.shadowColor = theme === 'dark' ? 'rgba(0,0,0,0.34)' : 'rgba(99,102,241,0.10)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : theme === 'dark' ? '#1E2038' : '#EEF2FF';
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, radius);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = stroke || accentHex;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Left vertical accent bar
    ctx.fillStyle = stroke || accentHex;
    ctx.beginPath();
    ctx.roundRect(b.minX + 10, b.minY + 10, 5, Math.max(14, b.height - 20), 3);
    ctx.fill();

    if (!textHidden) {
      ctx.fillStyle = resolveElTextColor(el, theme, theme === 'dark' ? '#E0E7FF' : '#312E81');
      ctx.font = `700 ${el.fontSize || 16}px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = el.subtitle ? 'top' : 'middle';
      ctx.fillText(
        (el.text || 'Workshop Section').split('\n')[0],
        b.minX + 26,
        el.subtitle ? b.minY + 12 : b.centerY,
        b.width - 40
      );
      if (el.subtitle) {
        ctx.fillStyle = theme === 'dark' ? '#C7D2FE' : '#4F46E5';
        ctx.font = `500 11.5px ${fontName}`;
        ctx.textBaseline = 'top';
        ctx.fillText(el.subtitle, b.minX + 26, b.minY + 36, b.width - 40);
      }
    }
    ctx.restore();
    return true;
  }

  // 7. Workshop Smart 2x2 Prioritization Matrix Quadrant
  if (variant === 'matrix-2x2') {
    ctx.save();
    ctx.globalAlpha = elemOpacity * 0.78;
    ctx.fillStyle = fill || (theme === 'dark' ? '#171A26' : '#F9FAFB');
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, 15);
    ctx.fill();

    ctx.globalAlpha = elemOpacity;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    if (!textHidden && el.text) {
      ctx.fillStyle = resolveElTextColor(el, theme, stroke);
      ctx.font = `700 ${el.fontSize || 15}px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(el.text.split('\n')[0], b.minX + 16, b.minY + 14, b.width - 32);
    }
    if (el.subtitle) {
      ctx.fillStyle = theme === 'dark' ? '#94A3B8' : '#64748B';
      ctx.font = `500 11.5px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(el.subtitle, b.minX + 16, b.minY + 35, b.width - 32);
    }
    if (typeof params.matrixQuadrantCount === 'number') {
      const count = params.matrixQuadrantCount;
      const badgeTxt = `${count} item${count === 1 ? '' : 's'}`;
      ctx.font = `600 10.5px ${fontName}`;
      const bw = Math.max(48, ctx.measureText(badgeTxt).width + 14);
      const bx = b.maxX - bw - 14;
      const by = b.minY + 13;
      ctx.fillStyle =
        count > 0
          ? theme === 'dark'
            ? 'rgba(255,255,255,0.12)'
            : 'rgba(15,23,42,0.06)'
          : theme === 'dark'
          ? 'rgba(255,255,255,0.05)'
          : 'rgba(15,23,42,0.035)';
      ctx.strokeStyle = stroke;
      ctx.globalAlpha = elemOpacity * (count > 0 ? 0.85 : 0.45);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 20, 10);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = elemOpacity;
      ctx.fillStyle = resolveElTextColor(el, theme, stroke);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeTxt, bx + bw / 2, by + 10.5);
    }
    ctx.restore();
    return true;
  }

  // 8. Pro Studio Swimlane Process Container (Rotated Vertical Actor Headers)
  if (variant === 'swimlane') {
    const lanes = el.swimlanes && el.swimlanes.length > 0 ? el.swimlanes : ['Client', 'API Tier', 'Data Tier'];
    const headerH = 34;
    const stripW = 38;
    const laneH = Math.max(40, (b.height - headerH) / lanes.length);

    ctx.save();
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : theme === 'dark' ? '#121620' : '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, 12);
    ctx.fill();

    // Top banner
    ctx.fillStyle = theme === 'dark' ? '#1E293B' : '#F1F5F9';
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, headerH, [12, 12, 0, 0]);
    ctx.fill();

    // Left vertical header strip background
    ctx.fillStyle = theme === 'dark' ? '#182030' : '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY + headerH, stripW, b.height - headerH, [0, 0, 0, 12]);
    ctx.fill();

    // Divider lines
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(b.minX, b.minY + headerH);
    ctx.lineTo(b.maxX, b.minY + headerH);
    ctx.moveTo(b.minX + stripW, b.minY + headerH);
    ctx.lineTo(b.minX + stripW, b.maxY);

    lanes.forEach((laneName, idx) => {
      const ly = b.minY + headerH + idx * laneH;
      if (idx > 0) {
        ctx.moveTo(b.minX, ly);
        ctx.lineTo(b.maxX, ly);
      }
    });
    ctx.stroke();

    // Rotated vertical actor labels
    lanes.forEach((laneName, idx) => {
      const centerY = b.minY + headerH + idx * laneH + laneH / 2;
      ctx.save();
      ctx.translate(b.minX + stripW / 2, centerY);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = theme === 'dark' ? '#CBD5E1' : '#334155';
      ctx.font = `700 11.5px ${fontName}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(laneName, 0, 0, laneH - 16);
      ctx.restore();
    });

    // Outer border
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.5, el.strokeWidth);
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, 12);
    ctx.stroke();

    if (!textHidden && el.text) {
      ctx.fillStyle = theme === 'dark' ? '#F8FAFC' : '#0F172A';
      ctx.font = `700 13px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.text.split('\n')[0], b.minX + 14, b.minY + headerH / 2, b.width - 28);
    }
    ctx.restore();
    return true;
  }

  // 9. Pro Studio Nested Dashed/Tinted VPC / Subnet / Region Boundary Frame & Sequence Control Blocks
  if (variant === 'vpc-boundary') {
    const isDark = theme === 'dark';
    const radius = el.borderRadius ?? 10;
    const rawLabel = !textHidden && el.text ? el.text.split('\n')[0] : 'VPC · Private Subnet';
    const parts = rawLabel.split('·').map((p) => p.trim()).filter(Boolean);
    const zoneTitle = parts[0] || rawLabel;
    const zoneMeta = parts.slice(1).join(' · ');
    const isSequenceBlock = el.roleLayer === 'SequenceBlock';
    const boundaryStroke = stroke || '#3B82F6';

    ctx.save();
    if (fill && fill !== 'transparent') {
      ctx.globalAlpha = elemOpacity * (isDark ? 0.2 : 0.78);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(b.minX, b.minY, b.width, b.height, radius);
      ctx.fill();
    }
    ctx.globalAlpha = elemOpacity;
    ctx.strokeStyle = boundaryStroke;
    ctx.lineWidth = Math.max(1.5, el.strokeWidth);
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, radius);
    ctx.stroke();
    ctx.setLineDash([]);

    if (isSequenceBlock) {
      // Authentic UML / Eraser notched pentagon operator tag (ALT / ELSE / OPT / LOOP)
      ctx.font = '700 10.5px "JetBrains Mono", ui-monospace, monospace';
      const opText = zoneTitle.toUpperCase();
      const opW = Math.max(46, ctx.measureText(opText).width + 20);
      const tagH = 22;
      ctx.fillStyle = boundaryStroke;
      ctx.beginPath();
      ctx.moveTo(b.minX, b.minY + 6);
      ctx.quadraticCurveTo(b.minX, b.minY, b.minX + 6, b.minY);
      ctx.lineTo(b.minX + opW + 6, b.minY);
      ctx.lineTo(b.minX + opW + 6, b.minY + tagH - 7);
      ctx.lineTo(b.minX + opW - 2, b.minY + tagH);
      ctx.lineTo(b.minX, b.minY + tagH);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(opText, b.minX + 10, b.minY + tagH / 2 + 0.5);

      if (zoneMeta) {
        const condText = `[${zoneMeta}]`;
        ctx.font = `600 10.5px "Plus Jakarta Sans", ${fontName}`;
        const condMaxW = Math.max(40, b.width - opW - 28);
        const condW = Math.min(condMaxW, ctx.measureText(condText).width + 12);
        const condX = b.minX + opW + 10;
        ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.94)';
        ctx.beginPath();
        ctx.roundRect(condX, b.minY + 3, condW, tagH - 6, 4);
        ctx.fill();
        ctx.fillStyle = isDark ? '#F1F5F9' : '#0F172A';
        ctx.fillText(condText, condX + 6, b.minY + tagH / 2 + 0.5, condW - 10);
      }
      ctx.restore();
      return true;
    }

    // Clean top-left Eraser-style header chip (vector icon + crisp zone label + monospace CIDR tag)
    const headerX = b.minX + 14;
    const headerY = b.minY + 18;
    const iconCol = isDark ? boundaryStroke : el.textColor || boundaryStroke;

    ctx.strokeStyle = iconCol;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(headerX, headerY - 5.5, 12, 11, 3);
    ctx.stroke();
    ctx.fillStyle = iconCol;
    ctx.beginPath();
    ctx.arc(headerX + 6, headerY, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `700 12px "Plus Jakarta Sans", ${fontName}`;
    ctx.fillStyle = isDark ? '#F1F5F9' : '#0F172A';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(zoneTitle, headerX + 18, headerY, Math.max(60, b.width - 44));

    if (zoneMeta) {
      const titleW = ctx.measureText(zoneTitle).width;
      const metaX = headerX + 18 + titleW + 8;
      if (metaX < b.maxX - 44) {
        ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
        const metaW = Math.min(b.maxX - metaX - 12, ctx.measureText(zoneMeta).width + 12);
        ctx.fillStyle = isDark ? 'rgba(59, 130, 246, 0.16)' : 'rgba(255, 255, 255, 0.9)';
        ctx.strokeStyle = isDark ? 'rgba(96, 165, 250, 0.3)' : 'rgba(15, 23, 42, 0.10)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(metaX, headerY - 9, metaW, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = iconCol;
        ctx.fillText(zoneMeta, metaX + 6, headerY + 0.5, metaW - 10);
      }
    }
    ctx.restore();
    return true;
  }

  // 9b. Stakeholder Status Badge ("Draft", "In Review", "Approved", "Blocked")
  if (variant === 'status-badge') {
    const isDark = theme === 'dark';
    const rawText = (el.text || 'In Review').replace(/^●\s*/, '').trim();
    const lower = rawText.toLowerCase();
    const dotCol =
      lower.includes('approved')
        ? '#10B981'
        : lower.includes('blocked')
        ? '#EF4444'
        : lower.includes('review')
        ? '#2563EB'
        : '#64748B';

    ctx.save();
    ctx.globalAlpha = elemOpacity;
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : isDark ? '#172235' : '#EFF6FF';
    ctx.strokeStyle = isDark ? '#2D3B55' : '#BFDBFE';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, Math.min(b.width, b.height) / 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = dotCol;
    ctx.beginPath();
    ctx.arc(b.minX + 13, b.centerY, 3.5, 0, Math.PI * 2);
    ctx.fill();

    if (!textHidden) {
      ctx.fillStyle = resolveElTextColor(el, theme, isDark ? '#F0F6FC' : '#0F172A');
      ctx.font = `600 ${el.fontSize || 11.5}px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(rawText, b.minX + 23, b.centerY + 0.5, Math.max(30, b.width - 32));
    }
    ctx.restore();
    return true;
  }

  // 9c. Wireframe Top Navbar Block
  if (variant === 'wire-navbar') {
    const isDark = theme === 'dark';
    ctx.save();
    ctx.globalAlpha = elemOpacity;
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : isDark ? '#161B22' : '#FFFFFF';
    ctx.strokeStyle = stroke || (isDark ? '#3B4557' : '#CBD5E1');
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, 8);
    ctx.fill();
    ctx.stroke();

    // Brand square icon on left
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(b.minX + 12, b.centerY - 8, 16, 16, 4);
    ctx.fill();

    // Mini CTA button on right
    const ctaW = 58;
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(b.maxX - ctaW - 10, b.centerY - 10, ctaW, 20, 5);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 10px ${fontName}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Sign In', b.maxX - ctaW / 2 - 10, b.centerY + 0.5);

    if (!textHidden) {
      const navLabel = (el.text || 'Brand   Product   Docs   Pricing')
        .replace(/\[\s*Sign\s*In\s*\]/i, '')
        .replace(/\s*[·|]\s*$/g, '')
        .trim();
      ctx.fillStyle = resolveElTextColor(el, theme, isDark ? '#F0F6FC' : '#0F172A');
      ctx.font = `600 ${el.fontSize || 11.5}px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.fillText(navLabel, b.minX + 36, b.centerY + 0.5, Math.max(40, b.width - 116));
    }
    ctx.restore();
    return true;
  }

  // 9d. Wireframe Circular Avatar Block
  if (variant === 'wire-avatar') {
    const isDark = theme === 'dark';
    const r = Math.min(b.width, b.height) / 2;
    ctx.save();
    ctx.globalAlpha = elemOpacity;
    ctx.fillStyle = fill && fill !== 'transparent' ? fill : isDark ? '#172554' : '#EFF6FF';
    ctx.strokeStyle = stroke || accentHex;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.arc(b.centerX, b.centerY, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!textHidden) {
      ctx.fillStyle = resolveElTextColor(el, theme, accentHex);
      ctx.font = `700 ${Math.max(12, Math.round(r * 0.52))}px ${fontName}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((el.text || 'AK').slice(0, 3), b.centerX, b.centerY + 0.5);
    }
    ctx.restore();
    return true;
  }

  // 10. Pro Studio Attachable Metric / SLA Pill
  if (variant === 'sla-pill') {
    const label = el.slaMetric || el.text || 'p99: 12ms · 15k RPS';
    const combined = `${label} ${el.statusTag || ''}`;
    const p99Match = combined.match(/p99[^0-9]*([0-9]+(?:\.[0-9]+)?)\s*(ms|s)/i);
    const pctMatch = combined.match(/([0-9]+(?:\.[0-9]+)?)\s*%/);
    const p99Ms = p99Match
      ? p99Match[2].toLowerCase() === 's'
        ? parseFloat(p99Match[1]) * 1000
        : parseFloat(p99Match[1])
      : null;
    const pctVal = pctMatch ? parseFloat(pctMatch[1]) : null;
    const isRedStroke = ['#ef4444', '#dc2626', '#b91c1c', '#991b1b'].includes(
      (el.strokeColor || '').toLowerCase()
    );
    const isAmberStroke = ['#f59e0b', '#d97706', '#b45309'].includes(
      (el.strokeColor || '').toLowerCase()
    );

    const isBreach =
      isRedStroke ||
      /breach|outage|down|crit|fail|5xx/i.test(combined) ||
      (p99Ms !== null && p99Ms >= 150) ||
      (pctVal !== null && pctVal < 99.8);
    const isDegraded =
      !isBreach &&
      (el.healthStatus === 'degraded' ||
        isAmberStroke ||
        /degrad|warn|slow|staging/i.test(combined) ||
        (p99Ms !== null && p99Ms >= 80));

    const defaultFill = isBreach
      ? theme === 'dark'
        ? '#7F1D1D'
        : '#FEF2F2'
      : isDegraded
      ? theme === 'dark'
        ? '#78350F'
        : '#FFFBEB'
      : theme === 'dark'
      ? '#064E3B'
      : '#ECFDF5';
    const defaultStroke = isBreach ? '#DC2626' : isDegraded ? '#D97706' : '#059669';
    const dotColor = isBreach ? '#EF4444' : isDegraded ? '#F59E0B' : '#10B981';

    ctx.save();
    ctx.fillStyle = fill || defaultFill;
    ctx.strokeStyle = stroke || defaultStroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, Math.min(b.width, b.height) / 2);
    ctx.fill();
    ctx.stroke();

    // Live health pulse dot
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(b.minX + 14, b.centerY, 4, 0, Math.PI * 2);
    ctx.fill();

    if (!textHidden) {
      ctx.fillStyle = resolveElTextColor(el, theme, stroke);
      ctx.font = '700 11px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, b.minX + 24, b.centerY + 0.5, Math.max(40, b.width - 34));
    }
    ctx.restore();
    return true;
  }

  // 11. Architect 1-Click Color-Coded Diagram Legend Card
  if (variant === 'legend-card') {
    const isDark = theme === 'dark';
    const radius = el.borderRadius ?? 6;
    const rows = el.tableData?.rows || [];
    const headerRow = rows[0]?.[0] === '__HEADER__' ? rows[0] : null;
    const items = headerRow ? rows.slice(1) : rows;
    const title = headerRow?.[1] || 'DIAGRAM LEGEND';
    const protoLine = headerRow?.[2] || el.subtitle || 'HTTPS · gRPC · SQL';

    ctx.save();
    ctx.globalAlpha = elemOpacity;
    ctx.fillStyle = isDark ? 'rgba(17, 27, 46, 0.94)' : '#FFFFFF';
    ctx.strokeStyle = isDark ? '#38BDF8' : '#2563EB';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, radius);
    ctx.fill();
    ctx.stroke();

    // Header band
    ctx.fillStyle = isDark ? '#162540' : '#EFF6FF';
    ctx.beginPath();
    ctx.roundRect(b.minX + 1, b.minY + 1, b.width - 2, 30, [radius - 1, radius - 1, 0, 0]);
    ctx.fill();

    ctx.fillStyle = isDark ? '#7DD3FC' : '#1D4ED8';
    ctx.font = '700 10.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, b.minX + 12, b.minY + 16, b.width - 24);

    // Color-coded legend entries
    let rowY = b.minY + 46;
    for (const row of items) {
      if (rowY > b.maxY - 26) break;
      const swatchColor = row[0] || '#2563EB';
      const label = row[1] || 'Component';
      const countText = row[2] || '';

      ctx.fillStyle = swatchColor;
      ctx.beginPath();
      ctx.roundRect(b.minX + 12, rowY - 5.5, 11, 11, 3);
      ctx.fill();

      ctx.fillStyle = isDark ? '#F8FAFC' : '#0F172A';
      ctx.font = `600 11.5px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, b.minX + 30, rowY, b.width - 104);

      if (countText) {
        ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
        ctx.font = '500 10px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(countText, b.maxX - 12, rowY);
      }
      rowY += 24;
    }

    // Protocol footer bar
    ctx.strokeStyle = isDark ? 'rgba(56,189,248,0.22)' : '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(b.minX + 10, b.maxY - 24);
    ctx.lineTo(b.maxX - 10, b.maxY - 24);
    ctx.stroke();

    ctx.fillStyle = isDark ? '#94A3B8' : '#475569';
    ctx.font = '600 9.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`PROTOCOLS: ${protoLine}`, b.minX + 12, b.maxY - 12, b.width - 24);
    ctx.restore();
    return true;
  }

  return false;
}

/**
 * Draws the Workshop Dot-Voting "+1 Vote" interactive pill and vote count/dots
 * STRICTLY gated to Workshop mode while Dot-Voting is actively turned ON (or showing winners).
 * NEVER renders in Sketch or Architect modes.
 */
export function drawWorkshopVoteOverlay(
  ctx: CanvasRenderingContext2D,
  el: ExcalidrawElement,
  b: BoundsRect,
  theme: 'light' | 'dark',
  accentHex: string,
  votingSession?: DotVotingSession,
  isWorkshopMode = false,
  voteRank?: number
): void {
  if (!isWorkshopMode) return;
  if (el.locked || el.shapeVariant === 'matrix-2x2' || el.shapeVariant === 'section-banner') return;
  if (el.type !== 'sticky' && el.type !== 'rectangle') return;

  const isVotingActive = Boolean(votingSession?.active);
  const isBlind = Boolean(votingSession?.blindMode);
  const showWinners = Boolean(votingSession?.showWinners) && !isBlind;
  const isWinner = Boolean(showWinners && votingSession?.winnerIds?.includes(el.id));
  const aggregateVotes = el.voteDots?.length ?? el.votes ?? 0;
  const myVotes = votingSession?.myVotesByElement?.[el.id] ?? 0;
  const isBrightAccent = /^#(dc|dd|de|df|e|f)/i.test(accentHex) || accentHex.toLowerCase() === '#dceeb1';
  const onAccentInk = isBrightAccent ? '#0A0A0B' : '#FFFFFF';

  // Highlight winner ring & rank pill (#1, #2, #3) ONLY when revealed (never during blind mode)
  if (showWinners && aggregateVotes > 0 && (isWinner || (voteRank && voteRank <= 3))) {
    const rankNum = voteRank || (isWinner ? 1 : 0);
    const pillColor =
      rankNum === 1 ? '#F59E0B' : rankNum === 2 ? '#64748B' : rankNum === 3 ? '#B45309' : accentHex;
    const rankLabel = rankNum === 1 ? `#1 ★` : rankNum > 0 ? `#${rankNum}` : `★ TOP`;

    ctx.save();
    if (isWinner || rankNum === 1) {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3.5;
      ctx.shadowColor = 'rgba(245, 158, 11, 0.38)';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.roundRect(b.minX - 5, b.minY - 5, b.width + 10, b.height + 10, 18);
      ctx.stroke();
      ctx.shadowColor = 'transparent';
    }

    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    const rw = Math.max(38, ctx.measureText(rankLabel).width + 14);
    ctx.fillStyle = pillColor;
    ctx.beginPath();
    ctx.roundRect(b.minX + 8, b.minY - 12, rw, 20, 10);
    ctx.fill();
    ctx.fillStyle = rankNum > 3 && isBrightAccent ? '#0A0A0B' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rankLabel, b.minX + 8 + rw / 2, b.minY - 1.5);
    ctx.restore();
  }

  // Only show "+1 Vote" badge & live vote dots while Dot-Voting is actively ON (or when winners are revealed)
  if (!isVotingActive && !showWinners) return;

  ctx.save();
  if (isVotingActive) {
    const label = isBlind
      ? myVotes > 0
        ? `My vote: ${myVotes} 🔒`
        : '+1 Vote'
      : aggregateVotes > 0
      ? `+1 Vote · ${aggregateVotes}`
      : '+1 Vote';
    const hasMyOrVisible = isBlind ? myVotes > 0 : aggregateVotes > 0;
    ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
    const pillW = Math.max(60, ctx.measureText(label).width + 18);
    const pillH = 22;
    const px = b.maxX - pillW - 6;
    const py = b.minY - 11;

    ctx.shadowColor = theme === 'dark' ? 'rgba(0,0,0,0.45)' : 'rgba(99,102,241,0.28)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = hasMyOrVisible ? accentHex : theme === 'dark' ? '#312E81' : '#6366F1';
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 11);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = theme === 'dark' ? '#A5B4FC' : '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = hasMyOrVisible ? onAccentInk : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, px + pillW / 2, py + pillH / 2 + 0.5);

    // Draw secret lock badge cleanly ONLY for the local user's own blind votes (never reveal peers' votes!)
    if (isBlind && myVotes > 0) {
      const secretTxt = `🔒 ${myVotes} Private`;
      ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
      const sw = Math.max(70, ctx.measureText(secretTxt).width + 14);
      const sx = b.minX + 6;
      const sy = b.minY - 10;
      ctx.fillStyle = theme === 'dark' ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.95)';
      ctx.strokeStyle = theme === 'dark' ? 'rgba(148, 163, 184, 0.45)' : 'rgba(100, 116, 139, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, 19, 9.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = theme === 'dark' ? '#E2E8F0' : '#334155';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(secretTxt, sx + sw / 2, sy + 9.5);
    }

    // Draw aggregate vote dots along top-left rim ONLY when voting is open/not blind
    if (aggregateVotes > 0 && !isBlind) {
      const dots =
        el.voteDots && el.voteDots.length > 0
          ? el.voteDots
          : Array.from({ length: Math.min(6, aggregateVotes) }, () => accentHex);
      dots.slice(0, 5).forEach((dotCol, idx) => {
        const dx = b.minX + 14 + idx * 12;
        const dy = b.minY - 1;
        ctx.fillStyle = dotCol;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(dx, dy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }
  } else if (showWinners && aggregateVotes > 0) {
    // Voting turned off, showing winner tallies cleanly
    const badgeText = `${aggregateVotes} vote${aggregateVotes === 1 ? '' : 's'}`;
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    const pw = Math.max(46, ctx.measureText(badgeText).width + 14);
    const px = b.maxX - pw - 6;
    const py = b.minY - 10;
    ctx.fillStyle = isWinner ? '#F59E0B' : accentHex;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, 20, 10);
    ctx.fill();
    ctx.fillStyle = !isWinner && isBrightAccent ? '#0A0A0B' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, px + pw / 2, py + 10.5);
  }
  ctx.restore();
}

/**
 * Draws Smart Sticky Note extras: subtle corner fold, editable @author badge,
 * emoji Reaction sticker pills, and Private Brainstorm hidden indicator.
 * Note: Dot-Voting "+1 Vote" badges are strictly drawn via drawWorkshopVoteOverlay ONLY when Workshop voting is ON.
 */
export function drawElementReactionPills(
  ctx: CanvasRenderingContext2D,
  el: ExcalidrawElement,
  b: BoundsRect,
  theme: 'light' | 'dark',
  popScale = 1
): void {
  const reactionEntries = el.reactions
    ? Object.entries(el.reactions).filter(([, count]) => count > 0)
    : [];
  if (reactionEntries.length === 0) return;
  ctx.save();
  let cursorX = b.maxX - 14;
  const ry = b.maxY - 22;
  ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
  reactionEntries.slice(0, 4).forEach(([emoji, count]) => {
    const txt = `${emoji} ${count}`;
    const pw = ctx.measureText(txt).width + 12;
    const px = cursorX - pw;
    const cx = px + pw / 2;
    const cy = ry + 9;
    ctx.save();
    if (popScale !== 1) {
      ctx.translate(cx, cy);
      ctx.scale(popScale, popScale);
      ctx.translate(-cx, -cy);
    }
    ctx.fillStyle = theme === 'dark' ? '#1E2030' : '#FFFFFF';
    ctx.strokeStyle = theme === 'dark' ? 'rgba(255,255,255,0.2)' : 'rgba(17,24,39,0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(px, ry, pw, 18, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = theme === 'dark' ? '#F8FAFC' : '#111827';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, cx, cy + 0.5);
    ctx.restore();
    cursorX = px - 4;
  });
  ctx.restore();
}

export function drawSmartStickyExtras(
  ctx: CanvasRenderingContext2D,
  el: ExcalidrawElement,
  b: BoundsRect,
  theme: 'light' | 'dark',
  accentHex: string,
  votingSession?: DotVotingSession,
  isWorkshopMode = false,
  privateBrainstormActive = false,
  voteRank?: number,
  popScale = 1,
  showStickyAuthors = true
): void {
  if (el.type !== 'sticky' && el.shapeVariant !== 'sticky') return;

  // 1. Subtle bottom-right curled fold triangle
  const fold = Math.min(16, Math.max(10, Math.min(b.width, b.height) * 0.09));
  ctx.save();
  ctx.fillStyle = theme === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(17,24,39,0.07)';
  ctx.beginPath();
  ctx.moveTo(b.maxX - fold, b.maxY);
  ctx.lineTo(b.maxX, b.maxY - fold);
  ctx.lineTo(b.maxX - fold, b.maxY - fold);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2. Private / Blind Brainstorm badge when hidden in Workshop
  if (isWorkshopMode && privateBrainstormActive) {
    ctx.save();
    const label = 'Private · Hidden';
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    const pw = ctx.measureText(label).width + 18;
    const px = b.centerX - pw / 2;
    const py = b.centerY - 11;
    ctx.fillStyle = theme === 'dark' ? 'rgba(18,19,26,0.92)' : 'rgba(255,255,255,0.96)';
    ctx.strokeStyle = theme === 'dark' ? 'rgba(129,140,248,0.55)' : 'rgba(99,102,241,0.45)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, 22, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = theme === 'dark' ? '#C7D2FE' : '#4F46E5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, b.centerX, b.centerY + 0.5);
    ctx.restore();
  }

  // 3. FigJam-style clean author footer bottom-left
  const resolvedAuthor = el.authorName || el.author;
  if (showStickyAuthors && resolvedAuthor && !el.hideAuthor) {
    ctx.save();
    ctx.font = '600 11px "DM Sans", "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = theme === 'dark' ? 'rgba(241,245,249,0.68)' : 'rgba(30,30,30,0.58)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(resolvedAuthor, b.minX + 14, b.maxY - 16, b.width * 0.52);
    ctx.restore();
  }

  // 4. Reaction sticker pills bottom-right
  drawElementReactionPills(ctx, el, b, theme, popScale);

  // 5. Workshop-exclusive Dot-Voting overlay (strictly hidden in Sketch/Architect & when Voting is OFF)
  drawWorkshopVoteOverlay(ctx, el, b, theme, accentHex, votingSession, isWorkshopMode, voteRank);

  // 6. Planning Poker Estimate / RICE Score compact corner tag (when assigned)
  if (el.estimationPoints || typeof el.riceScore === 'number') {
    const label = el.estimationPoints
      ? `${el.estimationPoints} pt${el.estimationPoints === '1' ? '' : 's'}`
      : `RICE ${el.riceScore}`;
    ctx.save();
    ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace';
    const pw = Math.max(34, ctx.measureText(label).width + 12);
    const hasReactions = Array.isArray(el.reactions) && el.reactions.length > 0;
    const px = b.maxX - pw - 26;
    const py = hasReactions ? b.maxY - 48 : b.maxY - 26;
    ctx.fillStyle = theme === 'dark' ? 'rgba(30,41,59,0.92)' : 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = theme === 'dark' ? 'rgba(129,140,248,0.45)' : 'rgba(79,70,229,0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = theme === 'dark' ? '#C7D2FE' : '#4338CA';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, px + pw / 2, py + 9.5);
    ctx.restore();
  }
}

/**
 * Computes auto-scaled sticky font size when el.type === 'sticky'.
 */
export function resolveStickyAutoFontSize(el: ExcalidrawElement): number {
  if (el.type !== 'sticky') return el.fontSize || 15;
  return computeStickySmartFontSize(el.text || '', Math.abs(el.width), Math.abs(el.height));
}

/**
 * Draws optional C4 health status tag in top-right of C4 cards.
 */
export function drawC4HealthStatusTag(
  ctx: CanvasRenderingContext2D,
  el: ExcalidrawElement,
  b: BoundsRect,
  theme: 'light' | 'dark'
): void {
  const isDark = theme === 'dark';

  // Optional top-left monospace Role / Layer micro-badge (only on tall cards >= 106px so 76px Eraser cards stay clean)
  if (el.roleLayer && b.width >= 160 && b.height >= 106 && el.shapeVariant !== 'legend-card' && el.shapeVariant !== 'sla-pill') {
    ctx.save();
    const roleText = el.roleLayer.toUpperCase().slice(0, 18);
    ctx.font = '700 8px "JetBrains Mono", ui-monospace, monospace';
    const rw = Math.min(b.width * 0.58, ctx.measureText(roleText).width + 10);
    const rx = b.minX + 8;
    const ry = b.minY + 6;
    ctx.fillStyle = isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(37, 99, 235, 0.09)';
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, 14, 3);
    ctx.fill();
    ctx.fillStyle = isDark ? '#7DD3FC' : '#1D4ED8';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(roleText, rx + 5, ry + 7.5, rw - 8);
    ctx.restore();
  }

  // Optional bottom-right monospace SLA / Protocol badge on tall Architect cards (avoid colliding with subtitle or #tags)
  if (el.slaMetric && el.shapeVariant !== 'sla-pill' && b.width >= 160 && (b.height >= 92 || !el.subtitle)) {
    ctx.save();
    const slaText = el.slaMetric.slice(0, 20);
    ctx.font = '700 8.5px "JetBrains Mono", ui-monospace, monospace';
    const sw = Math.min(b.width - 16, ctx.measureText(slaText).width + 12);
    const hasTags = Boolean(el.tags && el.tags.length > 0 && el.shapeVariant !== 'erd-table');
    const tagReserveW = hasTags ? Math.min(90, ctx.measureText(`#${el.tags![0].replace(/^#/, '')}`).width + 20) : 0;
    const sx = b.maxX - sw - 8 - tagReserveW;
    const sy = b.maxY - 19;
    if (sx > b.minX + 8) {
      ctx.fillStyle = isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(5, 150, 105, 0.11)';
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, 14, 3);
      ctx.fill();
      ctx.fillStyle = isDark ? '#6EE7B7' : '#047857';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(slaText, sx + sw / 2, sy + 7.5, sw - 6);
    }
    ctx.restore();
  }

  if (!el.healthStatus) return;
  const map: Record<NonNullable<ExcalidrawElement['healthStatus']>, { dot: string; label: string }> = {
    production: { dot: '#10B981', label: 'PROD' },
    healthy: { dot: '#10B981', label: 'OK' },
    staging: { dot: '#0EA5E9', label: 'STAGE' },
    degraded: { dot: '#F43F5E', label: 'WARN' },
  };
  const info = map[el.healthStatus];
  if (!info) return;

  ctx.save();
  ctx.font = '700 8.5px "JetBrains Mono", ui-monospace, monospace';
  const tw = ctx.measureText(info.label).width + 18;
  const px = b.maxX - tw - 8;
  const py = b.minY + 6;
  ctx.fillStyle = isDark ? 'rgba(11,18,33,0.82)' : 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.roundRect(px, py, tw, 15, 4);
  ctx.fill();

  ctx.fillStyle = info.dot;
  ctx.beginPath();
  ctx.arc(px + 7, py + 7.5, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isDark ? '#E2E8F0' : '#334155';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(info.label, px + 13, py + 8);
  ctx.restore();
}
