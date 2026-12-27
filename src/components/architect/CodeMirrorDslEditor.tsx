import React, { useEffect, useRef } from 'react';
import { EditorState, RangeSetBuilder } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
  keymap,
  lineNumbers,
  highlightActiveLine,
} from '@codemirror/view';
import { autocompletion, type CompletionContext } from '@codemirror/autocomplete';
import { linter, lintGutter, type Diagnostic as CmDiagnostic } from '@codemirror/lint';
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
  placeholder?: string;
}

const KEYWORD_RE = /\b(direction|title|styleMode|typeface|group|color|icon|label|shape|right|left|up|down)\b/g;
const ARROW_RE = /(?:<-->|<->|-->|->|<>|--|>|<)/g;
const STRING_RE = /"[^"]*"/g;
const COMMENT_RE = /\/\/.*$/gm;

function buildDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const spans: Array<{ from: number; to: number; cls: string }> = [];

  for (const { from, to } of view.visibleRanges) {
    const text = view.state.doc.sliceString(from, to);
    const pushAll = (re: RegExp, cls: string) => {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        if (m[0].length === 0) break;
        spans.push({ from: from + m.index, to: from + m.index + m[0].length, cls });
      }
    };
    pushAll(COMMENT_RE, 'cm-dsl-comment');
    pushAll(STRING_RE, 'cm-dsl-string');
    pushAll(KEYWORD_RE, 'cm-dsl-keyword');
    pushAll(ARROW_RE, 'cm-dsl-arrow');
  }

  spans.sort((a, b) => a.from - b.from || b.to - a.to);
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

const COLOR_OPTIONS = ['white', 'slate', 'zinc', 'black', 'blue', 'green', 'amber', 'red', 'purple', 'cyan', 'teal'];
const ICON_IDS = BUILTIN_SCHEMA_ICONS.map((i) => ({ label: i.id, detail: `${i.category} · ${i.name}`, type: 'constant' }));

/**
 * Lazy-loaded CodeMirror 6 DSL Editor for Calque Schema:
 * - Syntax highlighting (keywords, arrows, strings, comments)
 * - Smart autocomplete (`icon:`, `color:`, DSL keywords, declared node IDs)
 * - Real inline diagnostic lint gutter
 * - Click-line-to-focus canvas node callback
 */
export function CodeMirrorDslEditor({
  value,
  onChange,
  diagnostics = [],
  knownNodeIds = [],
  theme = 'light',
  onFocusLine,
}: CodeMirrorDslEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onFocusLineRef = useRef(onFocusLine);
  const diagnosticsRef = useRef(diagnostics);
  const nodeIdsRef = useRef(knownNodeIds);

  onChangeRef.current = onChange;
  onFocusLineRef.current = onFocusLine;
  diagnosticsRef.current = diagnostics;
  nodeIdsRef.current = knownNodeIds;

  useEffect(() => {
    const parent = hostRef.current;
    if (!parent) return;

    const completeSource = (context: CompletionContext) => {
      const before = context.matchBefore(/(?:icon|color):\s*[a-zA-Z0-9_-]*|[a-zA-Z_][a-zA-Z0-9_-]*/);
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
      return {
        from: before.from,
        options: [
          ...['direction right', 'direction down', 'title ', 'icon: ', 'color: ', 'label: '].map((k) => ({
            label: k,
            type: 'keyword',
          })),
          ...nodeIdsRef.current.map((id) => ({ label: id, type: 'variable', detail: 'node' })),
        ],
      };
    };

    const diagLinter = linter((view) => {
      const out: CmDiagnostic[] = [];
      for (const d of diagnosticsRef.current) {
        const ln = Math.max(1, Math.min(view.state.doc.lines, d.line || 1));
        const lineObj = view.state.doc.line(ln);
        out.push({
          from: lineObj.from,
          to: lineObj.to,
          severity: d.severity === 'error' ? 'error' : 'warning',
          message: d.message,
        });
      }
      return out;
    });

    const themeExt = EditorView.theme({
      '&': {
        height: '100%',
        fontSize: '12.5px',
        fontFamily: 'var(--font-mono, "JetBrains Mono", ui-monospace, monospace)',
        backgroundColor: theme === 'dark' ? '#131418' : '#ffffff',
        color: theme === 'dark' ? '#e4e6ec' : '#1a1d21',
      },
      '.cm-scroller': { overflow: 'auto', lineHeight: '1.65' },
      '.cm-gutters': {
        backgroundColor: theme === 'dark' ? '#0f1013' : '#fafafa',
        color: theme === 'dark' ? '#6b7280' : '#9ca3af',
        borderRight: theme === 'dark' ? '1px solid #22252d' : '1px solid #ececec',
      },
      '.cm-dsl-keyword': { color: theme === 'dark' ? '#93c5fd' : '#1d4ed8', fontWeight: '600' },
      '.cm-dsl-arrow': { color: theme === 'dark' ? '#a78bfa' : '#6d28d9', fontWeight: '600' },
      '.cm-dsl-string': { color: theme === 'dark' ? '#86efac' : '#15803d' },
      '.cm-dsl-comment': { color: theme === 'dark' ? '#6b7280' : '#9ca3af', fontStyle: 'italic' },
    });

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        lintGutter(),
        diagLinter,
        dslHighlightPlugin,
        autocompletion({ override: [completeSource] }),
        keymap.of([]),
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
      ],
    });

    const view = new EditorView({ state, parent });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Recreate only on theme switch; doc updates sync below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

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

  return (
    <div
      ref={hostRef}
      data-testid="codemirror-dsl-editor"
      className="w-full h-full min-h-[220px] rounded-[6px] border border-[var(--velum-border)] overflow-hidden"
    />
  );
}
