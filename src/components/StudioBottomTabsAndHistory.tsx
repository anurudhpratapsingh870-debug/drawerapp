import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ExcalidrawElement, ScenePage, HistoryCheckpoint } from '../types/excalidraw';
import { IconClose, IconHistory, IconPlus } from './icons/VelumIcons';
import { playTactileSound } from '../utils/tactileSound';
import { emitCalqueToast } from './ui/CalqueToast';

interface StudioBottomTabsAndHistoryProps {
  pages: ScenePage[];
  activePageId: string;
  historyCheckpoints: HistoryCheckpoint[];
  activeHistoryIndex: number;
  activeDiffCheckpointId?: string | null;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onRenamePage: (pageId: string, name: string) => void;
  onDuplicatePage?: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onRestoreCheckpoint: (index: number) => void;
  onSaveMilestone?: (label: string) => void;
  onRestoreCheckpointAsPage?: (index: number) => void;
  onCompareCheckpointDiff?: (index: number | null) => void;
  inline?: boolean;
}

function HistoryMiniPreview({ checkpoint }: { checkpoint: HistoryCheckpoint | undefined }) {
  const previewData = useMemo(() => {
    const els = (Array.isArray(checkpoint?.elements) ? checkpoint.elements : []).filter(
      (e): e is ExcalidrawElement =>
        Boolean(e && typeof e === 'object' && typeof e.type === 'string' && !e.isDeleted)
    );
    if (els.length === 0) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const e of els) {
      const x1 = Math.min(e.x, e.x + e.width);
      const y1 = Math.min(e.y, e.y + e.height);
      const x2 = Math.max(e.x, e.x + e.width);
      const y2 = Math.max(e.y, e.y + e.height);
      minX = Math.min(minX, x1);
      minY = Math.min(minY, y1);
      maxX = Math.max(maxX, x2);
      maxY = Math.max(maxY, y2);
    }
    const pad = 28;
    const w = Math.max(120, maxX - minX + pad * 2);
    const h = Math.max(76, maxY - minY + pad * 2);
    return {
      els: els.slice(0, 90),
      viewBox: `${minX - pad} ${minY - pad} ${w} ${h}`,
      strokeScale: Math.max(2, Math.min(10, Math.max(w, h) / 110)),
    };
  }, [checkpoint]);

  return (
    <div
      data-testid="history-mini-preview"
      className="rounded-[8px] border border-[var(--velum-border-strong)] velum-paper-vellum overflow-hidden shadow-[var(--velum-shadow-xs)]"
    >
      <div className="h-[88px] w-full flex items-center justify-center relative">
        {previewData ? (
          <svg
            className="w-full h-full"
            viewBox={previewData.viewBox}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
          >
            {previewData.els.map((el: ExcalidrawElement) => {
              const x = Math.min(el.x, el.x + el.width);
              const y = Math.min(el.y, el.y + el.height);
              const w = Math.max(4, Math.abs(el.width));
              const h = Math.max(4, Math.abs(el.height));
              const fill =
                el.backgroundColor && el.backgroundColor !== 'transparent'
                  ? el.backgroundColor
                  : 'none';
              const stroke = el.strokeColor || '#254edb';
              const sw = previewData.strokeScale;

              if (el.type === 'arrow' || el.type === 'line') {
                const pts = el.points && el.points.length >= 2
                  ? el.points
                  : [{ x: 0, y: 0 }, { x: el.width, y: el.height }];
                const d = pts
                  .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${el.x + p.x} ${el.y + p.y}`)
                  .join(' ');
                return (
                  <path
                    key={el.id}
                    d={d}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={sw * 0.9}
                    strokeLinecap="round"
                  />
                );
              }
              if (el.type === 'ellipse') {
                return (
                  <ellipse
                    key={el.id}
                    cx={x + w / 2}
                    cy={y + h / 2}
                    rx={w / 2}
                    ry={h / 2}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={sw}
                  />
                );
              }
              if (el.type === 'diamond') {
                const cx = x + w / 2;
                const cy = y + h / 2;
                return (
                  <polygon
                    key={el.id}
                    points={`${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}`}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={sw}
                  />
                );
              }
              return (
                <rect
                  key={el.id}
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={Math.min(10, el.borderRadius ?? 6)}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={sw}
                  strokeDasharray={el.type === 'frame' ? `${sw * 2} ${sw * 2}` : undefined}
                />
              );
            })}
          </svg>
        ) : (
          <span className="text-[11px] text-[var(--velum-ink-muted)]">Blank canvas state</span>
        )}
      </div>
      {checkpoint && (
        <div className="px-2.5 py-1.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface)]/80 flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-[var(--velum-ink)] truncate">
            {checkpoint.pinned ? `★ ${checkpoint.label}` : checkpoint.label}
          </span>
          <span className="font-mono-tabular tabular-nums text-[var(--velum-ink-muted)] shrink-0">
            {checkpoint.elementCount} items · {checkpoint.timestamp}
          </span>
        </div>
      )}
    </div>
  );
}

export function StudioBottomTabsAndHistory({
  pages,
  activePageId,
  historyCheckpoints,
  activeHistoryIndex,
  activeDiffCheckpointId = null,
  onSelectPage,
  onAddPage,
  onRenamePage,
  onDuplicatePage,
  onDeletePage,
  onRestoreCheckpoint,
  onSaveMilestone,
  onRestoreCheckpointAsPage,
  onCompareCheckpointDiff,
  inline = false,
}: StudioBottomTabsAndHistoryProps) {
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [milestoneLabel, setMilestoneLabel] = useState('');
  const historyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!historyOpen) {
      setHoveredIdx(null);
      return;
    }
    const onPointerDown = (e: PointerEvent) => {
      if (historyRef.current && !historyRef.current.contains(e.target as Node)) {
        setHistoryOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setHistoryOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [historyOpen]);

  const scrubberMax = Math.max(1, historyCheckpoints.length - 1);
  const clampedIdx = Math.max(0, Math.min(historyCheckpoints.length - 1, activeHistoryIndex));
  const scrubberPct = historyCheckpoints.length > 1 ? Math.round((clampedIdx / scrubberMax) * 100) : 100;
  const previewCheckpoint = historyCheckpoints[hoveredIdx ?? clampedIdx];

  const handleSaveMilestoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveMilestone) return;
    const label = milestoneLabel.trim() || `Milestone ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    onSaveMilestone(label);
    playTactileSound('success');
    emitCalqueToast({ title: `Saved milestone "${label}"`, kind: 'success' });
    setMilestoneLabel('');
  };

  return (
    <div
      data-testid="studio-pages-and-history"
      className={
        inline
          ? 'velum-instrument-rail pointer-events-auto flex items-center gap-1 h-9 px-1.5 text-[var(--velum-ink)] select-none max-w-[44vw]'
          : 'velum-instrument-rail hidden sm:flex fixed bottom-3 left-3 z-20 items-center gap-1 h-9 px-1.5 text-[var(--velum-ink)] select-none max-w-[52vw]'
      }
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Multi-Page Tabs */}
      <div className="flex items-center gap-0.5 overflow-x-auto max-w-[340px] no-scrollbar">
        {pages.map((p) => {
          const isActive = p.id === activePageId;
          if (editingPageId === p.id) {
            return (
              <input
                key={p.id}
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={() => {
                  if (draftName.trim()) onRenamePage(p.id, draftName.trim());
                  setEditingPageId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (draftName.trim()) onRenamePage(p.id, draftName.trim());
                    setEditingPageId(null);
                  } else if (e.key === 'Escape') {
                    setEditingPageId(null);
                  }
                }}
                className="h-7 w-24 px-2 rounded-[6px] border-[1.5px] border-[var(--velum-accent)] bg-[var(--velum-surface-muted)] text-[11.5px] font-medium focus:outline-none"
              />
            );
          }
          return (
            <div
              key={p.id}
              data-active={isActive ? 'true' : 'false'}
              className={`velum-instrument-btn inline-flex items-center gap-1 h-7 px-2.5 rounded-[4px] text-[11.5px] whitespace-nowrap shrink-0 ${
                isActive
                  ? 'text-[var(--velum-accent)] font-semibold'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] font-medium'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectPage(p.id)}
                onDoubleClick={() => {
                  setEditingPageId(p.id);
                  setDraftName(p.name);
                }}
                title="Click to switch page · Double-click to rename"
                className="cursor-pointer"
              >
                {p.name}
              </button>
              {isActive && onDuplicatePage && (
                <button
                  type="button"
                  onClick={() => onDuplicatePage(p.id)}
                  title="Duplicate Page"
                  aria-label={`Duplicate ${p.name}`}
                  className="w-4 h-4 rounded flex items-center justify-center opacity-60 hover:opacity-100 hover:text-[var(--velum-accent)] ml-0.5 cursor-pointer"
                >
                  <svg className="w-2.5 h-2.5" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="4.5" y="4.5" width="7" height="7" rx="1.2" />
                    <path d="M9.5 4.5V3a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v5.5a1 1 0 0 0 1 1h1.5" />
                  </svg>
                </button>
              )}
              {pages.length > 1 && isActive && (
                <button
                  type="button"
                  onClick={() => onDeletePage(p.id)}
                  title="Delete Page"
                  aria-label={`Delete ${p.name}`}
                  className="w-3.5 h-3.5 rounded flex items-center justify-center opacity-60 hover:opacity-100 hover:text-[var(--velum-danger)] ml-0.5 cursor-pointer"
                >
                  <IconClose size={11} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        data-testid="add-board-page-btn"
        onClick={onAddPage}
        title="Add new page tab"
        aria-label="Add new page tab"
        className="w-7 h-7 rounded-[8px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
      >
        <IconPlus size={14} />
      </button>

      <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />

      {/* Persistent Local Revision History & Milestones Dropdown */}
      <div ref={historyRef} className="relative">
        <button
          type="button"
          data-testid="history-timeline-btn"
          data-active={historyOpen || activeDiffCheckpointId ? 'true' : 'false'}
          aria-expanded={historyOpen}
          onClick={() => setHistoryOpen((v) => !v)}
          title="Persistent Local Revision History & Milestones"
          className={`velum-instrument-btn h-7 px-2.5 rounded-[4px] text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            historyOpen || activeDiffCheckpointId
              ? 'text-[var(--velum-accent)] font-semibold'
              : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
          }`}
        >
          <IconHistory size={14} className="opacity-85 shrink-0" />
          <span>{activeDiffCheckpointId ? 'Diff Active' : 'History'}</span>
          <span className="font-mono-tabular tabular-nums text-[11px] opacity-75">({historyCheckpoints.length})</span>
        </button>

        {historyOpen && (
          <div
            data-testid="history-timeline-popover"
            data-side="bottom"
            className="oc-floating-paper oc-popover-panel absolute bottom-10 left-0 w-[336px] rounded-[16px] p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[12.5px] font-semibold text-[var(--velum-ink)]">
                  Local Revision History
                </div>
                <div className="text-[11px] text-[var(--velum-ink-muted)]">
                  Persisted in IndexedDB across browser restarts
                </div>
              </div>
              <button
                type="button"
                aria-label="Close history timeline"
                onClick={() => setHistoryOpen(false)}
                className="w-6 h-6 rounded-[8px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose size={14} />
              </button>
            </div>

            {/* Save Named Milestone Form */}
            {onSaveMilestone && (
              <form onSubmit={handleSaveMilestoneSubmit} className="flex items-center gap-1.5">
                <input
                  type="text"
                  aria-label="Milestone name"
                  value={milestoneLabel}
                  onChange={(e) => setMilestoneLabel(e.target.value)}
                  placeholder="Name a milestone (e.g., v1 API Review)"
                  className="flex-1 h-7.5 px-2.5 rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-bg)] text-[11.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
                />
                <button
                  type="submit"
                  className="h-7.5 px-2.5 rounded-[8px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Save Milestone
                </button>
              </form>
            )}

            {/* Live SVG Mini-Thumbnail Preview */}
            <HistoryMiniPreview checkpoint={previewCheckpoint} />

            {historyCheckpoints.length > 1 && (
              <div className="px-0.5">
                <input
                  type="range"
                  aria-label="History Timeline Scrubber"
                  min={0}
                  max={historyCheckpoints.length - 1}
                  value={clampedIdx}
                  onChange={(e) => {
                    const idx = Number(e.target.value);
                    setHoveredIdx(idx);
                    onRestoreCheckpoint(idx);
                  }}
                  className="velum-slider"
                  style={{
                    background: `linear-gradient(to right, var(--velum-accent) 0%, var(--velum-accent) ${scrubberPct}%, var(--velum-border-strong) ${scrubberPct}%, var(--velum-border-strong) 100%)`,
                  }}
                />
              </div>
            )}

            <div className="max-h-52 overflow-y-auto velum-thin-scroll space-y-1 pr-0.5">
              {historyCheckpoints.map((chk, idx) => {
                const isCurrent = idx === activeHistoryIndex;
                const isDiffing = activeDiffCheckpointId === chk.id;
                return (
                  <div
                    key={chk.id}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className={`rounded-[8px] px-2.5 py-2 transition-colors ${
                      isDiffing
                        ? 'bg-amber-500/12 border border-amber-500/35'
                        : isCurrent
                        ? 'bg-[var(--velum-accent-soft)]'
                        : 'hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11.5px]">
                      <button
                        type="button"
                        onClick={() => onRestoreCheckpoint(idx)}
                        className={`flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer ${
                          isCurrent
                            ? 'text-[var(--velum-accent)] font-semibold'
                            : 'text-[var(--velum-ink)] font-medium'
                        }`}
                      >
                        <span className="truncate">
                          {chk.pinned ? `★ ${chk.label}` : chk.label}
                        </span>
                      </button>
                      <span className="font-mono-tabular tabular-nums text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                        {chk.timestamp} · {chk.elementCount}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center gap-3 text-[11px] text-[var(--velum-ink-muted)]">
                      <button
                        type="button"
                        onClick={() => onRestoreCheckpoint(idx)}
                        className="hover:text-[var(--velum-accent)] font-medium cursor-pointer"
                      >
                        Restore
                      </button>
                      {onRestoreCheckpointAsPage && (
                        <button
                          type="button"
                          onClick={() => {
                            onRestoreCheckpointAsPage(idx);
                            setHistoryOpen(false);
                          }}
                          className="hover:text-[var(--velum-accent)] font-medium cursor-pointer"
                        >
                          As New Page
                        </button>
                      )}
                      {onCompareCheckpointDiff && (
                        <button
                          type="button"
                          onClick={() => {
                            onCompareCheckpointDiff(isDiffing ? null : idx);
                            setHistoryOpen(false);
                          }}
                          className={`font-medium cursor-pointer ${
                            isDiffing
                              ? 'text-amber-600 dark:text-amber-400 font-semibold'
                              : 'hover:text-[var(--velum-accent)]'
                          }`}
                        >
                          {isDiffing ? 'Exit Diff' : 'Visual Diff'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
