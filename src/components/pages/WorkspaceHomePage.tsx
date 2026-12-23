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
  ArrowRight,
  FileText,
  Folder,
  FolderKanban,
  LayoutTemplate,
  PenTool,
  Sparkles,
  Star,
} from 'lucide-react';

interface WorkspaceHomePageProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
}

export function WorkspaceHomePage({ router, data, actions }: WorkspaceHomePageProps) {
  const activeFiles = useMemo(
    () => data.scenes.filter((s) => !s.isTrashed && !s.isArchived),
    [data.scenes]
  );

  const recentFiles = useMemo(() => activeFiles.slice(0, 6), [activeFiles]);
  const starredFiles = useMemo(
    () => activeFiles.filter((s) => s.isFavorite).slice(0, 6),
    [activeFiles]
  );
  const recentDocs = useMemo(
    () =>
      activeFiles
        .filter((s) => (s.proposalMarkdown && s.proposalMarkdown.trim().length > 0) || s.appType === 'architect')
        .slice(0, 5),
    [activeFiles]
  );
  const starterTemplates = useMemo(() => CANVAS_TEMPLATES.slice(1, 5), []);

  const folderNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of data.folders) map.set(f.id, f.name);
    return map;
  }, [data.folders]);

  return (
    <AppWorkspaceShell
      router={router}
      data={data}
      actions={actions}
      breadcrumbs={[{ label: 'Workspace' }, { label: 'Home' }]}
    >
      <div
        data-testid="page-app-home"
        className="max-w-6xl mx-auto px-5 py-6 space-y-8"
      >
        {/* Compact Header & Quick Creation Actions */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#e7e5df] dark:border-[#22252d] pb-5">
          <div className="space-y-1">
            <h1 className="font-display text-[22px] font-semibold tracking-[-0.02em]">
              Engineering Workspace
            </h1>
            <p className="text-[13px] text-[#666b75] dark:text-[#989fa9]">
              Resume active diagrams, technical specifications, projects, and AI design threads.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="home-new-doc-btn"
              onClick={() => actions.onCreateDocumentFile()}
              className="h-8.5 px-3 rounded-[8px] border border-[#dfddd5] dark:border-[#2a2e38] bg-white dark:bg-[#191b22] hover:border-[#b7b4aa] dark:hover:border-[#3c4250] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#2563eb] dark:text-[#60a5fa]" />
              <span>New Document</span>
            </button>
            <button
              type="button"
              data-testid="home-new-diagram-btn"
              onClick={() => actions.onCreateDiagramFile({ appType: 'architect' })}
              className="h-8.5 px-3 rounded-[8px] border border-[#dfddd5] dark:border-[#2a2e38] bg-white dark:bg-[#191b22] hover:border-[#b7b4aa] dark:hover:border-[#3c4250] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <PenTool className="w-3.5 h-3.5 text-[#0d9488] dark:text-[#34d399]" />
              <span>New Diagram</span>
            </button>
            <button
              type="button"
              data-testid="home-ask-ai-btn"
              onClick={() => router.navigate('app-ai')}
              className="h-8.5 px-3.5 rounded-[8px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 transition-opacity"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Open AI Workspace</span>
            </button>
          </div>
        </section>

        {/* Recently Opened Files */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-[#1f2328] dark:text-[#eceff4]">
              Recently Opened
            </h2>
            <button
              type="button"
              onClick={() => router.navigate('app-files')}
              className="text-[12px] font-medium text-[#525760] dark:text-[#989fa9] hover:text-[#111317] dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <span>All files</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {recentFiles.map((scene) => {
              const activeEls = (scene.elements || []).filter((e) => !e.isDeleted);
              const folderLabel = folderNameById.get(scene.folderId) || 'Workspace';
              return (
                <div
                  key={scene.id}
                  data-testid={`home-recent-file-${scene.id}`}
                  className="group rounded-[10px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e] hover:border-[#c8c4b9] dark:hover:border-[#383e4d] overflow-hidden transition-colors flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => actions.onOpenFile(scene.id, 'split')}
                    className="h-32 w-full bg-[#f7f6f2] dark:bg-[#111317] border-b border-[#eceae3] dark:border-[#22252d] p-2 cursor-pointer text-left block overflow-hidden"
                  >
                    <SceneThumbnailSVG
                      elements={activeEls}
                      backgroundColor={data.theme === 'dark' ? '#111317' : '#f7f6f2'}
                      theme={data.theme}
                    />
                  </button>
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => actions.onOpenFile(scene.id, 'split')}
                      className="min-w-0 text-left flex-1 cursor-pointer"
                    >
                      <div className="text-[13px] font-medium text-[#181b20] dark:text-[#f2f4f8] truncate group-hover:text-[#2563eb] dark:group-hover:text-[#60a5fa] transition-colors">
                        {scene.title}
                      </div>
                      <div className="text-[11.5px] text-[#737882] dark:text-[#8d94a0] truncate mt-0.5 font-mono-tabular">
                        {folderLabel} · {scene.updatedAt} · {activeEls.length} items
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={scene.isFavorite ? 'Remove star' : 'Star file'}
                      onClick={() => actions.onToggleFavorite(scene.id)}
                      className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#8d929c] hover:text-amber-500 hover:bg-black/[0.04] dark:hover:bg-white/[0.05] cursor-pointer shrink-0"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          scene.isFavorite ? 'fill-amber-400 text-amber-400' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Two-column Utilitarian Strip: Projects + Modified Docs & Starred */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 cols: Active Projects & Recently Modified Documents */}
          <div className="lg:col-span-7 space-y-6">
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold">Recent Projects</h2>
                <button
                  type="button"
                  onClick={() => router.navigate('app-projects')}
                  className="text-[12px] text-[#666b75] dark:text-[#989fa9] hover:text-[#111317] dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>View all</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="divide-y divide-[#eceae3] dark:divide-[#22252d] rounded-[10px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e]">
                {data.projectSpaces.slice(0, 4).map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    data-testid={`home-project-${proj.id}`}
                    onClick={() =>
                      router.navigate('app-project-detail', { resourceId: proj.id })
                    }
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#faf9f6] dark:hover:bg-[#1c1f27] cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FolderKanban
                        className="w-4 h-4 shrink-0"
                        style={{ color: proj.color || '#2563eb' }}
                      />
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium truncate">{proj.name}</div>
                        <div className="text-[11.5px] text-[#737882] dark:text-[#8d94a0] truncate">
                          {proj.description}
                        </div>
                      </div>
                    </div>
                    <div className="text-[11.5px] font-mono-tabular text-[#737882] dark:text-[#8d94a0] shrink-0">
                      {proj.boardIds.length} files · {proj.status}
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold">Recently Modified Documents</h2>
                <button
                  type="button"
                  onClick={() => actions.onCreateDocumentFile()}
                  className="text-[12px] text-[#2563eb] dark:text-[#60a5fa] hover:underline cursor-pointer"
                >
                  + New spec
                </button>
              </div>
              <div className="divide-y divide-[#eceae3] dark:divide-[#22252d] rounded-[10px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e]">
                {recentDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#faf9f6] dark:hover:bg-[#1c1f27] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => actions.onOpenFile(doc.id, 'document')}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <FileText className="w-4 h-4 shrink-0 text-[#666b75] dark:text-[#8d94a0]" />
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium truncate">{doc.title}</div>
                        <div className="text-[11.5px] text-[#737882] dark:text-[#8d94a0] truncate font-mono-tabular">
                          Updated {doc.updatedAt} · {doc.author}
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => actions.onOpenFile(doc.id, 'document')}
                        className="h-7 px-2 rounded-[6px] text-[11.5px] font-medium text-[#525760] dark:text-[#a1a7b3] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        Doc
                      </button>
                      <button
                        type="button"
                        onClick={() => actions.onOpenFile(doc.id, 'split')}
                        className="h-7 px-2 rounded-[6px] text-[11.5px] font-medium text-[#2563eb] dark:text-[#60a5fa] hover:bg-[#2563eb]/[0.08] cursor-pointer"
                      >
                        Split
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right 5 cols: Starred, AI Sessions, Frequently Used Templates */}
          <div className="lg:col-span-5 space-y-6">
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold">Starred Files</h2>
                <span className="font-mono-tabular text-[11.5px] text-[#737882]">
                  {starredFiles.length}
                </span>
              </div>
              <div className="rounded-[10px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e] divide-y divide-[#eceae3] dark:divide-[#22252d]">
                {starredFiles.length === 0 ? (
                  <div className="px-3.5 py-4 text-[12px] text-[#737882]">
                    Star important diagrams or technical specs to pin them here.
                  </div>
                ) : (
                  starredFiles.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => actions.onOpenFile(s.id, 'split')}
                      className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#faf9f6] dark:hover:bg-[#1c1f27] cursor-pointer transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                        <span className="text-[12.5px] font-medium truncate">{s.title}</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#737882] shrink-0">
                        {s.updatedAt}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold">Recent AI Sessions</h2>
                <button
                  type="button"
                  onClick={() => router.navigate('app-ai')}
                  className="text-[12px] text-[#2563eb] dark:text-[#60a5fa] hover:underline cursor-pointer"
                >
                  Open AI
                </button>
              </div>
              <div className="rounded-[10px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e] divide-y divide-[#eceae3] dark:divide-[#22252d]">
                {data.aiSessions.length === 0 ? (
                  <div className="px-3.5 py-4 flex items-center justify-between gap-3">
                    <span className="text-[12px] text-[#737882]">
                      No AI engineering sessions yet.
                    </span>
                    <button
                      type="button"
                      onClick={() => router.navigate('app-ai')}
                      className="h-7 px-2.5 rounded-[6px] border border-[#dfddd5] dark:border-[#2a2e38] text-[11.5px] font-medium cursor-pointer"
                    >
                      Start session
                    </button>
                  </div>
                ) : (
                  data.aiSessions.slice(0, 4).map((sess) => (
                    <button
                      key={sess.id}
                      type="button"
                      onClick={() => router.navigate('app-ai')}
                      className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#faf9f6] dark:hover:bg-[#1c1f27] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Sparkles className="w-3.5 h-3.5 text-[#2563eb] dark:text-[#60a5fa] shrink-0" />
                        <span className="text-[12.5px] font-medium truncate">{sess.title}</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#737882] shrink-0">
                        {sess.messages.length} msgs
                      </span>
                    </button>
                  ))
                )}
              </div>
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold">Quick Templates</h2>
                <button
                  type="button"
                  onClick={() => router.navigate('app-templates')}
                  className="text-[12px] text-[#666b75] dark:text-[#989fa9] hover:text-[#111317] dark:hover:text-white cursor-pointer"
                >
                  Browse gallery
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {starterTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      actions.onCreateCanvasFromTemplate({
                        title: tpl.defaultCanvasTitle || tpl.title,
                        folderId: data.folders[0]?.id || null,
                        templateId: tpl.id,
                        variant: 'populated',
                      })
                    }
                    className="p-2.5 rounded-[9px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e] hover:border-[#2563eb] dark:hover:border-[#60a5fa] text-left cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-[12px] font-medium truncate">
                      <LayoutTemplate className="w-3.5 h-3.5 text-[#737882] shrink-0" />
                      <span className="truncate">{tpl.title}</span>
                    </div>
                    <div className="text-[11px] text-[#737882] truncate mt-0.5">
                      {tpl.subcategory}
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-2">
              <h2 className="text-[13px] font-semibold">Folders</h2>
              <div className="flex flex-wrap gap-1.5">
                {data.folders.slice(0, 6).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => router.navigate('app-folder-detail', { resourceId: f.id })}
                    className="h-7 px-2.5 rounded-[7px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e] hover:border-[#c8c4b9] dark:hover:border-[#383e4d] text-[12px] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Folder className="w-3.5 h-3.5 text-[#737882]" />
                    <span>{f.name}</span>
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
