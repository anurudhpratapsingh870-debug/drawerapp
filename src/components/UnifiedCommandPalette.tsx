import React, { useEffect, useMemo, useState } from 'react';
import { SceneDocument, ScenePage, CameraBookmark } from '../types/excalidraw';
import { searchScenesDeep } from '../utils/usabilityEngine';
import {
  fuzzyScoreText,
  loadRecentCommandIds,
  saveRecentCommandId,
} from '../utils/schemaActionRegistry';
import { playTactileSound } from '../utils/tactileSound';
import { CommandPalette, type CommandPaletteItem, VelumKbd } from './ui';
import { Bookmark, FileText, Layers } from 'lucide-react';
import { HdNavBadge } from './icons/HdUiIcons';

const UNIFIED_RECENT_KEY = 'unified_recent_cmds_v1';

export interface StudioCommandAction {
  id: string;
  label: string;
  subtitle?: string;
  category:
    | 'Workflow'
    | 'Export'
    | 'Navigation'
    | 'AI & Sync'
    | 'Polish'
    | 'Switch Studio'
    | 'Workspace';
  shortcut?: string;
  keywords?: string;
  testId?: string;
  icon?: React.ReactNode;
  run: () => void;
}

export interface UnifiedCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  allScenes: SceneDocument[];
  activeSceneId?: string;
  pages?: ScenePage[];
  bookmarks?: CameraBookmark[];
  actions: StudioCommandAction[];
  onSwitchScene: (sceneId: string, focusElementId?: string) => void;
  onSelectPage?: (pageId: string) => void;
  onJumpBookmark?: (bookmark: CameraBookmark) => void;
  dialogTestId?: string;
  inputTestId?: string;
  placeholder?: string;
  ariaLabel?: string;
}

export function UnifiedCommandPalette({
  isOpen,
  onClose,
  allScenes,
  activeSceneId = '',
  pages = [],
  bookmarks = [],
  actions,
  onSwitchScene,
  onSelectPage,
  onJumpBookmark,
  dialogTestId = 'unified-command-palette',
  inputTestId,
  placeholder = 'Jump to studio, workspace page, board text, or run command…',
  ariaLabel = 'Calque Command Palette',
}: UnifiedCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      playTactileSound('pop');
      setQuery('');
      setRecentIds(loadRecentCommandIds(UNIFIED_RECENT_KEY));
    }
  }, [isOpen]);

  const activeNonTrashed = useMemo(
    () => allScenes.filter((s) => !s.isTrashed),
    [allScenes]
  );

  const items: CommandPaletteItem[] = useMemo(() => {
    const q = query.trim();
    const list: CommandPaletteItem[] = [];

    const makeItem = (item: CommandPaletteItem): CommandPaletteItem => ({
      ...item,
      onSelect: () => {
        playTactileSound('click');
        setRecentIds(saveRecentCommandId(item.id, UNIFIED_RECENT_KEY));
        item.onSelect();
      },
    });

    const scoredActions = actions
      .map((act, idx) => ({
        act,
        idx,
        score: q
          ? Math.max(
              fuzzyScoreText(q, act.label),
              fuzzyScoreText(q, act.subtitle || '') * 0.78,
              fuzzyScoreText(q, act.category) * 0.72,
              fuzzyScoreText(q, act.keywords || '') * 0.85
            )
          : 1,
      }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || a.idx - b.idx);

    for (const { act } of scoredActions) {
      list.push(
        makeItem({
          id: `act_${act.id}`,
          group: act.category,
          title: act.label,
          subtitle: act.subtitle,
          shortcut: act.shortcut,
          testId: act.testId,
          icon:
            act.icon ??
            (act.category === 'AI & Sync' ? (
              <HdNavBadge id="ai" size={16} />
            ) : undefined),
          onSelect: () => {
            onClose();
            act.run();
          },
        })
      );
    }

    if (onSelectPage && pages.length > 0) {
      for (const p of pages) {
        if (!q || fuzzyScoreText(q, p.name) > 0 || fuzzyScoreText(q, 'page') > 0) {
          list.push(
            makeItem({
              id: `page_${p.id}`,
              group: 'Current Board',
              title: `Switch to page: ${p.name}`,
              subtitle: `${p.elements.filter((e) => !e.isDeleted).length} objects`,
              icon: <Layers className="w-4 h-4" aria-hidden="true" />,
              onSelect: () => {
                onSelectPage(p.id);
                onClose();
              },
            })
          );
        }
      }
    }

    if (onJumpBookmark && bookmarks.length > 0) {
      for (const bm of bookmarks) {
        if (!q || fuzzyScoreText(q, bm.name) > 0 || fuzzyScoreText(q, 'bookmark') > 0) {
          list.push(
            makeItem({
              id: `bm_${bm.id}`,
              group: 'Camera Bookmarks',
              title: `Jump to: ${bm.name}`,
              subtitle: `${Math.round(bm.zoom * 100)}% zoom`,
              icon: <Bookmark className="w-4 h-4" aria-hidden="true" />,
              onSelect: () => {
                onJumpBookmark(bm);
                onClose();
              },
            })
          );
        }
      }
    }

    const hits = searchScenesDeep(activeNonTrashed, query);
    for (const hit of hits.slice(0, 8)) {
      const isCurrent = Boolean(activeSceneId) && hit.scene.id === activeSceneId;
      list.push(
        makeItem({
          id: `scene_${hit.scene.id}`,
          group: 'Boards & Deep Text',
          title: hit.scene.title,
          subtitle: hit.matchSnippet
            ? `Match: "${hit.matchSnippet}"`
            : isCurrent
            ? 'Currently open'
            : `${hit.scene.elements.filter((e) => !e.isDeleted).length} objects · ${hit.scene.updatedAt}`,
          icon: <FileText className="w-4 h-4" aria-hidden="true" />,
          onSelect: () => {
            onSwitchScene(hit.scene.id, hit.matchedElementId);
            onClose();
          },
        })
      );
    }

    if (!q && recentIds.length > 0) {
      const byId = new Map<string, CommandPaletteItem>(list.map((r) => [r.id, r]));
      const recents = recentIds
        .map((id) => byId.get(id))
        .filter((r): r is CommandPaletteItem => Boolean(r))
        .map((r) => ({ ...r, group: 'Recent' }));
      const recentSet = new Set(recents.map((r) => r.id));
      return [...recents, ...list.filter((r) => !recentSet.has(r.id))].slice(0, 40);
    }

    return list.slice(0, 40);
  }, [
    query,
    recentIds,
    actions,
    pages,
    bookmarks,
    activeNonTrashed,
    activeSceneId,
    onClose,
    onSelectPage,
    onJumpBookmark,
    onSwitchScene,
  ]);

  return (
    <CommandPalette
      isOpen={isOpen}
      onClose={onClose}
      query={query}
      onQueryChange={setQuery}
      items={items}
      placeholder={placeholder}
      ariaLabel={ariaLabel}
      dialogTestId={dialogTestId}
      inputTestId={inputTestId}
      emptyTitle={`No matching boards or commands for "${query.trim()}"`}
      emptyDescription="Try another keyword, studio name, or press Escape to close."
      footerLeft={
        <span className="inline-flex items-center gap-1.5">
          <VelumKbd>↑↓</VelumKbd>
          <span>Navigate</span>
          <VelumKbd>↵</VelumKbd>
          <span>Run</span>
        </span>
      }
      footerRight={
        <span className="font-mono-tabular tabular-nums">
          {activeNonTrashed.length} local {activeNonTrashed.length === 1 ? 'board' : 'boards'} indexed
        </span>
      }
    />
  );
}
