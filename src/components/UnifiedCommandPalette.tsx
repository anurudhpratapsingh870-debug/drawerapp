import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SceneDocument, ScenePage, CameraBookmark } from '../types/excalidraw';
import { searchScenesDeep } from '../utils/usabilityEngine';
import {
  fuzzyScoreText,
  loadRecentCommandIds,
  saveRecentCommandId,
} from '../utils/schemaActionRegistry';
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

  useEffect(() => {
    if (isOpen) {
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
        setRecentIds(saveRecentCommandId(row.id, UNIFIED_RECENT_KEY));
        row.onSelect();
      },
    });

    // 1. Actions matching query (fuzzy ranked)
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

    // 2. Pages & Bookmarks in active board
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

    // 3. Cross-board deep search (titles + canvas text inside all boards)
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

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => (rows.length > 0 ? (i + 1) % rows.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((i) => (rows.length > 0 ? (i - 1 + rows.length) % rows.length : 0));
    } else if (e.key === 'Enter' && rows[selectedIdx]) {
      e.preventDefault();
      rows[selectedIdx].onSelect();
    }
  };

  return (
    <div
      data-testid="unified-command-palette"
      className="fixed inset-0 z-50 bg-[var(--overlay-scrim)] flex items-start justify-center pt-[12vh] px-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Calque Command Palette"
        onKeyDown={handleKeyDown}
        className="velum-animate-in w-full max-w-[560px] rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--shadow-l3)] overflow-hidden text-[var(--velum-ink)] select-none"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--velum-border)]">
          <IconSearch size={15} className="text-[var(--velum-ink-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to board, canvas text, page, or run command..."
            aria-label="Command palette search"
            className="flex-1 bg-transparent text-[13px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus-visible:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="calque-icon-btn !w-7 !h-7 shrink-0"
          >
            <IconClose size={13} />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto velum-thin-scroll py-1.5 px-1.5">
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
                    <div className="px-2.5 pt-2 pb-1 font-mono text-[11px] uppercase tracking-[0.06em] font-medium text-[var(--velum-ink-muted)]">
                      {row.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={row.onSelect}
                    className={`w-full px-2.5 py-1.5 rounded-[6px] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer text-[12.5px] ${
                      active
                        ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] font-medium'
                        : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-medium truncate">{row.title}</div>
                      {row.subtitle && (
                        <div
                          className={`text-[11px] truncate mt-0.5 ${
                            active
                              ? 'opacity-80'
                              : 'text-[var(--velum-ink-muted)]'
                          }`}
                        >
                          {row.subtitle}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {row.shortcut && (
                        <kbd
                          className={`px-1.5 py-0.5 rounded-[6px] border font-mono-tabular text-[11px] font-medium ${
                            active
                              ? 'border-white/25 bg-white/15 text-current'
                              : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          {row.shortcut}
                        </kbd>
                      )}
                      <IconArrowRight size={12} className="opacity-70" />
                    </div>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="px-5 py-2.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)] flex items-center justify-between text-[11px] text-[var(--velum-ink-muted)]">
          <span>↑↓ Navigate · Enter Run · Esc Close</span>
          <span className="font-mono-tabular tabular-nums">{allScenes.filter((s) => !s.isTrashed).length} local boards indexed</span>
        </div>
      </div>
    </div>
  );
}
