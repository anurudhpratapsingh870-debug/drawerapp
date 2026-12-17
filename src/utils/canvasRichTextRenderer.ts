import { ExcalidrawElement, Point } from '../types/excalidraw';
import { BoundsRect, adaptColorForTheme } from './excalidrawGeometry';
import { computePointOnConnector } from './canvasProEngine';
import {
  RichBlockKind,
  RichTextRun,
  SafeTextBox,
  TextLinkHitRegion,
  computeStickySmartFontSize,
  getBlockHeadingScale,
  getEffectiveFontSize,
  getShapeSafeTextBox,
  layoutRichTextLines,
  parseRichTextBlocks,
  resolveFontStack,
} from './richTextEngine';

export function resolveDefaultTextAlign(
  el: Pick<ExcalidrawElement, 'type' | 'textAlign' | 'shapeVariant'>
): 'left' | 'center' | 'right' {
  if (el.shapeVariant === 'wire-input' && !el.textAlign) return 'left';
  if (el.textAlign) return el.textAlign;
  if (
    el.shapeVariant === 'wire-input' ||
    el.shapeVariant === 'wire-card' ||
    el.shapeVariant === 'wire-navbar' ||
    el.shapeVariant === 'wire-modal' ||
    el.shapeVariant === 'phone' ||
    el.shapeVariant === 'browser'
  ) {
    return 'left';
  }
  if (el.shapeVariant === 'wire-button' || el.shapeVariant === 'wire-avatar' || el.shapeVariant === 'wire-image') {
    return 'center';
  }
  if (el.type === 'sticky') return 'left';
  if (el.type === 'text') return 'left';
  return 'center';
}

export function resolveDefaultVerticalAlign(
  el: Pick<ExcalidrawElement, 'type' | 'verticalAlign' | 'shapeVariant'>
): 'top' | 'middle' | 'bottom' {
  if (el.verticalAlign) return el.verticalAlign;
  if (
    el.type === 'sticky' ||
    el.type === 'text' ||
    el.shapeVariant === 'wire-card' ||
    el.shapeVariant === 'wire-modal' ||
    el.shapeVariant === 'phone' ||
    el.shapeVariant === 'browser'
  ) {
    return 'top';
  }
  return 'middle';
}

function buildCanvasFont(
  fontSize: number,
  fontName: string,
  baseBold: boolean,
  baseItalic: boolean,
  run: RichTextRun,
  blockKind?: RichBlockKind
): string {
  const hScale = blockKind ? getBlockHeadingScale(blockKind) : 1;
  const isHeading = hScale > 1;
  const isBold = baseBold || run.bold || isHeading;
  const isItalic = baseItalic || run.italic;
  const weight = isBold ? '700' : '500';
  const style = isItalic ? 'italic ' : '';
  const family = run.code
    ? '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace'
    : fontName;
  const scaled = fontSize * hScale;
  const size = run.code ? Math.max(10, Math.round(scaled * 0.9 * 10) / 10) : Math.round(scaled * 10) / 10;
  return `${style}${weight} ${size}px ${family}`;
}

export interface ComputeRichLayoutResult {
  safeBox: SafeTextBox;
  fontSize: number;
  fontName: string;
  textAlign: 'left' | 'center' | 'right';
  verticalAlign: 'top' | 'middle' | 'bottom';
  layout: ReturnType<typeof layoutRichTextLines>;
  topY: number;
  linkRegions: TextLinkHitRegion[];
  checkboxRegions: { lineIndex: number; x: number; y: number; size: number }[];
}

export function computeElementRichTextRenderLayout(
  ctx: CanvasRenderingContext2D,
  el: ExcalidrawElement,
  b: BoundsRect
): ComputeRichLayoutResult {
  const fontName = resolveFontStack(el.fontFamily);
  const fontSize =
    el.type === 'sticky'
      ? computeStickySmartFontSize(el.text || '', Math.abs(el.width), Math.abs(el.height))
      : getEffectiveFontSize(el);

  const safeBox =
    el.type === 'arrow' || el.type === 'line'
      ? {
          x: b.centerX - 180,
          y: b.centerY - 40,
          width: 360,
          height: 80,
          paddingX: 8,
          paddingY: 4,
          bottomReserved: 0,
        }
      : getShapeSafeTextBox(el);

  const baseBold = el.fontWeight === 'bold' || el.type === 'text' ? el.fontWeight === 'bold' : false;
  const baseItalic = el.fontStyle === 'italic';
  const blocks = parseRichTextBlocks(el.text || '');
  const isConnector = el.type === 'arrow' || el.type === 'line';
  const autoWidth = isConnector || (el.type === 'text' && el.textAutoWidth === true);

  const layout = layoutRichTextLines(
    blocks,
    safeBox.width,
    fontSize,
    (txt, run, blockKind) => {
      ctx.font = buildCanvasFont(fontSize, fontName, baseBold, baseItalic, run, blockKind);
      return ctx.measureText(txt).width + (run.code && txt.length > 0 ? 8 : 0);
    },
    { autoWidth }
  );

  const textAlign = isConnector ? 'center' : resolveDefaultTextAlign(el);
  const verticalAlign = isConnector ? 'middle' : resolveDefaultVerticalAlign(el);
  const topY =
    verticalAlign === 'top'
      ? safeBox.y
      : verticalAlign === 'bottom'
      ? safeBox.y + Math.max(0, safeBox.height - layout.totalHeight)
      : safeBox.y + Math.max(0, (safeBox.height - layout.totalHeight) / 2);

  const linkRegions: TextLinkHitRegion[] = [];
  const checkboxRegions: { lineIndex: number; x: number; y: number; size: number }[] = [];

  let accLineY = topY;
  layout.lines.forEach((line) => {
    const lineH = layout.lineHeightPx * getBlockHeadingScale(line.blockKind);
    const centerY = accLineY + lineH / 2;
    accLineY += lineH;
    const lineStartX = isConnector
      ? b.centerX - line.totalWidth / 2
      : textAlign === 'left'
      ? safeBox.x
      : textAlign === 'right'
      ? safeBox.x + safeBox.width - line.totalWidth
      : safeBox.x + (safeBox.width - line.totalWidth) / 2;

    if (line.isFirstLineOfBlock && line.blockKind === 'checkbox') {
      const boxSize = Math.max(12, Math.min(15, Math.round(fontSize * 0.82)));
      checkboxRegions.push({
        lineIndex: line.lineIndex,
        x: lineStartX,
        y: centerY - boxSize / 2,
        size: boxSize,
      });
    }

    const bodyStartX = lineStartX + line.prefixWidth;
    line.runs.forEach((run) => {
      if (run.linkUrl) {
        linkRegions.push({
          url: run.linkUrl,
          label: run.text,
          x: bodyStartX + run.x,
          y: centerY - lineH / 2,
          width: Math.max(12, run.width),
          height: lineH,
        });
      }
    });
  });

  return {
    safeBox,
    fontSize,
    fontName,
    textAlign,
    verticalAlign,
    layout,
    topY,
    linkRegions,
    checkboxRegions,
  };
}

export function drawRichTextElementOnCanvas(params: {
  ctx: CanvasRenderingContext2D;
  el: ExcalidrawElement;
  b: BoundsRect;
  theme: 'light' | 'dark';
  stroke: string;
  accentHex: string;
  elemOpacity: number;
  canvasSurfaceBg: string;
  obstacles?: ExcalidrawElement[];
}): void {
  const { ctx, el, b, theme, stroke, accentHex, elemOpacity, canvasSurfaceBg, obstacles } = params;
  if (!el.text) return;

  ctx.save();
  const isConnector = el.type === 'arrow' || el.type === 'line';
  const baseBold = el.fontWeight === 'bold';
  const baseItalic = el.fontStyle === 'italic';
  const resolvedTextCol = el.textColor
    ? adaptColorForTheme(el.textColor, theme, 'stroke')
    : el.type === 'sticky'
    ? theme === 'dark'
      ? '#F8FAFC'
      : '#1E1E1E'
    : isConnector
    ? theme === 'dark'
      ? '#E2E8F0'
      : '#334155'
    : stroke;

  const computed = computeElementRichTextRenderLayout(ctx, el, b);
  const { safeBox, fontSize, fontName, textAlign, layout } = computed;
  let { topY } = computed;
  let connectorAnchor: Point | null = null;

  if (isConnector) {
    connectorAnchor = computePointOnConnector(el, el.labelPosition ?? 0.5, obstacles);
    const pillW = Math.max(40, Math.ceil(layout.maxLineWidth + 16));
    const pillH = Math.max(20, Math.ceil(layout.totalHeight + 6));
    topY = connectorAnchor.y - layout.totalHeight / 2;

    ctx.save();
    ctx.fillStyle = theme === 'dark' ? '#171C28' : '#FFFFFF';
    ctx.strokeStyle = theme === 'dark' ? '#334155' : '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.globalAlpha = elemOpacity;
    ctx.beginPath();
    ctx.roundRect(connectorAnchor.x - pillW / 2, connectorAnchor.y - pillH / 2, pillW, pillH, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (el.shapeVariant === 'actor') {
    topY = b.maxY - layout.totalHeight - 6;
  }

  // Optional element-wide highlight pill behind lines
  const hasBlockHighlight =
    el.textHighlightColor && el.textHighlightColor !== 'transparent';

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  let renderAccY = topY;
  layout.lines.forEach((line) => {
    const lineH = layout.lineHeightPx * getBlockHeadingScale(line.blockKind);
    const centerY = renderAccY + lineH / 2;
    renderAccY += lineH;
    if (!isConnector && el.type !== 'text' && (centerY < safeBox.y - 6 || centerY > safeBox.y + safeBox.height + 6)) {
      return;
    }

    const lineStartX = isConnector && connectorAnchor
      ? connectorAnchor.x - line.totalWidth / 2
      : textAlign === 'left'
      ? safeBox.x
      : textAlign === 'right'
      ? safeBox.x + safeBox.width - line.totalWidth
      : safeBox.x + (safeBox.width - line.totalWidth) / 2;

    if (hasBlockHighlight && line.plainLineText.trim().length > 0) {
      ctx.save();
      ctx.fillStyle = el.textHighlightColor!;
      ctx.globalAlpha = elemOpacity * 0.85;
      ctx.beginPath();
      ctx.roundRect(
        lineStartX - 4,
        centerY - layout.lineHeightPx * 0.42,
        line.totalWidth + 8,
        layout.lineHeightPx * 0.84,
        5
      );
      ctx.fill();
      ctx.restore();
    }

    // Draw list prefix
    if (line.isFirstLineOfBlock && line.prefixWidth > 0) {
      if (line.blockKind === 'checkbox') {
        const boxSize = Math.max(12, Math.min(15, Math.round(fontSize * 0.82)));
        const bx = lineStartX;
        const by = centerY - boxSize / 2;
        ctx.save();
        ctx.strokeStyle = line.checked ? accentHex : resolvedTextCol;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(bx, by, boxSize, boxSize, 3.5);
        if (line.checked) {
          ctx.fillStyle = accentHex;
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(bx + boxSize * 0.22, centerY);
          ctx.lineTo(bx + boxSize * 0.42, centerY + boxSize * 0.22);
          ctx.lineTo(bx + boxSize * 0.78, centerY - boxSize * 0.2);
          ctx.stroke();
        } else {
          ctx.stroke();
        }
        ctx.restore();
      } else if (line.blockKind === 'bullet') {
        ctx.save();
        ctx.fillStyle = resolvedTextCol;
        ctx.beginPath();
        ctx.arc(lineStartX + Math.max(4, fontSize * 0.28), centerY, Math.max(2.1, fontSize * 0.14), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (line.blockKind === 'numbered' && line.numberLabel) {
        ctx.save();
        ctx.fillStyle = resolvedTextCol;
        ctx.font = `600 ${fontSize}px ${fontName}`;
        ctx.fillText(line.numberLabel, lineStartX, centerY);
        ctx.restore();
      }
    }

    const bodyStartX = lineStartX + line.prefixWidth;

    line.runs.forEach((run) => {
      const rx = bodyStartX + run.x;
      const rw = run.width;
      const isCheckedLine = line.blockKind === 'checkbox' && line.checked;

      // Inline code pill, @mention tint, or highlight pill
      if (run.code && run.text.length > 0) {
        ctx.save();
        ctx.fillStyle = theme === 'dark' ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.07)';
        ctx.strokeStyle = theme === 'dark' ? 'rgba(148,163,184,0.32)' : 'rgba(15,23,42,0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(rx, centerY - layout.lineHeightPx * 0.38, rw, layout.lineHeightPx * 0.76, 4.5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (run.mention && run.text.length > 0) {
        ctx.save();
        ctx.fillStyle = theme === 'dark' ? 'rgba(99,102,241,0.24)' : 'rgba(79,70,229,0.10)';
        ctx.beginPath();
        ctx.roundRect(rx - 2, centerY - layout.lineHeightPx * 0.38, rw + 4, layout.lineHeightPx * 0.76, 4.5);
        ctx.fill();
        ctx.restore();
      } else if (run.highlight && run.text.length > 0) {
        ctx.save();
        ctx.fillStyle = theme === 'dark' ? 'rgba(250,204,21,0.32)' : '#FEF08A';
        ctx.beginPath();
        ctx.roundRect(rx - 1, centerY - layout.lineHeightPx * 0.38, rw + 2, layout.lineHeightPx * 0.76, 4);
        ctx.fill();
        ctx.restore();
      }

      ctx.font = buildCanvasFont(fontSize, fontName, baseBold, baseItalic, run, line.blockKind);
      ctx.fillStyle = run.linkUrl
        ? theme === 'dark'
          ? '#93C5FD'
          : '#2563EB'
        : run.mention
        ? theme === 'dark'
          ? '#A5B4FC'
          : '#4338CA'
        : isCheckedLine
        ? theme === 'dark'
          ? '#9CA3AF'
          : '#6B7280'
        : resolvedTextCol;

      const textDrawX = run.code ? rx + 4 : rx;
      ctx.fillText(run.text, textDrawX, centerY);

      if ((run.underline || run.linkUrl) && run.text.trim().length > 0) {
        ctx.save();
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(rx, centerY + fontSize * 0.45);
        ctx.lineTo(rx + rw, centerY + fontSize * 0.45);
        ctx.stroke();
        ctx.restore();
      }

      if ((run.strike || isCheckedLine) && run.text.trim().length > 0) {
        ctx.save();
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(rx, centerY);
        ctx.lineTo(rx + rw, centerY);
        ctx.stroke();
        ctx.restore();
      }
    });
  });

  ctx.restore();
}

export function hitTestRichTextLinkOnCanvas(
  el: ExcalidrawElement,
  worldPt: Point,
  ctx?: CanvasRenderingContext2D | null
): TextLinkHitRegion | null {
  if (!el.text || (!el.text.includes('http://') && !el.text.includes('https://'))) return null;
  if (!ctx) return null;
  const minX = Math.min(el.x, el.x + el.width);
  const minY = Math.min(el.y, el.y + el.height);
  const w = Math.abs(el.width);
  const h = Math.abs(el.height);
  const b: BoundsRect = {
    minX,
    minY,
    maxX: minX + w,
    maxY: minY + h,
    width: w,
    height: h,
    centerX: minX + w / 2,
    centerY: minY + h / 2,
  };
  const layout = computeElementRichTextRenderLayout(ctx, el, b);
  return (
    layout.linkRegions.find(
      (r) =>
        worldPt.x >= r.x - 3 &&
        worldPt.x <= r.x + r.width + 3 &&
        worldPt.y >= r.y - 2 &&
        worldPt.y <= r.y + r.height + 2
    ) || null
  );
}

export function hitTestRichTextCheckboxOnCanvas(
  el: ExcalidrawElement,
  worldPt: Point,
  ctx?: CanvasRenderingContext2D | null
): number | null {
  if (!el.text || !/^\s*\[(x|X| )\]/m.test(el.text) || !ctx) return null;
  const minX = Math.min(el.x, el.x + el.width);
  const minY = Math.min(el.y, el.y + el.height);
  const w = Math.abs(el.width);
  const h = Math.abs(el.height);
  const b: BoundsRect = {
    minX,
    minY,
    maxX: minX + w,
    maxY: minY + h,
    width: w,
    height: h,
    centerX: minX + w / 2,
    centerY: minY + h / 2,
  };
  const layout = computeElementRichTextRenderLayout(ctx, el, b);
  const hit = layout.checkboxRegions.find(
    (r) =>
      worldPt.x >= r.x - 6 &&
      worldPt.x <= r.x + r.size + 8 &&
      worldPt.y >= r.y - 6 &&
      worldPt.y <= r.y + r.size + 6
  );
  return hit ? hit.lineIndex : null;
}
