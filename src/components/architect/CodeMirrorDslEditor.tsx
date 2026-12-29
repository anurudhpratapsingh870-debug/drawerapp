import React, { useEffect, useRef } from 'react';
import { EditorSelection, EditorState, RangeSetBuilder } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
} from '@codemirror/view';
import { autocompletion, type CompletionContext } from '@codemirror/autocomplete';
import {
  forceLinting,
  linter,
  lintGutter,
  type Diagnostic as CmDiagnostic,
} from '@codemirror/lint';
import { BUILTIN_SCHEMA_ICONS } from '../../../packages/icons/src/manifest';

export interface DslEditorDiagnostic {
  line: number;
  message: string;
  severity: 'error' | 'warning';
}

export interface CodeMirrorDslEditorProps {
  value: string;
  onChange: (next: string) => void;
  diagnostics?: DslEditorDiagnostic[];
  knownNodeIds?: string[];
  theme?: 'light' | 'dark';
  onFocusLine?: (lineNumber: number, lineText: string) => void;
  onFormat?: () => void;
  wrapLines?: boolean;
  placeholder?: string;
}

const KEYWORD_RE =
  /\b(direction|title|styleMode|colorMode|connectorStyle|typeface|type|group|alt|loop|opt|note|legend|enum|indexes|Table|Ref|over|right|left|up|down|pk|fk|uq|unique|nullable|uuid|string|int|integer|bigint|float|decimal|boolean|bool|timestamp|datetime|date|json|jsonb|text)\b/g;
const ATTR_KEY_RE = /\b(color|icon|label|subtitle|sla|shape|position|connection)(?=\s*:)/g;
const ARROW_RE = /(?:<-->|<->|-->|->|<>|--|>|<)/g;
const BRACKET_RE = /[{}[\]]/g;
const STRING_RE = /"(?:[^"\\]|\\.)*"/g;
const COMMENT_RE = /\/\/.*$/gm;

function buildDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const spans: Array<{ from: number; to: number; cls: string; prio: number }> = [];

  for (const { from, to } of view.visibleRanges) {
    const text = view.state.doc.sliceString(from, to);
    const pushAll = (re: RegExp, cls: string, prio: number) => {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        if (m[0].length === 0) break;
        spans.push({ from: from + m.index, to: from + m.index + m[0].length, cls, prio });
      }
    };
    pushAll(COMMENT_RE, 'cm-dsl-comment', 100);
    pushAll(STRING_RE, 'cm-dsl-string', 90);
    pushAll(ATTR_KEY_RE, 'cm-dsl-attr', 70);
    pushAll(ARROW_RE, 'cm-dsl-arrow', 65);
    pushAll(KEYWORD_RE, 'cm-dsl-keyword', 60);
    pushAll(BRACKET_RE, 'cm-dsl-bracket', 50);
  }

  spans.sort((a, b) => a.from - b.from || b.prio - a.prio || b.to - a.to);
  let lastEnd = -1;
  for (const s of spans) {
    if (s.from < lastEnd) continue;
    builder.add(s.from, s.to, Decoration.mark({ class: s.cls }));
    lastEnd = s.to;
  }
  return builder.finish();
}

const dslHighlightPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = buildDecorations(view);
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = buildDecorations(update.view);
      }
    }
  },
  { decorations: (v) => v.decorations }
);

const COLOR_OPTIONS = [
  'white',
  'slate',
  'zinc',
  'black',
  'blue',
  'indigo',
  'green',
  'emerald',
  'amber',
  'orange',
  'red',
  'rose',
  'purple',
  'violet',
  'cyan',
  'teal',
];

const SHAPE_OPTIONS = ['rectangle', 'diamond', 'cylinder', 'oval', 'document', 'hexagon'];

const ICON_IDS = BUILTIN_SCHEMA_ICONS.map((i) => ({
  label: i.id,
  detail: `${i.category} · ${i.name}`,
  type: 'constant',
}));

function insertTab(view: EditorView): boolean {
  const { state } = view;
  const changes = state.changeByRange((range) => {
    if (range.empty) {
      return {
        changes: { from: range.from, insert: '  ' },
        range: EditorSelection.cursor(range.from + 2),
      };
    }
    const startLine = state.doc.lineAt(range.from);
    const endLine = state.doc.lineAt(range.to);
    const edits: Array<{ from: number; insert: string }> = [];
    for (let ln = startLine.number; ln <= endLine.number; ln++) {
      edits.push({ from: state.doc.line(ln).from, insert: '  ' });
    }
    return {
      changes: edits,
      range: EditorSelection.range(range.from + 2, range.to + edits.length * 2),
    };
  });
  view.dispatch(changes);
  return true;
}

function outdentTab(view: EditorView): boolean {
  const { state } = view;
  const changes = state.changeByRange((range) => {
    const startLine = state.doc.lineAt(range.from);
    const endLine = state.doc.lineAt(range.to);
    const edits: Array<{ from: number; to: number }> = [];
    let removedTotal = 0;
    let removedFirst = 0;
    for (let ln = startLine.number; ln <= endLine.number; ln++) {
      const line = state.doc.line(ln);
      const lead = line.text.match(/^( {1,2})/)?.[1] ?? '';
      if (lead.length > 0) {
        edits.push({ from: line.from, to: line.from + lead.length });
        removedTotal += lead.length;
        if (ln === startLine.number) removedFirst = lead.length;
      }
    }
    if (edits.length === 0) return { range };
    return {
      changes: edits,
      range: EditorSelection.range(
        Math.max(startLine.from, range.from - removedFirst),
        Math.max(startLine.from, range.to - removedTotal)
      ),
    };
  });
  view.dispatch(changes);
  return true;
}

function insertSmartNewline(view: EditorView): boolean {
  const { state } = view;
  const range = state.selection.main;
  const line = state.doc.lineAt(range.from);
  const indent = line.text.match(/^\s*/)?.[0] ?? '';
  const before = line.text.slice(0, range.from - line.from).trimEnd();
  const after = state.doc.sliceString(range.to, Math.min(state.doc.length, range.to + 1));

  if (before.endsWith('{') && after === '}') {
    const insert = `\n${indent}  \n${indent}`;
    view.dispatch({
      changes: { from: range.from, to: range.to, insert },
      selection: EditorSelection.cursor(range.from + indent.length + 3),
    });
    return true;
  }

  const nextIndent = before.endsWith('{') ? `${indent}  ` : indent;
  const insert = `\n${nextIndent}`;
  view.dispatch({
    changes: { from: range.from, to: range.to, insert },
    selection: EditorSelection.cursor(range.from + insert.length),
  });
  return true;
}

function toggleLineComment(view: EditorView): boolean {
  const { state } = view;
  const range = state.selection.main;
  const startLine = state.doc.lineAt(range.from);
  const endLine = state.doc.lineAt(range.to);
  const lines: Array<{ from: number; text: string }> = [];
  for (let ln = startLine.number; ln <= endLine.number; ln++) {
    const l = state.doc.line(ln);
    lines.push({ from: l.from, text: l.text });
  }
  const allCommented = lines.every((l) => /^\s*\/\//.test(l.text));
  const edits = lines.map((l) => {
    if (allCommented) {
      const m = l.text.match(/^(\s*)\/\/\s?/);
      return m ? { from: l.from + m[1].length, to: l.from + m[0].length, insert: '' } : { from: l.from, insert: '' };
    }
    const lead = l.text.match(/^\s*/)?.[0].length ?? 0;
    return { from: l.from + lead, insert: '// ' };
  });
  view.dispatch({ changes: edits });
  return true;
}

/**
 * Eraser.io-grade CodeMirror 6 DSL Writer for Calque Schema:
 * - Full syntax highlighting (directives, blocks, attributes, arrows, types, strings, comments)
 * - Smart autocomplete (`icon:`, `color:`, `shape:`, keywords, declared node IDs)
 * - Live inline diagnostic lint gutter synced via `forceLinting`
 * - Native Tab/Shift-Tab indent, Enter smart-indent, Mod+/ comment toggle, Mod+Shift+F format
 * - Crisp Light/Dark semantic styling and click-line-to-focus canvas node callback
 */
export function CodeMirrorDslEditor({
  value,
  onChange,
  diagnostics = [],
  knownNodeIds = [],
  theme = 'light',
  onFocusLine,
  onFormat,
  wrapLines = true,
}: CodeMirrorDslEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onFocusLineRef = useRef(onFocusLine);
  const onFormatRef = useRef(onFormat);
  const diagnosticsRef = useRef(diagnostics);
  const nodeIdsRef = useRef(knownNodeIds);

  onChangeRef.current = onChange;
  onFocusLineRef.current = onFocusLine;
  onFormatRef.current = onFormat;
  diagnosticsRef.current = diagnostics;
  nodeIdsRef.current = knownNodeIds;

  useEffect(() => {
    const parent = hostRef.current;
    if (!parent) return;

    const completeSource = (context: CompletionContext) => {
      const before = context.matchBefore(/(?:icon|color|shape):\s*[a-zA-Z0-9_-]*|[a-zA-Z_][a-zA-Z0-9_-]*/);
      if (!before || (before.from === before.to && !context.explicit)) return null;

      if (/^icon:\s*/.test(before.text)) {
        const prefixLen = before.text.match(/^icon:\s*/)![0].length;
        return { from: before.from + prefixLen, options: ICON_IDS };
      }
      if (/^color:\s*/.test(before.text)) {
        const prefixLen = before.text.match(/^color:\s*/)![0].length;
        return {
          from: before.from + prefixLen,
          options: COLOR_OPTIONS.map((c) => ({ label: c, type: 'enum' })),
        };
      }
      if (/^shape:\s*/.test(before.text)) {
        const prefixLen = before.text.match(/^shape:\s*/)![0].length;
        return {
          from: before.from + prefixLen,
          options: SHAPE_OPTIONS.map((s) => ({ label: s, type: 'enum' })),
        };
      }
      return {
        from: before.from,
        options: [
          ...[
            'direction right',
            'direction down',
            'title ',
            'icon: ',
            'color: ',
            'label: ',
            'subtitle: ',
            'sla: ',
            'shape: ',
            'legend [position: top-right] {',
            'note [over: A, B] ""',
            'alt [label: "Retry"] {',
          ].map((k) => ({ label: k, type: 'keyword' })),
          ...nodeIdsRef.current.map((id) => ({ label: id, type: 'variable', detail: 'node' })),
        ],
      };
    };

    const diagLinter = linter(
      (view) => {
        const out: CmDiagnostic[] = [];
        for (const d of diagnosticsRef.current) {
          const ln = Math.max(1, Math.min(view.state.doc.lines, d.line || 1));
          const lineObj = view.state.doc.line(ln);
          const leading = lineObj.text.match(/^\s*/)?.[0].length ?? 0;
          const from = Math.min(lineObj.to, lineObj.from + leading);
          out.push({
            from,
            to: Math.max(from, lineObj.to),
            severity: d.severity === 'error' ? 'error' : 'warning',
            message: d.message,
          });
        }
        return out;
      },
      { delay: 220 }
    );

    const isDark = theme === 'dark';
    const themeExt = EditorView.theme({
      '&': {
        height: '100%',
        fontSize: '12.5px',
        fontFamily: 'var(--font-mono, "JetBrains Mono", ui-monospace, monospace)',
        backgroundColor: isDark ? '#131418' : '#ffffff',
        color: isDark ? '#e6e8ef' : '#1a1d21',
      },
      '.cm-content': {
        padding: '10px 0',
        caretColor: isDark ? '#f4f4f5' : '#171717',
      },
      '.cm-line': {
        padding: '0 12px',
      },
      '.cm-scroller': {
        overflow: 'auto',
        lineHeight: '1.65',
      },
      '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: isDark ? '#f4f4f5' : '#171717',
        borderLeftWidth: '1.6px',
      },
      '.cm-activeLine': {
        backgroundColor: isDark ? 'rgba(56, 152, 236, 0.08)' : 'rgba(40, 102, 223, 0.05)',
      },
      '.cm-activeLineGutter': {
        backgroundColor: isDark ? 'rgba(56, 152, 236, 0.12)' : 'rgba(40, 102, 223, 0.08)',
        color: isDark ? '#cbd5e1' : '#334155',
      },
      '&.cm-focused .cm-selectionBackground, ::selection': {
        backgroundColor: isDark ? 'rgba(99, 102, 241, 0.34)' : 'rgba(40, 102, 223, 0.18)',
      },
      '.cm-gutters': {
        backgroundColor: isDark ? '#0f1013' : '#fafafa',
        color: isDark ? '#6b7280' : '#94a3b8',
        borderRight: isDark ? '1px solid #22252d' : '1px solid #ececec',
        fontVariantNumeric: 'tabular-nums',
      },
      '.cm-lintRange-error': {
        backgroundImage: 'none',
        textDecoration: 'wavy underline #ef4444',
        textDecorationThickness: '1.2px',
        textUnderlineOffset: '2.5px',
      },
      '.cm-tooltip': {
        backgroundColor: isDark ? '#181a1f' : '#ffffff',
        color: isDark ? '#eceef2' : '#181a1f',
        border: isDark ? '1px solid #2f333d' : '1px solid #d0d0d0',
        borderRadius: '8px',
        boxShadow: '0 8px 24px -6px rgba(0, 0, 0, 0.22)',
      },
      '.cm-dsl-keyword': { color: isDark ? '#93c5fd' : '#1d4ed8', fontWeight: '600' },
      '.cm-dsl-attr': { color: isDark ? '#7dd3fc' : '#0369a1', fontWeight: '500' },
      '.cm-dsl-arrow': { color: isDark ? '#fb7185' : '#e11d48', fontWeight: '700' },
      '.cm-dsl-string': { color: isDark ? '#86efac' : '#15803d' },
      '.cm-dsl-bracket': { color: isDark ? '#fcd34d' : '#b45309', fontWeight: '600' },
      '.cm-dsl-comment': { color: isDark ? '#6b7280' : '#94a3b8', fontStyle: 'italic' },
    }, { dark: isDark });

    const extensions = [
      lineNumbers(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      lintGutter(),
      diagLinter,
      dslHighlightPlugin,
      autocompletion({ override: [completeSource] }),
      EditorView.contentAttributes.of({
        'aria-label': 'Calque Architecture DSL Editor',
        spellcheck: 'false',
      }),
      keymap.of([
        { key: 'Tab', run: insertTab },
        { key: 'Shift-Tab', run: outdentTab },
        { key: 'Enter', run: insertSmartNewline },
        { key: 'Mod-/', run: toggleLineComment },
        {
          key: 'Mod-Shift-f',
          run: () => {
            if (onFormatRef.current) {
              onFormatRef.current();
              return true;
            }
            return false;
          },
        },
      ]),
      themeExt,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          onChangeRef.current(update.state.doc.toString());
        }
        if (update.selectionSet && onFocusLineRef.current) {
          const line = update.state.doc.lineAt(update.state.selection.main.head);
          onFocusLineRef.current(line.number, line.text);
        }
      }),
    ];

    if (wrapLines) {
      extensions.push(EditorView.lineWrapping);
    }

    const state = EditorState.create({ doc: value, extensions });
    const view = new EditorView({ state, parent });
    viewRef.current = view;
    forceLinting(view);

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Recreate on theme or wrap toggle; doc & diagnostics sync below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, wrapLines]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    forceLinting(view);
  }, [diagnostics]);

  return (
    <div
      ref={hostRef}
      data-testid="codemirror-dsl-editor"
      className="w-full h-full min-h-[220px] rounded-[8px] border border-[var(--velum-border)] overflow-hidden"
    />
  );
}
