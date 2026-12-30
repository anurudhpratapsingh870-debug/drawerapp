import type { DeckSlide, DeckState } from './deckEngine';

export interface BulkCreateRow {
  [column: string]: string;
}

/**
 * Parses a CSV string into header keys + row dictionaries for Canva-style Bulk Create.
 * Handles quoted commas and CRLF/LF newlines safely.
 */
export function parseBulkCreateCsv(csv: string): { headers: string[]; rows: BulkCreateRow[] } {
  const lines = csv
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { headers: [], rows: [] };

  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = parseLine(lines[0]).map((h) => h.trim()).filter(Boolean);
  const rows: BulkCreateRow[] = lines.slice(1).map((line) => {
    const vals = parseLine(line);
    const rec: BulkCreateRow = {};
    headers.forEach((h, i) => {
      rec[h] = vals[i] ?? '';
    });
    return rec;
  });
  return { headers, rows };
}

function replaceTokens(text: string, row: BulkCreateRow): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_ -]+)\s*\}\}/g, (_match, rawKey) => {
    const key = String(rawKey).trim();
    const hit = Object.keys(row).find((k) => k.toLowerCase() === key.toLowerCase());
    return hit ? row[hit] : _match;
  });
}

/**
 * Duplicates a template slide N times, substituting `{{column}}` placeholders
 * across title, subtitle, kicker, bullets, speaker notes, text elements, and link targets.
 */
export function generateBulkSlidesFromTemplate(
  state: DeckState,
  templateSlideId: string,
  csv: string
): { state: DeckState; createdCount: number; headers: string[] } {
  const { headers, rows } = parseBulkCreateCsv(csv);
  if (rows.length === 0) return { state, createdCount: 0, headers };
  const template = state.slides.find((s) => s.id === templateSlideId);
  if (!template) return { state, createdCount: 0, headers };

  const stamp = Date.now().toString(36);
  const generated: DeckSlide[] = rows.map((row, idx) => {
    const clone: DeckSlide = structuredClone(template);
    clone.id = `sl_bulk_${stamp}_${idx}`;
    clone.kicker = replaceTokens(clone.kicker || '', row);
    clone.title = replaceTokens(clone.title || '', row);
    clone.subtitle = replaceTokens(clone.subtitle || '', row);
    clone.bullets = (clone.bullets || []).map((b) => replaceTokens(b, row));
    clone.speakerNotes = replaceTokens(clone.speakerNotes || '', row);
    if (clone.elements) {
      clone.elements = clone.elements.map((el, ei) => ({
        ...el,
        id: `el_bulk_${stamp}_${idx}_${ei}`,
        text: el.text ? replaceTokens(el.text, row) : el.text,
        label: el.label ? replaceTokens(el.label, row) : el.label,
        link: el.link
          ? { ...el.link, target: replaceTokens(el.link.target, row) }
          : el.link,
      }));
    }
    return clone;
  });

  const idx = state.slides.findIndex((s) => s.id === templateSlideId);
  const slides = [...state.slides];
  slides.splice(idx + 1, 0, ...generated);
  return { state: { ...state, slides }, createdCount: generated.length, headers };
}
