import { StudioSymbol } from '../icons/StudioSymbol';
import { DeckScaledSlideThumb } from '../deck/DeckScaledSlideThumb';
import { hydrateDeckState } from '../../utils/deckEngine';
import {
  getSceneThumbnail,
  getStudioShowcasePreview,
  isLikelyStarterScene,
} from '../../utils/sceneSnapshotCache';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '../ui/Dialog';
import React, { useMemo } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import { SceneThumbnailSVG } from '../SceneThumbnailSVG';
import { CANVAS_TEMPLATES } from '../../utils/canvasTemplates';
import {
  STUDIO_IDENTITY,
  STUDIO_ORDER,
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
  Folder,
  FolderKanban,
  LayoutTemplate,
  PenTool,
  Plus,
  SlidersHorizontal,
  Star,
  Wand2,
} from 'lucide-react';

const studioJobs: Record<SubAppId, string> = {
  sketch: 'Sketching', workshop: 'Whiteboards', architect: 'Architecture', plan: 'Planning',
  frame: 'Interface design', flow: 'Process flows', atlas: 'Mind maps', deck: 'Presentations',
};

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
    return filtered.slice().sort((a, b) =>
      (Date.parse(b.updatedAt || '') || 0) - (Date.parse(a.updatedAt || '') || 0)
    ).slice(0, 3);
  }, [activeFiles, studioFilter]);
  const starredFiles = useMemo(
    () => activeFiles.filter((s) => s.isFavorite),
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
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const createFile = (id: SubAppId) => {
    setCreating(false);
    actions.onCreateSubAppFile(id);
  };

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
        className="max-w-[1500px] mx-auto px-4 sm:px-6 xl:px-12 py-8 space-y-7"
      >
        <section className="flex items-center justify-between gap-2">
          <h1 className="font-semibold text-[var(--velum-ink)]">Home</h1>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" aria-label="Templates" onClick={() => router.navigate('app-templates')}>
              <LayoutTemplate size={16} /><span className="hidden sm:inline">Templates</span>
            </Button>
            <Dialog open={creating} onOpenChange={setCreating}>
              <DialogTrigger asChild>
                <Button size="sm" variant="primary" loading={Boolean(data.pendingMutationId?.startsWith('create-'))}><Plus size={16} />New file</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>New file</DialogTitle>
                  <DialogDescription>Choose a studio to start a file in this workspace.</DialogDescription>
                </DialogHeader>
                <DialogBody>
                  <div className="grid grid-cols-2 gap-2">
                    {STUDIO_ORDER.map(id => (
                      <button key={id} type="button" className="home-launch text-left" onClick={() => createFile(id)}>
                        <StudioSymbol studio={id} size={24} />
                        <span className="min-w-0 flex-1">{STUDIO_IDENTITY[id].label}
                          <small className="block text-[var(--velum-ink-muted)]">{studioJobs[id]}</small>
                        </span>
                        <ArrowRight size={14} className="hidden sm:block" />
                      </button>
                    ))}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              data-testid="home-new-doc-btn"
              loading={data.pendingMutationId === 'create-doc'}
              onClick={() => actions.onCreateDocumentFile()}
            >
              <FileText strokeWidth={1.6} className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" aria-hidden="true" />
              <span>New document</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              data-testid="home-new-diagram-btn"
              loading={data.pendingMutationId === 'create-diagram'}
              onClick={() => actions.onCreateDiagramFile({ appType: studioFilter === 'all' ? 'architect' : studioFilter })}
            >
              <PenTool strokeWidth={1.6} className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" aria-hidden="true" />
              <span>{studioFilter === 'all' ? 'New diagram' : 'New ' + STUDIO_IDENTITY[studioFilter].label + ' file'}</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              data-testid="home-ask-ai-btn"
              onClick={() => router.navigate('app-ai')}
            >
              <span>Open AI</span>
            </Button>

                  </div>
                </DialogBody>
              </DialogContent>
            </Dialog>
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

        {/* Recently opened Files */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[14px] font-semibold text-[var(--velum-ink)]">Continue working</h2>
            <button type="button" aria-expanded={filtersOpen} className="ml-auto flex items-center gap-1 rounded-md p-2 text-sm hover:bg-[var(--velum-surface-muted)]" onClick={() => setFiltersOpen(v => !v)}>
              <SlidersHorizontal size={14}/>{studioFilter === 'all' ? 'Filter' : STUDIO_IDENTITY[studioFilter].label}
            </button>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => router.navigate('app-files')}
            >
              <span>All files</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          </div>

          {filtersOpen && (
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
                    <StudioSymbol studio={id} size={16} />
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
          )}
          {isHydrating && activeFiles.length === 0 ? (
            <SkeletonCardGrid count={3} columnsClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" />
          ) : recentFiles.length === 0 ? (
            <EmptyState
              icon={<PenTool className="w-5 h-5" />}
              title={studioFilter === 'all' ? "No files yet" : "No matching files"}
              description="Files you edit will appear here."
              actionLabel={studioFilter === 'all' ? "Choose a studio" : "Show all files"}
              onAction={() => studioFilter === 'all' ? setCreating(true) : setStudioFilter('all')}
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
                const cachedThumb = getSceneThumbnail(scene.id);
                const starterPreview =
                  !cachedThumb && (isLikelyStarterScene(scene) || activeEls.length === 0)
                    ? getStudioShowcasePreview(scene)
                    : null;
                const studioMeta = STUDIO_IDENTITY[scene.appType || 'architect'] || STUDIO_IDENTITY.architect;
                return (
                  <div
                    key={scene.id}
                    data-testid={`home-recent-file-${scene.id}`}
                    className="group flex flex-col gap-2.5 min-w-0"
                  >
                    <button
                      type="button"
                      onClick={() => actions.onOpenFile(scene.id, 'split')}
                      aria-label={`Open ${scene.title}`}
                      className="aspect-[16/9] w-full rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 group-hover:border-[var(--velum-border-strong)] group-hover:shadow-[var(--shadow-l1)] p-0 cursor-pointer text-left block overflow-hidden transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                    >
                      <div className="w-full h-full overflow-hidden bg-[var(--velum-surface)]">
                        {scene.appType === 'deck' && hydrateDeckState(scene).slides[0] ? (
                          <DeckScaledSlideThumb
                            slide={hydrateDeckState(scene).slides[0]}
                            allScenes={data.scenes}
                            className="!h-full"
                          />
                        ) : cachedThumb ? (
                          <img
                            src={cachedThumb}
                            alt=""
                            className="w-full h-full object-cover object-top"
                            loading="lazy"
                          />
                        ) : starterPreview ? (
                          <img
                            src={starterPreview}
                            alt=""
                            className="w-full h-full object-cover object-top"
                            loading="lazy"
                          />
                        ) : activeEls.length > 0 ? (
                          <SceneThumbnailSVG
                            inset={20}
                            elements={activeEls}
                            backgroundColor="var(--velum-surface)"
                            theme={data.theme}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-[var(--velum-canvas-bg)]">
                            <StudioSymbol studio={scene.appType || 'architect'} size={44} />
                          </div>
                        )}
                      </div>
                    </button>
                    <div className="flex items-start justify-between gap-2 min-w-0 px-0.5">
                      <button
                        type="button"
                        onClick={() => actions.onOpenFile(scene.id, 'split')}
                        className="min-w-0 text-left flex-1 cursor-pointer rounded-[4px] flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                      >
                        <StudioSymbol studio={scene.appType || 'architect'} size={18} className="shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-medium text-[var(--velum-ink)] truncate group-hover:text-[var(--velum-accent-brand)] transition-colors">
                            {scene.title}
                          </div>
                          <div className="text-[12px] text-[var(--velum-ink-muted)] truncate tabular-nums">
                            {studioMeta.label} · {folderLabel} · {formatUpdatedAt(scene.updatedAt)}
                          </div>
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
                        <Star
                          className={cn(
                            'w-3.5 h-3.5',
                            scene.isFavorite
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-[var(--velum-ink-muted)]'
                          )}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2>Start in a studio</h2>
          <div className="grid grid-cols-4 lg:grid-cols-8 gap-2 sm:gap-3">
            {STUDIO_ORDER.map(id => (
              <button type="button" className="home-launch flex-col" key={id} disabled={Boolean(data.pendingMutationId)} onClick={() => createFile(id)} aria-label={'New ' + STUDIO_IDENTITY[id].label + ' file'}>
                <StudioSymbol studio={id} size={26} />{STUDIO_IDENTITY[id].label}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2>Starred files</h2>
          {isHydrating && !activeFiles.length ? <Skeleton className="h-24 w-full" /> : starredFiles.length ? (
            <div>
              <div className="home-row home-columns"><span>Name</span><span>Studio</span><span>Project</span><span>Last edited</span></div>
              {starredFiles.map(file => {
                const studio = file.appType || 'architect';
                const project = data.projectSpaces.find(p => p.boardIds.includes(file.id));
                return (
                  <div key={file.id} className="flex items-center border-b border-[var(--velum-border)]">
                    <button type="button" className="home-row min-w-0 flex-1" onClick={() => actions.onOpenFile(file.id, 'split')}>
                      <span className="flex items-center gap-2 min-w-0 font-medium"><StudioSymbol studio={studio}/><span className="truncate">{file.title}</span></span>
                      <span>{STUDIO_IDENTITY[studio].label}</span>
                      <span className="truncate">{project?.name || '—'}</span>
                      <span className="tabular-nums truncate">{formatUpdatedAt(file.updatedAt)}</span>
                    </button>
                    <Button size="sm" variant="ghost" aria-label={'Unstar ' + file.title} onClick={() => handleToggleStar(file.id, true, file.title)}>
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" strokeWidth={1.6} aria-hidden="true" />
                    </Button>
                  </div>
                );
              })}
            </div>
          ) : <Button variant="secondary" size="sm" onClick={() => router.navigate('app-files')}>Browse files to star <ArrowRight size={14}/></Button>}
        </section>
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
                      variant="secondary"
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
                    const liveProjectCount = activeFiles.filter((f) => proj.boardIds.includes(f.id)).length;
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
                        <FolderKanban className="w-4 h-4 shrink-0 text-[var(--velum-ink-muted)]" strokeWidth={1.6} aria-hidden="true" />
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
                          {liveProjectCount} {liveProjectCount === 1 ? 'file' : 'files'}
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
                        <StudioSymbol studio={doc.appType || 'architect'} size={18} />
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
                        <Wand2 className="w-4 h-4 shrink-0 text-[var(--velum-ink-muted)]" strokeWidth={1.6} aria-hidden="true" />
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
                      <StudioSymbol studio={tplApp} size={18} className="mt-0.5" />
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
                {data.folders.slice(0, 6).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => router.navigate('app-folder-detail', { resourceId: f.id })}
                    className="h-7 px-2.5 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-muted)]/60 inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors max-w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                  >
                    <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--velum-ink-muted)]" strokeWidth={1.6} aria-hidden="true" />
                    <span className="truncate max-w-[160px]">{f.name}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppWorkspaceShell>
  );
}
