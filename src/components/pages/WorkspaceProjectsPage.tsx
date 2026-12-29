import React, { useMemo, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import poppy from '../../../calque-studio/assets/poppy.webp';
import swallowtail from '../../../calque-studio/assets/swallowtail.webp';
import { StudioSymbol } from '../icons/StudioSymbol';
import { SUB_APP_DEFINITIONS, SUB_APP_ORDER } from '../../utils/subAppEngine';
import { getProjectStatusStyle } from '../../utils/studioIdentity';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import {
  computeSpaceHealthMetrics,
  createProjectSpace,
  toggleBoardInSpace,
} from '../../utils/projectSpacesEngine';
import {
  Badge,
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
  DropdownMenuTrigger,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Select,
  SkeletonCardGrid,
  SkeletonDetail,
  Textarea,
  emitCalqueToast,
} from '../ui';
import { cn } from '../../utils/cn';
import {
  FolderOpen,
  ListFilter,
  LayoutGrid,
  MoreHorizontal,
  List,
  ArrowRight,
  FileText,
  FolderKanban,
  Plus,
  Trash2,
  Users,
  Pencil,
  Search,
} from 'lucide-react';

interface WorkspaceProjectsPageProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
  projectId?: string;
}

export function WorkspaceProjectsPage({
  router,
  data,
  actions,
  projectId,
}: WorkspaceProjectsPageProps) {
  const [section, setSection] = useState('Files');
  const [grid, setGrid] = useState(false);
  const [filter, setFilter] = useState<keyof typeof SUB_APP_DEFINITIONS | ''>('');
  const [details, setDetails] = useState(false);
  React.useEffect(() => {
    setSection('Files');
    setFilter('');
    setDetails(false);
    setAttachFileId('');
    setProjectNoteDraft('');
    setProjectNoteError(undefined);
  }, [projectId]);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [description, setDescription] = useState('');
  const [targetQuarter, setTargetQuarter] = useState('Q1 2027');
  const [attachFileId, setAttachFileId] = useState('');
  const [projectNoteDraft, setProjectNoteDraft] = useState('');
  const [projectNoteError, setProjectNoteError] = useState<string | undefined>();
  const [searchQuery, setSearchQuery] = useState('');
  const [renameTargetId, setRenameTargetId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | undefined>();
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const openRenameDialog = (proj: { id: string; name: string }) => {
    setRenameTargetId(proj.id);
    setRenameValue(proj.name);
    setRenameError(undefined);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenameError('Enter a project name.');
      return;
    }
    if (!renameTargetId) return;
    actions.onUpdateProjectSpaces(
      data.projectSpaces.map((p) => (p.id === renameTargetId ? { ...p, name: trimmed } : p))
    );
    emitCalqueToast({ title: 'Project renamed', description: trimmed, tone: 'success' });
    setRenameTargetId(null);
  };

  const handleConfirmDeleteProject = () => {
    if (!deleteTargetId) return;
    const removed = data.projectSpaces.find((p) => p.id === deleteTargetId);
    if (!removed) {
      setDeleteTargetId(null);
      return;
    }
    const previousSpaces = data.projectSpaces;
    actions.onUpdateProjectSpaces(data.projectSpaces.filter((p) => p.id !== deleteTargetId));
    setDeleteTargetId(null);
    emitCalqueToast({
      title: 'Project deleted',
      description: removed.name,
      tone: 'info',
      actionLabel: 'Undo',
      onAction: () => actions.onUpdateProjectSpaces(previousSpaces),
    });
    if (projectId === removed.id) {
      router.navigate('app-projects');
    }
  };

  const formatRiskLabel = (risk: string) =>
    risk
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());

  const activeProjectsList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.projectSpaces;
    return data.projectSpaces.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.owner || '').toLowerCase().includes(q)
    );
  }, [data.projectSpaces, searchQuery]);

  const selectedProject = useMemo(
    () => (projectId ? data.projectSpaces.find((p) => p.id === projectId) || null : null),
    [data.projectSpaces, projectId]
  );

  const isHydrating = Boolean(data.isWorkspaceHydrating);
  const loadError = data.workspaceLoadError;

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Enter a project name.');
      return;
    }
    const created = createProjectSpace({
      name: trimmed,
      description:
        description.trim() || 'Technical architecture, specs, and collaborative diagrams.',
      owner: data.user?.displayName || 'Workspace Lead',
      targetQuarter: targetQuarter.trim() || 'Q1 2027',
    });
    actions.onUpdateProjectSpaces([created, ...data.projectSpaces]);
    emitCalqueToast({
      title: 'Project created',
      description: created.name,
      tone: 'success',
    });
    setName('');
    setNameError(undefined);
    setDescription('');
    setCreateOpen(false);
    router.navigate('app-project-detail', { resourceId: created.id });
  };

  if (projectId && isHydrating && !selectedProject) {
    return (
      <AppWorkspaceShell
        router={router}
        data={data}
        actions={actions}
        breadcrumbs={[
          { label: 'Workspace', onClick: () => router.navigate('app-home') },
          { label: 'Projects', onClick: () => router.navigate('app-projects') },
          { label: 'Loading…' },
        ]}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
          <SkeletonDetail />
        </div>
      </AppWorkspaceShell>
    );
  }

  if (projectId && !selectedProject) {
    return (
      <AppWorkspaceShell
        router={router}
        data={data}
        actions={actions}
        breadcrumbs={[
          { label: 'Workspace', onClick: () => router.navigate('app-home') },
          { label: 'Projects', onClick: () => router.navigate('app-projects') },
          { label: 'Not Found' },
        ]}
      >
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-4">
          {loadError ? (
            <ErrorState
              title="Unable to load project"
              message={loadError}
              onRetry={actions.onRetryWorkspaceLoad}
              retrying={isHydrating}
            />
          ) : (
            <EmptyState
              icon={<FolderKanban className="w-5 h-5" />}
              title="Project not found"
              description={`The requested project ID "${projectId}" could not be located in this workspace.`}
              actionLabel="Back to Projects"
              onAction={() => router.navigate('app-projects')}
              testId="project-not-found-empty"
            />
          )}
        </div>
      </AppWorkspaceShell>
    );
  }

  if (selectedProject) {
    const metrics = computeSpaceHealthMetrics(selectedProject, data.scenes);
    const projectFiles = data.scenes.filter(
      (s) => !s.isTrashed && !s.isArchived && selectedProject.boardIds.includes(s.id)
    );
    const attachableFiles = data.scenes.filter(
      (s) => !s.isTrashed && !s.isArchived && !selectedProject.boardIds.includes(s.id)
    );
    const attachableOptions = attachableFiles.map((f) => ({
      value: f.id,
      label: f.title,
    }));

    const handleSaveMemoryRule = (e: React.FormEvent) => {
      e.preventDefault();
      const text = projectNoteDraft.trim();
      if (!text) {
        setProjectNoteError('Enter a convention or architecture constraint before saving.');
        return;
      }
      const nextEntry = {
        id: `mem_${Date.now()}`,
        scopeKey: selectedProject.id,
        kind: 'convention' as const,
        title: selectedProject.name,
        content: text,
        tags: [],
        enabled: true,
        updatedAt: new Date().toISOString(),
      };
      actions.onChangeMemoryEntries([nextEntry, ...data.memoryEntries]);
      setProjectNoteDraft('');
      setProjectNoteError(undefined);
      emitCalqueToast({
        title: 'Project context rule saved',
        description: selectedProject.name,
        tone: 'success',
      });
    };

    const projectMemories = data.memoryEntries.filter(
      (m) => m.scopeKey === selectedProject.id || m.title === selectedProject.name
    );

    const folders = data.folders.filter(folder => projectFiles.some(file => file.folderId === folder.id));
    const visibleFiles = projectFiles.filter(file => !filter || filter === (file.appType || 'architect'));
    const byActivity = section === 'Activity';
    if (byActivity) visibleFiles.sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));
    const updated = (value: string) => {
      const date = Date.parse(value);
      if (!Number.isFinite(date)) return value || '—';
      const minutes = Math.max(0, Math.floor((Date.now() - date) / 60000));
      if (minutes < 1) return 'Just now';
      if (minutes < 60) return `${minutes} min ago`;
      if (minutes < 1440) return `${Math.floor(minutes / 60)} hr ago`;
      return new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    };

    return (
      <AppWorkspaceShell
        router={router}
        data={data}
        actions={actions}
        breadcrumbs={[
          { label: 'Projects', onClick: () => router.navigate('app-projects') },
          { label: selectedProject.name },
        ]}
      >
        <div
          data-testid="page-app-project-detail"
          className="mx-auto max-w-screen-2xl px-4 py-6 sm:px-6 lg:px-12 lg:py-8 text-[var(--velum-ink)]"
        >
          {loadError && (
            <ErrorState
              title="Unable to sync project data"
              message={loadError}
              onRetry={actions.onRetryWorkspaceLoad}
              retrying={isHydrating}
            />
          )}

          <header className="relative overflow-hidden rounded-2xl bg-[color-mix(in_srgb,var(--velum-surface),var(--studio-trace)_7%)] px-5 py-6 sm:px-9 sm:py-8 sm:min-h-48">
            <img src={poppy} alt="" className="absolute -right-[2%] top-1/2 w-[40.5%] -mt-[16%] -rotate-[13deg] pointer-events-none" />
            <img src={swallowtail} alt="" className="hidden sm:block absolute right-[39%] top-[17%] w-[8.4%] -rotate-[30deg] pointer-events-none" />
            <div className="relative w-3/5 sm:w-1/2">
              <Button size="xs" variant="ghost" className="-ml-2" onClick={() => router.navigate('app-projects')} aria-label="All projects">
                <FolderOpen size={16} /> Project
              </Button>
              <h1 className="truncate mt-2 text-3xl sm:text-[40px] leading-tight tracking-[-0.055em] font-semibold" title={selectedProject.name}>{selectedProject.name}</h1>
              <p className="mt-2 line-clamp-2 text-sm sm:text-base break-words">{selectedProject.description}</p>
            </div>
          </header>

          <div className="flex flex-wrap items-center justify-between gap-3 mt-6 mb-4">
            <div className="flex gap-4 sm:gap-8">
              {['Files', 'Folders', 'Activity'].map(item => (
                <Button key={item} size="sm" variant="ghost" aria-pressed={section === item}
                  className={cn('!px-0', section === item ? 'font-semibold' : 'font-normal')}
                  onClick={() => { setSection(item); setFilter(''); }}>{item}</Button>
              ))}
            </div>
            <div className="flex items-center flex-wrap gap-1 sm:gap-2">
              {section !== 'Folders' && <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" aria-label="Filter by studio">
                      <ListFilter size={16} /><span className="hidden sm:inline">{filter ? SUB_APP_DEFINITIONS[filter].name : 'Filter'}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setFilter('')}>All studios</DropdownMenuItem>
                    {SUB_APP_ORDER.map(id => <DropdownMenuItem key={id} onSelect={() => setFilter(id)}>
                      <StudioSymbol studio={id} />{SUB_APP_DEFINITIONS[id].name}
                    </DropdownMenuItem>)}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button variant="ghost" size="icon" aria-label="List view" aria-pressed={!grid} onClick={() => setGrid(false)}><List size={16} /></Button>
                <Button variant="ghost" size="icon" aria-label="Grid view" aria-pressed={grid} onClick={() => setGrid(true)}><LayoutGrid size={16} /></Button>
              </>}
              <Button variant="secondary" size="sm" onClick={() => setDetails(true)}><Users size={16} />Details</Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant={projectFiles.length ? 'primary' : 'secondary'} size="sm"><Plus size={16} />New file</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {SUB_APP_ORDER.map(id => (
                    <DropdownMenuItem key={id} onSelect={() => actions.onCreateDiagramFile({
                      projectId: selectedProject.id, appType: id,
                      title: id === 'architect' ? selectedProject.name + ' Diagram' : SUB_APP_DEFINITIONS[id].defaultTitle,
                    })}>
                      <StudioSymbol studio={id} />{SUB_APP_DEFINITIONS[id].name}{id === 'architect' && ' · New Diagram'}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuItem onSelect={() => actions.onCreateDocumentFile({
                    projectId: selectedProject.id, title: selectedProject.name + ' Spec',
                  })}><FileText size={16} />New Project Doc</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {section === 'Folders' ? (
            folders.length ? folders.map(folder => (
              <Button key={folder.id} variant="ghost" className="w-full justify-start" onClick={() => router.navigate('app-folder-detail', { resourceId: folder.id })}>
                <FolderOpen size={16} /><span className="truncate">{folder.name}</span>
              </Button>
            )) : <EmptyState title="No folders yet" description="Folders appear here when they contain linked files." actionLabel="View files" onAction={() => setSection('Files')} />
          ) : projectFiles.length === 0 ? (
                <EmptyState
                  compact
                  icon={<FileText className="w-5 h-5" />}
                  title="No files linked to this project"
                  description="Create a project diagram or document, or attach an existing workspace file."
                  actionLabel="New Diagram"
                  onAction={() =>
                    actions.onCreateDiagramFile({
                      projectId: selectedProject.id,
                      appType: 'architect',
                      title: `${selectedProject.name} Diagram`,
                    })
                  }
                  secondaryActionSlot={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        actions.onCreateDocumentFile({
                          projectId: selectedProject.id,
                          title: `${selectedProject.name} Spec`,
                        })
                      }
                    >
                      New Project Doc
                    </Button>
                  }
                  testId="project-files-empty"
                />
          ) : !visibleFiles.length ? (
            <EmptyState title="No matching files" description="Try another studio or clear your filter." actionLabel="Clear filter" onAction={() => setFilter('')} />
          ) : (
            <div className="overflow-x-auto">
              {!grid && <div className="hidden md:grid grid-cols-[43%_18%_18%_1fr] px-3 h-9 rounded-md items-center text-xs text-[var(--velum-ink-muted)] bg-[var(--velum-surface-muted)]">
                <span>Name</span><span>Studio</span><span>Location</span><span>Last edited</span>
              </div>}
              <ul className={grid ? 'grid sm:grid-cols-2 xl:grid-cols-3 gap-3' : ''}>
                {visibleFiles.map(f => {
                  const app = f.appType || 'architect';
                  return (
                    <li key={f.id} className={cn('flex items-center min-w-0 px-3 border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)]', grid ? 'border rounded-xl py-3' : 'border-b')}>
                      <button type="button" onClick={() => actions.onOpenFile(f.id, 'split')}
                        className={cn('grid text-left min-w-0 flex-1 items-center min-h-[52px] py-2 text-[13px] rounded-md focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]', grid ? 'gap-2' : 'md:grid-cols-[44%_18.5%_18.5%_1fr]')}>
                        <span className="flex gap-3 items-center font-semibold min-w-0 pr-3"><StudioSymbol studio={app} /><span className="truncate">{f.title}</span></span>
                        <span className={cn('truncate', !grid && 'hidden md:block')}>{SUB_APP_DEFINITIONS[app].name}</span>
                        <span className={cn('text-xs text-[var(--velum-ink-muted)] truncate pr-2', !grid && 'hidden md:block')}>{folders.find(folder => folder.id === f.folderId)?.name || 'Workspace'}</span>
                        <span title={f.updatedAt} className="text-xs text-[var(--velum-ink-muted)] tabular-nums truncate">{byActivity && 'Edited '}{updated(f.updatedAt)}</span>
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Actions for ${f.title}`}><MoreHorizontal size={16} /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <div className="px-3 py-2 text-xs tabular-nums text-[var(--velum-ink-muted)]">
                            {f.elements.filter(element => !element.isDeleted).length} elements
                          </div>
                          <DropdownMenuItem onSelect={() => actions.onOpenFile(f.id, 'split')}>Open</DropdownMenuItem>
                          <DropdownMenuItem variant="destructive"
                          onSelect={() => {
                            actions.onUpdateProjectSpaces(
                              data.projectSpaces.map((p) =>
                                p.id === selectedProject.id
                                  ? toggleBoardInSpace(p, f.id)
                                  : p
                              )
                            );
                            emitCalqueToast({
                              title: 'Removed from project',
                              description: f.title,
                              tone: 'info',
                            });
                          }}
                          ><Trash2 size={16} />Remove from project</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </li>
                  );
                })}
              </ul>
              <p className="px-3 py-4 text-xs text-[var(--velum-ink-muted)] tabular-nums">{visibleFiles.length} {visibleFiles.length === 1 ? 'file' : 'files'}</p>
            </div>
          )}

          <Dialog open={details} onOpenChange={setDetails}>
            <DialogContent size="md">
              <DialogHeader>
                <DialogTitle className="truncate">{selectedProject.name}</DialogTitle>
                <DialogDescription className="break-words">{selectedProject.description}</DialogDescription>
              </DialogHeader>
              <DialogBody className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 pt-1 tabular-nums">
                <Badge variant="neutral">Owner: {selectedProject.owner}</Badge>
                <Badge variant="accent">Target: {selectedProject.targetQuarter || 'Active'}</Badge>
                <Badge
                  variant={
                    metrics.overallHealthScore >= 75
                      ? 'success'
                      : metrics.overallHealthScore >= 45
                        ? 'warning'
                        : 'danger'
                  }
                >
                  Health {metrics.overallHealthScore}/100 · {formatRiskLabel(metrics.riskLevel)}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => router.navigate('app-ai')}>Ask AI on Project</Button>
                <Button variant="secondary" size="sm" onClick={() => openRenameDialog(selectedProject)}>
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Rename</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  data-testid="project-detail-delete-btn"
                  onClick={() => setDeleteTargetId(selectedProject.id)}
                  className="text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </Button>
              </div>
                {attachableOptions.length > 0 && (
                  <div className="flex items-center gap-2 max-w-full">
                    <Select
                      ariaLabel="Link existing file to project"
                      value={attachFileId}
                      placeholder="Link existing file…"
                      options={attachableOptions}
                      onChange={setAttachFileId}
                      className="w-[200px] sm:w-[220px]"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!attachFileId}
                      onClick={() => {
                        if (!attachFileId) return;
                        const attached = attachableFiles.find((f) => f.id === attachFileId);
                        actions.onUpdateProjectSpaces(
                          data.projectSpaces.map((p) =>
                            p.id === selectedProject.id
                              ? toggleBoardInSpace(p, attachFileId)
                              : p
                          )
                        );
                        emitCalqueToast({
                          title: 'File linked to project',
                          description: attached?.title,
                          tone: 'success',
                        });
                        setAttachFileId('');
                      }}
                    >
                      Attach
                    </Button>
                  </div>
                )}
              <section className="border-t border-[var(--velum-border)] pt-4 space-y-3">
                <form onSubmit={handleSaveMemoryRule} className="space-y-2.5">
                  <Field
                    label="Project Architecture Context"
                    error={projectNoteError}
                  >
                    <Textarea
                      rows={2}
                      value={projectNoteDraft}
                      onChange={(e) => {
                        setProjectNoteDraft(e.target.value);
                        if (projectNoteError) setProjectNoteError(undefined);
                      }}
                      placeholder="Add stack constraints, SLA targets, or domain rules for AI…"
                      className="min-h-[68px]"
                    />
                  </Field>
                  <Button type="submit" variant="secondary" size="sm">
                    Save Context Rule
                  </Button>
                </form>

                <div className="border-t border-[var(--velum-border)] pt-2">
                  {projectMemories.length === 0 ? (
                    <div className="text-[12px] text-[var(--velum-ink-muted)] py-1">
                      No project-specific AI constraints yet.
                    </div>
                  ) : (
                    <ul className="divide-y divide-[var(--velum-border)]">
                      {projectMemories.map((m) => (
                        <li
                          key={m.id}
                          className="py-2 text-[12.5px] text-[var(--velum-ink-secondary)] leading-5 break-words"
                        >
                          {m.content}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>

              <section className="border-t border-[var(--velum-border)] pt-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[var(--velum-ink)] inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                    <span>Project Contributors</span>
                  </span>
                  <Badge variant="mono">{data.members.length}</Badge>
                </div>
                {data.members.length === 0 ? (
                  <div className="text-[12px] text-[var(--velum-ink-muted)] py-1">
                    Local Vault Owner (invite collaborators in Settings).
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--velum-border)]">
                    {data.members.slice(0, 5).map((m) => (
                      <div
                        key={m.id}
                        className="py-2 flex items-center justify-between gap-2 text-[12.5px] min-w-0"
                      >
                        <span className="truncate text-[var(--velum-ink)]">{m.name}</span>
                        <Badge variant="mono">{m.role}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </section>
              </DialogBody>
            </DialogContent>
          </Dialog>
        </div>
        {/* Rename Project Dialog */}
      <Dialog open={Boolean(renameTargetId)} onOpenChange={(o) => { if (!o) setRenameTargetId(null); }}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Rename project</DialogTitle>
            <DialogDescription>Update the display name for this project space.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRenameSubmit}>
            <DialogBody>
              <Field label="Project Name" required error={renameError}>
                <Input
                  type="text"
                  autoFocus
                  value={renameValue}
                  onChange={(e) => {
                    setRenameValue(e.target.value);
                    if (renameError) setRenameError(undefined);
                  }}
                />
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" size="sm" onClick={() => setRenameTargetId(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Save name
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Project Confirmation Dialog */}
      <Dialog open={Boolean(deleteTargetId)} onOpenChange={(o) => { if (!o) setDeleteTargetId(null); }}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Delete project?</DialogTitle>
            <DialogDescription>
              This removes the project grouping only. Linked files stay safe in your workspace.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="secondary" size="sm" onClick={() => setDeleteTargetId(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              data-testid="confirm-delete-project-btn"
              onClick={handleConfirmDeleteProject}
            >
              Delete project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppWorkspaceShell>
    );
  }

  return (
    <AppWorkspaceShell
      router={router}
      data={data}
      actions={actions}
      breadcrumbs={[
        { label: 'Workspace', onClick: () => router.navigate('app-home') },
        { label: 'Projects' },
      ]}
    >
      <div
        data-testid="page-app-projects"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--velum-border)] pb-4">
          <div className="min-w-0 space-y-1">
            <h1 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[var(--velum-ink)] truncate">
              Projects
            </h1>
            <p className="text-[13px] text-[var(--velum-ink-secondary)]">
              Organize linked diagrams, technical specs, and shared context per initiative.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto w-full sm:w-auto">
            {data.projectSpaces.length > 0 && (
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <Input
                  type="search"
                  aria-label="Search projects"
                  placeholder="Search projects…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 min-h-[32px] pl-8 text-[12.5px]"
                />
              </div>
            )}
            <Button
              variant={!isHydrating && data.projectSpaces.length === 0 ? 'secondary' : 'primary'}
              size="sm"
              data-testid="projects-new-btn"
              onClick={() => {
                setName('');
                setNameError(undefined);
                setDescription('');
                setCreateOpen(true);
              }}
              className="shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New Project</span>
            </Button>
          </div>
        </div>

        {loadError && (
          <ErrorState
            title="Unable to load projects"
            message={loadError}
            onRetry={actions.onRetryWorkspaceLoad}
            retrying={isHydrating}
            testId="projects-error-state"
          />
        )}

        {isHydrating && data.projectSpaces.length === 0 ? (
          <SkeletonCardGrid count={6} columnsClass="grid-cols-1 md:grid-cols-2 lg:grid-cols-3" />
        ) : data.projectSpaces.length === 0 ? (
          <EmptyState
            icon={<FolderKanban className="w-5 h-5" />}
            title="No project spaces yet"
            description="Group linked architecture diagrams, technical specs, and shared AI context into a project space."
            actionLabel="New Project"
            onAction={() => {
              setName('');
              setNameError(undefined);
              setDescription('');
              setCreateOpen(true);
            }}
            testId="projects-empty-state"
          />
        ) : activeProjectsList.length === 0 ? (
          <EmptyState
            icon={<Search className="w-5 h-5" />}
            title="No matching projects"
            description={`No projects matched "${searchQuery.trim()}".`}
            actionLabel="Clear search"
            onAction={() => setSearchQuery('')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeProjectsList.map((proj) => {
              const metrics = computeSpaceHealthMetrics(proj, data.scenes);
              const liveFileCount = data.scenes.filter(
                (s) => !s.isTrashed && !s.isArchived && proj.boardIds.includes(s.id)
              ).length;
              const statusStyle = getProjectStatusStyle(proj.status);
              const healthTone =
                metrics.overallHealthScore >= 75
                  ? 'var(--studio-plan)'
                  : metrics.overallHealthScore >= 45
                    ? 'var(--studio-trace)'
                    : 'var(--studio-huddle)';
              return (
                <div
                  key={proj.id}
                  data-testid={`project-card-${proj.id}`}
                  className={cn(
                    'rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--shadow-l1)] overflow-hidden',
                    'flex flex-col justify-between hover:border-[var(--velum-border-strong)] transition-colors duration-150 min-w-0'
                  )}
                >
                  <div className="p-4 flex flex-col justify-between gap-4 flex-1 min-w-0">
                    <div className="space-y-2.5 min-w-0">
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            router.navigate('app-project-detail', { resourceId: proj.id })
                          }
                          className="flex items-start gap-2.5 min-w-0 flex-1 text-left cursor-pointer rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                        >
                          <FolderKanban
                            className="w-4 h-4 mt-0.5 shrink-0 text-[var(--velum-ink-muted)]"
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                          <span className="text-[14px] leading-snug font-semibold text-[var(--velum-ink)] line-clamp-2 break-words">
                            {proj.name}
                          </span>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] text-[11px] font-medium capitalize shrink-0"
                            style={{ backgroundColor: statusStyle.softVar, color: statusStyle.textVar }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: statusStyle.dotVar }}
                              aria-hidden="true"
                            />
                            {statusStyle.label}
                          </span>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                data-testid={`project-menu-${proj.id}`}
                                aria-label={`Actions for ${proj.name}`}
                                className="h-7 w-7 min-h-[28px] min-w-[28px]"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onSelect={() =>
                                  router.navigate('app-project-detail', { resourceId: proj.id })
                                }
                              >
                                <FolderOpen className="w-3.5 h-3.5" />
                                <span>Open project</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => openRenameDialog(proj)}>
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Rename</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                variant="destructive"
                                data-testid={`project-delete-${proj.id}`}
                                onSelect={() => setDeleteTargetId(proj.id)}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete project</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                      <p className="text-[12.5px] leading-5 text-[var(--velum-ink-secondary)] line-clamp-2">
                        {proj.description}
                      </p>

                      {/* Metadata & Health Strip */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--velum-ink-muted)] tabular-nums">
                          <span className="truncate">{proj.targetQuarter || 'Active'}</span>
                          <span className="font-semibold shrink-0" style={{ color: healthTone }}>
                            {metrics.overallHealthScore}% health
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[var(--velum-surface-muted)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-[width] duration-200"
                            style={{
                              width: `${Math.max(8, Math.min(100, metrics.overallHealthScore))}%`,
                              backgroundColor: healthTone,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[var(--velum-border)] flex items-center justify-between gap-2 text-[12px] font-mono-tabular tabular-nums text-[var(--velum-ink-muted)]">
                      <span className="truncate">
                        {liveFileCount} {liveFileCount === 1 ? 'file' : 'files'} ·{' '}
                        {metrics.totalElements} {metrics.totalElements === 1 ? 'item' : 'items'}
                      </span>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() =>
                          router.navigate('app-project-detail', { resourceId: proj.id })
                        }
                        className="text-[var(--velum-accent-brand)] hover:text-[var(--velum-accent-brand-hover)] shrink-0"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Project Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Create Project Space</DialogTitle>
            <DialogDescription>
              Group linked diagrams, RFC documents, and AI architecture rules under one initiative.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateProject}>
            <DialogBody className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Project Name" required error={nameError}>
                  <Input
                    type="text"
                    autoFocus
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (nameError) setNameError(undefined);
                    }}
                    placeholder="e.g. Payments Ledger v3"
                  />
                </Field>
                <Field label="Target Cycle">
                  <Input
                    type="text"
                    value={targetQuarter}
                    onChange={(e) => setTargetQuarter(e.target.value)}
                    placeholder="Q1 2027"
                  />
                </Field>
              </div>
              <Field label="Scope & Technical Focus">
                <Input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Services, data models, and architecture deliverables…"
                />
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Create Project
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Rename Project Dialog */}
      <Dialog open={Boolean(renameTargetId)} onOpenChange={(o) => { if (!o) setRenameTargetId(null); }}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Rename project</DialogTitle>
            <DialogDescription>Update the display name for this project space.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRenameSubmit}>
            <DialogBody>
              <Field label="Project Name" required error={renameError}>
                <Input
                  type="text"
                  autoFocus
                  value={renameValue}
                  onChange={(e) => {
                    setRenameValue(e.target.value);
                    if (renameError) setRenameError(undefined);
                  }}
                />
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" size="sm" onClick={() => setRenameTargetId(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Save name
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Project Confirmation Dialog */}
      <Dialog open={Boolean(deleteTargetId)} onOpenChange={(o) => { if (!o) setDeleteTargetId(null); }}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Delete project?</DialogTitle>
            <DialogDescription>
              This removes the project grouping only. Linked files stay safe in your workspace.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="secondary" size="sm" onClick={() => setDeleteTargetId(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              data-testid="confirm-delete-project-btn"
              onClick={handleConfirmDeleteProject}
            >
              Delete project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppWorkspaceShell>
  );
}
