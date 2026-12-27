export type TableMutationOp = 'add-row' | 'remove-row' | 'add-col' | 'remove-col';

/**
 * Pure helper mutating the Nth Markdown table (0-indexed) in place.
 * Keeps header separator aligned and preserves surrounding prose unchanged.
 */
export function mutateMarkdownTable(
  markdown: string,
  tableIndex: number,
  op: TableMutationOp
): string {
  const lines = markdown.split('\n');
  let seen = 0;
  let i = 0;
  while (i < lines.length) {
    const isTableLine = (l: string) => l.trim().startsWith('|') && l.trim().endsWith('|');
    if (isTableLine(lines[i]) && i + 1 < lines.length && lines[i + 1].includes('---')) {
      const start = i;
      let end = i + 2;
      while (end < lines.length && isTableLine(lines[end])) end += 1;
      if (seen === tableIndex) {
        const parseRow = (row: string) =>
          row
            .trim()
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((c) => c.trim());
        const serializeRow = (cells: string[]) => `| ${cells.join(' | ')} |`;

        const headers = parseRow(lines[start]);
        const dataRows = lines.slice(start + 2, end).map(parseRow);
        const colCount = Math.max(1, headers.length);

        if (op === 'add-row') {
          dataRows.push(Array.from({ length: colCount }, (_, idx) => (idx === 0 ? 'New item' : '—')));
        } else if (op === 'remove-row' && dataRows.length > 0) {
          dataRows.pop();
        } else if (op === 'add-col') {
          headers.push(`Column ${headers.length + 1}`);
          for (const r of dataRows) r.push('—');
        } else if (op === 'remove-col' && headers.length > 1) {
          headers.pop();
          for (const r of dataRows) r.pop();
        }

        const sep = headers.map(() => '---');
        const nextBlock = [serializeRow(headers), serializeRow(sep), ...dataRows.map(serializeRow)];
        return [...lines.slice(0, start), ...nextBlock, ...lines.slice(end)].join('\n');
      }
      seen += 1;
      i = end;
    } else {
      i += 1;
    }
  }
  return markdown;
}

export interface SnapshotDiffSummary {
  added: string[];
  removed: string[];
  unchangedCount: number;
}

/**
 * Computes human-readable element diff between live canvas elements and a version snapshot.
 */
export function computeSnapshotDiff(
  currentElements: ReadonlyArray<{ id: string; text?: string; type?: string; isDeleted?: boolean }>,
  snapshotElements: ReadonlyArray<{ id: string; text?: string; type?: string; isDeleted?: boolean }>
): SnapshotDiffSummary {
  const labelOf = (el: { id: string; text?: string; type?: string }) =>
    (el.text || el.type || el.id).split('\n')[0].trim().slice(0, 36) || el.id;

  const curActive = currentElements.filter((e) => !e.isDeleted);
  const snapActive = snapshotElements.filter((e) => !e.isDeleted);
  const curIds = new Map(curActive.map((e) => [e.id, e]));
  const snapIds = new Map(snapActive.map((e) => [e.id, e]));

  const added: string[] = [];
  const removed: string[] = [];
  let unchangedCount = 0;

  for (const [id, el] of snapIds) {
    if (!curIds.has(id)) added.push(labelOf(el));
    else unchangedCount += 1;
  }
  for (const [id, el] of curIds) {
    if (!snapIds.has(id)) removed.push(labelOf(el));
  }

  return { added, removed, unchangedCount };
}
