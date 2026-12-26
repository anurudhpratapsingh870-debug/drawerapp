import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Layers,
  LayoutTemplate,
  Code2,
  FileText,
  Download,
  Play,
  Sun,
  Moon,
  Plus,
  Copy,
  ImagePlus,
  ShieldCheck,
  Boxes,
} from 'lucide-react';
import { HdNavBadge } from '../icons/HdUiIcons';
import { CommandPalette, type CommandPaletteItem } from '../ui';

export interface FrameQuickAction {
  id: string;
  label: string;
  category: 'AI & Generation' | 'Design & Layout' | 'Templates & Import' | 'System & Export' | 'Pages';
  shortcut?: string;
  keywords?: string;
  icon?: 'ai' | 'layers' | 'template' | 'code' | 'doc' | 'export' | 'play' | 'light' | 'dark' | 'plus' | 'copy' | 'ref' | 'a11y' | 'component';
  onRun: () => void;
}

interface FrameCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  actions: FrameQuickAction[];
}

function renderActionIcon(kind: FrameQuickAction['icon']) {
  const cls = 'h-3.5 w-3.5 shrink-0 opacity-75';
  switch (kind) {
    case 'ai': return <HdNavBadge id="ai" size={14} />;
    case 'layers': return <Layers className={cls} />;
    case 'template': return <LayoutTemplate className={cls} />;
    case 'code': return <Code2 className={cls} />;
    case 'doc': return <FileText className={cls} />;
    case 'export': return <Download className={cls} />;
    case 'play': return <Play className={cls} />;
    case 'light': return <Sun className={cls} />;
    case 'dark': return <Moon className={cls} />;
    case 'plus': return <Plus className={cls} />;
    case 'copy': return <Copy className={cls} />;
    case 'ref': return <ImagePlus className={cls} />;
    case 'a11y': return <ShieldCheck className={cls} />;
    case 'component': return <Boxes className={cls} />;
    default: return <Search className={cls} />;
  }
}

export const FrameCommandPalette: React.FC<FrameCommandPaletteProps> = ({
  open,
  onClose,
  actions,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const items: CommandPaletteItem[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = !q
      ? actions
      : actions.filter(
          (a) =>
            a.label.toLowerCase().includes(q) ||
            a.category.toLowerCase().includes(q) ||
            (a.keywords || '').toLowerCase().includes(q)
        );

    return filtered.map((action) => ({
      id: action.id,
      group: action.category,
      title: action.label,
      shortcut: action.shortcut,
      icon: renderActionIcon(action.icon),
      onSelect: () => {
        onClose();
        action.onRun();
      },
    }));
  }, [actions, query, onClose]);

  return (
    <CommandPalette
      isOpen={open}
      onClose={onClose}
      query={query}
      onQueryChange={setQuery}
      items={items}
      ariaLabel="Quick Actions"
      placeholder="Search actions, templates, layout tools, or exports…"
      dialogTestId="frame-command-palette"
      emptyTitle={`No matching actions for "${query}".`}
      emptyDescription="Try a different keyword or press Escape to close."
      footerLeft={<span>Use ↑↓ to navigate, Enter to run</span>}
      footerRight={<span>⌘K / ⌘/</span>}
    />
  );
};
