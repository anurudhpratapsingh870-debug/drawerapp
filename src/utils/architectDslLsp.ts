import type { ExcalidrawElement } from '../types/excalidraw';
import { IDENTITY_COLOR_NAMES } from './schemaColorEngine';
import { parseArchitectDsl, type ParsedArchitectDsl } from './architectDslEngine';

export type DslDiagnosticSeverity = 'error' | 'warning' | 'info';

export interface DslDiagnostic {
  line: number;
  column: number;
  severity: DslDiagnosticSeverity;
  code: string;
  message: string;
  suggestion?: string;
}

export interface DslHoverDoc {
  symbol: string;
  kind: 'directive' | 'attribute' | 'node' | 'connector' | 'group' | 'syntax';
  summary: string;
  detail?: string;
}

export interface DslDiffHunkLine {
  kind: 'same' | 'added' | 'removed';
  text: string;
  oldLine?: number;
  newLine?: number;
}

export interface DslDiffResult {
  added: number;
  removed: number;
  lines: DslDiffHunkLine[];
}

const VALID_COLORS = new Set<string>(IDENTITY_COLOR_NAMES as readonly string[]);

const DIRECTIVE_DOCS: Record<string, { summary: string; detail: string }> = {
  type: {
    summary: 'Declares diagram mode',
    detail: 'Values: cloud | erd | sequence | flowchart',
  },
  title: {
    summary: 'Sets diagram display title',
    detail: 'Example: title Payments Platform',
  },
  direction: {
    summary: 'Controls auto-layout flow direction',
    detail: 'Values: right | down | left | up',
  },
  colormode: {
    summary: 'Controls node fill styling',
    detail: 'Values: pastel | bold | outline',
  },
  stylemode: {
    summary: 'Controls surface finish and elevation',
    detail: 'Values: shadow | plain | watercolor',
  },
  connectorstyle: {
    summary: 'Controls arrow routing geometry',
    detail: 'Values: elbow | straight | arc',
  },
};

const ATTR_DOCS: Record<string, { summary: string; detail: string }> = {
  icon: {
    summary: 'Assigns catalog icon key',
    detail: 'Aliases: gw, pg, k8s, lb, redis, s3, lambda, sqs',
  },
  color: {
    summary: 'Assigns named identity color or hex',
    detail: `Named: ${IDENTITY_COLOR_NAMES.join(', ')}`,
  },
  label: {
    summary: 'Overrides displayed node or group label',
    detail: 'Example: label: "Auth Service"',
  },
  subtitle: {
    summary: 'Secondary tech stack or runtime subtitle',
    detail: 'Example: subtitle: "Go · gRPC"',
  },
  sla: {
    summary: 'Annotates service SLO/SLA pill badge',
    detail: 'Example: sla: "99.95%"',
  },
  shape: {
    summary: 'Sets flowchart node geometry',
    detail: 'Values: rect | diamond | oval | cylinder | parallelogram',
  },
};

function countUnescapedQuotes(line: string): number {
  let count = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"' && line[i - 1] !== '\\') count += 1;
  }
  return count;
}

/**
 * Pure LSP-style diagnostics engine for Calque Architecture DSL.
 * Detects syntax errors, unbalanced brackets/quotes, duplicate IDs,
 * invalid color keys, and orphan nodes with actionable suggestions.
 */
export function analyzeDslDiagnostics(
  source: string,
  parsedInput?: ParsedArchitectDsl
): DslDiagnostic[] {
  const parsed = parsedInput ?? parseArchitectDsl(source);
  const lines = source.split(/\r?\n/);
  const diagnostics: DslDiagnostic[] = [];

  // 1. Surface parser errors
  for (const err of parsed.errors) {
    diagnostics.push({
      line: Math.max(1, err.line || 1),
      column: 1,
      severity: 'error',
      code: 'DSL-PARSE',
      message: err.message,
    });
  }

  // 2. Line-by-line structural & attribute checks
  let braceBalance = 0;
  let lastOpenBraceLine = 1;
  const seenNodeLines = new Map<string, number>();

  for (let idx = 0; idx < lines.length; idx++) {
    const ln = idx + 1;
    const raw = lines[idx];
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#')) continue;

    // Unclosed quotes
    if (countUnescapedQuotes(raw) % 2 !== 0) {
      diagnostics.push({
        line: ln,
        column: Math.max(1, raw.indexOf('"') + 1),
        severity: 'error',
        code: 'DSL-QUOTE',
        message: 'Unclosed double quote on line.',
        suggestion: 'Add a closing `"` character.',
      });
    }

    // Unbalanced square brackets on the line
    const openBrackets = (raw.match(/\[/g) || []).length;
    const closeBrackets = (raw.match(/\]/g) || []).length;
    if (openBrackets !== closeBrackets) {
      diagnostics.push({
        line: ln,
        column: Math.max(1, raw.indexOf(openBrackets > closeBrackets ? '[' : ']') + 1),
        severity: 'error',
        code: 'DSL-BRACKET',
        message:
          openBrackets > closeBrackets
            ? 'Unclosed `[` attribute block.'
            : 'Unexpected closing `]` without matching `[`.',
      });
    }

    // Brace balance tracking
    for (let c = 0; c < raw.length; c++) {
      if (raw[c] === '{') {
        braceBalance += 1;
        lastOpenBraceLine = ln;
      } else if (raw[c] === '}') {
        braceBalance -= 1;
        if (braceBalance < 0) {
          diagnostics.push({
            line: ln,
            column: c + 1,
            severity: 'error',
            code: 'DSL-BRACE',
            message: 'Unexpected closing `}` without matching group block.',
          });
          braceBalance = 0;
        }
      }
    }

    // Validate `color:` values against the 11 named identity colors or hex
    const colorMatch = raw.match(/\bcolor\s*:\s*([#a-zA-Z0-9_-]+)/i);
    if (colorMatch) {
      const value = colorMatch[1].toLowerCase();
      const isHex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value);
      if (!isHex && !VALID_COLORS.has(value)) {
        diagnostics.push({
          line: ln,
          column: Math.max(1, raw.indexOf(colorMatch[1]) + 1),
          severity: 'warning',
          code: 'DSL-COLOR',
          message: `Unknown color token "${colorMatch[1]}".`,
          suggestion: `Use one of: ${IDENTITY_COLOR_NAMES.slice(0, 6).join(', ')}… or #RRGGBB`,
        });
      }
    }

    // Duplicate bare node declarations (cloud/flowchart style)
    if (
      parsed.diagramType === 'cloud' &&
      !trimmed.includes('>') &&
      !trimmed.includes('--') &&
      !trimmed.endsWith('{') &&
      trimmed !== '}'
    ) {
      const declMatch = trimmed.match(/^([A-Za-z][A-Za-z0-9_-]*)\s*\[/);
      if (declMatch) {
        const id = declMatch[1];
        const prev = seenNodeLines.get(id);
        if (prev) {
          diagnostics.push({
            line: ln,
            column: 1,
            severity: 'warning',
            code: 'DSL-DUP-ID',
            message: `Node "${id}" re-declared (first declared on line ${prev}).`,
            suggestion: 'Use a unique identifier or update attributes on the original line.',
          });
        } else {
          seenNodeLines.set(id, ln);
        }
      }
    }
  }

  if (braceBalance > 0) {
    diagnostics.push({
      line: lastOpenBraceLine,
      column: 1,
      severity: 'error',
      code: 'DSL-BRACE-OPEN',
      message: `Unclosed group block (${braceBalance} missing \`}\`).`,
      suggestion: 'Close the group block with `}`.',
    });
  }

  // 3. Warn about isolated nodes in cloud diagrams with >= 3 nodes
  if (parsed.diagramType === 'cloud' && parsed.nodes.length >= 3 && parsed.connections.length > 0) {
    const connected = new Set<string>();
    for (const c of parsed.connections) {
      connected.add(c.from);
      connected.add(c.to);
    }
    for (const node of parsed.nodes) {
      if (!connected.has(node.id)) {
        const ln = seenNodeLines.get(node.id) ?? 1;
        diagnostics.push({
          line: ln,
          column: 1,
          severity: 'info',
          code: 'DSL-ORPHAN',
          message: `Node "${node.label || node.id}" has no incoming or outgoing connectors.`,
          suggestion: `Connect it with \`${node.id} > Target\`.`,
        });
      }
    }
  }

  diagnostics.sort((a, b) => {
    const rank = { error: 0, warning: 1, info: 2 };
    return a.line - b.line || rank[a.severity] - rank[b.severity];
  });
  return diagnostics;
}

/**
 * Canonical idempotent formatter for Calque Architecture DSL.
 * Normalizes 2-space group indentation, arrow spacing, trailing whitespace,
 * and collapses consecutive blank lines without losing comments.
 */
export function formatArchitectDsl(source: string): string {
  const rawLines = source.split(/\r?\n/);
  const out: string[] = [];
  let indent = 0;
  let lastBlank = false;

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (!lastBlank && out.length > 0) {
        out.push('');
      }
      lastBlank = true;
      continue;
    }
    lastBlank = false;

    if (trimmed.startsWith('}')) {
      indent = Math.max(0, indent - 1);
    }

    let formatted = trimmed;
    if (!trimmed.startsWith('//') && !trimmed.startsWith('#')) {
      // Normalize single-space spacing around `<>` and `>` outside quotes
      formatted = formatted.replace(/(".*?")|(\s*<>\s*|\s*->\s*|\s*>\s*)/g, (m, quoted, arrow) => {
        if (quoted) return quoted;
        if (arrow.includes('<>')) return ' <> ';
        if (arrow.includes('->')) return ' -> ';
        return ' > ';
      });
      // Normalize spacing before `{`
      formatted = formatted.replace(/(".*?")|(\s*\{$)/g, (m, quoted, brace) =>
        quoted ? quoted : brace ? ' {' : m
      );
      // Clean duplicate spaces outside quotes
      formatted = formatted.replace(/(".*?")|( {2,})/g, (m, quoted) => (quoted ? quoted : ' '));
    }

    out.push(`${'  '.repeat(indent)}${formatted.trimEnd()}`);

    if (
      !trimmed.startsWith('//') &&
      !trimmed.startsWith('#') &&
      trimmed.endsWith('{')
    ) {
      indent += 1;
    }
  }

  while (out.length > 0 && out[out.length - 1] === '') {
    out.pop();
  }
  return out.join('\n');
}

/**
 * Resolves hover/context documentation for the token at the given cursor line and column.
 */
export function getDslHoverDoc(
  lineText: string,
  cursorCol: number,
  parsed: ParsedArchitectDsl
): DslHoverDoc | null {
  const trimmed = lineText.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('//') || trimmed.startsWith('#')) {
    return {
      symbol: 'comment',
      kind: 'syntax',
      summary: 'Comment line — ignored during compilation.',
    };
  }

  // Extract word under cursor
  const safeCol = Math.max(0, Math.min(lineText.length, cursorCol));
  let start = safeCol;
  let end = safeCol;
  while (start > 0 && /[A-Za-z0-9_-]/.test(lineText[start - 1])) start--;
  while (end < lineText.length && /[A-Za-z0-9_-]/.test(lineText[end])) end++;
  const token = lineText.slice(start, end);
  const lower = token.toLowerCase();

  // Check directives
  const firstWord = trimmed.split(/\s+/)[0]?.toLowerCase() ?? '';
  if (DIRECTIVE_DOCS[lower] && firstWord === lower) {
    return {
      symbol: token,
      kind: 'directive',
      ...DIRECTIVE_DOCS[lower],
    };
  }

  // Check attribute keys inside `[ ... ]`
  if (ATTR_DOCS[lower]) {
    return {
      symbol: `${token}:`,
      kind: 'attribute',
      ...ATTR_DOCS[lower],
    };
  }

  // Check declared nodes
  if (token) {
    const node = parsed.nodes.find((n) => n.id === token);
    if (node) {
      const incoming = parsed.connections.filter((c) => c.to === node.id).length;
      const outgoing = parsed.connections.filter((c) => c.from === node.id).length;
      return {
        symbol: node.label || node.id,
        kind: 'node',
        summary: `Node "${node.id}"${node.iconKey ? ` · icon: ${node.iconKey}` : ''}${node.color ? ` · ${node.color}` : ''}`,
        detail: `${incoming} in · ${outgoing} out${node.groupId ? ` · in ${node.groupId}` : ''}`,
      };
    }

    const group = parsed.groups.find((g) => g.id === token);
    if (group) {
      const memberCount = parsed.nodes.filter((n) => n.groupId === group.id).length;
      return {
        symbol: group.label || group.id,
        kind: 'group',
        summary: `Group boundary "${group.id}"`,
        detail: `${memberCount} member${memberCount === 1 ? '' : 's'}`,
      };
    }

    const entity = parsed.erdEntities.find((e) => e.id === token || e.label === token);
    if (entity) {
      return {
        symbol: entity.label || entity.id,
        kind: 'node',
        summary: `ERD Table "${entity.label || entity.id}"`,
        detail: `${entity.columns.length} column${entity.columns.length === 1 ? '' : 's'}`,
      };
    }
  }

  if (trimmed.includes('>') || trimmed.includes('<>')) {
    return {
      symbol: trimmed.includes('<>') ? '<>' : '>',
      kind: 'connector',
      summary: trimmed.includes('<>')
        ? 'Bidirectional connector'
        : 'Directed connector (append `: Label` to annotate)',
      detail: 'Example: API > DB: SQL · TLS',
    };
  }

  return null;
}

/**
 * Pure LCS-based line diff comparing baseline DSL against current draft DSL.
 */
export function computeDslLineDiff(baseCode: string, nextCode: string): DslDiffResult {
  const a = baseCode.split(/\r?\n/);
  const b = nextCode.split(/\r?\n/);
  const m = a.length;
  const n = b.length;

  // Guard against huge files: fallback to line-by-line index diff if > 400x400
  if (m * n > 160_000) {
    const lines: DslDiffHunkLine[] = [];
    const maxLen = Math.max(m, n);
    let added = 0;
    let removed = 0;
    for (let i = 0; i < maxLen; i++) {
      if (a[i] === b[i]) {
        lines.push({ kind: 'same', text: a[i], oldLine: i + 1, newLine: i + 1 });
      } else {
        if (i < m) {
          lines.push({ kind: 'removed', text: a[i], oldLine: i + 1 });
          removed += 1;
        }
        if (i < n) {
          lines.push({ kind: 'added', text: b[i], newLine: i + 1 });
          added += 1;
        }
      }
    }
    return { added, removed, lines };
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const lines: DslDiffHunkLine[] = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      lines.push({ kind: 'same', text: a[i], oldLine: i + 1, newLine: j + 1 });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({ kind: 'removed', text: a[i], oldLine: i + 1 });
      removed += 1;
      i += 1;
    } else {
      lines.push({ kind: 'added', text: b[j], newLine: j + 1 });
      added += 1;
      j += 1;
    }
  }
  while (i < m) {
    lines.push({ kind: 'removed', text: a[i], oldLine: i + 1 });
    removed += 1;
    i += 1;
  }
  while (j < n) {
    lines.push({ kind: 'added', text: b[j], newLine: j + 1 });
    added += 1;
    j += 1;
  }

  return { added, removed, lines };
}

/**
 * Resolves a live canvas element ID matching the DSL line under the user's cursor
 * for 2-way cursor-to-canvas navigation (`Cmd+Click` / Jump to node).
 */
export function resolveElementIdAtDslLine(
  lineText: string,
  liveElements: ExcalidrawElement[]
): string | null {
  const trimmed = lineText.trim();
  if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed === '}') {
    return null;
  }
  const match = trimmed.match(/^([A-Za-z][A-Za-z0-9_-]*)/);
  if (!match) return null;
  const candidate = match[1].toLowerCase();

  const exactDsl = liveElements.find(
    (el) => !el.isDeleted && el.dslKey && el.dslKey.toLowerCase() === candidate
  );
  if (exactDsl) return exactDsl.id;

  const byText = liveElements.find((el) => {
    if (el.isDeleted) return false;
    const label = (el.text || el.name || el.frameName || '').trim().toLowerCase();
    return label === candidate || label.replace(/\s+/g, '_') === candidate;
  });
  return byText?.id ?? null;
}
