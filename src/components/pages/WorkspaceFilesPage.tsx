import React, { useMemo, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell, type BreadcrumbItem } from '../layout/AppWorkspaceShell';
import { SceneThumbnailSVG } from '../SceneThumbnailSVG';
import type { SceneDocument } from '../../types/excalidraw';
import {
  Archive,
  CheckSquare,
  Copy,
  Edit3,
  FileText,
  Folder,
  FolderInput,
  FolderPlus,
  Grid,
  Info,
  List,
  MoreHorizontal,
  PenTool,
  Search,
  Square,
  Star,
  Trash2,
  X,
} from 'lucide-react';

interface WorkspaceFilesPageProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
  scopedFolderId?: string;
}

type FileFilterKind = 'all' | 'docs' | 'diagrams' | 'starred' | 'shared' | 'archived';
type FileSortField = 'updated' | 'title' | 'elements';

export function WorkspaceFilesPage({
  router,
  data,
  actions,
  scopedFolderId,
}: WorkspaceFilesPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterKind, setFilterKind] = useState<FileFilterKind>('all');
  const [sortBy, setSortBy] = useState<FileSortField>('updated');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [movingId, setMovingId] = useState<string | null>(null);
  const [inspectSceneId, setInspectSceneId] = useState<string | null>(null);
  const [draggedSceneId, setDraggedSceneId] = useState<string | null>(null);
  const [dropTargetFolderId, setDropTargetFolderId] = useState<string | null>(null);
  const [newSubfolderOpen, setNewSubfolderOpen] = useState(false);
  const [newSubfolderName, setNewSubfolderName] = useState('');

  const currentFolder = useMemo(
    () => (scopedFolderId ? data.folders.find((f) => f.id === scopedFolderId) || null : null),
    [data.folders, scopedFolderId]
  );

  const parentFolder = useMemo(
    () =>
      currentFolder?.parentId
        ? data.folders.find((f) => f.id === currentFolder.parentId) || null
        : null,
    [currentFolder, data.folders]
  );

  const visibleSubfolders = useMemo(() => {
    if (scopedFolderId) {
      return data.folders.filter((f) => f.parentId === scopedFolderId);
    }
    return data.folders.filter((f) => !f.parentId);
  }, [data.folders, scopedFolderId]);

  const folderNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of data.folders) map.set(f.id, f.name);
    return map;
  }, [data.folders]);

  const descendantFolderIds = useMemo(() => {
    if (!scopedFolderId) return null;
    const ids = new Set<string>([scopedFolderId]);
    for (const f of data.folders) {
      if (f.parentId === scopedFolderId) ids.add(f.id);
    }
    return ids;
  }, [data.folders, scopedFolderId]);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = data.scenes.filter((s) => {
      if (s.isTrashed) return false;
      if (filterKind === 'archived') {
        if (!s.isArchived) return false;
      } else if (s.isArchived) {
        return false;
      }
      if (descendantFolderIds && !descendantFolderIds.has(s.folderId)) {
        return false;
      }
      if (filterKind === 'starred' && !s.isFavorite) return false;
      if (filterKind === 'shared' && (!s.shareMode || s.shareMode === 'private')) return false;
      if (filterKind === 'docs' && !(s.proposalMarkdown && s.proposalMarkdown.trim().length > 0)) {
        return false;
      }
      if (filterKind === 'diagrams' && s.appType === 'plan') {
        return false;
      }
      if (q) {
        const hay = `${s.title} ${s.tags.join(' ')} ${s.author}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'title') {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === 'elements') {
      sorted.sort(
        (a, b) =>
          (b.elements || []).filter((e) => !e.isDeleted).length -
          (a.elements || []).filter((e) => !e.isDeleted).length
      );
    }
    return sorted;
  }, [data.scenes, descendantFolderIds, filterKind, searchQuery, sortBy]);

  const inspectedScene: SceneDocument | null = useMemo(
    () => data.scenes.find((s) => s.id === inspectSceneId) || null,
    [data.scenes, inspectSceneId]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkArchive = () => {
    const restore = filterKind === 'archived';
    for (const id of selectedIds) actions.onArchiveScene(id, restore);
    setSelectedIds([]);
  };

  const handleBulkDelete = () => {
    for (const id of selectedIds) actions.onTrashScene(id, false);
    setSelectedIds([]);
  };

  const handleBulkMove = (folderId: string) => {
    if (!folderId) return;
    for (const id of selectedIds) actions.onMoveSceneToFolder(id, folderId);
    setSelectedIds([]);
  };

  const breadcrumbs: BreadcrumbItem[] = useMemo(() => {
    const items: BreadcrumbItem[] = [
      { label: 'Workspace', onClick: () => router.navigate('app-home') },
      { label: 'Files', onClick: scopedFolderId ? () => router.navigate('app-files') : undefined },
    ];
    if (parentFolder) {
      items.push({
        label: parentFolder.name,
        onClick: () => router.navigate('app-folder-detail', { resourceId: parentFolder.id }),
      });
    }
    if (currentFolder) {
      items.push({ label: currentFolder.name });
    }
    return items;
  }, [currentFolder, parentFolder, router, scopedFolderId]);

  const handleCreateSubfolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubfolderName.trim();
    if (!trimmed) return;
    actions.onCreateFolder(trimmed, currentFolder?.id || null);
    setNewSubfolderName('');
    setNewSubfolderOpen(false);
  };

  return (
    <AppWorkspaceShell
      router={router}
      data={data}
      actions={actions}
      breadcrumbs={breadcrumbs}
    >
      <div
        data-testid={scopedFolderId ? 'page-app-folder-detail' : 'page-app-files'}
        className="max-w-6xl mx-auto px-5 py-6 space-y-6"
      >
        {/* Page Heading + Primary Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e7e5df] dark:border-[#22252d] pb-4">
          <div>
            <h1 className="font-display text-[20px] font-semibold tracking-[-0.02em]">
              {currentFolder ? currentFolder.name : 'Workspace Files'}
            </h1>
            <p className="text-[12.5px] text-[#666b75] dark:text-[#989fa9] font-mono-tabular">
              {filteredFiles.length} {filteredFiles.length === 1 ? 'file' : 'files'} ·{' '}
              {visibleSubfolders.length} {visibleSubfolders.length === 1 ? 'folder' : 'folders'}
              {scopedFolderId ? ' · Drag any file onto a folder to organize' : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="files-new-folder-btn"
              onClick={() => setNewSubfolderOpen((v) => !v)}
              className="h-8 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] bg-white dark:bg-[#191b22] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>{scopedFolderId ? 'New Subfolder' : 'New Folder'}</span>
            </button>
            <button
              type="button"
              data-testid="files-new-doc-btn"
              onClick={() => actions.onCreateDocumentFile({ folderId: scopedFolderId })}
              className="h-8 px-3 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] bg-white dark:bg-[#191b22] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#2563eb] dark:text-[#60a5fa]" />
              <span>New Document</span>
            </button>
            <button
              type="button"
              data-testid="files-new-diagram-btn"
              onClick={() =>
                actions.onCreateDiagramFile({ folderId: scopedFolderId, appType: 'architect' })
              }
              className="h-8 px-3 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>New Diagram</span>
            </button>
          </div>
        </div>

        {/* Folder Context Editor (when scoped inside a folder) */}
        {currentFolder && (
          <div className="rounded-[10px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#737882]">
                Folder AI Context &amp; Notes
              </div>
              <input
                type="text"
                value={data.folderContexts[currentFolder.id] || ''}
                onChange={(e) => actions.onUpdateFolderContext(currentFolder.id, e.target.value)}
                placeholder="Add architecture guidelines or system context shared by files in this folder..."
                className="w-full mt-1 h-8 px-2.5 rounded-[7px] border border-[#e5e3dc] dark:border-[#262a33] bg-[#faf9f6] dark:bg-[#111317] text-[12.5px] focus:outline-none focus:border-[#2563eb]"
              />
            </div>
          </div>
        )}

        {newSubfolderOpen && (
          <form
            onSubmit={handleCreateSubfolder}
            className="p-3 rounded-[10px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e] flex items-center gap-2 max-w-md"
          >
            <input
              type="text"
              autoFocus
              value={newSubfolderName}
              onChange={(e) => setNewSubfolderName(e.target.value)}
              placeholder={scopedFolderId ? 'Subfolder name...' : 'Folder name...'}
              className="flex-1 h-8 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2e3340] bg-transparent text-[12.5px] focus:outline-none focus:border-[#2563eb]"
            />
            <button
              type="submit"
              className="h-8 px-3 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium cursor-pointer"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setNewSubfolderOpen(false)}
              className="h-8 px-2.5 rounded-[7px] text-[12px] text-[#737882] hover:text-[#111317] dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </form>
        )}

        {/* Folders Strip (Drop Targets for Drag-and-Drop File Organization) */}
        {visibleSubfolders.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#737882]">
              {scopedFolderId ? 'Subfolders' : 'Folders'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {visibleSubfolders.map((folder) => {
                const count = data.scenes.filter(
                  (s) => !s.isTrashed && !s.isArchived && s.folderId === folder.id
                ).length;
                const isDropTarget = dropTargetFolderId === folder.id;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    data-testid={`folder-card-${folder.id}`}
                    onDragOver={(e) => {
                      if (draggedSceneId) {
                        e.preventDefault();
                        setDropTargetFolderId(folder.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (dropTargetFolderId === folder.id) setDropTargetFolderId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const sceneId = e.dataTransfer.getData('text/plain') || draggedSceneId;
                      if (sceneId) actions.onMoveSceneToFolder(sceneId, folder.id);
                      setDraggedSceneId(null);
                      setDropTargetFolderId(null);
                    }}
                    onClick={() =>
                      router.navigate('app-folder-detail', { resourceId: folder.id })
                    }
                    className={`p-3 rounded-[9px] border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isDropTarget
                        ? 'border-[#2563eb] bg-[#2563eb]/[0.08]'
                        : 'border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e] hover:border-[#c8c4b9] dark:hover:border-[#383e4d]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Folder className="w-4 h-4 shrink-0 text-[#2563eb] dark:text-[#60a5fa]" />
                      <span className="text-[12.5px] font-medium truncate">{folder.name}</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#737882] shrink-0">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Filter, Search, Sort & Bulk Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 flex-wrap">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'docs', label: 'Documents' },
                { id: 'diagrams', label: 'Diagrams' },
                { id: 'starred', label: 'Starred' },
                { id: 'shared', label: 'Shared' },
                { id: 'archived', label: 'Archived' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                data-testid={`files-filter-${f.id}`}
                onClick={() => {
                  setFilterKind(f.id);
                  setSelectedIds([]);
                }}
                className={`h-7.5 px-2.5 rounded-[7px] text-[12px] cursor-pointer transition-colors ${
                  filterKind === f.id
                    ? 'bg-[#eae8e1] dark:bg-[#23262f] text-[#111317] dark:text-white font-semibold'
                    : 'text-[#666b75] dark:text-[#989fa9] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-56">
              <Search className="w-3.5 h-3.5 text-[#737882] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-testid="files-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by title or author..."
                className="w-full h-8 pl-8 pr-2.5 rounded-[7px] border border-[#e5e3dc] dark:border-[#262a33] bg-white dark:bg-[#191b22] text-[12px] focus:outline-none focus:border-[#2563eb]"
              />
            </div>

            <select
              aria-label="Sort files"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as FileSortField)}
              className="h-8 px-2.5 rounded-[7px] border border-[#e5e3dc] dark:border-[#262a33] bg-white dark:bg-[#191b22] text-[12px] cursor-pointer"
            >
              <option value="updated">Last Modified</option>
              <option value="title">Title (A–Z)</option>
              <option value="elements">Item Count</option>
            </select>

            <div className="inline-flex rounded-[7px] border border-[#e5e3dc] dark:border-[#262a33] bg-white dark:bg-[#191b22] p-0.5">
              <button
                type="button"
                aria-label="List view"
                data-testid="files-view-list"
                onClick={() => setViewMode('list')}
                className={`w-7 h-6.5 rounded-[5px] flex items-center justify-center cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[#eae8e1] dark:bg-[#23262f] text-[#111317] dark:text-white'
                    : 'text-[#737882]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Grid view"
                data-testid="files-view-grid"
                onClick={() => setViewMode('grid')}
                className={`w-7 h-6.5 rounded-[5px] flex items-center justify-center cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#eae8e1] dark:bg-[#23262f] text-[#111317] dark:text-white'
                    : 'text-[#737882]'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Bulk Actions Strip */}
        {selectedIds.length > 0 && (
          <div
            data-testid="files-bulk-bar"
            className="px-3.5 py-2 rounded-[9px] border border-[#2563eb]/40 bg-[#2563eb]/[0.06] flex flex-wrap items-center justify-between gap-2 text-[12px]"
          >
            <span className="font-medium font-mono-tabular">
              {selectedIds.length} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Move selected files to folder"
                defaultValue=""
                onChange={(e) => {
                  handleBulkMove(e.target.value);
                  e.target.value = '';
                }}
                className="h-7 px-2 rounded-[6px] border border-[#dfddd5] dark:border-[#2e3340] bg-white dark:bg-[#191b22] text-[12px]"
              >
                <option value="" disabled>
                  Move to folder...
                </option>
                {data.folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleBulkArchive}
                className="h-7 px-2.5 rounded-[6px] border border-[#dfddd5] dark:border-[#2e3340] bg-white dark:bg-[#191b22] font-medium cursor-pointer"
              >
                {filterKind === 'archived' ? 'Restore' : 'Archive'}
              </button>
              <button
                type="button"
                onClick={handleBulkDelete}
                className="h-7 px-2.5 rounded-[6px] border border-rose-500/40 text-rose-600 dark:text-rose-400 font-medium cursor-pointer"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="h-7 px-2 text-[#737882] hover:text-[#111317] dark:hover:text-white cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Files List or Grid */}
        {filteredFiles.length === 0 ? (
          <div className="rounded-[10px] border border-dashed border-[#dedbd2] dark:border-[#2a2e38] p-10 text-center space-y-2.5">
            <div className="text-[14px] font-medium">No matching files</div>
            <p className="text-[12.5px] text-[#737882] max-w-md mx-auto">
              Create a new technical document or diagram canvas, or adjust your active filter.
            </p>
            <div className="pt-1 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => actions.onCreateDocumentFile({ folderId: scopedFolderId })}
                className="h-8 px-3 rounded-[7px] border border-[#dfddd5] dark:border-[#2e3340] text-[12px] font-medium cursor-pointer"
              >
                New Document
              </button>
              <button
                type="button"
                onClick={() =>
                  actions.onCreateDiagramFile({ folderId: scopedFolderId, appType: 'architect' })
                }
                className="h-8 px-3 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium cursor-pointer"
              >
                New Diagram
              </button>
            </div>
          </div>
        ) : viewMode === 'list' ? (
          <div className="rounded-[10px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e] overflow-visible">
            <div className="grid grid-cols-[28px_minmax(0,1fr)_140px_110px_88px] gap-3 px-3.5 py-2 border-b border-[#eceae3] dark:border-[#22252d] text-[11px] font-semibold uppercase tracking-[0.05em] text-[#737882]">
              <div />
              <div>Name</div>
              <div className="hidden md:block">Folder</div>
              <div className="hidden sm:block">Updated</div>
              <div className="text-right">Actions</div>
            </div>
            <div className="divide-y divide-[#eceae3] dark:divide-[#22252d]">
              {filteredFiles.map((scene) => {
                const selected = selectedIds.includes(scene.id);
                const elCount = (scene.elements || []).filter((e) => !e.isDeleted).length;
                const isRenaming = renamingId === scene.id;
                const isMoving = movingId === scene.id;
                return (
                  <div
                    key={scene.id}
                    draggable
                    data-testid={`file-row-${scene.id}`}
                    onDragStart={(e) => {
                      setDraggedSceneId(scene.id);
                      e.dataTransfer.setData('text/plain', scene.id);
                    }}
                    onDragEnd={() => {
                      setDraggedSceneId(null);
                      setDropTargetFolderId(null);
                    }}
                    className="grid grid-cols-[28px_minmax(0,1fr)_88px] sm:grid-cols-[28px_minmax(0,1fr)_110px_88px] md:grid-cols-[28px_minmax(0,1fr)_140px_110px_88px] gap-3 items-center px-3.5 py-2.5 hover:bg-[#faf9f6] dark:hover:bg-[#1c1f27] transition-colors relative"
                  >
                    <button
                      type="button"
                      aria-label={`Select ${scene.title}`}
                      onClick={() => toggleSelect(scene.id)}
                      className="text-[#737882] hover:text-[#111317] dark:hover:text-white cursor-pointer"
                    >
                      {selected ? (
                        <CheckSquare className="w-4 h-4 text-[#2563eb]" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>

                    <div className="min-w-0">
                      {isRenaming ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            actions.onRenameScene(scene.id, renameDraft);
                            setRenamingId(null);
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            className="h-7 px-2 rounded-[6px] border border-[#2563eb] bg-white dark:bg-[#111317] text-[12.5px] flex-1 min-w-0"
                          />
                          <button
                            type="submit"
                            className="h-7 px-2 rounded-[6px] bg-[#2563eb] text-white text-[11px] font-medium cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingId(null)}
                            className="h-7 px-1.5 text-[11px] text-[#737882] cursor-pointer"
                          >
                            Esc
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => actions.onOpenFile(scene.id, 'split')}
                          className="w-full text-left flex items-center gap-2.5 min-w-0 cursor-pointer group"
                        >
                          <FileText className="w-4 h-4 shrink-0 text-[#666b75] dark:text-[#8d94a0]" />
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium truncate group-hover:text-[#2563eb] dark:group-hover:text-[#60a5fa]">
                              {scene.title}
                            </div>
                            <div className="text-[11px] text-[#737882] font-mono-tabular truncate">
                              {elCount} elements · {scene.proposalMarkdown ? 'Doc + Canvas' : 'Canvas'}
                              {scene.shareMode && scene.shareMode !== 'private'
                                ? ` · Shared (${scene.shareMode})`
                                : ''}
                            </div>
                          </div>
                        </button>
                      )}
                      {isMoving && (
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <select
                            defaultValue={scene.folderId}
                            onChange={(e) => {
                              actions.onMoveSceneToFolder(scene.id, e.target.value);
                              setMovingId(null);
                            }}
                            className="h-7 px-2 rounded-[6px] border border-[#dfddd5] dark:border-[#2e3340] bg-white dark:bg-[#191b22] text-[11.5px]"
                          >
                            {data.folders.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setMovingId(null)}
                            className="text-[11px] text-[#737882] cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="hidden md:block text-[12px] text-[#666b75] dark:text-[#989fa9] truncate">
                      {folderNameById.get(scene.folderId) || 'Root'}
                    </div>

                    <div className="hidden sm:block text-[12px] font-mono-tabular text-[#737882] truncate">
                      {scene.updatedAt}
                    </div>

                    <div className="flex items-center justify-end gap-1 relative">
                      <button
                        type="button"
                        aria-label={scene.isFavorite ? 'Unstar file' : 'Star file'}
                        onClick={() => actions.onToggleFavorite(scene.id)}
                        className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#8d929c] hover:text-amber-500 cursor-pointer"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            scene.isFavorite ? 'fill-amber-400 text-amber-400' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        aria-label="Inspect file metadata"
                        onClick={() => setInspectSceneId(scene.id)}
                        className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#737882] hover:text-[#111317] dark:hover:text-white cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        data-testid={`file-menu-btn-${scene.id}`}
                        aria-label="File actions"
                        onClick={() =>
                          setOpenMenuId((prev) => (prev === scene.id ? null : scene.id))
                        }
                        className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#737882] hover:text-[#111317] dark:hover:text-white cursor-pointer"
                      >
                        <MoreHorizontal className="w-3.5 h-3.5" />
                      </button>

                      {openMenuId === scene.id && (
                        <>
                          <div
                            className="fixed inset-0 z-20"
                            onClick={() => setOpenMenuId(null)}
                          />
                          <div
                            data-testid={`file-context-menu-${scene.id}`}
                            className="absolute right-0 top-8 z-30 w-48 rounded-[9px] border border-[#e5e3dc] dark:border-[#2a2e38] bg-white dark:bg-[#191b22] shadow-xl p-1 text-[12px]"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                actions.onOpenFile(scene.id, 'split');
                              }}
                              className="w-full px-2.5 py-1.5 rounded-[6px] text-left hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] cursor-pointer"
                            >
                              Open Split Editor
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                actions.onOpenFile(scene.id, 'document');
                              }}
                              className="w-full px-2.5 py-1.5 rounded-[6px] text-left hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] cursor-pointer"
                            >
                              Open Document Only
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                actions.onOpenFile(scene.id, 'canvas');
                              }}
                              className="w-full px-2.5 py-1.5 rounded-[6px] text-left hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] cursor-pointer"
                            >
                              Open Canvas Only
                            </button>
                            <div className="h-px bg-[#eceae3] dark:bg-[#242832] my-1" />
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setRenameDraft(scene.title);
                                setRenamingId(scene.id);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-[6px] text-left hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] flex items-center gap-2 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Rename</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                actions.onDuplicateScene(scene.id);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-[6px] text-left hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] flex items-center gap-2 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>Duplicate</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setMovingId(scene.id);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-[6px] text-left hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] flex items-center gap-2 cursor-pointer"
                            >
                              <FolderInput className="w-3.5 h-3.5" />
                              <span>Move to folder</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                actions.onArchiveScene(scene.id, Boolean(scene.isArchived));
                              }}
                              className="w-full px-2.5 py-1.5 rounded-[6px] text-left hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] flex items-center gap-2 cursor-pointer"
                            >
                              <Archive className="w-3.5 h-3.5" />
                              <span>{scene.isArchived ? 'Restore' : 'Archive'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                actions.onTrashScene(scene.id, false);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-[6px] text-left text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredFiles.map((scene) => {
              const activeEls = (scene.elements || []).filter((e) => !e.isDeleted);
              const selected = selectedIds.includes(scene.id);
              return (
                <div
                  key={scene.id}
                  draggable
                  onDragStart={(e) => {
                    setDraggedSceneId(scene.id);
                    e.dataTransfer.setData('text/plain', scene.id);
                  }}
                  onDragEnd={() => {
                    setDraggedSceneId(null);
                    setDropTargetFolderId(null);
                  }}
                  className={`rounded-[10px] border overflow-hidden flex flex-col bg-white dark:bg-[#16181e] transition-colors ${
                    selected
                      ? 'border-[#2563eb]'
                      : 'border-[#e6e4dd] dark:border-[#242832] hover:border-[#c8c4b9] dark:hover:border-[#383e4d]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => actions.onOpenFile(scene.id, 'split')}
                    className="h-32 w-full bg-[#f7f6f2] dark:bg-[#111317] border-b border-[#eceae3] dark:border-[#22252d] p-2 cursor-pointer block"
                  >
                    <SceneThumbnailSVG
                      elements={activeEls}
                      backgroundColor={data.theme === 'dark' ? '#111317' : '#f7f6f2'}
                      theme={data.theme}
                    />
                  </button>
                  <div className="p-3 flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => actions.onOpenFile(scene.id, 'split')}
                      className="min-w-0 text-left flex-1 cursor-pointer"
                    >
                      <div className="text-[13px] font-medium truncate">{scene.title}</div>
                      <div className="text-[11px] text-[#737882] font-mono-tabular mt-0.5 truncate">
                        {folderNameById.get(scene.folderId) || 'Workspace'} · {scene.updatedAt}
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Select ${scene.title}`}
                        onClick={() => toggleSelect(scene.id)}
                        className="w-6.5 h-6.5 rounded-[5px] flex items-center justify-center text-[#737882] cursor-pointer"
                      >
                        {selected ? (
                          <CheckSquare className="w-3.5 h-3.5 text-[#2563eb]" />
                        ) : (
                          <Square className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label="Inspect metadata"
                        onClick={() => setInspectSceneId(scene.id)}
                        className="w-6.5 h-6.5 rounded-[5px] flex items-center justify-center text-[#737882] cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Metadata & Modification History Drawer */}
      {inspectedScene && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={() => setInspectSceneId(null)}
        >
          <aside
            data-testid="file-metadata-drawer"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm h-full bg-white dark:bg-[#15171c] border-l border-[#e5e3dc] dark:border-[#262a33] p-5 overflow-y-auto velum-thin-scroll space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[15px] font-semibold truncate">
                {inspectedScene.title}
              </h2>
              <button
                type="button"
                aria-label="Close metadata inspector"
                onClick={() => setInspectSceneId(null)}
                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#737882] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-[12px] border-t border-b border-[#eceae3] dark:border-[#22252d] py-3 font-mono-tabular">
              <div className="flex justify-between gap-2">
                <span className="text-[#737882]">File ID</span>
                <span className="truncate max-w-[190px]">{inspectedScene.id}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737882]">Folder</span>
                <span>{folderNameById.get(inspectedScene.folderId) || 'Root'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737882]">Author</span>
                <span>{inspectedScene.author}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737882]">Last Modified</span>
                <span>{inspectedScene.updatedAt}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737882]">Canvas Elements</span>
                <span>
                  {(inspectedScene.elements || []).filter((e) => !e.isDeleted).length}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#737882]">Share Policy</span>
                <span>{inspectedScene.shareMode || 'private'}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#737882]">
                Modification History
              </div>
              {(inspectedScene.versions || []).length === 0 ? (
                <p className="text-[12px] text-[#737882]">
                  No manual version checkpoints yet. Open the file editor to create named snapshots.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {(inspectedScene.versions || []).slice(0, 8).map((v) => (
                    <div
                      key={v.id}
                      className="p-2.5 rounded-[8px] border border-[#eceae3] dark:border-[#242832] text-[12px]"
                    >
                      <div className="font-medium">{v.label}</div>
                      <div className="text-[11px] text-[#737882] font-mono-tabular">
                        {v.author} · {v.timestamp} · {v.elements.length} items
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const id = inspectedScene.id;
                  setInspectSceneId(null);
                  actions.onOpenFile(id, 'split');
                }}
                className="flex-1 h-8.5 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium cursor-pointer"
              >
                Open in Editor
              </button>
            </div>
          </aside>
        </div>
      )}
    </AppWorkspaceShell>
  );
}
