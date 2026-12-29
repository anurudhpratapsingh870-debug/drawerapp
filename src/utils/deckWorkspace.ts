import type { SceneDocument } from '../types/excalidraw';
import type { DeckState } from './deckEngine';
import { hydrateDeckState } from './deckEngine';

export type DeckSortOption = 'updated' | 'oldest' | 'title' | 'slides';
export type DeckHubViewLayout = 'grid' | 'list';
export type DeckWorkspaceMode = 'design' | 'motion' | 'organize' | 'focus';

export interface CustomDeckTemplate {
  id: string;
  label: string;
  description: string;
  category: string;
  savedAt: string;
  state: DeckState;
}

export interface OpenDeckTab {
  sceneId: string;
  title: string;
  activeSlideId?: string;
  zoomPct?: number;
  workspaceMode?: DeckWorkspaceMode;
}

export interface DeckTabsStorage {
  open: OpenDeckTab[];
  closed: OpenDeckTab[];
}

export interface DeckPanelWidths {
  left: number;
  right: number;
}

const CUSTOM_TPL_KEY = 'calque_deck_custom_templates_v1';
const DECK_TABS_KEY = 'calque_deck_open_tabs_v1';
const DECK_HUB_PREFS_KEY = 'calque_deck_hub_prefs_v1';
const DECK_PANEL_WIDTHS_KEY = 'calque_deck_panel_widths_v1';

function safeStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadCustomDeckTemplates(): CustomDeckTemplate[] {
  const store = safeStorage();
  if (!store) return [];
  try {
    const raw = store.getItem(CUSTOM_TPL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomDeckTemplate =>
        Boolean(item && typeof item.id === 'string' && typeof item.label === 'string' && item.state && Array.isArray(item.state.slides))
    );
  } catch {
    return [];
  }
}

export function saveCustomDeckTemplate(
  label: string,
  description: string,
  category: string,
  state: DeckState
): CustomDeckTemplate[] {
  const cleanLabel = label.trim() || 'Saved template';
  const entry: CustomDeckTemplate = {
    id: `custom_tpl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    label: cleanLabel,
    description: description.trim() || `Saved from ${cleanLabel} (${state.slides.length} ${state.slides.length === 1 ? 'slide' : 'slides'})`,
    category: category.trim() || 'Custom',
    savedAt: new Date().toISOString(),
    state: JSON.parse(JSON.stringify({ ...state, snapshots: [] })) as DeckState,
  };
  const next = [entry, ...loadCustomDeckTemplates()].slice(0, 30);
  try {
    safeStorage()?.setItem(CUSTOM_TPL_KEY, JSON.stringify(next));
  } catch {
    // Storage quota guard — return updated list in memory
  }
  return next;
}

export function deleteCustomDeckTemplate(id: string): CustomDeckTemplate[] {
  const next = loadCustomDeckTemplates().filter((t) => t.id !== id);
  try {
    safeStorage()?.setItem(CUSTOM_TPL_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function sortDeckScenes(scenes: SceneDocument[], sortBy: DeckSortOption): SceneDocument[] {
  const copy = [...scenes];
  if (sortBy === 'title') {
    return copy.sort((a, b) => (a.title || '').localeCompare(b.title || '', undefined, { sensitivity: 'base' }));
  }
  if (sortBy === 'oldest') {
    return copy.sort((a, b) => (Date.parse(a.updatedAt || '') || 0) - (Date.parse(b.updatedAt || '') || 0));
  }
  if (sortBy === 'slides') {
    return copy.sort((a, b) => hydrateDeckState(b).slides.length - hydrateDeckState(a).slides.length);
  }
  return copy.sort((a, b) => (Date.parse(b.updatedAt || '') || 0) - (Date.parse(a.updatedAt || '') || 0));
}

export function loadDeckHubPrefs(): { viewLayout: DeckHubViewLayout; sortBy: DeckSortOption } {
  const store = safeStorage();
  if (!store) return { viewLayout: 'grid', sortBy: 'updated' };
  try {
    const raw = store.getItem(DECK_HUB_PREFS_KEY);
    if (!raw) return { viewLayout: 'grid', sortBy: 'updated' };
    const parsed = JSON.parse(raw) as Partial<{ viewLayout: DeckHubViewLayout; sortBy: DeckSortOption }>;
    return {
      viewLayout: parsed.viewLayout === 'list' ? 'list' : 'grid',
      sortBy: ['updated', 'oldest', 'title', 'slides'].includes(parsed.sortBy || '')
        ? (parsed.sortBy as DeckSortOption)
        : 'updated',
    };
  } catch {
    return { viewLayout: 'grid', sortBy: 'updated' };
  }
}

export function saveDeckHubPrefs(prefs: { viewLayout: DeckHubViewLayout; sortBy: DeckSortOption }): void {
  try {
    safeStorage()?.setItem(DECK_HUB_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadDeckTabs(): DeckTabsStorage {
  const store = safeStorage();
  if (!store) return { open: [], closed: [] };
  try {
    const raw = store.getItem(DECK_TABS_KEY);
    if (!raw) return { open: [], closed: [] };
    const parsed = JSON.parse(raw) as Partial<DeckTabsStorage>;
    return {
      open: Array.isArray(parsed.open) ? parsed.open.filter((t) => t && typeof t.sceneId === 'string') : [],
      closed: Array.isArray(parsed.closed) ? parsed.closed.filter((t) => t && typeof t.sceneId === 'string').slice(0, 10) : [],
    };
  } catch {
    return { open: [], closed: [] };
  }
}

export function saveDeckTabs(tabs: DeckTabsStorage): void {
  try {
    safeStorage()?.setItem(
      DECK_TABS_KEY,
      JSON.stringify({ open: tabs.open.slice(0, 12), closed: tabs.closed.slice(0, 10) })
    );
  } catch {
    // ignore
  }
}

export function upsertOpenDeckTab(tabs: DeckTabsStorage, tab: OpenDeckTab): DeckTabsStorage {
  const idx = tabs.open.findIndex((t) => t.sceneId === tab.sceneId);
  const nextOpen =
    idx >= 0
      ? tabs.open.map((t, i) => (i === idx ? { ...t, ...tab } : t))
      : [...tabs.open, tab].slice(-12);
  const nextClosed = tabs.closed.filter((t) => t.sceneId !== tab.sceneId);
  return { open: nextOpen, closed: nextClosed };
}

export function closeOpenDeckTab(
  tabs: DeckTabsStorage,
  sceneId: string
): { tabs: DeckTabsStorage; nextActiveSceneId: string | null } {
  const idx = tabs.open.findIndex((t) => t.sceneId === sceneId);
  if (idx < 0) return { tabs, nextActiveSceneId: tabs.open[0]?.sceneId || null };
  const removed = tabs.open[idx];
  const nextOpen = tabs.open.filter((t) => t.sceneId !== sceneId);
  const nextClosed = [removed, ...tabs.closed.filter((t) => t.sceneId !== sceneId)].slice(0, 10);
  const neighbor = nextOpen[Math.min(idx, nextOpen.length - 1)] || null;
  return {
    tabs: { open: nextOpen, closed: nextClosed },
    nextActiveSceneId: neighbor?.sceneId || null,
  };
}

export function reorderOpenDeckTabs(
  tabs: DeckTabsStorage,
  fromSceneId: string,
  toSceneId: string
): DeckTabsStorage {
  const fromIdx = tabs.open.findIndex((t) => t.sceneId === fromSceneId);
  const toIdx = tabs.open.findIndex((t) => t.sceneId === toSceneId);
  if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return tabs;
  const nextOpen = [...tabs.open];
  const [moved] = nextOpen.splice(fromIdx, 1);
  nextOpen.splice(toIdx, 0, moved);
  return { ...tabs, open: nextOpen };
}

export function reopenLastClosedDeckTab(
  tabs: DeckTabsStorage
): { tabs: DeckTabsStorage; reopened: OpenDeckTab | null } {
  if (tabs.closed.length === 0) return { tabs, reopened: null };
  const [reopened, ...rest] = tabs.closed;
  return {
    tabs: {
      open: [...tabs.open.filter((t) => t.sceneId !== reopened.sceneId), reopened].slice(-12),
      closed: rest,
    },
    reopened,
  };
}

export function loadDeckPanelWidths(): DeckPanelWidths {
  const store = safeStorage();
  if (!store) return { left: 196, right: 276 };
  try {
    const raw = store.getItem(DECK_PANEL_WIDTHS_KEY);
    if (!raw) return { left: 196, right: 276 };
    const parsed = JSON.parse(raw) as Partial<DeckPanelWidths>;
    return {
      left: Math.max(152, Math.min(320, Number(parsed.left) || 196)),
      right: Math.max(248, Math.min(420, Number(parsed.right) || 276)),
    };
  } catch {
    return { left: 196, right: 276 };
  }
}

export function saveDeckPanelWidths(widths: DeckPanelWidths): void {
  try {
    safeStorage()?.setItem(DECK_PANEL_WIDTHS_KEY, JSON.stringify(widths));
  } catch {
    // ignore
  }
}
