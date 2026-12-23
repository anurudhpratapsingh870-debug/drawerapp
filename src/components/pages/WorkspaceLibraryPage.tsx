import React, { useMemo, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import { COMMUNITY_LIBRARY_CATALOG } from '../../utils/workspaceHubEngine';
import { Check, Layers, Plus, Search, Trash2 } from 'lucide-react';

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
        className="max-w-6xl mx-auto px-5 py-6 space-y-6"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#e7e5df] dark:border-[#22252d] pb-5">
          <div className="space-y-1">
            <h1 className="font-display text-[22px] font-semibold tracking-[-0.02em]">
              Reference Library
            </h1>
            <p className="text-[13px] text-[#666b75] dark:text-[#989fa9]">
              Reusable diagram component packs, wireframe kits, and engineering reference blocks.
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-[#8a8f99] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search component packs..."
              className="w-full h-8.5 pl-8 pr-3 rounded-[8px] border border-[#dfddd5] dark:border-[#2a2e38] bg-white dark:bg-[#191b22] text-[12.5px] focus:outline-none focus:border-[#2563eb]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 border-b border-[#e7e5df] dark:border-[#22252d]">
          <button
            type="button"
            onClick={() => setTab('installed')}
            className={`pb-2.5 px-1 text-[13px] font-medium border-b-2 cursor-pointer transition-colors ${
              tab === 'installed'
                ? 'border-[#181b20] dark:border-white text-[#111317] dark:text-white'
                : 'border-transparent text-[#666b75] dark:text-[#989fa9] hover:text-[#111317] dark:hover:text-white'
            }`}
          >
            Workspace Packs ({data.libraries.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`pb-2.5 px-1 text-[13px] font-medium border-b-2 cursor-pointer transition-colors ${
              tab === 'catalog'
                ? 'border-[#181b20] dark:border-white text-[#111317] dark:text-white'
                : 'border-transparent text-[#666b75] dark:text-[#989fa9] hover:text-[#111317] dark:hover:text-white'
            }`}
          >
            Community Catalog ({COMMUNITY_LIBRARY_CATALOG.length})
          </button>
        </div>

        {tab === 'installed' ? (
          filteredInstalled.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-[#d9d6ce] dark:border-[#2a2e38] rounded-[12px] text-[13px] text-[#666b75] dark:text-[#989fa9] space-y-2">
              <p>No installed packs match your search.</p>
              <button
                type="button"
                onClick={() => setTab('catalog')}
                className="text-[#2563eb] dark:text-[#60a5fa] font-medium hover:underline cursor-pointer"
              >
                Browse Community Catalog →
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredInstalled.map((lib) => (
                <article
                  key={lib.id}
                  className="rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#7c818c]">
                      <span className="inline-flex items-center gap-1">
                        <Layers className="w-3 h-3" /> {lib.category}
                      </span>
                      <span>{lib.elements.length} items</span>
                    </div>
                    <h2 className="text-[14px] font-semibold">{lib.name}</h2>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#efede7] dark:border-[#22252d]">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => actions.onInsertLibraryToScene(lib, 'active')}
                        className="h-7.5 px-2.5 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium cursor-pointer"
                      >
                        Insert to active
                      </button>
                      <button
                        type="button"
                        onClick={() => actions.onInsertLibraryToScene(lib, 'new')}
                        className="h-7.5 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] text-[12px] font-medium cursor-pointer"
                      >
                        New board
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${lib.name}`}
                      onClick={() => actions.onRemoveCommunityPack(lib.id)}
                      className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#7c818c] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCatalog.map((pack) => {
              const isInstalled = installedIds.has(pack.id);
              return (
                <article
                  key={pack.id}
                  className="rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#7c818c]">
                      <span>{pack.category}</span>
                      <span>{pack.elements.length} items</span>
                    </div>
                    <h2 className="text-[14px] font-semibold">{pack.name}</h2>
                    <p className="text-[12.5px] text-[#666b75] dark:text-[#989fa9] leading-relaxed">
                      {pack.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#efede7] dark:border-[#22252d]">
                    <span className="text-[11px] text-[#7c818c] truncate">{pack.author}</span>
                    {isInstalled ? (
                      <span className="h-7.5 px-2.5 rounded-[7px] bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[12px] font-medium inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Installed
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => actions.onInstallCommunityPack(pack.id)}
                        className="h-7.5 px-3 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Install
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppWorkspaceShell>
  );
}
