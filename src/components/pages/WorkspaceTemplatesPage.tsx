import React, { useMemo, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import { HdStudioBadge } from '../icons/HdUiIcons';
import { SceneThumbnailSVG } from '../SceneThumbnailSVG';
import { StudioIdentityBadge, getStudioIdentity } from '../../utils/studioIdentity';
import {
  CANVAS_TEMPLATES,
  type CanvasTemplateDefinition,
} from '../../utils/canvasTemplates';
import {
  Badge,
  Button,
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
import { LayoutTemplate, Plus, Search, Trash2 } from 'lucide-react';

interface WorkspaceTemplatesPageProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
}

const TEMPLATE_CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'flowchart', label: 'Flowcharts' },
  { id: 'data', label: 'Data & ERD' },
  { id: 'engineering', label: 'Engineering' },
  { id: 'planning', label: 'Planning' },
  { id: 'workshop', label: 'Workshops' },
  { id: 'sketch', label: 'Wireframes' },
  { id: 'custom', label: 'Custom' },
];

export function WorkspaceTemplatesPage({
  router,
  data,
  actions,
}: WorkspaceTemplatesPageProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');

  const allTemplates = useMemo<CanvasTemplateDefinition[]>(
    () => [...data.customTemplates, ...CANVAS_TEMPLATES],
    [data.customTemplates]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTemplates.filter((tpl) => {
      if (category !== 'all' && tpl.category !== category) return false;
      if (!q) return true;
      return (
        tpl.title.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.subcategory.toLowerCase().includes(q) ||
        tpl.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [allTemplates, category, query]);

  const handleUseTemplate = (tpl: CanvasTemplateDefinition) => {
    actions.onCreateCanvasFromTemplate({
      title: tpl.defaultCanvasTitle || tpl.title,
      folderId: null,
      templateId: tpl.id,
      variant: 'populated',
    });
    emitCalqueToast({
      title: `Created board from "${tpl.title}"`,
      tone: 'success',
    });
  };

  const handleDeleteTemplate = (tpl: CanvasTemplateDefinition) => {
    actions.onDeleteCustomTemplate(tpl.id);
    emitCalqueToast({
      title: `Deleted custom template "${tpl.title}"`,
      tone: 'info',
    });
  };

  const hasFilter = Boolean(query.trim()) || category !== 'all';
  const hasTemplates =
    !data.workspaceLoadError && !data.isWorkspaceHydrating && filtered.length > 0;

  return (
    <AppWorkspaceShell
      router={router}
      data={data}
      actions={actions}
      breadcrumbs={[
        { label: 'Workspace', onClick: () => router.navigate('app-home') },
        { label: 'Templates' },
      ]}
    >
      <div
        data-testid="page-app-templates"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2">
          <div className="space-y-1 min-w-0">
            <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--velum-ink)]">
              Templates
            </h1>
            <p className="text-[13px] text-[var(--velum-ink-muted)]">
              Start a document or diagram from a reusable blueprint.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <div className="w-full sm:w-64 md:w-72">
              <Field label="Search templates" labelClassName="sr-only">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <Input
                    type="text"
                    data-testid="templates-search-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search templates..."
                    className="pl-8"
                  />
                </div>
              </Field>
            </div>
            <Button
              variant={hasTemplates ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => router.navigate('app-ai')}
              className="shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Generate Custom</span>
            </Button>
          </div>
        </div>

        {data.workspaceLoadError ? (
          <ErrorState
            title="Unable to load templates"
            message={data.workspaceLoadError}
            onRetry={actions.onRetryWorkspaceLoad}
          />
        ) : data.isWorkspaceHydrating ? (
          <div aria-busy="true" aria-label="Loading templates" className="space-y-5">
            <div className="flex items-center gap-2 overflow-hidden">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-24 rounded-[8px] shrink-0" />
              ))}
            </div>
            <SkeletonCardGrid count={6} />
          </div>
        ) : (
          <>
            <Tabs value={category} onValueChange={setCategory}>
              <TabsList variant="underline" aria-label="Template categories">
                {TEMPLATE_CATEGORIES.map((cat) => (
                  <TabsTrigger key={cat.id} value={cat.id} className="tabular-nums">
                    {cat.label}
                    {cat.id === 'custom' && data.customTemplates.length > 0
                      ? ` (${data.customTemplates.length})`
                      : ''}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            {filtered.length === 0 ? (
              <EmptyState
                icon={<LayoutTemplate className="w-5 h-5" />}
                title={
                  category === 'custom' && !query.trim()
                    ? 'No custom templates yet'
                    : 'No templates match your filter'
                }
                description={
                  category === 'custom' && !query.trim()
                    ? 'Save any diagram from a studio canvas as a reusable team template, or generate a custom blueprint with AI.'
                    : 'Reset your active search or category filter to view all workspace blueprints.'
                }
                actionLabel={hasFilter ? 'Reset filters' : 'Generate with AI'}
                onAction={
                  hasFilter
                    ? () => {
                        setQuery('');
                        setCategory('all');
                      }
                    : () => router.navigate('app-ai')
                }
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-7 pt-1">
                {filtered.map((tpl) => {
                  const previewApp =
                    tpl.category === 'workshop'
                      ? 'workshop'
                      : tpl.category === 'planning'
                        ? 'plan'
                        : tpl.category === 'flowchart'
                          ? 'flow'
                          : tpl.category === 'sketch'
                            ? 'sketch'
                            : 'architect';
                  const studioMeta = getStudioIdentity(previewApp);
                  const StudioIcon = studioMeta.icon;
                  const tplEls = (tpl.previewElements || []).filter((e) => !e.isDeleted);
                  return (
                  <article
                    key={tpl.id}
                    data-testid={`template-card-${tpl.id}`}
                    className="group flex flex-col gap-2.5 min-w-0"
                  >
                    <button
                      type="button"
                      onClick={() => handleUseTemplate(tpl)}
                      aria-label={`Use template ${tpl.title}`}
                      className="aspect-[16/10] w-full rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] group-hover:border-[var(--velum-border-strong)] group-hover:shadow-[var(--velum-shadow-md)] p-1.5 flex items-center justify-center cursor-pointer overflow-hidden transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                    >
                      {tplEls.length > 0 ? (
                        <div className="w-full h-full rounded-[7px] overflow-hidden bg-[var(--velum-surface)] border border-[var(--velum-border)]/70">
                          <SceneThumbnailSVG
                            elements={tplEls}
                            backgroundColor="var(--velum-surface)"
                            theme={data.theme}
                          />
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-1.5 w-full h-full rounded-[7px] bg-[radial-gradient(var(--velum-border-strong)_1px,transparent_1px)] [background-size:14px_14px]">
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)]">
                            <Plus className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
                          </span>
                          <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)]">
                            Blank canvas
                          </span>
                        </div>
                      )}
                    </button>

                    <div className="flex items-start justify-between gap-2 min-w-0 px-0.5">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <h2 className="text-[13.5px] font-medium text-[var(--velum-ink)] leading-snug truncate group-hover:text-[var(--velum-accent-brand)] transition-colors">
                          {tpl.title}
                        </h2>
                        <div className="flex items-center gap-1.5 text-[12px] text-[var(--velum-ink-muted)] truncate">
                          <HdStudioBadge appType={previewApp} size={15} />
                          <span className="font-medium text-[var(--velum-ink-secondary)]">{studioMeta.label}</span>
                          <span>· {tpl.subcategory}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {tpl.isCustom && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete custom template ${tpl.title}`}
                            onClick={() => handleDeleteTemplate(tpl)}
                            className="!h-7 !w-7 !min-h-[28px] !min-w-[28px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="xs"
                          data-testid={`use-template-btn-${tpl.id}`}
                          onClick={() => handleUseTemplate(tpl)}
                          className="text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]"
                        >
                          Use
                        </Button>
                      </div>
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
