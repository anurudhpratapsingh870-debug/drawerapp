import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowUpDown,
  BarChart3,
  BookmarkPlus,
  Check,
  CheckSquare,
  Copy,
  ExternalLink,
  FilePlus2,
  FolderOpen,
  LayoutGrid,
  LayoutTemplate,
  List,
  MoreHorizontal,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  type CustomDeckTemplate,
  type DeckHubViewLayout,
  type DeckSortOption,
  deleteCustomDeckTemplate,
  loadCustomDeckTemplates,
  loadDeckHubPrefs,
  saveCustomDeckTemplate,
  saveDeckHubPrefs,
  sortDeckScenes,
} from '../../utils/deckWorkspace';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import type { SceneDocument } from '../../types/excalidraw';
import {
  DECK_STARTER_TEMPLATES,
  createDefaultDeckState,
  hydrateDeckState,
  importMarkdownToDeck,
  importPptxBytesToDeck,
  syncDeckToPreviewElements,
} from '../../utils/deckEngine';
import {
  DECK_TEMPLATE_COLLECTIONS,
  buildDeckStateFromCollection,
} from '../../utils/deckTemplates';
import { resolveSceneSubApp } from '../../utils/subAppEngine';
import { StudioSymbol } from '../icons/StudioSymbol';
import { DeckScaledSlideThumb } from '../deck/DeckScaledSlideThumb';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  Field,
  Input,
  VelumKbd,
  emitCalqueToast,
} from '../ui';
import { cn } from '../../utils/cn';

type DeckHubTab = 'files' | 'templates' | 'rooms' | 'archive';

interface DeckDedicatedAppProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
  onCreateDeckFromState: (title: string, state: ReturnType<typeof createDefaultDeckState>) => void;
}

const TEMPLATE_CATEGORIES: Record<string, string> = {
  'editorial-showcase': 'Editorial',
  'poster-exhibition': 'Print',
  'social-square': 'Social',
  'reel-motion': 'Video',
  'executive-review': 'Product',
  'growth-metrics-charts': 'Metrics',
  'live-all-hands': 'All-Hands',
  'deck-design-critique': 'Design Review',
  blank: 'Editorial',
};

function formatRelative(value?: string): string {
  if (!value) return '—';
  if (!value.includes('T')) return value;
  const ts = Date.parse(value);
  if (!Number.isFinite(ts)) return value;
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return 'Just now';
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function DeckDedicatedApp({
  router,
  data,
  actions,
  onCreateDeckFromState,
}: DeckDedicatedAppProps) {
  const activeTab: DeckHubTab = (
    ['files', 'templates', 'rooms', 'archive'].includes(router.activeResourceId)
      ? router.activeResourceId
      : 'files'
  ) as DeckHubTab;

  const initialPrefs = useMemo(() => loadDeckHubPrefs(), []);
  const [query, setQuery] = useState('');
  const [filterScope, setFilterScope] = useState<'all' | 'starred' | 'recent'>('all');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [viewLayout, setViewLayout] = useState<DeckHubViewLayout>(initialPrefs.viewLayout);
  const [sortBy, setSortBy] = useState<DeckSortOption>(initialPrefs.sortBy);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customTemplates, setCustomTemplates] = useState<CustomDeckTemplate[]>(() => loadCustomDeckTemplates());
  const [saveTplTarget, setSaveTplTarget] = useState<SceneDocument | null>(null);
  const [saveTplName, setSaveTplName] = useState('');
  const [saveTplCat, setSaveTplCat] = useState('Custom');
  const [templateCat, setTemplateCat] = useState<string>('All');
  const [previewTemplateId, setPreviewTemplateId] = useState<string | null>(null);
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  const [renameTarget, setRenameTarget] = useState<SceneDocument | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SceneDocument | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const updateViewLayout = (next: DeckHubViewLayout) => {
    setViewLayout(next);
    saveDeckHubPrefs({ viewLayout: next, sortBy });
  };
  const updateSortBy = (next: DeckSortOption) => {
    setSortBy(next);
    saveDeckHubPrefs({ viewLayout, sortBy: next });
  };
  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const deckScenes = useMemo(
    () =>
      data.scenes
        .filter((s) => resolveSceneSubApp(s) === 'deck')
        .sort((a, b) => (Date.parse(b.updatedAt || '') || 0) - (Date.parse(a.updatedAt || '') || 0)),
    [data.scenes]
  );

  const activeDecks = useMemo(
    () => deckScenes.filter((s) => !s.isTrashed && !s.isArchived),
    [deckScenes]
  );

  const archivedDecks = useMemo(
    () => deckScenes.filter((s) => s.isTrashed || s.isArchived),
    [deckScenes]
  );

  const activeFolders = useMemo(() => {
    const usedIds = new Set(activeDecks.map((d) => d.folderId || 'unfiled'));
    const list: { id: string; name: string }[] = [];
    for (const f of data.folders) {
      if (usedIds.has(f.id)) list.push({ id: f.id, name: f.name });
    }
    if (usedIds.has('unfiled') || usedIds.has('')) list.push({ id: 'unfiled', name: 'Workspace' });
    return list;
  }, [activeDecks, data.folders]);

  const visibleDecks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const filtered = activeDecks.filter((s) => {
      if (filterScope === 'starred' && !s.isFavorite) return false;
      if (filterScope === 'recent') {
        const ts = Date.parse(s.updatedAt || '');
        if (!Number.isFinite(ts) || ts < weekAgo) return false;
      }
      if (folderFilter !== 'all') {
        const sid = s.folderId || 'unfiled';
        if (folderFilter === 'unfiled' ? sid !== 'unfiled' && sid !== '' && data.folders.some((f) => f.id === sid) : sid !== folderFilter) {
          return false;
        }
      }
      if (q && !(s.title || '').toLowerCase().includes(q)) return false;
      return true;
    });
    return sortDeckScenes(filtered, sortBy);
  }, [activeDecks, data.folders, filterScope, folderFilter, query, sortBy]);

  const handleBulkStar = (star: boolean) => {
    const idSet = new Set(selectedIds);
    activeDecks.forEach((d) => {
      if (idSet.has(d.id) && Boolean(d.isFavorite) !== star) actions.onToggleFavorite(d.id);
    });
    emitCalqueToast({
      title: star ? `Starred ${selectedIds.length} decks` : `Removed star from ${selectedIds.length} decks`,
      tone: 'success',
    });
    setSelectedIds([]);
  };

  const handleBulkTrash = () => {
    const count = selectedIds.length;
    selectedIds.forEach((id) => actions.onTrashScene(id));
    emitCalqueToast({ title: `Moved ${count} decks to Trash`, tone: 'info' });
    setSelectedIds([]);
  };

  const handleSaveCustomTemplateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveTplTarget) return;
    const deck = hydrateDeckState(saveTplTarget);
    const next = saveCustomDeckTemplate(
      saveTplName.trim() || saveTplTarget.title,
      `Reusable template from ${saveTplTarget.title} (${deck.slides.length} ${deck.slides.length === 1 ? 'slide' : 'slides'})`,
      saveTplCat,
      deck
    );
    setCustomTemplates(next);
    setSaveTplTarget(null);
    emitCalqueToast({ title: 'Saved reusable template', description: saveTplName.trim() || saveTplTarget.title, tone: 'success' });
  };

  const templatePreviews = useMemo(() => {
    const order = [
      'editorial-showcase',
      'poster-exhibition',
      'social-square',
      'reel-motion',
      'executive-review',
      'growth-metrics-charts',
      'live-all-hands',
      'deck-design-critique',
      'blank',
    ];
    return order
      .map((id) => {
        const meta = DECK_STARTER_TEMPLATES.find((t) => t.id === id);
        if (!meta) return null;
        return {
          ...meta,
          category: TEMPLATE_CATEGORIES[id] || 'Product',
          state: createDefaultDeckState(id),
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, []);

  const allTemplates = useMemo(() => {
    const builtIn = templatePreviews;
    const collections = DECK_TEMPLATE_COLLECTIONS.map((col) => ({
      id: `col_${col.id}`,
      label: col.label,
      description: col.description,
      category: col.category,
      state: buildDeckStateFromCollection(col),
      isCustom: false as const,
      isCollection: true as const,
    }));
    const saved = customTemplates.map((ct) => ({
      id: ct.id,
      label: ct.label,
      description: ct.description,
      category: ct.category || 'Custom',
      state: ct.state,
      isCustom: true as const,
      isCollection: false as const,
    }));
    return [
      ...saved,
      ...builtIn.map((b) => ({ ...b, isCustom: false as const, isCollection: false as const })),
      ...collections,
    ];
  }, [customTemplates, templatePreviews]);

  const filteredTemplates = useMemo(() => {
    if (templateCat === 'All') return allTemplates;
    if (templateCat === 'Custom') return allTemplates.filter((t) => t.isCustom);
    return allTemplates.filter((t) => t.category === templateCat);
  }, [allTemplates, templateCat]);

  const activePreviewTemplate = useMemo(
    () => allTemplates.find((t) => t.id === previewTemplateId) || null,
    [allTemplates, previewTemplateId]
  );

  const handleCreateFromTemplate = (templateId: string, label?: string) => {
    const nextState = createDefaultDeckState(templateId);
    const title =
      templateId === 'editorial-showcase'
        ? 'Opening night'
        : templateId === 'poster-exhibition'
          ? 'Exhibition Poster'
          : templateId === 'social-square'
            ? 'Instagram Launch Post'
            : templateId === 'reel-motion'
              ? 'Animated Promo Reel'
              : templateId === 'blank'
                ? 'Untitled deck'
                : label?.replace(' (Default)', '') || 'New presentation';
    onCreateDeckFromState(title, nextState);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.pptx')) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const imported = importPptxBytesToDeck(bytes, file.name);
        onCreateDeckFromState(file.name.replace(/\.pptx$/i, ''), imported);
        emitCalqueToast({ title: 'Imported PPTX deck', description: file.name, tone: 'success' });
      } else {
        const text = await file.text();
        const imported = importMarkdownToDeck(text);
        onCreateDeckFromState(file.name.replace(/\.(md|txt)$/i, ''), imported);
        emitCalqueToast({ title: 'Imported Markdown deck', description: file.name, tone: 'success' });
      }
    } catch (err) {
      emitCalqueToast({
        title: 'Import failed',
        description: err instanceof Error ? err.message : 'Unsupported file format.',
        tone: 'danger',
      });
    }
  };

  const handleCopyUrl = (url: string, key: string) => {
    void navigator.clipboard?.writeText(url);
    setCopiedId(key);
    emitCalqueToast({ title: 'Link copied', description: url, tone: 'success' });
    window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    actions.onRenameScene(renameTarget.id, trimmed);
    emitCalqueToast({ title: 'Deck renamed', description: trimmed, tone: 'success' });
    setRenameTarget(null);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    if (activeTab === 'archive') {
      actions.onDeletePermanent(target.id);
      emitCalqueToast({ title: 'Deck permanently deleted', description: target.title, tone: 'info' });
    } else {
      actions.onTrashScene(target.id);
      emitCalqueToast({
        title: 'Deck moved to Archive',
        description: target.title,
        tone: 'info',
        actionLabel: 'Undo',
        onAction: () => actions.onTrashScene(target.id, true),
      });
    }
  };

  const navItems: { id: DeckHubTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'files', label: 'All decks', icon: <LayoutGrid className="w-4 h-4" strokeWidth={1.6} />, count: activeDecks.length },
    { id: 'templates', label: 'Templates', icon: <LayoutTemplate className="w-4 h-4" strokeWidth={1.6} />, count: allTemplates.length },
    { id: 'rooms', label: 'Review rooms', icon: <BarChart3 className="w-4 h-4" strokeWidth={1.6} />, count: activeDecks.length },
    { id: 'archive', label: 'Archive & trash', icon: <Archive className="w-4 h-4" strokeWidth={1.6} />, count: archivedDecks.length || undefined },
  ];

  const folderNameById = useMemo(
    () => new Map(data.folders.map((f) => [f.id, f.name])),
    [data.folders]
  );

  return (
    <div
      data-testid="deck-hub-page"
      className="min-h-screen h-screen w-full flex overflow-hidden bg-[var(--velum-bg)] text-[var(--velum-ink)]"
    >
      <input
        ref={importInputRef}
        type="file"
        accept=".pptx,.md,.markdown,.txt"
        className="hidden"
        onChange={handleImportFile}
      />

      {/* Calm 220px Left Sidebar (Desktop) */}
      <aside className="hidden md:flex w-[220px] shrink-0 h-full flex-col border-r border-[var(--velum-border)] bg-[var(--velum-surface)] select-none">
        <div className="h-12 px-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => router.navigate('app-deck', { resourceId: 'files' })}
            className="flex items-center gap-2 text-[14px] font-semibold tracking-[-0.02em] text-[var(--velum-ink)] cursor-pointer"
          >
            <StudioSymbol studio="deck" size={18} />
            <span>Calque Deck</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto velum-thin-scroll px-2.5 py-3 space-y-5">
          <button
            type="button"
            onClick={actions.onOpenCommandPalette}
            className="w-full h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)]/60 hover:border-[var(--velum-border-strong)] flex items-center justify-between gap-2 text-[12.5px] text-[var(--velum-ink-muted)] cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
              <span>Search decks</span>
            </span>
            <VelumKbd>⌘K</VelumKbd>
          </button>

          <nav aria-label="Deck Navigation" className="space-y-0.5">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`deck-hub-nav-${item.id}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => router.navigate('app-deck', { resourceId: item.id })}
                  className={cn(
                    'w-full h-[32px] px-2.5 rounded-[6px] flex items-center justify-between gap-2 text-[13px] cursor-pointer transition-colors',
                    active
                      ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-medium'
                      : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]/60 hover:text-[var(--velum-ink)]'
                  )}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <span className={active ? 'text-[var(--velum-ink)]' : 'text-[var(--velum-ink-muted)]'}>
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span className="tabular-nums text-[12px] text-[var(--velum-ink-muted)]">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="space-y-1">
            <div className="px-2.5 text-[11px] font-medium text-[var(--velum-ink-muted)]">
              Quick start
            </div>
            <button
              type="button"
              onClick={() => handleCreateFromTemplate('editorial-showcase', 'Opening night')}
              className="w-full h-[30px] px-2.5 rounded-[6px] flex items-center gap-2 text-[12.5px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]/60 hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" strokeWidth={1.6} />
              <span className="truncate">Opening night showcase</span>
            </button>
            <button
              type="button"
              onClick={() => handleCreateFromTemplate('poster-exhibition', 'Exhibition Poster')}
              className="w-full h-[30px] px-2.5 rounded-[6px] flex items-center gap-2 text-[12.5px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]/60 hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
            >
              <LayoutTemplate className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" strokeWidth={1.6} />
              <span className="truncate">Exhibition poster (A3)</span>
            </button>
            <button
              type="button"
              onClick={() => handleCreateFromTemplate('reel-motion', 'Animated Promo Reel')}
              className="w-full h-[30px] px-2.5 rounded-[6px] flex items-center gap-2 text-[12.5px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]/60 hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
            >
              <Play className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" strokeWidth={1.6} />
              <span className="truncate">Animated reel (9:16)</span>
            </button>
            <button
              type="button"
              onClick={() => handleCreateFromTemplate('blank')}
              className="w-full h-[30px] px-2.5 rounded-[6px] flex items-center gap-2 text-[12.5px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]/60 hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" strokeWidth={1.6} />
              <span className="truncate">Blank presentation</span>
            </button>
          </div>
        </div>

        <div className="p-2.5 border-t border-[var(--velum-border)] space-y-1 shrink-0">
          <div className="px-2 py-1 text-[12px] text-[var(--velum-ink-muted)] tabular-nums">
            {activeDecks.length} {activeDecks.length === 1 ? 'deck' : 'decks'} · Local vault
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start"
            onClick={() => router.navigate('app-home')}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Calque HQ</span>
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        <header className="h-12 px-4 sm:px-6 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => router.navigate('app-home')}
              aria-label="Back to Calque HQ"
              className="md:hidden h-8 w-8 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <StudioSymbol studio="deck" size={18} className="md:hidden shrink-0" />
            <span className="text-[13px] text-[var(--velum-ink-muted)] hidden sm:inline">Deck</span>
            <span className="text-[13px] text-[var(--velum-ink-muted)] hidden sm:inline">/</span>
            <h1 className="text-[14px] font-semibold tracking-[-0.01em] text-[var(--velum-ink)] truncate">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              data-testid="deck-hub-import-btn"
              onClick={() => importInputRef.current?.click()}
              className="hidden sm:inline-flex"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import PPTX / MD</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="primary" size="sm" data-testid="deck-hub-new-btn">
                  <Plus className="w-3.5 h-3.5" />
                  <span>New deck</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuItem onSelect={() => handleCreateFromTemplate('blank')}>
                  <FilePlus2 className="w-4 h-4" />
                  <span>Blank presentation</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => handleCreateFromTemplate('editorial-showcase', 'Opening night')}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Opening night showcase</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => handleCreateFromTemplate('poster-exhibition', 'Exhibition Poster')}
                >
                  <LayoutTemplate className="w-4 h-4" />
                  <span>Exhibition poster (A3)</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => handleCreateFromTemplate('social-square', 'Instagram Post')}
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>Instagram post (1:1)</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => handleCreateFromTemplate('reel-motion', 'Animated Reel')}
                >
                  <Play className="w-4 h-4" />
                  <span>Animated reel (9:16)</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => router.navigate('app-deck', { resourceId: 'templates' })}>
                  <LayoutTemplate className="w-4 h-4" />
                  <span>Browse all templates…</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Mobile Nav Strip */}
        <div className="md:hidden px-3 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => router.navigate('app-deck', { resourceId: item.id })}
              className={cn(
                'h-8 px-3 rounded-[6px] text-[12.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer',
                activeTab === item.id
                  ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                  : 'text-[var(--velum-ink-muted)]'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main className="flex-1 overflow-y-auto velum-thin-scroll">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-8">
            {activeTab === 'files' && (
              <>
                {/* Quick Start Strip */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                      Start a new deck
                    </h2>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => router.navigate('app-deck', { resourceId: 'templates' })}
                    >
                      All templates
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {templatePreviews.slice(0, 4).map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        data-testid={`deck-hub-starter-${tpl.id}`}
                        onClick={() => handleCreateFromTemplate(tpl.id, tpl.label)}
                        className="group text-left space-y-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)] rounded-[10px]"
                      >
                        <div className="aspect-[16/10] rounded-[10px] overflow-hidden bg-[var(--velum-surface-muted)]/75 group-hover:bg-[var(--velum-surface-muted)] transition-colors duration-150 flex items-center justify-center p-3">
                          <div
                            className="max-h-full max-w-full w-auto h-full flex items-center justify-center overflow-hidden rounded-[6px] border border-[var(--velum-border-strong)]/60"
                            style={{
                              aspectRatio: `${tpl.state.canvasWidth} / ${tpl.state.canvasHeight}`,
                            }}
                          >
                            <DeckScaledSlideThumb
                              slide={tpl.state.slides[0]}
                              canvasWidth={tpl.state.canvasWidth}
                              canvasHeight={tpl.state.canvasHeight}
                            />
                          </div>
                        </div>
                        <div className="px-0.5">
                          <div className="text-[13px] font-medium text-[var(--velum-ink)] group-hover:text-[var(--velum-accent-brand)] transition-colors truncate">
                            {tpl.label.replace(' (Default)', '')}
                          </div>
                          <div className="text-[12px] text-[var(--velum-ink-muted)] tabular-nums">
                            {tpl.state.slides.length} {tpl.state.slides.length === 1 ? 'page' : 'scenes'} · {tpl.category}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>

                {/* Filter + Sort + View + Bulk Bar */}
                <section className="space-y-4">
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(['all', 'starred', 'recent'] as const).map((scope) => (
                          <button
                            key={scope}
                            type="button"
                            onClick={() => setFilterScope(scope)}
                            className={cn(
                              'h-8 px-3 rounded-[7px] text-[12.5px] font-medium cursor-pointer transition-colors capitalize',
                              filterScope === scope
                                ? 'bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] text-[var(--velum-ink)]'
                                : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                            )}
                          >
                            {scope === 'all' ? `All (${activeDecks.length})` : scope === 'recent' ? 'Recent (7d)' : 'Starred'}
                          </button>
                        ))}
                        {activeFolders.length > 1 && (
                          <span className="h-4 w-px bg-[var(--velum-border)] mx-1" aria-hidden="true" />
                        )}
                        {activeFolders.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => setFolderFilter('all')}
                              className={cn(
                                'h-7 px-2.5 rounded-[6px] text-[12px] cursor-pointer transition-colors',
                                folderFilter === 'all'
                                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-medium'
                                  : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)]'
                              )}
                            >
                              All folders
                            </button>
                            {activeFolders.slice(0, 6).map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => setFolderFilter(f.id)}
                                className={cn(
                                  'h-7 px-2.5 rounded-[6px] text-[12px] cursor-pointer transition-colors max-w-[140px] truncate',
                                  folderFilter === f.id
                                    ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-medium'
                                    : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)]'
                                )}
                              >
                                {f.name}
                              </button>
                            ))}
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="relative flex-1 sm:flex-none sm:w-56">
                          <Search className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <Input
                            type="search"
                            aria-label="Filter decks"
                            placeholder="Filter decks…"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            className="h-8 min-h-[32px] pl-8 text-[12.5px]"
                          />
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="secondary" size="sm" data-testid="deck-hub-sort-btn" className="h-8 whitespace-nowrap shrink-0">
                              <ArrowUpDown className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">
                                {sortBy === 'updated' ? 'Recent' : sortBy === 'oldest' ? 'Oldest' : sortBy === 'title' ? 'Title A–Z' : 'Slides'}
                              </span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            {([
                              ['updated', 'Recently edited'],
                              ['oldest', 'Oldest edited'],
                              ['title', 'Title (A–Z)'],
                              ['slides', 'Most slides'],
                            ] as const).map(([val, label]) => (
                              <DropdownMenuItem
                                key={val}
                                onSelect={() => updateSortBy(val)}
                                className={sortBy === val ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-medium' : ''}
                              >
                                {label}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                        <div className="inline-flex items-center rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-0.5 shrink-0" role="group" aria-label="View layout">
                          <button
                            type="button"
                            data-testid="deck-hub-view-grid"
                            aria-label="Grid view"
                            aria-pressed={viewLayout === 'grid'}
                            onClick={() => updateViewLayout('grid')}
                            className={cn(
                              'h-7 w-7 rounded-[5px] flex items-center justify-center cursor-pointer transition-colors',
                              viewLayout === 'grid' ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]' : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                            )}
                          >
                            <LayoutGrid className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            data-testid="deck-hub-view-list"
                            aria-label="List view"
                            aria-pressed={viewLayout === 'list'}
                            onClick={() => updateViewLayout('list')}
                            className={cn(
                              'h-7 w-7 rounded-[5px] flex items-center justify-center cursor-pointer transition-colors',
                              viewLayout === 'list' ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]' : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                            )}
                          >
                            <List className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {selectedIds.length > 0 && (
                      <div
                        data-testid="deck-hub-bulk-bar"
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] shadow-[var(--shadow-l1)]"
                      >
                        <span className="text-[12.5px] font-medium text-[var(--velum-ink)] tabular-nums">
                          {selectedIds.length} selected
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button variant="secondary" size="xs" onClick={() => handleBulkStar(true)}>
                            <Star className="w-3.5 h-3.5" />
                            <span>Star</span>
                          </Button>
                          <Button variant="secondary" size="xs" onClick={() => handleBulkStar(false)}>
                            <span>Unstar</span>
                          </Button>
                          <Button variant="danger" size="xs" onClick={handleBulkTrash}>
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Move to Trash</span>
                          </Button>
                          <Button variant="ghost" size="xs" onClick={() => setSelectedIds([])}>
                            Clear
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  {visibleDecks.length === 0 ? (
                    <EmptyState
                      icon={<LayoutGrid className="w-5 h-5" />}
                      title={query || filterScope !== 'all' || folderFilter !== 'all' ? 'No matching decks' : 'No presentations yet'}
                      description={
                        query || filterScope !== 'all' || folderFilter !== 'all'
                          ? 'Try clearing your search or switching back to All decks.'
                          : 'Start with a blank 16:9 canvas or open the editorial showcase.'
                      }
                      actionLabel={query || filterScope !== 'all' || folderFilter !== 'all' ? 'Clear filters' : 'New deck'}
                      onAction={() => {
                        if (query || filterScope !== 'all' || folderFilter !== 'all') {
                          setQuery('');
                          setFilterScope('all');
                          setFolderFilter('all');
                        } else {
                          handleCreateFromTemplate('blank');
                        }
                      }}
                    />
                  ) : viewLayout === 'list' ? (
                    <div
                      data-testid="deck-hub-list-table"
                      className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-x-auto"
                    >
                      <table className="w-full text-left border-collapse text-[13px]">
                        <thead>
                          <tr className="border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[12px] text-[var(--velum-ink-muted)]">
                            <th className="w-10 px-3 py-2.5">
                              <button
                                type="button"
                                aria-label="Select all visible decks"
                                onClick={() =>
                                  setSelectedIds(
                                    selectedIds.length === visibleDecks.length ? [] : visibleDecks.map((d) => d.id)
                                  )
                                }
                                className="flex items-center justify-center cursor-pointer"
                              >
                                {selectedIds.length === visibleDecks.length && visibleDecks.length > 0 ? (
                                  <CheckSquare className="w-4 h-4 text-[var(--velum-accent-brand)]" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>
                            </th>
                            <th className="px-3 py-2.5 font-medium">Deck</th>
                            <th className="px-3 py-2.5 font-medium">Folder</th>
                            <th className="px-3 py-2.5 font-medium text-right">Slides</th>
                            <th className="px-3 py-2.5 font-medium text-right">Updated</th>
                            <th className="px-3 py-2.5 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--velum-border)]">
                          {visibleDecks.map((scene) => {
                            const deck = hydrateDeckState(scene);
                            const isChecked = selectedIds.includes(scene.id);
                            return (
                              <tr key={scene.id} className="hover:bg-[var(--velum-surface-muted)]/40">
                                <td className="px-3 py-2.5">
                                  <button
                                    type="button"
                                    aria-label={`Select ${scene.title}`}
                                    aria-pressed={isChecked}
                                    onClick={() => toggleSelected(scene.id)}
                                    className="flex items-center justify-center cursor-pointer"
                                  >
                                    {isChecked ? (
                                      <CheckSquare className="w-4 h-4 text-[var(--velum-accent-brand)]" />
                                    ) : (
                                      <Square className="w-4 h-4 text-[var(--velum-ink-muted)]" />
                                    )}
                                  </button>
                                </td>
                                <td className="px-3 py-2.5 max-w-[300px]">
                                  <button
                                    type="button"
                                    onClick={() => router.navigate('editor', { subApp: 'deck', sceneId: scene.id })}
                                    className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                                  >
                                    <StudioSymbol studio="deck" size={16} className="shrink-0" />
                                    <span className="font-medium text-[var(--velum-ink)] group-hover:text-[var(--velum-accent-brand)] truncate">
                                      {scene.title}
                                    </span>
                                  </button>
                                </td>
                                <td className="px-3 py-2.5 text-[var(--velum-ink-muted)] truncate max-w-[140px]">
                                  {folderNameById.get(scene.folderId) || 'Workspace'}
                                </td>
                                <td className="px-3 py-2.5 text-right tabular-nums text-[var(--velum-ink-muted)]">
                                  {deck.slides.length}
                                </td>
                                <td className="px-3 py-2.5 text-right tabular-nums text-[var(--velum-ink-muted)] whitespace-nowrap">
                                  {formatRelative(scene.updatedAt)}
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="flex items-center justify-end gap-1">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      aria-label={scene.isFavorite ? 'Remove star' : 'Star deck'}
                                      onClick={() => actions.onToggleFavorite(scene.id)}
                                      className="h-7 w-7 min-h-[28px] min-w-[28px]"
                                    >
                                      <Star
                                        className={cn(
                                          'w-3.5 h-3.5',
                                          scene.isFavorite ? 'fill-amber-400 text-amber-500' : 'text-[var(--velum-ink-muted)]'
                                        )}
                                      />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="xs"
                                      aria-label={`Save ${scene.title} as template`}
                                      data-testid={`deck-hub-save-tpl-${scene.id}`}
                                      onClick={() => {
                                        setSaveTplTarget(scene);
                                        setSaveTplName(scene.title);
                                        setSaveTplCat('Custom');
                                      }}
                                    >
                                      <BookmarkPlus className="w-3.5 h-3.5" />
                                      <span className="hidden xl:inline">Template</span>
                                    </Button>
                                    <Button
                                      variant="secondary"
                                      size="xs"
                                      onClick={() => router.navigate('editor', { subApp: 'deck', sceneId: scene.id })}
                                    >
                                      Open
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-6">
                      {visibleDecks.map((scene) => {
                        const deck = hydrateDeckState(scene);
                        const cover = deck.slides[0];
                        const isChecked = selectedIds.includes(scene.id);
                        return (
                          <div
                            key={scene.id}
                            data-testid={`deck-hub-card-${scene.id}`}
                            className="group flex flex-col gap-2 min-w-0 relative"
                          >
                            <button
                              type="button"
                              aria-label={isChecked ? `Deselect ${scene.title}` : `Select ${scene.title}`}
                              aria-pressed={isChecked}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelected(scene.id);
                              }}
                              className={cn(
                                'absolute top-2 left-2 z-10 h-6 w-6 rounded-[6px] border bg-[var(--velum-surface)]/95 flex items-center justify-center cursor-pointer transition-opacity',
                                isChecked
                                  ? 'opacity-100 border-[var(--velum-accent-brand)] text-[var(--velum-accent-brand)]'
                                  : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 border-[var(--velum-border-strong)] text-[var(--velum-ink-muted)]'
                              )}
                            >
                              {isChecked ? <Check className="w-3.5 h-3.5" strokeWidth={2.4} /> : null}
                            </button>
                            <button
                              type="button"
                              onClick={() => router.navigate('editor', { subApp: 'deck', sceneId: scene.id })}
                              className="w-full rounded-[10px] overflow-hidden border border-[var(--velum-border)] group-hover:border-[var(--velum-border-strong)] group-hover:shadow-[var(--shadow-l1)] transition-[border-color,box-shadow] duration-150 cursor-pointer block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                            >
                              {cover ? (
                                <DeckScaledSlideThumb
                                  slide={cover}
                                  allScenes={data.scenes}
                                  canvasWidth={deck.canvasWidth}
                                  canvasHeight={deck.canvasHeight}
                                />
                              ) : (
                                <div className="aspect-[16/9] flex items-center justify-center bg-[var(--velum-surface)]">
                                  <StudioSymbol studio="deck" size={32} />
                                </div>
                              )}
                            </button>

                            <div className="flex items-start justify-between gap-2 px-0.5 min-w-0">
                              <button
                                type="button"
                                onClick={() => router.navigate('editor', { subApp: 'deck', sceneId: scene.id })}
                                className="min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <div className="text-[13.5px] font-medium text-[var(--velum-ink)] truncate group-hover:text-[var(--velum-accent-brand)] transition-colors">
                                  {scene.title}
                                </div>
                                <div className="text-[12px] text-[var(--velum-ink-muted)] truncate tabular-nums">
                                  {deck.slides.length} {deck.slides.length === 1 ? 'slide' : 'slides'} ·{' '}
                                  {folderNameById.get(scene.folderId) || 'Workspace'} ·{' '}
                                  {formatRelative(scene.updatedAt)}
                                </div>
                              </button>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={scene.isFavorite ? 'Remove star' : 'Star deck'}
                                  onClick={() => actions.onToggleFavorite(scene.id)}
                                  className="h-7 w-7 min-h-[28px] min-w-[28px]"
                                >
                                  <Star
                                    className={cn(
                                      'w-3.5 h-3.5',
                                      scene.isFavorite
                                        ? 'fill-amber-400 text-amber-500'
                                        : 'text-[var(--velum-ink-muted)]'
                                    )}
                                    strokeWidth={1.6}
                                  />
                                </Button>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      aria-label={`Actions for ${scene.title}`}
                                      className="h-7 w-7 min-h-[28px] min-w-[28px]"
                                    >
                                      <MoreHorizontal className="w-4 h-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem
                                      onSelect={() => router.navigate('editor', { subApp: 'deck', sceneId: scene.id })}
                                    >
                                      <FolderOpen className="w-3.5 h-3.5" />
                                      <span>Open editor</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onSelect={() => {
                                        setRenameTarget(scene);
                                        setRenameValue(scene.title);
                                      }}
                                    >
                                      <span>Rename</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => actions.onDuplicateScene(scene.id)}>
                                      <span>Duplicate</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onSelect={() => {
                                        setSaveTplTarget(scene);
                                        setSaveTplName(scene.title);
                                        setSaveTplCat('Custom');
                                      }}
                                    >
                                      <BookmarkPlus className="w-3.5 h-3.5" />
                                      <span>Save as template</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onSelect={() =>
                                        handleCopyUrl(
                                          `${window.location.origin}/app/deck/files/${encodeURIComponent(scene.id)}`,
                                          scene.id
                                        )
                                      }
                                    >
                                      <Copy className="w-3.5 h-3.5" />
                                      <span>Copy link</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      onSelect={() => {
                                        actions.onArchiveScene(scene.id);
                                        emitCalqueToast({ title: 'Archived deck', description: scene.title, tone: 'info' });
                                      }}
                                    >
                                      <Archive className="w-3.5 h-3.5" />
                                      <span>Archive</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      variant="destructive"
                                      onSelect={() => setDeleteTarget(scene)}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Delete deck</span>
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            )}

            {activeTab === 'templates' && (
              <section className="space-y-6">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1" role="tablist" aria-label="Template categories">
                  {['All', ...(customTemplates.length > 0 ? ['Custom'] : []), 'Startups', 'Business', 'Consulting', 'Finance', 'Marketing', 'Sales', 'Technology', 'Education', 'HR', 'Events', 'Creative', 'Editorial', 'Print', 'Social', 'Video', 'Product', 'Metrics', 'All-Hands', 'Design Review'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={templateCat === cat}
                      onClick={() => setTemplateCat(cat)}
                      className={cn(
                        'h-8 px-3.5 rounded-full text-[12.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors',
                        templateCat === cat
                          ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]'
                          : 'bg-[var(--velum-surface-muted)]/80 text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-hover)] hover:text-[var(--velum-ink)]'
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-7">
                  {filteredTemplates.map((tpl) => {
                    const cw = tpl.state.canvasWidth ?? 1280;
                    const ch = tpl.state.canvasHeight ?? 720;
                    const fitsByHeight = ch / cw >= 0.72;
                    return (
                      <div key={tpl.id} className="group flex flex-col gap-2.5">
                        <div className="relative rounded-[12px] bg-[var(--velum-surface-muted)]/75 ring-1 ring-[var(--velum-border)] overflow-hidden aspect-[16/10] flex items-center justify-center p-3 transition-shadow group-hover:ring-[var(--velum-border-strong)] group-hover:shadow-[var(--shadow-l2)]">
                          <div
                            className={cn(
                              'overflow-hidden rounded-[6px]',
                              fitsByHeight ? 'h-full shadow-[var(--shadow-l2)]' : 'w-full shadow-[var(--shadow-l1)]'
                            )}
                            style={{ aspectRatio: `${cw} / ${ch}` }}
                          >
                            <DeckScaledSlideThumb
                              slide={tpl.state.slides[0]}
                              canvasWidth={cw}
                              canvasHeight={ch}
                              className="w-full h-full"
                            />
                          </div>
                          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-sm text-white text-[10.5px] font-medium tabular-nums">
                            {tpl.state.slides.length} {tpl.state.slides.length === 1 ? 'slide' : 'slides'}
                          </span>
                          {/* Clean hover actions overlay (accessible on focus-within too) */}
                          <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150 absolute inset-0 bg-black/30 backdrop-blur-[1px] flex items-center justify-center gap-2 p-3">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setPreviewTemplateId(tpl.id);
                                setPreviewSlideIdx(0);
                              }}
                              className="bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-sm"
                            >
                              Preview
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                if (tpl.isCustom || tpl.isCollection) {
                                  onCreateDeckFromState(
                                    tpl.label,
                                    JSON.parse(JSON.stringify(tpl.state))
                                  );
                                } else {
                                  handleCreateFromTemplate(tpl.id, tpl.label);
                                }
                              }}
                            >
                              Use
                            </Button>
                          </div>
                        </div>

                        <div className="flex items-start justify-between gap-2 px-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewTemplateId(tpl.id);
                              setPreviewSlideIdx(0);
                            }}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="text-[13.5px] font-semibold text-[var(--velum-ink)] truncate group-hover:text-[var(--velum-accent-brand)] transition-colors">
                              {tpl.label.replace(' (Default)', '')}
                            </div>
                            <div className="text-[12px] text-[var(--velum-ink-muted)] truncate mt-0.5">
                              {tpl.category} · {tpl.description}
                            </div>
                          </button>
                          {tpl.isCustom && (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Delete template ${tpl.label}`}
                              onClick={() => {
                                setCustomTemplates(deleteCustomDeckTemplate(tpl.id));
                                emitCalqueToast({ title: 'Removed custom template', tone: 'info' });
                              }}
                              className="h-7 w-7 text-[var(--velum-danger)] shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {activeTab === 'rooms' && (
              <section className="space-y-4">
                <p className="text-[13px] text-[var(--velum-ink-secondary)]">
                  Open live audience links, branded review rooms, and presentation decks synced across your workspace.
                </p>
                {activeDecks.length === 0 ? (
                  <EmptyState
                    icon={<BarChart3 className="w-5 h-5" />}
                    title="No review rooms yet"
                    description="Create a presentation deck to publish a live audience link or branded review room."
                    actionLabel="New deck"
                    onAction={() => handleCreateFromTemplate('blank')}
                  />
                ) : (
                  <div className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[13px]">
                      <thead>
                        <tr className="border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[12px] text-[var(--velum-ink-muted)]">
                          <th className="px-4 py-2.5 font-medium">Deck</th>
                          <th className="px-4 py-2.5 font-medium">Slides</th>
                          <th className="px-4 py-2.5 font-medium">Room link</th>
                          <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--velum-border)]">
                        {activeDecks.map((scene) => {
                          const deck = hydrateDeckState(scene);
                          const roomUrl = `${window.location.origin}/room/${encodeURIComponent(deck.reviewRoom.roomId)}`;
                          const liveUrl = `${window.location.origin}/deck-live/${encodeURIComponent(scene.id)}`;
                          return (
                            <tr key={scene.id} className="hover:bg-[var(--velum-surface-muted)]/40">
                              <td className="px-4 py-3 font-medium text-[var(--velum-ink)] max-w-[280px] truncate">
                                {scene.title}
                              </td>
                              <td className="px-4 py-3 tabular-nums text-[var(--velum-ink-muted)]">
                                {deck.slides.length}
                              </td>
                              <td className="px-4 py-3 text-[12px] font-mono text-[var(--velum-ink-muted)] truncate max-w-[240px]">
                                /room/{deck.reviewRoom.roomId}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center justify-end gap-1.5">
                                  <Button
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => handleCopyUrl(roomUrl, `room_${scene.id}`)}
                                  >
                                    {copiedId === `room_${scene.id}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                    <span>Copy room</span>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => handleCopyUrl(liveUrl, `live_${scene.id}`)}
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>Live Q&amp;A</span>
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    size="xs"
                                    onClick={() => router.navigate('editor', { subApp: 'deck', sceneId: scene.id })}
                                  >
                                    <Play className="w-3 h-3" />
                                    <span>Open</span>
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {activeTab === 'archive' && (
              <section className="space-y-4">
                {archivedDecks.length === 0 ? (
                  <EmptyState
                    icon={<Archive className="w-5 h-5" />}
                    title="Archive and trash are empty"
                    description="Archived or deleted decks appear here so you can restore them anytime."
                    actionLabel="Back to all decks"
                    onAction={() => router.navigate('app-deck', { resourceId: 'files' })}
                  />
                ) : (
                  <div className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] divide-y divide-[var(--velum-border)]">
                    {archivedDecks.map((scene) => (
                      <div key={scene.id} className="px-4 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-medium text-[var(--velum-ink)] truncate">
                            {scene.title}
                          </div>
                          <div className="text-[12px] text-[var(--velum-ink-muted)]">
                            {scene.isTrashed ? 'In Trash' : 'Archived'} · {formatRelative(scene.updatedAt)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            variant="secondary"
                            size="xs"
                            onClick={() => {
                              if (scene.isTrashed) actions.onTrashScene(scene.id, true);
                              else actions.onArchiveScene(scene.id, true);
                              emitCalqueToast({ title: 'Deck restored', description: scene.title, tone: 'success' });
                            }}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => setDeleteTarget(scene)}
                            className="text-[var(--velum-danger)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </main>
      </div>

      {/* Template Slide Preview Dialog */}
      <Dialog
        open={Boolean(activePreviewTemplate)}
        onOpenChange={(o) => {
          if (!o) setPreviewTemplateId(null);
        }}
      >
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>{activePreviewTemplate?.label.replace(' (Default)', '')}</DialogTitle>
            <DialogDescription>{activePreviewTemplate?.description}</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            {activePreviewTemplate && (
              <>
                <div className="rounded-[10px] overflow-hidden border border-[var(--velum-border)] shadow-[var(--shadow-l1)]">
                  <DeckScaledSlideThumb
                    slide={activePreviewTemplate.state.slides[previewSlideIdx] || activePreviewTemplate.state.slides[0]}
                    canvasWidth={activePreviewTemplate.state.canvasWidth}
                    canvasHeight={activePreviewTemplate.state.canvasHeight}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] text-[var(--velum-ink-muted)] tabular-nums">
                    Slide {previewSlideIdx + 1} / {activePreviewTemplate.state.slides.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="xs"
                      disabled={previewSlideIdx <= 0}
                      onClick={() => setPreviewSlideIdx((i) => Math.max(0, i - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="secondary"
                      size="xs"
                      disabled={previewSlideIdx >= activePreviewTemplate.state.slides.length - 1}
                      onClick={() =>
                        setPreviewSlideIdx((i) =>
                          Math.min(activePreviewTemplate.state.slides.length - 1, i + 1)
                        )
                      }
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            )}
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" size="sm" onClick={() => setPreviewTemplateId(null)}>
              Close
            </Button>
            {activePreviewTemplate && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const tpl = activePreviewTemplate;
                  setPreviewTemplateId(null);
                  if (tpl.isCustom || tpl.isCollection) {
                    onCreateDeckFromState(tpl.label, JSON.parse(JSON.stringify(tpl.state)));
                  } else {
                    handleCreateFromTemplate(tpl.id, tpl.label);
                  }
                }}
              >
                Use template
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Save as Reusable Template Dialog */}
      <Dialog open={Boolean(saveTplTarget)} onOpenChange={(o) => { if (!o) setSaveTplTarget(null); }}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Save as reusable template</DialogTitle>
            <DialogDescription>
              Keep this deck&apos;s slides, theme, and layout inside your Templates tab.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCustomTemplateSubmit}>
            <DialogBody className="space-y-3">
              <Field label="Template name" required>
                <Input
                  autoFocus
                  value={saveTplName}
                  onChange={(e) => setSaveTplName(e.target.value)}
                />
              </Field>
              <Field label="Category">
                <Input
                  value={saveTplCat}
                  onChange={(e) => setSaveTplCat(e.target.value)}
                  placeholder="Custom, Sales, Strategy…"
                />
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" size="sm" onClick={() => setSaveTplTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Save template
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename Dialog */}
      <Dialog open={Boolean(renameTarget)} onOpenChange={(o) => { if (!o) setRenameTarget(null); }}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Rename deck</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRenameSubmit}>
            <DialogBody>
              <Field label="Deck title" required>
                <Input
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                />
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" size="sm" onClick={() => setRenameTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>
              {activeTab === 'archive' ? 'Delete deck permanently?' : 'Move deck to Trash?'}
            </DialogTitle>
            <DialogDescription>
              {activeTab === 'archive'
                ? 'This cannot be undone.'
                : `You can restore "${deleteTarget?.title || 'this deck'}" anytime from Archive & trash.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirmDelete}>
              {activeTab === 'archive' ? 'Delete permanently' : 'Move to Trash'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Re-export sync helper unused check safe guard
export { syncDeckToPreviewElements };
