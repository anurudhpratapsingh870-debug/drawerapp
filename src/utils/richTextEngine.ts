import type { ExcalidrawElement, FontFamilyId, Point } from '../types/excalidraw.ts';

export const UNIFIED_TEXT_LINE_HEIGHT = 1.38;

export const STICKY_FONT_STEPS = [18, 15, 13, 11.5] as const;

export const TEXT_HIGHLIGHT_SWATCHES = [
  { id: 'none', label: 'None', color: 'transparent' },
  { id: 'amber', label: 'Amber', color: '#FEF08A' },
  { id: 'sky', label: 'Sky', color: '#BAE6FD' },
  { id: 'mint', label: 'Mint', color: '#BBF7D0' },
  { id: 'rose', label: 'Rose', color: '#FECDD3' },
  { id: 'violet', label: 'Violet', color: '#DDD6FE' },
] as const;

export interface SafeTextBox {
  x: number;
  y: number;
  width: number;
  height: number;
  paddingX: number;
  paddingY: number;
  bottomReserved: number;
}

export type RichBlockKind = 'paragraph' | 'bullet' | 'numbered' | 'checkbox' | 'h1' | 'h2' | 'h3';

export interface RichTextRun {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  code: boolean;
  highlight: boolean;
  mention?: boolean;
  linkUrl?: string;
}

export interface RichTextBlock {
  lineIndex: number;
  kind: RichBlockKind;
  checked?: boolean;
  numberLabel?: string;
  rawPrefixLength: number;
  rawLine: string;
  runs: RichTextRun[];
  plainBody: string;
}

export function getBlockHeadingScale(kind: RichBlockKind): number {
  if (kind === 'h1') return 1.42;
  if (kind === 'h2') return 1.22;
  if (kind === 'h3') return 1.08;
  return 1;
}

export interface PositionedRichRun extends RichTextRun {
  x: number;
  width: number;
}

export interface LaidOutRichLine {
  lineIndex: number;
  blockKind: RichBlockKind;
  isFirstLineOfBlock: boolean;
  checked?: boolean;
  numberLabel?: string;
  prefixWidth: number;
  contentWidth: number;
  totalWidth: number;
  runs: PositionedRichRun[];
  plainLineText: string;
  sourceStartOffset: number;
  sourceEndOffset: number;
}

export interface RichTextLayoutResult {
  lines: LaidOutRichLine[];
  lineHeightPx: number;
  maxLineWidth: number;
  totalHeight: number;
}

export interface TextLinkHitRegion {
  url: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const DEFAULT_PLACEHOLDER_SET = new Set([
  'new node',
  'type something...',
  'type something',
  'double-click to edit',
  'start',
  'step',
  'decision',
  'service',
  'label',
  'annotation note',
  'review note',
]);

export function isDefaultPlaceholderText(text?: string | null): boolean {
  const trimmed = (text || '').trim().toLowerCase();
  if (!trimmed) return false;
  return DEFAULT_PLACEHOLDER_SET.has(trimmed);
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizePastedPlainText(rawText: string): string {
  return (rawText || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ');
}

export function resolveFontStack(fontFamily?: FontFamilyId | number): string {
  switch (fontFamily) {
    case 7:
      return '"DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Plus Jakarta Sans", sans-serif';
    case 3:
      return '"Cascadia", "JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace';
    case 4:
      return '"Comic Shanns", "Lilita One", "Playfair Display", Georgia, serif';
    case 5:
    case 1:
      return '"Excalifont", "Caveat", "Kalam", cursive, sans-serif';
    case 6:
      return '"Dancing Script", "Excalifont", cursive';
    case 2:
    default:
      return '"Nunito", "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Plus Jakarta Sans", sans-serif';
  }
}

export function isHandFont(fontFamily?: FontFamilyId | number): boolean {
  return fontFamily === 1 || fontFamily === 5 || fontFamily === 6;
}

export function getEffectiveFontSize(el: Pick<ExcalidrawElement, 'type' | 'fontSize' | 'fontFamily' | 'text' | 'width' | 'height'>): number {
  const base =
    el.type === 'sticky'
      ? computeStickySmartFontSize(el.text || '', Math.abs(el.width), Math.abs(el.height))
      : el.fontSize || (el.type === 'text' ? 20 : 16);
  return el.fontFamily === 6 ? Math.round(base * 1.12 * 10) / 10 : base;
}

/**
 * Returns shape-aware safe text bounds in world coordinates.
 * Respects diamond/ellipse inscribed boxes, cylinder top-cap ellipses,
 * sticky note bottom author/reaction clearance, and rectangle 14px padding.
 */
export function getShapeSafeTextBox(
  el: Pick<ExcalidrawElement, 'type' | 'width' | 'height' | 'shapeVariant'> & {
    x?: number;
    y?: number;
  }
): SafeTextBox {
  const originX = el.x ?? 0;
  const originY = el.y ?? 0;
  const minX = Math.min(originX, originX + el.width);
  const minY = Math.min(originY, originY + el.height);
  const width = Math.abs(el.width);
  const height = Math.abs(el.height);
  const cx = minX + width / 2;
  const cy = minY + height / 2;

  if (el.type === 'diamond') {
    const safeW = Math.max(32, width * 0.66);
    const safeH = Math.max(24, height * 0.66);
    return {
      x: cx - safeW / 2,
      y: cy - safeH / 2,
      width: safeW,
      height: safeH,
      paddingX: 6,
      paddingY: 4,
      bottomReserved: 0,
    };
  }

  if (el.type === 'ellipse') {
    const safeW = Math.max(32, width * 0.76);
    const safeH = Math.max(24, height * 0.76);
    return {
      x: cx - safeW / 2,
      y: cy - safeH / 2,
      width: safeW,
      height: safeH,
      paddingX: 6,
      paddingY: 4,
      bottomReserved: 0,
    };
  }

  if (el.type === 'sticky') {
    const padX = 14;
    const padTop = 14;
    const bottomReserved = 34;
    return {
      x: minX + padX,
      y: minY + padTop,
      width: Math.max(40, width - padX * 2),
      height: Math.max(28, height - padTop - bottomReserved),
      paddingX: padX,
      paddingY: padTop,
      bottomReserved,
    };
  }

  if (el.type === 'text') {
    const padX = 8;
    const padY = 6;
    return {
      x: minX + padX,
      y: minY + padY,
      width: Math.max(24, width - padX * 2),
      height: Math.max(20, height - padY * 2),
      paddingX: padX,
      paddingY: padY,
      bottomReserved: 0,
    };
  }

  if (el.shapeVariant === 'cylinder') {
    const capOffset = Math.min(24, Math.max(12, height * 0.24)) + 8;
    const padX = 14;
    const padBottom = 10;
    return {
      x: minX + padX,
      y: minY + capOffset,
      width: Math.max(32, width - padX * 2),
      height: Math.max(24, height - capOffset - padBottom),
      paddingX: padX,
      paddingY: capOffset,
      bottomReserved: padBottom,
    };
  }

  if (el.shapeVariant === 'wire-card') {
    const mediaH = Math.round(height * 0.44);
    const padX = 12;
    const padTop = mediaH + 8;
    const padBottom = 10;
    return {
      x: minX + padX,
      y: minY + padTop,
      width: Math.max(36, width - padX * 2),
      height: Math.max(24, height - padTop - padBottom),
      paddingX: padX,
      paddingY: 8,
      bottomReserved: padBottom,
    };
  }

  if (el.shapeVariant === 'wire-input') {
    const padX = 12;
    const padRight = 22;
    const padY = 6;
    return {
      x: minX + padX,
      y: minY + padY,
      width: Math.max(32, width - padX - padRight),
      height: Math.max(20, height - padY * 2),
      paddingX: padX,
      paddingY: padY,
      bottomReserved: 0,
    };
  }

  if (el.shapeVariant === 'wire-button') {
    const padX = 12;
    const padY = 6;
    return {
      x: minX + padX,
      y: minY + padY,
      width: Math.max(32, width - padX * 2),
      height: Math.max(20, height - padY * 2),
      paddingX: padX,
      paddingY: padY,
      bottomReserved: 0,
    };
  }

  if (el.shapeVariant === 'wire-navbar') {
    const padLeft = 36;
    const padRight = 76;
    const padY = 8;
    return {
      x: minX + padLeft,
      y: minY + padY,
      width: Math.max(40, width - padLeft - padRight),
      height: Math.max(20, height - padY * 2),
      paddingX: padLeft,
      paddingY: padY,
      bottomReserved: 0,
    };
  }

  if (el.shapeVariant === 'wire-modal') {
    const padX = 16;
    const padTop = 14;
    const padBottom = 42;
    return {
      x: minX + padX,
      y: minY + padTop,
      width: Math.max(48, width - padX * 2),
      height: Math.max(28, height - padTop - padBottom),
      paddingX: padX,
      paddingY: padTop,
      bottomReserved: padBottom,
    };
  }

  if (el.shapeVariant === 'wire-image') {
    const padX = 10;
    const topY = cy + 8;
    return {
      x: minX + padX,
      y: topY,
      width: Math.max(36, width - padX * 2),
      height: Math.max(20, minY + height - topY - 8),
      paddingX: padX,
      paddingY: 6,
      bottomReserved: 8,
    };
  }

  if (el.shapeVariant === 'phone') {
    const padX = 14;
    const padTop = 44;
    return {
      x: minX + padX,
      y: minY + padTop,
      width: Math.max(40, width - padX * 2),
      height: Math.max(28, height - padTop - 16),
      paddingX: padX,
      paddingY: padTop,
      bottomReserved: 16,
    };
  }

  if (el.shapeVariant === 'browser') {
    const padX = 14;
    const padTop = 36;
    return {
      x: minX + padX,
      y: minY + padTop,
      width: Math.max(40, width - padX * 2),
      height: Math.max(28, height - padTop - 12),
      paddingX: padX,
      paddingY: padTop,
      bottomReserved: 12,
    };
  }

  if (el.shapeVariant === 'callout') {
    const padX = 12;
    const padY = 8;
    return {
      x: minX + padX,
      y: minY + padY,
      width: Math.max(32, width - padX * 2),
      height: Math.max(20, height - padY * 2),
      paddingX: padX,
      paddingY: padY,
      bottomReserved: 0,
    };
  }

  const padX = 14;
  const padY = 10;
  return {
    x: minX + padX,
    y: minY + padY,
    width: Math.max(32, width - padX * 2),
    height: Math.max(24, height - padY * 2),
    paddingX: padX,
    paddingY: padY,
    bottomReserved: 0,
  };
}

/**
 * Smart sticky auto-fit scaling: steps cleanly 18 -> 15 -> 13 -> 11.5px
 * so sticky note ideas stay legible above the author/reaction footer.
 */
export function computeStickySmartFontSize(
  text: string,
  width: number,
  height: number
): number {
  const safeW = Math.max(40, width - 28);
  const safeH = Math.max(32, height - 48);
  const trimmed = (text || '').trim();
  if (!trimmed) return 18;

  for (const candidate of STICKY_FONT_STEPS) {
    const blocks = parseRichTextBlocks(trimmed);
    const layout = layoutRichTextLines(blocks, safeW, candidate);
    if (layout.totalHeight <= safeH + 2) {
      return candidate;
    }
  }
  return STICKY_FONT_STEPS[STICKY_FONT_STEPS.length - 1];
}

interface InlineMatch {
  index: number;
  fullLength: number;
  run: RichTextRun;
}

const DEFAULT_RUN_FLAGS: Omit<RichTextRun, 'text'> = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  code: false,
  highlight: false,
};

function findNextInlineMatch(input: string, fromIdx: number): InlineMatch | null {
  const slice = input.slice(fromIdx);
  const candidates: InlineMatch[] = [];

  const pushRegexMatch = (
    regex: RegExp,
    buildRun: (m: RegExpExecArray) => RichTextRun | null
  ) => {
    const m = regex.exec(slice);
    if (!m || m.index === undefined) return;
    const run = buildRun(m);
    if (!run) return;
    candidates.push({
      index: fromIdx + m.index,
      fullLength: m[0].length,
      run,
    });
  };

  pushRegexMatch(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/, (m) =>
    isSafeHttpUrl(m[2])
      ? { ...DEFAULT_RUN_FLAGS, text: m[1], underline: true, linkUrl: m[2] }
      : null
  );
  pushRegexMatch(/`([^`\n]+)`/, (m) => ({
    ...DEFAULT_RUN_FLAGS,
    text: m[1],
    code: true,
  }));
  pushRegexMatch(/\*\*([^\n*]+(?:\*(?!\*)[^\n*]*)*)\*\*/, (m) => ({
    ...DEFAULT_RUN_FLAGS,
    text: m[1],
    bold: true,
  }));
  pushRegexMatch(/__([^\n_]+(?:_(?!_)[^\n_]*)*)__/, (m) => ({
    ...DEFAULT_RUN_FLAGS,
    text: m[1],
    underline: true,
  }));
  pushRegexMatch(/~~([^\n~]+)~~/, (m) => ({
    ...DEFAULT_RUN_FLAGS,
    text: m[1],
    strike: true,
  }));
  pushRegexMatch(/==([^\n=]+)==/, (m) => ({
    ...DEFAULT_RUN_FLAGS,
    text: m[1],
    highlight: true,
  }));
  pushRegexMatch(/(^|[^*])\*([^\n*]+)\*(?!\*)/, (m) => {
    const lead = m[1] || '';
    const offset = (m.index ?? 0) + lead.length;
    candidates.push({
      index: fromIdx + offset,
      fullLength: m[0].length - lead.length,
      run: { ...DEFAULT_RUN_FLAGS, text: m[2], italic: true },
    });
    return null;
  });
  pushRegexMatch(/https?:\/\/[^\s<>()]+[^\s<>().,;!?]/, (m) =>
    isSafeHttpUrl(m[0])
      ? { ...DEFAULT_RUN_FLAGS, text: m[0], underline: true, linkUrl: m[0] }
      : null
  );
  pushRegexMatch(/(^|\s)@([A-Za-z][A-Za-z0-9_.-]{1,24})/, (m) => {
    const lead = m[1] || '';
    const offset = (m.index ?? 0) + lead.length;
    candidates.push({
      index: fromIdx + offset,
      fullLength: m[0].length - lead.length,
      run: { ...DEFAULT_RUN_FLAGS, text: `@${m[2]}`, bold: true, mention: true },
    });
    return null;
  });

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.index - b.index || b.fullLength - a.fullLength);
  return candidates[0];
}

export function parseInlineRuns(lineBody: string): RichTextRun[] {
  if (!lineBody) return [{ ...DEFAULT_RUN_FLAGS, text: '' }];

  const runs: RichTextRun[] = [];
  let cursor = 0;

  while (cursor < lineBody.length) {
    const next = findNextInlineMatch(lineBody, cursor);
    if (!next) {
      runs.push({ ...DEFAULT_RUN_FLAGS, text: lineBody.slice(cursor) });
      break;
    }
    if (next.index > cursor) {
      runs.push({ ...DEFAULT_RUN_FLAGS, text: lineBody.slice(cursor, next.index) });
    }
    runs.push(next.run);
    cursor = next.index + next.fullLength;
  }

  return runs.length > 0 ? runs : [{ ...DEFAULT_RUN_FLAGS, text: '' }];
}

export function parseRichTextBlocks(rawText: string): RichTextBlock[] {
  const rawLines = (rawText ?? '').split('\n');
  let numberedCounter = 0;

  return rawLines.map((rawLine, lineIndex) => {
    let kind: RichBlockKind = 'paragraph';
    let checked: boolean | undefined;
    let numberLabel: string | undefined;
    let body = rawLine;
    let rawPrefixLength = 0;

    const headingMatch = rawLine.match(/^(\s*(#{1,3})\s+)(.*)$/);
    if (headingMatch) {
      const hashes = headingMatch[2].length;
      kind = hashes === 1 ? 'h1' : hashes === 2 ? 'h2' : 'h3';
      rawPrefixLength = headingMatch[1].length;
      body = headingMatch[3];
      numberedCounter = 0;
    } else {
      const cbMatch = rawLine.match(/^(\s*\[(x|X| )\]\s*)(.*)$/);
      if (cbMatch) {
        kind = 'checkbox';
        checked = cbMatch[2].toLowerCase() === 'x';
        rawPrefixLength = cbMatch[1].length;
        body = cbMatch[3];
        numberedCounter = 0;
      } else {
        const bulletMatch = rawLine.match(/^(\s*[-•]\s+)(.*)$/);
        if (bulletMatch) {
          kind = 'bullet';
          rawPrefixLength = bulletMatch[1].length;
          body = bulletMatch[2];
          numberedCounter = 0;
        } else {
          const numMatch = rawLine.match(/^(\s*(\d+)\.\s+)(.*)$/);
          if (numMatch) {
            kind = 'numbered';
            numberedCounter += 1;
            numberLabel = `${Number(numMatch[2]) || numberedCounter}.`;
            rawPrefixLength = numMatch[1].length;
            body = numMatch[3];
          } else {
            numberedCounter = 0;
          }
        }
      }
    }

    const runs = parseInlineRuns(body);
    const plainBody = runs.map((r) => r.text).join('');

    return {
      lineIndex,
      kind,
      checked,
      numberLabel,
      rawPrefixLength,
      rawLine,
      runs,
      plainBody,
    };
  });
}

export function stripRichMarkersToPlain(rawText: string): string {
  return parseRichTextBlocks(rawText)
    .map((b) => {
      if (b.kind === 'checkbox') return `${b.checked ? '[x] ' : '[ ] '}${b.plainBody}`;
      if (b.kind === 'bullet') return `• ${b.plainBody}`;
      if (b.kind === 'numbered') return `${b.numberLabel || '1.'} ${b.plainBody}`;
      return b.plainBody;
    })
    .join('\n');
}

export type MeasureRunFn = (text: string, run: RichTextRun, blockKind?: RichBlockKind) => number;

function defaultMeasureRun(fontSize: number): MeasureRunFn {
  return (text: string, run: RichTextRun, blockKind?: RichBlockKind) => {
    const hScale = blockKind ? getBlockHeadingScale(blockKind) : 1;
    const effSize = fontSize * hScale;
    const scale = run.code ? 0.6 : run.bold || hScale > 1 ? 0.58 : 0.55;
    const extra = run.code ? 8 : 0;
    return text.length * Math.max(5.5, effSize * scale) + (text.length > 0 ? extra : 0);
  };
}

function getBlockPrefixWidth(kind: RichBlockKind, fontSize: number, numberLabel?: string): number {
  if (kind === 'checkbox') return Math.max(18, Math.round(fontSize * 1.35));
  if (kind === 'bullet') return Math.max(14, Math.round(fontSize * 0.95));
  if (kind === 'numbered') {
    const chars = (numberLabel || '1.').length;
    return Math.max(18, Math.round(chars * fontSize * 0.56 + 6));
  }
  return 0;
}

/**
 * Word-wraps rich blocks to maxWidth (or leaves unbroken if autoWidth=true)
 * while computing exact positioned runs for Canvas 2D and SVG parity.
 */
export function layoutRichTextLines(
  blocks: RichTextBlock[],
  maxWidth: number,
  fontSize: number,
  measureRunWidth?: MeasureRunFn,
  options?: { autoWidth?: boolean }
): RichTextLayoutResult {
  const measure = measureRunWidth || defaultMeasureRun(fontSize);
  const autoWidth = Boolean(options?.autoWidth);
  const lineHeightPx = Math.round(fontSize * UNIFIED_TEXT_LINE_HEIGHT * 100) / 100;
  const usableMaxWidth = Math.max(24, maxWidth);

  const lines: LaidOutRichLine[] = [];
  let runningRawOffset = 0;

  for (const block of blocks) {
    const prefixW = getBlockPrefixWidth(block.kind, fontSize, block.numberLabel);
    const bodyMaxWidth = autoWidth ? Number.POSITIVE_INFINITY : Math.max(16, usableMaxWidth - prefixW);
    const rawLineStart = runningRawOffset;
    const rawLineEnd = rawLineStart + block.rawLine.length;

    // Split runs into word+space tokens so wrapping respects inline formatting
    interface Token {
      text: string;
      run: RichTextRun;
      width: number;
    }

    const tokens: Token[] = [];
    for (const run of block.runs) {
      if (!run.text) continue;
      const parts = run.text.split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        tokens.push({
          text: part,
          run,
          width: measure(part, run, block.kind),
        });
      }
    }

    if (tokens.length === 0) {
      lines.push({
        lineIndex: block.lineIndex,
        blockKind: block.kind,
        isFirstLineOfBlock: true,
        checked: block.checked,
        numberLabel: block.numberLabel,
        prefixWidth: prefixW,
        contentWidth: 0,
        totalWidth: prefixW,
        runs: [],
        plainLineText: '',
        sourceStartOffset: rawLineStart,
        sourceEndOffset: rawLineEnd,
      });
      runningRawOffset = rawLineEnd + 1;
      continue;
    }

    const pushWrappedLine = (lineTokens: Token[], isFirst: boolean, startIdx: number, endIdx: number) => {
      const mergedRuns: PositionedRichRun[] = [];
      let cursorX = 0;
      let plainLineText = '';

      for (const tok of lineTokens) {
        plainLineText += tok.text;
        const prev = mergedRuns[mergedRuns.length - 1];
        if (
          prev &&
          prev.bold === tok.run.bold &&
          prev.italic === tok.run.italic &&
          prev.underline === tok.run.underline &&
          prev.strike === tok.run.strike &&
          prev.code === tok.run.code &&
          prev.highlight === tok.run.highlight &&
          prev.linkUrl === tok.run.linkUrl
        ) {
          prev.text += tok.text;
          prev.width += tok.width;
        } else {
          mergedRuns.push({
            ...tok.run,
            text: tok.text,
            x: cursorX,
            width: tok.width,
          });
        }
        cursorX += tok.width;
      }

      lines.push({
        lineIndex: block.lineIndex,
        blockKind: block.kind,
        isFirstLineOfBlock: isFirst,
        checked: block.checked,
        numberLabel: block.numberLabel,
        prefixWidth: prefixW,
        contentWidth: cursorX,
        totalWidth: prefixW + cursorX,
        runs: mergedRuns,
        plainLineText,
        sourceStartOffset: startIdx,
        sourceEndOffset: endIdx,
      });
    };

    let currentTokens: Token[] = [];
    let currentWidth = 0;
    let isFirst = true;

    for (const tok of tokens) {
      const isWhitespace = /^\s+$/.test(tok.text);
      if (!autoWidth && currentTokens.length > 0 && !isWhitespace && currentWidth + tok.width > bodyMaxWidth) {
        // Trim trailing whitespace on wrapped line
        while (currentTokens.length > 0 && /^\s+$/.test(currentTokens[currentTokens.length - 1].text)) {
          const removed = currentTokens.pop()!;
          currentWidth -= removed.width;
        }
        pushWrappedLine(currentTokens, isFirst, rawLineStart, rawLineEnd);
        isFirst = false;
        currentTokens = [tok];
        currentWidth = tok.width;
      } else if (!autoWidth && currentTokens.length === 0 && !isWhitespace && tok.width > bodyMaxWidth) {
        // Hard-break single ultra-long word across chars
        let buf = '';
        for (const ch of tok.text) {
          const nextBuf = buf + ch;
          if (measure(nextBuf, tok.run) > bodyMaxWidth && buf) {
            pushWrappedLine([{ text: buf, run: tok.run, width: measure(buf, tok.run) }], isFirst, rawLineStart, rawLineEnd);
            isFirst = false;
            buf = ch;
          } else {
            buf = nextBuf;
          }
        }
        if (buf) {
          const w = measure(buf, tok.run);
          currentTokens = [{ text: buf, run: tok.run, width: w }];
          currentWidth = w;
        }
      } else {
        if (currentTokens.length === 0 && isWhitespace && !isFirst) {
          // Skip leading space caused by soft line break
          continue;
        }
        currentTokens.push(tok);
        currentWidth += tok.width;
      }
    }

    if (currentTokens.length > 0 || isFirst) {
      pushWrappedLine(currentTokens, isFirst, rawLineStart, rawLineEnd);
    }

    runningRawOffset = rawLineEnd + 1;
  }

  const maxLineWidth = lines.reduce((acc, l) => Math.max(acc, l.totalWidth), 0);
  const totalHeight =
    lines.length === 0
      ? lineHeightPx
      : Math.max(
          lineHeightPx,
          lines.reduce((sum, l) => sum + lineHeightPx * getBlockHeadingScale(l.blockKind), 0)
        );

  return {
    lines,
    lineHeightPx,
    maxLineWidth,
    totalHeight,
  };
}

/**
 * Computes required bounding box dimensions for text auto-width and auto-height growth.
 */
export function computeRichTextContentSize(
  text: string,
  el: Pick<
    ExcalidrawElement,
    'type' | 'width' | 'height' | 'fontSize' | 'fontFamily' | 'shapeVariant' | 'textAutoWidth'
  > & { x?: number; y?: number; text?: string },
  measureRunWidth?: MeasureRunFn
): { width: number; height: number } {
  const safe = getShapeSafeTextBox(el);
  const fSize =
    el.type === 'sticky'
      ? computeStickySmartFontSize(text, Math.abs(el.width), Math.abs(el.height))
      : getEffectiveFontSize({ ...el, text });
  const isAutoW = el.type === 'text' && el.textAutoWidth === true;
  const blocks = parseRichTextBlocks(text);
  const layout = layoutRichTextLines(blocks, safe.width, fSize, measureRunWidth, {
    autoWidth: isAutoW,
  });

  const nextWidth = isAutoW
    ? Math.max(48, Math.ceil(layout.maxLineWidth + safe.paddingX * 2 + 12))
    : Math.abs(el.width);

  const verticalChrome =
    el.type === 'sticky'
      ? safe.paddingY + safe.bottomReserved
      : el.shapeVariant === 'cylinder'
      ? safe.paddingY + safe.bottomReserved
      : safe.paddingY * 2;

  const extraFactor = el.type === 'diamond' ? 1 / 0.66 : el.type === 'ellipse' ? 1 / 0.76 : 1;
  const requiredHeight = Math.ceil((layout.totalHeight + verticalChrome) * extraFactor);

  const minHeight =
    el.type === 'text'
      ? Math.max(Math.ceil(fSize * UNIFIED_TEXT_LINE_HEIGHT + safe.paddingY * 2), requiredHeight)
      : Math.max(Math.abs(el.height), requiredHeight);

  return {
    width: nextWidth,
    height: minHeight,
  };
}

/**
 * Maps a double-click world point onto a character index inside raw text so caret
 * placement matches the clicked character position.
 */
export function computeCaretOffsetFromPoint(params: {
  rawText: string;
  safeBox: SafeTextBox;
  fontSize: number;
  textAlign?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  worldPt: Point;
  autoWidth?: boolean;
  measureTextWidth?: (str: string) => number;
}): number {
  const { rawText, safeBox, fontSize, textAlign = 'center', verticalAlign = 'middle', worldPt, autoWidth } = params;
  if (!rawText) return 0;

  const measurePlain = params.measureTextWidth || ((s: string) => s.length * Math.max(5.5, fontSize * 0.55));
  const blocks = parseRichTextBlocks(rawText);
  const layout = layoutRichTextLines(
    blocks,
    safeBox.width,
    fontSize,
    (txt) => measurePlain(txt),
    { autoWidth }
  );

  const totalH = layout.totalHeight;
  const topY =
    verticalAlign === 'top'
      ? safeBox.y
      : verticalAlign === 'bottom'
      ? safeBox.y + Math.max(0, safeBox.height - totalH)
      : safeBox.y + Math.max(0, (safeBox.height - totalH) / 2);

  const relY = worldPt.y - topY;
  const lineIdx = Math.max(0, Math.min(layout.lines.length - 1, Math.floor(relY / layout.lineHeightPx)));
  const targetLine = layout.lines[lineIdx];
  if (!targetLine) return rawText.length;

  const lineStartX =
    textAlign === 'left'
      ? safeBox.x
      : textAlign === 'right'
      ? safeBox.x + safeBox.width - targetLine.totalWidth
      : safeBox.x + (safeBox.width - targetLine.totalWidth) / 2;

  const bodyStartX = lineStartX + targetLine.prefixWidth;
  const relX = worldPt.x - bodyStartX;

  const rawLines = rawText.split('\n');
  let prefixChars = 0;
  for (let i = 0; i < targetLine.lineIndex; i++) {
    prefixChars += rawLines[i].length + 1;
  }
  const block = blocks[targetLine.lineIndex];
  const blockRawPrefix = block ? block.rawPrefixLength : 0;

  if (relX <= 0) {
    return Math.min(rawText.length, prefixChars + blockRawPrefix);
  }

  // Approximate character offset inside this line
  const plain = targetLine.plainLineText;
  let bestIdx = plain.length;
  let prevW = 0;
  for (let c = 1; c <= plain.length; c++) {
    const w = measurePlain(plain.slice(0, c));
    const mid = (prevW + w) / 2;
    if (relX <= mid) {
      bestIdx = c - 1;
      break;
    }
    prevW = w;
  }

  // Offset within the raw line (accounting for any wrapped lines before this one inside same block)
  let priorBodyChars = 0;
  for (const l of layout.lines) {
    if (l === targetLine) break;
    if (l.lineIndex === targetLine.lineIndex) {
      priorBodyChars += l.plainLineText.length;
    }
  }

  const rawLineLen = rawLines[targetLine.lineIndex]?.length ?? 0;
  const inLine = Math.min(rawLineLen, blockRawPrefix + priorBodyChars + bestIdx);
  return Math.min(rawText.length, prefixChars + inLine);
}

export type InlineFormatKind = 'bold' | 'italic' | 'underline' | 'strike' | 'code' | 'highlight' | 'link';

const INLINE_WRAPPER_MAP: Record<Exclude<InlineFormatKind, 'link'>, { open: string; close: string }> = {
  bold: { open: '**', close: '**' },
  italic: { open: '*', close: '*' },
  underline: { open: '__', close: '__' },
  strike: { open: '~~', close: '~~' },
  code: { open: '`', close: '`' },
  highlight: { open: '==', close: '==' },
};

export function toggleInlineMarkerInText(
  text: string,
  selStart: number,
  selEnd: number,
  kind: InlineFormatKind,
  linkUrl?: string
): { nextText: string; nextStart: number; nextEnd: number } {
  const start = Math.max(0, Math.min(selStart, selEnd));
  const end = Math.min(text.length, Math.max(selStart, selEnd));

  if (kind === 'link') {
    const url = (linkUrl || '').trim();
    if (!isSafeHttpUrl(url)) {
      return { nextText: text, nextStart: start, nextEnd: end };
    }
    const label = start === end ? url : text.slice(start, end);
    const replacement = `[${label}](${url})`;
    const nextText = text.slice(0, start) + replacement + text.slice(end);
    return {
      nextText,
      nextStart: start + 1,
      nextEnd: start + 1 + label.length,
    };
  }

  const { open, close } = INLINE_WRAPPER_MAP[kind];

  // If no selection, expand around whole text or insert placeholder markers
  if (start === end) {
    if (text.trim().length > 0 && start === text.length && end === text.length && !text.includes('\n')) {
      // Nothing highlighted at end — toggle around whole single-line content if already wrapped
      if (text.startsWith(open) && text.endsWith(close) && text.length >= open.length + close.length) {
        const inner = text.slice(open.length, text.length - close.length);
        return { nextText: inner, nextStart: inner.length, nextEnd: inner.length };
      }
    }
    const nextText = text.slice(0, start) + open + close + text.slice(end);
    return {
      nextText,
      nextStart: start + open.length,
      nextEnd: start + open.length,
    };
  }

  const selected = text.slice(start, end);
  // Check if selected text itself is already wrapped
  if (selected.startsWith(open) && selected.endsWith(close) && selected.length >= open.length + close.length) {
    const unwrapped = selected.slice(open.length, selected.length - close.length);
    const nextText = text.slice(0, start) + unwrapped + text.slice(end);
    return {
      nextText,
      nextStart: start,
      nextEnd: start + unwrapped.length,
    };
  }

  // Check if immediately surrounding chars match open/close
  if (
    start >= open.length &&
    text.slice(start - open.length, start) === open &&
    text.slice(end, end + close.length) === close
  ) {
    const nextText =
      text.slice(0, start - open.length) +
      selected +
      text.slice(end + close.length);
    return {
      nextText,
      nextStart: start - open.length,
      nextEnd: end - open.length,
    };
  }

  const nextText = text.slice(0, start) + open + selected + close + text.slice(end);
  return {
    nextText,
    nextStart: start + open.length,
    nextEnd: end + open.length,
  };
}

export function toggleBlockPrefixForSelection(
  text: string,
  selStart: number,
  selEnd: number,
  targetKind: 'bullet' | 'numbered' | 'checkbox'
): { nextText: string; nextStart: number; nextEnd: number } {
  const start = Math.max(0, Math.min(selStart, selEnd));
  const end = Math.min(text.length, Math.max(selStart, selEnd));

  const lines = text.split('\n');
  const lineOffsets: { start: number; end: number }[] = [];
  let cursor = 0;
  for (const l of lines) {
    lineOffsets.push({ start: cursor, end: cursor + l.length });
    cursor += l.length + 1;
  }

  const affectedIndices: number[] = [];
  lineOffsets.forEach((off, idx) => {
    if (off.end >= start && off.start <= end) {
      affectedIndices.push(idx);
    }
  });
  if (affectedIndices.length === 0) affectedIndices.push(0);

  const matchesTarget = (line: string): boolean => {
    if (targetKind === 'bullet') return /^\s*[-•]\s+/.test(line);
    if (targetKind === 'numbered') return /^\s*\d+\.\s+/.test(line);
    return /^\s*\[(x|X| )\]\s*/.test(line);
  };

  const allAlreadyTarget = affectedIndices.every((idx) => matchesTarget(lines[idx]));

  let numberCounter = 1;
  const nextLines = lines.map((line, idx) => {
    if (!affectedIndices.includes(idx)) return line;
    const stripped = line
      .replace(/^\s*\[(x|X| )\]\s*/, '')
      .replace(/^\s*[-•]\s+/, '')
      .replace(/^\s*\d+\.\s+/, '');
    if (allAlreadyTarget) return stripped;
    if (targetKind === 'bullet') return `- ${stripped}`;
    if (targetKind === 'checkbox') return `[ ] ${stripped}`;
    const numStr = `${numberCounter}. ${stripped}`;
    numberCounter += 1;
    return numStr;
  });

  const nextText = nextLines.join('\n');
  const delta = nextText.length - text.length;
  return {
    nextText,
    nextStart: Math.max(0, end + delta),
    nextEnd: Math.max(0, end + delta),
  };
}

/**
 * Auto-triggers clean list formatting when user types Space after "-", "1.", or "[]".
 */
export function applyAutoListTrigger(
  textBeforeSpace: string
): string | null {
  if (/^\s*[-•]$/.test(textBeforeSpace)) {
    return textBeforeSpace.replace(/[-•]$/, '- ');
  }
  if (/^\s*\[\]$/.test(textBeforeSpace)) {
    return textBeforeSpace.replace(/\[\]$/, '[ ] ');
  }
  if (/^\s*\d+\.$/.test(textBeforeSpace)) {
    return `${textBeforeSpace} `;
  }
  return null;
}

/**
 * Auto-continues lists on Enter, or exits list cleanly when pressing Enter on an empty list item.
 */
export function handleEnterInListText(
  text: string,
  cursorPos: number
): { nextText: string; nextCursor: number } | null {
  const before = text.slice(0, cursorPos);
  const after = text.slice(cursorPos);
  const lastNewline = before.lastIndexOf('\n');
  const currentLineStart = lastNewline + 1;
  const currentLine = before.slice(currentLineStart);

  const cbMatch = currentLine.match(/^(\s*)\[(x|X| )\]\s*(.*)$/);
  if (cbMatch) {
    if (!cbMatch[3].trim()) {
      const nextText = text.slice(0, currentLineStart) + after;
      return { nextText, nextCursor: currentLineStart };
    }
    const insertion = `\n${cbMatch[1]}[ ] `;
    return {
      nextText: before + insertion + after,
      nextCursor: before.length + insertion.length,
    };
  }

  const bulletMatch = currentLine.match(/^(\s*)[-•]\s+(.*)$/);
  if (bulletMatch) {
    if (!bulletMatch[2].trim()) {
      const nextText = text.slice(0, currentLineStart) + after;
      return { nextText, nextCursor: currentLineStart };
    }
    const insertion = `\n${bulletMatch[1]}- `;
    return {
      nextText: before + insertion + after,
      nextCursor: before.length + insertion.length,
    };
  }

  const numMatch = currentLine.match(/^(\s*)(\d+)\.\s+(.*)$/);
  if (numMatch) {
    if (!numMatch[3].trim()) {
      const nextText = text.slice(0, currentLineStart) + after;
      return { nextText, nextCursor: currentLineStart };
    }
    const nextNum = (Number(numMatch[2]) || 1) + 1;
    const insertion = `\n${numMatch[1]}${nextNum}. `;
    return {
      nextText: before + insertion + after,
      nextCursor: before.length + insertion.length,
    };
  }

  return null;
}

/**
 * Toggles H1 (# ), H2 (## ), H3 (### ), or resets back to Body (0) on selected lines.
 */
export function toggleHeadingPrefixInText(
  text: string,
  selStart: number,
  selEnd: number,
  level: 0 | 1 | 2 | 3
): { nextText: string; nextStart: number; nextEnd: number } {
  const start = Math.max(0, Math.min(selStart, selEnd));
  const end = Math.min(text.length, Math.max(selStart, selEnd));
  const lines = text.split('\n');
  const offsets: Array<{ start: number; end: number }> = [];
  let cursor = 0;
  for (const l of lines) {
    offsets.push({ start: cursor, end: cursor + l.length });
    cursor += l.length + 1;
  }
  const affected: number[] = [];
  offsets.forEach((o, idx) => {
    if (o.end >= start && o.start <= end) affected.push(idx);
  });
  if (affected.length === 0) affected.push(0);

  const prefix = level === 1 ? '# ' : level === 2 ? '## ' : level === 3 ? '### ' : '';
  const nextLines = lines.map((line, idx) => {
    if (!affected.includes(idx)) return line;
    const stripped = line.replace(/^\s*#{1,3}\s+/, '');
    if (!prefix) return stripped;
    if (line.startsWith(prefix)) return stripped;
    return `${prefix}${stripped}`;
  });

  const nextText = nextLines.join('\n');
  const delta = nextText.length - text.length;
  return {
    nextText,
    nextStart: Math.max(0, end + delta),
    nextEnd: Math.max(0, end + delta),
  };
}

/**
 * Detects an active @mention token immediately before the caret (for autocomplete dropdown).
 */
export function detectActiveMentionQuery(
  text: string,
  cursorPos: number
): { query: string; atIndex: number } | null {
  const clamped = Math.max(0, Math.min(text.length, cursorPos));
  const before = text.slice(0, clamped);
  const match = before.match(/(?:^|\s)@([A-Za-z0-9_.-]{0,24})$/);
  if (!match || match.index === undefined) return null;
  const atIndex = before.lastIndexOf('@');
  if (atIndex < 0) return null;
  return {
    query: match[1] || '',
    atIndex,
  };
}

/**
 * Inserts the chosen collaborator @mention cleanly (using underscores or clean single-token handle)
 * followed by a trailing space so canvas inline mention highlighting triggers immediately.
 */
export function applyMentionSuggestion(
  text: string,
  atIndex: number,
  cursorPos: number,
  memberName: string
): { nextText: string; nextCursor: number } {
  const handle = memberName.trim().replace(/\s+/g, '.').replace(/[^A-Za-z0-9_.-]/g, '') || 'Teammate';
  const insertion = `@${handle} `;
  const nextText = text.slice(0, atIndex) + insertion + text.slice(cursorPos);
  const nextCursor = atIndex + insertion.length;
  return { nextText, nextCursor };
}

