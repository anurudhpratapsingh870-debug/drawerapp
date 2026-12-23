import React, { useMemo, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from '../pages/workspacePageTypes';
import { VelumBrandMark } from '../icons/VelumIcons';
import {
  ChevronLeft,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  Home,
  Layers,
  LayoutTemplate,
  Menu,
  Moon,
  Palette,
  Plug,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
  FolderKanban,
  FileText,
} from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

interface AppWorkspaceShellProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
  breadcrumbs: BreadcrumbItem[];
  topActions?: React.ReactNode;
  children: React.ReactNode;
}

export function AppWorkspaceShell({
  router,
  data,
  actions,
  breadcrumbs,
  topActions,
  children,
}: AppWorkspaceShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [createMenuOpen, setCreateMenuOpen] = useState(false);

  const rootFolders = useMemo(
    () => data.folders.filter((f) => !f.parentId),
    [data.folders]
  );

  const childFoldersByParent = useMemo(() => {
    const map = new Map<string, typeof data.folders>();
    for (const f of data.folders) {
      if (!f.parentId) continue;
      const list = map.get(f.parentId) || [];
      list.push(f);
      map.set(f.parentId, list);
    }
    return map;
  }, [data.folders]);

  const activeFileCount = useMemo(
    () => data.scenes.filter((s) => !s.isTrashed && !s.isArchived).length,
    [data.scenes]
  );

  const handleSubmitFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    actions.onCreateFolder(trimmed, null);
    setNewFolderName('');
    setCreateFolderOpen(false);
  };

  const navItems = [
    {
      id: 'app-home' as const,
      label: 'Home',
      icon: Home,
      active: router.activeView === 'app-home',
      onClick: () => {
        router.navigate('app-home');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'app-ai' as const,
      label: 'AI Workspace',
      icon: Sparkles,
      active: router.activeView === 'app-ai',
      onClick: () => {
        router.navigate('app-ai');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'app-files' as const,
      label: 'Files',
      icon: FileText,
      meta: String(activeFileCount),
      active: router.activeView === 'app-files',
      onClick: () => {
        router.navigate('app-files');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'app-projects' as const,
      label: 'Projects',
      icon: FolderKanban,
      meta: String(data.projectSpaces.length),
      active:
        router.activeView === 'app-projects' || router.activeView === 'app-project-detail',
      onClick: () => {
        router.navigate('app-projects');
        setMobileMenuOpen(false);
      },
    },
  ];

  const knowledgeItems = [
    {
      id: 'app-templates' as const,
      label: 'Templates',
      icon: LayoutTemplate,
      active: router.activeView === 'app-templates',
      onClick: () => {
        router.navigate('app-templates');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'app-library' as const,
      label: 'Reference Library',
      icon: Layers,
      active: router.activeView === 'app-library',
      onClick: () => {
        router.navigate('app-library');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'app-styles' as const,
      label: 'Visual Styles',
      icon: Palette,
      active: router.activeView === 'app-styles',
      onClick: () => {
        router.navigate('app-styles');
        setMobileMenuOpen(false);
      },
    },
  ];

  const footerItems = [
    {
      id: 'app-integrations' as const,
      label: 'Integrations',
      icon: Plug,
      active: router.activeView === 'app-integrations',
      onClick: () => {
        router.navigate('app-integrations');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'app-settings' as const,
      label: 'Settings',
      icon: Settings,
      active: router.activeView === 'app-settings',
      onClick: () => {
        router.navigate('app-settings', { settingsTab: 'workspace' });
        setMobileMenuOpen(false);
      },
    },
  ];

  const renderSidebarContent = (compact: boolean) => (
    <div className="h-full flex flex-col bg-[#f8f7f4] dark:bg-[#131418] text-[#1f2328] dark:text-[#eceff4] select-none">
      {/* Workspace Brand & Collapse Header */}
      <div className="h-11 px-3 border-b border-[#e7e5df] dark:border-[#22252d] flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => router.navigate('app-home')}
          className="flex items-center gap-2 min-w-0 cursor-pointer text-left"
        >
          <VelumBrandMark size={20} />
          {!compact && (
            <div className="min-w-0">
              <div className="text-[12.5px] font-semibold tracking-[-0.01em] truncate leading-tight">
                Calque Studio
              </div>
              <div className="text-[10.5px] text-[#6e737c] dark:text-[#8f95a0] truncate leading-tight">
                {data.workspacePlan.replace('_', ' ')} workspace
              </div>
            </div>
          )}
        </button>
        {!compact && (
          <button
            type="button"
            title="Collapse sidebar"
            aria-label="Collapse workspace sidebar"
            onClick={() => setSidebarCollapsed(true)}
            className="hidden lg:flex w-6 h-6 rounded-[6px] items-center justify-center text-[#6e737c] hover:text-[#1f2328] dark:text-[#8f95a0] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.06] cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Quick Search Trigger */}
      {!compact && (
        <div className="px-2.5 pt-2.5 pb-1 shrink-0">
          <button
            type="button"
            data-testid="workspace-shell-search-btn"
            onClick={actions.onOpenCommandPalette}
            className="w-full h-8 px-2.5 rounded-[8px] border border-[#e5e3dc] dark:border-[#262a33] bg-white dark:bg-[#191b21] hover:border-[#cfcdc4] dark:hover:border-[#343946] flex items-center justify-between text-[12px] text-[#6e737c] dark:text-[#8f95a0] cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Search workspace...</span>
            </span>
            <kbd className="font-mono text-[10px] text-[#8a8f99]">⌘K</kbd>
          </button>
        </div>
      )}

      {/* Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto velum-thin-scroll px-2 py-2 space-y-4">
        {/* Core Destinations */}
        <nav aria-label="Workspace Navigation" className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-${item.id}`}
                onClick={item.onClick}
                title={item.label}
                className={`w-full h-8 px-2.5 rounded-[7px] flex items-center ${
                  compact ? 'justify-center' : 'justify-between'
                } text-[12.5px] cursor-pointer transition-colors ${
                  item.active
                    ? 'bg-[#eae8e1] dark:bg-[#23262f] text-[#111317] dark:text-white font-semibold'
                    : 'text-[#525760] dark:text-[#a1a7b3] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-[#111317] dark:hover:text-white font-medium'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  {!compact && <span className="truncate">{item.label}</span>}
                </span>
                {!compact && item.meta && (
                  <span className="font-mono-tabular text-[11px] text-[#7c818c] dark:text-[#7c8290]">
                    {item.meta}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Folders Hierarchy */}
        {!compact && (
          <div className="space-y-1">
            <div className="px-2.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#7c818c] dark:text-[#7b818e]">
                Folders
              </span>
              <button
                type="button"
                data-testid="sidebar-new-folder-btn"
                title="New folder"
                aria-label="Create new folder"
                onClick={() => setCreateFolderOpen((v) => !v)}
                className="w-5 h-5 rounded-[5px] flex items-center justify-center text-[#7c818c] hover:text-[#111317] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            {createFolderOpen && (
              <form onSubmit={handleSubmitFolder} className="px-2 py-1 flex items-center gap-1">
                <input
                  type="text"
                  autoFocus
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Folder name"
                  className="flex-1 min-w-0 h-7 px-2 rounded-[6px] border border-[#d6d3cb] dark:border-[#2e3340] bg-white dark:bg-[#191b21] text-[12px] focus:outline-none focus:border-[#2563eb]"
                />
                <button
                  type="submit"
                  className="h-7 px-2 rounded-[6px] bg-[#1f2328] dark:bg-white text-white dark:text-[#111317] text-[11px] font-semibold cursor-pointer"
                >
                  Add
                </button>
              </form>
            )}

            <div className="space-y-0.5">
              {rootFolders.map((folder) => {
                const isSelected =
                  router.activeView === 'app-folder-detail' &&
                  router.activeResourceId === folder.id;
                const childrenFolders = childFoldersByParent.get(folder.id) || [];
                const folderFileCount = data.scenes.filter(
                  (s) => !s.isTrashed && !s.isArchived && s.folderId === folder.id
                ).length;

                return (
                  <div key={folder.id} className="space-y-0.5">
                    <button
                      type="button"
                      data-testid={`sidebar-folder-${folder.id}`}
                      onClick={() => {
                        router.navigate('app-folder-detail', { resourceId: folder.id });
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full h-7.5 px-2.5 rounded-[7px] flex items-center justify-between text-[12px] cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#eae8e1] dark:bg-[#23262f] text-[#111317] dark:text-white font-semibold'
                          : 'text-[#525760] dark:text-[#a1a7b3] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-[#111317] dark:hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        {isSelected ? (
                          <FolderOpen className="w-3.5 h-3.5 shrink-0 text-[#2563eb] dark:text-[#60a5fa]" />
                        ) : (
                          <Folder className="w-3.5 h-3.5 shrink-0 opacity-75" />
                        )}
                        <span className="truncate">{folder.name}</span>
                      </span>
                      <span className="font-mono-tabular text-[10.5px] text-[#8a8f99]">
                        {folderFileCount}
                      </span>
                    </button>
                    {childrenFolders.map((sub) => {
                      const subSelected =
                        router.activeView === 'app-folder-detail' &&
                        router.activeResourceId === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          data-testid={`sidebar-folder-${sub.id}`}
                          onClick={() => {
                            router.navigate('app-folder-detail', { resourceId: sub.id });
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full h-7 pl-7 pr-2.5 rounded-[7px] flex items-center justify-between text-[11.5px] cursor-pointer transition-colors ${
                            subSelected
                              ? 'bg-[#eae8e1] dark:bg-[#23262f] text-[#111317] dark:text-white font-semibold'
                              : 'text-[#666b75] dark:text-[#9197a4] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <Folder className="w-3 h-3 shrink-0 opacity-70" />
                            <span className="truncate">{sub.name}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Knowledge & Design System */}
        <div className="space-y-1">
          {!compact && (
            <div className="px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#7c818c] dark:text-[#7b818e]">
              Knowledge &amp; System
            </div>
          )}
          <nav aria-label="Knowledge and Design System" className="space-y-0.5">
            {knowledgeItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`nav-${item.id}`}
                  onClick={item.onClick}
                  title={item.label}
                  className={`w-full h-8 px-2.5 rounded-[7px] flex items-center ${
                    compact ? 'justify-center' : 'gap-2.5'
                  } text-[12.5px] cursor-pointer transition-colors ${
                    item.active
                      ? 'bg-[#eae8e1] dark:bg-[#23262f] text-[#111317] dark:text-white font-semibold'
                      : 'text-[#525760] dark:text-[#a1a7b3] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-[#111317] dark:hover:text-white font-medium'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!compact && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Footer Links: Integrations & Settings */}
      <div className="px-2 py-2 border-t border-[#e7e5df] dark:border-[#22252d] space-y-0.5 shrink-0">
        {footerItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`nav-${item.id}`}
              onClick={item.onClick}
              title={item.label}
              className={`w-full h-8 px-2.5 rounded-[7px] flex items-center ${
                compact ? 'justify-center' : 'gap-2.5'
              } text-[12.5px] cursor-pointer transition-colors ${
                item.active
                  ? 'bg-[#eae8e1] dark:bg-[#23262f] text-[#111317] dark:text-white font-semibold'
                  : 'text-[#525760] dark:text-[#a1a7b3] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-[#111317] dark:hover:text-white font-medium'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!compact && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}

        {compact && (
          <button
            type="button"
            title="Expand sidebar"
            aria-label="Expand workspace sidebar"
            onClick={() => setSidebarCollapsed(false)}
            className="w-full h-8 rounded-[7px] flex items-center justify-center text-[#6e737c] hover:text-[#1f2328] dark:text-[#8f95a0] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div
      data-testid="app-workspace-shell"
      className="min-h-screen h-screen w-full flex overflow-hidden bg-[#fcfbf9] dark:bg-[#0f1013] text-[#1f2328] dark:text-[#eceff4]"
    >
      {/* Desktop Left Sidebar */}
      <aside
        data-testid="workspace-left-sidebar"
        className={`hidden lg:block shrink-0 h-full border-r border-[#e7e5df] dark:border-[#22252d] transition-[width] duration-150 ${
          sidebarCollapsed ? 'w-[56px]' : 'w-[240px]'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="fixed inset-0 bg-black/50 backdrop-blur-[1px]" />
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-[264px] max-w-[85vw] h-full border-r border-[#e7e5df] dark:border-[#22252d] shadow-2xl z-10"
          >
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-2.5 top-2.5 z-20 w-7 h-7 rounded-[6px] flex items-center justify-center text-[#6e737c] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {renderSidebarContent(false)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        {/* Top Utility & Breadcrumbs Header */}
        <header className="h-11 px-4 border-b border-[#e7e5df] dark:border-[#22252d] bg-[#ffffff] dark:bg-[#15171c] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-7 h-7 rounded-[6px] flex items-center justify-center text-[#525760] dark:text-[#a1a7b3] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0 text-[12.5px]">
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={`${crumb.label}_${idx}`}>
                  {idx > 0 && (
                    <span className="text-[#a0a5af] dark:text-[#555b68] select-none">/</span>
                  )}
                  {crumb.onClick ? (
                    <button
                      type="button"
                      onClick={crumb.onClick}
                      className="text-[#6e737c] dark:text-[#8f95a0] hover:text-[#111317] dark:hover:text-white truncate cursor-pointer transition-colors"
                    >
                      {crumb.label}
                    </button>
                  ) : (
                    <span className="font-semibold text-[#111317] dark:text-white truncate">
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {topActions}

            <div className="relative">
              <button
                type="button"
                data-testid="topbar-new-file-btn"
                onClick={() => setCreateMenuOpen((v) => !v)}
                className="h-7.5 px-2.5 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 transition-opacity"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New</span>
              </button>
              {createMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setCreateMenuOpen(false)}
                  />
                  <div
                    data-testid="topbar-new-file-menu"
                    className="absolute right-0 top-9 z-40 w-52 rounded-[10px] border border-[#e5e3dc] dark:border-[#2a2e38] bg-white dark:bg-[#191b22] shadow-xl p-1 text-[12px]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCreateMenuOpen(false);
                        actions.onCreateDocumentFile();
                      }}
                      className="w-full px-2.5 py-2 rounded-[7px] text-left hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-medium">New Technical Doc</span>
                      <span className="text-[10.5px] text-[#7c818c]">Doc + Canvas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateMenuOpen(false);
                        actions.onCreateDiagramFile({ appType: 'architect' });
                      }}
                      className="w-full px-2.5 py-2 rounded-[7px] text-left hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-medium">New Diagram Canvas</span>
                      <span className="text-[10.5px] text-[#7c818c]">Canvas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateMenuOpen(false);
                        router.navigate('app-ai');
                      }}
                      className="w-full px-2.5 py-2 rounded-[7px] text-left hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-medium">Generate with AI</span>
                      <span className="text-[10.5px] text-[#2563eb] dark:text-[#60a5fa]">AI</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateMenuOpen(false);
                        actions.onOpenNewCanvasModal();
                      }}
                      className="w-full px-2.5 py-2 rounded-[7px] text-left hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-medium">From Template...</span>
                      <span className="text-[10.5px] text-[#7c818c]">Gallery</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              data-testid="topbar-theme-toggle"
              aria-label={data.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={actions.onToggleTheme}
              className="w-7.5 h-7.5 rounded-[7px] border border-[#e5e3dc] dark:border-[#262a33] flex items-center justify-center text-[#525760] dark:text-[#a1a7b3] hover:text-[#111317] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05] cursor-pointer transition-colors"
            >
              {data.theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
            </button>

            {data.user ? (
              <button
                type="button"
                onClick={() => router.navigate('app-settings', { settingsTab: 'account' })}
                title={data.user.email || data.user.displayName}
                className="h-7.5 px-2 rounded-[7px] border border-[#e5e3dc] dark:border-[#262a33] flex items-center gap-1.5 text-[11.5px] font-medium hover:bg-black/[0.04] dark:hover:bg-white/[0.05] cursor-pointer"
              >
                <span className="w-4 h-4 rounded-[4px] bg-[#2563eb] text-white text-[10px] font-bold flex items-center justify-center">
                  {(data.user.displayName || 'U').slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden md:inline max-w-[96px] truncate">
                  {data.user.displayName}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => router.navigate('app-settings', { settingsTab: 'account' })}
                className="h-7.5 px-2.5 rounded-[7px] border border-[#e5e3dc] dark:border-[#262a33] text-[11.5px] font-medium text-[#525760] dark:text-[#a1a7b3] hover:text-[#111317] dark:hover:text-white cursor-pointer"
              >
                Local Vault
              </button>
            )}
          </div>
        </header>

        {/* Dedicated Page Content */}
        <main className="flex-1 min-h-0 overflow-y-auto velum-thin-scroll">
          {children}
        </main>
      </div>
    </div>
  );
}
