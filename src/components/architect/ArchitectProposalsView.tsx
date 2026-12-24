import React, { useMemo, useState } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import { buildProposalBillOfMaterials } from '../../utils/architectGovernanceEngine';
import {
  IconCheck,
  IconCode,
  IconCopy,
  IconDownload,
  IconFlowGraph,
} from '../icons/VelumIcons';

interface ArchitectProposalsViewProps {
  boardTitle: string;
  elements: ExcalidrawElement[];
  proposalMarkdown?: string;
  onUpdateProposalMarkdown: (markdown: string) => void;
  onJumpToMap: (elementId: string) => void;
}

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-[var(--velum-ink)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

function SimpleMarkdownPreview({ markdown }: { markdown: string }) {
  const lines = markdown.split('\n');
  return (
    <div className="space-y-2.5 text-[13px] leading-relaxed text-[var(--velum-ink-secondary)]">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (trimmed.startsWith('# ')) {
          return (
            <h1 key={idx} className="text-[19px] font-bold tracking-[-0.02em] text-[var(--velum-ink)] pb-1.5 border-b border-[var(--velum-border)]">
              {renderInlineBold(trimmed.slice(2))}
            </h1>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h2 key={idx} className="text-[14.5px] font-bold text-[var(--velum-ink)] pt-2">
              {renderInlineBold(trimmed.slice(3))}
            </h2>
          );
        }
        if (trimmed.startsWith('### ')) {
          return (
            <h3 key={idx} className="text-[13px] font-semibold text-[var(--velum-ink)] pt-1">
              {renderInlineBold(trimmed.slice(4))}
            </h3>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-2">
              <span className="mt-[7px] w-1.5 h-1.5 rounded-full bg-[var(--velum-accent)] shrink-0" />
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

export function ArchitectProposalsView({
  boardTitle,
  elements,
  proposalMarkdown,
  onUpdateProposalMarkdown,
  onJumpToMap,
}: ArchitectProposalsViewProps) {
  const [mode, setMode] = useState<'split' | 'edit' | 'preview'>('split');
  const [copied, setCopied] = useState(false);

  const bom = useMemo(
    () => buildProposalBillOfMaterials(elements, boardTitle),
    [elements, boardTitle]
  );

  const activeMarkdown = proposalMarkdown ?? bom.defaultProposalMarkdown;

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(activeMarkdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      handleDownloadMarkdown();
    }
  };

  const handleDownloadMarkdown = () => {
    const slug = (boardTitle || 'architecture-proposal')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const blob = new Blob([activeMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'architecture'}.rfc.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      data-testid="architect-proposals-view"
      className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-[var(--velum-canvas)] text-[var(--velum-ink)]"
    >
      {/* MAIN COLUMN: Architecture Proposal RFC Editor & Preview */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col border-b lg:border-b-0 lg:border-r border-[var(--velum-border)]">
        {/* Toolbar */}
        <div className="h-11 px-4 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <IconCode className="w-4 h-4 text-[var(--velum-accent)] shrink-0" />
            <span className="text-[12.5px] font-semibold truncate">
              Architecture Design Proposal (RFC)
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[5px] bg-[var(--velum-segment-track)]">
              {(
                [
                  { id: 'split', label: 'Split' },
                  { id: 'edit', label: 'Markdown' },
                  { id: 'preview', label: 'Preview' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`h-6 px-2.5 rounded-[3px] text-[11px] font-medium cursor-pointer transition-colors ${
                    mode === tab.id
                      ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] font-semibold shadow-xs'
                      : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="architect-proposal-sync-btn"
              onClick={() => onUpdateProposalMarkdown(bom.defaultProposalMarkdown)}
              className="h-7 px-2.5 rounded-[5px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              title="Regenerate RFC summary & Bill of Materials from active Map"
            >
              <IconFlowGraph className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
              <span>Generate from Map</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyMarkdown()}
              className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              {copied ? (
                <>
                  <IconCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <IconCopy className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                  <span>Copy</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="h-7 px-2.5 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export .md</span>
            </button>
          </div>
        </div>

        {/* Editor / Preview Canvas */}
        <div
          className={`flex-1 min-h-0 grid ${
            mode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {(mode === 'edit' || mode === 'split') && (
            <textarea
              data-testid="architect-proposal-editor"
              aria-label="Architecture Design Proposal Markdown editor"
              value={activeMarkdown}
              onChange={(e) => onUpdateProposalMarkdown(e.target.value)}
              placeholder="# Architecture Proposal..."
              spellCheck={false}
              className={`w-full h-full min-h-[260px] p-5 bg-[var(--velum-surface)] text-[var(--velum-ink)] font-mono text-[12.5px] leading-relaxed resize-none focus:outline-none ${
                mode === 'split' ? 'border-b md:border-b-0 md:border-r border-[var(--velum-border)]' : ''
              }`}
            />
          )}
          {(mode === 'preview' || mode === 'split') && (
            <div className="flex-1 min-h-0 overflow-y-auto velum-thin-scroll p-6 bg-[var(--velum-canvas)]">
              <SimpleMarkdownPreview markdown={activeMarkdown} />
            </div>
          )}
        </div>
      </div>

      {/* RIGHT SIDEBAR: Live Bill of Materials from Canvas */}
      <aside className="w-full lg:w-80 xl:w-88 shrink-0 bg-[var(--velum-surface)] overflow-y-auto velum-thin-scroll p-4 space-y-4">
        <div className="space-y-1 border-b border-[var(--velum-border)] pb-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
            Live Bill of Materials
          </div>
          <p className="text-[11.5px] text-[var(--velum-ink-secondary)] tabular-nums">
            {bom.totalNodes} diagram assets · {bom.connectorsCount} data flows · {bom.erdTableCount} ERD tables
          </p>
        </div>

        {[
          { title: 'Services & Edge', items: bom.services },
          { title: 'Datastores & Messaging', items: bom.datastores },
          { title: 'Trust Boundaries', items: bom.boundaries },
        ].map((group) => (
          <section key={group.title} className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              <span>{group.title}</span>
              <span className="font-mono-tabular">{group.items.length}</span>
            </div>
            {group.items.length === 0 ? (
              <div className="text-[11.5px] text-[var(--velum-ink-muted)] py-1.5">
                None placed on active Map yet.
              </div>
            ) : (
              <div className="space-y-1">
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onJumpToMap(item.elementId)}
                    className="w-full text-left px-2.5 py-2 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] bg-[var(--velum-surface-muted)]/40 hover:bg-[var(--velum-accent-soft)]/50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[var(--velum-ink)] truncate">
                        {item.name}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                        {item.kind}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-[var(--velum-ink-secondary)] truncate mt-0.5">
                      {item.technology} · {item.owner}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        ))}
      </aside>
    </div>
  );
}
