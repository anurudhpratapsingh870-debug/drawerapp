/**
 * Controlled Project Context & Memory Engine (Local-First)
 *
 * Stores transparent, editable, user-controlled project memory entries
 * (objectives, decisions, conventions, status, preferences) in localStorage
 * and selects only the relevant compact slice for each AI request.
 */

import type { SceneDocument } from '../types/excalidraw';

export type MemoryEntryKind =
  | 'objective'
  | 'decision'
  | 'convention'
  | 'status'
  | 'preference'
  | 'artifact';

export interface ProjectMemoryEntry {
  id: string;
  scopeKey: string; // 'global' or folderId / projectSpaceId
  kind: MemoryEntryKind;
  title: string;
  content: string;
  tags: string[];
  enabled: boolean;
  updatedAt: string;
}

export const MEMORY_STORAGE_KEY = 'calque_project_memory_v1';

export const MEMORY_KIND_LABELS: Record<MemoryEntryKind, string> = {
  objective: 'Objective',
  decision: 'Decision',
  convention: 'Convention',
  status: 'Status',
  preference: 'Preference',
  artifact: 'Artifact',
};

const KIND_WEIGHT: Record<MemoryEntryKind, number> = {
  objective: 5,
  convention: 4,
  decision: 4,
  status: 3,
  artifact: 2,
  preference: 2,
};

function makeId(prefix = 'mem'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function tokenizeQuery(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s_-]+/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 3)
    )
  );
}

export function loadProjectMemory(): ProjectMemoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MEMORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ProjectMemoryEntry =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.content === 'string' &&
        typeof item.kind === 'string'
    );
  } catch {
    return [];
  }
}

export function saveProjectMemory(entries: ProjectMemoryEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(entries.slice(0, 120)));
  } catch {
    // ignore quota errors
  }
}

export function addMemoryEntry(
  entries: ProjectMemoryEntry[],
  input: {
    scopeKey?: string;
    kind: MemoryEntryKind;
    title: string;
    content: string;
    tags?: string[];
    enabled?: boolean;
  }
): ProjectMemoryEntry[] {
  const title = input.title.trim().slice(0, 100);
  const content = input.content.trim().slice(0, 800);
  if (!title || !content) return entries;
  const entry: ProjectMemoryEntry = {
    id: makeId('mem'),
    scopeKey: (input.scopeKey || 'global').trim() || 'global',
    kind: input.kind,
    title,
    content,
    tags: (input.tags || [])
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 8),
    enabled: input.enabled ?? true,
    updatedAt: new Date().toISOString(),
  };
  return [entry, ...entries];
}

export function updateMemoryEntry(
  entries: ProjectMemoryEntry[],
  id: string,
  patch: Partial<Pick<ProjectMemoryEntry, 'title' | 'content' | 'kind' | 'tags' | 'enabled' | 'scopeKey'>>
): ProjectMemoryEntry[] {
  return entries.map((entry) => {
    if (entry.id !== id) return entry;
    return {
      ...entry,
      ...patch,
      title: patch.title !== undefined ? patch.title.trim().slice(0, 100) || entry.title : entry.title,
      content: patch.content !== undefined ? patch.content.trim().slice(0, 800) || entry.content : entry.content,
      updatedAt: new Date().toISOString(),
    };
  });
}

export function toggleMemoryEntry(entries: ProjectMemoryEntry[], id: string): ProjectMemoryEntry[] {
  return entries.map((entry) =>
    entry.id === id
      ? { ...entry, enabled: !entry.enabled, updatedAt: new Date().toISOString() }
      : entry
  );
}

export function deleteMemoryEntry(entries: ProjectMemoryEntry[], id: string): ProjectMemoryEntry[] {
  return entries.filter((entry) => entry.id !== id);
}

/**
 * Selects only the most relevant memory entries within a strict character
 * budget instead of dumping every stored note into the prompt.
 */
export function selectRelevantMemory(
  entries: ProjectMemoryEntry[],
  options: {
    query: string;
    scopeKey?: string;
    maxChars?: number;
    maxEntries?: number;
  }
): { selected: ProjectMemoryEntry[]; formattedContext: string } {
  const maxChars = options.maxChars ?? 1600;
  const maxEntries = options.maxEntries ?? 6;
  const scopeKey = options.scopeKey || 'global';
  const queryTokens = tokenizeQuery(options.query);

  const scored = entries
    .filter((entry) => entry.enabled && (entry.scopeKey === 'global' || entry.scopeKey === scopeKey))
    .map((entry) => {
      const haystack = `${entry.title} ${entry.content} ${entry.tags.join(' ')}`.toLowerCase();
      let score = KIND_WEIGHT[entry.kind] || 1;
      if (entry.scopeKey === scopeKey && scopeKey !== 'global') score += 3;
      for (const token of queryTokens) {
        if (haystack.includes(token)) score += 3;
      }
      return { entry, score };
    })
    .sort((a, b) => b.score - a.score || b.entry.updatedAt.localeCompare(a.entry.updatedAt));

  const selected: ProjectMemoryEntry[] = [];
  const lines: string[] = [];
  let usedChars = 0;

  for (const item of scored) {
    if (selected.length >= maxEntries) break;
    const line = `[${MEMORY_KIND_LABELS[item.entry.kind]}] ${item.entry.title}: ${item.entry.content}`;
    if (usedChars + line.length + 1 > maxChars && selected.length > 0) continue;
    selected.push(item.entry);
    lines.push(line);
    usedChars += line.length + 1;
  }

  return {
    selected,
    formattedContext: lines.join('\n'),
  };
}

/**
 * Builds a concise, relevant summary of workspace boards (prioritizing the
 * target board and keyword-matching boards) without serializing raw geometry.
 */
export function buildSelectiveWorkspaceDigest(
  scenes: SceneDocument[],
  options: {
    targetSceneId?: string;
    query?: string;
    folderContexts?: Record<string, string>;
    maxBoards?: number;
  }
): string {
  const active = scenes.filter((s) => !s.isTrashed && !s.isArchived);
  const queryTokens = tokenizeQuery(options.query || '');
  const maxBoards = options.maxBoards ?? 6;

  const ranked = active
    .map((scene) => {
      let score = scene.id === options.targetSceneId ? 100 : 0;
      if (scene.isFavorite) score += 2;
      const hay = `${scene.title} ${(scene.tags || []).join(' ')} ${scene.appType || ''}`.toLowerCase();
      for (const token of queryTokens) {
        if (hay.includes(token)) score += 4;
      }
      return { scene, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, maxBoards);

  const lines = ranked.map(({ scene }) => {
    const elCount = scene.elements.filter((e) => !e.isDeleted).length;
    const app = scene.appType || 'sketch';
    const marker = scene.id === options.targetSceneId ? ' (selected)' : '';
    return `- "${scene.title}" [${app}, ${elCount} objects]${marker}`;
  });

  const targetScene = active.find((s) => s.id === options.targetSceneId);
  const folderNote =
    targetScene && options.folderContexts?.[targetScene.folderId]
      ? `\nFolder Notes: ${options.folderContexts[targetScene.folderId].slice(0, 400)}`
      : '';

  return (lines.length > 0 ? lines.join('\n') : '(no active boards yet)') + folderNote;
}
