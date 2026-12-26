import React, { useMemo, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { StudioIdentityBadge, getProjectStatusStyle } from '../../utils/studioIdentity';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import { HdProjectBadge, HdStudioBadge } from '../icons/HdUiIcons';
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
  ArrowLeft,
  ArrowRight,
  FileText,
  FolderKanban,
  PenTool,
  Plus,
  Sparkles,
  Trash2,
  Users,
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
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [description, setDescription] = useState('');
  const [targetQuarter, setTargetQuarter] = useState('Q1 2027');
  const [attachFileId, setAttachFileId] = useState('');
  const [projectNoteDraft, setProjectNoteDraft] = useState('');
  const [projectNoteError, setProjectNoteError] = useState<string | undefined>();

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

    return (
      <AppWorkspaceShell
        router={router}
        data={data}
        actions={actions}
        breadcrumbs={[
          { label: 'Workspace', onClick: () => router.navigate('app-home') },
          { label: 'Projects', onClick: () => router.navigate('app-projects') },
          { label: selectedProject.name },
        ]}
      >
        <div
          data-testid="page-app-project-detail"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6"
        >
          {loadError && (
            <ErrorState
              title="Unable to sync project data"
              message={loadError}
              onRetry={actions.onRetryWorkspaceLoad}
              retrying={isHydrating}
            />
          )}

          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-[var(--velum-border)] pb-5">
            <div className="space-y-1.5 min-w-0 flex-1">
              <Button
                variant="ghost"
                size="xs"
                onClick={() => router.navigate('app-projects')}
                className="-ml-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>All Projects</span>
              </Button>
              <h1 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[var(--velum-ink)] flex items-center gap-2.5 min-w-0">
                <FolderKanban
                  className="w-5 h-5 shrink-0"
                  style={{ color: selectedProject.color || 'var(--velum-accent-brand)' }}
                />
                <span className="truncate">{selectedProject.name}</span>
              </h1>
              <p className="text-[13.5px] text-[var(--velum-ink-secondary)] max-w-2xl">
                {selectedProject.description}
              </p>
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
                  Health {metrics.overallHealthScore}/100 ({metrics.riskLevel})
                </Badge>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                <FileText className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" aria-hidden="true" />
                <span>New Project Doc</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  actions.onCreateDiagramFile({
                    projectId: selectedProject.id,
                    appType: 'architect',
                    title: `${selectedProject.name} Diagram`,
                  })
                }
              >
                <PenTool className="w-3.5 h-3.5 text-[var(--velum-pine)]" aria-hidden="true" />
                <span>New Diagram</span>
              </Button>
              <Button
                variant={projectFiles.length === 0 ? 'secondary' : 'primary'}
                size="sm"
                onClick={() => router.navigate('app-ai')}
              >
                <span>Ask AI on Project</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Project Files */}
            <div className="lg:col-span-8 space-y-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[14px] font-semibold text-[var(--velum-ink)] tabular-nums">
                  Project Files &amp; Diagrams ({projectFiles.length})
                </h2>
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
              </div>

              {projectFiles.length === 0 ? (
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
              ) : (
                <div className="divide-y divide-[var(--velum-border)] rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--shadow-l1)] overflow-hidden">
                  {projectFiles.map((f) => (
                    <div
                      key={f.id}
                      className="px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-[var(--velum-surface-muted)]/60 transition-colors min-w-0"
                    >
                      <button
                        type="button"
                        onClick={() => actions.onOpenFile(f.id, 'split')}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                      >
                        <HdStudioBadge appType={f.appType || 'architect'} size={18} />
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-medium text-[var(--velum-ink)] truncate">
                            {f.title}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--velum-ink-muted)] font-mono-tabular tabular-nums truncate mt-0.5">
                            <StudioIdentityBadge appType={f.appType || 'architect'} size="xs" />
                            <span>
                              · {f.updatedAt} · {(f.elements || []).filter((e) => !e.isDeleted).length} elements
                            </span>
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => actions.onOpenFile(f.id, 'split')}
                        >
                          Open
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove ${f.title} from project`}
                          onClick={() => {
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
                          className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] sm:h-7 sm:w-7 hover:text-[var(--velum-danger)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Project AI Context & Members */}
            <div className="lg:col-span-4 space-y-5 min-w-0">
              <section className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--shadow-l1)] p-4 space-y-3">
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

              <section className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--shadow-l1)] p-4 space-y-2.5">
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
            </div>
          </div>
        </div>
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
              Organize linked architecture diagrams, RFC specs, repositories, and AI context per
              initiative.
            </p>
          </div>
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
            className="shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Project</span>
          </Button>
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
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.projectSpaces.map((proj) => {
              const metrics = computeSpaceHealthMetrics(proj, data.scenes);
              const statusStyle = getProjectStatusStyle(proj.status);
              const accentColor = proj.color || statusStyle.dotVar;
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
                  <div className="h-[3px] w-full" style={{ backgroundColor: accentColor }} />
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
                          <HdProjectBadge
                            colorVar={accentColor}
                            size={19}
                            className="mt-0.5"
                          />
                          <span className="text-[14px] leading-snug font-semibold text-[var(--velum-ink)] truncate">
                            {proj.name}
                          </span>
                        </button>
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
                      </div>
                      <p className="text-[12.5px] leading-5 text-[var(--velum-ink-secondary)] line-clamp-2">
                        {proj.description}
                      </p>

                      {/* Metadata & Health Strip */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--velum-ink-muted)] tabular-nums">
                          <span className="truncate">{proj.owner} · {proj.targetQuarter || 'Active'}</span>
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
                        {metrics.totalBoards} {metrics.totalBoards === 1 ? 'file' : 'files'} ·{' '}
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
    </AppWorkspaceShell>
  );
}
