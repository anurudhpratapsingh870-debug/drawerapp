import { StudioSymbol } from '../icons/StudioSymbol';
import { STUDIO_IDENTITY, STUDIO_ORDER } from '../../utils/studioIdentity';
import type { SubAppId } from '../../types/excalidraw';
import React, { useEffect, useMemo, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from '../pages/workspacePageTypes';
import { VelumBrandMark } from '../icons/VelumIcons';
import {
  HdThemeGlyph,
  type HdNavIconId,
} from '../icons/HdUiIcons';
import {
  Button,
  Drawer,
  DrawerContent,
  DrawerTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  VelumKbd,
} from '../ui';
import { cn } from '../../utils/cn';
import {
  ROUTE_PREFETCHERS,
  prefetchRouteChunk,
  scheduleIdlePrefetch,
} from '../../utils/moduleLoader';
import {
  ChevronLeft,
  ChevronRight,
  Cloud,
  FileText,
  Folder,
  FolderKanban,
  FolderOpen,
  FolderPlus,
  Home,
  Layers,
  LayoutTemplate,
  Menu,
  Moon,
  Palette,
  PenTool,
  Plug,
  Plus,
  Search,
  Settings,
  Sun,
  Wand2,
  X,
} from 'lucide-react';

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'calque_workspace_sidebar_collapsed_v1';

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

function readPersistedSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function AppWorkspaceShell({
  router,
  data,
  actions,
  breadcrumbs,
  topActions,
  children,
}: AppWorkspaceShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readPersistedSidebarCollapsed);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, sidebarCollapsed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  // Idle-prefetch core workspace routes & command palette without blocking first paint
  useEffect(() => {
    return scheduleIdlePrefetch([
      { key: 'app-home', factory: ROUTE_PREFETCHERS['app-home'] },
      { key: 'app-files', factory: ROUTE_PREFETCHERS['app-files'] },
      { key: 'app-ai', factory: ROUTE_PREFETCHERS['app-ai'] },
      { key: 'command-palette', factory: ROUTE_PREFETCHERS['command-palette'] },
    ]);
  }, []);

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

  const navItems: Array<{
    id: HdNavIconId;
    testId: string;
    label: string;
    meta?: string;
    shortcutHint?: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      testId: 'app-home',
      label: 'Home',
      shortcutHint: 'H',
      active: router.activeView === 'app-home' || router.activeView === 'workspace',
      onClick: () => {
        router.navigate('app-home');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'ai',
      testId: 'app-ai',
      label: 'AI Workspace',
      shortcutHint: 'A',
      active: router.activeView === 'app-ai',
      onClick: () => {
        router.navigate('app-ai');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'files',
      testId: 'app-files',
      label: 'Files',
      meta: String(activeFileCount),
      shortcutHint: 'F',
      active: router.activeView === 'app-files',
      onClick: () => {
        router.navigate('app-files');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'projects',
      testId: 'app-projects',
      label: 'Projects',
      meta: String(data.projectSpaces.length),
      shortcutHint: 'P',
      active:
        router.activeView === 'app-projects' || router.activeView === 'app-project-detail',
      onClick: () => {
        router.navigate('app-projects');
        setMobileMenuOpen(false);
      },
    },
  ];

  const knowledgeItems: Array<{
    id: HdNavIconId;
    testId: string;
    label: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'templates',
      testId: 'app-templates',
      label: 'Templates',
      active: router.activeView === 'app-templates',
      onClick: () => {
        router.navigate('app-templates');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'library',
      testId: 'app-library',
      label: 'Reference Library',
      active: router.activeView === 'app-library',
      onClick: () => {
        router.navigate('app-library');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'styles',
      testId: 'app-styles',
      label: 'Visual Styles',
      active: router.activeView === 'app-styles',
      onClick: () => {
        router.navigate('app-styles');
        setMobileMenuOpen(false);
      },
    },
  ];

  const footerItems: Array<{
    id: HdNavIconId;
    testId: string;
    label: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'integrations',
      testId: 'app-integrations',
      label: 'Integrations',
      active: router.activeView === 'app-integrations',
      onClick: () => {
        router.navigate('app-integrations');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'settings',
      testId: 'app-settings',
      label: 'Settings',
      active: router.activeView === 'app-settings',
      onClick: () => {
        router.navigate('app-settings', { settingsTab: 'workspace' });
        setMobileMenuOpen(false);
      },
    },
  ];

  const navButtonClass = (active: boolean, compact: boolean) =>
    cn(
      'w-full h-9 sm:h-[30px] px-2 rounded-[6px] flex items-center text-[13px] cursor-pointer',
      'transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]',
      compact ? 'justify-center px-0' : 'justify-between',
      active
        ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-medium'
        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-subtle)] hover:text-[var(--velum-ink)] font-normal'
    );

  const renderNavOutlineIcon = (id: HdNavIconId) => {
    const cls = 'w-4 h-4 shrink-0 text-[var(--velum-ink-muted)] group-hover:text-[var(--velum-ink)] transition-colors';
    switch (id) {
      case 'home': return <Home className={cls} strokeWidth={1.6} aria-hidden="true" />;
      case 'ai': return <Wand2 className={cls} strokeWidth={1.6} aria-hidden="true" />;
      case 'files': return <FileText className={cls} strokeWidth={1.6} aria-hidden="true" />;
      case 'projects': return <FolderKanban className={cls} strokeWidth={1.6} aria-hidden="true" />;
      case 'templates': return <LayoutTemplate className={cls} strokeWidth={1.6} aria-hidden="true" />;
      case 'library': return <Layers className={cls} strokeWidth={1.6} aria-hidden="true" />;
      case 'styles': return <Palette className={cls} strokeWidth={1.6} aria-hidden="true" />;
      case 'integrations': return <Plug className={cls} strokeWidth={1.6} aria-hidden="true" />;
      case 'settings': return <Settings className={cls} strokeWidth={1.6} aria-hidden="true" />;
      default: return <FileText className={cls} strokeWidth={1.6} aria-hidden="true" />;
    }
  };

  const renderSidebarNavItem = (
    item: {
      id: HdNavIconId;
      testId: string;
      studio?: SubAppId;
      label: string;
      meta?: string;
      shortcutHint?: string;
      active: boolean;
      onClick: () => void;
    },
    compact: boolean
  ) => {
    const button = (
      <button
        key={item.testId}
        type="button"
        data-testid={`nav-${item.testId}`}
        aria-label={compact ? item.label : undefined}
        aria-current={item.active ? 'page' : undefined}
        onClick={item.onClick}
        onPointerEnter={() => prefetchRouteChunk(item.testId)}
        onFocus={() => prefetchRouteChunk(item.testId)}
        className={cn('group', navButtonClass(item.active, compact))}
      >
        <span className={cn('inline-flex items-center min-w-0', compact ? '' : 'gap-2.5')}>
          {item.studio ? <StudioSymbol studio={item.studio} size={18} /> : renderNavOutlineIcon(item.id)}
          {!compact && <span className="truncate">{item.label}</span>}
        </span>
        {!compact && (item.meta || item.shortcutHint) && (
          <span className="inline-flex items-center gap-1.5 shrink-0">
            {item.meta && (
              <span className="tabular-nums text-[11.5px] font-medium text-[var(--velum-ink-muted)]">
                {item.meta}
              </span>
            )}
            {item.shortcutHint && (
              <kbd className="hidden group-hover:inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-[3px] border border-[var(--velum-border)] bg-[var(--velum-surface)] font-mono text-[9.5px] text-[var(--velum-ink-muted)]">
                {item.shortcutHint}
              </kbd>
            )}
          </span>
        )}
      </button>
    );

    if (!compact) return button;
    return (
      <Tooltip key={item.testId}>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="right">{item.label}</TooltipContent>
      </Tooltip>
    );
  };

  const renderSidebarContent = (compact: boolean, showMobileClose = false) => (
    <div className="h-full flex flex-col bg-[var(--velum-surface)] text-[var(--velum-ink)] select-none">
      {/* Workspace Brand & Collapse Header */}
      <div
        className={cn(
          'h-12 px-3 border-b border-[var(--velum-border)] flex items-center gap-2 shrink-0',
          compact ? 'justify-center px-2' : 'justify-between'
        )}
      >
        <button
          type="button"
          onClick={() => {
            router.navigate('app-home');
            setMobileMenuOpen(false);
          }}
          aria-label="Calque Studio Home"
          className={cn(
            'flex items-center gap-2 min-w-0 cursor-pointer text-left rounded-[8px] py-1 px-1',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]'
          )}
        >
          <VelumBrandMark size={20} />
          {!compact && (
            <div className="min-w-0">
              <div className="text-[14px] font-semibold tracking-[-0.02em] truncate leading-tight text-[var(--velum-ink)]">
                Calque
              </div>
            </div>
          )}
        </button>

        {showMobileClose ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="min-h-[44px] min-w-[44px] shrink-0"
          >
            <X className="w-4 h-4" />
          </Button>
        ) : (
          !compact && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Collapse workspace sidebar"
                  data-testid="sidebar-collapse-btn"
                  onClick={() => setSidebarCollapsed(true)}
                  className="hidden lg:inline-flex h-7 w-7 min-h-[28px] min-w-[28px] shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Collapse sidebar</TooltipContent>
            </Tooltip>
          )
        )}
      </div>

      {/* Scrollable Navigation (Single Search Bar lives cleanly in Top Header) */}
      <div className="flex-1 overflow-y-auto velum-thin-scroll px-2.5 py-3 space-y-5">
        {/* Core Destinations */}
        <nav aria-label="Workspace Navigation" className="space-y-0.5">
          {navItems.map((item) => renderSidebarNavItem(item, compact))}
        </nav>

        {!compact && data.projectSpaces.length > 0 && (
          <nav aria-label="Project shortcuts" className="space-y-1">
            <div className="px-2.5 text-xs font-medium text-[var(--velum-ink-muted)]">Projects</div>
            {data.projectSpaces.slice(0, 3).map(project => (
              <button type="button" key={project.id} className={navButtonClass(false, false)}
                onClick={() => { router.navigate('app-project-detail', { resourceId: project.id }); setMobileMenuOpen(false); }}>
                <span className="flex items-center gap-2 min-w-0"><span aria-hidden="true" className="text-[var(--velum-accent-brand)]">◇</span><span className="truncate">{project.name}</span></span>
              </button>
            ))}
          </nav>
        )}
        {/* Dedicated Apps Switcher — All 8 studios visible above the fold */}
        <div className="space-y-1">
          {!compact && (
            <div className="px-2.5 text-[11px] font-medium text-[var(--velum-ink-muted)]">
              Studios
            </div>
          )}
          <nav aria-label="Dedicated studio apps" className="space-y-0.5">
            {STUDIO_ORDER.map((studio) => renderSidebarNavItem({
              id: 'files',
              studio,
              testId: 'app-' + (studio === 'architect' ? 'schema' : studio),
              label: STUDIO_IDENTITY[studio].label,
              active: studio === 'architect' && router.activeView === 'app-schema',
              onClick: () => {
                if (studio === 'architect') {
                  router.navigate('app-schema', { resourceId: 'files' });
                } else if (studio === 'deck') {
                  router.navigate('app-deck', { resourceId: 'files' });
                } else {
                  const studioScenes = data.scenes
                    .filter((s) => !s.isTrashed && !s.isArchived && s.appType === studio)
                    .sort((a, b) => (Date.parse(b.updatedAt || '') || 0) - (Date.parse(a.updatedAt || '') || 0));
                  if (studioScenes[0]) {
                    router.navigate('editor', { subApp: studio, sceneId: studioScenes[0].id });
                  } else {
                    actions.onCreateSubAppFile(studio);
                  }
                }
                setMobileMenuOpen(false);
              },
            }, compact))}
          </nav>
        </div>

        {/* Folders Hierarchy */}
        {!compact && (
          <div className="space-y-1">
            <div className="px-2.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Folders
              </span>
              <button
                type="button"
                data-testid="sidebar-new-folder-btn"
                title="New folder"
                aria-label="Create new folder"
                onClick={() => setCreateFolderOpen((v) => !v)}
                className={cn(
                  'w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)]',
                  'hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]'
                )}
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            {createFolderOpen && (
              <form onSubmit={handleSubmitFolder} className="px-2 py-1 flex items-center gap-1.5">
                <Input
                  type="text"
                  autoFocus
                  aria-label="New folder name"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Folder name"
                  className="h-7 min-h-[28px] sm:min-h-[28px] px-2 text-[12px] flex-1 min-w-0"
                />
                <Button type="submit" variant="secondary" size="xs">
                  Add
                </Button>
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
                const folderHue =
                  folder.name.toLowerCase().includes('arch')
                    ? 'var(--badge-cobalt)'
                    : folder.name.toLowerCase().includes('prod')
                      ? 'var(--badge-emerald)'
                      : 'var(--badge-violet)';

                return (
                  <div key={folder.id} className="space-y-0.5">
                    <button
                      type="button"
                      data-testid={`sidebar-folder-${folder.id}`}
                      onClick={() => {
                        router.navigate('app-folder-detail', { resourceId: folder.id });
                        setMobileMenuOpen(false);
                      }}
                      className={cn(
                        'w-full h-[30px] px-2 rounded-[6px] flex items-center justify-between gap-2 text-[13px] cursor-pointer transition-colors duration-150',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]',
                        isSelected
                          ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-medium'
                          : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-subtle)] hover:text-[var(--velum-ink)] font-normal'
                      )}
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        {isSelected ? (
                          <FolderOpen className="w-4 h-4 shrink-0 text-[var(--velum-ink)]" strokeWidth={1.6} aria-hidden="true" />
                        ) : (
                          <Folder className="w-4 h-4 shrink-0 text-[var(--velum-ink-muted)]" strokeWidth={1.6} aria-hidden="true" />
                        )}
                        <span className="truncate">{folder.name}</span>
                      </span>
                      <span className="tabular-nums text-[11.5px] font-medium text-[var(--velum-ink-muted)] shrink-0">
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
                          className={cn(
                            'w-full h-7 pl-7 pr-2 rounded-[6px] flex items-center justify-between gap-2 text-[12.5px] cursor-pointer transition-colors duration-150',
                            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]',
                            subSelected
                              ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-medium'
                              : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-subtle)] hover:text-[var(--velum-ink)]'
                          )}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--velum-ink-muted)]" strokeWidth={1.6} aria-hidden="true" />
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
            <div className="px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Knowledge &amp; System
            </div>
          )}
          <nav aria-label="Knowledge and Design System" className="space-y-0.5">
            {knowledgeItems.map((item) => renderSidebarNavItem(item, compact))}
          </nav>
        </div>

      </div>

      {/* Footer Links: Integrations, Settings & Cloud Account */}
      <div className="px-2 py-2 border-t border-[var(--velum-border)] space-y-0.5 shrink-0">
        {footerItems.map((item) => renderSidebarNavItem(item, compact))}

        {!compact && !data.user && (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              void actions.onSignInGoogle();
            }}
            className="w-full h-8 px-2 mt-1 rounded-[6px] flex items-center gap-2.5 text-[12.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-subtle)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
          >
            <Cloud className="size-[15px] text-[var(--velum-ink-muted)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="truncate">Sign in to sync</span>
          </button>
        )}

        {compact && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="Expand workspace sidebar"
                data-testid="sidebar-expand-btn"
                onClick={() => setSidebarCollapsed(false)}
                className={cn(
                  'w-full h-8 rounded-[8px] flex items-center justify-center',
                  'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]',
                  'cursor-pointer transition-colors duration-150',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]'
                )}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Expand sidebar</TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );

  return (
    <TooltipProvider delayDuration={150}>
      <div
        data-testid="app-workspace-shell"
        className="min-h-screen h-screen w-full flex overflow-hidden bg-[var(--velum-bg)] text-[var(--velum-ink)]"
      >
        {/* Single Calm Collapsible Sidebar (Figma / Linear Option A) */}
        <aside
          data-testid="workspace-left-sidebar"
          className={cn(
            'hidden lg:block shrink-0 h-full border-r border-[var(--velum-border)]',
            'transition-[width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
            sidebarCollapsed ? 'w-[56px]' : 'w-[220px]'
          )}
        >
          {renderSidebarContent(sidebarCollapsed, false)}
        </aside>

        {/* Mobile Drawer */}
        <Drawer open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <DrawerContent side="left" hideCloseButton className="p-0 lg:hidden">
            <DrawerTitle className="sr-only">Workspace navigation</DrawerTitle>
            {renderSidebarContent(false, true)}
          </DrawerContent>
        </Drawer>

        {/* Main Content Area */}
        <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
          {/* Top Utility & Breadcrumbs Header (52px, ClickUp-style centered Cmd+K) */}
          <header className="h-[52px] px-3 sm:px-4 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-between gap-2 sm:gap-3 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Open navigation menu"
                data-testid="mobile-nav-open-btn"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden min-h-[44px] min-w-[44px] shrink-0"
              >
                <Menu className="w-4 h-4" />
              </Button>

              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 min-w-0 text-[13px] overflow-hidden"
              >
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={`${crumb.label}_${idx}`}>
                    {idx > 0 && (
                      <span
                        className="text-[var(--velum-ink-muted)] select-none shrink-0"
                        aria-hidden="true"
                      >
                        /
                      </span>
                    )}
                    {crumb.onClick ? (
                      <button
                        type="button"
                        onClick={crumb.onClick}
                        className={cn(
                          'min-w-0 truncate text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors rounded-[4px] px-1 py-0.5',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]'
                        )}
                      >
                        {crumb.label}
                      </button>
                    ) : (
                      <span className="min-w-0 truncate font-semibold text-[var(--velum-ink)]">
                        {crumb.label}
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            </div>

            {/* Single Centered Command Search Bar (Desktop >= 768px) */}
            <div className="hidden md:flex items-center flex-1 max-w-[340px] mx-2">
              <button
                type="button"
                data-testid="workspace-shell-search-btn"
                onClick={actions.onOpenCommandPalette}
                className="w-full h-8 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-bg)] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between px-2.5 gap-2 text-[12.5px] text-[var(--velum-ink-muted)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Search strokeWidth={2} className="w-4 h-4 shrink-0 text-[var(--velum-ink-secondary)]" aria-hidden="true" />
                  <span className="truncate">Search or jump to…</span>
                </span>
                <VelumKbd>⌘K</VelumKbd>
              </button>
            </div>

            <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
              {topActions}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="secondary"
                    size="sm"
                    data-testid="topbar-new-file-btn"
                    className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] sm:h-8 px-2 sm:px-3"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="sr-only sm:not-sr-only">New</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  data-testid="topbar-new-file-menu"
                  className="w-64"
                >
                  <DropdownMenuItem
                    onSelect={() => actions.onCreateDocumentFile()}
                    className="justify-between"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 shrink-0 text-[var(--velum-ink-muted)]" strokeWidth={1.6} aria-hidden="true" />
                      <span className="truncate">New Technical Doc</span>
                    </span>
                    <span className="text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                      Doc + Canvas
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => actions.onCreateDiagramFile({ appType: 'architect' })}
                    className="justify-between"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <StudioSymbol studio="architect" size={16} />
                      <span className="truncate">New Diagram Canvas</span>
                    </span>
                    <span className="text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                      Canvas
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => router.navigate('app-ai')}
                    className="justify-between"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Wand2 className="w-4 h-4 shrink-0 text-[var(--velum-ink-muted)]" strokeWidth={1.6} aria-hidden="true" />
                      <span className="truncate">Generate with AI</span>
                    </span>
                    <span className="text-[11px] text-[var(--velum-accent-brand)] font-medium shrink-0">
                      AI
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => actions.onOpenNewCanvasModal()}
                    className="justify-between"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <LayoutTemplate className="w-4 h-4 shrink-0 text-[var(--velum-ink-muted)]" strokeWidth={1.6} aria-hidden="true" />
                      <span className="truncate">From Template…</span>
                    </span>
                    <span className="text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                      Gallery
                    </span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="secondary"
                    size="icon"
                    data-testid="topbar-theme-toggle"
                    aria-label={
                      data.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
                    }
                    onClick={actions.onToggleTheme}
                    className="min-h-[44px] min-w-[44px] sm:h-8 sm:w-8 sm:min-h-[32px] sm:min-w-[32px]"
                  >
                    <HdThemeGlyph theme={data.theme === 'dark' ? 'dark' : 'light'} size={15} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {data.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                </TooltipContent>
              </Tooltip>

              {data.user ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => router.navigate('app-settings', { settingsTab: 'account' })}
                  title={data.user.email || data.user.displayName}
                  className="min-h-[44px] min-w-[44px] sm:h-8 sm:min-h-[32px] sm:min-w-[32px] px-2 gap-1.5"
                >
                  <span className="w-4 h-4 rounded-[4px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] text-[10px] font-bold flex items-center justify-center shrink-0">
                    {(data.user.displayName || 'U').slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden md:inline max-w-[96px] truncate">
                    {data.user.displayName}
                  </span>
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => router.navigate('app-settings', { settingsTab: 'account' })}
                  className="h-8 min-h-[32px] hidden sm:inline-flex"
                >
                  Local Vault
                </Button>
              )}
            </div>
          </header>

          {/* Dedicated Page Content */}
          <main className="flex-1 min-h-0 overflow-y-auto velum-thin-scroll">{children}</main>
        </div>
      </div>
    </TooltipProvider>
  );
}
