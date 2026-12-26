import React, { useMemo } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import {
  HdFolderGlyph,
  HdNavBadge,
  HdProjectBadge,
  HdStarGlyph,
  HdStudioBadge,
} from '../icons/HdUiIcons';
import { SceneThumbnailSVG } from '../SceneThumbnailSVG';
import { CANVAS_TEMPLATES } from '../../utils/canvasTemplates';
import {
  STUDIO_IDENTITY,
  STUDIO_ORDER,
  StudioIdentityBadge,
  getFolderIdentityColors,
  getProjectStatusStyle,
} from '../../utils/studioIdentity';
import type { SubAppId } from '../../types/excalidraw';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Skeleton,
  SkeletonCardGrid,
  Tabs,
  TabsList,
  TabsTrigger,
  emitCalqueToast,
} from '../ui';
import { cn } from '../../utils/cn';
import {
  ArrowRight,
  FileText,
  PenTool,
  Star,
} from 'lucide-react';

interface WorkspaceHomePageProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
  initialStudioLens?: SubAppId | 'all';
}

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

export function WorkspaceHomePage({
  router,
  data,
  actions,
  initialStudioLens = 'all',
}: WorkspaceHomePageProps) {
  const [studioFilter, setStudioFilter] = React.useState<SubAppId | 'all'>(initialStudioLens);

  React.useEffect(() => {
    setStudioFilter(initialStudioLens);
  }, [initialStudioLens]);

  const activeFiles = useMemo(
    () => data.scenes.filter((s) => !s.isTrashed && !s.isArchived),
    [data.scenes]
  );

  const recentFiles = useMemo(() => {
    const filtered =
      studioFilter === 'all'
        ? activeFiles
        : activeFiles.filter((s) => (s.appType || 'architect') === studioFilter);
    const populated = filtered.filter(
      (s) => (s.elements || []).filter((e) => !e.isDeleted).length > 1
    );
    const sparse = filtered.filter(
      (s) => (s.elements || []).filter((e) => !e.isDeleted).length <= 1
    );
    return [...populated, ...sparse].slice(0, 6);
  }, [activeFiles, studioFilter]);
  const starredFiles = useMemo(
    () => activeFiles.filter((s) => s.isFavorite).slice(0, 6),
    [activeFiles]
  );
  const recentDocs = useMemo(
    () =>
      activeFiles
        .filter(
          (s) =>
            (s.proposalMarkdown && s.proposalMarkdown.trim().length > 0) ||
            s.appType === 'architect'
        )
        .slice(0, 5),
    [activeFiles]
  );
  const starterTemplates = useMemo(() => CANVAS_TEMPLATES.slice(1, 5), []);

  const folderNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of data.folders) map.set(f.id, f.name);
    return map;
  }, [data.folders]);

  const isHydrating = Boolean(data.isWorkspaceHydrating);
  const loadError = data.workspaceLoadError;
  const showRecentEmpty = !(isHydrating && activeFiles.length === 0) && recentFiles.length === 0;
  const showProjectsEmpty =
    !(isHydrating && data.projectSpaces.length === 0) && data.projectSpaces.length === 0;
  const hasAnyEmptyState = showRecentEmpty || showProjectsEmpty;

  const handleToggleStar = (sceneId: string, currentlyStarred: boolean, title: string) => {
    actions.onToggleFavorite(sceneId);
    emitCalqueToast({
      title: currentlyStarred ? 'Removed from Starred' : 'Added to Starred',
      description: title,
      tone: 'info',
      durationMs: 2200,
    });
  };

  return (
    <AppWorkspaceShell
      router={router}
      data={data}
      actions={actions}
      breadcrumbs={[{ label: 'Workspace' }, { label: 'Home' }]}
    >
      <div
        data-testid="page-app-home"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-8"
      >
        {/* Calm Figma / Linear Header */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[var(--velum-ink)] truncate">
            Recents
          </h1>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              data-testid="home-new-doc-btn"
              loading={data.pendingMutationId === 'create-doc'}
              onClick={() => actions.onCreateDocumentFile()}
            >
              <FileText strokeWidth={1.6} className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" aria-hidden="true" />
              <span>New Document</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              data-testid="home-new-diagram-btn"
              loading={data.pendingMutationId === 'create-diagram'}
              onClick={() => actions.onCreateDiagramFile({ appType: 'architect' })}
            >
              <PenTool strokeWidth={1.6} className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" aria-hidden="true" />
              <span>New Diagram</span>
            </Button>
            <Button
              variant={hasAnyEmptyState ? 'secondary' : 'primary'}
              size="sm"
              data-testid="home-ask-ai-btn"
              onClick={() => router.navigate('app-ai')}
            >
              <span>Open AI</span>
            </Button>
          </div>
        </section>

        {/* Recoverable Error Banner */}
        {loadError && (
          <ErrorState
            title="Unable to sync workspace data"
            message={loadError}
            onRetry={actions.onRetryWorkspaceLoad}
            retrying={isHydrating}
            testId="home-error-state"
          />
        )}

        {/* Quiet Underline Studio Filter Tabs (Radix Tabs, arrow-key navigation) */}
        <section>
          <Tabs
            value={studioFilter}
            onValueChange={(v) => setStudioFilter(v as SubAppId | 'all')}
          >
            <TabsList variant="underline" aria-label="Filter recent files by studio">
              <TabsTrigger value="all">
                <span>All</span>
                <span className="tabular-nums text-[12px] text-[var(--velum-ink-muted)]">
                  {activeFiles.length}
                </span>
              </TabsTrigger>
              {STUDIO_ORDER.map((id) => {
                const meta = STUDIO_IDENTITY[id];
                const count = activeFiles.filter((s) => (s.appType || 'architect') === id).length;
                return (
                  <TabsTrigger key={id} value={id}>
                    <HdStudioBadge appType={id} size={16} />
                    <span>{meta.label}</span>
                    {count > 0 && (
                      <span className="tabular-nums text-[11.5px] text-[var(--velum-ink-muted)]">
                        {count}
                      </span>
                    )}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>
        </section>

        {/* Recently Opened Files */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[14px] font-semibold text-[var(--velum-ink)]">Recently Opened</h2>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => router.navigate('app-files')}
            >
              <span>All files</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          </div>

          {isHydrating && activeFiles.length === 0 ? (
            <SkeletonCardGrid count={6} columnsClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" />
          ) : recentFiles.length === 0 ? (
            <EmptyState
              icon={<PenTool className="w-5 h-5" />}
              title="No files in this workspace yet"
              description="Create your first system diagram or technical RFC to jump back in quickly from Home."
              actionLabel="New Diagram"
              onAction={() => actions.onCreateDiagramFile({ appType: 'architect' })}
              secondaryActionSlot={
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => actions.onCreateDocumentFile()}
                >
                  New Document
                </Button>
              }
              testId="home-recent-empty"
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-6">
              {recentFiles.map((scene) => {
                const activeEls = (scene.elements || []).filter((e) => !e.isDeleted);
                const folderLabel = folderNameById.get(scene.folderId) || 'Workspace';
                const studioMeta = STUDIO_IDENTITY[scene.appType || 'architect'] || STUDIO_IDENTITY.architect;
                return (
                  <div
                    key={scene.id}
                    data-testid={`home-recent-file-${scene.id}`}
                    className="group flex flex-col gap-2 min-w-0"
                  >
                    <button
                      type="button"
                      onClick={() => actions.onOpenFile(scene.id, 'split')}
                      aria-label={`Open ${scene.title}`}
                      className="aspect-[16/10] w-full rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] group-hover:border-[var(--velum-border-strong)] group-hover:shadow-[var(--velum-shadow-md)] p-1.5 cursor-pointer text-left block overflow-hidden transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                    >
                      <div className="w-full h-full rounded-[7px] overflow-hidden bg-[var(--velum-surface)] border border-[var(--velum-border)]/70">
                        <SceneThumbnailSVG
                          elements={activeEls}
                          backgroundColor="var(--velum-surface)"
                          theme={data.theme}
                        />
                      </div>
                    </button>
                    <div className="flex items-start justify-between gap-2 min-w-0 px-0.5">
                      <button
                        type="button"
                        onClick={() => actions.onOpenFile(scene.id, 'split')}
                        className="min-w-0 text-left flex-1 cursor-pointer rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                      >
                        <div className="text-[13px] font-medium text-[var(--velum-ink)] truncate group-hover:text-[var(--velum-accent-brand)] transition-colors">
                          {scene.title}
                        </div>
                        <div className="flex items-center gap-1.5 text-[12px] text-[var(--velum-ink-muted)] truncate mt-1 tabular-nums">
                          <StudioIdentityBadge appType={scene.appType || 'architect'} size="xs" />
                          <span className="truncate">· {folderLabel} · {activeEls.length}</span>
                        </div>
                      </button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={scene.isFavorite ? 'Remove star' : 'Star file'}
                        onClick={() =>
                          handleToggleStar(scene.id, Boolean(scene.isFavorite), scene.title)
                        }
                        className="min-h-[44px] min-w-[44px] sm:min-h-[28px] sm:min-w-[28px] sm:h-7 sm:w-7 shrink-0"
                      >
                        <HdStarGlyph filled={Boolean(scene.isFavorite)} size={14} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Two-column Utilitarian Strip: Projects + Modified Docs & Starred */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 cols: Active Projects & Recently Modified Documents */}
          <div className="lg:col-span-7 space-y-6 min-w-0">
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14px] font-semibold text-[var(--velum-ink)]">
                  Recent Projects
                </h2>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => router.navigate('app-projects')}
                >
                  <span>View all</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              </div>

              {isHydrating && data.projectSpaces.length === 0 ? (
                <div className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : data.projectSpaces.length === 0 ? (
                <EmptyState
                  compact
                  title="No project spaces yet"
                  description="Organize diagrams, specs, and AI constraints into dedicated initiatives."
                  actionSlot={
                    <Button
                      variant={showRecentEmpty ? 'secondary' : 'primary'}
                      size="md"
                      onClick={() => router.navigate('app-projects')}
                    >
                      Create Project
                    </Button>
                  }
                />
              ) : (
                <div className="divide-y divide-[var(--velum-border)] rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--shadow-l1)] overflow-hidden">
                  {data.projectSpaces.slice(0, 4).map((proj) => {
                    const statusStyle = getProjectStatusStyle(proj.status);
                    return (
                    <button
                      key={proj.id}
                      type="button"
                      data-testid={`home-project-${proj.id}`}
                      onClick={() =>
                        router.navigate('app-project-detail', { resourceId: proj.id })
                      }
                      className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--velum-surface-muted)]/60 cursor-pointer transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--velum-accent-brand)] min-w-0"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <HdProjectBadge
                          colorVar={proj.color || statusStyle.dotVar}
                          size={18}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-medium text-[var(--velum-ink)] truncate">
                            {proj.name}
                          </div>
                          <div className="text-[12px] text-[var(--velum-ink-muted)] truncate">
                            {proj.description}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="text-[12px] tabular-nums text-[var(--velum-ink-muted)]">
                          {proj.boardIds.length} {proj.boardIds.length === 1 ? 'file' : 'files'}
                        </span>
                        <span
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] text-[11px] font-medium capitalize"
                          style={{
                            backgroundColor: statusStyle.softVar,
                            color: statusStyle.textVar,
                          }}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: statusStyle.dotVar }}
                            aria-hidden="true"
                          />
                          {statusStyle.label}
                        </span>
                      </div>
                    </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14px] font-semibold text-[var(--velum-ink)]">
                  Recently Modified Documents
                </h2>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => actions.onCreateDocumentFile()}
                >
                  <span>+ New spec</span>
                </Button>
              </div>
              <div className="divide-y divide-[var(--velum-border)] rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--shadow-l1)] overflow-hidden">
                {isHydrating && recentDocs.length === 0 ? (
                  <div className="p-4 space-y-2.5">
                    <Skeleton className="h-9 w-full" />
                    <Skeleton className="h-9 w-full" />
                  </div>
                ) : recentDocs.length === 0 ? (
                  <div className="px-4 py-5 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[12.5px] text-[var(--velum-ink-muted)]">
                      No technical documents yet. Start an RFC alongside a live diagram.
                    </span>
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => actions.onCreateDocumentFile()}
                    >
                      New Document
                    </Button>
                  </div>
                ) : (
                  recentDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--velum-surface-muted)]/60 transition-colors min-w-0"
                    >
                      <button
                        type="button"
                        onClick={() => actions.onOpenFile(doc.id, 'document')}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                      >
                        <HdStudioBadge appType={doc.appType || 'architect'} size={18} />
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-medium text-[var(--velum-ink)] truncate">
                            {doc.title}
                          </div>
                          <div className="text-[11.5px] text-[var(--velum-ink-muted)] truncate font-mono-tabular tabular-nums">
                            Updated {formatUpdatedAt(doc.updatedAt)} · {doc.author}
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => actions.onOpenFile(doc.id, 'document')}
                        >
                          Doc
                        </Button>
                        <Button
                          variant="subtle"
                          size="xs"
                          onClick={() => actions.onOpenFile(doc.id, 'split')}
                        >
                          Split
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Right 5 cols: Starred, AI Sessions, Quick Templates & Folders */}
          <div className="lg:col-span-5 space-y-6 min-w-0">
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14px] font-semibold text-[var(--velum-ink)]">Starred Files</h2>
                <Badge variant="mono">{starredFiles.length}</Badge>
              </div>
              <div className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--shadow-l1)] divide-y divide-[var(--velum-border)] overflow-hidden">
                {starredFiles.length === 0 ? (
                  <div className="px-4 py-4 text-[12.5px] text-[var(--velum-ink-muted)]">
                    Star important diagrams or technical specs to pin them here.
                  </div>
                ) : (
                  starredFiles.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => actions.onOpenFile(s.id, 'split')}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--velum-surface-muted)]/60 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--velum-accent-brand)] min-w-0"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0 flex-1">
                        <Star className="w-3.5 h-3.5 fill-[var(--velum-brass)] text-[var(--velum-brass)] shrink-0" />
                        <span className="text-[13px] font-medium text-[var(--velum-ink)] truncate">
                          {s.title}
                        </span>
                      </span>
                      <span className="font-mono-tabular tabular-nums text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                        {formatUpdatedAt(s.updatedAt)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14px] font-semibold text-[var(--velum-ink)]">
                  Recent AI Sessions
                </h2>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => router.navigate('app-ai')}
                >
                  Open AI
                </Button>
              </div>
              <div className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--shadow-l1)] divide-y divide-[var(--velum-border)] overflow-hidden">
                {data.aiSessions.length === 0 ? (
                  <div className="px-4 py-4 flex items-center justify-between gap-3">
                    <span className="text-[12.5px] text-[var(--velum-ink-muted)]">
                      No AI engineering sessions yet.
                    </span>
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => router.navigate('app-ai')}
                    >
                      Start session
                    </Button>
                  </div>
                ) : (
                  data.aiSessions.slice(0, 4).map((sess) => (
                    <button
                      key={sess.id}
                      type="button"
                      onClick={() => router.navigate('app-ai')}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--velum-surface-muted)]/60 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--velum-accent-brand)] min-w-0"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0 flex-1">
                        <HdNavBadge id="ai" size={16} />
                        <span className="text-[13px] font-medium text-[var(--velum-ink)] truncate">
                          {sess.title}
                        </span>
                      </span>
                      <span className="font-mono-tabular tabular-nums text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                        {sess.messages.length} msgs
                      </span>
                    </button>
                  ))
                )}
              </div>
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14px] font-semibold text-[var(--velum-ink)]">
                  Quick Templates
                </h2>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => router.navigate('app-templates')}
                >
                  Browse gallery
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {starterTemplates.map((tpl) => {
                  const tplApp =
                    tpl.category === 'workshop'
                      ? 'workshop'
                      : tpl.category === 'planning'
                        ? 'plan'
                        : tpl.category === 'flowchart'
                          ? 'flow'
                          : tpl.category === 'sketch'
                            ? 'sketch'
                            : 'architect';
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        actions.onCreateCanvasFromTemplate({
                          title: tpl.defaultCanvasTitle || tpl.title,
                          folderId: data.folders[0]?.id || null,
                          templateId: tpl.id,
                          variant: 'populated',
                        });
                        emitCalqueToast({
                          title: 'Template instantiated',
                          description: tpl.title,
                          tone: 'success',
                        });
                      }}
                      className={cn(
                        'p-3 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)]',
                        'hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-muted)]/40 text-left cursor-pointer',
                        'transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)] min-w-0 flex items-start gap-2.5'
                      )}
                    >
                      <HdStudioBadge appType={tplApp} size={18} className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[12.5px] font-medium text-[var(--velum-ink)] truncate">
                          {tpl.title}
                        </div>
                        <div className="text-[11.5px] text-[var(--velum-ink-muted)] truncate mt-0.5">
                          {tpl.subcategory}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-2">
              <h2 className="text-[14px] font-semibold text-[var(--velum-ink)]">Folders</h2>
              <div className="flex flex-wrap gap-1.5">
                {data.folders.slice(0, 6).map((f) => {
                  const fc = getFolderIdentityColors(f.name);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => router.navigate('app-folder-detail', { resourceId: f.id })}
                      className="h-7 px-2.5 rounded-[7px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer transition-colors max-w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                      style={{ backgroundColor: fc.soft, color: 'var(--velum-ink)' }}
                    >
                      <HdFolderGlyph colorVar={fc.color} size={14} />
                      <span className="truncate max-w-[160px]">{f.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppWorkspaceShell>
  );
}
