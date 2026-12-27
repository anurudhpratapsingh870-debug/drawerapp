import React, { useMemo, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { StudioIdentityBadge, getFolderIdentityColors } from '../../utils/studioIdentity';
import { AppWorkspaceShell, type BreadcrumbItem } from '../layout/AppWorkspaceShell';
import { HdFolderGlyph, HdStudioBadge } from '../icons/HdUiIcons';
import { SceneThumbnailSVG } from '../SceneThumbnailSVG';
import type { SceneDocument } from '../../types/excalidraw';
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Select,
  SkeletonCardGrid,
  SkeletonTableRows,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  emitCalqueToast,
} from '../ui';
import { cn } from '../../utils/cn';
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
  Link2,
  List,
  MoreHorizontal,
  PenTool,
  Search,
  Square,
  Star,
  Trash2,
} from 'lucide-react';

interface WorkspaceFilesPageProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
  scopedFolderId?: string;
}

type FileFilterKind = 'all' | 'docs' | 'diagrams' | 'starred' | 'shared' | 'archived';

function formatUpdatedAt(value?: string): string {
  if (!value) return '—';
  const trimmed = value.trim();
  if (!trimmed.includes('T') || !/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) return trimmed;
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return trimmed;
  const diffSec = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(parsed).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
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
  const [inspectSceneId, setInspectSceneId] = useState<string | null>(null);
  const [draggedSceneId, setDraggedSceneId] = useState<string | null>(null);
  const [dropTargetFolderId, setDropTargetFolderId] = useState<string | null>(null);

  // Dialog states (New Folder, Rename File, Move File)
  const [newSubfolderOpen, setNewSubfolderOpen] = useState(false);
  const [newSubfolderName, setNewSubfolderName] = useState('');
  const [newSubfolderError, setNewSubfolderError] = useState<string | undefined>();

  const [renameTarget, setRenameTarget] = useState<SceneDocument | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [renameError, setRenameError] = useState<string | undefined>();

  const [moveTarget, setMoveTarget] = useState<SceneDocument | null>(null);
  const [moveFolderDraft, setMoveFolderDraft] = useState('');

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
    const count = selectedIds.length;
    for (const id of selectedIds) actions.onArchiveScene(id, restore);
    setSelectedIds([]);
    emitCalqueToast({
      title: restore ? `Restored ${count} files` : `Archived ${count} files`,
      tone: 'success',
    });
  };

  const handleBulkDelete = () => {
    const count = selectedIds.length;
    for (const id of selectedIds) actions.onTrashScene(id, false);
    setSelectedIds([]);
    emitCalqueToast({
      title: `Moved ${count} ${count === 1 ? 'file' : 'files'} to Trash`,
      tone: 'info',
    });
  };

  const handleBulkMove = (folderId: string) => {
    if (!folderId) return;
    const count = selectedIds.length;
    for (const id of selectedIds) actions.onMoveSceneToFolder(id, folderId);
    setSelectedIds([]);
    emitCalqueToast({
      title: `Moved ${count} ${count === 1 ? 'file' : 'files'}`,
      description: folderNameById.get(folderId) || 'Target folder',
      tone: 'success',
    });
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
    if (!trimmed) {
      setNewSubfolderError('Enter a folder name.');
      return;
    }
    actions.onCreateFolder(trimmed, currentFolder?.id || null);
    emitCalqueToast({
      title: scopedFolderId ? 'Subfolder created' : 'Folder created',
      description: trimmed,
      tone: 'success',
    });
    setNewSubfolderName('');
    setNewSubfolderError(undefined);
    setNewSubfolderOpen(false);
  };

  const handleConfirmRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setRenameError('Enter a file title.');
      return;
    }
    actions.onRenameScene(renameTarget.id, trimmed);
    emitCalqueToast({
      title: 'File renamed',
      description: trimmed,
      tone: 'success',
    });
    setRenameTarget(null);
    setRenameError(undefined);
  };

  const handleConfirmMove = (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTarget || !moveFolderDraft) return;
    actions.onMoveSceneToFolder(moveTarget.id, moveFolderDraft);
    emitCalqueToast({
      title: 'File moved',
      description: `Moved "${moveTarget.title}" to ${folderNameById.get(moveFolderDraft) || 'folder'}`,
      tone: 'success',
    });
    setMoveTarget(null);
  };

  const folderOptions = useMemo(
    () => data.folders.map((f) => ({ value: f.id, label: f.name })),
    [data.folders]
  );

  const sortOptions = useMemo(
    () => [
      { value: 'updated', label: 'Last Modified' },
      { value: 'title', label: 'Title (A–Z)' },
      { value: 'elements', label: 'Item Count' },
    ],
    []
  );

  const isHydrating = Boolean(data.isWorkspaceHydrating);
  const loadError = data.workspaceLoadError;
  const hasActiveFilter = searchQuery.trim().length > 0 || filterKind !== 'all';
  const showEmptyState = !isHydrating && filteredFiles.length === 0;

  return (
    <TooltipProvider delayDuration={150}>
      <AppWorkspaceShell
        router={router}
        data={data}
        actions={actions}
        breadcrumbs={breadcrumbs}
      >
        <div
          data-testid={scopedFolderId ? 'page-app-folder-detail' : 'page-app-files'}
          className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6"
        >
          {/* Page Heading + Single Primary CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--velum-border)] pb-4">
            <div className="min-w-0 space-y-1">
              <h1 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[var(--velum-ink)] truncate">
                {currentFolder ? currentFolder.name : 'Workspace Files'}
              </h1>
              <p className="text-[12.5px] text-[var(--velum-ink-muted)] font-mono-tabular tabular-nums">
                {filteredFiles.length} {filteredFiles.length === 1 ? 'file' : 'files'} ·{' '}
                {visibleSubfolders.length} {visibleSubfolders.length === 1 ? 'folder' : 'folders'}
                {scopedFolderId ? ' · Drag any file onto a folder to organize' : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                size="sm"
                data-testid="files-new-folder-btn"
                onClick={() => {
                  setNewSubfolderName('');
                  setNewSubfolderError(undefined);
                  setNewSubfolderOpen(true);
                }}
              >
                <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{scopedFolderId ? 'New Subfolder' : 'New Folder'}</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                data-testid="files-new-doc-btn"
                onClick={() => actions.onCreateDocumentFile({ folderId: scopedFolderId })}
              >
                <FileText className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" aria-hidden="true" />
                <span>New Document</span>
              </Button>
              <Button
                variant={showEmptyState ? 'secondary' : 'primary'}
                size="sm"
                data-testid="files-new-diagram-btn"
                onClick={() =>
                  actions.onCreateDiagramFile({ folderId: scopedFolderId, appType: 'architect' })
                }
              >
                <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
                <span>New Diagram</span>
              </Button>
            </div>
          </div>

          {/* Recoverable Error */}
          {loadError && (
            <ErrorState
              title="Unable to load workspace files"
              message={loadError}
              onRetry={actions.onRetryWorkspaceLoad}
              retrying={isHydrating}
              testId="files-error-state"
            />
          )}

          {/* Folder Context Editor (when scoped inside a folder) */}
          {currentFolder && (
            <div className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--shadow-l1)] p-4">
              <Field
                label="Folder AI Context & Notes"
                hint="Shared architecture guidelines automatically included in AI Workspace prompts for files in this folder."
              >
                <Input
                  type="text"
                  value={data.folderContexts[currentFolder.id] || ''}
                  onChange={(e) => actions.onUpdateFolderContext(currentFolder.id, e.target.value)}
                  placeholder="Add architecture guidelines or system context shared by files in this folder…"
                />
              </Field>
            </div>
          )}

          {/* Compact Folder Chips (Drop Targets for Drag-and-Drop Organization) */}
          {visibleSubfolders.length > 0 && (
            <section className="flex flex-wrap items-center gap-2">
              {visibleSubfolders.map((folder) => {
                const count = data.scenes.filter(
                  (s) => !s.isTrashed && !s.isArchived && s.folderId === folder.id
                ).length;
                const isDropTarget = dropTargetFolderId === folder.id;
                const folderColors = getFolderIdentityColors(folder.name);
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
                      if (sceneId) {
                        actions.onMoveSceneToFolder(sceneId, folder.id);
                        emitCalqueToast({
                          title: 'Moved to folder',
                          description: folder.name,
                          tone: 'success',
                        });
                      }
                      setDraggedSceneId(null);
                      setDropTargetFolderId(null);
                    }}
                    onClick={() =>
                      router.navigate('app-folder-detail', { resourceId: folder.id })
                    }
                    className={cn(
                      'h-8 px-2.5 rounded-[7px] border inline-flex items-center gap-2 cursor-pointer max-w-full',
                      'transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]',
                      isDropTarget
                        ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]'
                        : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)]'
                    )}
                    style={!isDropTarget ? { backgroundColor: folderColors.soft } : undefined}
                  >
                    <HdFolderGlyph colorVar={folderColors.color} size={15} />
                    <span className="text-[12.5px] font-medium text-[var(--velum-ink)] truncate">
                      {folder.name}
                    </span>
                    <span className="tabular-nums text-[11.5px] text-[var(--velum-ink-secondary)] shrink-0">
                      {count}
                    </span>
                  </button>
                );
              })}
            </section>
          )}

          {/* Single-Row Linear / Notion Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 border-b border-[var(--velum-border)] pb-0">
            <Tabs
              value={filterKind}
              onValueChange={(val) => {
                setFilterKind(val as typeof filterKind);
                setSelectedIds([]);
              }}
            >
              <TabsList variant="underline" aria-label="Filter files" className="border-b-0 gap-3 sm:gap-5 flex-nowrap overflow-x-auto no-scrollbar max-w-full">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'docs', label: 'Docs' },
                    { id: 'diagrams', label: 'Diagrams' },
                    { id: 'starred', label: 'Starred' },
                    { id: 'shared', label: 'Shared' },
                    { id: 'archived', label: 'Archived' },
                  ] as const
                ).map((f) => (
                  <TabsTrigger
                    key={f.id}
                    value={f.id}
                    data-testid={`files-filter-${f.id}`}
                    className="text-[12.5px] sm:text-[13px] shrink-0"
                  >
                    {f.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2 min-w-0 pb-2">
              <div className="relative flex-1 min-w-[180px] sm:max-w-[260px]">
                <Search
                  className="size-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  aria-label="Search files"
                  data-testid="files-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search files…"
                  className="h-8 min-h-[36px] sm:min-h-[32px] pl-8 pr-2.5 text-[12.5px]"
                />
              </div>

              <Select
                ariaLabel="Sort files"
                value={sortBy}
                onChange={(val) => setSortBy(val as FileSortField)}
                options={sortOptions}
                className="w-[140px]"
              />

              <ToggleGroup
                type="single"
                aria-label="View mode"
                value={viewMode}
                onValueChange={(val) => {
                  if (val === 'list' || val === 'grid') setViewMode(val);
                }}
              >
                <Tooltip>
                  <TooltipTrigger asChild>
                    <ToggleGroupItem
                      value="list"
                      aria-label="List view"
                      data-testid="files-view-list"
                    >
                      <List className="size-3.5" aria-hidden="true" />
                    </ToggleGroupItem>
                  </TooltipTrigger>
                  <TooltipContent>List view</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <ToggleGroupItem
                      value="grid"
                      aria-label="Grid view"
                      data-testid="files-view-grid"
                    >
                      <Grid className="size-3.5" aria-hidden="true" />
                    </ToggleGroupItem>
                  </TooltipTrigger>
                  <TooltipContent>Grid view</TooltipContent>
                </Tooltip>
              </ToggleGroup>
            </div>
          </div>

          {/* Bulk Actions Strip */}
          {selectedIds.length > 0 && (
            <div
              data-testid="files-bulk-bar"
              className="px-3.5 py-2.5 rounded-[10px] border border-[var(--velum-accent-brand)]/35 bg-[var(--velum-accent-brand-soft)] flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
            >
              <span className="font-medium font-mono-tabular tabular-nums text-[var(--velum-ink)]">
                {selectedIds.length} selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  ariaLabel="Move selected files to folder"
                  value=""
                  placeholder="Move to folder…"
                  options={folderOptions}
                  onChange={handleBulkMove}
                  className="w-[170px]"
                />
                <Button variant="secondary" size="xs" onClick={handleBulkArchive}>
                  {filterKind === 'archived' ? 'Restore' : 'Archive'}
                </Button>
                <Button variant="danger" size="xs" onClick={handleBulkDelete}>
                  Delete
                </Button>
                <Button variant="ghost" size="xs" onClick={() => setSelectedIds([])}>
                  Clear
                </Button>
              </div>
            </div>
          )}

          {/* Skeleton / Empty / Populated Files View */}
          {isHydrating && filteredFiles.length === 0 ? (
            viewMode === 'list' ? (
              <SkeletonTableRows rows={6} columns={6} />
            ) : (
              <SkeletonCardGrid count={6} columnsClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" />
            )
          ) : filteredFiles.length === 0 ? (
            hasActiveFilter ? (
              <EmptyState
                icon={<Search className="w-5 h-5" />}
                title="No matching files"
                description="No files match your active filter or search query. Reset filters to view all files."
                actionLabel="Reset filters"
                onAction={() => {
                  setSearchQuery('');
                  setFilterKind('all');
                  setSelectedIds([]);
                }}
                secondaryActionSlot={
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() =>
                      actions.onCreateDiagramFile({
                        folderId: scopedFolderId,
                        appType: 'architect',
                      })
                    }
                  >
                    New Diagram
                  </Button>
                }
                testId="files-empty-filtered"
              />
            ) : (
              <EmptyState
                icon={<FileText className="w-5 h-5" />}
                title={currentFolder ? `No files in ${currentFolder.name}` : 'No files yet'}
                description="Create a technical specification or architecture diagram to start collaborating."
                actionLabel="New Diagram"
                onAction={() =>
                  actions.onCreateDiagramFile({
                    folderId: scopedFolderId,
                    appType: 'architect',
                  })
                }
                secondaryActionSlot={
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => actions.onCreateDocumentFile({ folderId: scopedFolderId })}
                  >
                    New Document
                  </Button>
                }
                testId="files-empty-state"
              />
            )
          ) : viewMode === 'list' ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10 px-3">
                    <Checkbox
                      aria-label="Select all visible files"
                      checked={
                        filteredFiles.length > 0 && selectedIds.length === filteredFiles.length
                          ? true
                          : selectedIds.length > 0
                            ? 'indeterminate'
                            : false
                      }
                      onCheckedChange={(checked) => {
                        if (checked) setSelectedIds(filteredFiles.map((f) => f.id));
                        else setSelectedIds([]);
                      }}
                    />
                  </TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden md:table-cell">Folder</TableHead>
                  <TableHead numeric className="hidden sm:table-cell">
                    Objects
                  </TableHead>
                  <TableHead className="hidden sm:table-cell">Updated</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredFiles.map((scene) => {
                  const selected = selectedIds.includes(scene.id);
                  const elCount = (scene.elements || []).filter((e) => !e.isDeleted).length;
                  return (
                    <TableRow
                      key={scene.id}
                      draggable
                      data-testid={`file-row-${scene.id}`}
                      data-state={selected ? 'selected' : undefined}
                      onDragStart={(e) => {
                        setDraggedSceneId(scene.id);
                        e.dataTransfer.setData('text/plain', scene.id);
                      }}
                      onDragEnd={() => {
                        setDraggedSceneId(null);
                        setDropTargetFolderId(null);
                      }}
                    >
                      <TableCell className="w-10 px-3">
                        <div className="inline-flex min-h-[36px] sm:min-h-[28px] items-center justify-center">
                          <Checkbox
                            aria-label={`Select ${scene.title}`}
                            checked={selected}
                            onCheckedChange={() => toggleSelect(scene.id)}
                          />
                        </div>
                      </TableCell>

                      <TableCell className="max-w-[220px] sm:max-w-[360px]">
                        <button
                          type="button"
                          onClick={() => actions.onOpenFile(scene.id, 'split')}
                          className="w-full text-left flex items-center gap-2.5 min-w-0 cursor-pointer group rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                        >
                          <HdStudioBadge appType={scene.appType || 'architect'} size={20} />
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-medium text-[var(--velum-ink)] truncate group-hover:text-[var(--velum-accent-brand)] transition-colors">
                              {scene.title}
                            </div>
                            <div className="text-[11.5px] text-[var(--velum-ink-muted)] truncate mt-0.5 flex items-center gap-1.5">
                              <StudioIdentityBadge appType={scene.appType || 'architect'} size="xs" />
                              <Badge variant={scene.proposalMarkdown ? 'accent' : 'neutral'} className="text-[10.5px] py-0 px-1.5">
                                {scene.proposalMarkdown ? 'Doc + Canvas' : 'Canvas'}
                              </Badge>
                              {scene.shareMode && scene.shareMode !== 'private' && (
                                <Badge variant="success" className="text-[10.5px] py-0 px-1.5 capitalize">
                                  {scene.shareMode}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </button>
                      </TableCell>

                      <TableCell className="hidden md:table-cell text-[var(--velum-ink-secondary)] max-w-[170px]">
                        {(() => {
                          const fName = folderNameById.get(scene.folderId) || 'Root';
                          const fc = getFolderIdentityColors(fName);
                          return (
                            <span
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] text-[11.5px] font-medium max-w-full"
                              style={{ backgroundColor: fc.soft, color: 'var(--velum-ink)' }}
                            >
                              <HdFolderGlyph colorVar={fc.color} size={13} />
                              <span className="truncate">{fName}</span>
                            </span>
                          );
                        })()}
                      </TableCell>

                      <TableCell numeric className="hidden sm:table-cell text-[var(--velum-ink-secondary)]">
                        {elCount}
                      </TableCell>

                      <TableCell className="hidden sm:table-cell font-mono-tabular tabular-nums text-[12px] text-[var(--velum-ink-muted)] whitespace-nowrap">
                        {formatUpdatedAt(scene.updatedAt)}
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={scene.isFavorite ? 'Unstar file' : 'Star file'}
                            onClick={() => {
                              actions.onToggleFavorite(scene.id);
                              emitCalqueToast({
                                title: scene.isFavorite ? 'Removed from Starred' : 'Added to Starred',
                                description: scene.title,
                                tone: 'info',
                                durationMs: 2000,
                              });
                            }}
                            className={cn(
                              'hidden sm:inline-flex min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] sm:h-7 sm:w-7',
                              'sm:opacity-75 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                            )}
                          >
                            <Star
                              className={cn(
                                'w-3.5 h-3.5',
                                scene.isFavorite
                                  ? 'fill-[var(--velum-brass)] text-[var(--velum-brass)]'
                                  : 'text-[var(--velum-ink-muted)]'
                              )}
                            />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Inspect file metadata"
                            onClick={() => setInspectSceneId(scene.id)}
                            className={cn(
                              'hidden sm:inline-flex min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] sm:h-7 sm:w-7',
                              'sm:opacity-75 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                            )}
                          >
                            <Info className="w-3.5 h-3.5" />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                data-testid={`file-menu-btn-${scene.id}`}
                                aria-label="File actions"
                                className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] sm:h-7 sm:w-7"
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              data-testid={`file-context-menu-${scene.id}`}
                            >
                              <DropdownMenuItem
                                onSelect={() => actions.onOpenFile(scene.id, 'split')}
                              >
                                Open Split Editor
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => actions.onOpenFile(scene.id, 'document')}
                              >
                                Open Document Only
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => actions.onOpenFile(scene.id, 'canvas')}
                              >
                                Open Canvas Only
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onSelect={() => {
                                  actions.onToggleFavorite(scene.id);
                                  emitCalqueToast({
                                    title: scene.isFavorite
                                      ? 'Removed from Starred'
                                      : 'Added to Starred',
                                    description: scene.title,
                                    tone: 'info',
                                    durationMs: 2000,
                                  });
                                }}
                              >
                                <Star
                                  className={cn(
                                    'w-3.5 h-3.5',
                                    scene.isFavorite
                                      ? 'fill-[var(--velum-brass)] text-[var(--velum-brass)]'
                                      : ''
                                  )}
                                />
                                <span>{scene.isFavorite ? 'Unstar' : 'Star'}</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => setInspectSceneId(scene.id)}>
                                <Info className="w-3.5 h-3.5" />
                                <span>Inspect Metadata</span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onSelect={() => {
                                  const app = scene.appType || 'architect';
                                  const url =
                                    app === 'architect'
                                      ? `${window.location.origin}/app/schema/files/${scene.id}`
                                      : `${window.location.origin}/app/${app}?scene=${encodeURIComponent(scene.id)}`;
                                  void navigator.clipboard?.writeText(url);
                                  emitCalqueToast({
                                    title: 'Link copied',
                                    description: scene.title,
                                    tone: 'success',
                                    durationMs: 2000,
                                  });
                                }}
                              >
                                <Link2 className="w-3.5 h-3.5" />
                                <span>Copy Link</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => {
                                  setRenameTarget(scene);
                                  setRenameDraft(scene.title);
                                  setRenameError(undefined);
                                }}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Rename</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => {
                                  actions.onDuplicateScene(scene.id);
                                  emitCalqueToast({
                                    title: 'File duplicated',
                                    description: `${scene.title} (Copy)`,
                                    tone: 'success',
                                  });
                                }}
                              >
                                <Copy className="w-3.5 h-3.5" />
                                <span>Duplicate</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => {
                                  setMoveTarget(scene);
                                  setMoveFolderDraft(scene.folderId || data.folders[0]?.id || '');
                                }}
                              >
                                <FolderInput className="w-3.5 h-3.5" />
                                <span>Move to folder</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => {
                                  const restore = Boolean(scene.isArchived);
                                  actions.onArchiveScene(scene.id, restore);
                                  emitCalqueToast({
                                    title: restore ? 'File restored' : 'File archived',
                                    description: scene.title,
                                    tone: 'info',
                                  });
                                }}
                              >
                                <Archive className="w-3.5 h-3.5" />
                                <span>{scene.isArchived ? 'Restore' : 'Archive'}</span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => {
                                  actions.onTrashScene(scene.id, false);
                                  emitCalqueToast({
                                    title: 'Moved to Trash',
                                    description: scene.title,
                                    tone: 'info',
                                  });
                                }}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
                    className={cn(
                      'rounded-[12px] border overflow-hidden flex flex-col bg-[var(--velum-surface)] shadow-[var(--shadow-l1)] transition-colors duration-150 min-w-0',
                      selected
                        ? 'border-[var(--velum-accent-brand)] ring-1 ring-[var(--velum-accent-brand)]'
                        : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)]'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => actions.onOpenFile(scene.id, 'split')}
                      aria-label={`Open ${scene.title}`}
                      className="h-32 w-full bg-[var(--velum-canvas-bg)] border-b border-[var(--velum-border)] p-2 cursor-pointer block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--velum-accent-brand)]"
                    >
                      <SceneThumbnailSVG
                        elements={activeEls}
                        backgroundColor="var(--velum-canvas-bg)"
                        theme={data.theme}
                      />
                    </button>
                    <div className="p-3 flex items-start justify-between gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => actions.onOpenFile(scene.id, 'split')}
                        className="min-w-0 text-left flex-1 cursor-pointer rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <HdStudioBadge appType={scene.appType || 'architect'} size={15} />
                          <span className="text-[13px] font-medium text-[var(--velum-ink)] truncate">
                            {scene.title}
                          </span>
                        </div>
                        <div className="text-[11.5px] text-[var(--velum-ink-muted)] font-mono-tabular tabular-nums mt-1 truncate flex items-center gap-1.5">
                          <StudioIdentityBadge appType={scene.appType || 'architect'} size="xs" />
                          <span className="truncate">
                            · {folderNameById.get(scene.folderId) || 'Workspace'} · {activeEls.length}
                          </span>
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Select ${scene.title}`}
                          aria-pressed={selected}
                          onClick={() => toggleSelect(scene.id)}
                          className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] sm:h-7 sm:w-7"
                        >
                          {selected ? (
                            <CheckSquare className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" />
                          ) : (
                            <Square className="w-3.5 h-3.5" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Inspect metadata"
                          onClick={() => setInspectSceneId(scene.id)}
                          className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] sm:h-7 sm:w-7"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Create Folder / Subfolder Dialog */}
        <Dialog open={newSubfolderOpen} onOpenChange={setNewSubfolderOpen}>
          <DialogContent size="sm">
            <DialogHeader>
              <DialogTitle>{scopedFolderId ? 'New Subfolder' : 'New Folder'}</DialogTitle>
              <DialogDescription>
                Group related architecture diagrams, RFC specs, and AI guidelines together.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateSubfolder}>
              <DialogBody className="space-y-3">
                <Field
                  label={scopedFolderId ? 'Subfolder Name' : 'Folder Name'}
                  required
                  error={newSubfolderError}
                >
                  <Input
                    type="text"
                    autoFocus
                    value={newSubfolderName}
                    onChange={(e) => {
                      setNewSubfolderName(e.target.value);
                      if (newSubfolderError) setNewSubfolderError(undefined);
                    }}
                    placeholder={scopedFolderId ? 'e.g. RFC Drafts' : 'e.g. Core Platform'}
                  />
                </Field>
              </DialogBody>
              <DialogFooter>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setNewSubfolderOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Create
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Rename File Dialog */}
        <Dialog
          open={Boolean(renameTarget)}
          onOpenChange={(open) => {
            if (!open) setRenameTarget(null);
          }}
        >
          <DialogContent size="sm">
            <DialogHeader>
              <DialogTitle>Rename File</DialogTitle>
              <DialogDescription>Update the display title across the workspace.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleConfirmRename}>
              <DialogBody className="space-y-3">
                <Field label="File Title" required error={renameError}>
                  <Input
                    type="text"
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => {
                      setRenameDraft(e.target.value);
                      if (renameError) setRenameError(undefined);
                    }}
                    placeholder="Enter file title"
                  />
                </Field>
              </DialogBody>
              <DialogFooter>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setRenameTarget(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Save Title
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Move to Folder Dialog */}
        <Dialog
          open={Boolean(moveTarget)}
          onOpenChange={(open) => {
            if (!open) setMoveTarget(null);
          }}
        >
          <DialogContent size="sm">
            <DialogHeader>
              <DialogTitle>Move File to Folder</DialogTitle>
              <DialogDescription className="truncate">
                {moveTarget?.title}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleConfirmMove}>
              <DialogBody className="space-y-3">
                <Field label="Destination Folder">
                  <Select
                    ariaLabel="Destination folder"
                    value={moveFolderDraft}
                    onChange={setMoveFolderDraft}
                    options={folderOptions}
                    className="w-full"
                  />
                </Field>
              </DialogBody>
              <DialogFooter>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setMoveTarget(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={!moveFolderDraft}>
                  Move File
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Metadata & Modification History Drawer */}
        <Drawer
          open={Boolean(inspectedScene)}
          onOpenChange={(open) => {
            if (!open) setInspectSceneId(null);
          }}
        >
          <DrawerContent side="right" data-testid="file-metadata-drawer">
            {inspectedScene && (
              <>
                <DrawerHeader>
                  <DrawerTitle className="truncate">{inspectedScene.title}</DrawerTitle>
                  <DrawerDescription>File metadata and saved version checkpoints</DrawerDescription>
                </DrawerHeader>
                <DrawerBody className="space-y-5">
                  <div className="space-y-2.5 text-[12.5px] border-b border-[var(--velum-border)] pb-4 font-mono-tabular tabular-nums">
                    <div className="flex justify-between gap-2 min-w-0">
                      <span className="text-[var(--velum-ink-muted)] shrink-0">File ID</span>
                      <span className="truncate text-[var(--velum-ink)]">{inspectedScene.id}</span>
                    </div>
                    <div className="flex justify-between gap-2 min-w-0">
                      <span className="text-[var(--velum-ink-muted)] shrink-0">Folder</span>
                      <span className="truncate text-[var(--velum-ink)]">
                        {folderNameById.get(inspectedScene.folderId) || 'Root'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 min-w-0">
                      <span className="text-[var(--velum-ink-muted)] shrink-0">Author</span>
                      <span className="truncate text-[var(--velum-ink)]">
                        {inspectedScene.author}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 min-w-0">
                      <span className="text-[var(--velum-ink-muted)] shrink-0">Last Modified</span>
                      <span className="text-[var(--velum-ink)]">{inspectedScene.updatedAt}</span>
                    </div>
                    <div className="flex justify-between gap-2 min-w-0">
                      <span className="text-[var(--velum-ink-muted)] shrink-0">
                        Canvas Elements
                      </span>
                      <span className="text-[var(--velum-ink)]">
                        {(inspectedScene.elements || []).filter((e) => !e.isDeleted).length}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 min-w-0 items-center">
                      <span className="text-[var(--velum-ink-muted)] shrink-0">Share Policy</span>
                      <Badge variant="neutral">{inspectedScene.shareMode || 'private'}</Badge>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Modification History
                    </div>
                    {(inspectedScene.versions || []).length === 0 ? (
                      <p className="text-[12.5px] text-[var(--velum-ink-muted)]">
                        No manual version checkpoints yet. Open the file editor to create named
                        snapshots.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--velum-border)] rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] overflow-hidden">
                        {(inspectedScene.versions || []).slice(0, 8).map((v) => (
                          <div key={v.id} className="p-3 text-[12px] space-y-0.5">
                            <div className="font-medium text-[var(--velum-ink)] truncate">
                              {v.label}
                            </div>
                            <div className="text-[11px] text-[var(--velum-ink-muted)] font-mono-tabular tabular-nums">
                              {v.author} · {v.timestamp} · {v.elements.length} items
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </DrawerBody>
                <DrawerFooter>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setInspectSceneId(null)}
                  >
                    Close
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      const id = inspectedScene.id;
                      setInspectSceneId(null);
                      actions.onOpenFile(id, 'split');
                    }}
                  >
                    Open in Editor
                  </Button>
                </DrawerFooter>
              </>
            )}
          </DrawerContent>
        </Drawer>
      </AppWorkspaceShell>
    </TooltipProvider>
  );
}
