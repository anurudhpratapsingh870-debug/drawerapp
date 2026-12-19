/**
 * Schema Studio ActionRegistry — single source of truth for commands,
 * toolbars, property bar items, `...` menus, `⌘K` Command Palette, and shortcuts.
 */

export type SchemaActionGroup =
  | 'tools'
  | 'insert'
  | 'layout'
  | 'view'
  | 'ai'
  | 'file'
  | 'governance';

export interface SchemaActionItem {
  id: string;
  label: string;
  group: SchemaActionGroup;
  keywords?: string[];
  shortcut?: string[];
  planGate?: 'pro' | 'business' | 'enterprise';
  isVisible?: () => boolean;
  isDisabled?: () => boolean;
  execute: () => void;
}

export const SCHEMA_RECENT_COMMANDS_KEY = 'schema_recent_cmds_v1';
export const MAX_RECENT_COMMANDS = 5;

/**
 * Lightweight, zero-allocation-heavy fuzzy matcher returning a positive score
 * (higher is better) or 0 when query does not match target.
 * Supports exact, prefix, word-boundary, substring, and ordered subsequence matches.
 */
export function fuzzyScoreText(query: string, target: string): number {
  const q = query.trim().toLowerCase();
  const t = target.toLowerCase();
  if (!q) return 1;
  if (!t) return 0;
  if (t === q) return 120;
  if (t.startsWith(q)) return 100 - Math.min(20, t.length - q.length) * 0.25;

  const subIdx = t.indexOf(q);
  if (subIdx !== -1) {
    const prev = t[subIdx - 1];
    const wordStart = prev === ' ' || prev === '-' || prev === '_' || prev === '/';
    return (wordStart ? 82 : 66) - Math.min(20, subIdx) * 0.2;
  }

  // Ordered subsequence match with bonus for consecutive chars and word boundaries
  let qi = 0;
  let score = 0;
  let streak = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      streak += 1;
      const isBoundary = ti === 0 || t[ti - 1] === ' ' || t[ti - 1] === '-' || t[ti - 1] === '_';
      score += 4 + streak * 2 + (isBoundary ? 5 : 0);
      qi += 1;
    } else {
      streak = 0;
    }
  }
  return qi === q.length ? Math.max(10, Math.min(60, score)) : 0;
}

export function recordRecentCommandId(
  current: string[],
  id: string,
  maxItems = MAX_RECENT_COMMANDS
): string[] {
  const cleaned = id.trim();
  if (!cleaned) return current.slice(0, maxItems);
  return [cleaned, ...current.filter((item) => item !== cleaned)].slice(0, maxItems);
}

export function loadRecentCommandIds(storageKey = SCHEMA_RECENT_COMMANDS_KEY): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string').slice(0, MAX_RECENT_COMMANDS)
      : [];
  } catch {
    return [];
  }
}

export function saveRecentCommandId(id: string, storageKey = SCHEMA_RECENT_COMMANDS_KEY): string[] {
  const next = recordRecentCommandId(loadRecentCommandIds(storageKey), id);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
  return next;
}

export class SchemaActionRegistry {
  private readonly items: SchemaActionItem[];

  constructor(items: SchemaActionItem[]) {
    this.items = items;
  }

  getAll(): SchemaActionItem[] {
    return this.items.filter((a) => (a.isVisible ? a.isVisible() : true));
  }

  getByGroup(group: SchemaActionGroup): SchemaActionItem[] {
    return this.getAll().filter((a) => a.group === group);
  }

  search(query: string): SchemaActionItem[] {
    const q = query.trim().toLowerCase();
    const visible = this.getAll();
    if (!q) return visible;

    const scored: Array<{ item: SchemaActionItem; score: number; index: number }> = [];
    for (let i = 0; i < visible.length; i++) {
      const item = visible[i];
      let best = fuzzyScoreText(q, item.label);
      best = Math.max(best, fuzzyScoreText(q, item.group) * 0.72);
      for (const kw of item.keywords || []) {
        best = Math.max(best, fuzzyScoreText(q, kw) * 0.88);
      }
      if (best > 0) {
        scored.push({ item, score: best, index: i });
      }
    }
    scored.sort((a, b) => b.score - a.score || a.index - b.index);
    return scored.map((entry) => entry.item);
  }

  execute(id: string): boolean {
    const found = this.items.find((a) => a.id === id);
    if (!found) return false;
    if (found.isVisible && !found.isVisible()) return false;
    if (found.isDisabled && found.isDisabled()) return false;
    found.execute();
    return true;
  }
}

export const SCHEMA_ACTION_GROUP_LABELS: Record<SchemaActionGroup, string> = {
  tools: 'Canvas Tools',
  insert: 'Insert',
  layout: 'Layout & View',
  view: 'Panels & Mode',
  ai: 'AI & Verification',
  file: 'Export & Share',
  governance: 'Governance & Sync',
};
