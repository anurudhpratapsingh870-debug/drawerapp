import React, { useMemo, useState } from 'react';
import { ExcalidrawElement, ScenePage } from '../../types/excalidraw';
import { generateArchitectDesignDoc } from '../../utils/architectMapEngine';
import { SceneThumbnailSVG } from '../SceneThumbnailSVG';
import { IconArrowRight, IconFileText, IconLayers, IconSpark } from '../icons/VelumIcons';

export interface ArchitectDocSplitPaneProps {
  boardTitle: string;
  markdown: string;
  pages: ScenePage[];
  activePageId: string;
  allPageElements: ExcalidrawElement[];
  theme: 'light' | 'dark';
  onChangeMarkdown: (next: string) => void;
  onSelectPage: (pageId: string) => void;
}

const DIAGRAM_EMBED_REGEX = /^\[\[diagram:([^|\]]+)(?:\|([^\]]+))?\]\]$/;

export function ArchitectDocSplitPane({
  boardTitle,
  markdown,
  pages,
  activePageId,
  allPageElements,
  theme,
  onChangeMarkdown,
  onSelectPage,
}: ArchitectDocSplitPaneProps) {
  const [docMode, setDocMode] = useState<'write' | 'preview'>('preview');

  const activePage = pages.find((p) => p.id === activePageId) || pages[0];

  const effectiveMarkdown = useMemo(() => {
    if (markdown && markdown.trim().length > 0) return markdown;
    return generateArchitectDesignDoc(boardTitle, allPageElements, activePage?.id, activePage?.name);
  }, [markdown, boardTitle, allPageElements, activePage?.id, activePage?.name]);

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

  const renderPreviewBlocks = () => {
    const lines = effectiveMarkdown.split(/\r?\n/);
    const blocks: React.ReactNode[] = [];
    let tableBuffer: string[] = [];

    const flushTable = (keyPrefix: string) => {
      if (tableBuffer.length < 2) {
        tableBuffer.forEach((raw, idx) =>
          blocks.push(
            <p key={`${keyPrefix}_p_${idx}`} className="text-[13px] leading-relaxed text-[var(--velum-ink-secondary)]">
              {raw}
            </p>
          )
        );
        tableBuffer = [];
        return;
      }
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(tableBuffer[0]);
      const rows = tableBuffer.slice(2).map(parseRow);
      blocks.push(
        <div key={`${keyPrefix}_tbl`} className="overflow-x-auto rounded-[10px] border border-[var(--velum-border)] my-3">
          <table className="w-full text-left border-collapse text-[12px]">
            <thead>
              <tr className="bg-[var(--velum-surface-muted)]/70 border-b border-[var(--velum-border)]">
                {headers.map((h, i) => (
                  <th key={i} className="px-3 py-2 font-semibold text-[var(--velum-ink)] whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--velum-border)]">
              {rows.map((cells, rIdx) => (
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
      tableBuffer = [];
    };

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        tableBuffer.push(trimmed);
        return;
      }
      if (tableBuffer.length > 0) flushTable(`t_${idx}`);

      if (!trimmed) return;

      const embedMatch = trimmed.match(DIAGRAM_EMBED_REGEX);
      if (embedMatch) {
        const targetPageId = embedMatch[1];
        const caption = embedMatch[2] || 'Synced Architecture View';
        const matchedPage = pages.find((p) => p.id === targetPageId) || activePage;
        const previewElements =
          matchedPage && matchedPage.id === activePageId
            ? allPageElements
            : matchedPage?.elements || allPageElements;
        blocks.push(
          <div
            key={`embed_${idx}`}
            data-testid={`doc-diagram-embed-${targetPageId}`}
            className="my-3 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-hidden"
          >
            <div className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--velum-ink)] truncate">
                <IconLayers className="w-3.5 h-3.5 text-[var(--velum-accent)] shrink-0" />
                <span className="truncate">{caption}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (matchedPage) onSelectPage(matchedPage.id);
                }}
                className="text-[11px] font-semibold text-[var(--velum-accent)] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <span>Focus View</span>
                <IconArrowRight size={12} />
              </button>
            </div>
            <div className="h-[190px] w-full bg-[var(--velum-bg)] p-2">
              <SceneThumbnailSVG
                elements={previewElements}
                backgroundColor={theme === 'dark' ? '#0e1116' : '#ffffff'}
                theme={theme}
              />
            </div>
          </div>
        );
        return;
      }

      if (trimmed.startsWith('# ')) {
        blocks.push(
          <h1 key={idx} className="font-display text-[20px] font-bold tracking-[-0.02em] text-[var(--velum-ink)] mt-2 mb-2">
            {trimmed.slice(2)}
          </h1>
        );
      } else if (trimmed.startsWith('## ')) {
        blocks.push(
          <h2 key={idx} className="font-display text-[15px] font-bold text-[var(--velum-ink)] mt-4 mb-1.5 pt-2 border-t border-[var(--velum-border)]/70">
            {trimmed.slice(3)}
          </h2>
        );
      } else if (trimmed.startsWith('### ')) {
        blocks.push(
          <h3 key={idx} className="text-[13.5px] font-semibold text-[var(--velum-ink)] mt-3 mb-1">
            {trimmed.slice(4)}
          </h3>
        );
      } else if (trimmed.startsWith('- ')) {
        blocks.push(
          <div key={idx} className="flex items-start gap-2 text-[13px] leading-relaxed text-[var(--velum-ink-secondary)] pl-1 my-1">
            <span className="text-[var(--velum-accent)] font-bold mt-0.5">•</span>
            <span>{renderInlineMarkdown(trimmed.slice(2))}</span>
          </div>
        );
      } else {
        blocks.push(
          <p key={idx} className="text-[13px] leading-[1.65] text-[var(--velum-ink-secondary)] my-1.5">
            {renderInlineMarkdown(trimmed)}
          </p>
        );
      }
    });

    if (tableBuffer.length > 0) flushTable('t_end');
    return blocks;
  };

  return (
    <section
      data-testid="architect-doc-split-pane"
      onPointerDown={(e) => e.stopPropagation()}
      className="h-full flex flex-col bg-[var(--velum-surface)] border-r border-[var(--velum-border)] select-text"
    >
      {/* Doc Header Bar */}
      <div className="h-10 px-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <IconFileText className="w-3.5 h-3.5 text-[var(--velum-accent)] shrink-0" />
          <span className="text-[12px] font-semibold text-[var(--velum-ink)] truncate">
            Design Doc (RFC)
          </span>
          <div className="inline-flex items-center p-0.5 rounded-[6px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
            {(['preview', 'write'] as const).map((m) => (
              <button
                key={m}
                type="button"
                data-testid={`architect-doc-mode-${m}`}
                onClick={() => setDocMode(m)}
                className={`h-5 px-2 rounded-[4px] text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                  docMode === m
                    ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold'
                    : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="architect-doc-embed-btn"
            onClick={handleInsertDiagramEmbed}
            className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer whitespace-nowrap"
          >
            + Embed View
          </button>
          <button
            type="button"
            data-testid="architect-doc-generate-btn"
            onClick={handleGenerateFromCanvas}
            className="h-6.5 px-2 rounded-[6px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:opacity-90 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <IconSpark className="w-3 h-3" />
            <span>Sync from Canvas</span>
          </button>
        </div>
      </div>

      {/* Editor or Formatted Live Preview */}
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
          data-testid="architect-doc-preview"
          className="flex-1 overflow-y-auto p-5 velum-thin-scroll"
        >
          <div className="max-w-2xl mx-auto">{renderPreviewBlocks()}</div>
        </div>
      )}
    </section>
  );
}

function renderInlineMarkdown(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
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
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}
