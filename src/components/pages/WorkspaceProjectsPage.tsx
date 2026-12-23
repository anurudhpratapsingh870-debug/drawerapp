import React, { useMemo, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import {
  computeSpaceHealthMetrics,
  createProjectSpace,
  toggleBoardInSpace,
} from '../../utils/projectSpacesEngine';
import {
  ArrowLeft,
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
  const [description, setDescription] = useState('');
  const [targetQuarter, setTargetQuarter] = useState('Q1 2027');
  const [attachFileId, setAttachFileId] = useState('');
  const [projectNoteDraft, setProjectNoteDraft] = useState('');

  const selectedProject = useMemo(
    () => (projectId ? data.projectSpaces.find((p) => p.id === projectId) || null : null),
    [data.projectSpaces, projectId]
  );

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const created = createProjectSpace({
      name: name.trim(),
      description: description.trim() || 'Technical architecture, specs, and collaborative diagrams.',
      owner: data.user?.displayName || 'Workspace Lead',
      targetQuarter,
    });
    actions.onUpdateProjectSpaces([created, ...data.projectSpaces]);
    setName('');
    setDescription('');
    setCreateOpen(false);
    router.navigate('app-project-detail', { resourceId: created.id });
  };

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
        <div className="max-w-3xl mx-auto px-5 py-12 space-y-3">
          <h1 className="font-display text-[18px] font-semibold">Project not found</h1>
          <p className="text-[13px] text-[#737882]">
            The requested project ID &ldquo;{projectId}&rdquo; could not be located in this workspace.
          </p>
          <button
            type="button"
            onClick={() => router.navigate('app-projects')}
            className="h-8 px-3 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium cursor-pointer"
          >
            Back to Projects
          </button>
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

    const handleSaveMemoryRule = (e: React.FormEvent) => {
      e.preventDefault();
      const text = projectNoteDraft.trim();
      if (!text) return;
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
          className="max-w-6xl mx-auto px-5 py-6 space-y-6"
        >
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-[#e7e5df] dark:border-[#22252d] pb-5">
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => router.navigate('app-projects')}
                className="text-[12px] text-[#737882] hover:text-[#111317] dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Projects</span>
              </button>
              <h1 className="font-display text-[22px] font-semibold tracking-[-0.02em] flex items-center gap-2.5">
                <FolderKanban
                  className="w-5 h-5 shrink-0"
                  style={{ color: selectedProject.color || '#2563eb' }}
                />
                <span>{selectedProject.name}</span>
              </h1>
              <p className="text-[13px] text-[#666b75] dark:text-[#989fa9] max-w-2xl">
                {selectedProject.description}
              </p>
              <div className="text-[12px] text-[#737882] font-mono-tabular pt-0.5">
                Owner: {selectedProject.owner} · Target: {selectedProject.targetQuarter || 'Active'} ·{' '}
                Health: {metrics.overallHealthScore}/100 ({metrics.riskLevel})
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  actions.onCreateDocumentFile({
                    projectId: selectedProject.id,
                    title: `${selectedProject.name} Spec`,
                  })
                }
                className="h-8 px-3 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] bg-white dark:bg-[#191b22] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#2563eb]" />
                <span>New Project Doc</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  actions.onCreateDiagramFile({
                    projectId: selectedProject.id,
                    appType: 'architect',
                    title: `${selectedProject.name} Diagram`,
                  })
                }
                className="h-8 px-3 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] bg-white dark:bg-[#191b22] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <PenTool className="w-3.5 h-3.5 text-[#0d9488]" />
                <span>New Diagram</span>
              </button>
              <button
                type="button"
                onClick={() => router.navigate('app-ai')}
                className="h-8 px-3 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ask AI on Project</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Project Files */}
            <div className="lg:col-span-8 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[13px] font-semibold">
                  Project Files &amp; Diagrams ({projectFiles.length})
                </h2>
                {attachableFiles.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="Link existing file to project"
                      value={attachFileId}
                      onChange={(e) => setAttachFileId(e.target.value)}
                      className="h-7.5 px-2 rounded-[6px] border border-[#e5e3dc] dark:border-[#262a33] bg-white dark:bg-[#191b22] text-[12px]"
                    >
                      <option value="">Link existing file...</option>
                      {attachableFiles.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!attachFileId}
                      onClick={() => {
                        if (!attachFileId) return;
                        actions.onUpdateProjectSpaces(
                          data.projectSpaces.map((p) =>
                            p.id === selectedProject.id
                              ? toggleBoardInSpace(p, attachFileId)
                              : p
                          )
                        );
                        setAttachFileId('');
                      }}
                      className="h-7.5 px-2.5 rounded-[6px] border border-[#dfddd5] dark:border-[#2a2e38] text-[12px] font-medium disabled:opacity-40 cursor-pointer"
                    >
                      Attach
                    </button>
                  </div>
                )}
              </div>

              <div className="divide-y divide-[#eceae3] dark:divide-[#22252d] rounded-[10px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e]">
                {projectFiles.length === 0 ? (
                  <div className="p-6 text-[12.5px] text-[#737882]">
                    No files linked to this project yet. Create a doc or diagram above, or link an existing workspace file.
                  </div>
                ) : (
                  projectFiles.map((f) => (
                    <div
                      key={f.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#faf9f6] dark:hover:bg-[#1c1f27]"
                    >
                      <button
                        type="button"
                        onClick={() => actions.onOpenFile(f.id, 'split')}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <FileText className="w-4 h-4 shrink-0 text-[#666b75]" />
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium truncate">{f.title}</div>
                          <div className="text-[11px] text-[#737882] font-mono-tabular">
                            {f.updatedAt} · {(f.elements || []).filter((e) => !e.isDeleted).length} elements
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => actions.onOpenFile(f.id, 'split')}
                          className="h-7 px-2.5 rounded-[6px] border border-[#e5e3dc] dark:border-[#262a33] text-[11.5px] font-medium cursor-pointer"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          title="Remove from project"
                          onClick={() =>
                            actions.onUpdateProjectSpaces(
                              data.projectSpaces.map((p) =>
                                p.id === selectedProject.id
                                  ? toggleBoardInSpace(p, f.id)
                                  : p
                              )
                            )
                          }
                          className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#737882] hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Project AI Context & Members */}
            <div className="lg:col-span-4 space-y-5">
              <section className="rounded-[10px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e] p-4 space-y-3">
                <div className="text-[12px] font-semibold">Project Architecture Context</div>
                <form onSubmit={handleSaveMemoryRule} className="space-y-2">
                  <textarea
                    rows={2}
                    value={projectNoteDraft}
                    onChange={(e) => setProjectNoteDraft(e.target.value)}
                    placeholder="Add stack constraints, SLA targets, or domain rules for AI..."
                    className="w-full p-2 rounded-[7px] border border-[#e5e3dc] dark:border-[#262a33] bg-[#faf9f6] dark:bg-[#111317] text-[12px] resize-none focus:outline-none focus:border-[#2563eb]"
                  />
                  <button
                    type="submit"
                    className="h-7.5 px-3 rounded-[6px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[11.5px] font-medium cursor-pointer"
                  >
                    Save Context Rule
                  </button>
                </form>
                <div className="space-y-1.5 pt-1">
                  {projectMemories.length === 0 ? (
                    <div className="text-[11.5px] text-[#737882]">
                      No project-specific AI constraints yet.
                    </div>
                  ) : (
                    projectMemories.map((m) => (
                      <div
                        key={m.id}
                        className="p-2 rounded-[7px] border border-[#eceae3] dark:border-[#242832] text-[12px]"
                      >
                        {m.content}
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="rounded-[10px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    <span>Project Contributors</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#737882]">
                    {data.members.length}
                  </span>
                </div>
                <div className="divide-y divide-[#eceae3] dark:divide-[#22252d]">
                  {data.members.slice(0, 5).map((m) => (
                    <div key={m.id} className="py-1.5 flex items-center justify-between text-[12px]">
                      <span className="truncate">{m.name}</span>
                      <span className="font-mono text-[11px] text-[#737882]">{m.role}</span>
                    </div>
                  ))}
                </div>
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
        className="max-w-6xl mx-auto px-5 py-6 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e7e5df] dark:border-[#22252d] pb-4">
          <div>
            <h1 className="font-display text-[20px] font-semibold tracking-[-0.02em]">
              Projects
            </h1>
            <p className="text-[12.5px] text-[#666b75] dark:text-[#989fa9]">
              Organize linked architecture diagrams, RFC specs, repositories, and AI context per initiative.
            </p>
          </div>
          <button
            type="button"
            data-testid="projects-new-btn"
            onClick={() => setCreateOpen((v) => !v)}
            className="h-8 px-3 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Project</span>
          </button>
        </div>

        {createOpen && (
          <form
            onSubmit={handleCreateProject}
            className="p-4 rounded-[10px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e] space-y-3 max-w-xl"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-[12px]">
                <span className="font-medium">Project Name</span>
                <input
                  type="text"
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Payments Ledger v3"
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2e3340] bg-transparent text-[12.5px]"
                />
              </label>
              <label className="block space-y-1 text-[12px]">
                <span className="font-medium">Target Cycle</span>
                <input
                  type="text"
                  value={targetQuarter}
                  onChange={(e) => setTargetQuarter(e.target.value)}
                  placeholder="Q1 2027"
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2e3340] bg-transparent text-[12.5px]"
                />
              </label>
            </div>
            <label className="block space-y-1 text-[12px]">
              <span className="font-medium">Scope &amp; Technical Focus</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Services, data models, and architecture deliverables..."
                className="w-full h-8 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2e3340] bg-transparent text-[12.5px]"
              />
            </label>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="h-8 px-3 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium cursor-pointer"
              >
                Create Project
              </button>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="h-8 px-2.5 text-[12px] text-[#737882] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.projectSpaces.map((proj) => {
            const metrics = computeSpaceHealthMetrics(proj, data.scenes);
            return (
              <div
                key={proj.id}
                data-testid={`project-card-${proj.id}`}
                className="rounded-[10px] border border-[#e6e4dd] dark:border-[#242832] bg-white dark:bg-[#16181e] p-4 flex flex-col justify-between gap-4 hover:border-[#c8c4b9] dark:hover:border-[#383e4d] transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        router.navigate('app-project-detail', { resourceId: proj.id })
                      }
                      className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                    >
                      <FolderKanban
                        className="w-4 h-4 shrink-0"
                        style={{ color: proj.color || '#2563eb' }}
                      />
                      <span className="text-[14px] font-semibold truncate">{proj.name}</span>
                    </button>
                    <span className="font-mono-tabular text-[11px] text-[#737882] uppercase shrink-0">
                      {proj.status}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#666b75] dark:text-[#989fa9] line-clamp-2">
                    {proj.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#eceae3] dark:border-[#22252d] flex items-center justify-between text-[11.5px] font-mono-tabular text-[#737882]">
                  <span>
                    {metrics.totalBoards} files · {metrics.totalElements} items
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      router.navigate('app-project-detail', { resourceId: proj.id })
                    }
                    className="font-sans font-medium text-[#2563eb] dark:text-[#60a5fa] hover:underline cursor-pointer"
                  >
                    Open →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppWorkspaceShell>
  );
}
