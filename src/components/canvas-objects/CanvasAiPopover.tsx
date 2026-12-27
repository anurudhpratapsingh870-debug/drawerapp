/**
 * Calque Swiss Draft — Unified In-Canvas Assistant Command Popover.
 *
 * Replaces generic sparkle/greeting AI boxes with a calm, borderless command
 * surface shared across Schema, Trace, and Huddle:
 *   - 40px context strip (dot + board title + count + close)
 *   - Full-bleed borderless prompt input with `1px` bottom hairline & `↵` submit
 *   - Underline tabs (e.g. Schema DSL | React JSX | Summary)
 *   - Recessed JetBrains Mono code pane with line numbers, token tinting & thin scrollbar
 *   - Fixed bottom action footer (honest engine indicator · Copy · Primary action)
 *
 * Supports all 5 UI states:
 *   1. Quick Actions (empty)
 *   2. Skeleton Loading
 *   3. Populated Output (syntax-highlighted code or readable prose)
 *   4. Recoverable Error (`role="alert"` + Retry)
 *   5. Optimistic Pending (`aria-busy="true"` disabled submit)
 */

import * as React from 'react';
import {
  AlertTriangle,
  Check,
  Code2,
  CornerDownLeft,
  Layers,
  ListChecks,
  Loader2,
  RefreshCw,
  Wand2,
  X,
  ArrowRight,
  FileText,
} from 'lucide-react';
import { cn } from '../../utils/cn';

export interface CanvasAiAction {
  id: string;
  label: string;
  shortLabel: string;
  prompt: string;
  icon: 'summary' | 'tasks' | 'blockers' | 'cluster' | 'code' | 'beautify';
  isCode?: boolean;
}

export interface CanvasAiPopoverProps {
  open: boolean;
  onClose: () => void;
  studio: 'huddle' | 'trace' | 'schema';
  boardTitle?: string;
  selectedCount?: number;
  contextMeta?: string;
  engineLabel?: string;
  primaryActionLabel?: string;
  /** Runs the prompt and returns text output or throws a descriptive Error. */
  onRunPrompt: (prompt: string, actionId?: string) => Promise<string>;
  onApplyResult?: (result: string, actionId?: string) => void;
  className?: string;
}

const DEFAULT_ACTIONS: Record<'huddle' | 'trace' | 'schema', readonly CanvasAiAction[]> = {
  trace: [
    {
      id: 'to-schema',
      label: 'Sketch → Schema DSL',
      shortLabel: 'Schema DSL',
      prompt: 'Translate the current wireframe or box flow into Calque Schema DSL.',
      icon: 'cluster',
      isCode: true,
    },
    {
      id: 'to-react',
      label: 'Sketch → React JSX',
      shortLabel: 'React JSX',
      prompt: 'Convert selected shapes into clean semantic React + Tailwind JSX.',
      icon: 'code',
      isCode: true,
    },
    {
      id: 'summarize',
      label: 'Summarize canvas',
      shortLabel: 'Summary',
      prompt: 'Summarize the flows and components drawn on this canvas.',
      icon: 'summary',
      isCode: false,
    },
    {
      id: 'beautify',
      label: 'Align to 8px grid',
      shortLabel: 'Beautify',
      prompt: 'Align objects to a clean 8px drafting grid and normalize spacing.',
      icon: 'beautify',
      isCode: false,
    },
  ],
  huddle: [
    {
      id: 'summarize',
      label: 'Summarize this board',
      shortLabel: 'Summary',
      prompt: 'Summarize the key themes, decisions, and open questions on this board.',
      icon: 'summary',
      isCode: false,
    },
    {
      id: 'cluster',
      label: 'Cluster stickies by theme',
      shortLabel: 'Clusters',
      prompt: 'Cluster sticky notes semantically and name each group concisely.',
      icon: 'cluster',
      isCode: false,
    },
    {
      id: 'to-tasks',
      label: 'Extract action items',
      shortLabel: 'Tasks',
      prompt: 'Extract concrete action items with suggested priorities and owners.',
      icon: 'tasks',
      isCode: false,
    },
    {
      id: 'blockers',
      label: 'Surface risks & blockers',
      shortLabel: 'Risks',
      prompt: 'Identify risks, missing owners, and bottlenecks in this board.',
      icon: 'blockers',
      isCode: false,
    },
  ],
  schema: [
    {
      id: 'summarize',
      label: 'Summarize architecture',
      shortLabel: 'Summary',
      prompt: 'Summarize components, protocols, and single points of failure.',
      icon: 'summary',
      isCode: false,
    },
    {
      id: 'blockers',
      label: 'Audit security & SPOFs',
      shortLabel: 'Audit',
      prompt: 'Check for unencrypted links, missing boundaries, and bottlenecks.',
      icon: 'blockers',
      isCode: false,
    },
    {
      id: 'to-tasks',
      label: 'Draft rollout checklist',
      shortLabel: 'Checklist',
      prompt: 'Create a prioritized rollout checklist from this topology.',
      icon: 'tasks',
      isCode: false,
    },
  ],
};

function ActionIcon({ icon }: { icon: CanvasAiAction['icon'] }) {
  const cls = 'w-3.5 h-3.5 text-[var(--at-ink-muted)] shrink-0';
  switch (icon) {
    case 'tasks':
      return <ListChecks className={cls} strokeWidth={1.7} />;
    case 'blockers':
      return <AlertTriangle className={cls} strokeWidth={1.7} />;
    case 'cluster':
      return <Layers className={cls} strokeWidth={1.7} />;
    case 'code':
      return <Code2 className={cls} strokeWidth={1.7} />;
    case 'beautify':
      return <Wand2 className={cls} strokeWidth={1.7} />;
    case 'summary':
    default:
      return <FileText className={cls} strokeWidth={1.7} />;
  }
}

/** Lightweight semantic highlighter for Schema DSL and JSX without external deps or inline hexes. */
function highlightCodeLine(line: string): React.ReactNode {
  if (/^\s*(?:title|direction|group|type|color|icon|shape)\b/.test(line)) {
    const match = line.match(/^(\s*)(title|direction|group)(\b)(.*)$/);
    if (match) {
      return (
        <>
          {match[1]}
          <span className="at-tok-kw">{match[2]}</span>
          {highlightInlineTokens(match[4])}
        </>
      );
    }
  }
  return highlightInlineTokens(line);
}

function highlightInlineTokens(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const tokenRegex = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:label|shape|color|icon|className|return|export|function|const|div|span|section|button)\s*[:=]?|[<>[\]{},]|->|>)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const tok = match[0];
    if (tok.startsWith('"') || tok.startsWith("'")) {
      parts.push(<span key={key++} className="at-tok-str">{tok}</span>);
    } else if (/^(?:export|function|const|return)\b/.test(tok)) {
      parts.push(<span key={key++} className="at-tok-kw">{tok}</span>);
    } else if (/[:=]$/.test(tok)) {
      parts.push(<span key={key++} className="at-tok-prop">{tok}</span>);
    } else {
      parts.push(<span key={key++} className="at-tok-op">{tok}</span>);
    }
    lastIndex = match.index + tok.length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts.length > 0 ? parts : text;
}

function looksLikeCode(text: string, action?: CanvasAiAction): boolean {
  if (action?.isCode) return true;
  if (/^\s*(?:title |direction |export |function |const |<div|<section)/m.test(text)) return true;
  if (/\[label:|>\s*\w+/.test(text)) return true;
  return false;
}

export function CanvasAiPopover({
  open,
  onClose,
  studio,
  boardTitle,
  selectedCount = 0,
  contextMeta,
  engineLabel = 'Deterministic · Local',
  primaryActionLabel,
  onRunPrompt,
  onApplyResult,
  className,
}: CanvasAiPopoverProps) {
  const actions = DEFAULT_ACTIONS[studio];
  const [prompt, setPrompt] = React.useState('');
  const [activeActionId, setActiveActionId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [result, setResult] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [lastCall, setLastCall] = React.useState<{ prompt: string; actionId?: string } | null>(null);
  const [copied, setCopied] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const reqIdRef = React.useRef(0);

  React.useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const activeAction = actions.find((a) => a.id === activeActionId);
  const tabActions = actions.slice(0, 3);
  const metaText =
    contextMeta ||
    (selectedCount > 0
      ? `${selectedCount} selected`
      : 'Canvas context');

  const execute = async (text: string, actionId?: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setError(null);
    setResult(null);
    if (actionId) setActiveActionId(actionId);
    setLastCall({ prompt: trimmed, actionId });
    try {
      const out = await onRunPrompt(trimmed, actionId);
      if (reqId !== reqIdRef.current) return;
      setResult(out);
    } catch (err) {
      if (reqId !== reqIdRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach assistant right now. Retry or check provider status.'
      );
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError('Clipboard access denied. Select the output text to copy manually.');
    }
  };

  const isCodeOutput = result ? looksLikeCode(result, activeAction) : false;
  const resultLines = result ? result.split('\n') : [];
  const resolvedPrimaryLabel =
    primaryActionLabel ||
    (studio === 'trace' && activeActionId === 'to-schema' ? 'Open in Schema' : 'Apply to board');

  return (
    <div
      role="dialog"
      aria-label="Calque Assistant"
      data-testid="atelier-ai-popover"
      onPointerDown={(e) => e.stopPropagation()}
      className={cn(
        'at-popover fixed bottom-[60px] right-3 z-[60] w-[420px] max-w-[calc(100vw-24px)] flex flex-col overflow-hidden border border-[var(--at-border-strong)]',
        className
      )}
    >
      {/* 40px Top Context Strip (dot + title + count + ×) */}
      <div className="h-11 px-4 flex items-center justify-between gap-2 border-b border-[var(--at-border)] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-1.5 h-1.5 rounded-full bg-[var(--at-ink)] shrink-0"
            aria-hidden="true"
          />
          <span className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--at-ink)] truncate">
            {boardTitle || 'Untitled Board'}
          </span>
          <span className="text-[13px] text-[var(--at-ink-muted)] truncate tabular-nums shrink-0">
            {metaText}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close assistant"
          className="at-icon-btn at-focus-ring !w-7 !h-7"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </div>

      {/* Seamless Borderless Command Input Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void execute(prompt, activeActionId || undefined);
        }}
        className="h-11 px-3.5 flex items-center gap-2 border-b border-[var(--at-border)] shrink-0 bg-[var(--at-surface)]"
      >
        <input
          ref={inputRef}
          type="text"
          value={prompt}
          disabled={loading}
          aria-label="Ask or run an action on this canvas"
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask or run an action on this canvas..."
          className="flex-1 min-w-0 bg-transparent text-[13.5px] text-[var(--at-ink)] placeholder:text-[var(--at-ink-muted)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!prompt.trim() || loading}
          aria-busy={loading || undefined}
          aria-label="Run command"
          className="at-icon-btn at-focus-ring !w-7 !h-7 text-[var(--at-accent)] disabled:text-[var(--at-ink-muted)] disabled:opacity-45"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />
          ) : (
            <CornerDownLeft className="w-3.5 h-3.5" strokeWidth={1.85} />
          )}
        </button>
      </form>

      {/* Clean Underline Tabs (zero stacked pill boxes) */}
      <div
        role="tablist"
        aria-label="Assistant output views"
        className="px-3.5 flex items-center gap-4 border-b border-[var(--at-border)] shrink-0 bg-[var(--at-surface)]"
      >
        {tabActions.map((tab) => {
          const active = activeActionId === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => void execute(tab.prompt, tab.id)}
              className={cn(
                'relative h-9 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors at-focus-ring',
                active
                  ? 'text-[var(--at-ink)] font-semibold'
                  : 'text-[var(--at-ink-muted)] hover:text-[var(--at-ink)]'
              )}
            >
              {tab.shortLabel}
              {active && (
                <span
                  className="absolute bottom-0 inset-x-0 h-[2px] bg-[var(--at-ink)]"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Body: States 1–4 */}
      <div className="min-h-[156px] max-h-[260px] overflow-y-auto at-thin-scroll flex flex-col">
        {/* State 2: Matched Skeleton Loading */}
        {loading && (
          <div className="p-4 flex flex-col gap-2.5 bg-[var(--at-code-bg)] flex-1" aria-busy="true" aria-label="Generating output">
            <div className="at-skel h-3.5 w-3/5" />
            <div className="at-skel h-3.5 w-5/6" />
            <div className="at-skel h-3.5 w-2/3" />
            <div className="at-skel h-3.5 w-4/5" />
            <div className="at-skel h-3.5 w-1/2" />
          </div>
        )}

        {/* State 4: Recoverable Error */}
        {error && !loading && (
          <div role="alert" className="p-4 flex flex-col gap-2.5 bg-[var(--at-danger-bg)] flex-1">
            <p className="text-[12px] leading-[1.5] text-[var(--at-danger)] font-medium">{error}</p>
            {lastCall && (
              <button
                type="button"
                onClick={() => void execute(lastCall.prompt, lastCall.actionId)}
                className="at-btn-ghost at-focus-ring self-start inline-flex items-center gap-1.5 h-8 px-2.5 text-[12px] bg-[var(--at-surface)] border border-[var(--at-border-strong)] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.7} />
                Retry
              </button>
            )}
          </div>
        )}

        {/* State 3: Populated Output — Line-Numbered JetBrains Mono Code or Clean Prose */}
        {result && !loading && (
          isCodeOutput ? (
            <div className="at-code-pane py-3 px-0 overflow-x-auto at-thin-scroll flex-1">
              <div className="min-w-max">
                {resultLines.map((line, i) => (
                  <div key={i} className="flex items-start px-3.5 hover:bg-[var(--at-surface-hover)]/50">
                    <span className="at-code-gutter w-6 pr-3 text-right shrink-0">{i + 1}</span>
                    <span className="whitespace-pre">{highlightCodeLine(line)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-4 bg-[var(--at-code-bg)] text-[13.5px] leading-[1.6] text-[var(--at-ink)] whitespace-pre-wrap break-words flex-1">
              {result}
            </div>
          )
        )}

        {/* State 1: Quiet Quick Command List (empty) */}
        {!loading && !result && !error && (
          <div className="p-1.5 flex flex-col gap-0.5 flex-1">
            {actions.map((action, idx) => (
              <button
                key={action.id}
                type="button"
                onClick={() => void execute(action.prompt, action.id)}
                className={cn(
                  'at-btn-ghost at-focus-ring h-9 px-2.5 flex items-center justify-between gap-2 text-[13px] font-medium text-left cursor-pointer',
                  idx === 0 && 'bg-[var(--at-surface-sub)] text-[var(--at-ink)]'
                )}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <ActionIcon icon={action.icon} />
                  <span className="truncate">{action.label}</span>
                </span>
                {idx === 0 && (
                  <CornerDownLeft className="w-3.5 h-3.5 text-[var(--at-ink-muted)] shrink-0" strokeWidth={1.7} />
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Fixed Bottom Footer (never scrolls out of view) */}
      <div className="h-11 px-4 flex items-center justify-between gap-2 border-t border-[var(--at-border)] bg-[var(--at-surface)] shrink-0">
        <div className="inline-flex items-center gap-1.5 min-w-0 text-[12.5px] font-medium text-[var(--at-ink-2)]">
          <span
            className="w-1.5 h-1.5 rounded-full bg-[var(--at-success)] shrink-0"
            aria-hidden="true"
          />
          <span className="truncate">{engineLabel}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {result && (
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="at-btn-ghost at-focus-ring h-8 px-2.5 inline-flex items-center gap-1 text-[13px] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[var(--at-success)]" strokeWidth={2} /> : null}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}
          {result && onApplyResult && (
            <button
              type="button"
              onClick={() => onApplyResult(result, lastCall?.actionId)}
              className="at-btn-primary at-focus-ring h-8 px-3 inline-flex items-center gap-1.5 text-[13px] cursor-pointer"
            >
              <span>{resolvedPrimaryLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.85} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
