import React, { useState, useEffect } from 'react';
import {
  CanvasGridStyle,
  ExcalidrawElement,
  SceneDocument,
  SubAppId,
  WorkspaceFolder,
  LibraryComponent,
  WorkspaceMember,
} from '../types/excalidraw';
import {
  SUB_APP_DEFINITIONS,
  SUB_APP_ORDER,
  resolveSceneSubApp,
} from '../utils/subAppEngine';
import { VelumTemplateId } from '../data/seedWorkspace';
import {
  CANVAS_TEMPLATES,
  CanvasTemplateCategory,
  CanvasTemplateDefinition,
  CanvasTemplateFilterCategory,
  CanvasTemplateId,
  TemplateStartVariant,
} from '../utils/canvasTemplates';
import { TemplateStudioView } from './TemplateStudioView';
import { SceneThumbnailSVG } from './SceneThumbnailSVG';
import { VelumSelect } from './VelumSelect';
import {
  IconFolder,
  IconFolderPlus,
  IconFolderMove,
  IconPlus,
  IconSearch,
  IconStar,
  IconTrash,
  IconRotateCcw,
  IconGridView,
  IconListView,
  IconLibrary,
  IconChevronRight,
  IconUsers,
  IconTerminal,
  IconShield,
  IconKey,
  IconCopy,
  IconCheck,
  IconUserPlus,
  IconSignIn,
  IconSignOut,
  IconCloud,
  IconClose,
  IconArrowRight,
  IconPen,
  IconFlowGraph,
  VelumLoader,
} from './icons/VelumIcons';
import {
  EmptyWorkspaceIllustration,
  EmptyTrashIllustration,
  EmptySearchIllustration,
} from './illustrations/VelumIllustrations';
import { VelumButton, VelumDraftingPlate } from './ui/VelumPrimitives';

import {
  searchScenesDeep,
  sortWorkspaceScenes,
  WorkspaceSortMode,
  DeepSceneSearchHit,
} from '../utils/usabilityEngine';
import { LocalVaultPanel } from './LocalVaultPanel';
import {
  parseExcalidrawLibJSON,
  serializeToExcalidrawLibJSON,
} from '../utils/excalidrawLib';
function formatCompactTime(val?: string): string {
  if (!val) return 'Just now';
  return val
    .replace(/(\d+)\s*mins?\s*ago/i, '$1m ago')
    .replace(/(\d+)\s*hours?\s*ago/i, '$1h ago')
    .replace(/(\d+)\s*days?\s*ago/i, '$1d ago')
    .replace(/(\d+)\s*seconds?\s*ago/i, '$1s ago');
}

interface WorkspaceUserInfo {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}

const FOLDER_COLOR_PALETTE = ['#1b43c6', '#0e7750', '#b86a12', '#6d28d9', '#d63b22'];

interface WorkspaceDashboardProps {
  scenes: SceneDocument[];
  folders: WorkspaceFolder[];
  libraries: LibraryComponent[];
  members: WorkspaceMember[];
  policies: { ssoEnabled: boolean; domainCaptureEnabled: boolean; verifiedDomain: string };
  folderContexts?: Record<string, string>;
  quarantinedCount?: number;
  activeSceneId: string;
  theme: 'light' | 'dark';
  user: WorkspaceUserInfo | null;
  cloudLoading?: boolean;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenScene: (sceneId: string, focusElementId?: string) => void;
  onLaunchSubApp?: (app: SubAppId) => void;
  onCreateSubAppScene?: (app: SubAppId) => void;
  initialAppFilter?: 'all' | SubAppId;
  onChangeAppFilter?: (filter: 'all' | SubAppId) => void;
  onOpenProductLanding?: (app: SubAppId) => void;
  onCreateScene: (title: string, folderId: string, template?: VelumTemplateId) => void;
  onOpenNewCanvasModal?: (folderId?: string, initialCategory?: CanvasTemplateFilterCategory) => void;
  customTemplates: CanvasTemplateDefinition[];
  onCreateCanvasFromTemplate: (options: {
    templateId: CanvasTemplateId;
    title: string;
    folderId: string | null;
    variant: TemplateStartVariant;
  }) => void;
  onCreateFromMermaid: (options: {
    title: string;
    folderId: string | null;
    elements: ExcalidrawElement[];
  }) => void;
  onSaveCustomTemplate: (input: {
    title: string;
    category: Exclude<CanvasTemplateCategory, 'blank' | 'custom'>;
    subcategory: string;
    description: string;
    gridStyle: CanvasGridStyle;
    elements: ExcalidrawElement[];
  }) => CanvasTemplateDefinition | null;
  onDeleteCustomTemplate: (templateId: string) => void;
  onRenameScene: (sceneId: string, title: string) => void;
  onDuplicateScene: (sceneId: string) => void;
  onMoveSceneToFolder: (sceneId: string, folderId: string) => void;
  onCreateFolder: (name: string, parentId: string | null) => void;
  onRenameFolder: (folderId: string, name: string, color?: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onToggleFavorite: (sceneId: string) => void;
  onTrashScene: (sceneId: string, restore?: boolean) => void;
  onDeletePermanent: (sceneId: string) => void;
  onInsertLibraryToNewScene: (lib: LibraryComponent, target?: 'active' | 'new') => void;
  onImportLibraries?: (imported: LibraryComponent[]) => void;
  onUpdateFolderContext?: (folderId: string, contextText: string) => void;
  onDownloadFullVaultBackup?: () => void;
  onImportFullVaultBackup?: (file: File) => void;
  onInviteMember: (email: string, role: WorkspaceMember['role']) => void;
  onUpdateMemberRole: (memberId: string, role: WorkspaceMember['role']) => void;
  onUpdatePolicies: (patch: { ssoEnabled?: boolean; domainCaptureEnabled?: boolean }) => void;
}

const TEMPLATE_OPTIONS: { id: VelumTemplateId; label: string; sector: string; description: string }[] = [
  { id: 'architecture', label: 'System Architecture', sector: 'Engineering', description: 'Edge, gateway, sync cluster & store' },
  { id: 'wireframe', label: 'Product Interface Blueprint', sector: 'Product & UI', description: 'Navigation, KPI row & interface layout' },
  { id: 'journey', label: 'User & System Flow', sector: 'Product & Systems', description: '4-stage spatial flow & decision notes' },
  { id: 'sprint', label: 'Architecture Review & Decisions', sector: 'Technical Planning', description: 'Now, Next & Review columns with votes' },
  { id: 'blank', label: 'Blank Vellum Sheet', sector: 'Universal', description: 'Clean infinite drafting canvas' },
];

export function WorkspaceDashboard({
  scenes,
  folders,
  libraries,
  members,
  policies,
  folderContexts = {},
  quarantinedCount = 0,
  activeSceneId,
  theme,
  user,
  cloudLoading = false,
  onSignInGoogle,
  onSignOut,
  onOpenScene,
  onLaunchSubApp,
  onCreateSubAppScene,
  initialAppFilter = 'all',
  onChangeAppFilter,
  onOpenProductLanding,
  onCreateScene,
  onOpenNewCanvasModal,
  customTemplates,
  onCreateCanvasFromTemplate,
  onCreateFromMermaid,
  onSaveCustomTemplate,
  onDeleteCustomTemplate,
  onRenameScene,
  onDuplicateScene,
  onMoveSceneToFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onToggleFavorite,
  onTrashScene,
  onDeletePermanent,
  onInsertLibraryToNewScene,
  onImportLibraries,
  onUpdateFolderContext,
  onDownloadFullVaultBackup,
  onImportFullVaultBackup,
  onInviteMember,
  onUpdateMemberRole,
  onUpdatePolicies,
}: WorkspaceDashboardProps) {
  const [selectedNav, setSelectedNav] = useState<
    'all' | 'favorites' | 'templates' | 'libraries' | 'vault' | 'teams' | 'trash' | string
  >('all');
  const [appFilter, setAppFilter] = useState<'all' | SubAppId>(initialAppFilter);

  useEffect(() => {
    setAppFilter(initialAppFilter);
  }, [initialAppFilter]);

  const handleSelectAppFilter = (next: 'all' | SubAppId) => {
    setAppFilter(next);
    onChangeAppFilter?.(next);
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<WorkspaceSortMode>('recent');
  const [viewLayout, setViewLayout] = useState<'grid' | 'list'>('grid');
  const [showNewFolderForm, setShowNewFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderParent, setNewFolderParent] = useState<string>('');
  const [folderError, setFolderError] = useState('');

  const [selectedSceneIds, setSelectedSceneIds] = useState<Set<string>>(() => new Set());
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [draggedSceneIds, setDraggedSceneIds] = useState<string[]>([]);
  const [dropTargetNavId, setDropTargetNavId] = useState<string | null>(null);
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [editingSceneTitle, setEditingSceneTitle] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');
  const [bulkMoveOpen, setBulkMoveOpen] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceMember['role']>('Editor');
  const [inviteNotice, setInviteNotice] = useState('');
  const [libNotice, setLibNotice] = useState('');
  const [editingContextOpen, setEditingContextOpen] = useState(false);
  const [contextDraft, setContextDraft] = useState('');

  const [showWorkspacePalette, setShowWorkspacePalette] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [moveMenuSceneId, setMoveMenuSceneId] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowWorkspacePalette((v) => !v);
      } else if (e.key === 'Escape') {
        setShowWorkspacePalette(false);
        setShowNewFolderForm(false);
        setMoveMenuSceneId(null);
        setBulkMoveOpen(false);
        setEditingSceneId(null);
        setEditingFolderId(null);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('[data-move-folder-menu]')) {
        setMoveMenuSceneId(null);
        setBulkMoveOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, []);

  const navFilteredScenes = scenes.filter((scene) => {
    if (selectedNav === 'trash') {
      return Boolean(scene.isTrashed);
    }
    if (scene.isTrashed) return false;
    if (selectedNav === 'favorites' && !scene.isFavorite) return false;
    if (
      selectedNav !== 'all' &&
      selectedNav !== 'favorites' &&
      selectedNav !== 'templates' &&
      selectedNav !== 'libraries' &&
      selectedNav !== 'vault' &&
      selectedNav !== 'teams' &&
      scene.folderId !== selectedNav
    ) {
      const childFolderIds = folders.filter((f) => f.parentId === selectedNav).map((f) => f.id);
      if (!childFolderIds.includes(scene.folderId)) return false;
    }
    if (appFilter !== 'all' && resolveSceneSubApp(scene) !== appFilter) {
      return false;
    }
    return true;
  });

  const deepSearchHits: DeepSceneSearchHit[] = searchScenesDeep(navFilteredScenes, searchQuery);
  const hitBySceneId = new Map<string, DeepSceneSearchHit>();
  deepSearchHits.forEach((h) => hitBySceneId.set(h.scene.id, h));
  const filteredScenes = sortWorkspaceScenes(
    deepSearchHits.map((h) => h.scene),
    sortMode
  );

  const activeSceneDoc = scenes.find((s) => s.id === activeSceneId && !s.isTrashed);
  const activeSceneTitle = activeSceneDoc?.title || 'Active Board';

  const resolveCurrentFolderId = (): string => {
    if (
      selectedNav !== 'all' &&
      selectedNav !== 'favorites' &&
      selectedNav !== 'templates' &&
      selectedNav !== 'libraries' &&
      selectedNav !== 'vault' &&
      selectedNav !== 'teams' &&
      selectedNav !== 'trash'
    ) {
      return selectedNav;
    }
    return folders[0]?.id || 'folder_arch';
  };

  const handleInstantBlankScene = () => {
    const stamp = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    onCreateScene(`Untitled Sheet · ${stamp}`, resolveCurrentFolderId(), 'blank');
  };

  const triggerNewCanvasModal = (initialCategory: CanvasTemplateFilterCategory = 'all') => {
    if (onOpenNewCanvasModal) {
      onOpenNewCanvasModal(resolveCurrentFolderId(), initialCategory);
    } else {
      handleInstantBlankScene();
    }
  };

  const toggleSceneSelection = (sceneId: string) => {
    setSelectedSceneIds((prev) => {
      const next = new Set(prev);
      if (next.has(sceneId)) next.delete(sceneId);
      else next.add(sceneId);
      return next;
    });
  };

  const handleSceneDragStart = (e: React.DragEvent, sceneId: string) => {
    if (editingSceneId === sceneId) {
      e.preventDefault();
      return;
    }
    const ids =
      selectedSceneIds.has(sceneId) && selectedSceneIds.size > 0
        ? Array.from(selectedSceneIds)
        : [sceneId];
    setDraggedSceneIds(ids);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('application/velum-scenes', JSON.stringify(ids));
      e.dataTransfer.setData('text/plain', ids.join(','));
    } catch {
      // ignore synthetic drag data errors
    }
  };

  const extractDroppedSceneIds = (e: React.DragEvent): string[] => {
    try {
      const raw = e.dataTransfer.getData('application/velum-scenes');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore parse fallback
    }
    return draggedSceneIds;
  };

  const handleDropOnTarget = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    setDropTargetNavId(null);
    const ids = extractDroppedSceneIds(e);
    setDraggedSceneIds([]);
    if (ids.length === 0) return;

    if (targetId === 'favorites') {
      ids.forEach((id) => {
        const sc = scenes.find((s) => s.id === id);
        if (sc && !sc.isFavorite) onToggleFavorite(id);
      });
    } else if (targetId === 'trash') {
      ids.forEach((id) => onTrashScene(id, false));
      setSelectedSceneIds(new Set());
    } else if (folders.some((f) => f.id === targetId)) {
      ids.forEach((id) => onMoveSceneToFolder(id, targetId));
    }
  };

  const commitInlineSceneRename = (sceneId: string) => {
    const trimmed = editingSceneTitle.trim();
    if (trimmed) {
      onRenameScene(sceneId, trimmed);
    }
    setEditingSceneId(null);
  };

  const commitInlineFolderRename = (folderId: string) => {
    const trimmed = editingFolderName.trim();
    if (trimmed) {
      onRenameFolder(folderId, trimmed);
    }
    setEditingFolderId(null);
  };

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) {
      setFolderError('Collection name is required.');
      return;
    }
    onCreateFolder(newFolderName.trim(), newFolderParent || null);
    setNewFolderName('');
    setNewFolderParent('');
    setFolderError('');
    setShowNewFolderForm(false);
  };

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      setInviteNotice('Please enter a valid work email address.');
      return;
    }
    onInviteMember(inviteEmail.trim(), inviteRole);
    setInviteNotice(`Invitation queued for ${inviteEmail.trim()} as ${inviteRole}.`);
    setInviteEmail('');
  };

  const topFolders = folders.filter((f) => !f.parentId);
  const activeSelectedFolder = folders.find((f) => f.id === selectedNav) || null;
  const currentFolderName =
    activeSelectedFolder?.name ||
    (selectedNav === 'favorites'
      ? 'Starred Scenes'
      : selectedNav === 'templates'
      ? 'Template Studio'
      : selectedNav === 'vault'
      ? 'Local Vault'
      : selectedNav === 'trash'
      ? 'Trash'
      : 'All Studio Scenes');

  return (
    <div className="min-h-[calc(100dvh-64px)] velum-vellum-field text-[var(--velum-ink)] flex flex-col md:flex-row transition-colors">
      {/* Mobile Compact Sidebar Toggle Bar */}
      <div className="md:hidden bg-[var(--velum-surface)] border-b border-[var(--velum-border)] px-4 py-2.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          aria-expanded={mobileNavOpen}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--velum-ink)] cursor-pointer min-w-0 min-h-[36px]"
        >
          <span className="px-2.5 py-1 rounded-[7px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-semibold shrink-0">
            {mobileNavOpen ? 'Hide menu' : 'Sections'}
          </span>
          <span className="truncate text-[var(--velum-ink-secondary)]">{currentFolderName}</span>
        </button>
        <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)] shrink-0">
          {selectedNav === 'templates'
            ? `${CANVAS_TEMPLATES.length + customTemplates.length} templates`
            : `${filteredScenes.length} ${filteredScenes.length === 1 ? 'board' : 'boards'}`}
        </span>
      </div>

      {/* Left Studio Sidebar */}
      <aside
        className={`${
          mobileNavOpen ? 'flex' : 'hidden'
        } md:flex md:sticky md:top-16 md:h-[calc(100dvh-64px)] md:overflow-y-auto velum-thin-scroll w-full md:w-[244px] lg:w-[256px] bg-[var(--velum-surface)] border-b md:border-b-0 md:border-r border-[var(--velum-border)] p-4 flex-col justify-between shrink-0`}
      >
        <div className="space-y-5">
          {/* Workspace Identity */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-[10px] bg-[#0F172A] dark:bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-xs">
                {user ? user.displayName.slice(0, 1).toUpperCase() : 'V'}
              </div>
              <div className="min-w-0">
                <div className="font-display text-[13.5px] font-bold text-[var(--velum-ink)] truncate leading-tight">
                  {user ? `${user.displayName.split(' ')[0]}'s Space` : 'Velum Space'}
                </div>
                <div className="text-[11px] text-[var(--velum-ink-muted)] truncate">
                  {user ? 'Cloud synced' : 'Auto-saved'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => triggerNewCanvasModal('all')}
              className="w-8 h-8 rounded-[10px] bg-[#FF5A1F] hover:bg-[#E5480F] text-white flex items-center justify-center shadow-xs transition-colors shrink-0 cursor-pointer"
              aria-label="New canvas"
              title="Create new board"
            >
              <IconPlus size={15} />
            </button>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Workspace Sections" className="space-y-0.5 text-[13px] font-medium">
            {[
              {
                id: 'all',
                label: 'Home',
                icon: <IconGridView size={15} />,
                count: String(scenes.filter((s) => !s.isTrashed).length),
                acceptsDrop: false,
              },
              {
                id: 'favorites',
                label: 'Starred',
                icon: <IconStar size={15} />,
                count: String(scenes.filter((s) => !s.isTrashed && s.isFavorite).length),
                acceptsDrop: true,
              },
              {
                id: 'templates',
                label: 'Templates',
                icon: <IconFlowGraph size={15} />,
                count: String(CANVAS_TEMPLATES.length + customTemplates.length),
                acceptsDrop: false,
              },
              {
                id: 'libraries',
                label: 'Component Kits',
                icon: <IconLibrary size={15} />,
                count: String(libraries.length),
                acceptsDrop: false,
              },
              {
                id: 'vault',
                label: 'Backups',
                icon: <IconShield size={15} />,
                count: '',
                acceptsDrop: false,
              },
              ...(user
                ? [
                    {
                      id: 'teams',
                      label: 'Team',
                      icon: <IconUsers size={15} />,
                      count: String(members.length),
                      acceptsDrop: false,
                    },
                  ]
                : []),
              {
                id: 'trash',
                label: 'Trash',
                icon: <IconTrash size={15} />,
                count: String(scenes.filter((s) => s.isTrashed).length),
                acceptsDrop: true,
              },
            ].map((item) => {
              const isDropTarget = item.acceptsDrop && dropTargetNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`workspace-nav-${item.id}`}
                  onClick={() => {
                    setSelectedNav(item.id);
                    setMobileNavOpen(false);
                  }}
                  onDragOver={(e) => {
                    if (!item.acceptsDrop) return;
                    e.preventDefault();
                    if (dropTargetNavId !== item.id) setDropTargetNavId(item.id);
                  }}
                  onDragLeave={() => {
                    if (dropTargetNavId === item.id) setDropTargetNavId(null);
                  }}
                  onDrop={(e) => item.acceptsDrop && handleDropOnTarget(e, item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-[11px] transition-all cursor-pointer ${
                    isDropTarget
                      ? 'bg-[var(--velum-accent-soft)] ring-2 ring-[var(--velum-accent)] text-[var(--velum-accent)] font-semibold'
                      : selectedNav === item.id
                      ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-semibold'
                      : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={selectedNav === item.id ? 'text-[var(--velum-ink)]' : 'text-[var(--velum-ink-muted)]'}>
                      {item.icon}
                    </span>
                    {item.label}
                  </span>
                  {item.count && (
                    <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Collections & Nested Sub-folders */}
          <div className="pt-3 border-t border-[var(--velum-border)]">
            <div className="flex items-center justify-between px-1 mb-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--velum-ink-muted)]">
                Collections
              </span>
              <button
                type="button"
                onClick={() => setShowNewFolderForm((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
              >
                <IconFolderPlus size={14} />
                New
              </button>
            </div>

            {showNewFolderForm && (
              <form
                onSubmit={handleCreateFolderSubmit}
                className="mb-3 p-2.5 rounded-[10px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] space-y-2"
              >
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Collection name..."
                  className="w-full px-2.5 py-1.5 text-xs rounded-[7px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] focus:outline-none focus:border-[var(--velum-accent)]"
                />
                <VelumSelect
                  compact
                  ariaLabel="Parent collection"
                  value={newFolderParent}
                  onChange={setNewFolderParent}
                  options={[
                    { value: '', label: 'Top-level collection' },
                    ...topFolders.map((f) => ({
                      value: f.id,
                      label: `Inside: ${f.name}`,
                    })),
                  ]}
                />
                {folderError && <p className="text-[11px] text-[var(--velum-danger)]">{folderError}</p>}
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowNewFolderForm(false)}
                    className="px-2 py-1 text-[11px] text-[var(--velum-ink-muted)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <VelumButton type="submit" variant="primary" size="xs">
                    Create
                  </VelumButton>
                </div>
              </form>
            )}

            <div className="space-y-0.5 text-xs">
              {topFolders.map((folder) => {
                const subFolders = folders.filter((sf) => sf.parentId === folder.id);
                const count = scenes.filter(
                  (s) =>
                    !s.isTrashed &&
                    (s.folderId === folder.id || subFolders.some((sf) => sf.id === s.folderId))
                ).length;
                const isDropFolder = dropTargetNavId === folder.id;

                return (
                  <div key={folder.id}>
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dropTargetNavId !== folder.id) setDropTargetNavId(folder.id);
                      }}
                      onDragLeave={() => {
                        if (dropTargetNavId === folder.id) setDropTargetNavId(null);
                      }}
                      onDrop={(e) => handleDropOnTarget(e, folder.id)}
                      className={`group/folder flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-[8px] transition-all ${
                        isDropFolder
                          ? 'bg-[var(--velum-accent-soft)] ring-2 ring-[var(--velum-accent)] text-[var(--velum-accent)] font-semibold'
                          : selectedNav === folder.id
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {editingFolderId === folder.id ? (
                        <input
                          autoFocus
                          type="text"
                          value={editingFolderName}
                          onChange={(e) => setEditingFolderName(e.target.value)}
                          onBlur={() => commitInlineFolderRename(folder.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitInlineFolderRename(folder.id);
                            if (e.key === 'Escape') setEditingFolderId(null);
                          }}
                          className="flex-1 min-w-0 px-1.5 py-0.5 rounded-[5px] bg-[var(--velum-surface)] border border-[var(--velum-accent)] text-xs text-[var(--velum-ink)] focus:outline-none"
                        />
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setSelectedNav(folder.id)}
                            onDoubleClick={() => {
                              setEditingFolderId(folder.id);
                              setEditingFolderName(folder.name);
                            }}
                            className="flex items-center gap-2 truncate flex-1 text-left cursor-pointer"
                          >
                            <IconFolder
                              size={15}
                              filled={selectedNav === folder.id}
                              style={{ color: folder.color }}
                            />
                            <span className="truncate">{folder.name}</span>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <div className="hidden group-hover/folder:flex items-center gap-0.5">
                              <button
                                type="button"
                                title="Cycle collection color"
                                aria-label={`Cycle color for ${folder.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const idx = FOLDER_COLOR_PALETTE.indexOf(folder.color);
                                  const nextColor = FOLDER_COLOR_PALETTE[(idx + 1) % FOLDER_COLOR_PALETTE.length];
                                  onRenameFolder(folder.id, folder.name, nextColor);
                                }}
                                className="w-4 h-4 rounded-full border border-[var(--velum-border-strong)] cursor-pointer hover:scale-110 transition-transform"
                                style={{ backgroundColor: folder.color }}
                              />
                              <button
                                type="button"
                                title="Rename collection"
                                aria-label={`Rename ${folder.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingFolderId(folder.id);
                                  setEditingFolderName(folder.name);
                                }}
                                className="w-5 h-5 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface)] cursor-pointer"
                              >
                                <IconPen size={11} />
                              </button>
                              {folders.length > 1 && (
                                <button
                                  type="button"
                                  title="Delete collection"
                                  aria-label={`Delete ${folder.name}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (selectedNav === folder.id) setSelectedNav('all');
                                    onDeleteFolder(folder.id);
                                  }}
                                  className="w-5 h-5 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] cursor-pointer"
                                >
                                  <IconClose size={11} />
                                </button>
                              )}
                            </div>
                            <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
                              {count}
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    {subFolders.map((sf) => {
                      const sfCount = scenes.filter((s) => !s.isTrashed && s.folderId === sf.id).length;
                      const isSubDrop = dropTargetNavId === sf.id;
                      return (
                        <button
                          key={sf.id}
                          type="button"
                          onClick={() => setSelectedNav(sf.id)}
                          onDoubleClick={() => {
                            setEditingFolderId(sf.id);
                            setEditingFolderName(sf.name);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dropTargetNavId !== sf.id) setDropTargetNavId(sf.id);
                          }}
                          onDragLeave={() => {
                            if (dropTargetNavId === sf.id) setDropTargetNavId(null);
                          }}
                          onDrop={(e) => handleDropOnTarget(e, sf.id)}
                          className={`w-full flex items-center justify-between pl-6 pr-2.5 py-1.5 rounded-[8px] text-[11px] transition-all cursor-pointer ${
                            isSubDrop
                              ? 'bg-[var(--velum-accent-soft)] ring-2 ring-[var(--velum-accent)] text-[var(--velum-accent)] font-semibold'
                              : selectedNav === sf.id
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <IconChevronRight size={12} className="opacity-50" />
                            <IconFolder size={13} style={{ color: sf.color }} />
                            <span className="truncate">{sf.name}</span>
                          </span>
                          <span className="font-mono-tabular">{sfCount}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Cloud Auth Panel */}
        <div className="mt-8 pt-4 border-t border-[var(--velum-border)]">
          {user ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full border border-[var(--velum-border-strong)]"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[var(--velum-accent)] text-white text-xs font-bold flex items-center justify-center">
                    {user.displayName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate">{user.displayName}</div>
                  <div className="text-[11px] text-[var(--velum-pine)] flex items-center gap-1">
                    <IconCloud size={12} /> Cloud Synced
                  </div>
                </div>
              </div>
              <VelumButton variant="secondary" size="sm" onClick={() => void onSignOut()} className="w-full">
                <IconSignOut size={14} />
                Sign out
              </VelumButton>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-[11px] text-[var(--velum-ink-muted)] leading-relaxed">
                Sign in with Google to sync scenes, collections, version snapshots, and shared links across devices.
              </p>
              <VelumButton variant="primary" size="sm" onClick={() => void onSignInGoogle()} className="w-full">
                <IconSignIn size={14} />
                Sign in with Google
              </VelumButton>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main
        className={
          selectedNav === 'templates'
            ? 'flex-1 min-w-0 h-[calc(100dvh-120px)] md:h-[calc(100dvh-64px)] overflow-hidden bg-[var(--velum-surface)]'
            : 'flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full min-w-0'
        }
      >
        {selectedNav === 'templates' ? (
          <TemplateStudioView
            surface="embedded"
            theme={theme}
            folders={folders}
            defaultFolderId={folders[0]?.id || null}
            initialCategory="all"
            initialMode="create"
            canInsertIntoActive={false}
            activeSceneTitle={activeSceneDoc?.title}
            activeSceneElements={activeSceneDoc?.elements}
            activeSceneGridStyle={activeSceneDoc?.appState?.gridStyle}
            customTemplates={customTemplates}
            onSaveCustomTemplate={onSaveCustomTemplate}
            onDeleteCustomTemplate={onDeleteCustomTemplate}
            onCreateCanvas={onCreateCanvasFromTemplate}
            onCreateFromMermaid={onCreateFromMermaid}
          />
        ) : selectedNav === 'libraries' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-[-0.02em]">Component Kits</h1>
                <p className="text-xs text-[var(--velum-ink-secondary)] mt-1">
                  Reusable technical blocks &amp; open .excalidrawlib packs. Insert any kit directly onto your active board or via / slash menu.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <label className="h-8 px-3 rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] text-xs font-semibold text-[var(--velum-ink)] inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                  Import .excalidrawlib
                  <input
                    type="file"
                    accept=".excalidrawlib,.json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        const imported = parseExcalidrawLibJSON(String(reader.result || ''));
                        if (imported.length > 0 && onImportLibraries) {
                          onImportLibraries(imported);
                          setLibNotice(`Imported ${imported.length} reusable component kit${imported.length === 1 ? '' : 's'} from ${file.name}.`);
                        } else {
                          setLibNotice(`No valid library items found in ${file.name}.`);
                        }
                      };
                      reader.readAsText(file);
                      e.target.value = '';
                    }}
                  />
                </label>
                <VelumButton
                  variant="secondary"
                  size="xs"
                  onClick={() => {
                    const json = serializeToExcalidrawLibJSON(libraries);
                    const blob = new Blob([json], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `velum_kits_${new Date().toISOString().slice(0, 10)}.excalidrawlib`;
                    a.click();
                    URL.revokeObjectURL(url);
                    setLibNotice(`Exported ${libraries.length} kits as standard .excalidrawlib v2 file.`);
                  }}
                >
                  Export .excalidrawlib
                </VelumButton>
              </div>
            </div>

            {libNotice && (
              <div className="px-4 py-2.5 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-xs text-[var(--velum-pine)] flex items-center justify-between gap-2">
                <span>{libNotice}</span>
                <button
                  type="button"
                  onClick={() => setLibNotice('')}
                  className="text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {libraries.map((lib) => (
                <VelumDraftingPlate
                  key={lib.id}
                  interactive
                  variant="satin"
                  className="overflow-hidden flex flex-col"
                >
                  <div className="h-40 border-b border-[var(--velum-border)] p-2 velum-paper-vellum">
                    <SceneThumbnailSVG elements={lib.elements} backgroundColor="transparent" theme={theme} />
                  </div>
                  <div className="p-4 flex flex-col gap-3">
                    <div className="min-w-0">
                      <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[var(--velum-accent)] mb-0.5">
                        {lib.category} · {lib.elements.length} shapes
                      </div>
                      <h3 className="text-sm font-semibold truncate">{lib.name}</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <VelumButton
                        variant="primary"
                        size="xs"
                        className="flex-1 min-w-0"
                        onClick={() => onInsertLibraryToNewScene(lib, 'active')}
                      >
                        <span className="truncate">Into {activeSceneTitle}</span>
                        <IconArrowRight size={12} className="shrink-0" />
                      </VelumButton>
                      <VelumButton
                        variant="secondary"
                        size="xs"
                        className="shrink-0"
                        onClick={() => onInsertLibraryToNewScene(lib, 'new')}
                      >
                        New board
                      </VelumButton>
                    </div>
                  </div>
                </VelumDraftingPlate>
              ))}
            </div>
          </div>
        ) : selectedNav === 'vault' ? (
          <LocalVaultPanel
            scenes={scenes}
            quarantinedCount={quarantinedCount}
            onOpenScene={(id) => onOpenScene(id)}
            onDownloadFullVaultBackup={() => onDownloadFullVaultBackup?.()}
            onImportFullVaultBackup={(file) => onImportFullVaultBackup?.(file)}
          />
        ) : selectedNav === 'teams' && user ? (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-[-0.02em]">Cloud Workspace Members</h1>
              <p className="text-xs text-[var(--velum-ink-secondary)] mt-1">
                Manage collaborators synced with your signed-in Firebase workspace.
              </p>
            </div>

            <form
              onSubmit={handleInviteSubmit}
              className="p-5 rounded-[14px] bg-[var(--velum-surface)] border border-[var(--velum-border)] flex flex-wrap items-center gap-3"
            >
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@company.com"
                className="flex-1 min-w-[220px] h-9 px-3 text-xs rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-bg)] focus:outline-none focus:border-[var(--velum-accent)]"
              />
              <VelumSelect
                ariaLabel="Invite member role"
                value={inviteRole}
                onChange={(v) => setInviteRole(v as WorkspaceMember['role'])}
                className="min-w-[175px]"
                options={[
                  { value: 'Admin', label: 'Admin' },
                  { value: 'Editor', label: 'Editor' },
                  { value: 'Viewer', label: 'Viewer' },
                ]}
              />
              <VelumButton type="submit" variant="primary" size="md">
                <IconUserPlus size={14} />
                Add Member
              </VelumButton>
              {inviteNotice && <div className="w-full text-xs text-[var(--velum-pine)]">{inviteNotice}</div>}
            </form>

            <div className="rounded-[14px] bg-[var(--velum-surface)] border border-[var(--velum-border)] overflow-x-auto velum-thin-scroll">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border)] text-[var(--velum-ink-muted)]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Member</th>
                    <th className="py-3 px-4 font-semibold">Role</th>
                    <th className="py-3 px-4 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--velum-border)]">
                  {members.map((m) => (
                    <tr key={m.id} className="hover:bg-[var(--velum-surface-muted)]/50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            style={{ backgroundColor: m.avatarColor }}
                            className="w-7 h-7 rounded-full text-white font-bold flex items-center justify-center shrink-0"
                          >
                            {m.name.slice(0, 1).toUpperCase()}
                          </span>
                          <div>
                            <div className="font-semibold">{m.name}</div>
                            <div className="text-[11px] text-[var(--velum-ink-muted)]">{m.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {m.role === 'Owner' ? (
                          <span className="font-semibold text-[var(--velum-accent)]">Owner</span>
                        ) : (
                          <VelumSelect
                            compact
                            ariaLabel={`Role for ${m.name}`}
                            value={m.role}
                            onChange={(v) => onUpdateMemberRole(m.id, v as WorkspaceMember['role'])}
                            className="w-40"
                            options={[
                              { value: 'Admin', label: 'Admin' },
                              { value: 'Editor', label: 'Editor' },
                              { value: 'Viewer', label: 'Viewer' },
                            ]}
                          />
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-[var(--velum-ink-secondary)]">
                        {m.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* SCENES BENTO DASHBOARD VIEW */
          <div className="space-y-6 max-w-[1160px] mx-auto">
            {/* Clean Greeting & Single Primary CTA */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                {selectedNav === 'all' ? (
                  <>
                    <div className="inline-flex items-center px-3.5 py-1 rounded-[14px] bg-[#DCEEFF] dark:bg-blue-500/20">
                      <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-[-0.025em] text-[#1D4ED8] dark:text-blue-300 leading-tight">
                        Welcome back{user?.displayName ? `, ${user.displayName.split(' ')[0]}` : ''}!
                      </h1>
                    </div>
                    <p className="text-[15px] text-[var(--velum-ink-secondary)] font-medium mt-2">
                      Pick up a recent board or start fresh in Sketch, Workshop, or Architect.
                    </p>
                  </>
                ) : (
                  <>
                    <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-[var(--velum-ink)]">
                      {currentFolderName}
                    </h1>
                    <p className="text-xs text-[var(--velum-ink-muted)] mt-1">
                      {filteredScenes.length} {filteredScenes.length === 1 ? 'board' : 'boards'}
                    </p>
                  </>
                )}
              </div>

              <button
                type="button"
                data-testid="instant-new-scene-btn"
                onClick={() => triggerNewCanvasModal('all')}
                className="h-10 px-4 rounded-[12px] bg-[#0F172A] hover:bg-[#1E293B] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] text-white text-[13px] font-semibold inline-flex items-center gap-2 shadow-[0_6px_18px_rgba(15,23,42,0.16)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <IconPlus size={15} />
                <span>New Board</span>
              </button>
            </div>

            {/* Stratify-Inspired Top Bento Row: Butter-Yellow Recently Opened + 3 Vibrant App Launch Tiles */}
            {selectedNav === 'all' && !searchQuery.trim() && (
              <section
                aria-label="Quick Start"
                data-testid="overview-subapp-launcher"
                className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
              >
                {/* Warm Butter-Yellow Recently Opened Card */}
                <div
                  data-testid="dashboard-recent-card"
                  className="lg:col-span-5 rounded-[22px] bg-[#FEF8DC] dark:bg-[#272213] border border-[#F2E09D] dark:border-[#493D1E] p-5 shadow-[0_8px_26px_rgba(245,158,11,0.08)] flex flex-col justify-between gap-3 transition-transform duration-200 lg:-rotate-[0.6deg] hover:rotate-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-[#78530A] dark:text-[#FDE68A] tracking-[-0.01em]">
                      Previously viewed boards
                    </span>
                    <span className="text-[11px] font-mono-tabular text-[#9A6F15] dark:text-[#FCD34D]/80">
                      {scenes.filter((s) => !s.isTrashed).length} total
                    </span>
                  </div>

                  <div className="space-y-2">
                    {scenes
                      .filter((s) => !s.isTrashed)
                      .slice(0, 3)
                      .map((recent) => {
                        const rApp = resolveSceneSubApp(recent);
                        const rColor =
                          rApp === 'sketch'
                            ? '#4F46E5'
                            : rApp === 'workshop'
                            ? '#FF5A1F'
                            : '#2563EB';
                        const RIcon =
                          rApp === 'sketch'
                            ? IconPen
                            : rApp === 'workshop'
                            ? IconUsers
                            : IconFlowGraph;
                        return (
                          <button
                            key={recent.id}
                            type="button"
                            onClick={() => onOpenScene(recent.id)}
                            className="w-full px-3 py-2 rounded-[12px] bg-white/75 dark:bg-black/25 hover:bg-white dark:hover:bg-black/40 border border-[#EFE0A8]/80 dark:border-amber-500/20 flex items-center justify-between gap-3 text-left transition-all cursor-pointer group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                style={{ backgroundColor: rColor }}
                                className="w-6 h-6 rounded-[7px] text-white flex items-center justify-center shrink-0 shadow-xs"
                              >
                                <RIcon size={12} />
                              </span>
                              <span className="text-[13px] font-semibold text-[#2E2208] dark:text-[#FEF3C7] truncate group-hover:text-[#0F172A] dark:group-hover:text-white">
                                {recent.title}
                              </span>
                            </div>
                            <span className="text-[11px] font-mono-tabular text-[#8A671A] dark:text-amber-200/70 shrink-0">
                              {formatCompactTime(recent.updatedAt)}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Crisp White 3-App Launch Bento Card */}
                <div className="lg:col-span-7 rounded-[22px] bg-[var(--velum-surface)] border border-[var(--velum-border)] p-5 shadow-[0_6px_24px_rgba(15,23,42,0.045)] flex flex-col justify-between gap-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-[14px] font-bold text-[var(--velum-ink)]">
                      Start in a Velum app
                    </h2>
                    <span className="text-[11.5px] text-[var(--velum-ink-muted)]">
                      3 focused studios · Auto-saved
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {SUB_APP_ORDER.map((appId) => {
                      const def = SUB_APP_DEFINITIONS[appId];
                      const boardCount = scenes.filter(
                        (s) => !s.isTrashed && resolveSceneSubApp(s) === appId
                      ).length;
                      const AppIcon =
                        appId === 'sketch'
                          ? IconPen
                          : appId === 'workshop'
                          ? IconUsers
                          : IconFlowGraph;
                      const brandBg =
                        appId === 'sketch'
                          ? 'bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-500/20 dark:text-indigo-300'
                          : appId === 'workshop'
                          ? 'bg-[#FFF1EB] text-[#FF5A1F] dark:bg-orange-500/20 dark:text-orange-300'
                          : 'bg-[#EAF2FF] text-[#2563EB] dark:bg-blue-500/20 dark:text-blue-300';
                      const brandBtn =
                        appId === 'sketch'
                          ? 'bg-[#4F46E5] hover:bg-[#4338CA]'
                          : appId === 'workshop'
                          ? 'bg-[#FF5A1F] hover:bg-[#E5480F]'
                          : 'bg-[#2563EB] hover:bg-[#1D4ED8]';

                      return (
                        <div
                          key={appId}
                          data-testid={`overview-app-card-${appId}`}
                          className="rounded-[16px] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] p-3.5 flex flex-col justify-between gap-3 transition-colors"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div
                                className={`w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0 ${brandBg}`}
                              >
                                <AppIcon size={17} />
                              </div>
                              <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
                                {boardCount}
                              </span>
                            </div>
                            <div>
                              <div className="font-display text-[14px] font-bold text-[var(--velum-ink)] leading-tight">
                                {def.name}
                              </div>
                              <div className="text-[11px] text-[var(--velum-ink-secondary)] mt-0.5 line-clamp-1">
                                {def.shortTagline}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              data-testid={`overview-launch-${appId}`}
                              onClick={() => {
                                if (onLaunchSubApp) {
                                  onLaunchSubApp(appId);
                                } else {
                                  const first = scenes.find(
                                    (s) => !s.isTrashed && resolveSceneSubApp(s) === appId
                                  );
                                  if (first) onOpenScene(first.id);
                                }
                              }}
                              className={`flex-1 h-7.5 px-2.5 rounded-[9px] text-white text-[11.5px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${brandBtn}`}
                            >
                              <span>Open</span>
                              <IconArrowRight size={11} />
                            </button>
                            <button
                              type="button"
                              data-testid={`overview-new-${appId}`}
                              aria-label={`New ${def.name} board`}
                              title={`Create new ${def.name} board`}
                              onClick={() => {
                                if (onCreateSubAppScene) {
                                  onCreateSubAppScene(appId);
                                } else {
                                  onCreateScene(
                                    def.defaultTitle,
                                    folders[0]?.id || 'folder_arch',
                                    appId === 'architect'
                                      ? 'architecture'
                                      : appId === 'workshop'
                                      ? 'sprint'
                                      : 'blank'
                                  );
                                }
                              }}
                              className="w-7.5 h-7.5 rounded-[9px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] hover:border-[var(--velum-ink)] text-[var(--velum-ink)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                            >
                              <IconPlus size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* Folder-Level Shared Notes Card */}
            {activeSelectedFolder && onUpdateFolderContext && (
              <div
                data-testid="folder-project-context-card"
                className="p-4 rounded-[18px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-[var(--velum-shadow-xs)] space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[var(--velum-ink)]">
                      Collection Notes · {activeSelectedFolder.name}
                    </div>
                    <p className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">
                      Shared conventions and legend notes synced across every board in this collection.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!editingContextOpen) {
                        setContextDraft(folderContexts[activeSelectedFolder.id] || '');
                        setEditingContextOpen(true);
                      } else {
                        setEditingContextOpen(false);
                      }
                    }}
                    className="text-xs font-semibold text-[var(--velum-accent)] hover:underline shrink-0 cursor-pointer"
                  >
                    {editingContextOpen ? 'Close' : folderContexts[activeSelectedFolder.id] ? 'Edit' : 'Add notes'}
                  </button>
                </div>

                {editingContextOpen ? (
                  <div className="space-y-2">
                    <textarea
                      aria-label="Folder project context"
                      rows={3}
                      value={contextDraft}
                      onChange={(e) => setContextDraft(e.target.value)}
                      placeholder="e.g., AuthService uses JWT; primary DB is PostgreSQL; Blue = Sync API, Orange = Async Queue."
                      className="w-full p-2.5 text-xs rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-bg)] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingContextOpen(false)}
                        className="px-2.5 py-1 text-xs text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <VelumButton
                        variant="primary"
                        size="xs"
                        onClick={() => {
                          onUpdateFolderContext(activeSelectedFolder.id, contextDraft.trim());
                          setEditingContextOpen(false);
                        }}
                      >
                        Save Notes
                      </VelumButton>
                    </div>
                  </div>
                ) : folderContexts[activeSelectedFolder.id] ? (
                  <div className="text-xs text-[var(--velum-ink-secondary)] whitespace-pre-wrap leading-relaxed pt-1 border-t border-[var(--velum-border)]">
                    {folderContexts[activeSelectedFolder.id]}
                  </div>
                ) : null}
              </div>
            )}

            {/* Unified Clean Search & App Filter Strip (Stratify Image 1 inspired) */}
            <div className="rounded-[18px] bg-[var(--velum-surface)] border border-[var(--velum-border)] p-2 shadow-[0_4px_16px_rgba(15,23,42,0.04)] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                <div className="relative flex-1 min-w-[200px] max-w-[340px]">
                  <IconSearch
                    size={15}
                    className="text-[var(--velum-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                  />
                  <input
                    type="text"
                    aria-label="Full-text scene search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search boards or canvas text..."
                    className="w-full h-9 pl-9 pr-12 text-[13px] rounded-[12px] bg-[var(--velum-surface-muted)]/70 border border-transparent focus:bg-[var(--velum-surface)] focus:border-[var(--velum-border-strong)] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowWorkspacePalette(true)}
                    title="Open Command Palette (⌘K)"
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] font-mono text-[10px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                  >
                    ⌘K
                  </button>
                </div>

                {/* Clean Pill Filters */}
                <div
                  role="tablist"
                  aria-label="Filter boards by sub-app"
                  className="inline-flex items-center gap-1"
                >
                  {(
                    [
                      { id: 'all' as const, label: 'All' },
                      { id: 'sketch' as const, label: 'Sketch' },
                      { id: 'workshop' as const, label: 'Workshop' },
                      { id: 'architect' as const, label: 'Architect' },
                    ] as const
                  ).map((tab) => {
                    const active = appFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`overview-filter-${tab.id}`}
                        onClick={() => handleSelectAppFilter(tab.id)}
                        className={`h-8 px-3.5 rounded-full text-[12px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#0F172A] text-white dark:bg-white dark:text-[#0F172A] shadow-xs'
                            : 'bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:border-[var(--velum-border-strong)]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <VelumSelect
                  ariaLabel="Sort scenes"
                  value={sortMode}
                  onChange={(v) => setSortMode(v as WorkspaceSortMode)}
                  className="w-34"
                  options={[
                    { value: 'recent', label: 'Recent' },
                    { value: 'title', label: 'Title A–Z' },
                    { value: 'objects', label: 'Most items' },
                  ]}
                />

                <div className="inline-flex items-center p-0.5 rounded-[10px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] gap-0.5">
                  <button
                    type="button"
                    data-active={viewLayout === 'grid' ? 'true' : 'false'}
                    aria-label="Grid layout"
                    onClick={() => setViewLayout('grid')}
                    className={`w-7.5 h-7.5 rounded-[8px] flex items-center justify-center transition-colors cursor-pointer ${
                      viewLayout === 'grid'
                        ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    <IconGridView size={14} />
                  </button>
                  <button
                    type="button"
                    data-active={viewLayout === 'list' ? 'true' : 'false'}
                    aria-label="List layout"
                    onClick={() => setViewLayout('list')}
                    className={`w-7.5 h-7.5 rounded-[8px] flex items-center justify-center transition-colors cursor-pointer ${
                      viewLayout === 'list'
                        ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    <IconListView size={14} />
                  </button>
                </div>
              </div>
            </div>

            {selectedSceneIds.size > 0 && (
              <div
                data-testid="workspace-bulk-bar"
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-[14px] bg-[var(--velum-accent-soft)] border border-[var(--velum-accent)]/30 text-xs"
              >
                <div className="font-semibold text-[var(--velum-accent)] font-mono-tabular">
                  {selectedSceneIds.size} selected
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="relative" data-move-folder-menu="true">
                    <VelumButton
                      variant="secondary"
                      size="xs"
                      onClick={() => setBulkMoveOpen((v) => !v)}
                    >
                      <IconFolderMove size={13} /> Move to
                    </VelumButton>
                    {bulkMoveOpen && (
                      <div
                        role="menu"
                        className="absolute right-0 top-9 z-50 w-48 max-h-52 overflow-y-auto velum-thin-scroll rounded-[12px] velum-menu-surface p-1.5 space-y-0.5 text-left"
                      >
                        {folders.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              selectedSceneIds.forEach((id) => onMoveSceneToFolder(id, f.id));
                              setBulkMoveOpen(false);
                              setSelectedSceneIds(new Set());
                            }}
                            className="w-full px-2.5 py-1.5 rounded-[8px] text-[12px] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] text-left truncate cursor-pointer"
                          >
                            {f.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <VelumButton
                    variant="secondary"
                    size="xs"
                    onClick={() => {
                      selectedSceneIds.forEach((id) => onToggleFavorite(id));
                      setSelectedSceneIds(new Set());
                    }}
                  >
                    <IconStar size={13} /> Star
                  </VelumButton>
                  <VelumButton
                    variant="secondary"
                    size="xs"
                    onClick={() => {
                      selectedSceneIds.forEach((id) => onDuplicateScene(id));
                      setSelectedSceneIds(new Set());
                    }}
                  >
                    <IconCopy size={13} /> Duplicate
                  </VelumButton>
                  {selectedNav === 'trash' ? (
                    <VelumButton
                      variant="secondary"
                      size="xs"
                      onClick={() => {
                        selectedSceneIds.forEach((id) => onTrashScene(id, true));
                        setSelectedSceneIds(new Set());
                      }}
                    >
                      <IconRotateCcw size={13} /> Restore
                    </VelumButton>
                  ) : (
                    <VelumButton
                      variant="danger"
                      size="xs"
                      onClick={() => {
                        selectedSceneIds.forEach((id) => onTrashScene(id, false));
                        setSelectedSceneIds(new Set());
                      }}
                    >
                      <IconTrash size={13} /> Move to Trash
                    </VelumButton>
                  )}
                  <VelumButton
                    variant="ghost"
                    size="xs"
                    onClick={() => setSelectedSceneIds(new Set())}
                  >
                    Clear
                  </VelumButton>
                </div>
              </div>
            )}

            {cloudLoading ? (
              <div className="rounded-[20px] border border-[var(--velum-border)] bg-[var(--velum-surface)] py-20 flex flex-col items-center justify-center gap-3">
                <VelumLoader size={88} />
                <p className="text-xs font-medium text-[var(--velum-ink-muted)]">
                  Syncing your Velum workspace...
                </p>
              </div>
            ) : filteredScenes.length === 0 ? (
              <div className="rounded-[22px] border border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-12 text-center flex flex-col items-center space-y-3">
                {selectedNav === 'trash' ? (
                  <EmptyTrashIllustration />
                ) : searchQuery.trim() ? (
                  <EmptySearchIllustration />
                ) : (
                  <EmptyWorkspaceIllustration />
                )}
                <p className="font-display text-base font-bold">
                  {selectedNav === 'trash'
                    ? 'Trash is clear'
                    : searchQuery.trim()
                    ? 'No boards match your search'
                    : 'Create your first board'}
                </p>
                <p className="text-xs text-[var(--velum-ink-muted)] max-w-sm">
                  {selectedNav === 'trash'
                    ? 'Trashed boards stay here until you restore or remove them permanently.'
                    : searchQuery.trim()
                    ? 'Try a different keyword or clear the search filter.'
                    : 'Start from a clean blank canvas or pick a template from Sketch, Workshop, or Architect.'}
                </p>
                {selectedNav !== 'trash' && (
                  <div className="pt-1 flex items-center gap-2">
                    <VelumButton variant="primary" size="md" onClick={() => triggerNewCanvasModal('all')}>
                      <IconPlus size={15} />
                      New Board
                    </VelumButton>
                    <VelumButton variant="secondary" size="md" onClick={handleInstantBlankScene}>
                      Blank Canvas
                    </VelumButton>
                  </div>
                )}
              </div>
            ) : viewLayout === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredScenes.map((scene) => {
                  const folderName = folders.find((f) => f.id === scene.folderId)?.name || 'Workspace';
                  const activeCount = scene.elements.filter((e) => !e.isDeleted).length;
                  const sceneApp = resolveSceneSubApp(scene);
                  const sceneAppLabel = SUB_APP_DEFINITIONS[sceneApp].name;
                  const appDotColor =
                    sceneApp === 'sketch'
                      ? '#4F46E5'
                      : sceneApp === 'workshop'
                      ? '#FF5A1F'
                      : '#2563EB';
                  const isActive = scene.id === activeSceneId;
                  const isSelected = selectedSceneIds.has(scene.id);
                  const searchHit = hitBySceneId.get(scene.id);
                  const focusElId =
                    searchHit?.matchSource === 'element' ? searchHit.matchedElementId : undefined;

                  return (
                    <div
                      key={scene.id}
                      draggable={editingSceneId !== scene.id}
                      onDragStart={(e) => handleSceneDragStart(e, scene.id)}
                      className={`group rounded-[20px] bg-[var(--velum-surface)] border transition-all duration-200 overflow-hidden flex flex-col shadow-[0_4px_18px_rgba(15,23,42,0.04)] hover:shadow-[0_14px_32px_rgba(15,23,42,0.08)] hover:-translate-y-0.5 ${
                        isSelected
                          ? 'border-[var(--velum-accent)] ring-2 ring-[var(--velum-accent-ring)]'
                          : isActive
                          ? 'border-[var(--velum-border-strong)]'
                          : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)]'
                      }`}
                    >
                      <div
                        onClick={() => onOpenScene(scene.id, focusElId)}
                        className="relative h-44 border-b border-[var(--velum-border)] cursor-pointer overflow-hidden velum-paper-vellum"
                      >
                        <SceneThumbnailSVG
                          elements={scene.elements}
                          backgroundColor="transparent"
                          theme={theme}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSceneSelection(scene.id);
                          }}
                          aria-label={`Select ${scene.title}`}
                          aria-pressed={isSelected}
                          className={`absolute top-3 left-3 w-6 h-6 rounded-[8px] border flex items-center justify-center shadow-xs transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[var(--velum-accent)] border-[var(--velum-accent)] text-white opacity-100'
                              : 'bg-[var(--velum-surface)]/95 border-[var(--velum-border-strong)] text-transparent opacity-0 group-hover:opacity-100 focus:opacity-100'
                          }`}
                        >
                          <IconCheck size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(scene.id);
                          }}
                          aria-label={`Star ${scene.title}`}
                          className="absolute top-3 right-3 w-7.5 h-7.5 rounded-[9px] bg-[var(--velum-surface)] border border-[var(--velum-border)] flex items-center justify-center shadow-xs hover:border-[var(--velum-border-strong)] transition-colors cursor-pointer"
                        >
                          <IconStar
                            size={14}
                            filled={scene.isFavorite}
                            className={scene.isFavorite ? 'text-[#F59E0B]' : 'text-[var(--velum-ink-muted)]'}
                          />
                        </button>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--velum-ink-muted)]">
                            <span
                              style={{ backgroundColor: appDotColor }}
                              className="w-2 h-2 rounded-full shrink-0"
                            />
                            <span className="font-semibold text-[var(--velum-ink-secondary)]">{sceneAppLabel}</span>
                            <span>·</span>
                            <span className="truncate max-w-[110px]">{folderName}</span>
                            <span>·</span>
                            <span className="font-mono-tabular shrink-0">{formatCompactTime(scene.updatedAt)}</span>
                          </div>
                          {editingSceneId === scene.id ? (
                            <input
                              autoFocus
                              type="text"
                              aria-label="Edit scene title"
                              value={editingSceneTitle}
                              onChange={(e) => setEditingSceneTitle(e.target.value)}
                              onBlur={() => commitInlineSceneRename(scene.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitInlineSceneRename(scene.id);
                                if (e.key === 'Escape') setEditingSceneId(null);
                              }}
                              className="w-full mt-1.5 px-2.5 py-1 text-sm font-semibold rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-accent)] text-[var(--velum-ink)] focus:outline-none"
                            />
                          ) : (
                            <h3
                              onDoubleClick={() => {
                                setEditingSceneId(scene.id);
                                setEditingSceneTitle(scene.title);
                              }}
                              onClick={() => onOpenScene(scene.id, focusElId)}
                              title="Click to open · Double-click to rename"
                              className="font-display text-[15px] font-bold text-[var(--velum-ink)] mt-1.5 leading-snug cursor-pointer hover:text-[var(--velum-accent)] transition-colors line-clamp-1"
                            >
                              {scene.title}
                            </h3>
                          )}
                          {searchHit?.matchSource === 'element' && searchHit.matchSnippet ? (
                            <div className="text-[11px] text-[var(--velum-accent)] font-medium mt-1 truncate">
                              Matched: &ldquo;{searchHit.matchSnippet}&rdquo;
                            </div>
                          ) : (
                            <div className="text-[11.5px] text-[var(--velum-ink-muted)] mt-0.5 font-mono-tabular">
                              {activeCount} {activeCount === 1 ? 'object' : 'objects'}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--velum-border)]">
                          {selectedNav === 'trash' ? (
                            <div className="flex items-center gap-2 w-full">
                              <VelumButton
                                variant="secondary"
                                size="xs"
                                onClick={() => onTrashScene(scene.id, true)}
                                className="flex-1"
                              >
                                <IconRotateCcw size={13} /> Restore
                              </VelumButton>
                              <VelumButton
                                variant="danger"
                                size="xs"
                                onClick={() => onDeletePermanent(scene.id)}
                              >
                                Delete
                              </VelumButton>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                data-testid={`scene-open-btn-${scene.id}`}
                                onClick={() => onOpenScene(scene.id, focusElId)}
                                className="inline-flex items-center gap-1.5 h-7.5 px-3 rounded-[9px] bg-[var(--velum-surface-muted)] hover:bg-[#0F172A] hover:text-white dark:hover:bg-white dark:hover:text-[#0F172A] text-[12px] font-semibold text-[var(--velum-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <span>Open</span>
                                <IconArrowRight size={12} />
                              </button>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  title="Duplicate board"
                                  aria-label={`Duplicate ${scene.title}`}
                                  onClick={() => onDuplicateScene(scene.id)}
                                  className="w-7.5 h-7.5 rounded-[8px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <IconCopy size={14} />
                                </button>
                                <div className="relative" data-move-folder-menu="true">
                                  <button
                                    type="button"
                                    title="Move to collection"
                                    aria-label={`Move ${scene.title} to folder`}
                                    aria-haspopup="menu"
                                    aria-expanded={moveMenuSceneId === scene.id}
                                    onClick={() =>
                                      setMoveMenuSceneId((cur) => (cur === scene.id ? null : scene.id))
                                    }
                                    className={`w-7.5 h-7.5 rounded-[8px] flex items-center justify-center transition-colors cursor-pointer ${
                                      moveMenuSceneId === scene.id
                                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                                    }`}
                                  >
                                    <IconFolderMove size={14} />
                                  </button>
                                  {moveMenuSceneId === scene.id && (
                                    <div
                                      role="menu"
                                      aria-label={`Move ${scene.title} to collection`}
                                      className="absolute right-0 bottom-9 z-50 w-48 max-h-52 overflow-y-auto velum-thin-scroll rounded-[12px] velum-menu-surface p-1.5 space-y-0.5 text-left"
                                    >
                                      <div className="px-2.5 py-1 text-[10.5px] font-medium text-[var(--velum-ink-muted)]">
                                        Move to collection
                                      </div>
                                      {folders.map((f) => {
                                        const isCurrent = f.id === scene.folderId;
                                        return (
                                          <button
                                            key={f.id}
                                            type="button"
                                            role="menuitem"
                                            onClick={() => {
                                              onMoveSceneToFolder(scene.id, f.id);
                                              setMoveMenuSceneId(null);
                                            }}
                                            className={`w-full px-2.5 py-1.5 rounded-[8px] text-[12px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                              isCurrent
                                                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                                                : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] font-medium'
                                            }`}
                                          >
                                            <span className="truncate">{f.name}</span>
                                            {isCurrent && <IconCheck size={12} className="shrink-0" />}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  title="Move to trash"
                                  aria-label={`Move ${scene.title} to trash`}
                                  onClick={() => onTrashScene(scene.id, false)}
                                  className="w-7.5 h-7.5 rounded-[8px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <IconTrash size={14} />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* LIST VIEW */
              <div className="rounded-[16px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] shadow-[var(--velum-shadow-sm)] overflow-hidden divide-y divide-[var(--velum-border)]">
                {filteredScenes.map((scene) => {
                  const folderName = folders.find((f) => f.id === scene.folderId)?.name || 'Workspace';
                  const activeCount = scene.elements.filter((e) => !e.isDeleted).length;
                  const sceneApp = resolveSceneSubApp(scene);
                  const sceneAppLabel = SUB_APP_DEFINITIONS[sceneApp].name;
                  const isSelected = selectedSceneIds.has(scene.id);
                  const searchHit = hitBySceneId.get(scene.id);
                  const focusElId =
                    searchHit?.matchSource === 'element' ? searchHit.matchedElementId : undefined;
                  return (
                    <div
                      key={scene.id}
                      draggable={editingSceneId !== scene.id}
                      onDragStart={(e) => handleSceneDragStart(e, scene.id)}
                      className="p-3.5 flex items-center justify-between gap-4 hover:bg-[var(--velum-surface-muted)]/60 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSceneSelection(scene.id)}
                        aria-label={`Select ${scene.title}`}
                        aria-pressed={isSelected}
                        className={`w-5 h-5 rounded-[6px] border flex items-center justify-center shrink-0 cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--velum-accent)] border-[var(--velum-accent)] text-white'
                            : 'border-[var(--velum-border-strong)] text-transparent hover:border-[var(--velum-accent)]'
                        }`}
                      >
                        <IconCheck size={11} />
                      </button>

                      <div
                        onClick={() => onOpenScene(scene.id, focusElId)}
                        className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="w-24 h-14 rounded-[8px] border border-[var(--velum-border)] overflow-hidden shrink-0">
                          <SceneThumbnailSVG
                            elements={scene.elements}
                            backgroundColor={scene.appState.viewBackgroundColor}
                            theme={theme}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          {editingSceneId === scene.id ? (
                            <input
                              autoFocus
                              type="text"
                              aria-label="Edit scene title"
                              value={editingSceneTitle}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setEditingSceneTitle(e.target.value)}
                              onBlur={() => commitInlineSceneRename(scene.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitInlineSceneRename(scene.id);
                                if (e.key === 'Escape') setEditingSceneId(null);
                              }}
                              className="w-full max-w-sm px-2 py-0.5 text-sm font-semibold rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-accent)] text-[var(--velum-ink)] focus:outline-none"
                            />
                          ) : (
                            <div
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                setEditingSceneId(scene.id);
                                setEditingSceneTitle(scene.title);
                              }}
                              className="text-sm font-semibold truncate hover:text-[var(--velum-accent)]"
                            >
                              {scene.title}
                            </div>
                          )}
                          <div className="text-[11px] text-[var(--velum-ink-muted)] font-mono-tabular mt-0.5 truncate">
                            {sceneAppLabel} · {folderName} · {activeCount} items · Updated {formatCompactTime(scene.updatedAt)}
                            {searchHit?.matchSource === 'element' && searchHit.matchSnippet
                              ? ` · Match: "${searchHit.matchSnippet}"`
                              : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(scene.id)}
                          aria-label={`Star ${scene.title}`}
                          className="w-7 h-7 rounded-[7px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
                        >
                          <IconStar
                            size={14}
                            filled={scene.isFavorite}
                            className={scene.isFavorite ? 'text-[var(--velum-brass)]' : 'text-[var(--velum-ink-muted)]'}
                          />
                        </button>
                        <VelumButton variant="primary" size="xs" onClick={() => onOpenScene(scene.id, focusElId)}>
                          Open {sceneAppLabel}
                        </VelumButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* GLOBAL WORKSPACE COMMAND PALETTE (⌘K) */}
      {showWorkspacePalette && (
        <div
          onClick={() => setShowWorkspacePalette(false)}
          className="fixed inset-0 z-50 bg-[#0c0e12]/40 backdrop-blur-[2px] flex items-start justify-center pt-16 sm:pt-20 p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="velum-animate-in w-full max-w-lg rounded-[16px] velum-glass-surface overflow-hidden"
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--velum-border)]/80">
              <IconSearch size={15} className="text-[var(--velum-ink-muted)]" />
              <input
                autoFocus
                type="text"
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                placeholder="Jump to scene, launch a blueprint, or switch section..."
                className="flex-1 bg-transparent text-[13px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none"
              />
              <kbd className="px-1.5 py-0.5 rounded-[5px] border border-[var(--velum-border-strong)] border-b-2 bg-[var(--velum-surface)] font-mono-tabular text-[10px] text-[var(--velum-ink-secondary)]">Esc</kbd>
            </div>
            <div className="max-h-80 overflow-y-auto velum-thin-scroll p-2 space-y-1 text-xs">
              <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--velum-ink-muted)]">
                Studio scenes &amp; deep object search
              </div>
              {searchScenesDeep(
                scenes.filter((s) => !s.isTrashed),
                paletteQuery
              )
                .slice(0, 6)
                .map((hit) => (
                  <button
                    key={hit.scene.id}
                    type="button"
                    onClick={() => {
                      setShowWorkspacePalette(false);
                      onOpenScene(hit.scene.id, hit.matchedElementId);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[9px] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium truncate">{hit.scene.title}</div>
                      {hit.matchSource === 'element' && hit.matchSnippet && (
                        <div className="text-[11px] text-[var(--velum-accent)] truncate">
                          Match: &ldquo;{hit.matchSnippet}&rdquo;
                        </div>
                      )}
                      {hit.matchSource === 'tag' && hit.matchSnippet && (
                        <div className="text-[11px] text-[var(--velum-ink-muted)] truncate">
                          Tag: {hit.matchSnippet}
                        </div>
                      )}
                    </div>
                    <span className="font-mono-tabular text-[10.5px] text-[var(--velum-ink-muted)] shrink-0">
                      {hit.matchedElementId ? 'Jump to node' : 'Open'}
                    </span>
                  </button>
                ))}
              <div className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-[var(--velum-ink-muted)]">
                Launch blueprint
              </div>
              {TEMPLATE_OPTIONS.filter(
                (t) =>
                  t.label.toLowerCase().includes(paletteQuery.toLowerCase()) ||
                  t.sector.toLowerCase().includes(paletteQuery.toLowerCase())
              ).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setShowWorkspacePalette(false);
                    onCreateScene(tpl.label, folders[0]?.id || 'folder_arch', tpl.id);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-[9px] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-left transition-colors cursor-pointer"
                >
                  <span className="font-medium truncate">{tpl.label}</span>
                  <span className="font-mono-tabular text-[10.5px] text-[var(--velum-ink-muted)] shrink-0">{tpl.sector}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
