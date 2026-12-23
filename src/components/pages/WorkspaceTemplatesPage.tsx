import React, { useMemo, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import {
  CANVAS_TEMPLATES,
  type CanvasTemplateDefinition,
} from '../../utils/canvasTemplates';
import { Search, Sparkles, Trash2 } from 'lucide-react';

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
  };

  return (
    <AppWorkspaceShell
      router={router}
      data={data}
      actions={actions}
      breadcrumbs={[
        { label: 'Workspace', onClick: () => router.navigate('app-home') },
        { label: 'Templates' },
      ]}
      topActions={
        <button
          type="button"
          onClick={() => router.navigate('app-ai')}
          className="h-7.5 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#2563eb] dark:text-[#60a5fa]" />
          <span>Generate Custom</span>
        </button>
      }
    >
      <div
        data-testid="page-app-templates"
        className="max-w-6xl mx-auto px-5 py-6 space-y-6"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#e7e5df] dark:border-[#22252d] pb-5">
          <div className="space-y-1">
            <h1 className="font-display text-[22px] font-semibold tracking-[-0.02em]">
              Templates
            </h1>
            <p className="text-[13px] text-[#666b75] dark:text-[#989fa9]">
              Start a new document or architecture board from reusable blueprints and custom workspace templates.
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-[#8a8f99] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              data-testid="templates-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search templates..."
              className="w-full h-8.5 pl-8 pr-3 rounded-[8px] border border-[#dfddd5] dark:border-[#2a2e38] bg-white dark:bg-[#191b22] text-[12.5px] focus:outline-none focus:border-[#2563eb]"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {TEMPLATE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`h-7.5 px-3 rounded-[7px] text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                category === cat.id
                  ? 'bg-[#181b20] dark:bg-white text-white dark:text-[#111317]'
                  : 'border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] text-[#525760] dark:text-[#a1a7b3] hover:text-[#111317] dark:hover:text-white'
              }`}
            >
              {cat.label}
              {cat.id === 'custom' && data.customTemplates.length > 0
                ? ` (${data.customTemplates.length})`
                : ''}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-[#d9d6ce] dark:border-[#2a2e38] rounded-[12px] text-[13px] text-[#666b75] dark:text-[#989fa9]">
            No templates match your filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((tpl) => (
              <article
                key={tpl.id}
                data-testid={`template-card-${tpl.id}`}
                className="rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] p-4 flex flex-col justify-between gap-3 hover:border-[#b7b4aa] dark:hover:border-[#3c4250] transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#7c818c]">
                    <span>{tpl.categoryLabel || tpl.category}</span>
                    {tpl.isCustom && (
                      <button
                        type="button"
                        aria-label={`Delete custom template ${tpl.title}`}
                        onClick={() => actions.onDeleteCustomTemplate(tpl.id)}
                        className="text-[#7c818c] hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <h2 className="text-[14px] font-semibold text-[#111317] dark:text-white leading-snug">
                    {tpl.title}
                  </h2>
                  <p className="text-[12.5px] text-[#666b75] dark:text-[#989fa9] leading-relaxed line-clamp-2">
                    {tpl.description}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#efede7] dark:border-[#22252d]">
                  <span className="text-[11px] text-[#7c818c] truncate">
                    {tpl.subcategory}
                  </span>
                  <button
                    type="button"
                    data-testid={`use-template-btn-${tpl.id}`}
                    onClick={() => handleUseTemplate(tpl)}
                    className="h-7.5 px-3 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium cursor-pointer hover:opacity-90 shrink-0"
                  >
                    Use template
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppWorkspaceShell>
  );
}
