import { sanitizeDeckLinkUrl, type DeckRichTextSpan } from './deckCanvas';

export type DeckListKind = NonNullable<DeckRichTextSpan['listKind']>;

const MAX_LIST_INDENT = 3;

function clampIndent(indent?: number): number | undefined {
  if (indent === undefined || !Number.isFinite(indent)) return undefined;
  return Math.max(0, Math.min(MAX_LIST_INDENT, Math.round(indent)));
}

function normalizeSpanMeta(span: DeckRichTextSpan): Omit<DeckRichTextSpan, 'text'> {
  const cleanLink = sanitizeDeckLinkUrl(span.link);
  const listKind: DeckListKind | undefined =
    span.listKind && span.listKind !== 'none' ? span.listKind : undefined;
  const indent = listKind ? clampIndent(span.indent) ?? 0 : undefined;
  return {
    ...(span.bold ? { bold: true } : {}),
    ...(span.italic ? { italic: true } : {}),
    ...(span.underline ? { underline: true } : {}),
    ...(span.strikethrough ? { strikethrough: true } : {}),
    ...(span.color ? { color: span.color } : {}),
    ...(span.bgFill ? { bgFill: span.bgFill } : {}),
    ...(span.fontSize !== undefined && Number.isFinite(span.fontSize) && span.fontSize > 0
      ? { fontSize: span.fontSize }
      : {}),
    ...(cleanLink ? { link: cleanLink } : {}),
    ...(listKind ? { listKind } : {}),
    ...(indent !== undefined ? { indent } : {}),
  };
}

function sameSpanMeta(a: Omit<DeckRichTextSpan, 'text'>, b: Omit<DeckRichTextSpan, 'text'>): boolean {
  return (
    Boolean(a.bold) === Boolean(b.bold) &&
    Boolean(a.italic) === Boolean(b.italic) &&
    Boolean(a.underline) === Boolean(b.underline) &&
    Boolean(a.strikethrough) === Boolean(b.strikethrough) &&
    (a.color || '') === (b.color || '') &&
    (a.bgFill || '') === (b.bgFill || '') &&
    (a.fontSize ?? 0) === (b.fontSize ?? 0) &&
    (a.link || '') === (b.link || '') &&
    (a.listKind || 'none') === (b.listKind || 'none') &&
    (a.indent ?? 0) === (b.indent ?? 0)
  );
}

export function normalizeRichSpans(
  spans?: DeckRichTextSpan[],
  fallbackText?: string
): DeckRichTextSpan[] {
  if (!spans || spans.length === 0) {
    return fallbackText ? [{ text: String(fallbackText) }] : [];
  }

  const merged: DeckRichTextSpan[] = [];
  for (const raw of spans) {
    if (!raw || typeof raw.text !== 'string' || raw.text.length === 0) continue;
    const meta = normalizeSpanMeta(raw);
    const prev = merged[merged.length - 1];
    if (prev && sameSpanMeta(normalizeSpanMeta(prev), meta)) {
      prev.text += raw.text;
    } else {
      merged.push({ text: raw.text, ...meta });
    }
  }

  if (merged.length === 0 && fallbackText) {
    return [{ text: String(fallbackText) }];
  }
  return merged;
}

export function richSpansToPlainText(spans: DeckRichTextSpan[]): string {
  return spans.map((s) => s.text || '').join('');
}

export function plainTextToRichSpans(
  text: string,
  base?: Partial<DeckRichTextSpan>
): DeckRichTextSpan[] {
  if (!text) return [];
  return normalizeRichSpans([{ ...base, text }]);
}

export function sanitizeRichSpanLinks(spans: DeckRichTextSpan[]): DeckRichTextSpan[] {
  return normalizeRichSpans(
    spans.map((span) => {
      const next: DeckRichTextSpan = { ...span };
      const clean = sanitizeDeckLinkUrl(span.link);
      if (clean) next.link = clean;
      else delete next.link;
      return next;
    })
  );
}

export function applyStyleToRange(
  spans: DeckRichTextSpan[],
  start: number,
  end: number,
  patch: Partial<DeckRichTextSpan>
): DeckRichTextSpan[] {
  const normalized = normalizeRichSpans(spans);
  const totalLen = richSpansToPlainText(normalized).length;
  const lo = Math.max(0, Math.min(start, end, totalLen));
  const hi = Math.max(0, Math.min(Math.max(start, end), totalLen));
  if (lo === hi) return normalized;

  const next: DeckRichTextSpan[] = [];
  let cursor = 0;

  for (const span of normalized) {
    const spanStart = cursor;
    const spanEnd = cursor + span.text.length;
    cursor = spanEnd;

    if (spanEnd <= lo || spanStart >= hi) {
      next.push({ ...span });
      continue;
    }

    const beforeLen = Math.max(0, lo - spanStart);
    const afterStart = Math.min(span.text.length, hi - spanStart);

    if (beforeLen > 0) {
      next.push({ ...span, text: span.text.slice(0, beforeLen) });
    }

    const midText = span.text.slice(beforeLen, afterStart);
    if (midText.length > 0) {
      const updated: DeckRichTextSpan = { ...span, ...patch, text: midText };
      if ('link' in patch) {
        const clean = sanitizeDeckLinkUrl(patch.link);
        if (clean) updated.link = clean;
        else delete updated.link;
      }
      if ('listKind' in patch && (!patch.listKind || patch.listKind === 'none')) {
        delete updated.listKind;
        delete updated.indent;
      }
      next.push(updated);
    }

    if (afterStart < span.text.length) {
      next.push({ ...span, text: span.text.slice(afterStart) });
    }
  }

  return normalizeRichSpans(next);
}

interface ParagraphRange {
  start: number;
  end: number;
}

function getParagraphRanges(text: string): ParagraphRange[] {
  const ranges: ParagraphRange[] = [];
  let lineStart = 0;
  for (let i = 0; i <= text.length; i++) {
    if (i === text.length || text[i] === '\n') {
      ranges.push({ start: lineStart, end: i });
      lineStart = i + 1;
    }
  }
  return ranges;
}

function getIntersectingParagraphRange(
  spans: DeckRichTextSpan[],
  start: number,
  end: number
): { lo: number; hi: number; intersecting: ParagraphRange[] } {
  const plain = richSpansToPlainText(spans);
  const lo = Math.max(0, Math.min(start, end, plain.length));
  const hi = Math.max(0, Math.min(Math.max(start, end), plain.length));
  const paragraphs = getParagraphRanges(plain);
  const intersecting = paragraphs.filter((p) =>
    lo === hi ? lo >= p.start && lo <= p.end : p.end >= lo && p.start <= hi && !(p.end === lo && lo < hi) && !(p.start === hi && lo < hi)
  );
  const target = intersecting.length > 0 ? intersecting : [paragraphs[0]].filter(Boolean);
  return {
    lo: target[0]?.start ?? 0,
    hi: target[target.length - 1]?.end ?? plain.length,
    intersecting: target,
  };
}

function getSpanAtOffset(spans: DeckRichTextSpan[], offset: number): DeckRichTextSpan | undefined {
  let cursor = 0;
  for (const s of spans) {
    const next = cursor + s.text.length;
    if (offset >= cursor && offset < next) return s;
    cursor = next;
  }
  return spans[spans.length - 1];
}

export function toggleListOnSelection(
  spans: DeckRichTextSpan[],
  start: number,
  end: number,
  listKind: DeckListKind = 'bullet'
): DeckRichTextSpan[] {
  const normalized = normalizeRichSpans(spans);
  if (normalized.length === 0) return [];
  const { lo, hi, intersecting } = getIntersectingParagraphRange(normalized, start, end);
  if (intersecting.length === 0) return normalized;

  const allAlreadyKind =
    listKind !== 'none' &&
    intersecting.every((p) => {
      const sample = getSpanAtOffset(normalized, Math.min(p.start, Math.max(0, p.end - 1)));
      return sample?.listKind === listKind;
    });

  const nextKind: DeckListKind = allAlreadyKind ? 'none' : listKind;
  if (lo === hi) {
    // Empty paragraph at cursor: tag all spans in range (if any)
    return normalized;
  }
  return applyStyleToRange(normalized, lo, hi, {
    listKind: nextKind,
    ...(nextKind === 'none' ? { indent: 0 } : {}),
  });
}

export function indentListSelection(
  spans: DeckRichTextSpan[],
  start: number,
  end: number,
  delta: number
): DeckRichTextSpan[] {
  const normalized = normalizeRichSpans(spans);
  if (normalized.length === 0 || delta === 0) return normalized;
  const { intersecting } = getIntersectingParagraphRange(normalized, start, end);
  let result = normalized;
  for (const p of intersecting) {
    if (p.end <= p.start) continue;
    const sample = getSpanAtOffset(result, p.start);
    const currentIndent = sample?.indent ?? 0;
    const nextIndent = Math.max(0, Math.min(MAX_LIST_INDENT, currentIndent + Math.round(delta)));
    const nextKind: DeckListKind =
      sample?.listKind && sample.listKind !== 'none'
        ? sample.listKind
        : delta > 0
          ? 'bullet'
          : 'none';
    result = applyStyleToRange(result, p.start, p.end, {
      listKind: nextKind,
      indent: nextKind === 'none' ? 0 : nextIndent,
    });
  }
  return result;
}

function toRoman(num: number): string {
  const n = Math.max(1, Math.min(3999, Math.floor(num)));
  const pairs: [number, string][] = [
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'],
    [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'],
    [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
  ];
  let rem = n;
  let out = '';
  for (const [val, sym] of pairs) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

function toAlpha(num: number): string {
  let n = Math.max(1, Math.floor(num));
  let out = '';
  while (n > 0) {
    n -= 1;
    out = String.fromCharCode(97 + (n % 26)) + out;
    n = Math.floor(n / 26);
  }
  return out;
}

export function formatListMarker(
  listKind: DeckRichTextSpan['listKind'],
  indexInRun: number,
  indent = 0
): string {
  const n = Math.max(1, indexInRun + 1);
  switch (listKind) {
    case 'number':
      return `${n}.`;
    case 'alpha':
      return `${toAlpha(n)}.`;
    case 'roman':
      return `${toRoman(n)}.`;
    case 'bullet': {
      const glyphs = ['•', '◦', '▪', '–'];
      return glyphs[Math.max(0, Math.min(glyphs.length - 1, indent))];
    }
    default:
      return '';
  }
}

function estimateWrappedLineCount(
  text: string,
  width: number,
  fontSize: number
): number {
  const safeWidth = Math.max(24, width);
  const avgCharW = Math.max(4, fontSize * 0.54);
  const maxCharsPerLine = Math.max(1, Math.floor(safeWidth / avgCharW));
  const paragraphs = String(text || '').split(/\r?\n/);
  let totalLines = 0;

  for (const para of paragraphs) {
    if (!para) {
      totalLines += 1;
      continue;
    }
    const words = para.split(/\s+/);
    let currentLen = 0;
    let paraLines = 1;
    for (const word of words) {
      if (!word) continue;
      if (currentLen === 0) {
        if (word.length > maxCharsPerLine) {
          paraLines += Math.ceil(word.length / maxCharsPerLine) - 1;
          currentLen = word.length % maxCharsPerLine || maxCharsPerLine;
        } else {
          currentLen = word.length;
        }
      } else if (currentLen + 1 + word.length <= maxCharsPerLine) {
        currentLen += 1 + word.length;
      } else {
        paraLines += 1;
        if (word.length > maxCharsPerLine) {
          paraLines += Math.ceil(word.length / maxCharsPerLine) - 1;
          currentLen = word.length % maxCharsPerLine || maxCharsPerLine;
        } else {
          currentLen = word.length;
        }
      }
    }
    totalLines += paraLines;
  }
  return Math.max(1, totalLines);
}

export function computeAutoFitFontSize(
  text: string,
  width: number,
  height: number,
  baseFontSize: number,
  lineHeight = 1.15,
  minFontSize = 10
): { fontSize: number; overflows: boolean } {
  const base = Math.max(6, Math.round(baseFontSize || 16));
  const floor = Math.max(6, Math.min(base, Math.round(minFontSize)));
  const safeHeight = Math.max(12, height);
  const lh = Math.max(0.8, lineHeight || 1.15);

  const fits = (fs: number) => estimateWrappedLineCount(text, width, fs) * fs * lh <= safeHeight + 1;

  if (fits(base)) {
    return { fontSize: base, overflows: false };
  }

  let lo = floor;
  let hi = base;
  let best = floor;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (fits(mid)) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return {
    fontSize: best,
    overflows: !fits(best),
  };
}
