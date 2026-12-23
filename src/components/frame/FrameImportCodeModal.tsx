import React, { useEffect, useMemo, useState } from 'react';
import { Code2, ShieldCheck, X, Layers, Plus } from 'lucide-react';
import { FrameDesignTokens, FrameLayoutMode, FrameNode } from '../../utils/frameEngine';
import { parseHtmlTailwindToNodes } from '../../utils/frameStudioPro';

interface FrameImportCodeModalProps {
  open: boolean;
  onClose: () => void;
  tokens: FrameDesignTokens;
  activeArtboardName?: string;
  activeArtboardWidth?: number;
  onImport: (payload: {
    nodes: FrameNode[];
    target: 'current' | 'new';
    layoutHint: FrameLayoutMode;
    screenName: string;
  }) => void;
}

const SAMPLE_SNIPPET = `<nav class="flex items-center justify-between">
  Acme Cloud | Overview · Billing · Team
</nav>
<h1 class="text-2xl font-bold">Upgrade your workspace</h1>
<div class="grid grid-cols-2 gap-4">
  <div>$48,290 MRR +14%</div>
  <div>1,284 Active Seats</div>
</div>
<input name="work_email" placeholder="alex@acme.dev" />
<button class="bg-blue-600 text-white rounded-lg">Start 14-day trial</button>
<ul>
  <li>Unlimited DESIGN.md sync</li>
  <li>Figma-ready Flexbox export</li>
  <li>Role-based workspace controls</li>
</ul>`;

export const FrameImportCodeModal: React.FC<FrameImportCodeModalProps> = ({
  open,
  onClose,
  tokens,
  activeArtboardName,
  activeArtboardWidth,
  onImport,
}) => {
  const [markup, setMarkup] = useState(SAMPLE_SNIPPET);
  const [snapToTokens, setSnapToTokens] = useState(true);
  const [target, setTarget] = useState<'current' | 'new'>('new');
  const [screenName, setScreenName] = useState('Imported Code Screen');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  const parsed = useMemo(
    () =>
      parseHtmlTailwindToNodes(markup, {
        tokens,
        width: activeArtboardWidth ? Math.max(280, activeArtboardWidth - 48) : 342,
        snapToTokens,
      }),
    [markup, tokens, activeArtboardWidth, snapToTokens]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Import HTML or Tailwind to editable layers"
    >
      <div className="oc-command-dialog flex max-h-[82vh] w-full max-w-[780px] flex-col overflow-hidden border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--velum-border)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-[var(--velum-accent-brand)]" />
            <div>
              <h2 className="text-[13.5px] font-semibold leading-tight">Import HTML / Tailwind to layers</h2>
              <p className="text-[11px] text-[var(--velum-ink-muted)]">
                Deterministically parses semantic tags into editable, token-bound Frame components.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]"
            aria-label="Close import modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-0 overflow-hidden md:grid-cols-12">
          <div className="flex flex-col border-b border-[var(--velum-border)] p-3.5 md:col-span-7 md:border-b-0 md:border-r">
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="frame-import-markup" className="text-[11.5px] font-medium text-[var(--velum-ink)]">
                Source markup
              </label>
              <button
                type="button"
                onClick={() => setMarkup(SAMPLE_SNIPPET)}
                className="text-[11px] font-medium text-[var(--velum-accent-ink)] hover:underline"
              >
                Load sample
              </button>
            </div>
            <textarea
              id="frame-import-markup"
              value={markup}
              onChange={(e) => setMarkup(e.target.value)}
              spellCheck={false}
              placeholder="Paste HTML or Tailwind JSX markup here…"
              className="min-h-[240px] flex-1 resize-none rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 p-2.5 font-mono text-[11.5px] leading-relaxed text-[var(--velum-ink)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            />
            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[var(--velum-ink-muted)]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--velum-accent-brand)]" />
              <span>Scripts, iframes, and inline event handlers are automatically stripped.</span>
            </div>
          </div>

          <div className="flex flex-col overflow-hidden p-3.5 md:col-span-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink)]">Detected layers</span>
              <span className="font-mono text-[10.5px] text-[var(--velum-ink-muted)] tabular-nums">
                {parsed.nodes.length} nodes
              </span>
            </div>

            <div className="mb-3 max-h-[210px] flex-1 space-y-1 overflow-y-auto rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/30 p-1.5">
              {parsed.nodes.length === 0 ? (
                <div className="px-2 py-8 text-center text-[11px] text-[var(--velum-ink-muted)]">
                  Paste valid HTML to preview layers.
                </div>
              ) : (
                parsed.nodes.map((node, i) => (
                  <div
                    key={`${node.id}_${i}`}
                    className="flex items-center justify-between gap-2 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2 py-1.5 text-[11.5px]"
                  >
                    <span className="flex min-w-0 items-center gap-1.5 truncate">
                      <Layers className="h-3 w-3 shrink-0 text-[var(--velum-ink-muted)]" />
                      <span className="truncate font-medium">{node.label}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-[var(--velum-ink-muted)]">
                      {node.type}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2.5 text-[11.5px]">
              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-[6px] border border-[var(--velum-border)] px-2.5 py-2">
                <span>Snap fills & radii to active tokens</span>
                <input
                  type="checkbox"
                  checked={snapToTokens}
                  onChange={(e) => setSnapToTokens(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--velum-accent-brand)]"
                />
              </label>

              <div className="space-y-1.5">
                <span className="block text-[11px] text-[var(--velum-ink-muted)]">Insert destination</span>
                <div className="calque-segment-track grid grid-cols-2 bg-[var(--velum-surface-muted)]">
                  <button
                    type="button"
                    onClick={() => setTarget('new')}
                    className={`calque-segment-btn px-2 py-1.5 text-[11.5px] font-medium transition-colors ${
                      target === 'new'
                        ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    New artboard
                  </button>
                  <button
                    type="button"
                    onClick={() => setTarget('current')}
                    disabled={!activeArtboardName}
                    className={`calque-segment-btn px-2 py-1.5 text-[11.5px] font-medium transition-colors disabled:opacity-40 ${
                      target === 'current'
                        ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    Current screen
                  </button>
                </div>
              </div>

              {target === 'new' && (
                <input
                  type="text"
                  value={screenName}
                  onChange={(e) => setScreenName(e.target.value)}
                  placeholder="New artboard name"
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2.5 py-1.5 text-[12px] text-[var(--velum-ink)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 px-4 py-2.5">
          <span className="text-[11px] text-[var(--velum-ink-muted)]">{parsed.detectedSummary}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="calque-btn-secondary px-3 py-1.5 text-[12px]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={parsed.nodes.length === 0}
              onClick={() => {
                onImport({
                  nodes: parsed.nodes,
                  target,
                  layoutHint: parsed.layoutHint,
                  screenName: screenName.trim() || 'Imported Screen',
                });
                onClose();
              }}
              className="calque-btn-primary flex items-center gap-1.5 px-3 py-1.5 text-[12px] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Insert {parsed.nodes.length} layers
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
