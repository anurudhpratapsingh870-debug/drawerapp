import {
  ExcalidrawElement,
  LibraryComponent,
  SceneDocument,
  SubAppId,
  WorkspaceFolder,
} from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';
import { resolveSceneSubApp } from './subAppEngine';
import { importInfraFileToDsl } from './architectFileImporters';
import { compileArchitectDslToElements } from './architectDslEngine';
import { importAnyDeveloperFile } from './interoperabilityImporters';

export type WorkspaceHubSection =
  | 'all'
  | 'favorites'
  | 'shared'
  | 'templates'
  | 'libraries'
  | 'archived'
  | 'vault'
  | 'teams'
  | 'trash'
  | string;

export type WorkspacePlanTier = 'free' | 'plus' | 'team';

export interface CommunityLibraryPack {
  id: string;
  name: string;
  author: string;
  category: 'UI Wireframe' | 'Flowchart' | 'Architecture' | 'Public';
  studioFit: 'sketch' | 'workshop' | 'architect' | 'all';
  downloadsLabel: string;
  description: string;
  elements: ExcalidrawElement[];
}

export interface BoardShareUpdate {
  shareMode: 'private' | 'view' | 'edit' | 'open-session';
  shareLinkToken?: string;
  allowEmbed?: boolean;
  openSessionExpiresAt?: number;
  sharePasswordHint?: string;
}

/**
 * Resolves the target scene ID when entering a specific sub-app route
 * (/app/sketch, /app/workshop, /app/architect) so navigation never gets
 * stuck on an unrelated board from localStorage.
 */
export function routeTargetSceneForSubApp(
  scenes: SceneDocument[],
  subApp: SubAppId | undefined,
  preferredSceneId?: string | null
): string | null {
  const activeScenes = scenes.filter((s) => !s.isTrashed && !s.isArchived);
  if (activeScenes.length === 0) return scenes[0]?.id || null;

  if (subApp) {
    if (preferredSceneId) {
      const preferred = activeScenes.find(
        (s) => s.id === preferredSceneId && resolveSceneSubApp(s) === subApp
      );
      if (preferred) return preferred.id;
    }
    const matching = activeScenes.find((s) => resolveSceneSubApp(s) === subApp);
    if (matching) return matching.id;
    return null;
  }

  if (preferredSceneId && activeScenes.some((s) => s.id === preferredSceneId)) {
    return preferredSceneId;
  }
  return activeScenes[0].id;
}

/**
 * Filters workspace boards across Home, Starred, Shared Links, Archive, Trash,
 * Collections (including nested child folders), studio lens, and tag filters.
 */
export function filterWorkspaceBoards(
  scenes: SceneDocument[],
  folders: WorkspaceFolder[],
  options: {
    section: WorkspaceHubSection;
    appFilter: 'all' | SubAppId;
    tagFilter?: string | null;
  }
): SceneDocument[] {
  const { section, appFilter, tagFilter } = options;
  const normalizedTag = tagFilter?.trim().toLowerCase() || '';

  return scenes.filter((scene) => {
    if (section === 'trash') {
      return Boolean(scene.isTrashed);
    }
    if (scene.isTrashed) return false;

    if (section === 'archived') {
      if (!scene.isArchived) return false;
    } else if (scene.isArchived) {
      return false;
    }

    if (section === 'favorites' && !scene.isFavorite) return false;

    if (section === 'shared') {
      const hasShare =
        Boolean(scene.shareId) ||
        Boolean(scene.shareLinkToken) ||
        (scene.shareMode !== undefined && scene.shareMode !== 'private');
      if (!hasShare) return false;
    }

    const reservedSections = new Set([
      'all',
      'favorites',
      'shared',
      'templates',
      'libraries',
      'archived',
      'vault',
      'teams',
      'trash',
    ]);

    if (!reservedSections.has(section) && scene.folderId !== section) {
      const childFolderIds = folders.filter((f) => f.parentId === section).map((f) => f.id);
      if (!childFolderIds.includes(scene.folderId)) return false;
    }

    if (appFilter !== 'all' && resolveSceneSubApp(scene) !== appFilter) {
      return false;
    }

    if (normalizedTag) {
      const tags = (scene.tags || []).map((t) => t.toLowerCase());
      if (!tags.includes(normalizedTag)) return false;
    }

    return true;
  });
}

/**
 * Computes deduplicated board tags with counts for Workspace filtering.
 */
export function extractWorkspaceTags(scenes: SceneDocument[]): Array<{ tag: string; count: number }> {
  const counts = new Map<string, { tag: string; count: number }>();
  for (const scene of scenes) {
    if (scene.isTrashed || scene.isArchived) continue;
    for (const raw of scene.tags || []) {
      const clean = raw.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { tag: clean, count: 1 });
      }
    }
  }
  return Array.from(counts.values()).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function generateDeterministicShareToken(sceneId: string, nowMs = Date.now()): string {
  const raw = `${sceneId}_${nowMs.toString(36)}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `vlm_${(hash >>> 0).toString(36)}_${nowMs.toString(36).slice(-4)}`;
}

export function createBoardShareConfig(
  scene: SceneDocument,
  mode: 'view' | 'edit' | 'open-session',
  options?: { allowEmbed?: boolean; passwordHint?: string; nowMs?: number }
): BoardShareUpdate {
  const now = options?.nowMs ?? Date.now();
  const token = scene.shareLinkToken || generateDeterministicShareToken(scene.id, now);
  return {
    shareMode: mode,
    shareLinkToken: token,
    allowEmbed: options?.allowEmbed ?? true,
    openSessionExpiresAt: mode === 'open-session' ? now + 24 * 60 * 60 * 1000 : undefined,
    sharePasswordHint: options?.passwordHint?.trim() || undefined,
  };
}

export function revokeBoardShareConfig(): BoardShareUpdate {
  return {
    shareMode: 'private',
    shareLinkToken: undefined,
    allowEmbed: false,
    openSessionExpiresAt: undefined,
    sharePasswordHint: undefined,
  };
}

export function buildShareableUrl(scene: SceneDocument, origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  if (scene.shareId) {
    return `${cleanOrigin}/?share=${encodeURIComponent(scene.shareId)}`;
  }
  const app = resolveSceneSubApp(scene);
  const mode = scene.shareMode || 'view';
  const token = scene.shareLinkToken || generateDeterministicShareToken(scene.id, 1700000000000);
  return `${cleanOrigin}/?view=editor&app=${app}&scene=${encodeURIComponent(scene.id)}&mode=${mode}&token=${encodeURIComponent(token)}`;
}

export function buildEmbedIframeCode(scene: SceneDocument, origin: string): string {
  const url = `${buildShareableUrl(scene, origin)}&embed=1`;
  const safeTitle = scene.title.replace(/"/g, '&quot;');
  return `<iframe src="${url}" title="${safeTitle}" width="100%" height="560" style="border:1px solid #e2e8f0;border-radius:12px;" loading="lazy" allowfullscreen></iframe>`;
}

export function getOpenSessionRemainingLabel(expiresAt?: number, nowMs = Date.now()): string | null {
  if (!expiresAt) return null;
  const diffMs = expiresAt - nowMs;
  if (diffMs <= 0) return 'Expired';
  const hours = Math.floor(diffMs / (60 * 60 * 1000));
  const mins = Math.floor((diffMs % (60 * 60 * 1000)) / (60 * 1000));
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
}

/**
 * Parses an imported .excalidraw or Velum .json file into a ready-to-open SceneDocument.
 */
export function parseImportedSceneJSON(
  rawText: string,
  fileName: string,
  folderId: string,
  preferredApp: SubAppId = 'sketch'
): SceneDocument | null {
  try {
    const parsed = JSON.parse(rawText);
    const rawElements: unknown[] = Array.isArray(parsed?.elements)
      ? parsed.elements
      : Array.isArray(parsed?.scenes?.[0]?.elements)
      ? parsed.scenes[0].elements
      : [];

    if (!Array.isArray(rawElements)) return null;

    const validElements: ExcalidrawElement[] = rawElements
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) =>
        createExcalidrawElement({
          id: typeof item.id === 'string' && item.id ? item.id : `imp_${idx}_${Date.now()}`,
          type: (typeof item.type === 'string' ? item.type : 'rectangle') as ExcalidrawElement['type'],
          x: Number(item.x) || 80 + (idx % 4) * 200,
          y: Number(item.y) || 80 + Math.floor(idx / 4) * 140,
          width: Math.max(24, Number(item.width) || 160),
          height: Math.max(24, Number(item.height) || 84),
          text: typeof item.text === 'string' ? item.text : undefined,
          strokeColor: typeof item.strokeColor === 'string' ? item.strokeColor : '#1e1e1e',
          backgroundColor:
            typeof item.backgroundColor === 'string' ? item.backgroundColor : 'transparent',
          fillStyle:
            item.fillStyle === 'solid' || item.fillStyle === 'cross-hatch' || item.fillStyle === 'hachure'
              ? item.fillStyle
              : 'hachure',
          strokeWidth: Number(item.strokeWidth) || 2,
          roughness:
            item.roughness === 0 || item.roughness === 1 || item.roughness === 2
              ? item.roughness
              : 1,
          opacity: typeof item.opacity === 'number' ? item.opacity : 100,
          fontSize: typeof item.fontSize === 'number' ? item.fontSize : 16,
          fontFamily: typeof item.fontFamily === 'number' ? (item.fontFamily as 1 | 2 | 3) : 1,
          points: Array.isArray(item.points)
            ? item.points.map((pt: unknown) =>
                Array.isArray(pt)
                  ? { x: Number(pt[0]) || 0, y: Number(pt[1]) || 0 }
                  : {
                      x: Number((pt as { x?: number })?.x) || 0,
                      y: Number((pt as { y?: number })?.y) || 0,
                    }
              )
            : undefined,
        })
      );

    const cleanTitle =
      (typeof parsed?.title === 'string' && parsed.title.trim()) ||
      fileName.replace(/\.(excalidraw|json)$/i, '').replace(/[_-]+/g, ' ').trim() ||
      'Imported Board';

    return {
      id: `scene_imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      appType: preferredApp,
      folderId,
      tags: ['Imported', preferredApp === 'workshop' ? 'Workshop' : 'Sketch'],
      updatedAt: 'Just now',
      isFavorite: false,
      author: 'You',
      collaboratorsCount: 1,
      elements: validElements,
      comments: [],
      appState: {
        viewBackgroundColor:
          typeof parsed?.appState?.viewBackgroundColor === 'string'
            ? parsed.appState.viewBackgroundColor
            : '#FFFFFF',
        zoom: 1,
        scrollX: 60,
        scrollY: 60,
        gridSize: 20,
        gridStyle: preferredApp === 'workshop' ? 'dots' : 'none',
        complexityMode: preferredApp === 'workshop' ? 'workshop' : preferredApp === 'architect' ? 'pro' : 'sketch',
        theme: 'light',
        zenModeEnabled: false,
        viewModeEnabled: false,
        roughBowing: preferredApp === 'sketch' ? 1.2 : 0,
        hachureGap: 5,
      },
    };
  } catch {
    return null;
  }
}

/**
 * Curated Community Public Library Catalog (Excalidraw Libraries + FigJam facilitation kits)
 * Every pack contains real vector elements ready to install into Personal/Workspace libraries.
 */
export const COMMUNITY_LIBRARY_CATALOG: CommunityLibraryPack[] = [
  {
    id: 'comm_wireframe_ui',
    name: 'Lo-Fi Browser & SaaS Wireframe Kit',
    author: 'Excalidraw Community',
    category: 'UI Wireframe',
    studioFit: 'sketch',
    downloadsLabel: '48.2k installs',
    description: 'Hand-drawn browser frame, sidebar nav, hero CTA card, and input fields for rapid UX sketching.',
    elements: [
      createExcalidrawElement({
        id: 'cw_win',
        type: 'rectangle',
        x: 0,
        y: 0,
        width: 340,
        height: 220,
        strokeColor: '#1e1e1e',
        backgroundColor: '#ffffff',
        fillStyle: 'solid',
        roughness: 1,
        roundness: true,
      }),
      createExcalidrawElement({
        id: 'cw_bar',
        type: 'rectangle',
        x: 0,
        y: 0,
        width: 340,
        height: 32,
        text: '• • •   app.velum.design',
        strokeColor: '#1e1e1e',
        backgroundColor: '#f1f5f9',
        fillStyle: 'hachure',
        roughness: 1,
        fontSize: 12,
        fontFamily: 1,
      }),
      createExcalidrawElement({
        id: 'cw_cta',
        type: 'rectangle',
        x: 24,
        y: 56,
        width: 140,
        height: 44,
        text: 'Primary CTA',
        strokeColor: '#4f46e5',
        backgroundColor: '#eef2ff',
        fillStyle: 'hachure',
        roughness: 1,
        roundness: true,
        fontFamily: 1,
      }),
      createExcalidrawElement({
        id: 'cw_card',
        type: 'rectangle',
        x: 24,
        y: 118,
        width: 292,
        height: 78,
        text: 'Feature Content Block',
        strokeColor: '#334155',
        backgroundColor: '#f8fafc',
        fillStyle: 'solid',
        roughness: 1,
        roundness: true,
        fontFamily: 1,
      }),
    ],
  },
  {
    id: 'comm_mobile_screens',
    name: 'Mobile iOS & Android Wireframes',
    author: 'Velum Design Ops',
    category: 'UI Wireframe',
    studioFit: 'sketch',
    downloadsLabel: '31.9k installs',
    description: 'Hand-drawn phone bezel, top status bar, card stack, and bottom tab bar for mobile user flows.',
    elements: [
      createExcalidrawElement({
        id: 'cm_phone',
        type: 'rectangle',
        x: 0,
        y: 0,
        width: 190,
        height: 340,
        strokeColor: '#1e1e1e',
        backgroundColor: '#ffffff',
        fillStyle: 'solid',
        roughness: 1,
        roundness: true,
        borderRadius: 24,
      }),
      createExcalidrawElement({
        id: 'cm_notch',
        type: 'rectangle',
        x: 62,
        y: 12,
        width: 66,
        height: 12,
        strokeColor: '#1e1e1e',
        backgroundColor: '#1e1e1e',
        fillStyle: 'solid',
        roughness: 0,
        roundness: true,
      }),
      createExcalidrawElement({
        id: 'cm_card1',
        type: 'rectangle',
        x: 18,
        y: 48,
        width: 154,
        height: 82,
        text: 'Hero Card',
        strokeColor: '#4f46e5',
        backgroundColor: '#eef2ff',
        fillStyle: 'hachure',
        roughness: 1,
        roundness: true,
        fontFamily: 1,
      }),
      createExcalidrawElement({
        id: 'cm_card2',
        type: 'rectangle',
        x: 18,
        y: 146,
        width: 154,
        height: 120,
        text: 'Feed / List Items',
        strokeColor: '#475569',
        backgroundColor: '#f8fafc',
        fillStyle: 'solid',
        roughness: 1,
        roundness: true,
        fontFamily: 1,
      }),
      createExcalidrawElement({
        id: 'cm_tabs',
        type: 'rectangle',
        x: 18,
        y: 286,
        width: 154,
        height: 34,
        text: 'Home  ·  Search  ·  Profile',
        strokeColor: '#334155',
        backgroundColor: '#f1f5f9',
        fillStyle: 'solid',
        roughness: 1,
        fontSize: 10,
        fontFamily: 1,
      }),
    ],
  },
  {
    id: 'comm_workshop_retro_pack',
    name: 'Workshop Retro & Dot-Vote Kit',
    author: 'FigJam Style Pack',
    category: 'Public',
    studioFit: 'workshop',
    downloadsLabel: '64.5k installs',
    description: 'Ready-to-drop 3-column Sprint Retro section with warm pastel stickies and action summary card.',
    elements: [
      createExcalidrawElement({
        id: 'wr_sec',
        type: 'frame',
        x: 0,
        y: 0,
        width: 440,
        height: 220,
        text: 'Sprint Retro · What Went Well',
        strokeColor: '#16a34a',
        backgroundColor: '#f0fdf4',
        fillStyle: 'solid',
        roughness: 0,
        fontFamily: 2,
      }),
      createExcalidrawElement({
        id: 'wr_s1',
        type: 'sticky',
        x: 24,
        y: 56,
        width: 184,
        height: 136,
        text: 'Zero-downtime rollout shipped on Friday',
        backgroundColor: '#FEF08A',
        strokeColor: '#EAB308',
        authorName: 'Maya',
        votes: 4,
      }),
      createExcalidrawElement({
        id: 'wr_s2',
        type: 'sticky',
        x: 228,
        y: 56,
        width: 184,
        height: 136,
        text: 'Design review cut QA cycles in half',
        backgroundColor: '#BBF7D0',
        strokeColor: '#22C55E',
        authorName: 'Devon',
        votes: 3,
      }),
    ],
  },
  {
    id: 'comm_workshop_matrix',
    name: '2×2 Impact vs. Effort Priority Matrix',
    author: 'Product Facilitation',
    category: 'Flowchart',
    studioFit: 'workshop',
    downloadsLabel: '52.1k installs',
    description: 'Clean quadrant grid for team prioritization: Quick Wins, Big Bets, Fill-ins, and Reconsider.',
    elements: [
      createExcalidrawElement({
        id: 'pm_q1',
        type: 'rectangle',
        x: 0,
        y: 0,
        width: 210,
        height: 150,
        text: 'Quick Wins\n(High Impact · Low Effort)',
        strokeColor: '#16a34a',
        backgroundColor: '#f0fdf4',
        fillStyle: 'solid',
        roughness: 0,
        fontFamily: 2,
      }),
      createExcalidrawElement({
        id: 'pm_q2',
        type: 'rectangle',
        x: 216,
        y: 0,
        width: 210,
        height: 150,
        text: 'Major Bets\n(High Impact · High Effort)',
        strokeColor: '#2563eb',
        backgroundColor: '#eff6ff',
        fillStyle: 'solid',
        roughness: 0,
        fontFamily: 2,
      }),
      createExcalidrawElement({
        id: 'pm_q3',
        type: 'rectangle',
        x: 0,
        y: 156,
        width: 210,
        height: 150,
        text: 'Fill-ins\n(Low Impact · Low Effort)',
        strokeColor: '#d97706',
        backgroundColor: '#fffbeb',
        fillStyle: 'solid',
        roughness: 0,
        fontFamily: 2,
      }),
      createExcalidrawElement({
        id: 'pm_q4',
        type: 'rectangle',
        x: 216,
        y: 156,
        width: 210,
        height: 150,
        text: 'Defer / Cut\n(Low Impact · High Effort)',
        strokeColor: '#e11d48',
        backgroundColor: '#fff1f2',
        fillStyle: 'solid',
        roughness: 0,
        fontFamily: 2,
      }),
    ],
  },
  {
    id: 'comm_sketch_callouts',
    name: 'Hand-Drawn Callouts & Decision Flow',
    author: 'Excalidraw Community',
    category: 'Flowchart',
    studioFit: 'sketch',
    downloadsLabel: '79.0k installs',
    description: 'Sketchy start pill, diamond decision gate, annotated branch, and outcome box.',
    elements: [
      createExcalidrawElement({
        id: 'sc_start',
        type: 'ellipse',
        x: 0,
        y: 44,
        width: 130,
        height: 70,
        text: 'User Trigger',
        strokeColor: '#4f46e5',
        backgroundColor: '#eef2ff',
        fillStyle: 'hachure',
        roughness: 2,
        fontFamily: 1,
      }),
      createExcalidrawElement({
        id: 'sc_dec',
        type: 'diamond',
        x: 186,
        y: 26,
        width: 134,
        height: 106,
        text: 'Eligible?',
        strokeColor: '#d97706',
        backgroundColor: '#fef3c7',
        fillStyle: 'hachure',
        roughness: 2,
        fontFamily: 1,
      }),
      createExcalidrawElement({
        id: 'sc_yes',
        type: 'rectangle',
        x: 374,
        y: 44,
        width: 136,
        height: 70,
        text: 'Ship Feature',
        strokeColor: '#16a34a',
        backgroundColor: '#dcfce7',
        fillStyle: 'hachure',
        roughness: 2,
        roundness: true,
        fontFamily: 1,
      }),
      createExcalidrawElement({
        id: 'sc_a1',
        type: 'arrow',
        x: 132,
        y: 79,
        width: 52,
        height: 1,
        points: [
          { x: 0, y: 0 },
          { x: 52, y: 0 },
        ],
        strokeColor: '#334155',
        roughness: 1,
      }),
      createExcalidrawElement({
        id: 'sc_a2',
        type: 'arrow',
        x: 322,
        y: 79,
        width: 50,
        height: 1,
        points: [
          { x: 0, y: 0 },
          { x: 50, y: 0 },
        ],
        strokeColor: '#16a34a',
        roughness: 1,
      }),
    ],
  },
  {
    id: 'comm_kpi_charts',
    name: 'Sketch KPI & Funnel Metrics Pack',
    author: 'Growth Diagrams',
    category: 'Public',
    studioFit: 'all',
    downloadsLabel: '28.4k installs',
    description: 'Hand-sketched KPI stat tiles and conversion funnel bars for product reviews and decks.',
    elements: [
      createExcalidrawElement({
        id: 'ck_1',
        type: 'rectangle',
        x: 0,
        y: 0,
        width: 148,
        height: 92,
        text: 'Activation\n68.4% (+9%)',
        strokeColor: '#2563eb',
        backgroundColor: '#eff6ff',
        fillStyle: 'solid',
        roughness: 1,
        roundness: true,
        fontFamily: 1,
      }),
      createExcalidrawElement({
        id: 'ck_2',
        type: 'rectangle',
        x: 164,
        y: 0,
        width: 148,
        height: 92,
        text: 'Weekly Teams\n1,420 active',
        strokeColor: '#16a34a',
        backgroundColor: '#f0fdf4',
        fillStyle: 'solid',
        roughness: 1,
        roundness: true,
        fontFamily: 1,
      }),
      createExcalidrawElement({
        id: 'ck_3',
        type: 'rectangle',
        x: 328,
        y: 0,
        width: 148,
        height: 92,
        text: 'NPS Score\n+64 (Q3)',
        strokeColor: '#9333ea',
        backgroundColor: '#faf5ff',
        fillStyle: 'solid',
        roughness: 1,
        roundness: true,
        fontFamily: 1,
      }),
    ],
  },
];

export function isCommunityPackInstalled(
  libraries: LibraryComponent[],
  packId: string
): boolean {
  return libraries.some((lib) => lib.id === packId);
}

export function installCommunityLibraryPack(
  libraries: LibraryComponent[],
  packId: string
): LibraryComponent[] {
  if (isCommunityPackInstalled(libraries, packId)) return libraries;
  const pack = COMMUNITY_LIBRARY_CATALOG.find((p) => p.id === packId);
  if (!pack) return libraries;
  const installed: LibraryComponent = {
    id: pack.id,
    name: pack.name,
    category: pack.category,
    elements: pack.elements,
  };
  return [installed, ...libraries];
}

export function removeCommunityLibraryPack(
  libraries: LibraryComponent[],
  packId: string
): LibraryComponent[] {
  return libraries.filter((lib) => lib.id !== packId);
}

export interface UniversalWorkspaceImportResult {
  scene: SceneDocument;
  formatLabel: string;
}

/**
 * Universally imports .excalidraw, .drawio, .xml, OpenAPI .yaml/.json, Terraform .tf,
 * Docker Compose, Kubernetes .yaml, SQL DDL .sql, Prisma .prisma, or Mermaid .mmd
 * directly into a ready-to-open Velum SceneDocument.
 */
export function importUniversalWorkspaceFile(
  rawInput: string | Uint8Array,
  fileName: string,
  folderId: string,
  preferredApp: SubAppId = 'sketch'
): UniversalWorkspaceImportResult | null {
  const lower = fileName.toLowerCase();
  const isBinaryInput = rawInput instanceof Uint8Array;
  const trimmed = isBinaryInput ? '' : rawInput.trim();
  if (!isBinaryInput && !trimmed) return null;
  if (isBinaryInput && rawInput.byteLength === 0) return null;

  // 0. Binary Miro (.rtb), Lucid (.lucid), or Jamboard (.jam) archive or explicit extension
  if (isBinaryInput || /\.(rtb|lucid|jam|csv)$/i.test(lower)) {
    try {
      const migrated = importAnyDeveloperFile(fileName, rawInput);
      if (migrated && migrated.elements.length > 0) {
        const appType: SubAppId =
          migrated.format === 'lucid' || migrated.format === 'drawio'
            ? 'architect'
            : migrated.format === 'miro' || migrated.format === 'jamboard'
            ? 'workshop'
            : preferredApp;
        const formatLabel =
          migrated.format === 'miro'
            ? 'Miro Board'
            : migrated.format === 'lucid'
            ? 'Lucidchart / Lucidspark'
            : migrated.format === 'jamboard'
            ? 'Google Jamboard'
            : migrated.format.toUpperCase();
        const scene: SceneDocument = {
          id: `scene_imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: migrated.title || fileName.replace(/\.[^/.]+$/, ''),
          appType,
          folderId,
          tags: ['Imported', formatLabel],
          updatedAt: 'Just now',
          isFavorite: false,
          author: 'You',
          collaboratorsCount: 1,
          elements: migrated.elements,
          comments: [],
          appState: {
            viewBackgroundColor: '#FFFFFF',
            zoom: 1,
            scrollX: 60,
            scrollY: 60,
            gridSize: 20,
            gridStyle: appType === 'workshop' || appType === 'architect' ? 'dots' : 'none',
            complexityMode: appType === 'architect' ? 'pro' : appType === 'workshop' ? 'workshop' : 'sketch',
            theme: 'light',
            zenModeEnabled: false,
            viewModeEnabled: false,
            roughBowing: appType === 'sketch' ? 1.2 : 0,
            hachureGap: 5,
          },
        };
        return { scene, formatLabel };
      }
    } catch {
      if (isBinaryInput) return null;
    }
  }

  // 1. Check OpenAPI / Terraform / Docker Compose / Kubernetes / Architect DSL first
  const looksLikeOpenApiJson =
    lower.endsWith('.json') && /"(openapi|swagger)"\s*:/.test(trimmed);
  const looksLikeInfra =
    looksLikeOpenApiJson ||
    /\.(tf|hcl|ya?ml|dsl)$/i.test(lower);

  if (looksLikeInfra) {
    const infraRes = importInfraFileToDsl(fileName, trimmed);
    if (infraRes.dslCode) {
      const compiled = compileArchitectDslToElements(infraRes.dslCode);
      if (compiled.elements.length > 0) {
        const cleanTitle =
          fileName
            .replace(/\.(tf|hcl|ya?ml|json|dsl)$/i, '')
            .replace(/[_-]+/g, ' ')
            .trim() || 'Imported Architecture';
        const formatLabel =
          infraRes.format === 'openapi'
            ? 'OpenAPI Spec'
            : infraRes.format === 'terraform'
            ? 'Terraform HCL'
            : infraRes.format === 'docker-compose'
            ? 'Docker Compose'
            : infraRes.format === 'kubernetes'
            ? 'Kubernetes Manifest'
            : 'Architecture DSL';
        const scene: SceneDocument = {
          id: `scene_imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: cleanTitle,
          appType: 'architect',
          folderId,
          tags: ['Imported', 'Architect', formatLabel],
          updatedAt: 'Just now',
          isFavorite: false,
          author: 'You',
          collaboratorsCount: 1,
          elements: compiled.elements,
          comments: [],
          architectDslCode: infraRes.dslCode,
          appState: {
            viewBackgroundColor: '#FFFFFF',
            zoom: 1,
            scrollX: 60,
            scrollY: 60,
            gridSize: 20,
            gridStyle: 'dots',
            complexityMode: 'pro',
            theme: 'light',
            zenModeEnabled: false,
            viewModeEnabled: false,
            roughBowing: 0,
            hachureGap: 5,
          },
        };
        return { scene, formatLabel };
      }
    }
  }

  // 2. Excalidraw / Velum JSON (and Miro/Lucid/Jamboard JSON exports)
  if (lower.endsWith('.excalidraw') || lower.endsWith('.json')) {
    try {
      const special = importAnyDeveloperFile(fileName, trimmed);
      if (special.format === 'miro' || special.format === 'lucid' || special.format === 'jamboard') {
        const appType: SubAppId = special.format === 'lucid' ? 'architect' : 'workshop';
        const formatLabel =
          special.format === 'miro'
            ? 'Miro Board'
            : special.format === 'lucid'
            ? 'Lucidchart / Lucidspark'
            : 'Google Jamboard';
        return {
          scene: {
            id: `scene_imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title: special.title,
            appType,
            folderId,
            tags: ['Imported', formatLabel],
            updatedAt: 'Just now',
            isFavorite: false,
            author: 'You',
            collaboratorsCount: 1,
            elements: special.elements,
            comments: [],
            appState: {
              viewBackgroundColor: '#FFFFFF',
              zoom: 1,
              scrollX: 60,
              scrollY: 60,
              gridSize: 20,
              gridStyle: 'dots',
              complexityMode: appType === 'architect' ? 'pro' : 'workshop',
              theme: 'light',
              zenModeEnabled: false,
              viewModeEnabled: false,
              roughBowing: 0,
              hachureGap: 5,
            },
          },
          formatLabel,
        };
      }
    } catch {
      // fall through to standard Excalidraw/Velum JSON
    }
    const jsonScene = parseImportedSceneJSON(trimmed, fileName, folderId, preferredApp);
    if (jsonScene) {
      return { scene: jsonScene, formatLabel: 'Excalidraw JSON' };
    }
  }

  // 3. Draw.io (.drawio / .xml), SQL DDL (.sql), Prisma (.prisma), Mermaid (.mmd)
  try {
    const devImport = importAnyDeveloperFile(fileName, trimmed);
    if (devImport && devImport.elements.length > 0) {
      const appType: SubAppId =
        devImport.format === 'sql' || devImport.format === 'prisma' || devImport.format === 'drawio'
          ? 'architect'
          : preferredApp;
      const formatLabel =
        devImport.format === 'drawio'
          ? 'Draw.io XML'
          : devImport.format === 'sql'
          ? 'SQL DDL'
          : devImport.format === 'prisma'
          ? 'Prisma Schema'
          : 'Mermaid Diagram';
      const cleanTitle =
        fileName
          .replace(/\.(drawio|xml|sql|prisma|mmd|mermaid|txt)$/i, '')
          .replace(/[_-]+/g, ' ')
          .trim() || 'Imported Diagram';

      const scene: SceneDocument = {
        id: `scene_imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle,
        appType,
        folderId,
        tags: ['Imported', formatLabel],
        updatedAt: 'Just now',
        isFavorite: false,
        author: 'You',
        collaboratorsCount: 1,
        elements: devImport.elements,
        comments: [],
        appState: {
          viewBackgroundColor: '#FFFFFF',
          zoom: 1,
          scrollX: 60,
          scrollY: 60,
          gridSize: 20,
          gridStyle: appType === 'architect' ? 'dots' : 'none',
          complexityMode: appType === 'architect' ? 'pro' : appType === 'workshop' ? 'workshop' : 'sketch',
          theme: 'light',
          zenModeEnabled: false,
          viewModeEnabled: false,
          roughBowing: appType === 'sketch' ? 1.2 : 0,
          hachureGap: 5,
        },
      };
      return { scene, formatLabel };
    }
  } catch {
    // Fall through to generic JSON fallback
  }

  // 4. Fallback JSON parse if extension was omitted
  const fallbackJson = parseImportedSceneJSON(trimmed, fileName, folderId, preferredApp);
  if (fallbackJson) {
    return { scene: fallbackJson, formatLabel: 'JSON Scene' };
  }

  return null;
}

export interface WorkspaceInsightsSummary {
  activeBoards: number;
  boardsWithOpenComments: number;
  openCommentsCount: number;
  sharedLiveBoards: number;
  totalElements: number;
}

export function computeWorkspaceInsights(scenes: SceneDocument[]): WorkspaceInsightsSummary {
  const active = scenes.filter((s) => !s.isTrashed && !s.isArchived);
  let boardsWithOpenComments = 0;
  let openCommentsCount = 0;
  let sharedLiveBoards = 0;
  let totalElements = 0;

  for (const s of active) {
    const unresolved = (s.comments || []).filter((c) => !c.resolved).length;
    if (unresolved > 0) {
      boardsWithOpenComments += 1;
      openCommentsCount += unresolved;
    }
    if (Boolean(s.shareId) || Boolean(s.shareLinkToken) || (s.shareMode && s.shareMode !== 'private')) {
      sharedLiveBoards += 1;
    }
    totalElements += (s.elements || []).filter((e) => !e.isDeleted).length;
  }

  return {
    activeBoards: active.length,
    boardsWithOpenComments,
    openCommentsCount,
    sharedLiveBoards,
    totalElements,
  };
}

/**
 * Serializes a selected subset of boards into a portable .velum.json bundle.
 */
export function serializeSelectedScenesBundle(
  scenes: SceneDocument[],
  selectedIds: Set<string>
): string {
  const subset = scenes.filter((s) => selectedIds.has(s.id));
  return JSON.stringify(
    {
      format: 'velum-workspace-bundle',
      version: 2,
      exportedAt: new Date().toISOString(),
      boardCount: subset.length,
      scenes: subset,
    },
    null,
    2
  );
}
