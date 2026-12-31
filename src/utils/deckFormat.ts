/**
 * Shared formatting, platform shortcut, readable naming, and free-space placement
 * utilities for Calque Deck (spec pages 4, 6, 15-16).
 */

export type DeckRect = { x: number; y: number; w: number; h: number };

/** Never renders "-0" or "-0.0"; trims redundant trailing zeros only when decimals=0. */
export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Number(value.toFixed(decimals));
  const clean = rounded === 0 ? 0 : rounded;
  if (decimals <= 0) return String(clean);
  // Keep meaningful precision without emitting "-0.0"
  const fixed = clean.toFixed(decimals);
  return clean === 0 ? '0' : fixed.replace(/\.?0+$/, '') || '0';
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const plat =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent ||
    '';
  return /mac|iphone|ipad|ipod/i.test(plat);
}

/** Platform-correct shortcut labels (e.g. "Alt+J" on Windows/Linux, "⌥J" on macOS). */
export function shortcutLabel(
  keys: { mod?: boolean; alt?: boolean; shift?: boolean; key: string },
  isMac: boolean = isMacPlatform()
): string {
  const parts: string[] = [];
  if (keys.mod) parts.push(isMac ? '⌘' : 'Ctrl');
  if (keys.alt) parts.push(isMac ? '⌥' : 'Alt');
  if (keys.shift) parts.push(isMac ? '⇧' : 'Shift');
  parts.push(keys.key.length === 1 ? keys.key.toUpperCase() : keys.key);
  return parts.join(isMac ? '' : '+');
}

const rectsHit = (a: DeckRect, b: DeckRect, gap: number): boolean =>
  a.x < b.x + b.w + gap &&
  a.x + a.w + gap > b.x &&
  a.y < b.y + b.h + gap &&
  a.y + a.h + gap > b.y;

/**
 * Scan the slide on an 8px grid for the first clear rectangle leaving `margin`
 * around slide edges and `gap` around existing visible layers.
 * Falls back to centering only when the entire page is occupied.
 */
export function freeSpot(
  size: { w: number; h: number },
  page: DeckRect,
  taken: DeckRect[],
  margin = 64,
  gap = 16
): DeckRect {
  const effW = Math.min(size.w, Math.max(40, page.w - 32));
  const effH = Math.min(size.h, Math.max(24, page.h - 32));
  const maxX = page.x + page.w - margin;
  const maxY = page.y + page.h - margin;

  for (let y = page.y + margin; y + effH <= maxY; y += 8) {
    for (let x = page.x + margin; x + effW <= maxX; x += 8) {
      const spot: DeckRect = { x, y, w: effW, h: effH };
      if (!taken.some((t) => rectsHit(spot, t, gap))) return spot;
    }
  }

  // Secondary pass with tighter margin/gap before overlapping center
  const tightMargin = Math.min(24, margin);
  const tightGap = Math.min(8, gap);
  for (let y = page.y + tightMargin; y + effH <= page.y + page.h - tightMargin; y += 8) {
    for (let x = page.x + tightMargin; x + effW <= page.x + page.w - tightMargin; x += 8) {
      const spot: DeckRect = { x, y, w: effW, h: effH };
      if (!taken.some((t) => rectsHit(spot, t, tightGap))) return spot;
    }
  }

  // Page is full: center it
  return {
    x: Math.round(page.x + (page.w - effW) / 2),
    y: Math.round(page.y + (page.h - effH) / 2),
    w: effW,
    h: effH,
  };
}

/** Human-readable fallback name for a canvas element (never bare lowercase "image"/"text"). */
export function getReadableElementName(el: {
  name?: string;
  kind: string;
  text?: string;
  alt?: string;
  shapeType?: string;
  chartData?: { title?: string; chartType?: string } | object;
}): string {
  const custom = el.name?.trim();
  if (custom) return custom;
  if (el.kind === 'text' || el.kind === 'link') {
    const snippet = (el.text || '').replace(/\s+/g, ' ').trim();
    if (snippet) return snippet.length > 28 ? `${snippet.slice(0, 27)}…` : snippet;
    return el.kind === 'link' ? 'Link' : 'Text box';
  }
  if (el.kind === 'image') {
    const alt = el.alt?.trim();
    if (alt) return alt.length > 28 ? `${alt.slice(0, 27)}…` : alt;
    return 'Image';
  }
  if (el.kind === 'chart') {
    const cd = el.chartData as { title?: string } | undefined;
    return cd?.title?.trim() || 'Chart';
  }
  if (el.kind === 'table') return 'Table';
  if (el.kind === 'video') return 'Video';
  if (el.kind === 'audio') return 'Audio';
  if (el.kind === 'icon') return 'Icon';
  if (el.kind === 'shape') return el.shapeType ? `${el.shapeType[0].toUpperCase()}${el.shapeType.slice(1)} shape` : 'Shape';
  if (el.kind === 'qr') return 'QR code';
  return 'Layer';
}

/**
 * Estimate visible rendered glyph bounds inside a text box so sparse headings
 * do not falsely trigger overlap errors across trailing empty horizontal space.
 */
export function getVisibleElementBounds(el: {
  kind: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  fontSize?: number;
  lineHeight?: number;
  align?: 'left' | 'center' | 'right';
}): DeckRect {
  if (el.kind !== 'text' && el.kind !== 'link') {
    return { x: el.x, y: el.y, w: el.width, h: el.height };
  }
  const raw = (el.text || '').trim();
  if (!raw) return { x: el.x, y: el.y, w: el.width, h: el.height };
  const fontSize = el.fontSize || 24;
  const lineH = fontSize * (el.lineHeight || 1.2);
  const lines = raw.split('\n');
  const approxCharW = fontSize * 0.52;
  let maxLineW = 0;
  let wrappedLines = 0;
  for (const line of lines) {
    const estW = line.length * approxCharW;
    const wraps = Math.max(1, Math.ceil(estW / Math.max(40, el.width)));
    wrappedLines += wraps;
    maxLineW = Math.max(maxLineW, Math.min(el.width, wraps > 1 ? el.width : estW));
  }
  const w = Math.max(24, Math.min(el.width, maxLineW));
  const h = Math.max(fontSize, Math.min(el.height, wrappedLines * lineH));
  const align = el.align || 'left';
  const x =
    align === 'center'
      ? el.x + (el.width - w) / 2
      : align === 'right'
        ? el.x + (el.width - w)
        : el.x;
  return { x, y: el.y, w, h };
}

/**
 * Safe recursive-descent arithmetic evaluator for numeric inspector inputs
 * (supports +, -, *, /, parentheses — zero eval/Function).
 * Example: "760/2" -> 380, "100+24*2" -> 148.
 */
export function evaluateMathExpression(raw: string): number | null {
  const cleaned = raw.replace(/[%pxem°×,\s]+/gi, '');
  if (!cleaned || /[^0-9.+\-*/()]/.test(cleaned)) return null;
  let pos = 0;

  const parseExpr = (): number => {
    let val = parseTerm();
    while (pos < cleaned.length && (cleaned[pos] === '+' || cleaned[pos] === '-')) {
      const op = cleaned[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parseFactor();
    while (pos < cleaned.length && (cleaned[pos] === '*' || cleaned[pos] === '/')) {
      const op = cleaned[pos++];
      const rhs = parseFactor();
      if (op === '/' && rhs === 0) return NaN;
      val = op === '*' ? val * rhs : val / rhs;
    }
    return val;
  };

  const parseFactor = (): number => {
    if (cleaned[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (cleaned[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    if (cleaned[pos] === '(') {
      pos++;
      const inner = parseExpr();
      if (cleaned[pos] !== ')') return NaN;
      pos++;
      return inner;
    }
    const start = pos;
    let dots = 0;
    while (pos < cleaned.length && (/[0-9]/.test(cleaned[pos]) || cleaned[pos] === '.')) {
      if (cleaned[pos] === '.') dots++;
      pos++;
    }
    if (pos === start || dots > 1) return NaN;
    return Number(cleaned.slice(start, pos));
  };

  const out = parseExpr();
  if (pos !== cleaned.length || !Number.isFinite(out)) return null;
  return out === 0 ? 0 : out;
}
