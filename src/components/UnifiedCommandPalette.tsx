import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SceneDocument, ScenePage, CameraBookmark } from '../types/excalidraw';
import { searchScenesDeep } from '../utils/usabilityEngine';
import { IconSearch, IconClose, IconArrowRight } from './icons/VelumIcons';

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
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const rows: PaletteRow[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteRow[] = [];

    // 1. Actions matching query
    for (const act of actions) {
      const hay = `${act.label} ${act.category} ${act.keywords || ''}`.toLowerCase();
      if (!q || hay.includes(q)) {
        list.push({
          id: `act_${act.id}`,
          group: act.category,
          title: act.label,
          shortcut: act.shortcut,
          onSelect: () => {
            onClose();
            act.run();
          },
        });
      }
    }

    // 2. Pages & Bookmarks in active board
    for (const p of pages) {
      if (!q || p.name.toLowerCase().includes(q) || 'page'.includes(q)) {
        list.push({
          id: `page_${p.id}`,
          group: 'Current Board',
          title: `Switch to page: ${p.name}`,
          subtitle: `${p.elements.filter((e) => !e.isDeleted).length} objects`,
          onSelect: () => {
            onSelectPage(p.id);
            onClose();
          },
        });
      }
    }

    for (const bm of bookmarks) {
      if (!q || bm.name.toLowerCase().includes(q) || 'bookmark'.includes(q)) {
        list.push({
          id: `bm_${bm.id}`,
          group: 'Camera Bookmarks',
          title: `Jump to: ${bm.name}`,
          subtitle: `${Math.round(bm.zoom * 100)}% zoom`,
          onSelect: () => {
            onJumpBookmark(bm);
            onClose();
          },
        });
      }
    }

    // 3. Cross-board deep search (titles + canvas text inside all boards)
    const activeNonTrashed = allScenes.filter((s) => !s.isTrashed);
    const hits = searchScenesDeep(activeNonTrashed, query);
    for (const hit of hits.slice(0, 8)) {
      const isCurrent = hit.scene.id === activeSceneId;
      list.push({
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
      });
    }

    return list.slice(0, 18);
  }, [query, actions, pages, bookmarks, allScenes, activeSceneId, onClose, onSelectPage, onJumpBookmark, onSwitchScene]);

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
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center pt-[12vh] px-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Calque Command Palette"
        onKeyDown={handleKeyDown}
        className="velum-animate-in w-full max-w-[560px] rounded-[24px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden text-[#000000] dark:text-[#ffffff]"
      >
        <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
          <IconSearch size={16} className="text-[#000000]/50 dark:text-white/50 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to board, canvas text, page, or run command..."
            aria-label="Command palette search"
            className="flex-1 bg-transparent text-sm text-[#000000] dark:text-[#ffffff] placeholder:text-[#000000]/45 dark:placeholder:text-white/45 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="w-8 h-8 rounded-full bg-[#f7f7f5] dark:bg-[#1f1f23] flex items-center justify-center text-[#000000] dark:text-[#ffffff] hover:bg-[#e6e6e6] dark:hover:bg-[#2a2a2e] cursor-pointer"
          >
            <IconClose size={14} />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto velum-thin-scroll py-2 px-2">
          {rows.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#000000]/60 dark:text-white/60">
              No matching boards, text, or commands for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            rows.map((row, idx) => {
              const active = idx === selectedIdx;
              const prevGroup = idx > 0 ? rows[idx - 1].group : null;
              return (
                <React.Fragment key={row.id}>
                  {row.group !== prevGroup && (
                    <div className="px-3 pt-2.5 pb-1 font-mono text-[10.5px] uppercase tracking-[0.06em] font-medium text-[#000000]/55 dark:text-white/55">
                      {row.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={row.onSelect}
                    className={`w-full px-3 py-2 rounded-[10px] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                        : 'text-[#000000] dark:text-[#ffffff] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-medium truncate">{row.title}</div>
                      {row.subtitle && (
                        <div
                          className={`text-[11px] truncate mt-0.5 ${
                            active
                              ? 'text-[#ffffff]/70 dark:text-[#000000]/65'
                              : 'text-[#000000]/60 dark:text-white/60'
                          }`}
                        >
                          {row.subtitle}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {row.shortcut && (
                        <kbd
                          className={`px-1.5 py-0.5 rounded-[6px] border font-mono-tabular text-[10px] font-medium ${
                            active
                              ? 'border-white/25 bg-white/15 text-white dark:border-black/20 dark:bg-black/10 dark:text-black'
                              : 'border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1f1f23] text-[#000000]/75 dark:text-white/75'
                          }`}
                        >
                          {row.shortcut}
                        </kbd>
                      )}
                      <IconArrowRight size={12} className="opacity-60" />
                    </div>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="px-5 py-2.5 border-t border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1a1a1e] flex items-center justify-between text-[11px] text-[#000000]/60 dark:text-white/60">
          <span>↑↓ Navigate · Enter Run · Esc Close</span>
          <span className="font-mono-tabular tabular-nums">{allScenes.filter((s) => !s.isTrashed).length} local boards indexed</span>
        </div>
      </div>
    </div>
  );
}
