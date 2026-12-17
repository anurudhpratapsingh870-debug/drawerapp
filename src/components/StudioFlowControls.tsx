import React, { useState, useRef, useEffect } from 'react';
import {
  CameraBookmark,
  HarmonizePaletteId,
  WorkspaceComplexityMode,
} from '../types/excalidraw';
import {
  HARMONIZE_PALETTES,
  UntangleDensity,
  UntangleConnectorStyle,
  DragSwapMode,
} from '../utils/canvasFlowEngine';
import {
  BOARD_LOOK_KITS,
  BoardLookId,
} from '../utils/personalizationEngine';
import { IconBookmark, IconClose, IconPen, IconSpark } from './icons/VelumIcons';

export interface BoardPolishPrefs {
  autoTidyLive: boolean;
  untangleDirection: 'LR' | 'TB';
  untangleDensity: UntangleDensity;
  untangleConnectorStyle: UntangleConnectorStyle;
  swapMode: DragSwapMode;
  formatPainterContinuous: boolean;
  smartSnap: boolean;
  autoSplitArrows: boolean;
}

export const DEFAULT_BOARD_POLISH_PREFS: BoardPolishPrefs = {
  autoTidyLive: false,
  untangleDirection: 'LR',
  untangleDensity: 'balanced',
  untangleConnectorStyle: 'keep',
  swapMode: 'off',
  formatPainterContinuous: false,
  smartSnap: false,
  autoSplitArrows: false,
};

interface StudioFlowControlsProps {
  complexityMode: WorkspaceComplexityMode;
  onChangeComplexityMode: (mode: WorkspaceComplexityMode) => void;
  bookmarks: CameraBookmark[];
  onAddBookmark: (name: string) => void;
  onJumpBookmark: (bookmark: CameraBookmark) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onPreviewPalette: (paletteId: HarmonizePaletteId | null) => void;
  onApplyPalette: (paletteId: HarmonizePaletteId) => void;
  onUntangleBoard: (direction: 'LR' | 'TB') => void;
  onAutoBeautify?: () => void;
  onApplyBoardLook?: (lookId: BoardLookId) => void;
  polishPrefs: BoardPolishPrefs;
  onUpdatePolishPrefs: (patch: Partial<BoardPolishPrefs>) => void;
  penOnlyMode: boolean;
  onTogglePenOnlyMode: () => void;
}

export function StudioFlowControls({
  complexityMode,
  onChangeComplexityMode,
  bookmarks,
  onAddBookmark,
  onJumpBookmark,
  onDeleteBookmark,
  onPreviewPalette,
  onApplyPalette,
  onUntangleBoard,
  onAutoBeautify,
  onApplyBoardLook,
  polishPrefs,
  onUpdatePolishPrefs,
  penOnlyMode,
  onTogglePenOnlyMode,
}: StudioFlowControlsProps) {
  const [openMenu, setOpenMenu] = useState<'polish' | 'bookmarks' | null>(null);
  const [newBookmarkName, setNewBookmarkName] = useState('');
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) {
      onPreviewPalette(null);
      return;
    }
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        onPreviewPalette(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpenMenu(null);
        onPreviewPalette(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [openMenu, onPreviewPalette]);

  return (
    <div
      ref={wrapRef}
      className="flex items-center gap-1 select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* PILLAR 6: Simple / Studio / Focus Complexity Mode Switcher */}
      <div
        role="group"
        aria-label="Workspace mode"
        className="velum-instrument-rail hidden lg:flex items-center p-0.5 h-9 gap-0.5"
      >
        {(
          [
            { id: 'simple' as WorkspaceComplexityMode, label: 'Simple' },
            { id: 'studio' as WorkspaceComplexityMode, label: 'Studio' },
            { id: 'focus' as WorkspaceComplexityMode, label: 'Focus' },
          ] as const
        ).map((m) => {
          const active = complexityMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              data-testid={`mode-switch-${m.id}`}
              data-active={active ? 'true' : 'false'}
              aria-pressed={active}
              onClick={() => onChangeComplexityMode(m.id)}
              className={`velum-instrument-btn h-7 px-1.5 2xl:px-2.5 rounded-[4px] text-[11px] font-medium cursor-pointer ${
                active
                  ? 'text-[var(--velum-accent)] font-semibold'
                  : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* UNIFIED FLOW INSTRUMENT RAIL: Polish | Camera Bookmarks | Pen-Only */}
      <div className="velum-instrument-rail flex items-center h-9 divide-x divide-[var(--velum-border)]">
        {/* PILLAR 4: Instant & Real-Time Polish (Untangle, Drag-to-Swap & Harmonize Palette) Popover */}
        <div className="relative h-full">
          <button
            type="button"
            data-testid="board-polish-btn"
            data-active={openMenu === 'polish' || polishPrefs.autoTidyLive ? 'true' : 'false'}
            aria-expanded={openMenu === 'polish'}
            onClick={() => setOpenMenu((m) => (m === 'polish' ? null : 'polish'))}
            title="Instant polish: Untangle layout, Drag-to-Swap & Harmonize palette"
            className={`velum-instrument-btn h-full px-2 2xl:px-2.5 rounded-l-[5px] ${
              complexityMode === 'simple' ? 'rounded-r-[5px]' : ''
            } text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              openMenu === 'polish' || polishPrefs.autoTidyLive
                ? 'text-[var(--velum-accent)] font-semibold'
                : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
            }`}
          >
            <IconSpark size={14} className="shrink-0" />
            <span className="hidden 2xl:inline">Polish</span>
          </button>

        {openMenu === 'polish' && (
          <div
            data-testid="board-polish-popover"
            className="fixed top-14 inset-x-3 sm:inset-x-auto sm:absolute sm:top-11 sm:right-0 z-50 w-auto sm:w-[316px] max-h-[min(74vh,560px)] overflow-y-auto velum-thin-scroll velum-glass-surface rounded-[14px] p-3.5 space-y-3"
          >
            {/* 0. Zero-Skill 1-Click "Make It Clean" (Auto-Beautify) & Board Looks */}
            {(onAutoBeautify || onApplyBoardLook) && (
              <div className="space-y-2.5">
                {onAutoBeautify && (
                  <button
                    type="button"
                    data-testid="auto-beautify-btn"
                    onClick={() => {
                      onAutoBeautify();
                      setOpenMenu(null);
                    }}
                    className="w-full h-9 px-3 rounded-[9px] border border-[var(--velum-accent-hover)] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
                  >
                    <IconSpark size={14} className="shrink-0" />
                    <span>Make It Clean (Auto-Beautify)</span>
                  </button>
                )}

                {onApplyBoardLook && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
                        1-Click Board Looks
                      </span>
                      <span className="text-[10.5px] font-mono-tabular text-[var(--velum-ink-muted)]">
                        Paper + Ink + Font
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {BOARD_LOOK_KITS.map((kit) => (
                        <button
                          key={kit.id}
                          type="button"
                          data-testid={`board-look-${kit.id}`}
                          onClick={() => {
                            onApplyBoardLook(kit.id);
                            setOpenMenu(null);
                          }}
                          className="w-full px-2.5 py-2 rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/35 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-[11.5px] font-semibold text-[var(--velum-ink)] truncate">
                              {kit.label}
                            </div>
                            <div className="text-[10px] text-[var(--velum-ink-muted)] truncate">
                              {kit.tagline}
                            </div>
                          </div>
                          <span className="flex items-center gap-1 shrink-0">
                            {kit.previewSwatches.map((hex, i) => (
                              <span
                                key={`${kit.id}-${i}`}
                                className="w-3 h-3 rounded-full border border-black/15 dark:border-white/20"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="h-px bg-[var(--velum-border)]" />
              </div>
            )}

            {/* 1. Untangle & Tidy (One-Click OR Real-Time customizable) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[12px] font-semibold text-[var(--velum-ink)]">
                  Untangle &amp; tidy
                </div>
                <div
                  role="group"
                  aria-label="Untangle timing"
                  className="flex items-center p-0.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-segment-track)]"
                >
                  <button
                    type="button"
                    data-testid="polish-timing-click"
                    aria-pressed={!polishPrefs.autoTidyLive}
                    onClick={() => onUpdatePolishPrefs({ autoTidyLive: false })}
                    className={`px-2 py-0.5 rounded-[6px] text-[10.5px] font-medium transition-colors cursor-pointer ${
                      !polishPrefs.autoTidyLive
                        ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] font-semibold shadow-xs'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    On click
                  </button>
                  <button
                    type="button"
                    data-testid="polish-timing-live"
                    aria-pressed={polishPrefs.autoTidyLive}
                    onClick={() => onUpdatePolishPrefs({ autoTidyLive: true })}
                    className={`px-2 py-0.5 rounded-[6px] text-[10.5px] font-medium transition-colors cursor-pointer ${
                      polishPrefs.autoTidyLive
                        ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold shadow-xs'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    Real-time
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="untangle-lr-btn"
                  onClick={() => {
                    onUpdatePolishPrefs({ untangleDirection: 'LR' });
                    onUntangleBoard('LR');
                    setOpenMenu(null);
                  }}
                  className={`h-8 px-2.5 rounded-[9px] border text-[11.5px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    polishPrefs.untangleDirection === 'LR'
                      ? 'border-[var(--velum-accent)]/60 bg-[var(--velum-accent-soft)]/50 text-[var(--velum-accent)] font-semibold'
                      : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)]'
                  }`}
                >
                  <span>Left → Right</span>
                </button>
                <button
                  type="button"
                  data-testid="untangle-tb-btn"
                  onClick={() => {
                    onUpdatePolishPrefs({ untangleDirection: 'TB' });
                    onUntangleBoard('TB');
                    setOpenMenu(null);
                  }}
                  className={`h-8 px-2.5 rounded-[9px] border text-[11.5px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    polishPrefs.untangleDirection === 'TB'
                      ? 'border-[var(--velum-accent)]/60 bg-[var(--velum-accent-soft)]/50 text-[var(--velum-accent)] font-semibold'
                      : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)]'
                  }`}
                >
                  <span>Top → Down</span>
                </button>
              </div>

              {/* Density & Connector style controls */}
              <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-segment-track)]">
                {(
                  [
                    { id: 'compact' as UntangleDensity, label: 'Compact' },
                    { id: 'balanced' as UntangleDensity, label: 'Balanced' },
                    { id: 'airy' as UntangleDensity, label: 'Airy' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    data-testid={`untangle-density-${d.id}`}
                    aria-pressed={polishPrefs.untangleDensity === d.id}
                    onClick={() => onUpdatePolishPrefs({ untangleDensity: d.id })}
                    className={`h-6 rounded-[6px] text-[10.5px] font-medium transition-colors cursor-pointer ${
                      polishPrefs.untangleDensity === d.id
                        ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] font-semibold shadow-xs'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-1 p-0.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-segment-track)]">
                {(
                  [
                    { id: 'keep' as UntangleConnectorStyle, label: 'Keep' },
                    { id: 'straight' as UntangleConnectorStyle, label: 'Line' },
                    { id: 'curved' as UntangleConnectorStyle, label: 'Curve' },
                    { id: 'elbow' as UntangleConnectorStyle, label: 'Elbow' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`untangle-routing-${c.id}`}
                    aria-pressed={polishPrefs.untangleConnectorStyle === c.id}
                    onClick={() => onUpdatePolishPrefs({ untangleConnectorStyle: c.id })}
                    className={`h-6 rounded-[6px] text-[10.5px] font-medium transition-colors cursor-pointer ${
                      polishPrefs.untangleConnectorStyle === c.id
                        ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] font-semibold shadow-xs'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-px bg-[var(--velum-border)]" />

            {/* 2. Freehand Placement & Drag Assistants (Opt-in) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
                  Drag-to-swap cards
                </span>
                <span className="text-[10.5px] text-[var(--velum-ink-muted)]">
                  Keeps arrows bound
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-segment-track)]">
                {(
                  [
                    { id: 'off' as DragSwapMode, label: 'Off' },
                    { id: 'on-drop' as DragSwapMode, label: 'On drop' },
                    { id: 'realtime' as DragSwapMode, label: 'Live glide' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`swap-mode-${m.id}`}
                    aria-pressed={polishPrefs.swapMode === m.id}
                    onClick={() => onUpdatePolishPrefs({ swapMode: m.id })}
                    className={`h-6.5 rounded-[6px] text-[10.5px] font-medium transition-colors cursor-pointer ${
                      polishPrefs.swapMode === m.id
                        ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] font-semibold shadow-xs'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                  Align guides &amp; snap
                </span>
                <button
                  type="button"
                  data-testid="toggle-smart-snap"
                  aria-pressed={polishPrefs.smartSnap}
                  onClick={() => onUpdatePolishPrefs({ smartSnap: !polishPrefs.smartSnap })}
                  className={`h-6 px-2.5 rounded-[7px] border text-[10.5px] font-semibold transition-colors cursor-pointer ${
                    polishPrefs.smartSnap
                      ? 'bg-[var(--velum-accent-soft)] border-[var(--velum-accent)]/50 text-[var(--velum-accent)]'
                      : 'bg-[var(--velum-segment-track)] border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {polishPrefs.smartSnap ? 'On' : 'Off'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                  Drop on arrow to split
                </span>
                <button
                  type="button"
                  data-testid="toggle-auto-split-arrows"
                  aria-pressed={polishPrefs.autoSplitArrows}
                  onClick={() => onUpdatePolishPrefs({ autoSplitArrows: !polishPrefs.autoSplitArrows })}
                  className={`h-6 px-2.5 rounded-[7px] border text-[10.5px] font-semibold transition-colors cursor-pointer ${
                    polishPrefs.autoSplitArrows
                      ? 'bg-[var(--velum-accent-soft)] border-[var(--velum-accent)]/50 text-[var(--velum-accent)]'
                      : 'bg-[var(--velum-segment-track)] border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {polishPrefs.autoSplitArrows ? 'On' : 'Off'}
                </button>
              </div>
            </div>

            <div className="h-px bg-[var(--velum-border)]" />

            {/* 3. Harmonize Board Palette with Live Hover Preview */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
                  Harmonize board palette
                </span>
                <span className="text-[10.5px] text-[var(--velum-ink-muted)]">
                  Hover to preview
                </span>
              </div>
              <div className="space-y-1">
                {HARMONIZE_PALETTES.map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    data-testid={`harmonize-palette-${pal.id}`}
                    onMouseEnter={() => onPreviewPalette(pal.id)}
                    onMouseLeave={() => onPreviewPalette(null)}
                    onClick={() => {
                      onPreviewPalette(null);
                      onApplyPalette(pal.id);
                      setOpenMenu(null);
                    }}
                    className="w-full px-2.5 py-2 rounded-[9px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between text-[12px] font-medium text-[var(--velum-ink)] transition-colors cursor-pointer"
                  >
                    <span>{pal.label}</span>
                    <span className="flex items-center gap-1">
                      {pal.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="w-3 h-3 rounded-full border border-black/15 dark:border-white/20"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* PILLAR 3: Camera Bookmarks (Board Chapters) */}
      {complexityMode !== 'simple' && (
        <div className="relative h-full">
          <button
            type="button"
            data-testid="camera-bookmarks-btn"
            data-active={openMenu === 'bookmarks' ? 'true' : 'false'}
            aria-expanded={openMenu === 'bookmarks'}
            onClick={() => setOpenMenu((m) => (m === 'bookmarks' ? null : 'bookmarks'))}
            title="Camera bookmarks (pin & jump to board areas)"
            aria-label="Camera bookmarks"
            className={`velum-instrument-btn h-full px-2.5 rounded-r-[5px] xl:rounded-none text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              openMenu === 'bookmarks'
                ? 'text-[var(--velum-accent)] font-semibold'
                : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
            }`}
          >
            <IconBookmark size={14} className="shrink-0" />
            {bookmarks.length > 0 && (
              <span className="font-mono-tabular text-[10.5px]">{bookmarks.length}</span>
            )}
          </button>

          {openMenu === 'bookmarks' && (
            <div
              data-testid="camera-bookmarks-popover"
              className="fixed top-14 inset-x-3 sm:inset-x-auto sm:absolute sm:top-11 sm:right-0 z-50 w-auto sm:w-[264px] velum-glass-surface rounded-[14px] p-3.5 space-y-2.5"
            >
              <div className="text-[12px] font-semibold text-[var(--velum-ink)]">
                Camera views
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const label = newBookmarkName.trim() || `View ${bookmarks.length + 1}`;
                  onAddBookmark(label);
                  setNewBookmarkName('');
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={newBookmarkName}
                  onChange={(e) => setNewBookmarkName(e.target.value)}
                  placeholder="Name this view..."
                  aria-label="Bookmark view name"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                />
                <button
                  type="submit"
                  data-testid="pin-camera-bookmark-btn"
                  className="h-8 px-2.5 rounded-[8px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold shrink-0 cursor-pointer hover:opacity-95"
                >
                  Pin
                </button>
              </form>

              {bookmarks.length === 0 ? (
                <p className="text-[11.5px] text-[var(--velum-ink-muted)] py-1">
                  Pin areas of a large board to jump back in one click.
                </p>
              ) : (
                <div className="max-h-48 overflow-y-auto velum-thin-scroll space-y-1">
                  {bookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="flex items-center justify-between gap-1 rounded-[8px] hover:bg-[var(--velum-surface-muted)] pr-1 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onJumpBookmark(bm);
                          setOpenMenu(null);
                        }}
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-left flex items-center justify-between gap-2 text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer"
                      >
                        <span className="truncate">{bm.name}</span>
                        <span className="font-mono-tabular text-[10.5px] text-[var(--velum-ink-muted)] shrink-0">
                          {Math.round(bm.zoom * 100)}%
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete view ${bm.name}`}
                        onClick={() => onDeleteBookmark(bm.id)}
                        className="w-6 h-6 rounded-[6px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <IconClose size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* PILLAR 7: Pen-Only / Palm-Rejection Toggle */}
      {complexityMode !== 'simple' && (
        <button
          type="button"
          data-testid="pen-only-toggle-btn"
          data-active={penOnlyMode ? 'true' : 'false'}
          aria-pressed={penOnlyMode}
          aria-label={penOnlyMode ? 'Disable palm rejection (Pen-only mode)' : 'Enable palm rejection (Pen-only mode)'}
          title={penOnlyMode ? 'Palm rejection ON: touch pans, stylus draws' : 'Palm rejection: touch pans, stylus/mouse draws'}
          onClick={onTogglePenOnlyMode}
          className={`velum-instrument-btn hidden xl:inline-flex h-full w-9 rounded-r-[5px] items-center justify-center cursor-pointer ${
            penOnlyMode
              ? 'text-[var(--velum-accent)]'
              : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
          }`}
        >
          <IconPen size={14} />
        </button>
      )}
      </div>
    </div>
  );
}
