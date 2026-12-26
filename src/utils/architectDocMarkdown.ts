export type DocCalloutKind = 'note' | 'tip' | 'important' | 'warning' | 'caution';

export interface DocHeadingItem {
  id: string;
  level: 1 | 2 | 3;
  text: string;
  lineIndex: number;
}

export type DocImageWidth = 's' | 'm' | 'l' | 'full';
export type DocImageAlign = 'left' | 'center' | 'right';

export type DocBlock =
  | { type: 'heading'; level: 1 | 2 | 3; id: string; text: string; lineIndex: number }
  | { type: 'paragraph'; text: string; lineIndex: number }
  | { type: 'bullet'; text: string; lineIndex: number }
  | { type: 'ordered'; index: number; text: string; lineIndex: number }
  | { type: 'checklist'; checked: boolean; text: string; lineIndex: number }
  | { type: 'code'; language: string; code: string; lineIndex: number }
  | { type: 'callout'; kind: DocCalloutKind; title: string; lines: string[]; lineIndex: number }
  | { type: 'blockquote'; lines: string[]; lineIndex: number }
  | { type: 'table'; headers: string[]; rows: string[][]; lineIndex: number }
  | { type: 'embed'; pageId: string; caption: string; lineIndex: number }
  | {
      type: 'image';
      src: string;
      caption: string;
      width: DocImageWidth;
      align: DocImageAlign;
      lineIndex: number;
    }
  | { type: 'hr'; lineIndex: number };

const DIAGRAM_EMBED_REGEX = /^\[\[diagram:([^|\]]+)(?:\|([^\]]+))?\]\]$/;
const MARKDOWN_IMAGE_REGEX = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;
const CALLOUT_HEADER_REGEX = /^>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i;
const CHECKLIST_REGEX = /^-\s+\[([ xX])\]\s+(.*)$/;
const ORDERED_LIST_REGEX = /^(\d+)\.\s+(.*)$/;

export function isSafeDocImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(trimmed)) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return false;
}

export function updateDocImageLine(
  markdown: string,
  lineIndex: number,
  patch: { caption?: string; width?: DocImageWidth; align?: DocImageAlign }
): string {
  const lines = markdown.split(/\r?\n/);
  if (lineIndex < 0 || lineIndex >= lines.length) return markdown;
  const match = lines[lineIndex].trim().match(MARKDOWN_IMAGE_REGEX);
  if (!match) return markdown;
  const parsed = parseImageMeta(match[1]);
  const nextCaption = (patch.caption ?? parsed.caption).replace(/\|/g, ' ').replace(/\]/g, '');
  const nextWidth = patch.width ?? parsed.width;
  const nextAlign = patch.align ?? parsed.align;
  const meta = [nextCaption, `width=${nextWidth}`, `align=${nextAlign}`].filter(Boolean).join('|');
  lines[lineIndex] = `![${meta}](${match[2]})`;
  return lines.join('\n');
}

function parseImageMeta(rawAlt: string): { caption: string; width: DocImageWidth; align: DocImageAlign } {
  const parts = rawAlt.split('|').map((p) => p.trim());
  let width: DocImageWidth = 'l';
  let align: DocImageAlign = 'center';
  const captionParts: string[] = [];
  for (const part of parts) {
    const wMatch = part.match(/^width=(s|m|l|full)$/i);
    const aMatch = part.match(/^align=(left|center|right)$/i);
    if (wMatch) width = wMatch[1].toLowerCase() as DocImageWidth;
    else if (aMatch) align = aMatch[1].toLowerCase() as DocImageAlign;
    else if (part) captionParts.push(part);
  }
  return { caption: captionParts.join(' · '), width, align };
}

export function slugifyDocHeading(text: string, fallbackIdx: number): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
  return base ? `doc-sec-${base}-${fallbackIdx}` : `doc-sec-${fallbackIdx}`;
}

export function extractDocHeadings(markdown: string): DocHeadingItem[] {
  const headings: DocHeadingItem[] = [];
  const lines = markdown.split(/\r?\n/);
  let inCodeFence = false;
  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('```')) {
      inCodeFence = !inCodeFence;
      return;
    }
    if (inCodeFence) return;
    if (trimmed.startsWith('# ')) {
      const text = trimmed.slice(2).trim();
      headings.push({ id: slugifyDocHeading(text, idx), level: 1, text, lineIndex: idx });
    } else if (trimmed.startsWith('## ')) {
      const text = trimmed.slice(3).trim();
      headings.push({ id: slugifyDocHeading(text, idx), level: 2, text, lineIndex: idx });
    } else if (trimmed.startsWith('### ')) {
      const text = trimmed.slice(4).trim();
      headings.push({ id: slugifyDocHeading(text, idx), level: 3, text, lineIndex: idx });
    }
  });
  return headings;
}

export function toggleMarkdownChecklistLine(markdown: string, lineIndex: number): string {
  const lines = markdown.split(/\r?\n/);
  if (lineIndex < 0 || lineIndex >= lines.length) return markdown;
  const line = lines[lineIndex];
  if (/^(\s*)-\s+\[\s\]\s+/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*)-\s+\[\s\]\s+/, '$1- [x] ');
  } else if (/^(\s*)-\s+\[[xX]\]\s+/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*)-\s+\[[xX]\]\s+/, '$1- [ ] ');
  }
  return lines.join('\n');
}

export function parseArchitectMarkdownDoc(markdown: string): DocBlock[] {
  const lines = markdown.split(/\r?\n/);
  const blocks: DocBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block ```lang ... ```
    if (trimmed.startsWith('```')) {
      const startLine = i;
      const language = trimmed.slice(3).trim().toLowerCase() || 'text';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) i++;
      blocks.push({
        type: 'code',
        language,
        code: codeLines.join('\n'),
        lineIndex: startLine,
      });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr', lineIndex: i });
      i++;
      continue;
    }

    // Table block
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const startLine = i;
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      if (tableLines.length >= 2) {
        const parseRow = (r: string) =>
          r
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((c) => c.trim());
        const headers = parseRow(tableLines[0]);
        const hasSeparator = /^[\|\s:\-]+$/.test(tableLines[1]);
        const bodyRows = (hasSeparator ? tableLines.slice(2) : tableLines.slice(1)).map(parseRow);
        blocks.push({ type: 'table', headers, rows: bodyRows, lineIndex: startLine });
      } else {
        blocks.push({ type: 'paragraph', text: tableLines[0], lineIndex: startLine });
      }
      continue;
    }

    // Callout block: > [!NOTE|TIP|IMPORTANT|WARNING|CAUTION]
    const calloutMatch = trimmed.match(CALLOUT_HEADER_REGEX);
    if (calloutMatch) {
      const startLine = i;
      const kind = calloutMatch[1].toLowerCase() as DocCalloutKind;
      const defaultTitleMap: Record<DocCalloutKind, string> = {
        note: 'Architecture Note',
        tip: 'Implementation Tip',
        important: 'Key Decision',
        warning: 'Operational Risk',
        caution: 'Breaking Constraint',
      };
      const title = calloutMatch[2]?.trim() || defaultTitleMap[kind];
      const bodyLines: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        bodyLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({
        type: 'callout',
        kind,
        title,
        lines: bodyLines,
        lineIndex: startLine,
      });
      continue;
    }

    // Standard blockquote
    if (trimmed.startsWith('>')) {
      const startLine = i;
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines, lineIndex: startLine });
      continue;
    }

    // Diagram embed token
    const embedMatch = trimmed.match(DIAGRAM_EMBED_REGEX);
    if (embedMatch) {
      blocks.push({
        type: 'embed',
        pageId: embedMatch[1],
        caption: embedMatch[2] || 'Synced Architecture View',
        lineIndex: i,
      });
      i++;
      continue;
    }

    // Inline markdown image with safe URL validation & resize/align/caption metadata
    const imgMatch = trimmed.match(MARKDOWN_IMAGE_REGEX);
    if (imgMatch && isSafeDocImageUrl(imgMatch[2])) {
      const meta = parseImageMeta(imgMatch[1]);
      blocks.push({
        type: 'image',
        src: imgMatch[2].trim(),
        caption: meta.caption,
        width: meta.width,
        align: meta.align,
        lineIndex: i,
      });
      i++;
      continue;
    }

    // Headings
    if (trimmed.startsWith('# ')) {
      const text = trimmed.slice(2).trim();
      blocks.push({ type: 'heading', level: 1, id: slugifyDocHeading(text, i), text, lineIndex: i });
      i++;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      const text = trimmed.slice(3).trim();
      blocks.push({ type: 'heading', level: 2, id: slugifyDocHeading(text, i), text, lineIndex: i });
      i++;
      continue;
    }
    if (trimmed.startsWith('### ')) {
      const text = trimmed.slice(4).trim();
      blocks.push({ type: 'heading', level: 3, id: slugifyDocHeading(text, i), text, lineIndex: i });
      i++;
      continue;
    }

    // Interactive checklist item
    const checkMatch = trimmed.match(CHECKLIST_REGEX);
    if (checkMatch) {
      blocks.push({
        type: 'checklist',
        checked: checkMatch[1].toLowerCase() === 'x',
        text: checkMatch[2],
        lineIndex: i,
      });
      i++;
      continue;
    }

    // Bullet item
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      blocks.push({ type: 'bullet', text: trimmed.slice(2), lineIndex: i });
      i++;
      continue;
    }

    // Ordered list item
    const ordMatch = trimmed.match(ORDERED_LIST_REGEX);
    if (ordMatch) {
      blocks.push({
        type: 'ordered',
        index: Number(ordMatch[1]),
        text: ordMatch[2],
        lineIndex: i,
      });
      i++;
      continue;
    }

    // Default paragraph
    blocks.push({ type: 'paragraph', text: trimmed, lineIndex: i });
    i++;
  }

  return blocks;
}

export function isCompilableDslLanguage(lang: string): boolean {
  const normalized = lang.trim().toLowerCase();
  return normalized === 'eraser' || normalized === 'dsl' || normalized === 'velum' || normalized === 'arch';
}
