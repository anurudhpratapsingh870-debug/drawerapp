import React, { useState, useEffect } from 'react';
import {
  ElementType,
  ExcalidrawElement,
  ScenePage,
} from '../../types/excalidraw';
import {
  BASIC_FLOWCHART_SHAPES,
  createBasicLibraryElement,
} from '../../utils/studioPalette';
import {
  WORKSHOP_REACTION_STAMPS,
  WORKSHOP_STICKY_PALETTE,
  createChecklistCardElement,
  createKanbanBoard3Col,
  createPrioritizationMatrix2x2,
  createReactionStickerElement,
  createSectionHeaderBannerElement,
  createSmartStickyElement,
  createSwimlaneContainerElement,
  createUserJourneyCardElement,
} from '../../utils/workspaceModeEngine';
import { CANVAS_TEMPLATES, CanvasTemplateId } from '../../utils/canvasTemplates';
import {
  IconArrow,
  IconClose,
  IconComment,
  IconFlowGraph,
  IconFrame,
  IconHistory,
  IconLayers,
  IconMinus,
  IconPen,
  IconPlus,
  IconRect,
  IconSelect,
  IconSpark,
  IconSticky,
  IconText,
  IconTidyGrid,
} from '../icons/VelumIcons';
import { SketchAssetGlyph, WorkshopWidgetGlyph } from './ShellAssetGlyphs';

type WorkshopFlyoutId = 'templates' | 'sticky' | 'shapes' | 'widgets' | 'stickers' | 'pages' | null;

export interface WorkshopBoardShellProps {
  theme: 'light' | 'dark';
  tool: ElementType;
  onSelectTool: (tool: ElementType) => void;
  armedStamp: string | null;
  onSelectStamp: (emoji: string | null) => void;
  externalStickyFlyoutTick?: number;
  // Insertion
  viewportCenter: { x: number; y: number };
  onInsertElement: (el: ExcalidrawElement, label?: string) => void;
  onInsertElements: (els: ExcalidrawElement[], label?: string) => void;
  onApplyTemplate: (templateId: CanvasTemplateId) => void;
  onLoadSampleBoard: () => void;
  // Pages, History & Zoom
  pages: ScenePage[];
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onOpenHistory: () => void;
  zoomPct: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitCanvas: () => void;
  showMinimap: boolean;
  onToggleMinimap: () => void;
  onAutoClusterByColor: () => void;
  onTidyGrid: () => void;
  zenMode?: boolean;
  children: React.ReactNode;
}

const WORKSHOP_TEMPLATE_IDS: CanvasTemplateId[] = [
  'workshop-sprint-retro',
  'workshop-impact-effort',
  'workshop-customer-journey',
  'workshop-brainstorm-voting',
];

export function WorkshopBoardShell({
  theme,
  tool,
  onSelectTool,
  armedStamp,
  onSelectStamp,
  externalStickyFlyoutTick = 0,
  viewportCenter,
  onInsertElement,
  onInsertElements,
  onApplyTemplate,
  onLoadSampleBoard,
  pages,
  activePageId,
  onSelectPage,
  onAddPage,
  onOpenHistory,
  zoomPct,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitCanvas,
  showMinimap,
  onToggleMinimap,
  onAutoClusterByColor,
  onTidyGrid,
  zenMode = false,
  children,
}: WorkshopBoardShellProps) {
  const [activeFlyout, setActiveFlyout] = useState<WorkshopFlyoutId>(null);

  useEffect(() => {
    if (externalStickyFlyoutTick > 0) {
      setActiveFlyout('sticky');
    }
  }, [externalStickyFlyoutTick]);

  useEffect(() => {
    const closeAll = () => setActiveFlyout(null);
    window.addEventListener('velum-close-all-transient', closeAll);
    return () => window.removeEventListener('velum-close-all-transient', closeAll);
  }, []);

  useEffect(() => {
    if (!activeFlyout) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveFlyout(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeFlyout]);

  const toggleFlyout = (id: WorkshopFlyoutId) => {
    setActiveFlyout((prev) => (prev === id ? null : id));
  };

  const workshopTemplates = CANVAS_TEMPLATES.filter((t) =>
    WORKSHOP_TEMPLATE_IDS.includes(t.id)
  );

  const quickShapes = BASIC_FLOWCHART_SHAPES.filter((b) =>
    ['process-box', 'rounded-pill', 'decision-diamond', 'container-frame'].includes(b.id)
  );

  const activePage = pages.find((p) => p.id === activePageId) || pages[0];

  return (
    <div
      data-testid="workshop-board-shell"
      className="flex-1 min-h-0 w-full relative overflow-hidden bg-[var(--velum-canvas)]"
    >
      {/* FULL-BLEED OPEN COLLABORATIVE CANVAS */}
      <div className="relative w-full h-full overflow-hidden">
        {children}

        {/* Transparent dismiss backdrop whenever a Workshop flyout is open */}
        {activeFlyout && (
          <div
            aria-hidden="true"
            data-testid="workshop-flyout-backdrop"
            className="absolute inset-0 z-25 bg-transparent"
            onPointerDown={() => setActiveFlyout(null)}
            onClick={() => setActiveFlyout(null)}
          />
        )}

        {/* FLOATING LEFT VERTICAL CREATION DOCK (FigJam-inspired tactile pill) */}
        {!zenMode && (
          <aside
            role="toolbar"
            aria-label="Workshop Creation Dock"
            data-testid="workshop-left-dock"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-[14px] top-1/2 -translate-y-1/2 z-30 w-[52px] py-2 px-1.5 rounded-[16px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-[0_8px_30px_rgba(15,23,42,0.10)] flex flex-col items-center gap-1.5 select-none"
          >
            {/* 1. Select (V) */}
            <button
              type="button"
              data-testid="workshop-tool-selection"
              data-active={tool === 'selection' && !activeFlyout ? 'true' : 'false'}
              title="Select (V)"
              onClick={() => {
                setActiveFlyout(null);
                onSelectStamp(null);
                onSelectTool('selection');
              }}
              className={`relative w-9 h-9 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                tool === 'selection' && !activeFlyout
                  ? 'bg-[var(--velum-accent)] text-white shadow-xs'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconSelect className="w-[17px] h-[17px]" />
            </button>

            {/* 2. Templates */}
            <button
              type="button"
              data-testid="workshop-tool-templates"
              data-active={activeFlyout === 'templates' ? 'true' : 'false'}
              title="Workshop Templates & Sample Board"
              onClick={() => toggleFlyout('templates')}
              className={`w-9 h-9 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                activeFlyout === 'templates'
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconFlowGraph className="w-[17px] h-[17px]" />
            </button>

            {/* 3. Text (T) */}
            <button
              type="button"
              data-testid="workshop-tool-text"
              data-active={tool === 'text' ? 'true' : 'false'}
              title="Text (T)"
              onClick={() => {
                setActiveFlyout(null);
                onSelectTool('text');
              }}
              className={`w-9 h-9 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                tool === 'text'
                  ? 'bg-[var(--velum-accent)] text-white shadow-xs'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconText className="w-[17px] h-[17px]" />
            </button>

            {/* 4. Sticky Note (N) — Tactile Warm Yellow FigJam Pad */}
            <button
              type="button"
              data-testid="workshop-tool-sticky"
              data-active={activeFlyout === 'sticky' || tool === 'sticky' ? 'true' : 'false'}
              title="Sticky Note (N)"
              onClick={() => toggleFlyout('sticky')}
              className={`relative w-9 h-9 rounded-[10px] flex items-center justify-center cursor-pointer transition-all ${
                activeFlyout === 'sticky' || tool === 'sticky'
                  ? 'bg-[#FFE066] text-[#1E1E1E] ring-2 ring-[#F59E0B] shadow-xs'
                  : 'bg-[#FEF3C7]/85 text-[#92400E] border border-[#FCD34D]/60 hover:bg-[#FFE066] hover:text-[#1E1E1E]'
              }`}
            >
              <IconSticky className="w-[17px] h-[17px] -translate-x-[1px] -translate-y-[1px]" />
              <span className="absolute bottom-[2.5px] right-[3.5px] text-[7.5px] font-mono opacity-65 leading-none">N</span>
            </button>

            {/* 5. Shapes (R) */}
            <button
              type="button"
              data-testid="workshop-tool-shapes"
              data-active={activeFlyout === 'shapes' || tool === 'rectangle' ? 'true' : 'false'}
              title="Shapes (R)"
              onClick={() => toggleFlyout('shapes')}
              className={`w-9 h-9 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                activeFlyout === 'shapes' || tool === 'rectangle'
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconRect className="w-[17px] h-[17px]" />
            </button>

            {/* 6. Connector (A) */}
            <button
              type="button"
              data-testid="workshop-tool-arrow"
              data-active={tool === 'arrow' ? 'true' : 'false'}
              title="Connector (A)"
              onClick={() => {
                setActiveFlyout(null);
                onSelectTool('arrow');
              }}
              className={`w-9 h-9 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                tool === 'arrow'
                  ? 'bg-[var(--velum-accent)] text-white shadow-xs'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconArrow className="w-[17px] h-[17px]" />
            </button>

            {/* 7. Pen / Highlighter (P) */}
            <button
              type="button"
              data-testid="workshop-tool-freedraw"
              data-active={tool === 'freedraw' || tool === 'highlighter' ? 'true' : 'false'}
              title="Pen & Marker (P)"
              onClick={() => {
                setActiveFlyout(null);
                onSelectTool('freedraw');
              }}
              className={`w-9 h-9 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                tool === 'freedraw' || tool === 'highlighter'
                  ? 'bg-[var(--velum-accent)] text-white shadow-xs'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconPen className="w-[17px] h-[17px]" />
            </button>

            {/* 8. Frame (F) */}
            <button
              type="button"
              data-testid="workshop-tool-frame"
              data-active={tool === 'frame' ? 'true' : 'false'}
              title="Frame (F)"
              onClick={() => {
                setActiveFlyout(null);
                onSelectTool('frame');
              }}
              className={`w-9 h-9 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                tool === 'frame'
                  ? 'bg-[var(--velum-accent)] text-white shadow-xs'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconFrame className="w-[17px] h-[17px]" />
            </button>

            <div className="w-6 h-px bg-[var(--velum-border)] my-0.5" />

            {/* 9. Workshop Widgets (Matrix, Kanban, Journey, Swimlanes, Action Cards) */}
            <button
              type="button"
              data-testid="workshop-tool-widgets"
              data-active={activeFlyout === 'widgets' ? 'true' : 'false'}
              title="Workshop Widgets (2×2 Matrix, Kanban, Journey, Swimlanes)"
              onClick={() => toggleFlyout('widgets')}
              className={`w-9 h-9 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                activeFlyout === 'widgets'
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconTidyGrid className="w-[17px] h-[17px]" />
            </button>

            {/* 10. Emoji Stickers */}
            <button
              type="button"
              data-testid="workshop-tool-stickers"
              data-active={activeFlyout === 'stickers' || Boolean(armedStamp) ? 'true' : 'false'}
              title="Emoji Reaction Stickers"
              onClick={() => toggleFlyout('stickers')}
              className={`w-9 h-9 rounded-[10px] flex items-center justify-center text-[15px] cursor-pointer transition-colors ${
                activeFlyout === 'stickers' || armedStamp
                  ? 'bg-[var(--velum-accent-soft)] ring-1 ring-[var(--velum-accent)]'
                  : 'hover:bg-[var(--velum-surface-muted)]'
              }`}
            >
              <span>{armedStamp || '💡'}</span>
            </button>

            {/* 11. Comment (C) */}
            <button
              type="button"
              data-testid="workshop-tool-comment"
              data-active={tool === 'comment' ? 'true' : 'false'}
              title="Pin Comment (C)"
              onClick={() => {
                setActiveFlyout(null);
                onSelectTool('comment');
              }}
              className={`w-9 h-9 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                tool === 'comment'
                  ? 'bg-[var(--velum-accent)] text-white shadow-xs'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconComment className="w-[17px] h-[17px]" />
            </button>
          </aside>
        )}

        {/* FLYOUTS ANCHORED TO LEFT DOCK (left 72px) */}
        {!zenMode && activeFlyout === 'sticky' && (
          <div
            data-testid="workshop-sticky-flyout"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-[72px] top-1/2 -translate-y-1/2 z-30 w-[224px] p-3 rounded-[10px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-xl space-y-2.5 select-none velum-animate-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-[var(--velum-ink)]">
                Drop Sticky Note
              </span>
              <button
                type="button"
                aria-label="Close Sticky Picker"
                onClick={() => setActiveFlyout(null)}
                className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {WORKSHOP_STICKY_PALETTE.map((swatch) => (
                <button
                  key={swatch.id}
                  type="button"
                  data-testid={`workshop-sticky-swatch-${swatch.id}`}
                  onClick={() => {
                    const jitter = {
                      x: viewportCenter.x + Math.round((Math.random() - 0.5) * 36),
                      y: viewportCenter.y + Math.round((Math.random() - 0.5) * 36),
                    };
                    const sticky = createSmartStickyElement(jitter, theme, {
                      colorId: swatch.id,
                      text: 'New idea...',
                      authorName: 'Facilitator',
                    });
                    onInsertElement(sticky, `Add ${swatch.label} Sticky`);
                    setActiveFlyout(null);
                  }}
                  className="h-14 rounded-[4px] border shadow-xs flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform hover:scale-[1.04]"
                  style={{
                    backgroundColor: theme === 'dark' ? swatch.darkBg : swatch.lightBg,
                    borderColor: theme === 'dark' ? swatch.darkStroke : swatch.lightStroke,
                    color: theme === 'dark' ? swatch.darkText : swatch.lightText,
                  }}
                >
                  <span className="text-[10.5px] font-semibold leading-none">{swatch.label.split(' ')[0]}</span>
                </button>
              ))}
            </div>
            <div className="pt-1.5 border-t border-[var(--velum-border)] grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onAutoClusterByColor();
                  setActiveFlyout(null);
                }}
                className="h-7 rounded-[7px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer"
              >
                Cluster Color
              </button>
              <button
                type="button"
                onClick={() => {
                  onTidyGrid();
                  setActiveFlyout(null);
                }}
                className="h-7 rounded-[7px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer"
              >
                Tidy Grid
              </button>
            </div>
          </div>
        )}

        {!zenMode && activeFlyout === 'widgets' && (
          <div
            data-testid="workshop-widgets-flyout"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-[76px] top-1/2 -translate-y-1/2 z-30 w-[264px] p-3 rounded-[14px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-xl space-y-2.5 select-none velum-animate-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-[var(--velum-ink)]">
                Workshop Widgets
              </span>
              <button
                type="button"
                aria-label="Close Widgets"
                onClick={() => setActiveFlyout(null)}
                className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  id: 'matrix-2x2',
                  label: '2×2 Matrix',
                  run: () =>
                    onInsertElements(
                      createPrioritizationMatrix2x2(viewportCenter, theme),
                      'Insert 2×2 Priority Matrix'
                    ),
                },
                {
                  id: 'kanban-3',
                  label: 'Retro Kanban',
                  run: () =>
                    onInsertElements(
                      createKanbanBoard3Col(viewportCenter, theme),
                      'Insert Retro Kanban Board'
                    ),
                },
                {
                  id: 'journey',
                  label: 'Journey Card',
                  run: () =>
                    onInsertElement(
                      createUserJourneyCardElement(viewportCenter, theme, { title: 'Stage 1 · Discovery' }),
                      'Insert User Journey Card'
                    ),
                },
                {
                  id: 'swimlane',
                  label: 'Swimlanes',
                  run: () =>
                    onInsertElement(
                      createSwimlaneContainerElement(viewportCenter, theme),
                      'Insert Swimlane Container'
                    ),
                },
                {
                  id: 'action-card',
                  label: 'Action Card',
                  run: () =>
                    onInsertElement(
                      createChecklistCardElement(viewportCenter, theme),
                      'Insert Action Item Card'
                    ),
                },
                {
                  id: 'section-banner',
                  label: 'Section Banner',
                  run: () =>
                    onInsertElement(
                      createSectionHeaderBannerElement(viewportCenter, theme, 'Phase 1 · Ideation'),
                      'Insert Section Banner'
                    ),
                },
              ].map((w) => (
                <button
                  key={w.id}
                  type="button"
                  data-testid={`workshop-widget-${w.id}`}
                  onClick={() => {
                    w.run();
                    setActiveFlyout(null);
                  }}
                  className="h-[68px] p-2 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/55 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] flex flex-col items-center justify-center gap-1.5 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer transition-colors"
                >
                  <WorkshopWidgetGlyph id={w.id} />
                  <span className="text-[11px] font-medium leading-none">{w.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {!zenMode && activeFlyout === 'templates' && (
          <div
            data-testid="workshop-templates-flyout"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-[76px] top-1/2 -translate-y-1/2 z-30 w-[280px] p-3 rounded-[14px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-xl space-y-2.5 select-none velum-animate-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-[var(--velum-ink)]">
                Workshop Templates
              </span>
              <button
                type="button"
                aria-label="Close Templates"
                onClick={() => setActiveFlyout(null)}
                className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              data-testid="workshop-load-sample-btn"
              onClick={() => {
                onLoadSampleBoard();
                setActiveFlyout(null);
              }}
              className="w-full h-8 px-2.5 rounded-[9px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-white text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <IconLayers className="w-3.5 h-3.5" />
              <span>Load Sample Workshop Page</span>
            </button>
            <div className="space-y-1.5 max-h-[260px] overflow-y-auto velum-thin-scroll">
              {workshopTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  data-testid={`workshop-tpl-${tpl.id}`}
                  onClick={() => {
                    onApplyTemplate(tpl.id);
                    setActiveFlyout(null);
                  }}
                  className="w-full p-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 text-left cursor-pointer transition-colors"
                >
                  <div className="text-[12px] font-semibold text-[var(--velum-ink)]">{tpl.title}</div>
                  <div className="text-[10.5px] text-[var(--velum-ink-muted)] mt-0.5 line-clamp-2">
                    {tpl.description}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {!zenMode && activeFlyout === 'shapes' && (
          <div
            data-testid="workshop-shapes-flyout"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-[76px] top-1/2 -translate-y-1/2 z-30 w-[204px] p-3 rounded-[16px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-xl space-y-2.5 select-none velum-animate-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[var(--velum-ink)]">Shapes</span>
              <button
                type="button"
                aria-label="Close Shapes"
                onClick={() => setActiveFlyout(null)}
                className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {quickShapes.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    onInsertElement(createBasicLibraryElement(b, viewportCenter, theme), `Insert ${b.label}`);
                    setActiveFlyout(null);
                  }}
                  className="h-16 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] flex flex-col items-center justify-center gap-1.5 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer transition-all"
                >
                  <SketchAssetGlyph id={b.id} />
                  <span className="text-[11px] font-medium leading-none">{b.label.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {!zenMode && activeFlyout === 'stickers' && (
          <div
            data-testid="workshop-stickers-flyout"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-[76px] top-1/2 -translate-y-1/2 z-30 w-[236px] p-3 rounded-[14px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-xl space-y-2.5 select-none velum-animate-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-[var(--velum-ink)]">
                Emoji Stickers
              </span>
              <button
                type="button"
                aria-label="Close Stickers"
                onClick={() => setActiveFlyout(null)}
                className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {WORKSHOP_REACTION_STAMPS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  data-testid={`workshop-sticker-${emoji}`}
                  onClick={() => {
                    const sticker = createReactionStickerElement(viewportCenter, emoji);
                    onInsertElement(sticker, `Drop ${emoji} Sticker`);
                    setActiveFlyout(null);
                  }}
                  className="h-10 rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] text-[18px] flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                >
                  {emoji}
                </button>
              ))}
            </div>
            <div className="text-[10.5px] text-[var(--velum-ink-muted)]">
              Click a sticker to drop onto board, or arm a reaction stamp:
            </div>
            <div className="flex items-center gap-1">
              {WORKSHOP_REACTION_STAMPS.map((emoji) => (
                <button
                  key={`arm-${emoji}`}
                  type="button"
                  onClick={() => {
                    onSelectStamp(armedStamp === emoji ? null : emoji);
                    setActiveFlyout(null);
                  }}
                  className={`flex-1 h-7 rounded-[7px] border text-[13px] cursor-pointer ${
                    armedStamp === emoji
                      ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]'
                      : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)]'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* BOTTOM-RIGHT MINIMAL STRIP: Pages Popover | History | - 100% + | Fit | Map */}
        {!zenMode && (
          <div
            data-testid="workshop-bottom-right-strip"
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex absolute bottom-3.5 right-3.5 z-30 items-center gap-1.5 select-none"
          >
            {/* Pages / Frames Popover */}
            <div className="relative">
              <button
                type="button"
                data-testid="workshop-pages-popover-btn"
                onClick={() => toggleFlyout('pages')}
                className={`h-8 px-2.5 rounded-[9px] bg-[var(--velum-surface)] border shadow-sm text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeFlyout === 'pages'
                    ? 'border-[var(--velum-accent)] text-[var(--velum-accent)]'
                    : 'border-[var(--velum-border)] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                <IconLayers className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                <span className="max-w-[120px] truncate">{activePage?.name || 'Page 1'}</span>
              </button>
              {activeFlyout === 'pages' && (
                <div
                  data-testid="workshop-pages-popover"
                  className="absolute bottom-10 right-0 z-40 w-56 p-2 rounded-[12px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-xl space-y-1.5"
                >
                  <div className="flex items-center justify-between px-1.5 py-0.5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Board Pages
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onAddPage();
                        setActiveFlyout(null);
                      }}
                      className="text-[11px] font-medium text-[var(--velum-accent)] hover:underline cursor-pointer"
                    >
                      + New
                    </button>
                  </div>
                  <div className="space-y-0.5 max-h-44 overflow-y-auto velum-thin-scroll">
                    {pages.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onSelectPage(p.id);
                          setActiveFlyout(null);
                        }}
                        className={`w-full h-7 px-2 rounded-[6px] text-left text-[12px] truncate cursor-pointer ${
                          p.id === activePageId
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                            : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              data-testid="workshop-history-btn"
              onClick={onOpenHistory}
              title="Version History"
              className="h-8 px-2.5 rounded-[9px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-sm text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <IconHistory className="w-3.5 h-3.5" />
              <span>History</span>
            </button>

            <div className="h-8 px-1 rounded-[9px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-sm flex items-center gap-0.5 text-[11.5px]">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={onZoomOut}
                className="w-6.5 h-6.5 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconMinus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={onResetZoom}
                className="px-1.5 h-6.5 rounded-[6px] font-mono-tabular font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                {zoomPct}%
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={onZoomIn}
                className="w-6.5 h-6.5 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconPlus className="w-3 h-3" />
              </button>
              <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />
              <button
                type="button"
                onClick={onFitCanvas}
                className="px-1.5 h-6.5 rounded-[6px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                Fit
              </button>
              <button
                type="button"
                data-testid="workshop-toggle-map-btn"
                onClick={onToggleMinimap}
                className={`px-1.5 h-6.5 rounded-[6px] font-medium cursor-pointer transition-colors ${
                  showMinimap
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                Map
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
