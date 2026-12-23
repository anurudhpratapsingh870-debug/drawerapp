import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from 'react';
import { SceneDocument, ScenePage, CameraBookmark } from '../types/excalidraw';
import { searchScenesDeep } from '../utils/usabilityEngine';
import {
  fuzzyScoreText,
  loadRecentCommandIds,
  saveRecentCommandId,
} from '../utils/schemaActionRegistry';
import { computeIndicatorMetrics, IndicatorMetrics } from '../utils/uiMotionEngine';
import { playTactileSound } from '../utils/tactileSound';
import { IconSearch, IconClose, IconArrowRight } from './icons/VelumIcons';

const UNIFIED_RECENT_KEY = 'unified_recent_cmds_v1';

export interface StudioCommandAction {
  id: string;
  label: string;
  category: 'Workflow' | 'Export' | 'Navigation' | 'AI & Sync' | 'Polish';
  shortcut?: string;
  keywords?: string;
  run: () => void;
}

interface UnifiedCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  allScenes: SceneDocument[];
  activeSceneId: string;
  pages: ScenePage[];
  bookmarks: CameraBookmark[];
  actions: StudioCommandAction[];
  onSwitchScene: (sceneId: string, focusElementId?: string) => void;
  onSelectPage: (pageId: string) => void;
  onJumpBookmark: (bookmark: CameraBookmark) => void;
}

interface PaletteRow {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  shortcut?: string;
  onSelect: () => void;
}

export function UnifiedCommandPalette({
  isOpen,
  onClose,
  allScenes,
  activeSceneId,
  pages,
  bookmarks,
  actions,
  onSwitchScene,
  onSelectPage,
  onJumpBookmark,
}: UnifiedCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<IndicatorMetrics>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    visible: false,
  });

  useEffect(() => {
    if (isOpen) {
      playTactileSound('pop');
      setQuery('');
      setSelectedIdx(0);
      setRecentIds(loadRecentCommandIds(UNIFIED_RECENT_KEY));
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const rows: PaletteRow[] = useMemo(() => {
    const q = query.trim();
    const list: PaletteRow[] = [];

    const makeRow = (row: PaletteRow): PaletteRow => ({
      ...row,
      onSelect: () => {
        playTactileSound('click');
        setRecentIds(saveRecentCommandId(row.id, UNIFIED_RECENT_KEY));
        row.onSelect();
      },
    });

    const scoredActions = actions
      .map((act, idx) => ({
        act,
        idx,
        score: q
          ? Math.max(
              fuzzyScoreText(q, act.label),
              fuzzyScoreText(q, act.category) * 0.72,
              fuzzyScoreText(q, act.keywords || '') * 0.85
            )
          : 1,
      }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || a.idx - b.idx);

    for (const { act } of scoredActions) {
      list.push(
        makeRow({
          id: `act_${act.id}`,
          group: act.category,
          title: act.label,
          shortcut: act.shortcut,
          onSelect: () => {
            onClose();
            act.run();
          },
        })
      );
    }

    for (const p of pages) {
      if (!q || fuzzyScoreText(q, p.name) > 0 || fuzzyScoreText(q, 'page') > 0) {
        list.push(
          makeRow({
            id: `page_${p.id}`,
            group: 'Current Board',
            title: `Switch to page: ${p.name}`,
            subtitle: `${p.elements.filter((e) => !e.isDeleted).length} objects`,
            onSelect: () => {
              onSelectPage(p.id);
              onClose();
            },
          })
        );
      }
    }

    for (const bm of bookmarks) {
      if (!q || fuzzyScoreText(q, bm.name) > 0 || fuzzyScoreText(q, 'bookmark') > 0) {
        list.push(
          makeRow({
            id: `bm_${bm.id}`,
            group: 'Camera Bookmarks',
            title: `Jump to: ${bm.name}`,
            subtitle: `${Math.round(bm.zoom * 100)}% zoom`,
            onSelect: () => {
              onJumpBookmark(bm);
              onClose();
            },
          })
        );
      }
    }

    const activeNonTrashed = allScenes.filter((s) => !s.isTrashed);
    const hits = searchScenesDeep(activeNonTrashed, query);
    for (const hit of hits.slice(0, 8)) {
      const isCurrent = hit.scene.id === activeSceneId;
      list.push(
        makeRow({
          id: `scene_${hit.scene.id}`,
          group: 'Boards & Deep Text',
          title: hit.scene.title,
          subtitle: hit.matchSnippet
            ? `Match: "${hit.matchSnippet}"`
            : isCurrent
            ? 'Currently open'
            : `${hit.scene.elements.filter((e) => !e.isDeleted).length} objects · ${hit.scene.updatedAt}`,
          onSelect: () => {
            onSwitchScene(hit.scene.id, hit.matchedElementId);
            onClose();
          },
        })
      );
    }

    if (!q && recentIds.length > 0) {
      const byId = new Map<string, PaletteRow>(list.map((r) => [r.id, r]));
      const recents = recentIds
        .map((id) => byId.get(id))
        .filter((r): r is PaletteRow => Boolean(r))
        .map((r) => ({ ...r, group: 'Recent' }));
      const recentSet = new Set(recents.map((r) => r.id));
      return [...recents, ...list.filter((r) => !recentSet.has(r.id))].slice(0, 18);
    }

    return list.slice(0, 18);
  }, [query, recentIds, actions, pages, bookmarks, allScenes, activeSceneId, onClose, onSelectPage, onJumpBookmark, onSwitchScene]);

  useEffect(() => {
    setSelectedIdx((prev) => Math.max(0, Math.min(rows.length - 1, prev)));
  }, [rows.length]);

  const measureActiveRow = useCallback(() => {
    const list = listRef.current;
    const rowEl = rowRefs.current[selectedIdx];
    if (!list || !rowEl) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    setIndicator(
      computeIndicatorMetrics(list.getBoundingClientRect(), rowEl.getBoundingClientRect(), {
        left: list.scrollLeft,
        top: list.scrollTop,
      })
    );
  }, [selectedIdx]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    measureActiveRow();
    const rowEl = rowRefs.current[selectedIdx];
    rowEl?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, selectedIdx, rows.length, query, measureActiveRow]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      playTactileSound('nav');
      setSelectedIdx((i) => (rows.length > 0 ? (i + 1) % rows.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      playTactileSound('nav');
      setSelectedIdx((i) => (rows.length > 0 ? (i - 1 + rows.length) % rows.length : 0));
    } else if (e.key === 'Enter' && rows[selectedIdx]) {
      e.preventDefault();
      rows[selectedIdx].onSelect();
    }
  };

  return (
    <div
      data-testid="unified-command-palette"
      className="oc-command-overlay fixed inset-0 z-50 bg-[var(--overlay-scrim)] backdrop-blur-[2px] flex items-start justify-center pt-[12vh] px-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Calque Command Palette"
        onKeyDown={handleKeyDown}
        className="oc-command-dialog oc-floating-paper w-full max-w-[560px] !rounded-[20px] overflow-hidden text-[var(--velum-ink)] select-none"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--velum-border)] bg-[var(--velum-surface)]/40">
          <IconSearch size={15} className="text-[var(--velum-ink-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to board, canvas text, page, or run command..."
            aria-label="Command palette search"
            className="flex-1 bg-transparent border-0 text-[13px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus-visible:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] shrink-0 cursor-pointer transition-colors"
          >
            <IconClose size={13} />
          </button>
        </div>

        <div
          ref={listRef}
          className="relative max-h-[380px] overflow-y-auto velum-thin-scroll py-2 px-2"
        >
          {rows.length > 0 && indicator.visible && (
            <span
              aria-hidden="true"
              className="oc-command-active-indicator"
              style={{
                width: `${indicator.width}px`,
                height: `${indicator.height}px`,
                transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
              }}
            />
          )}
          {rows.length === 0 ? (
            <div className="py-10 text-center text-[12px] text-[var(--velum-ink-muted)]">
              No matching boards, text, or commands for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            rows.map((row, idx) => {
              const active = idx === selectedIdx;
              const prevGroup = idx > 0 ? rows[idx - 1].group : null;
              return (
                <React.Fragment key={row.id}>
                  {row.group !== prevGroup && (
                    <div className="relative z-[1] px-2.5 pt-2 pb-1 font-mono text-[11px] uppercase tracking-[0.06em] font-medium text-[var(--velum-ink-muted)]">
                      {row.group}
                    </div>
                  )}
                  <button
                    ref={(node) => {
                      rowRefs.current[idx] = node;
                    }}
                    type="button"
                    data-active={active ? 'true' : 'false'}
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={row.onSelect}
                    className={`relative z-[1] w-full px-3 py-2 rounded-[12px] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer text-[12.5px] ${
                      active
                        ? 'text-[var(--velum-ink)] font-semibold'
                        : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-medium truncate">{row.title}</div>
                      {row.subtitle && (
                        <div className="text-[11px] truncate mt-0.5 text-[var(--velum-ink-muted)]">
                          {row.subtitle}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 pr-0.5">
                      {row.shortcut && (
                        <kbd
                          className={`px-2 py-0.5 rounded-full border font-mono-tabular text-[11px] font-medium ${
                            active
                              ? 'border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)]'
                              : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          {row.shortcut}
                        </kbd>
                      )}
                      <IconArrowRight
                        size={12}
                        className={`shrink-0 transition-transform duration-150 ${
                          active ? 'opacity-100 text-[var(--velum-accent-brand)]' : 'opacity-45'
                        }`}
                      />
                    </div>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="px-5 py-2.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/85 flex items-center justify-between text-[11px] text-[var(--velum-ink-muted)]">
          <span>↑↓ Navigate · Enter Run · Esc Close</span>
          <span className="font-mono-tabular tabular-nums">{allScenes.filter((s) => !s.isTrashed).length} local boards indexed</span>
        </div>
      </div>
    </div>
  );
}
