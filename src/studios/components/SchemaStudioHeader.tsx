import React from 'react';
import {
  Check,
  MessageSquare,
  MoreHorizontal,
  Moon,
  PanelRight,
  Play,
  Redo2,
  Search,
  Share2,
  Sparkles,
  Sun,
  Undo2,
  Menu,
} from 'lucide-react';
import type {
  ArchitectLayoutMode,
  ArchitectWorkspaceView,
  ExcalidrawElement,
  LocalSaveStatus,
  SceneDocument,
} from '../../types/excalidraw';
import { StudioPopover } from '../../components/ui/StudioPopover';
import { StudioSyncIndicator } from '../../components/ui/StudioSyncIndicator';
import { SchemaLogoMark } from '../../components/architect/eraser/SchemaIllustrations';
import { LinkedSuiteSwitcher } from '../../components/ui/LinkedSuiteSwitcher';

export interface SchemaStudioHeaderProps {
  scene: SceneDocument;
  allScenes: SceneDocument[];
  visibleElements: ExcalidrawElement[];
  frameCount: number;
  isDark: boolean;
  zenFadeActive: boolean;
  showMainMenu: boolean;
  showArchMoreMenu: boolean;
  archLayoutMode: ArchitectLayoutMode;
  archRightOpen: boolean;
  architectView: ArchitectWorkspaceView;
  archMapExplorerOpen: boolean;
  canUndo: boolean;
  canRedo: boolean;
  localSaveStatus?: LocalSaveStatus;
  cloudSyncStatus?: 'guest' | 'saving' | 'synced';
  onBackToWorkspace: () => void;
  onToggleMainMenu: () => void;
  onUpdateTitle: (title: string) => void;
  onChangeLayoutMode: (mode: ArchitectLayoutMode) => void;
  onFitElements: (els: ExcalidrawElement[]) => void;
  onSetArchRightOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  onSetArchRightTab: (tab: 'dsl' | 'studio' | 'inspector') => void;
  onSetArchitectView: (view: ArchitectWorkspaceView) => void;
  onSetArchMapExplorerOpen: (open: boolean) => void;
  onSetShowArchMoreMenu: (open: boolean) => void;
  onOpenCommandPalette: () => void;
  onStartPresent: () => void;
  onOpenShareModal: () => void;
  onToggleCommentsDrawer: () => void;
  onOpenThemeGridPopover: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSwitchScene?: (sceneId: string, focusElementId?: string) => void;
  closeAllTransientPopovers: () => void;
}

/**
 * Unified 44px "Calque Swiss Draft" studio header for Schema.
 * Identical skeleton to Trace & Huddle:
 *   Left:   CalqueStudioMark + borderless Title + quiet cloud sync dot
 *   Center: Recessed soft segmented track (Document | Both | Canvas)
 *   Right:  Search (⌘K tooltip) · Present · ONE solid Graphite Share CTA · ⋯
 */
export function SchemaStudioHeader({
  scene,
  allScenes,
  visibleElements,
  frameCount,
  isDark,
  zenFadeActive,
  showMainMenu,
  showArchMoreMenu,
  archLayoutMode,
  archRightOpen,
  architectView,
  archMapExplorerOpen,
  canUndo,
  canRedo,
  localSaveStatus,
  cloudSyncStatus,
  onBackToWorkspace,
  onToggleMainMenu,
  onUpdateTitle,
  onChangeLayoutMode,
  onFitElements,
  onSetArchRightOpen,
  onSetArchRightTab,
  onSetArchitectView,
  onSetArchMapExplorerOpen,
  onSetShowArchMoreMenu,
  onOpenCommandPalette,
  onStartPresent,
  onOpenShareModal,
  onToggleCommentsDrawer,
  onOpenThemeGridPopover,
  onUndo,
  onRedo,
  onSwitchScene,
  closeAllTransientPopovers,
}: SchemaStudioHeaderProps) {
  const openCommentsCount = scene.comments.filter((c) => !c.resolved).length;

  return (
    <header
      data-testid="architect-top-bar"
      onPointerDown={(e) => e.stopPropagation()}
      className={`hidden sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 calque-atelier schema-eraser-studio h-[44px] px-3.5 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] shrink-0 z-40 transition-opacity duration-150 ${
        zenFadeActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Zone 1: CalqueStudioMark · Borderless Title · Quiet Sync Dot */}
      <div className="relative flex items-center gap-1 min-w-0 justify-self-start max-w-full">
        <button
          type="button"
          data-testid="top-velum-home-btn"
          onClick={onBackToWorkspace}
          title="Back to Schema Files"
          aria-label="Back to Schema Files"
          className="at-icon-btn at-focus-ring text-[var(--text-primary)]"
        >
          <SchemaLogoMark size={20} />
        </button>

        {!scene.appState.zenModeEnabled && (
          <>
            <input
              type="text"
              size={Math.max(12, Math.min(34, scene.title.length + 1))}
              aria-label="Architecture Specification Title"
              title={scene.title}
              value={scene.title}
              onChange={(e) => onUpdateTitle(e.target.value)}
              className="bg-transparent font-semibold text-[15px] tracking-[-0.02em] text-[var(--text-primary)] max-w-[260px] lg:max-w-[320px] min-w-0 truncate focus:outline-none focus:ring-2 focus:ring-[var(--at-accent)] hover:bg-[var(--bg-hover)] rounded-[6px] px-2 h-8 transition-colors"
            />
            <StudioSyncIndicator localSaveStatus={localSaveStatus} cloudSyncStatus={cloudSyncStatus} />
          </>
        )}
      </div>

      {/* Zone 2: Soft Recessed Segmented Track (Document | Both | Canvas) */}
      {!scene.appState.zenModeEnabled ? (
        <div className="flex items-center justify-center justify-self-center min-w-0">
          {architectView === 'maps' && !archMapExplorerOpen ? (
            <nav
              role="tablist"
              aria-label="Document and Canvas Layout"
              className="at-seg-track shrink-0"
            >
              {(
                [
                  { id: 'doc' as ArchitectLayoutMode, label: 'Document', shortcut: 'Alt 1', testId: 'architect-layout-doc' },
                  { id: 'split' as ArchitectLayoutMode, label: 'Both', shortcut: 'Alt 2', testId: 'architect-layout-split' },
                  { id: 'canvas' as ArchitectLayoutMode, label: 'Canvas', shortcut: 'Alt 3', testId: 'architect-layout-canvas' },
                ] as const
              ).map((opt) => {
                const active = archLayoutMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-active={active ? 'true' : 'false'}
                    data-testid={opt.testId}
                    title={`${opt.label} (${opt.shortcut})`}
                    onClick={() => {
                      onChangeLayoutMode(opt.id);
                      if (opt.id === 'split') {
                        onSetArchRightOpen(false);
                      }
                      if (opt.id !== 'doc' && visibleElements.length > 0) {
                        window.requestAnimationFrame(() => {
                          window.setTimeout(() => {
                            onFitElements(visibleElements);
                          }, 80);
                        });
                      }
                    }}
                    className="at-seg-tab at-focus-ring"
                  >
                    {opt.label}
                  </button>
                );
              })}
            </nav>
          ) : (
            <nav aria-label="Architect Views" className="at-seg-track overflow-x-auto max-w-[46vw]">
              {(
                [
                  { id: 'maps' as ArchitectWorkspaceView, label: 'Maps' },
                  { id: 'models' as ArchitectWorkspaceView, label: 'Models' },
                  { id: 'rules' as ArchitectWorkspaceView, label: 'Rules' },
                  { id: 'proposals' as ArchitectWorkspaceView, label: 'Proposals' },
                  { id: 'reviews' as ArchitectWorkspaceView, label: 'Reviews' },
                  { id: 'approvals' as ArchitectWorkspaceView, label: 'Approvals' },
                ] as const
              ).map((tab) => {
                const active = architectView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`architect-view-${tab.id}`}
                    data-active={active ? 'true' : 'false'}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      closeAllTransientPopovers();
                      onSetArchitectView(tab.id);
                      onSetArchMapExplorerOpen(tab.id === 'maps');
                    }}
                    className="at-seg-tab at-focus-ring"
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      ) : (
        <div />
      )}

      {/* Zone 3: Search (⌘K) · Present · Solid Graphite Share · ⋯ */}
      {!scene.appState.zenModeEnabled && (
        <div className="relative flex items-center gap-1 shrink-0 justify-self-end">
          <button
            type="button"
            data-testid="top-command-palette-btn"
            title="Search & Commands (Ctrl+K)"
            aria-label="Search commands Ctrl+K"
            onClick={() => {
              closeAllTransientPopovers();
              onOpenCommandPalette();
            }}
            className="at-icon-btn at-focus-ring"
          >
            <Search className="w-4 h-4" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            data-testid="editor-present-btn"
            title="Present walkthrough"
            aria-label={`Present slides${frameCount > 0 ? ` (${frameCount})` : ''}`}
            onClick={() => {
              closeAllTransientPopovers();
              onStartPresent();
            }}
            className="at-icon-btn at-focus-ring lg:!w-auto lg:!px-2.5 lg:gap-1.5 text-[13px] font-medium"
          >
            <Play className="w-4 h-4 shrink-0" strokeWidth={1.7} />
            <span className="hidden lg:inline">Present</span>
          </button>

          <button
            type="button"
            data-testid="editor-share-btn"
            title="Share & Export"
            aria-label="Share and Export"
            onClick={() => {
              closeAllTransientPopovers();
              onOpenShareModal();
            }}
            className="h-8 px-2.5 lg:px-3.5 rounded-[6px] bg-[var(--bg-inverse)] hover:opacity-90 active:scale-[0.985] text-[var(--text-on-inverse)] text-[13.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-[opacity,transform] duration-120 at-focus-ring"
          >
            <Share2 className="w-3.5 h-3.5 lg:hidden" strokeWidth={1.75} />
            <span className="hidden lg:inline">Share</span>
          </button>

          <StudioPopover
            open={showArchMoreMenu}
            onOpenChange={onSetShowArchMoreMenu}
            align="right"
            widthClass="w-60"
            ariaLabel="Schema Views and Options"
            testId="architect-header-more-popover"
            trigger={
              <button
                type="button"
                data-testid="architect-header-more-btn"
                title="More actions, AI, panel & views"
                aria-label="More Schema views and options"
                aria-expanded={showArchMoreMenu}
                onClick={() => onSetShowArchMoreMenu(!showArchMoreMenu)}
                className="at-icon-btn at-focus-ring relative"
                data-active={showArchMoreMenu ? 'true' : 'false'}
              >
                <MoreHorizontal className="w-4 h-4" strokeWidth={1.7} />
                {openCommentsCount > 0 && (
                  <span
                    className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[var(--at-accent)]"
                    aria-hidden="true"
                  />
                )}
              </button>
            }
          >
            <div className="p-1.5 space-y-0.5 text-[13px]">
              <button
                type="button"
                data-testid="studio-app-menu-btn"
                data-active={showMainMenu ? 'true' : 'false'}
                onClick={() => {
                  onSetShowArchMoreMenu(false);
                  onToggleMainMenu();
                }}
                className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Menu className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.7} />
                  <span>File &amp; Studio Menu</span>
                </span>
              </button>

              <button
                type="button"
                data-testid="editor-schema-ai-btn"
                onClick={() => {
                  onSetShowArchMoreMenu(false);
                  closeAllTransientPopovers();
                  onSetArchRightTab('studio');
                  onSetArchRightOpen(true);
                }}
                className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--at-accent)]" strokeWidth={1.7} />
                  <span>Schema Assistant</span>
                </span>
                <span className="text-[12px] text-[var(--text-muted)] tabular-nums">⌘J</span>
              </button>

              {architectView === 'maps' && (
                <button
                  type="button"
                  data-testid="toggle-inspector-btn"
                  data-active={archRightOpen ? 'true' : 'false'}
                  onClick={() => {
                    onSetShowArchMoreMenu(false);
                    onSetArchRightOpen((v) => !v);
                  }}
                  className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <PanelRight className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.7} />
                    <span>Code &amp; Spec Panel</span>
                  </span>
                  {archRightOpen && <Check className="w-3.5 h-3.5 text-[var(--at-accent)]" strokeWidth={2} />}
                </button>
              )}

              <button
                type="button"
                data-testid="top-comment-btn"
                onClick={() => {
                  onSetShowArchMoreMenu(false);
                  closeAllTransientPopovers();
                  onToggleCommentsDrawer();
                }}
                className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <MessageSquare className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.7} />
                  <span>Comments</span>
                </span>
                {openCommentsCount > 0 && (
                  <span className="tabular-nums text-[12px] font-medium text-[var(--text-muted)]">
                    {openCommentsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                data-testid="top-theme-grid-btn"
                onClick={() => {
                  onSetShowArchMoreMenu(false);
                  closeAllTransientPopovers();
                  onOpenThemeGridPopover();
                }}
                className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  {isDark ? (
                    <Moon className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.7} />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.7} />
                  )}
                  <span>Theme &amp; Grid</span>
                </span>
                <span className="text-[12px] text-[var(--text-muted)]">{isDark ? 'Dark' : 'Light'}</span>
              </button>

              <div className="h-px bg-[var(--border-hairline)] my-1" />

              <button
                type="button"
                data-testid="architect-open-governance-btn"
                onClick={() => {
                  onSetShowArchMoreMenu(false);
                  closeAllTransientPopovers();
                  onSetArchMapExplorerOpen(true);
                }}
                className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--text-primary)] font-medium hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
              >
                <span>Open Governance Suite</span>
                <span className="text-[12px] text-[var(--text-muted)]">CMDB</span>
              </button>

              <div className="px-2.5 pt-1.5 pb-0.5 text-[12px] font-medium text-[var(--text-muted)]">
                Views
              </div>
              {(
                [
                  { id: 'maps' as ArchitectWorkspaceView, label: 'Maps & Hierarchy' },
                  { id: 'models' as ArchitectWorkspaceView, label: 'Models & CMDB' },
                  { id: 'rules' as ArchitectWorkspaceView, label: 'Governance Rules' },
                  { id: 'proposals' as ArchitectWorkspaceView, label: 'Proposals & BOM' },
                  { id: 'reviews' as ArchitectWorkspaceView, label: 'Reviews (8-Category)' },
                  { id: 'approvals' as ArchitectWorkspaceView, label: 'Approvals & Merge' },
                ] as const
              ).map((tab) => {
                const active = architectView === tab.id && (tab.id !== 'maps' || archMapExplorerOpen);
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={architectView === 'maps' && !archMapExplorerOpen ? `architect-view-${tab.id}` : undefined}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      onSetShowArchMoreMenu(false);
                      closeAllTransientPopovers();
                      onSetArchitectView(tab.id);
                      onSetArchMapExplorerOpen(tab.id === 'maps');
                    }}
                    className={`w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-variant)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {active && <span className="w-1.5 h-1.5 rounded-full bg-[var(--at-accent)]" />}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  onSetShowArchMoreMenu(false);
                  closeAllTransientPopovers();
                  onSetArchitectView('maps');
                  onSetArchMapExplorerOpen(false);
                }}
                className={`w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left cursor-pointer transition-colors ${
                  architectView === 'maps' && !archMapExplorerOpen
                    ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-variant)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <span>Freeform Canvas</span>
                {architectView === 'maps' && !archMapExplorerOpen && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--at-accent)]" />
                )}
              </button>

              <div className="h-px bg-[var(--border-hairline)] my-1" />

              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={() => {
                    onUndo();
                    onSetShowArchMoreMenu(false);
                  }}
                  className="h-8 px-2 rounded-[6px] flex items-center justify-center gap-1.5 text-[12px] text-[var(--text-variant)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" strokeWidth={1.7} />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  onClick={() => {
                    onRedo();
                    onSetShowArchMoreMenu(false);
                  }}
                  className="h-8 px-2 rounded-[6px] flex items-center justify-center gap-1.5 text-[12px] text-[var(--text-variant)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
                >
                  <Redo2 className="w-3.5 h-3.5" strokeWidth={1.7} />
                  <span>Redo</span>
                </button>
              </div>

              <div className="pt-1">
                <LinkedSuiteSwitcher scene={scene} allScenes={allScenes} onSwitchScene={onSwitchScene} className="w-full" />
              </div>
            </div>
          </StudioPopover>
        </div>
      )}
    </header>
  );
}
