import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AtSign,
  CheckSquare,
  ChevronDown,
  Code2,
  EyeOff,
  Info,
  Link2,
  List,
  ListOrdered,
  Plus,
  Quote,
  Sparkles,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  emitCalqueToast,
} from '../ui';
import { ExcalidrawElement, ScenePage } from '../../types/excalidraw';
import { generateArchitectDesignDoc } from '../../utils/architectMapEngine';
import {
  DocCalloutKind,
  DocImageAlign,
  DocImageWidth,
  extractDocHeadings,
  isCompilableDslLanguage,
  parseArchitectMarkdownDoc,
  toggleMarkdownChecklistLine,
  updateDocImageLine,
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

export interface ArchitectDocCollaborator {
  id: string;
  name: string;
  role?: string;
}

export interface ArchitectDocSplitPaneProps {
  sceneId?: string;
  boardTitle: string;
  markdown: string;
  pages: ScenePage[];
  activePageId: string;
  allPageElements: ExcalidrawElement[];
  theme: 'light' | 'dark';
  collaborators?: ArchitectDocCollaborator[];
  onChangeMarkdown: (next: string) => void;
  onSelectPage: (pageId: string) => void;
  onFocusElement?: (elementId: string) => void;
  onOpenAiDocAssist?: () => void;
  onCompileDslSnippet?: (dslCode: string) => void;
  onClosePane?: () => void;
  onHidePane?: () => void;
  onDeleteDocument?: () => void;
}

const CALLOUT_STYLES: Record<
  DocCalloutKind,
  { border: string; bg: string; badge: string; label: string }
> = {
  note: {
    border: 'border-l-blue-600/80 dark:border-l-blue-400',
    bg: 'bg-[var(--bg-surface-low)]',
    badge: 'text-blue-700 dark:text-blue-300',
    label: 'NOTE',
  },
  tip: {
    border: 'border-l-emerald-600/80 dark:border-l-emerald-400',
    bg: 'bg-[var(--bg-surface-low)]',
    badge: 'text-emerald-700 dark:text-emerald-300',
    label: 'TIP',
  },
  important: {
    border: 'border-l-slate-700 dark:border-l-slate-300',
    bg: 'bg-[var(--bg-surface-low)]',
    badge: 'text-slate-700 dark:text-slate-300',
    label: 'DECISION',
  },
  warning: {
    border: 'border-l-amber-600/85 dark:border-l-amber-400',
    bg: 'bg-[var(--bg-surface-low)]',
    badge: 'text-amber-700 dark:text-amber-300',
    label: 'WARNING',
  },
  caution: {
    border: 'border-l-rose-600/85 dark:border-l-rose-400',
    bg: 'bg-[var(--bg-surface-low)]',
    badge: 'text-rose-700 dark:text-rose-300',
    label: 'CAUTION',
  },
};

import {
  mutateMarkdownTable,
  type TableMutationOp,
} from '../../utils/markdownTableUtils';
export { mutateMarkdownTable, type TableMutationOp };

const CODE_BLOCK_LANGUAGES = [
  { id: 'text', label: 'Auto detect' },
  { id: 'json', label: 'JSON' },
  { id: 'yaml', label: 'YAML' },
  { id: 'ts', label: 'TypeScript' },
  { id: 'js', label: 'JavaScript' },
  { id: 'md', label: 'Markdown' },
  { id: 'python', label: 'Python' },
  { id: 'java', label: 'Java' },
  { id: 'sql', label: 'SQL' },
  { id: 'c', label: 'C' },
  { id: 'csharp', label: 'C#' },
  { id: 'css', label: 'CSS' },
  { id: 'html', label: 'HTML/XML' },
  { id: 'bash', label: 'Bash' },
  { id: 'sh', label: 'Shell' },
  { id: 'php', label: 'PHP' },
  { id: 'go', label: 'Go' },
  { id: 'kotlin', label: 'Kotlin' },
  { id: 'rust', label: 'Rust' },
  { id: 'hcl', label: 'HCL' },
] as const;

const SLASH_COMMANDS: Array<{
  id: string;
  label: string;
  hint: string;
  keywords: string;
  snippet: string;
}> = [
  {
    id: 'heading',
    label: 'Heading',
    hint: 'H2 section',
    keywords: 'h2 section heading title',
    snippet: '## New Section\n',
  },
  {
    id: 'checklist',
    label: 'Checklist',
    hint: 'Task list',
    keywords: 'todo check task list',
    snippet: '- [ ] Review item\n- [ ] Follow-up item\n',
  },
  {
    id: 'callout',
    label: 'Callout',
    hint: 'Constraint note',
    keywords: 'note info callout decision warning',
    snippet: '> [!NOTE] Design Constraint\n> Document key rationale, SLO targets, or trade-offs.\n',
  },
  {
    id: 'code',
    label: 'Code Block',
    hint: 'Syntax block',
    keywords: 'code sql ts json snippet',
    snippet: '```sql\nCREATE INDEX idx_org_created ON records (org_id, created_at DESC);\n```\n',
  },
  {
    id: 'dsl',
    label: 'DSL Diagram',
    hint: 'Embedded Schema',
    keywords: 'diagram eraser dsl schema flow',
    snippet: '```eraser\ntitle Service Flow\nClient [icon: browser] > API [icon: gateway] > DB [icon: postgres]\n```\n',
  },
  {
    id: 'table',
    label: 'Table',
    hint: '3-column grid',
    keywords: 'table grid columns matrix',
    snippet: '| Service | SLO | Owner |\n| --- | --- | --- |\n| API | 99.9% | TBD |\n',
  },
  {
    id: 'divider',
    label: 'Divider',
    hint: 'Horizontal rule',
    keywords: 'hr line rule divider separator',
    snippet: '---\n',
  },
  {
    id: 'adr',
    label: 'ADR Block',
    hint: 'Decision record',
    keywords: 'adr rfc decision architecture record',
    snippet:
      '## ADR: Architecture Decision Record\n- **Status:** Proposed\n- **Context:** Summarize drivers and constraints.\n- **Decision:** State the selected option and rejected alternatives.\n- **Consequences:** List operational benefits and risks.\n',
  },
];

function sanitizeGeneratedSchemaDoc(raw: string): string {
  return raw.replace(/Calque Architect/g, 'Schema');
}

export function ArchitectDocSplitPane({
  sceneId,
  boardTitle,
  markdown,
  pages,
  activePageId,
  allPageElements,
  theme,
  collaborators,
  onChangeMarkdown,
  onSelectPage,
  onFocusElement,
  onOpenAiDocAssist,
  onCompileDslSnippet,
  onClosePane,
  onHidePane,
  onDeleteDocument,
}: ArchitectDocSplitPaneProps) {
  const [docMode, setDocMode] = useState<'write' | 'preview'>('preview');
  const [showOutline, setShowOutline] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [quickPopover, setQuickPopover] = useState<'wikilink' | 'mention' | 'insert' | 'text' | 'code' | null>(null);
  const [slashState, setSlashState] = useState<{ start: number; query: string; activeIndex: number } | null>(null);
  const [hasSelection, setHasSelection] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<{ src: string; caption: string } | null>(null);
  const [editingCaptionLine, setEditingCaptionLine] = useState<number | null>(null);
  const [captionDraft, setCaptionDraft] = useState('');
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxImg) setLightboxImg(null);
        else if (slashState) setSlashState(null);
        else if (quickPopover) setQuickPopover(null);
        else if (editingCaptionLine !== null) setEditingCaptionLine(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImg, slashState, quickPopover, editingCaptionLine]);

  const mentionOptions = useMemo(() => {
    if (!collaborators || collaborators.length === 0) return [];
    return collaborators
      .filter((c) => c && c.name && c.name.trim())
      .map((c) => ({
        id: c.id,
        label: c.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'member',
        displayName: c.name.trim(),
        meta: c.role || 'Collaborator',
      }));
  }, [collaborators]);

  const filteredSlashCommands = useMemo(() => {
    if (!slashState) return [];
    const q = slashState.query.trim().toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.hint.toLowerCase().includes(q) ||
        cmd.keywords.toLowerCase().includes(q)
    );
  }, [slashState]);

  const wikilinkOptions = useMemo(() => {
    const pageLinks = pages.map((p) => ({
      id: `page_${p.id}`,
      label: p.name || 'Untitled Page',
      meta: 'Page',
      snippet: `[[diagram:${p.id}|${p.name || 'Architecture View'}]]`,
    }));
    const nodeLinks = allPageElements
      .filter((el) => !el.isDeleted && el.type !== 'arrow' && el.type !== 'line' && el.text?.trim())
      .slice(0, 12)
      .map((el) => {
        const name = (el.text || '').split('\n')[0].trim().slice(0, 40);
        return {
          id: `node_${el.id}`,
          label: name,
          meta: 'Node',
          snippet: `[[diagram:fig:${el.id}|${name}]]`,
        };
      });
    return [...pageLinks, ...nodeLinks];
  }, [pages, allPageElements]);

  const insertAtCursor = (before: string, after = '', placeholder = '') => {
    const ta = textareaRef.current;
    if (!ta) {
      onChangeMarkdown(`${effectiveMarkdown}${before}${placeholder}${after}`);
      return;
    }
    const start = ta.selectionStart ?? effectiveMarkdown.length;
    const end = ta.selectionEnd ?? start;
    const selected = effectiveMarkdown.slice(start, end) || placeholder;
    const next =
      effectiveMarkdown.slice(0, start) +
      before +
      selected +
      after +
      effectiveMarkdown.slice(end);
    onChangeMarkdown(next);
    window.setTimeout(() => {
      ta.focus();
      const cursorStart = start + before.length;
      ta.setSelectionRange(cursorStart, cursorStart + selected.length);
    }, 0);
  };

  const activePage = pages.find((p) => p.id === activePageId) || pages[0];

  // Never silently auto-regenerate RFC walls when user clears or deletes the document.
  const effectiveMarkdown = markdown || '';
  const isDocEmpty = effectiveMarkdown.trim().length === 0;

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
    const token = `[[diagram:${pageId}|${caption}]]\n`;
    const base = effectiveMarkdown.trimEnd();
    onChangeMarkdown(base ? `${base}\n\n${token}` : token);
  };

  const handleGenerateFromCanvas = () => {
    const generated = sanitizeGeneratedSchemaDoc(
      generateArchitectDesignDoc(
        boardTitle,
        allPageElements,
        activePage?.id,
        activePage?.name
      )
    );
    onChangeMarkdown(generated);
    setDocMode('preview');
    emitCalqueToast({ title: 'Spec synced from canvas', tone: 'success' });
  };

  const handleClearDocument = () => {
    const previous = effectiveMarkdown;
    onChangeMarkdown('');
    setSlashState(null);
    setQuickPopover(null);
    setMoreMenuOpen(false);
    emitCalqueToast({
      title: 'Document cleared',
      tone: 'info',
      action: previous.trim()
        ? {
            label: 'Undo',
            onClick: () => onChangeMarkdown(previous),
          }
        : undefined,
    });
  };

  const handleHidePanel = () => {
    setMoreMenuOpen(false);
    if (onHidePane) onHidePane();
    else if (onClosePane) onClosePane();
  };

  const handleDeleteDocumentAction = () => {
    const previous = effectiveMarkdown;
    setSlashState(null);
    setQuickPopover(null);
    setMoreMenuOpen(false);
    if (onDeleteDocument) {
      onDeleteDocument();
    } else {
      onChangeMarkdown('');
      if (onClosePane) onClosePane();
      else if (onHidePane) onHidePane();
    }
    emitCalqueToast({
      title: 'Document deleted',
      tone: 'info',
      action: previous.trim()
        ? {
            label: 'Undo',
            onClick: () => onChangeMarkdown(previous),
          }
        : undefined,
    });
  };

  const applySlashCommand = (snippet: string) => {
    const ta = textareaRef.current;
    if (!slashState) {
      insertAtCursor(snippet);
      return;
    }
    const end = ta ? ta.selectionStart ?? slashState.start + 1 + slashState.query.length : slashState.start + 1 + slashState.query.length;
    const before = effectiveMarkdown.slice(0, slashState.start);
    const after = effectiveMarkdown.slice(end);
    const next = `${before}${snippet}${after}`;
    onChangeMarkdown(next);
    const nextPos = before.length + snippet.length;
    setSlashState(null);
    window.setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextPos, nextPos);
      }
    }, 0);
  };

  const handleStartWriting = () => {
    setDocMode('write');
    window.setTimeout(() => textareaRef.current?.focus(), 20);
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

  const insertFromAnyMode = (before: string, after = '', placeholder = '') => {
    if (docMode !== 'write') setDocMode('write');
    window.setTimeout(() => insertAtCursor(before, after, placeholder), docMode === 'write' ? 0 : 40);
  };

  return (
    <section
      data-testid="architect-doc-split-pane"
      onPointerDown={(e) => e.stopPropagation()}
      className="group/doc relative h-full flex flex-col bg-[var(--bg-surface)] border-r border-[var(--border-hairline)] select-text"
    >
      {/* Clean normal-flow 44px Document header bar — zero overlap at any width */}
      <div className="shrink-0 h-[44px] px-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] z-20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {headings.length > 0 && (
            <button
              type="button"
              data-testid="architect-doc-outline-toggle"
              title="Toggle Document Outline"
              aria-label="Toggle Document Outline"
              onClick={() => setShowOutline((v) => !v)}
              className={`h-8 w-8 rounded-[6px] text-[14px] flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                showOutline
                  ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  : 'text-[var(--text-variant)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <span aria-hidden="true">≡</span>
            </button>
          )}
          <span className="text-[13px] font-medium text-[var(--text-muted)] truncate">
            Specification
          </span>
        </div>

        <div className="flex items-center gap-1 relative shrink-0">
          <div className="at-seg-track !h-8 shrink-0">
            {(['preview', 'write'] as const).map((m) => (
              <button
                key={m}
                type="button"
                data-testid={`architect-doc-mode-${m}`}
                data-active={docMode === m ? 'true' : 'false'}
                onClick={() => setDocMode(m)}
                className="at-seg-tab !px-2.5 !text-[12.5px] capitalize"
              >
                {m}
              </button>
            ))}
          </div>
          <button
            type="button"
            data-testid="architect-doc-generate-btn"
            onClick={handleGenerateFromCanvas}
            title="Sync document from canvas"
            aria-label="Sync document from canvas"
            className="h-8 px-2.5 rounded-[6px] hover:bg-[var(--bg-hover)] text-[13px] font-medium text-[var(--text-variant)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <IconSpark className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
            <span className="hidden lg:inline">Sync</span>
          </button>
          <DropdownMenu open={moreMenuOpen} onOpenChange={setMoreMenuOpen}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                data-testid="architect-doc-more-btn"
                title="More Doc actions"
                aria-label="More Doc actions"
                className="w-8 h-8 rounded-[6px] hover:bg-[var(--bg-hover)] text-[var(--text-variant)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <span aria-hidden="true" className="text-[14px] leading-none font-bold">⋯</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={6}
              data-testid="architect-doc-more-menu"
              className={`${theme === 'dark' ? 'schema-eraser-studio dark' : 'schema-eraser-studio'} w-56 !rounded-[10px] !border-[var(--border-hairline)] !bg-[var(--bg-surface)] !text-[var(--text-primary)] !shadow-[var(--shadow-popover)] p-1.5`}
            >
              <DropdownMenuItem
                data-testid="architect-doc-embed-btn"
                onSelect={() => handleInsertDiagramEmbed()}
                className="text-[13px] !text-[var(--text-primary)] hover:!bg-[var(--bg-subtle)]"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>Embed Diagram</span>
              </DropdownMenuItem>
              {onOpenAiDocAssist && (
                <DropdownMenuItem
                  data-testid="architect-doc-ai-btn"
                  onSelect={() => onOpenAiDocAssist()}
                  className="text-[13px] !text-[var(--text-primary)] hover:!bg-[var(--bg-subtle)]"
                >
                  <IconSpark className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                  <span>Ask AI to Write</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator className="!bg-[var(--border-hairline)]" />
              <DropdownMenuItem
                data-testid="architect-doc-copy-btn"
                disabled={isDocEmpty}
                onSelect={() => void handleCopyText(effectiveMarkdown, 'doc_all')}
                className="text-[13px] !text-[var(--text-primary)] hover:!bg-[var(--bg-subtle)]"
              >
                {copiedId === 'doc_all' ? (
                  <IconCheck className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <IconCopy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                )}
                <span>Copy Markdown</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                data-testid="architect-doc-export-md-btn"
                disabled={isDocEmpty}
                onSelect={() => handleDownloadMarkdown()}
                className="text-[13px] !text-[var(--text-primary)] hover:!bg-[var(--bg-subtle)]"
              >
                <IconDownload className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>Export .md</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="!bg-[var(--border-hairline)]" />
              <DropdownMenuItem
                data-testid="architect-doc-clear-btn"
                disabled={isDocEmpty}
                onSelect={() => handleClearDocument()}
                className="text-[13px] !text-[var(--text-primary)] hover:!bg-[var(--bg-subtle)]"
              >
                <X className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>Clear document</span>
              </DropdownMenuItem>
              {(onHidePane || onClosePane) && (
                <DropdownMenuItem
                  data-testid="architect-doc-hide-btn"
                  onSelect={() => handleHidePanel()}
                  className="text-[13px] !text-[var(--text-primary)] hover:!bg-[var(--bg-subtle)]"
                >
                  <EyeOff className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Hide panel (Canvas only)</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                data-testid="architect-doc-delete-btn"
                onSelect={() => handleDeleteDocumentAction()}
                className="text-[13px] !text-[var(--accent-red)] focus:!bg-[var(--accent-red)]/10 data-[highlighted]:!bg-[var(--accent-red)]/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete document</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Collapsible Document Outline (TOC) Strip */}
      {showOutline && headings.length > 0 && (
        <nav
          aria-label="Document Outline"
          data-testid="architect-doc-outline-nav"
          className="px-3.5 pt-2.5 pb-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 max-h-44 overflow-y-auto velum-thin-scroll shrink-0"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Document Outline
            </span>
            {checklistStats.total > 0 && (
              <span className="font-mono-tabular text-[12px] text-[var(--velum-ink-muted)]">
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
                className={`w-full text-left py-1 px-2 rounded-[8px] text-[12px] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface)] truncate cursor-pointer transition-colors ${
                  h.level === 1 ? 'font-semibold' : h.level === 2 ? 'pl-3.5' : 'pl-6 text-[12px]'
                }`}
              >
                {h.text}
              </button>
            ))}
          </div>
        </nav>
      )}

      {/* Editor or Rich Formatted Live Preview */}
      {docMode === 'write' ? (
        <div className="flex-1 min-h-0 flex flex-col relative">
          <textarea
            ref={textareaRef}
            data-testid="architect-doc-textarea"
            aria-label="Schema Specification Markdown"
            value={effectiveMarkdown}
            onChange={(e) => {
              const nextVal = e.target.value;
              onChangeMarkdown(nextVal);
              const pos = e.target.selectionStart ?? nextVal.length;
              const charBefore = pos > 0 ? nextVal[pos - 1] : '';
              const charTwoBefore = pos > 1 ? nextVal[pos - 2] : '\n';

              // Detect active / slash command query on blank line or after whitespace
              const lineStart = nextVal.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
              const beforeCursorOnLine = nextVal.slice(lineStart, pos);
              const slashMatch = beforeCursorOnLine.match(/(^|\s)\/([a-zA-Z0-9-]*)$/);
              if (slashMatch) {
                const start = lineStart + beforeCursorOnLine.lastIndexOf('/');
                setSlashState({ start, query: slashMatch[2] || '', activeIndex: 0 });
                setQuickPopover(null);
                return;
              }
              if (slashState) setSlashState(null);

              if (charBefore === '@' && /\s/.test(charTwoBefore)) {
                setQuickPopover('mention');
              } else if (charBefore === '+' && /\s/.test(charTwoBefore)) {
                setQuickPopover('wikilink');
              }
            }}
            onKeyDown={(e) => {
              if (slashState && filteredSlashCommands.length > 0) {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setSlashState((prev) =>
                    prev ? { ...prev, activeIndex: (prev.activeIndex + 1) % filteredSlashCommands.length } : null
                  );
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setSlashState((prev) =>
                    prev
                      ? {
                          ...prev,
                          activeIndex: (prev.activeIndex - 1 + filteredSlashCommands.length) % filteredSlashCommands.length,
                        }
                      : null
                  );
                } else if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  const cmd = filteredSlashCommands[Math.min(slashState.activeIndex, filteredSlashCommands.length - 1)];
                  if (cmd) applySlashCommand(cmd.snippet);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setSlashState(null);
                }
              }
            }}
            onSelect={(e) => {
              const ta = e.currentTarget;
              setHasSelection(ta.selectionEnd > ta.selectionStart);
            }}
            placeholder="Start writing… Type / for commands, @ to mention, or + to link a diagram."
            className="flex-1 w-full resize-none px-5 sm:px-6 pt-5 pb-16 bg-[var(--bg-surface)] font-mono text-[13px] leading-[1.7] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none velum-thin-scroll"
          />

          {/* Slash Command Menu (/) */}
          {slashState && (
            <div
              role="listbox"
              aria-label="Insert block commands"
              data-testid="architect-doc-slash-menu"
              className="oc-popover-panel absolute left-4 bottom-4 z-30 w-64 max-h-64 overflow-y-auto rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-popover)] velum-thin-scroll"
            >
              <div className="px-2 py-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--text-subtle)]">
                <span>Insert block</span>
                <span className="font-mono normal-case">↑↓ ↵</span>
              </div>
              {filteredSlashCommands.length === 0 ? (
                <div className="px-2.5 py-3 text-[12px] text-[var(--text-muted)]">
                  No matching commands for &ldquo;/{slashState.query}&rdquo;
                </div>
              ) : (
                filteredSlashCommands.map((cmd, idx) => {
                  const selected = idx === Math.min(slashState.activeIndex, filteredSlashCommands.length - 1);
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      data-testid={`slash-cmd-${cmd.id}`}
                      onMouseEnter={() => setSlashState((prev) => (prev ? { ...prev, activeIndex: idx } : null))}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applySlashCommand(cmd.snippet);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-[6px] text-left flex items-center justify-between gap-2 text-[13px] cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-medium'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <span className="truncate">{cmd.label}</span>
                      <span className="text-[12px] text-[var(--text-muted)] shrink-0">{cmd.hint}</span>
                    </button>
                  );
                })
              )}
            </div>
          )}

          {/* Selection Quick Action Pill (Eraser margin Comment/AI/Copy) */}
          {hasSelection && (
            <div className="absolute right-4 bottom-16 z-20 inline-flex items-center gap-1 p-1 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] text-[12px]">
              {onOpenAiDocAssist && (
                <button
                  type="button"
                  onClick={onOpenAiDocAssist}
                  className="h-6 px-2 rounded-[5px] text-[var(--accent-blue)] hover:bg-[var(--accent-blue-soft)] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <IconSpark className="w-3 h-3" />
                  <span>Ask AI</span>
                </button>
              )}
              <button
                type="button"
                data-testid="doc-selection-comment-btn"
                onClick={() => {
                  const ta = textareaRef.current;
                  const snippet = ta ? ta.value.slice(ta.selectionStart, ta.selectionEnd).trim() : '';
                  if (snippet) {
                    const nextMd = `${effectiveMarkdown.trimEnd()}\n\n> **Comment** on "${snippet.slice(0, 60)}": `;
                    onChangeMarkdown(nextMd);
                  }
                  setHasSelection(false);
                }}
                className="h-6 px-2 rounded-[5px] text-[var(--text-variant)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                Comment
              </button>
              <button
                type="button"
                onClick={() => {
                  const ta = textareaRef.current;
                  if (ta) void handleCopyText(ta.value.slice(ta.selectionStart, ta.selectionEnd), 'sel');
                }}
                className="h-6 px-2 rounded-[5px] text-[var(--text-variant)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                Copy
              </button>
            </div>
          )}

          {/* Quick-insert + Wikilink / @ Mention Popover */}
          {quickPopover === 'wikilink' || quickPopover === 'mention' ? (
            <div
              role="listbox"
              aria-label={quickPopover === 'wikilink' ? 'Insert wikilink' : 'Insert mention'}
              data-testid={`architect-doc-${quickPopover}-popover`}
              className="oc-popover-panel absolute left-3 bottom-14 z-30 w-64 max-h-56 overflow-y-auto rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-popover)] velum-thin-scroll"
            >
              <div className="px-2 py-1 flex items-center justify-between text-[12px] font-semibold uppercase tracking-[0.05em] text-[var(--text-subtle)]">
                <span>{quickPopover === 'wikilink' ? 'Link Page or Node' : 'Mention Collaborator'}</span>
                <button
                  type="button"
                  onClick={() => setQuickPopover(null)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  ×
                </button>
              </div>
              {quickPopover === 'wikilink'
                ? wikilinkOptions.length === 0 ? (
                    <div className="px-2 py-2.5 text-[12px] text-[var(--text-muted)]">
                      No pages or nodes to link yet.
                    </div>
                  ) : wikilinkOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => {
                        insertAtCursor(`\n${opt.snippet}\n`);
                        setQuickPopover(null);
                      }}
                      className="w-full px-2 py-1.5 rounded-[6px] text-left flex items-center justify-between gap-2 text-[12px] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <span className="truncate text-[var(--text-primary)]">{opt.label}</span>
                      <span className="text-[12px] text-[var(--text-muted)] shrink-0">{opt.meta}</span>
                    </button>
                  ))
                : mentionOptions.length === 0 ? (
                    <div className="px-2 py-2.5 text-[12px] leading-relaxed text-[var(--text-muted)]">
                      No collaborators yet. Invite teammates from Share to @mention them.
                    </div>
                  ) : mentionOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => {
                        insertAtCursor(`@${opt.label} `);
                        setQuickPopover(null);
                      }}
                      className="w-full px-2 py-1.5 rounded-[6px] text-left flex items-center justify-between gap-2 text-[12px] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <span className="font-medium text-[var(--accent-blue)] truncate">@{opt.displayName}</span>
                      <span className="text-[12px] text-[var(--text-muted)] shrink-0">{opt.meta}</span>
                    </button>
                  ))}
            </div>
          ) : null}
        </div>
      ) : (
        <div
          ref={previewContainerRef}
          data-testid="architect-doc-preview"
          className="flex-1 overflow-y-auto px-5 sm:px-7 pt-6 pb-10 velum-thin-scroll"
        >
          <div className="max-w-2xl mx-auto space-y-2">
            {isDocEmpty && (
              <div
                data-testid="doc-empty-generate-cta"
                className="py-20 px-4 flex flex-col items-center justify-center gap-4 text-center"
              >
                <div className="space-y-1.5 max-w-sm">
                  <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                    Blank specification
                  </h2>
                  <p className="text-[13px] leading-relaxed text-[var(--text-muted)]">
                    Start writing notes or architecture decisions, or generate a spec draft from your canvas.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    data-testid="doc-generate-document-btn"
                    onClick={handleGenerateFromCanvas}
                    className="h-9 px-4 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] shadow-[var(--shadow-float)] text-[13px] font-medium text-[var(--text-primary)] inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <IconSpark className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                    <span>Generate spec from canvas</span>
                  </button>
                  <button
                    type="button"
                    data-testid="doc-start-writing-btn"
                    onClick={handleStartWriting}
                    className="h-9 px-3.5 rounded-[8px] text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
                  >
                    Start writing...
                  </button>
                </div>
              </div>
            )}
            {parsedBlocks.map((block, idx) => {
              if (block.type === 'heading') {
                if (block.level === 1) {
                  return (
                    <h1
                      key={idx}
                      id={block.id}
                      className="font-display text-[24px] leading-[1.25] font-semibold tracking-[-0.025em] text-[var(--velum-ink)] mt-0 mb-3"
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
                      className="font-display text-[16px] leading-[1.35] font-semibold tracking-[-0.015em] text-[var(--velum-ink)] mt-7 mb-2"
                    >
                      {block.text}
                    </h2>
                  );
                }
                return (
                  <h3
                    key={idx}
                    id={block.id}
                    className="text-[14px] leading-[1.4] font-semibold text-[var(--velum-ink)] mt-5 mb-1"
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
                    className={`my-3 rounded-[6px] border border-[var(--border-hairline)] border-l-[3px] ${st.border} ${st.bg} px-3.5 py-2.5 space-y-1`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Info className={`w-3.5 h-3.5 shrink-0 ${st.badge}`} strokeWidth={1.75} aria-hidden="true" />
                      <span className={`font-mono text-[11px] font-semibold tracking-[0.05em] ${st.badge}`}>
                        {st.label}
                      </span>
                      <span className="text-[13px] font-semibold text-[var(--velum-ink)]">
                        {block.title}
                      </span>
                    </div>
                    <div className="space-y-0.5 text-[13px] leading-[1.55] text-[var(--velum-ink-secondary)]">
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
                    className="my-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface-low)] overflow-hidden"
                  >
                    <div className="px-3 py-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 flex items-center justify-between gap-2">
                      <span className="font-mono text-[12px] font-medium uppercase tracking-wide text-[var(--velum-ink-muted)]">
                        {block.language}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {compilable && (
                          <button
                            type="button"
                            data-testid={`doc-compile-dsl-btn-${idx}`}
                            onClick={() => onCompileDslSnippet?.(block.code)}
                            className="h-6 px-2 rounded-[4px] bg-[var(--bg-inverse)] hover:opacity-90 text-[var(--text-on-inverse)] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-opacity"
                          >
                            <IconPlay className="w-2.5 h-2.5" />
                            <span>Compile to Canvas</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopyText(block.code, copyKey)}
                          className="h-6 px-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[12px] font-medium text-[var(--velum-ink-secondary)] inline-flex items-center gap-1 cursor-pointer transition-colors"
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
                    <pre className="p-3.5 overflow-x-auto font-mono text-[12px] leading-[1.6] text-[var(--velum-ink)] velum-thin-scroll">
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
                const tableOrdinal = parsedBlocks.slice(0, idx).filter((b) => b.type === 'table').length;
                return (
                  <div
                    key={idx}
                    data-testid={`doc-table-block-${tableOrdinal}`}
                    className="my-3 space-y-1.5 group/table"
                  >
                    <div className="overflow-x-auto rounded-[8px] border border-[var(--border-hairline)]">
                      <table className="w-full text-left border-collapse text-[13px]">
                        <thead>
                          <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)]">
                            {block.headers.map((h, i) => (
                              <th
                                key={i}
                                className="px-3.5 py-2.5 font-semibold text-[12.5px] text-[var(--text-muted)] whitespace-nowrap"
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-hairline)]">
                          {block.rows.map((cells, rIdx) => (
                            <tr key={rIdx} className="hover:bg-[var(--bg-hover)]/60">
                              {cells.map((cell, cIdx) => {
                                const trimmed = cell.trim();
                                const isEmptyDash = trimmed === '—' || trimmed === '`—`' || trimmed === '-';
                                return (
                                  <td
                                    key={cIdx}
                                    className={`px-3.5 py-2.5 text-[var(--text-variant)] tabular-nums align-top ${
                                      cIdx >= 2 ? 'whitespace-nowrap' : 'min-w-[120px]'
                                    }`}
                                  >
                                    {isEmptyDash ? (
                                      <span className="text-[var(--text-muted)]">—</span>
                                    ) : (
                                      renderInlineMarkdown(cell)
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex flex-wrap items-center gap-1 opacity-80 group-hover/table:opacity-100 transition-opacity">
                      {([
                        { op: 'add-row', label: '+ Row' },
                        { op: 'remove-row', label: '- Row' },
                        { op: 'add-col', label: '+ Col' },
                        { op: 'remove-col', label: '- Col' },
                      ] as const).map((btn) => (
                        <button
                          key={btn.op}
                          type="button"
                          data-testid={`doc-table-${tableOrdinal}-${btn.op}`}
                          onClick={() => onChangeMarkdown(mutateMarkdownTable(effectiveMarkdown, tableOrdinal, btn.op))}
                          className="h-6 px-2 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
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
                    className="my-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden group/embed"
                  >
                    <div className="h-[196px] w-full bg-[var(--bg-surface)] p-2">
                      <SceneThumbnailSVG
                        elements={previewElements}
                        backgroundColor={theme === 'dark' ? '#0f1013' : '#ffffff'}
                        theme={theme}
                      />
                    </div>
                    <div className="px-3 py-1.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[12px] text-[var(--velum-ink-muted)] truncate">
                        <IconLayers className="w-3.5 h-3.5 shrink-0 opacity-75" />
                        <span className="truncate font-medium text-[var(--velum-ink)]">{block.caption}</span>
                        <span className="font-mono tabular-nums text-[12px] text-[var(--text-subtle)] shrink-0">
                          {activeCount} items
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
                        className="text-[12px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                      >
                        <span>Focus</span>
                        <IconArrowRight size={12} />
                      </button>
                    </div>
                  </div>
                );
              }

              if (block.type === 'image') {
                const widthCls: Record<DocImageWidth, string> = {
                  s: 'max-w-[240px]',
                  m: 'max-w-[380px]',
                  l: 'max-w-[540px]',
                  full: 'max-w-full',
                };
                const alignCls: Record<DocImageAlign, string> = {
                  left: 'mr-auto',
                  center: 'mx-auto',
                  right: 'ml-auto',
                };
                return (
                  <figure
                    key={idx}
                    data-testid={`doc-image-block-${idx}`}
                    className={`my-3 group ${widthCls[block.width]} ${alignCls[block.align]} w-full`}
                  >
                    <div className="relative rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-bg)] overflow-hidden">
                      <button
                        type="button"
                        aria-label={`Open ${block.caption || 'image'} in lightbox`}
                        onClick={() => setLightboxImg({ src: block.src, caption: block.caption })}
                        className="block w-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)]"
                      >
                        <img
                          src={block.src}
                          alt={block.caption || 'Architecture document image'}
                          referrerPolicy="no-referrer"
                          className="w-full h-auto block object-contain max-h-[380px]"
                        />
                      </button>
                      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center gap-0.5 p-0.5 rounded-[7px] bg-zinc-900/85 text-white text-[12px] shadow-md">
                        {(['s', 'm', 'l', 'full'] as DocImageWidth[]).map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => onChangeMarkdown(updateDocImageLine(effectiveMarkdown, block.lineIndex, { width: w }))}
                            className={`px-1.5 py-0.5 rounded-[5px] uppercase cursor-pointer ${
                              block.width === w ? 'bg-white text-zinc-900 font-semibold' : 'hover:bg-white/15'
                            }`}
                          >
                            {w}
                          </button>
                        ))}
                        <span className="w-px h-3 bg-white/25 mx-0.5" />
                        {(['left', 'center', 'right'] as DocImageAlign[]).map((a) => (
                          <button
                            key={a}
                            type="button"
                            aria-label={`Align ${a}`}
                            onClick={() => onChangeMarkdown(updateDocImageLine(effectiveMarkdown, block.lineIndex, { align: a }))}
                            className={`px-1.5 py-0.5 rounded-[5px] uppercase cursor-pointer ${
                              block.align === a ? 'bg-white text-zinc-900 font-semibold' : 'hover:bg-white/15'
                            }`}
                          >
                            {a[0]}
                          </button>
                        ))}
                      </div>
                    </div>
                    <figcaption className="mt-1.5 text-center">
                      {editingCaptionLine === block.lineIndex ? (
                        <input
                          type="text"
                          value={captionDraft}
                          autoFocus
                          onChange={(e) => setCaptionDraft(e.target.value)}
                          onBlur={() => {
                            onChangeMarkdown(updateDocImageLine(effectiveMarkdown, block.lineIndex, { caption: captionDraft }));
                            setEditingCaptionLine(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              onChangeMarkdown(updateDocImageLine(effectiveMarkdown, block.lineIndex, { caption: captionDraft }));
                              setEditingCaptionLine(null);
                            }
                          }}
                          aria-label="Edit image caption"
                          className="w-full max-w-xs h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12px] text-center text-[var(--velum-ink)]"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setCaptionDraft(block.caption);
                            setEditingCaptionLine(block.lineIndex);
                          }}
                          className="text-[12px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          {block.caption || 'Add caption…'}
                        </button>
                      )}
                    </figcaption>
                  </figure>
                );
              }

              if (block.type === 'blockquote') {
                return (
                  <blockquote
                    key={idx}
                    className="my-2.5 px-4 py-2.5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 text-[12.5px] italic text-[var(--velum-ink-secondary)]"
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
                    <span className="font-mono-tabular text-[12px] font-semibold text-[var(--velum-accent)] mt-0.5">
                      {block.index}.
                    </span>
                    <span>{renderInlineMarkdown(block.text)}</span>
                  </div>
                );
              }

                return (
                  <p key={idx} className="text-[14px] leading-[1.68] text-[var(--text-variant)]">
                    {renderInlineMarkdown(block.text)}
                  </p>
                );
              })}
            </div>
          </div>
        )}

      {/* Docked Slim Bottom Formatting Strip (44px, uniform 32px crisp buttons) */}
      <div className="relative shrink-0 h-[44px] px-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] z-20 flex items-center justify-center">
        <div
          data-testid="architect-doc-format-strip"
          className="relative inline-flex items-center gap-1 max-w-full overflow-x-auto no-scrollbar"
        >
          <button
            type="button"
            data-testid="doc-dock-insert-btn"
            title="Insert block"
            aria-label="Insert block"
            onClick={() => setQuickPopover((p) => (p === 'insert' ? null : 'insert'))}
            className={`h-8 px-2 rounded-[6px] inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors ${
              quickPopover === 'insert' ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]' : 'text-[var(--text-variant)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <ChevronDown className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="doc-dock-text-btn"
            title="Text styles (H1–H4, B, I, S)"
            aria-label="Text styles"
            onClick={() => setQuickPopover((p) => (p === 'text' ? null : 'text'))}
            className={`h-8 px-2 rounded-[6px] inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors ${
              quickPopover === 'text' ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]' : 'text-[var(--text-variant)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Type className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <ChevronDown className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <div className="w-px h-5 bg-[var(--border-hairline)] mx-1 shrink-0" />

          <button
            type="button"
            title="Bulleted list"
            aria-label="Bulleted list"
            onClick={() => insertFromAnyMode('\n- ', '\n', 'List item')}
            className="h-8 w-8 rounded-[6px] flex items-center justify-center text-[var(--text-variant)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <List className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            title="Numbered list"
            aria-label="Numbered list"
            onClick={() => insertFromAnyMode('\n1. ', '\n', 'Step')}
            className="h-8 w-8 rounded-[6px] flex items-center justify-center text-[var(--text-variant)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <ListOrdered className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="doc-fmt-check"
            title="Todo checkbox"
            aria-label="Todo checkbox"
            onClick={() => insertFromAnyMode('\n- [ ] ', '\n', 'Review item')}
            className="h-8 w-8 rounded-[6px] flex items-center justify-center text-[var(--text-variant)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <CheckSquare className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="doc-fmt-code"
            title="Insert Code Block (20 languages)"
            aria-label="Insert code block"
            onClick={() => setQuickPopover((p) => (p === 'code' ? null : 'code'))}
            className={`h-8 w-8 rounded-[6px] flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
              quickPopover === 'code' ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]' : 'text-[var(--text-variant)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Code2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="doc-fmt-quote"
            title="Blockquote / Callout"
            aria-label="Insert blockquote"
            onClick={() => insertFromAnyMode('\n> ', '\n', 'Design rationale')}
            className="h-7 w-7 rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <Quote className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="doc-fmt-wikilink"
            title="Schema Link (+)"
            aria-label="Insert schema link"
            onClick={() => {
              if (docMode !== 'write') setDocMode('write');
              setQuickPopover((p) => (p === 'wikilink' ? null : 'wikilink'));
            }}
            className="h-7 w-7 rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <Link2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="doc-fmt-mention"
            title="Mention (@)"
            aria-label="Insert mention"
            onClick={() => {
              if (docMode !== 'write') setDocMode('write');
              setQuickPopover((p) => (p === 'mention' ? null : 'mention'));
            }}
            className="h-7 w-7 rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <AtSign className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>

          {onOpenAiDocAssist && (
            <>
              <div className="w-px h-4 bg-[var(--border-hairline)] mx-1 shrink-0" />
              <button
                type="button"
                data-testid="doc-dock-ai-btn"
                title="Generate document with Schema AI (Ctrl+J)"
                aria-label="Generate document with Schema AI"
                onClick={onOpenAiDocAssist}
                className="h-7 w-7 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {/* `+` Insert Menu */}
        {quickPopover === 'insert' && (
          <div className="pointer-events-auto absolute bottom-full mb-2 left-2 z-30 w-56 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-popover)] p-1 text-[12.5px]">
            {[
              { label: 'Section Heading', kbd: '##', run: () => insertFromAnyMode('\n## ', '\n', 'New Section') },
              { label: 'Callout', kbd: 'NOTE', run: () => insertFromAnyMode('\n> [!NOTE] Design Constraint\n> ', '\n', 'Document constraints or SLO targets.') },
              { label: 'Checklist', kbd: '[ ]', run: () => insertFromAnyMode('\n- [ ] ', '\n', 'Review item') },
              { label: 'Table', kbd: 'Grid', run: () => insertFromAnyMode('\n| Service | SLO | Owner |\n| --- | --- | --- |\n| API | 99.9% | TBD |\n') },
              { label: 'Image', kbd: 'URL', run: () => insertFromAnyMode('\n![Architecture snapshot|width=l|align=center](', ')\n', 'https://example.com/diagram.png') },
              { label: 'Divider Line', kbd: '---', run: () => insertFromAnyMode('\n---\n') },
              { label: 'DSL Diagram', kbd: 'eraser', run: () => insertFromAnyMode('\n```eraser\ntitle Service Flow\nClient [icon: browser] > API [icon: gateway] > DB [icon: postgres]\n```\n') },
              { label: 'ADR Block', kbd: 'RFC', run: () => insertFromAnyMode('\n## ADR: Decision Record\n- **Status:** Proposed\n- **Context:** \n- **Decision:** \n- **Consequences:** \n') },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  item.run();
                  setQuickPopover(null);
                }}
                className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <span>{item.label}</span>
                <span className="font-mono text-[12px] text-[var(--text-subtle)]">{item.kbd}</span>
              </button>
            ))}
          </div>
        )}

        {/* `T` Text Formatting Popover */}
        {quickPopover === 'text' && (
          <div className="pointer-events-auto absolute bottom-full mb-2 left-10 z-30 w-44 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-popover)] p-1.5 space-y-1 text-[12px]">
            <div className="grid grid-cols-4 gap-1">
              {[
                { label: 'H1', run: () => insertFromAnyMode('\n# ', '\n', 'Heading 1') },
                { label: 'H2', run: () => insertFromAnyMode('\n## ', '\n', 'Heading 2') },
                { label: 'H3', run: () => insertFromAnyMode('\n### ', '\n', 'Heading 3') },
                { label: 'H4', run: () => insertFromAnyMode('\n#### ', '\n', 'Heading 4') },
              ].map((h) => (
                <button
                  key={h.label}
                  type="button"
                  onClick={() => {
                    h.run();
                    setQuickPopover(null);
                  }}
                  className="h-7 rounded-[5px] hover:bg-[var(--bg-subtle)] font-semibold cursor-pointer"
                >
                  {h.label}
                </button>
              ))}
            </div>
            <div className="h-px bg-[var(--border-hairline)]" />
            <div className="grid grid-cols-4 gap-1">
              {[
                { label: 'B', cls: 'font-bold', run: () => insertFromAnyMode('**', '**', 'bold') },
                { label: 'I', cls: 'italic', run: () => insertFromAnyMode('*', '*', 'italic') },
                { label: 'S', cls: 'line-through', run: () => insertFromAnyMode('~~', '~~', 'strike') },
                { label: '`', cls: 'font-mono', run: () => insertFromAnyMode('`', '`', 'code') },
              ].map((f) => (
                <button
                  key={f.label}
                  type="button"
                  onClick={() => {
                    f.run();
                    setQuickPopover(null);
                  }}
                  className={`h-7 rounded-[5px] hover:bg-[var(--bg-subtle)] cursor-pointer ${f.cls}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 20-Language Code Block Selector Popover (Exact Eraser Match) */}
        {quickPopover === 'code' && (
          <div
            data-testid="doc-code-language-popover"
            className="pointer-events-auto absolute bottom-full mb-2 left-28 z-30 w-48 max-h-60 overflow-y-auto velum-thin-scroll rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-popover)] p-1 text-[12px]"
          >
            <div className="px-2 py-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--text-subtle)]">
              Code Language (20)
            </div>
            {CODE_BLOCK_LANGUAGES.map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => {
                  insertFromAnyMode(`\n\`\`\`${lang.id}\n`, '\n```\n', '// code');
                  setQuickPopover(null);
                }}
                className="w-full h-7 px-2 rounded-[5px] flex items-center justify-between text-left hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <span>{lang.label}</span>
                <span className="font-mono text-[12px] text-[var(--text-subtle)]">{lang.id}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox Modal for inline document images */}
      {lightboxImg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImg.caption || 'Image preview'}
          data-testid="doc-image-lightbox"
          onClick={() => setLightboxImg(null)}
          className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm p-6 flex flex-col items-center justify-center gap-3"
        >
          <button
            type="button"
            aria-label="Close image preview"
            onClick={() => setLightboxImg(null)}
            className="absolute top-4 right-4 h-9 w-9 rounded-[6px] bg-zinc-900 border border-zinc-700 text-white hover:bg-zinc-800 cursor-pointer flex items-center justify-center text-lg"
          >
            ×
          </button>
          <img
            src={lightboxImg.src}
            alt={lightboxImg.caption || 'Architecture document image'}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-[92vw] max-h-[82vh] object-contain rounded-[10px] shadow-2xl"
          />
          {lightboxImg.caption && (
            <p className="text-[13px] text-zinc-200 max-w-xl text-center">{lightboxImg.caption}</p>
          )}
        </div>
      )}
    </section>
  );
}

function renderInlineMarkdown(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|_[^_\n]+_|\[[^\]]+\]\([^)]+\)|@[a-zA-Z0-9_-]+)/g);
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
          className="px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-surface-muted)] font-mono text-[12px] text-[var(--velum-ink)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (((part.startsWith('*') && part.endsWith('*')) || (part.startsWith('_') && part.endsWith('_'))) && part.length > 2) {
      return (
        <em key={i} className="italic text-[var(--velum-ink-muted)]">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (/^@[a-zA-Z0-9_-]+$/.test(part)) {
      return (
        <span
          key={i}
          className="px-1 py-0.5 rounded bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-medium text-[12px]"
        >
          {part}
        </span>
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
