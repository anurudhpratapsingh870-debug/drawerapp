import React, { useMemo, useRef, useState } from 'react';
import { ExcalidrawElement, ScenePage } from '../../types/excalidraw';
import { generateArchitectDesignDoc } from '../../utils/architectMapEngine';
import {
  DocCalloutKind,
  extractDocHeadings,
  isCompilableDslLanguage,
  parseArchitectMarkdownDoc,
  toggleMarkdownChecklistLine,
} from '../../utils/architectDocMarkdown';
import { SceneThumbnailSVG } from '../SceneThumbnailSVG';
import {
  IconArrowRight,
  IconCheck,
  IconCopy,
  IconDownload,
  IconFileText,
  IconLayers,
  IconPlay,
  IconSpark,
} from '../icons/VelumIcons';

export interface ArchitectDocSplitPaneProps {
  sceneId?: string;
  boardTitle: string;
  markdown: string;
  pages: ScenePage[];
  activePageId: string;
  allPageElements: ExcalidrawElement[];
  theme: 'light' | 'dark';
  onChangeMarkdown: (next: string) => void;
  onSelectPage: (pageId: string) => void;
  onFocusElement?: (elementId: string) => void;
  onOpenAiDocAssist?: () => void;
  onCompileDslSnippet?: (dslCode: string) => void;
}

const CALLOUT_STYLES: Record<
  DocCalloutKind,
  { border: string; bg: string; badge: string; label: string }
> = {
  note: {
    border: 'border-blue-500/25',
    bg: 'bg-blue-500/[0.06]',
    badge: 'text-blue-600 dark:text-blue-300',
    label: 'NOTE',
  },
  tip: {
    border: 'border-emerald-500/25',
    bg: 'bg-emerald-500/[0.06]',
    badge: 'text-emerald-600 dark:text-emerald-300',
    label: 'TIP',
  },
  important: {
    border: 'border-indigo-500/25',
    bg: 'bg-indigo-500/[0.06]',
    badge: 'text-indigo-600 dark:text-indigo-300',
    label: 'DECISION',
  },
  warning: {
    border: 'border-amber-500/30',
    bg: 'bg-amber-500/[0.07]',
    badge: 'text-amber-700 dark:text-amber-300',
    label: 'WARNING',
  },
  caution: {
    border: 'border-rose-500/30',
    bg: 'bg-rose-500/[0.07]',
    badge: 'text-rose-700 dark:text-rose-300',
    label: 'CAUTION',
  },
};

const WRITE_INSERT_BLOCKS: Array<{ id: string; label: string; snippet: string }> = [
  { id: 'h2', label: '+ Section', snippet: '\n## New Architecture Section\nDescribe design rationale and trade-offs.\n' },
  {
    id: 'callout',
    label: '+ Callout',
    snippet: '\n> [!NOTE] Design Constraint\n> Document latency budgets, failover RTO/RPO, or compliance boundaries.\n',
  },
  {
    id: 'checklist',
    label: '+ Checklist',
    snippet: '\n- [ ] Security threat model reviewed\n- [ ] Load test verified at 2x peak RPS\n',
  },
  {
    id: 'code',
    label: '+ Code',
    snippet: '\n```sql\nCREATE INDEX idx_ledger_org_created ON ledger_entries (org_id, created_at DESC);\n```\n',
  },
  {
    id: 'eraser',
    label: '+ DSL Block',
    snippet:
      '\n```eraser\ntitle Embedded Service Flow\nClient [icon: browser] > API [icon: gateway] > DB [icon: postgres]\n```\n',
  },
  {
    id: 'adr',
    label: '+ ADR',
    snippet:
      '\n## ADR: Architecture Decision Record\n- **Status:** Proposed\n- **Context:** Summarize technical drivers and constraints.\n- **Decision:** State the selected architecture and alternatives rejected.\n- **Consequences:** List operational benefits and risks.\n',
  },
];

export function ArchitectDocSplitPane({
  sceneId,
  boardTitle,
  markdown,
  pages,
  activePageId,
  allPageElements,
  theme,
  onChangeMarkdown,
  onSelectPage,
  onFocusElement,
  onOpenAiDocAssist,
  onCompileDslSnippet,
}: ArchitectDocSplitPaneProps) {
  const [docMode, setDocMode] = useState<'write' | 'preview'>('preview');
  const [showOutline, setShowOutline] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  const activePage = pages.find((p) => p.id === activePageId) || pages[0];

  const effectiveMarkdown = useMemo(() => {
    if (markdown && markdown.trim().length > 0) return markdown;
    return generateArchitectDesignDoc(boardTitle, allPageElements, activePage?.id, activePage?.name);
  }, [markdown, boardTitle, allPageElements, activePage?.id, activePage?.name]);

  const headings = useMemo(() => extractDocHeadings(effectiveMarkdown), [effectiveMarkdown]);
  const parsedBlocks = useMemo(() => parseArchitectMarkdownDoc(effectiveMarkdown), [effectiveMarkdown]);

  const checklistStats = useMemo(() => {
    const items = parsedBlocks.filter((b) => b.type === 'checklist');
    const done = items.filter((b) => b.type === 'checklist' && b.checked).length;
    return { total: items.length, done };
  }, [parsedBlocks]);

  const handleInsertDiagramEmbed = () => {
    const pageId = activePage?.id || 'page_1';
    const caption = activePage?.name || boardTitle || 'Architecture Diagram';
    const token = `\n[[diagram:${pageId}|${caption}]]\n`;
    onChangeMarkdown(`${effectiveMarkdown.trimEnd()}\n${token}`);
  };

  const handleGenerateFromCanvas = () => {
    const generated = generateArchitectDesignDoc(
      boardTitle,
      allPageElements,
      activePage?.id,
      activePage?.name
    );
    onChangeMarkdown(generated);
    setDocMode('preview');
  };

  const handleCopyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // Clipboard may be restricted in headless contexts
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1400);
  };

  const handleDownloadMarkdown = () => {
    const safeName = (boardTitle || 'architecture-rfc')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const blob = new Blob([effectiveMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName || 'architecture-rfc'}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleScrollToHeading = (headingId: string) => {
    if (docMode !== 'preview') {
      setDocMode('preview');
      window.setTimeout(() => {
        document.getElementById(headingId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return;
    }
    document.getElementById(headingId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section
      data-testid="architect-doc-split-pane"
      onPointerDown={(e) => e.stopPropagation()}
      className="h-full flex flex-col bg-[var(--velum-surface)] border-r border-[var(--velum-border)] select-text"
    >
      {/* Doc Header Bar (calm Eraser/Linear editorial chrome — zero pill-border soup) */}
      <div className="h-10 px-3 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-between gap-2 shrink-0 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0 shrink">
          <div className="inline-flex items-center p-0.5 rounded-[8px] bg-[var(--velum-surface-muted)]/80 shrink-0">
            {(['preview', 'write'] as const).map((m) => (
              <button
                key={m}
                type="button"
                data-testid={`architect-doc-mode-${m}`}
                onClick={() => setDocMode(m)}
                className={`h-6 px-2.5 rounded-[6px] text-[11.5px] font-medium capitalize whitespace-nowrap cursor-pointer transition-all ${
                  docMode === m
                    ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                    : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          {headings.length > 0 && (
            <button
              type="button"
              data-testid="architect-doc-outline-toggle"
              onClick={() => setShowOutline((v) => !v)}
              className={`h-7 px-2 rounded-[7px] text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                showOutline
                  ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-semibold'
                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]/70'
              }`}
            >
              Outline ({headings.length})
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 relative">
          <button
            type="button"
            data-testid="architect-doc-embed-btn"
            onClick={handleInsertDiagramEmbed}
            className="hidden xl:inline-flex h-7 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] items-center cursor-pointer whitespace-nowrap transition-colors"
          >
            + Embed
          </button>
          {onOpenAiDocAssist && (
            <button
              type="button"
              data-testid="architect-doc-ai-btn"
              onClick={onOpenAiDocAssist}
              className="hidden sm:inline-flex h-7 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
            >
              <IconSpark className="w-3 h-3 text-[var(--velum-accent)]" />
              <span>AI</span>
            </button>
          )}
          <button
            type="button"
            data-testid="architect-doc-generate-btn"
            onClick={handleGenerateFromCanvas}
            className="h-7 px-2.5 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
          >
            <IconSpark className="w-3 h-3 text-[var(--velum-accent)]" />
            <span>Sync</span>
          </button>
          <button
            type="button"
            data-testid="architect-doc-copy-btn"
            title="Copy Markdown"
            aria-label="Copy Markdown"
            onClick={() => void handleCopyText(effectiveMarkdown, 'doc_all')}
            className="hidden xl:flex w-7 h-7 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            {copiedId === 'doc_all' ? <IconCheck className="w-3.5 h-3.5 text-emerald-500" /> : <IconCopy className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            data-testid="architect-doc-export-md-btn"
            title="Export .md"
            aria-label="Export Markdown File"
            onClick={handleDownloadMarkdown}
            className="hidden xl:flex w-7 h-7 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <IconDownload className="w-3.5 h-3.5" />
          </button>
          <div className="relative xl:hidden">
            <button
              type="button"
              data-testid="architect-doc-more-btn"
              title="More Doc actions"
              aria-label="More Doc actions"
              aria-expanded={moreMenuOpen}
              onClick={() => setMoreMenuOpen((v) => !v)}
              className="w-7 h-7 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <span aria-hidden="true" className="text-[13px] leading-none font-bold">⋯</span>
            </button>
            {moreMenuOpen && (
              <div
                data-testid="architect-doc-more-menu"
                className="oc-floating-paper oc-popover-panel absolute right-0 top-9 z-40 w-44 !rounded-[12px] p-1.5 text-[11.5px]"
              >
                <button
                  type="button"
                  onClick={() => {
                    handleInsertDiagramEmbed();
                    setMoreMenuOpen(false);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[10px] text-left text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                >
                  + Embed Diagram
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleCopyText(effectiveMarkdown, 'doc_all');
                    setMoreMenuOpen(false);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[10px] text-left text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                >
                  Copy Markdown
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDownloadMarkdown();
                    setMoreMenuOpen(false);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[10px] text-left text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                >
                  Export .md
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Document Outline (TOC) Strip */}
      {showOutline && headings.length > 0 && (
        <nav
          aria-label="Document Outline"
          data-testid="architect-doc-outline-nav"
          className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 max-h-36 overflow-y-auto velum-thin-scroll shrink-0"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Document Outline
            </span>
            {checklistStats.total > 0 && (
              <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
                Checklist {checklistStats.done}/{checklistStats.total}
              </span>
            )}
          </div>
          <div className="space-y-0.5">
            {headings.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => handleScrollToHeading(h.id)}
                className={`w-full text-left py-1 px-2 rounded-[8px] text-[11.5px] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface)] truncate cursor-pointer transition-colors ${
                  h.level === 1 ? 'font-semibold' : h.level === 2 ? 'pl-3.5' : 'pl-6 text-[11px]'
                }`}
              >
                {h.text}
              </button>
            ))}
          </div>
        </nav>
      )}

      {/* Write Mode Quick Block Insert Bar */}
      {docMode === 'write' && (
        <div
          data-testid="architect-doc-insert-toolbar"
          className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0"
        >
          {WRITE_INSERT_BLOCKS.map((blk) => (
            <button
              key={blk.id}
              type="button"
              data-testid={`architect-doc-insert-${blk.id}`}
              onClick={() => onChangeMarkdown(`${effectiveMarkdown.trimEnd()}\n${blk.snippet.trimStart()}`)}
              className="h-6 px-2.5 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] whitespace-nowrap cursor-pointer transition-colors"
            >
              {blk.label}
            </button>
          ))}
        </div>
      )}

      {/* Editor or Rich Formatted Live Preview */}
      {docMode === 'write' ? (
        <textarea
          data-testid="architect-doc-textarea"
          aria-label="Architecture Design Document Markdown"
          value={effectiveMarkdown}
          onChange={(e) => onChangeMarkdown(e.target.value)}
          className="flex-1 w-full resize-none p-4 bg-[var(--velum-surface)] font-mono text-[12px] leading-[1.65] text-[var(--velum-ink)] focus:outline-none velum-thin-scroll"
        />
      ) : (
        <div
          ref={previewContainerRef}
          data-testid="architect-doc-preview"
          className="flex-1 overflow-y-auto p-5 velum-thin-scroll"
        >
          <div className="max-w-2xl mx-auto space-y-1.5">
            {parsedBlocks.map((block, idx) => {
              if (block.type === 'heading') {
                if (block.level === 1) {
                  return (
                    <h1
                      key={idx}
                      id={block.id}
                      className="font-display text-[20px] font-bold tracking-[-0.02em] text-[var(--velum-ink)] mt-1 mb-2"
                    >
                      {block.text}
                    </h1>
                  );
                }
                if (block.level === 2) {
                  return (
                    <h2
                      key={idx}
                      id={block.id}
                      className="font-display text-[15px] font-bold text-[var(--velum-ink)] mt-4 mb-1.5 pt-2.5 border-t border-[var(--velum-border)]/70"
                    >
                      {block.text}
                    </h2>
                  );
                }
                return (
                  <h3
                    key={idx}
                    id={block.id}
                    className="text-[13.5px] font-semibold text-[var(--velum-ink)] mt-3 mb-1"
                  >
                    {block.text}
                  </h3>
                );
              }

              if (block.type === 'callout') {
                const st = CALLOUT_STYLES[block.kind];
                return (
                  <div
                    key={idx}
                    data-testid={`doc-callout-${block.kind}`}
                    className={`my-3 rounded-[14px] border ${st.border} ${st.bg} px-4 py-3 space-y-1`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`font-mono text-[11px] font-bold tracking-[0.06em] ${st.badge}`}>
                        {st.label}
                      </span>
                      <span className="text-[12.5px] font-semibold text-[var(--velum-ink)]">
                        {block.title}
                      </span>
                    </div>
                    <div className="space-y-0.5 text-[12.5px] leading-relaxed text-[var(--velum-ink-secondary)]">
                      {block.lines.map((line, lIdx) => (
                        <div key={lIdx}>{renderInlineMarkdown(line)}</div>
                      ))}
                    </div>
                  </div>
                );
              }

              if (block.type === 'code') {
                const copyKey = `code_${idx}`;
                const compilable = isCompilableDslLanguage(block.language) && Boolean(onCompileDslSnippet);
                return (
                  <div
                    key={idx}
                    data-testid={`doc-code-block-${block.language}`}
                    className="my-3 rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-bg)] overflow-hidden"
                  >
                    <div className="px-3.5 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[var(--velum-ink-muted)]">
                        {block.language}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {compilable && (
                          <button
                            type="button"
                            data-testid={`doc-compile-dsl-btn-${idx}`}
                            onClick={() => onCompileDslSnippet?.(block.code)}
                            className="h-6 px-2.5 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                          >
                            <IconPlay className="w-2.5 h-2.5" />
                            <span>Compile to Canvas</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopyText(block.code, copyKey)}
                          className="h-6 px-2.5 rounded-full border border-[var(--velum-border)] hover:bg-[var(--velum-surface)] text-[11px] font-medium text-[var(--velum-ink-secondary)] inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          {copiedId === copyKey ? (
                            <>
                              <IconCheck className="w-2.5 h-2.5 text-emerald-500" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <IconCopy className="w-2.5 h-2.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <pre className="p-3.5 overflow-x-auto font-mono text-[11.5px] leading-[1.6] text-[var(--velum-ink)] velum-thin-scroll">
                      <code>{block.code}</code>
                    </pre>
                  </div>
                );
              }

              if (block.type === 'checklist') {
                return (
                  <button
                    key={idx}
                    type="button"
                    role="checkbox"
                    aria-checked={block.checked}
                    data-testid={`doc-checklist-item-${block.lineIndex}`}
                    onClick={() =>
                      onChangeMarkdown(toggleMarkdownChecklistLine(effectiveMarkdown, block.lineIndex))
                    }
                    className="w-full text-left flex items-start gap-2.5 py-1.5 px-2 -mx-2 rounded-[10px] hover:bg-[var(--velum-surface-muted)]/60 cursor-pointer transition-colors"
                  >
                    <span
                      className={`mt-0.5 w-4 h-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                        block.checked
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-[var(--velum-border-strong)] bg-[var(--velum-surface)]'
                      }`}
                    >
                      {block.checked && <IconCheck className="w-2.5 h-2.5" />}
                    </span>
                    <span
                      className={`text-[13px] leading-relaxed ${
                        block.checked
                          ? 'line-through text-[var(--velum-ink-muted)]'
                          : 'text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      {renderInlineMarkdown(block.text)}
                    </span>
                  </button>
                );
              }

              if (block.type === 'table') {
                return (
                  <div
                    key={idx}
                    className="overflow-x-auto rounded-[14px] border border-[var(--velum-border)] my-3"
                  >
                    <table className="w-full text-left border-collapse text-[12px]">
                      <thead>
                        <tr className="bg-[var(--velum-surface-muted)]/70 border-b border-[var(--velum-border)]">
                          {block.headers.map((h, i) => (
                            <th
                              key={i}
                              className="px-3 py-2 font-semibold text-[var(--velum-ink)] whitespace-nowrap"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--velum-border)]">
                        {block.rows.map((cells, rIdx) => (
                          <tr key={rIdx} className="hover:bg-[var(--velum-surface-muted)]/30">
                            {cells.map((cell, cIdx) => (
                              <td key={cIdx} className="px-3 py-1.5 text-[var(--velum-ink-secondary)]">
                                {renderInlineMarkdown(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }

              if (block.type === 'embed') {
                const matchedPage = pages.find((p) => p.id === block.pageId) || activePage;
                const previewElements =
                  matchedPage && matchedPage.id === activePageId
                    ? allPageElements
                    : matchedPage?.elements || allPageElements;
                const activeCount = previewElements.filter((e) => !e.isDeleted && e.type !== 'arrow' && e.type !== 'line').length;
                return (
                  <div
                    key={idx}
                    data-testid={`doc-diagram-embed-${block.pageId}`}
                    className="my-3 rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-hidden"
                  >
                    <div className="px-3.5 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--velum-ink)] truncate">
                        <IconLayers className="w-3.5 h-3.5 text-[var(--velum-accent)] shrink-0" />
                        <span className="truncate">{block.caption}</span>
                        <span className="font-mono-tabular text-[11px] font-normal text-[var(--velum-ink-muted)] shrink-0">
                          ({activeCount} items)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (block.pageId.startsWith('fig:') && onFocusElement) {
                            onFocusElement(block.pageId.slice(4));
                          } else if (matchedPage) {
                            onSelectPage(matchedPage.id);
                          } else if (sceneId && allPageElements.some((el) => el.id === block.pageId) && onFocusElement) {
                            onFocusElement(block.pageId);
                          }
                        }}
                        className="text-[11px] font-semibold text-[var(--velum-accent)] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <span>Focus View</span>
                        <IconArrowRight size={12} />
                      </button>
                    </div>
                    <div className="h-[204px] w-full bg-[var(--velum-bg)] p-2">
                      <SceneThumbnailSVG
                        elements={previewElements}
                        backgroundColor={theme === 'dark' ? '#17191d' : '#f8f7f4'}
                        theme={theme}
                      />
                    </div>
                  </div>
                );
              }

              if (block.type === 'blockquote') {
                return (
                  <blockquote
                    key={idx}
                    className="my-2.5 px-4 py-2.5 rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 text-[12.5px] italic text-[var(--velum-ink-secondary)]"
                  >
                    {block.lines.map((l, i) => (
                      <div key={i}>{renderInlineMarkdown(l)}</div>
                    ))}
                  </blockquote>
                );
              }

              if (block.type === 'hr') {
                return <hr key={idx} className="my-4 border-t border-[var(--velum-border)]" />;
              }

              if (block.type === 'bullet') {
                return (
                  <div
                    key={idx}
                    className="flex items-start gap-2 text-[13px] leading-relaxed text-[var(--velum-ink-secondary)] pl-1"
                  >
                    <span className="text-[var(--velum-accent)] font-bold mt-0.5">•</span>
                    <span>{renderInlineMarkdown(block.text)}</span>
                  </div>
                );
              }

              if (block.type === 'ordered') {
                return (
                  <div
                    key={idx}
                    className="flex items-start gap-2 text-[13px] leading-relaxed text-[var(--velum-ink-secondary)] pl-1"
                  >
                    <span className="font-mono-tabular text-[11.5px] font-semibold text-[var(--velum-accent)] mt-0.5">
                      {block.index}.
                    </span>
                    <span>{renderInlineMarkdown(block.text)}</span>
                  </div>
                );
              }

              return (
                <p key={idx} className="text-[13px] leading-[1.65] text-[var(--velum-ink-secondary)]">
                  {renderInlineMarkdown(block.text)}
                </p>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

function renderInlineMarkdown(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-[var(--velum-ink)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded bg-[var(--velum-surface-muted)] font-mono text-[11px] text-[var(--velum-ink)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={i} className="italic text-[var(--velum-ink)]">
          {part.slice(1, -1)}
        </em>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={i}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--velum-accent)] hover:underline font-medium"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}
