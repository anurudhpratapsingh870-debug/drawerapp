import React, { useState } from 'react';
import {
  ElementType,
  ScenePage,
  WorkspaceComplexityMode,
} from '../types/excalidraw';
import {
  BOARD_LOOK_KITS,
  BoardLookId,
} from '../utils/personalizationEngine';
import {
  IconMenu,
  IconUndo,
  IconRedo,
  IconShare,
  IconSpark,
  IconImage,
  IconClose,
  IconDownload,
  IconLayers,
  IconHistory,
  IconPlay,
  IconSearch,
  IconSun,
  IconMoon,
  IconMaximize,
  IconTidyGrid,
  IconMoreHorizontal,
} from './icons/VelumIcons';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from './ui';
import { playTactileSound } from '../utils/tactileSound';

export interface MobileToolDescriptor {
  id: ElementType;
  label: string;
  icon: React.ReactNode;
}

interface MobileStudioChromeProps {
  title: string;
  onChangeTitle: (next: string) => void;
  onOpenMainMenu: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  tool: ElementType;
  onSelectTool: (t: ElementType) => void;
  toolItems: MobileToolDescriptor[];
  onInsertImage: () => void;
  onOpenAI: () => void;
  onOpenShare: () => void;
  onOpenExport: () => void;
  onOpenLayers: () => void;
  onOpenHistory: () => void;
  onOpenStencils: () => void;
  onOpenStyleStudio?: () => void;
  onOpenCommandPalette: () => void;
  onStartPresent: () => void;
  onAutoBeautify: () => void;
  onApplyBoardLook: (lookId: BoardLookId) => void;
  onFitCanvas: () => void;
  zoomPct: number;
  isDark: boolean;
  onToggleTheme: () => void;
  complexityMode: WorkspaceComplexityMode;
  onBackToOverview?: () => void;
  pages: ScenePage[];
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  zenMode: boolean;
  onExitZen: () => void;
  viewMode: boolean;
  onOpenTraceReference?: () => void;
}

const PRIMARY_MOBILE_TOOL_IDS: ElementType[] = [
  'selection',
  'hand',
  'rectangle',
  'arrow',
  'freedraw',
  'text',
];

export function MobileStudioChrome({
  title,
  onChangeTitle,
  onOpenMainMenu,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  tool,
  onSelectTool,
  toolItems,
  onInsertImage,
  onOpenAI,
  onOpenShare,
  onOpenExport,
  onOpenLayers,
  onOpenHistory,
  onOpenStencils,
  onOpenStyleStudio,
  onOpenCommandPalette,
  onStartPresent,
  onAutoBeautify,
  onApplyBoardLook,
  onFitCanvas,
  zoomPct,
  isDark,
  onToggleTheme,
  complexityMode,
  onBackToOverview,
  pages,
  activePageId,
  onSelectPage,
  onAddPage,
  zenMode,
  onExitZen,
  viewMode,
  onOpenTraceReference,
}: MobileStudioChromeProps) {
  const [activeSheet, setActiveSheet] = useState<'tools' | 'actions' | null>(null);

  const primaryTools = PRIMARY_MOBILE_TOOL_IDS
    .map((id) => toolItems.find((item) => item.id === id))
    .filter((item): item is MobileToolDescriptor => Boolean(item));

  const secondaryTools = toolItems.filter(
    (item) => !PRIMARY_MOBILE_TOOL_IDS.includes(item.id)
  );

  if (zenMode) {
    return (
      <div className="sm:hidden fixed top-2.5 inset-x-2.5 z-40 flex items-center justify-between pointer-events-none">
        <button
          type="button"
          onClick={onOpenMainMenu}
          aria-label="Open Calque Studio Menu"
          className="pointer-events-auto w-11 h-11 rounded-[16px] bg-[var(--velum-surface)]/95 border border-[var(--velum-border-strong)] shadow-[var(--velum-shadow-sm)] flex items-center justify-center text-[var(--velum-ink)] cursor-pointer"
        >
          <IconMenu className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onExitZen}
          className="pointer-events-auto h-10 px-3.5 rounded-[16px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-xs font-semibold shadow-md cursor-pointer"
        >
          Exit Focus
        </button>
      </div>
    );
  }

  return (
    <>
      {/* SLIM SINGLE-ROW MOBILE TOP BAR (48px) */}
      <header
        data-testid="mobile-studio-topbar"
        onPointerDown={(e) => e.stopPropagation()}
        className="velum-instrument-rail sm:hidden fixed top-2 inset-x-2 z-40 h-12 px-1.5 flex items-center justify-between gap-1 text-[var(--velum-ink)]"
      >
        <div className="flex items-center gap-1 min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpenMainMenu}
            aria-label="Open Studio Menu"
            className="w-10 h-10 rounded-[8px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] shrink-0 cursor-pointer"
          >
            <IconMenu className="w-4 h-4" />
          </button>
          <input
            type="text"
            aria-label="Board Title"
            value={title}
            onChange={(e) => onChangeTitle(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-[13px] font-semibold text-[var(--velum-ink)] truncate px-1 focus:outline-none focus:ring-1 focus:ring-[var(--velum-accent)] rounded"
          />
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            aria-label="Undo"
            disabled={!canUndo}
            onClick={onUndo}
            className="w-10 h-10 rounded-[8px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] disabled:opacity-30 cursor-pointer"
          >
            <IconUndo className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Redo"
            disabled={!canRedo}
            onClick={onRedo}
            className="w-10 h-10 rounded-[8px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] disabled:opacity-30 cursor-pointer"
          >
            <IconRedo className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Share Board"
            onClick={onOpenShare}
            className="h-9 px-2.5 rounded-[8px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <IconShare className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
          <button
            type="button"
            data-testid="mobile-more-actions-btn"
            aria-label="More Board Actions"
            aria-expanded={activeSheet === 'actions'}
            onClick={() => {
              playTactileSound('pop');
              setActiveSheet((s) => (s === 'actions' ? null : 'actions'));
            }}
            className={`w-10 h-10 rounded-[8px] flex items-center justify-center cursor-pointer ${
              activeSheet === 'actions'
                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
            }`}
          >
            <IconMoreHorizontal size={18} />
          </button>
        </div>
      </header>

      {/* THUMB-ZONE BOTTOM TOOL DOCK (52px) */}
      {!viewMode && (
        <nav
          data-testid="mobile-studio-dock"
          aria-label="Mobile Drawing Tools"
          onPointerDown={(e) => e.stopPropagation()}
          className="velum-instrument-rail sm:hidden fixed bottom-2 inset-x-2 z-40 h-[52px] px-1.5 flex items-center justify-between gap-0.5"
        >
          {primaryTools.map((item) => {
            const active = tool === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-active={active ? 'true' : 'false'}
                aria-label={item.label}
                aria-pressed={active}
                onClick={() => {
                  onSelectTool(item.id);
                  setActiveSheet(null);
                }}
                className={`velum-instrument-btn flex-1 min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center cursor-pointer ${
                  active
                    ? 'text-[var(--velum-accent)]'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                {item.icon}
              </button>
            );
          })}

          <button
            type="button"
            data-testid="mobile-more-tools-btn"
            aria-label="More Tools and AI"
            aria-expanded={activeSheet === 'tools'}
            onClick={() => {
              playTactileSound('pop');
              setActiveSheet((s) => (s === 'tools' ? null : 'tools'));
            }}
            className={`min-w-[44px] min-h-[44px] px-2.5 rounded-[8px] border border-[var(--velum-border-strong)] text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              activeSheet === 'tools'
                ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
            }`}
          >
            <span>+</span>
            <span className="text-[11px]">More</span>
          </button>
        </nav>
      )}

      {/* SMOOTH MOBILE BOTTOM SHEET (Tools Sheet OR Actions Sheet) */}
      <Drawer
        open={Boolean(activeSheet)}
        onOpenChange={(open) => {
          if (!open) setActiveSheet(null);
        }}
      >
        {activeSheet && (
          <DrawerContent
            side="bottom"
            hideCloseButton
            aria-label={activeSheet === 'tools' ? 'More Drawing Tools' : 'Board Actions and Looks'}
            data-testid={activeSheet === 'tools' ? 'mobile-tools-sheet' : 'mobile-actions-sheet'}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="sm:hidden max-h-[78dvh] overflow-y-auto velum-thin-scroll rounded-t-[24px] p-4 pb-6 space-y-4 text-[var(--velum-ink)]"
          >
            <div className="w-10 h-1.5 rounded-full bg-[var(--velum-border-strong)] mx-auto" />

            <div className="flex items-center justify-between">
              <DrawerTitle className="font-display text-sm font-bold">
                {activeSheet === 'tools' ? 'More Tools & Insert' : 'Board Controls & Looks'}
              </DrawerTitle>
              <DrawerDescription className="sr-only">
                {activeSheet === 'tools'
                  ? 'Select additional drawing tools and AI actions'
                  : 'Manage board looks, pages, and studio controls'}
              </DrawerDescription>
              <button
                type="button"
                aria-label="Close Sheet"
                onClick={() => setActiveSheet(null)}
                className="w-9 h-9 rounded-[8px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            {activeSheet === 'tools' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  {secondaryTools.map((item) => {
                    const active = tool === item.id;
                    const shortLabelMap: Partial<Record<ElementType, string>> = {
                      highlighter: 'Highlighter',
                      eyedropper: 'Eyedropper',
                      eraser: 'Eraser',
                      sticky: 'Sticky Note',
                      frame: 'Slide Frame',
                      comment: 'Comment',
                      laser: 'Laser',
                    };
                    const cleanLabel = shortLabelMap[item.id] || item.label.split('—')[0].trim();
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectTool(item.id);
                          setActiveSheet(null);
                        }}
                        className={`min-h-[52px] px-2 py-2.5 rounded-[16px] border flex flex-col items-center justify-center gap-1.5 text-[11px] font-medium cursor-pointer ${
                          active
                            ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                            : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[var(--velum-ink)]'
                        }`}
                      >
                        {item.icon}
                        <span className="truncate max-w-full">{cleanLabel}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSheet(null);
                      onInsertImage();
                    }}
                    className="min-h-[52px] px-2 py-2.5 rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex flex-col items-center justify-center gap-1.5 text-[11px] font-medium cursor-pointer"
                  >
                    <IconImage className="w-4 h-4" />
                    <span>Image</span>
                  </button>
                  {onOpenTraceReference && (
                    <button
                      type="button"
                      data-testid="mobile-trace-image-btn"
                      aria-label="Trace Image / Vectorize Ink"
                      onClick={() => {
                        setActiveSheet(null);
                        onOpenTraceReference();
                      }}
                      className="min-h-[52px] px-2 py-2.5 rounded-[16px] border border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)]/45 text-[var(--velum-accent)] flex flex-col items-center justify-center gap-1.5 text-[11px] font-semibold cursor-pointer"
                    >
                      <IconLayers className="w-4 h-4" />
                      <span className="truncate max-w-full">Trace / Vectorize</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSheet(null);
                      onOpenAI();
                    }}
                    className="min-h-[46px] px-3 rounded-[16px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <IconSpark className="w-4 h-4" />
                    <span>AI Studio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSheet(null);
                      onOpenStencils();
                    }}
                    className="min-h-[46px] px-3 rounded-[16px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <IconTidyGrid className="w-4 h-4" />
                    <span>Stencils</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* 1-Click Make It Clean */}
                <button
                  type="button"
                  onClick={() => {
                    onAutoBeautify();
                    setActiveSheet(null);
                  }}
                  className="w-full min-h-[46px] px-4 rounded-[16px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <IconSpark className="w-4 h-4" />
                  <span>Make It Clean (Auto-Beautify Board)</span>
                </button>

                {/* 1-Click Board Looks */}
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-[var(--velum-ink-muted)]">
                    1-Click Board Looks
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {BOARD_LOOK_KITS.map((kit) => (
                      <button
                        key={kit.id}
                        type="button"
                        onClick={() => {
                          onApplyBoardLook(kit.id);
                          setActiveSheet(null);
                        }}
                        className="min-h-[48px] px-3 py-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-left flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="text-xs font-semibold truncate">{kit.label}</span>
                        <span className="flex items-center gap-0.5 shrink-0">
                          {kit.previewSwatches.map((hex, i) => (
                            <span
                              key={`${kit.id}-${i}`}
                              className="w-3 h-3 rounded-full border border-black/20"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pages Switcher */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[var(--velum-ink-muted)]">
                    Pages ({pages.length})
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {pages.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onSelectPage(p.id);
                          setActiveSheet(null);
                        }}
                        className={`h-9 px-3 rounded-[8px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                          p.id === activePageId
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] border border-[var(--velum-accent)]/40'
                            : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        onAddPage();
                        setActiveSheet(null);
                      }}
                      className="h-9 px-3 rounded-[8px] border border-dashed border-[var(--velum-border-strong)] text-xs font-semibold text-[var(--velum-ink-secondary)] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      + Page
                    </button>
                  </div>
                </div>

                {/* Active Sub-App Info (switch only from Overview) */}
                {onBackToOverview && (
                  <button
                    type="button"
                    data-testid="mobile-back-overview-btn"
                    onClick={() => {
                      setActiveSheet(null);
                      onBackToOverview();
                    }}
                    className="w-full h-9 px-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/70 flex items-center justify-between text-xs font-semibold text-[var(--velum-ink)] cursor-pointer"
                  >
                    <span>
                      App: {complexityMode === 'workshop' ? 'Workshop' : complexityMode === 'sketch' || complexityMode === 'simple' || complexityMode === 'focus' ? 'Sketch' : 'Architect'}
                    </span>
                    <span className="text-[var(--velum-accent)]">Switch in Overview →</span>
                  </button>
                )}

                {/* Utility Grid */}
                <div className="grid grid-cols-3 gap-2 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      onFitCanvas();
                      setActiveSheet(null);
                    }}
                    className="min-h-[48px] rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <IconMaximize className="w-4 h-4" />
                    <span className="tabular-nums">Fit ({zoomPct}%)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleTheme();
                      setActiveSheet(null);
                    }}
                    className="min-h-[48px] rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    {isDark ? <IconSun className="w-4 h-4" /> : <IconMoon className="w-4 h-4" />}
                    <span>{isDark ? 'Light' : 'Dark'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSheet(null);
                      onOpenCommandPalette();
                    }}
                    className="min-h-[48px] rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <IconSearch className="w-4 h-4" />
                    <span>Commands</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSheet(null);
                      onOpenLayers();
                    }}
                    className="min-h-[48px] rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <IconLayers className="w-4 h-4" />
                    <span>Layers</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSheet(null);
                      onOpenHistory();
                    }}
                    className="min-h-[48px] rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <IconHistory className="w-4 h-4" />
                    <span>History</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSheet(null);
                      onOpenExport();
                    }}
                    className="min-h-[48px] rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <IconDownload className="w-4 h-4" />
                    <span>Export</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSheet(null);
                      onStartPresent();
                    }}
                    className="min-h-[48px] rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <IconPlay className="w-4 h-4" />
                    <span>Present</span>
                  </button>
                  {onOpenStyleStudio && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSheet(null);
                        onOpenStyleStudio();
                      }}
                      className="col-span-2 min-h-[48px] rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <IconSpark size={16} className="text-[var(--velum-accent)]" />
                      <span>Customize Workspace</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </DrawerContent>
        )}
      </Drawer>
    </>
  );
}
