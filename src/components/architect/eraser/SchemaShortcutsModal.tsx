import React, { useMemo, useState } from 'react';
import { Keyboard, Search } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/src/components/ui';

export interface SchemaShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

type ShortcutCategoryId = 'general' | 'document' | 'canvas' | 'file';

interface ShortcutEntry {
  label: string;
  keys?: string[];
  markdown?: string;
}

interface ShortcutGroup {
  title: string;
  items: ShortcutEntry[];
}

const SHORTCUT_CATEGORIES: Array<{
  id: ShortcutCategoryId;
  label: string;
  groups: ShortcutGroup[];
}> = [
  {
    id: 'general',
    label: 'General',
    groups: [
      {
        title: 'Global',
        items: [
          { label: 'Command Palette', keys: ['Ctrl', 'K'] },
          { label: 'Keyboard Shortcuts', keys: ['Ctrl', '/'] },
          { label: 'Toggle Dark Mode', keys: ['⇧', 'Alt', 'D'] },
          { label: 'Open Settings', keys: ['⇧', 'Alt', 'S'] },
          { label: 'Open Help', keys: ['Alt', 'H'] },
          { label: 'Go to File', keys: ['Ctrl', 'P'] },
        ],
      },
      {
        title: 'Dashboard',
        items: [
          { label: 'New File', keys: ['Alt', 'N'] },
          { label: 'New File from Template', keys: ['Alt', 'T'] },
          { label: 'Search Files', keys: ['/'] },
          { label: 'Open Files View', keys: ['A'] },
          { label: 'Open Models View', keys: ['M'] },
          { label: 'Open AI Presets', keys: ['T'] },
        ],
      },
    ],
  },
  {
    id: 'document',
    label: 'Document',
    groups: [
      {
        title: 'Formatting and Blocks',
        items: [
          { label: 'Heading 1', markdown: '#', keys: ['Ctrl', 'Alt', '1'] },
          { label: 'Heading 2', markdown: '##', keys: ['Ctrl', 'Alt', '2'] },
          { label: 'Heading 3', markdown: '###', keys: ['Ctrl', 'Alt', '3'] },
          { label: 'Bulleted List', markdown: '*', keys: ['Ctrl', '⇧', '8'] },
          { label: 'Numbered List', markdown: '1.', keys: ['Ctrl', '⇧', '7'] },
          { label: 'Todo Checkbox', markdown: '[]', keys: ['Ctrl', '⇧', '9'] },
          { label: 'Bold', markdown: '**text**', keys: ['Ctrl', 'B'] },
          { label: 'Italic', markdown: '*text*', keys: ['Ctrl', 'I'] },
          { label: 'Strikethrough', markdown: '~text~', keys: ['Ctrl', '⇧', 'S'] },
          { label: 'Inline Code', markdown: '`code`', keys: ['Ctrl', 'E'] },
          { label: 'Code Block', markdown: '```', keys: ['Ctrl', '⇧', '\\'] },
          { label: 'Divider Line', markdown: '---' },
          { label: 'Blockquote / Callout', markdown: '>', keys: ['Ctrl', '⇧', 'B'] },
          { label: 'Mention Person', markdown: '@name' },
          { label: 'Link Workspace File', markdown: '+filename' },
        ],
      },
      {
        title: 'Edit',
        items: [
          { label: 'Insert Table', keys: ['Ctrl', 'Alt', 'T'] },
          { label: 'Add Image', keys: ['Ctrl', 'I'] },
          { label: 'Generate Document with AI', keys: ['Ctrl', 'J'] },
          { label: 'Indent / Outdent', keys: ['Tab', '⇧ Tab'] },
          { label: 'Undo / Redo', keys: ['Ctrl', 'Z'] },
        ],
      },
    ],
  },
  {
    id: 'canvas',
    label: 'Canvas',
    groups: [
      {
        title: 'View',
        items: [
          { label: 'Pan Canvas', keys: ['Space'] },
          { label: 'Zoom to Fit', keys: ['⇧', '1'] },
          { label: 'Zoom to Selection', keys: ['⇧', '2'] },
          { label: 'Zoom to 100%', keys: ['Ctrl', '0'] },
          { label: 'Hide / Show UI', keys: ['Ctrl', '\\'] },
        ],
      },
      {
        title: 'Tool',
        items: [
          { label: 'Insert Menu', keys: ['/'] },
          { label: 'AI Diagram Agent', keys: ['Ctrl', 'J'] },
          { label: 'Select', keys: ['V'] },
          { label: 'Rectangle', keys: ['R'] },
          { label: 'Ellipse', keys: ['O'] },
          { label: 'Arrow / Connector', keys: ['A'] },
          { label: 'Line', keys: ['L'] },
          { label: 'Free Draw', keys: ['D'] },
          { label: 'Text', keys: ['T'] },
          { label: 'Icon Library', keys: ['I'] },
          { label: 'Figure Frame', keys: ['F'] },
          { label: 'Comment Pin', keys: ['C'] },
        ],
      },
      {
        title: 'Edit & Flowchart',
        items: [
          { label: 'Create Figure from Selection', keys: ['⇧', 'F'] },
          { label: 'Bring Forward / Send Backward', keys: [']', '['] },
          { label: 'Group / Ungroup', keys: ['Ctrl', 'G'] },
          { label: 'Duplicate Selection', keys: ['Ctrl', 'D'] },
          { label: 'Cycle Flowchart Node', keys: ['Tab'] },
          { label: 'Connect in Direction', keys: ['Ctrl', 'Arrow'] },
        ],
      },
    ],
  },
  {
    id: 'file',
    label: 'File',
    groups: [
      {
        title: 'Layout',
        items: [
          { label: 'Document View', keys: ['Alt', '1'] },
          { label: 'Split Both View', keys: ['Alt', '2'] },
          { label: 'Canvas View', keys: ['Alt', '3'] },
          { label: 'Toggle Inspector / Code', keys: ['Ctrl', '1'] },
          { label: 'Toggle Flow Player', keys: ['Ctrl', '2'] },
          { label: 'Toggle Filters Bar', keys: ['Ctrl', '3'] },
          { label: 'New AI Chat Thread', keys: ['Ctrl', '⇧', 'O'] },
        ],
      },
      {
        title: 'Manage',
        items: [
          { label: 'Export File', keys: ['Ctrl', 'E'] },
          { label: 'Move File', keys: ['Alt', 'M'] },
          { label: 'Duplicate File', keys: ['Ctrl', '⇧', 'D'] },
          { label: 'Archive File', keys: ['Ctrl', '⇧', 'E'] },
        ],
      },
      {
        title: 'Comments',
        items: [
          { label: 'Mention Teammate', markdown: '@' },
          { label: 'Submit Comment', keys: ['Ctrl', 'Enter'] },
          { label: 'Reply to Thread', keys: ['Alt', 'R'] },
          { label: 'Resolve Thread', keys: ['Alt', 'D'] },
        ],
      },
    ],
  },
];

/**
 * Eraser-parity tabbed Keyboard Shortcuts & Markdown Syntax reference modal.
 */
export function SchemaShortcutsModal({ open, onClose }: SchemaShortcutsModalProps) {
  const [activeCat, setActiveCat] = useState<ShortcutCategoryId>('general');
  const [query, setQuery] = useState('');

  const trimmedQuery = query.trim().toLowerCase();

  const visibleGroups = useMemo(() => {
    const sourceCategories = trimmedQuery
      ? SHORTCUT_CATEGORIES
      : SHORTCUT_CATEGORIES.filter((c) => c.id === activeCat);

    const out: Array<{ categoryLabel: string; group: ShortcutGroup }> = [];
    for (const cat of sourceCategories) {
      for (const group of cat.groups) {
        const items = trimmedQuery
          ? group.items.filter(
              (item) =>
                item.label.toLowerCase().includes(trimmedQuery) ||
                (item.markdown && item.markdown.toLowerCase().includes(trimmedQuery)) ||
                (item.keys && item.keys.join(' ').toLowerCase().includes(trimmedQuery)) ||
                group.title.toLowerCase().includes(trimmedQuery)
            )
          : group.items;
        if (items.length > 0) {
          out.push({ categoryLabel: cat.label, group: { title: group.title, items } });
        }
      }
    }
    return out;
  }, [activeCat, trimmedQuery]);

  const showMarkdownCol = trimmedQuery
    ? visibleGroups.some((g) => g.group.items.some((i) => Boolean(i.markdown)))
    : activeCat === 'document' || activeCat === 'file';

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        hideCloseButton
        data-testid="schema-shortcuts-modal"
        aria-label="Keyboard Shortcuts and Markdown Syntax"
        style={{
          width: 'min(760px, calc(100vw - 24px))',
          boxShadow: 'var(--shadow-popover)',
        }}
        className="schema-eraser-studio max-w-[760px] !rounded-[12px] p-0 overflow-hidden bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
              <Keyboard className="w-3.5 h-3.5 text-[var(--text-variant)]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-[14px] font-semibold leading-tight text-[var(--text-primary)]">
                Keyboard Shortcuts &amp; Markdown
              </DialogTitle>
              <DialogDescription className="text-[11.5px] text-[var(--text-muted)] truncate">
                Quick reference for canvas tools, document syntax, and navigation
              </DialogDescription>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-7 px-2.5 rounded-[6px] border border-[var(--border-default)] text-[11.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]"
          >
            Esc
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-low)]">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search shortcuts or markdown syntax"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shortcuts, tools, or markdown syntax…"
              className="w-full h-8 pl-8 pr-3 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-default)] text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent-blue)]"
            />
          </div>
        </div>

        {/* Body: Left Category Rail + Right Content */}
        <div className="flex flex-col sm:flex-row h-[min(460px,65vh)]">
          <nav
            aria-label="Shortcut categories"
            className="sm:w-[156px] shrink-0 border-b sm:border-b-0 sm:border-r border-[var(--border-hairline)] bg-[var(--bg-surface-low)] p-2 flex sm:flex-col gap-1 overflow-x-auto"
          >
            {SHORTCUT_CATEGORIES.map((cat) => {
              const active = !trimmedQuery && activeCat === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setQuery('');
                    setActiveCat(cat.id);
                  }}
                  className={`h-8 px-2.5 rounded-[6px] text-left text-[12.5px] whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)] ${
                    active
                      ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </nav>

          <div className="flex-1 min-w-0 overflow-y-auto velum-thin-scroll p-4 space-y-5">
            {visibleGroups.length === 0 ? (
              <div className="py-12 text-center space-y-1">
                <p className="text-[13px] font-medium text-[var(--text-primary)]">
                  No shortcuts match &ldquo;{query}&rdquo;
                </p>
                <p className="text-[12px] text-[var(--text-muted)]">
                  Try searching for &ldquo;zoom&rdquo;, &ldquo;code&rdquo;, or &ldquo;heading&rdquo;.
                </p>
              </div>
            ) : (
              visibleGroups.map(({ categoryLabel, group }) => (
                <section key={`${categoryLabel}-${group.title}`} className="space-y-1.5">
                  <div className="px-2 flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      {trimmedQuery ? `${categoryLabel} · ${group.title}` : group.title}
                    </h3>
                    {showMarkdownCol && group.items.some((i) => i.markdown) && (
                      <span className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-[var(--text-subtle)] hidden sm:inline">
                        Markdown / Shortcut
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-[var(--border-hairline)] rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    {group.items.map((item) => (
                      <div
                        key={item.label}
                        className="px-3 py-2 flex items-center justify-between gap-3 text-[12.5px] hover:bg-[var(--bg-subtle)]/60 transition-colors"
                      >
                        <span className="text-[var(--text-variant)] min-w-0 truncate">
                          {item.label}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.markdown && (
                            <code className="px-1.5 py-0.5 rounded-[3px] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-mono text-[10.5px]">
                              {item.markdown}
                            </code>
                          )}
                          {item.keys && (
                            <span className="inline-flex items-center gap-1">
                              {item.keys.map((k, idx) => (
                                <kbd
                                  key={`${item.label}-${k}-${idx}`}
                                  className="min-w-[20px] h-[20px] px-1.5 rounded-[3px] border border-[var(--border-default)] bg-[var(--bg-subtle)] font-mono text-[10.5px] text-[var(--text-variant)] inline-flex items-center justify-center"
                                >
                                  {k}
                                </kbd>
                              ))}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
