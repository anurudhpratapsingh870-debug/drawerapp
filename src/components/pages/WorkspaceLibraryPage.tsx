import React, { useMemo, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import { HdStudioBadge } from '../icons/HdUiIcons';
import { SceneThumbnailSVG } from '../SceneThumbnailSVG';
import { StudioIdentityBadge } from '../../utils/studioIdentity';
import { COMMUNITY_LIBRARY_CATALOG } from '../../utils/workspaceHubEngine';
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Skeleton,
  SkeletonCardGrid,
  Tabs,
  TabsList,
  TabsTrigger,
  emitCalqueToast,
} from '../ui';
import { Check, Layers, MoreHorizontal, Plus, Search, Trash2 } from 'lucide-react';

function resolveLibraryAppType(category: string): 'architect' | 'frame' | 'flow' | 'sketch' {
  const c = category.toLowerCase();
  if (c.includes('arch') || c.includes('cloud') || c.includes('infra') || c.includes('system')) return 'architect';
  if (c.includes('wire') || c.includes('ui') || c.includes('frame')) return 'frame';
  if (c.includes('flow') || c.includes('seq') || c.includes('process')) return 'flow';
  return 'sketch';
}

interface WorkspaceLibraryPageProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
}

export function WorkspaceLibraryPage({
  router,
  data,
  actions,
}: WorkspaceLibraryPageProps) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'installed' | 'catalog'>('installed');

  const installedIds = useMemo(
    () => new Set(data.libraries.map((l) => l.id)),
    [data.libraries]
  );

  const filteredInstalled = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.libraries.filter(
      (lib) =>
        !q ||
        lib.name.toLowerCase().includes(q) ||
        lib.category.toLowerCase().includes(q)
    );
  }, [data.libraries, query]);

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COMMUNITY_LIBRARY_CATALOG.filter(
      (pack) =>
        !q ||
        pack.name.toLowerCase().includes(q) ||
        pack.description.toLowerCase().includes(q) ||
        pack.category.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <AppWorkspaceShell
      router={router}
      data={data}
      actions={actions}
      breadcrumbs={[
        { label: 'Workspace', onClick: () => router.navigate('app-home') },
        { label: 'Reference Library' },
      ]}
    >
      <div
        data-testid="page-app-library"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--velum-border)] pb-4">
          <div className="space-y-1 min-w-0">
            <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--velum-ink)]">
              Reference Library
            </h1>
            <p className="text-[13px] text-[var(--velum-ink-muted)]">
              Reusable diagram component packs, wireframe kits, and engineering blocks.
            </p>
          </div>
          <div className="w-full md:w-72">
            <Field label="Search component packs" labelClassName="sr-only">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <Input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search component packs..."
                  className="pl-8"
                />
              </div>
            </Field>
          </div>
        </div>

        {data.workspaceLoadError ? (
          <ErrorState
            title="Unable to load reference library"
            message={data.workspaceLoadError}
            onRetry={actions.onRetryWorkspaceLoad}
          />
        ) : data.isWorkspaceHydrating ? (
          <div aria-busy="true" aria-label="Loading reference library" className="space-y-5">
            <Skeleton className="h-9 w-72 rounded-full" />
            <SkeletonCardGrid count={6} />
          </div>
        ) : (
          <>
            <Tabs value={tab} onValueChange={(v) => setTab(v as 'installed' | 'catalog')}>
              <TabsList variant="underline" aria-label="Library views">
                <TabsTrigger value="installed">
                  <span>Workspace Packs</span>
                  <span className="tabular-nums text-[12px] text-[var(--velum-ink-muted)]">
                    {data.libraries.length}
                  </span>
                </TabsTrigger>
                <TabsTrigger value="catalog">
                  <span>Community Catalog</span>
                  <span className="tabular-nums text-[12px] text-[var(--velum-ink-muted)]">
                    {COMMUNITY_LIBRARY_CATALOG.length}
                  </span>
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {tab === 'installed' ? (
              filteredInstalled.length === 0 ? (
                <EmptyState
                  icon={<Layers className="w-5 h-5" />}
                  title={
                    query.trim()
                      ? 'No installed packs match your search'
                      : 'No component packs installed yet'
                  }
                  description={
                    query.trim()
                      ? 'Clear your search query or explore the community catalog for more stencils.'
                      : 'Install engineering, cloud, or wireframe stencil packs from the community catalog.'
                  }
                  actionLabel={query.trim() ? 'Reset search' : 'Browse Community Catalog'}
                  onAction={() => {
                    if (query.trim()) setQuery('');
                    else setTab('catalog');
                  }}
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredInstalled.map((lib) => {
                    const appType = resolveLibraryAppType(lib.category);
                    const previewEls = lib.elements.filter((e) => !e.isDeleted);
                    return (
                      <article
                        key={lib.id}
                        className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 flex flex-col gap-3 hover:border-[var(--velum-border-strong)] hover:shadow-[var(--velum-shadow-sm)] transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]"
                      >
                        <div className="aspect-[16/7] w-full rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-canvas-bg)] overflow-hidden p-1.5">
                          <SceneThumbnailSVG
                            elements={previewEls}
                            backgroundColor="var(--velum-canvas-bg)"
                            theme={data.theme}
                            staticPreview
                          />
                        </div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <HdStudioBadge appType={appType} size={20} className="mt-0.5" />
                            <div className="min-w-0 flex-1 space-y-1">
                              <h2 className="text-[14px] font-semibold text-[var(--velum-ink)] truncate">
                                {lib.name}
                              </h2>
                              <div className="flex items-center gap-2 text-[12px] text-[var(--velum-ink-muted)] tabular-nums">
                                <StudioIdentityBadge appType={appType} size="xs" />
                                <span className="truncate">{lib.category}</span>
                                <span>· {lib.elements.length} {lib.elements.length === 1 ? 'item' : 'items'}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              variant="secondary"
                              size="xs"
                              onClick={() => {
                                actions.onInsertLibraryToScene(lib, 'active');
                                emitCalqueToast({
                                  title: `Inserted "${lib.name}" into active board`,
                                  tone: 'success',
                                });
                              }}
                            >
                              Insert
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`More actions for ${lib.name}`}
                                >
                                  <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onSelect={() => {
                                    actions.onInsertLibraryToScene(lib, 'new');
                                    emitCalqueToast({
                                      title: `Created board with "${lib.name}"`,
                                      tone: 'success',
                                    });
                                  }}
                                >
                                  Open in new board
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  variant="destructive"
                                  onSelect={() => {
                                    actions.onRemoveCommunityPack(lib.id);
                                    emitCalqueToast({
                                      title: `Removed "${lib.name}" pack`,
                                      tone: 'info',
                                    });
                                  }}
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Remove pack</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )
            ) : filteredCatalog.length === 0 ? (
              <EmptyState
                icon={<Search className="w-5 h-5" />}
                title="No catalog packs match your search"
                description="Try another keyword or clear the search filter."
                actionLabel="Reset search"
                onAction={() => setQuery('')}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredCatalog.map((pack) => {
                  const isInstalled = installedIds.has(pack.id);
                  const appType = resolveLibraryAppType(pack.category);
                  const previewEls = pack.elements.filter((e) => !e.isDeleted);
                  return (
                    <article
                      key={pack.id}
                      className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 flex flex-col justify-between gap-3 hover:border-[var(--velum-border-strong)] hover:shadow-[var(--velum-shadow-sm)] transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]"
                    >
                      <div className="space-y-3 min-w-0">
                        <div className="aspect-[16/8] w-full rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-canvas-bg)] overflow-hidden p-1.5">
                          <SceneThumbnailSVG
                            elements={previewEls}
                            backgroundColor="var(--velum-canvas-bg)"
                            theme={data.theme}
                            staticPreview
                          />
                        </div>
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <StudioIdentityBadge appType={appType} size="xs" />
                              <Badge variant="neutral">{pack.category}</Badge>
                            </div>
                            <span className="tabular-nums shrink-0">
                              {pack.elements.length} {pack.elements.length === 1 ? 'item' : 'items'}
                            </span>
                          </div>
                          <h2 className="text-[14px] font-semibold text-[var(--velum-ink)] truncate">
                            {pack.name}
                          </h2>
                          <p className="text-[12.5px] text-[var(--velum-ink-secondary)] leading-relaxed line-clamp-2">
                            {pack.description}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--velum-border)]">
                        <span className="text-[11.5px] text-[var(--velum-ink-muted)] truncate min-w-0">
                          {pack.author}
                        </span>
                        {isInstalled ? (
                          <Badge variant="success">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>Installed</span>
                          </Badge>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              actions.onInstallCommunityPack(pack.id);
                              emitCalqueToast({
                                title: `Installed "${pack.name}"`,
                                tone: 'success',
                              });
                            }}
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Install</span>
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </AppWorkspaceShell>
  );
}
