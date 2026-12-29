import { SubAppId } from '../types/excalidraw';

export type SuiteAppView =
  | 'home'
  | 'product-sketch'
  | 'product-workshop'
  | 'product-architect'
  | 'product-plan'
  | 'product-frame'
  | 'product-flow'
  | 'product-atlas'
  | 'product-deck'
  | 'pricing'
  | 'roadmap'
  | 'workspace'
  | 'editor'
  | 'deck-live'
  | 'review-room'
  | 'embed'
  | 'app-home'
  | 'app-files'
  | 'app-projects'
  | 'app-project-detail'
  | 'app-folder-detail'
  | 'app-file-editor'
  | 'app-ai'
  | 'app-templates'
  | 'app-library'
  | 'app-styles'
  | 'app-integrations'
  | 'app-settings'
  | 'app-schema'
  | 'app-deck'
  | 'schema-page';

export type WorkspaceProductLens = 'all' | SubAppId;
export type FileEditorRouteMode = 'split' | 'document' | 'canvas';
export type SettingsRouteTab = 'workspace' | 'ai' | 'account';

export interface ResolvedSuiteRoute {
  view: SuiteAppView;
  workspaceLens: WorkspaceProductLens;
  subApp?: SubAppId;
  sceneId?: string;
  resourceId?: string;
  editorMode?: FileEditorRouteMode;
  settingsTab?: SettingsRouteTab;
  hash?: string;
  isFallback?: boolean;
}

const VALID_SUB_APPS: readonly SubAppId[] = [
  'sketch',
  'workshop',
  'architect',
  'plan',
  'frame',
  'flow',
  'atlas',
  'deck',
];

export function isValidSubApp(value: string | null | undefined): value is SubAppId {
  return typeof value === 'string' && (VALID_SUB_APPS as readonly string[]).includes(value);
}

export function normalizeAppAlias(value: string | null | undefined): SubAppId | undefined {
  if (!value) return undefined;
  const lower = value.toLowerCase();
  if (lower === 'trace' || lower === 'sketch') return 'sketch';
  if (lower === 'huddle' || lower === 'workshop') return 'workshop';
  if (lower === 'schema' || lower === 'architect') return 'architect';
  if (lower === 'plan') return 'plan';
  if (lower === 'frame') return 'frame';
  if (lower === 'flow') return 'flow';
  if (lower === 'atlas') return 'atlas';
  if (lower === 'deck') return 'deck';
  return undefined;
}

export function productViewToSubApp(view: SuiteAppView): SubAppId | null {
  switch (view) {
    case 'product-sketch':
      return 'sketch';
    case 'product-workshop':
      return 'workshop';
    case 'product-architect':
      return 'architect';
    case 'product-plan':
      return 'plan';
    case 'product-frame':
      return 'frame';
    case 'product-flow':
      return 'flow';
    case 'product-atlas':
      return 'atlas';
    case 'product-deck':
      return 'deck';
    default:
      return null;
  }
}

export function subAppToProductView(app: SubAppId): SuiteAppView {
  switch (app) {
    case 'sketch':
      return 'product-sketch';
    case 'workshop':
      return 'product-workshop';
    case 'architect':
      return 'product-architect';
    case 'plan':
      return 'product-plan';
    case 'frame':
      return 'product-frame';
    case 'flow':
      return 'product-flow';
    case 'atlas':
      return 'product-atlas';
    case 'deck':
      return 'product-deck';
  }
}

export function isProductLandingView(view: SuiteAppView): boolean {
  return productViewToSubApp(view) !== null;
}

export function isAppWorkspaceView(view: SuiteAppView): boolean {
  return (
    view === 'app-home' ||
    view === 'app-files' ||
    view === 'app-projects' ||
    view === 'app-project-detail' ||
    view === 'app-folder-detail' ||
    view === 'app-file-editor' ||
    view === 'app-ai' ||
    view === 'app-templates' ||
    view === 'app-library' ||
    view === 'app-styles' ||
    view === 'app-integrations' ||
    view === 'app-settings' ||
    view === 'app-schema' ||
    view === 'app-deck'
  );
}

export function resolveRouteFromLocation(
  pathname: string,
  search: string,
  hash: string,
  offlineHashPrefix = '#calque-board='
): ResolvedSuiteRoute {
  const rawTrimmed = (pathname || '/').replace(/\/+$/, '') || '/';
  const cleanPath = rawTrimmed.toLowerCase();
  const params = new URLSearchParams(search || '');
  const viewParam = params.get('view');
  const appParam = params.get('app');
  const sceneParam = params.get('scene')?.trim() || undefined;
  const validAppParam = normalizeAppAlias(appParam);
  const isOfflineHash = Boolean(
    hash &&
      (hash.startsWith(offlineHashPrefix) ||
        hash.startsWith('#velum-board=') ||
        hash.startsWith('#calque-board='))
  );
  const cleanHash = hash && hash.startsWith('#') && !isOfflineHash ? hash : undefined;

  const withEditorMeta = (base: ResolvedSuiteRoute): ResolvedSuiteRoute =>
    sceneParam ? { ...base, sceneId: sceneParam } : base;

  const withHashMeta = (base: ResolvedSuiteRoute, overrideHash?: string): ResolvedSuiteRoute => {
    const h = overrideHash || cleanHash;
    return h ? { ...base, hash: h } : base;
  };

  // Preserve direct offline share links, public shares, and autostart test links
  if (
    isOfflineHash ||
    Boolean(params.get('share')) ||
    params.get('autostart') === '1'
  ) {
    const firstSeg = cleanPath.replace(/^\/+/, '').split('/')[0] || '';
    const pathSubApp = normalizeAppAlias(firstSeg);
    const resolvedSubApp = validAppParam || pathSubApp;
    return withEditorMeta({
      view: 'editor',
      workspaceLens: resolvedSubApp || 'all',
      subApp: resolvedSubApp,
    });
  }

  // Dedicated multi-page /app/* workspace routes
  if (cleanPath === '/app/home') {
    return withHashMeta({ view: 'app-home', workspaceLens: validAppParam || 'all', subApp: validAppParam });
  }
  if (cleanPath === '/app/files') {
    return withHashMeta({ view: 'app-files', workspaceLens: validAppParam || 'all', subApp: validAppParam });
  }
  if (cleanPath.startsWith('/app/files/')) {
    const rest = rawTrimmed.slice('/app/files/'.length);
    const parts = rest.split('/').filter(Boolean);
    if (parts.length >= 1) {
      const fileId = decodeURIComponent(parts[0]);
      const subSeg = parts[1]?.toLowerCase();
      const editorMode: FileEditorRouteMode =
        subSeg === 'document' ? 'document' : subSeg === 'canvas' ? 'canvas' : 'split';
      return withHashMeta({
        view: 'app-file-editor',
        workspaceLens: validAppParam || 'architect',
        subApp: validAppParam,
        sceneId: fileId,
        resourceId: fileId,
        editorMode,
      });
    }
  }
  if (cleanPath === '/app/projects') {
    return withHashMeta({ view: 'app-projects', workspaceLens: 'all' });
  }
  if (cleanPath.startsWith('/app/projects/')) {
    const projectId = decodeURIComponent(rawTrimmed.slice('/app/projects/'.length).split('/')[0] || '');
    if (projectId) {
      return withHashMeta({
        view: 'app-project-detail',
        workspaceLens: 'all',
        resourceId: projectId,
      });
    }
  }
  if (cleanPath.startsWith('/app/folders/')) {
    const folderId = decodeURIComponent(rawTrimmed.slice('/app/folders/'.length).split('/')[0] || '');
    if (folderId) {
      return withHashMeta({
        view: 'app-folder-detail',
        workspaceLens: 'all',
        resourceId: folderId,
      });
    }
  }
  if (cleanPath === '/app/ai') {
    return withHashMeta({ view: 'app-ai', workspaceLens: 'all' });
  }
  if (cleanPath === '/app/templates') {
    return withHashMeta({ view: 'app-templates', workspaceLens: 'all' });
  }
  if (cleanPath === '/app/library') {
    return withHashMeta({ view: 'app-library', workspaceLens: 'all' });
  }
  if (cleanPath === '/app/styles') {
    return withHashMeta({ view: 'app-styles', workspaceLens: 'all' });
  }
  if (cleanPath === '/app/integrations') {
    return withHashMeta({ view: 'app-integrations', workspaceLens: 'all' });
  }
  if (cleanPath === '/app/deck' || cleanPath.startsWith('/app/deck/')) {
    const rest = rawTrimmed.slice('/app/deck'.length).replace(/^\/+/, '');
    const parts = rest.split('/').filter(Boolean);
    const sub = (parts[0] || 'files').toLowerCase();

    if (sub === 'files' && parts[1]) {
      const fileId = decodeURIComponent(parts[1]);
      return withHashMeta({
        view: 'editor',
        workspaceLens: 'deck',
        subApp: 'deck',
        sceneId: fileId,
        resourceId: fileId,
      });
    }

    const validTab = ['files', 'templates', 'rooms', 'archive'].includes(sub)
      ? sub
      : 'files';
    return withHashMeta({
      view: 'app-deck',
      workspaceLens: 'deck',
      subApp: 'deck',
      resourceId: validTab,
    });
  }
  if (cleanPath === '/app/schema' || cleanPath.startsWith('/app/schema/')) {
    const rest = rawTrimmed.slice('/app/schema'.length).replace(/^\/+/, '');
    const parts = rest.split('/').filter(Boolean);
    const sub = (parts[0] || 'files').toLowerCase();

    // Native Schema file editor routes: /app/schema/files/:id(/document|/canvas)
    if (sub === 'files' && parts[1]) {
      const fileId = decodeURIComponent(parts[1]);
      const modeSeg = parts[2]?.toLowerCase();
      const editorMode: FileEditorRouteMode =
        modeSeg === 'document' ? 'document' : modeSeg === 'canvas' ? 'canvas' : 'split';
      return withHashMeta({
        view: 'editor',
        workspaceLens: 'architect',
        subApp: 'architect',
        sceneId: fileId,
        resourceId: fileId,
        editorMode,
      });
    }

    const validTab = [
      'files',
      'models',
      'presets',
      'ai-preset',
      'styles',
      'eraserbot',
      'mcp',
      'datasources',
      'governance',
    ].includes(sub)
      ? sub === 'ai-preset'
        ? 'presets'
        : sub
      : 'files';
    return withHashMeta({
      view: 'app-schema',
      workspaceLens: 'architect',
      subApp: 'architect',
      resourceId: validTab,
    });
  }
  if (cleanPath === '/app/settings' || cleanPath.startsWith('/app/settings/')) {
    const sub = cleanPath.slice('/app/settings'.length).replace(/^\/+/, '').split('/')[0];
    const settingsTab: SettingsRouteTab =
      sub === 'ai' ? 'ai' : sub === 'account' ? 'account' : 'workspace';
    return withHashMeta({
      view: 'app-settings',
      workspaceLens: 'all',
      settingsTab,
    });
  }

  // Schema Product, Solutions, Agents & MCP dedicated routes (/schema/product/*, /schema/solutions/*, /schema/agent-integrations, /schema/mcp-catalog, /schema/docs/mcp)
  if (
    cleanPath.startsWith('/schema/product/') ||
    cleanPath.startsWith('/schema/solutions/') ||
    cleanPath === '/schema/agent-integrations' ||
    cleanPath === '/schema/mcp-catalog' ||
    cleanPath === '/schema/docs/mcp'
  ) {
    const slug = cleanPath.slice('/schema/'.length).replace(/\/+$/, '');
    return withHashMeta({
      view: 'schema-page',
      workspaceLens: 'architect',
      subApp: 'architect',
      resourceId: slug,
    });
  }

  // Dedicated landing page routes for all 8 Calque flagship apps
  const landingPathApp = normalizeAppAlias(cleanPath.slice(1));
  if (landingPathApp && !cleanPath.slice(1).includes('/')) {
    return withHashMeta({
      view: subAppToProductView(landingPathApp),
      workspaceLens: landingPathApp,
      subApp: landingPathApp,
    });
  }

  if (
    cleanPath === '/workspace' ||
    cleanPath === '/app/workspace' ||
    cleanPath === '/dashboard' ||
    cleanPath === '/boards' ||
    cleanPath === '/files'
  ) {
    return withHashMeta({
      view: 'workspace',
      workspaceLens: validAppParam || 'all',
      subApp: validAppParam,
    });
  }
  if (cleanPath === '/pricing') {
    return withHashMeta({ view: 'pricing', workspaceLens: 'all' });
  }
  if (cleanPath === '/security') {
    return withHashMeta({ view: 'pricing', workspaceLens: 'all' }, '#security');
  }
  if (cleanPath === '/roadmap' || cleanPath === '/releases' || cleanPath === '/changelog') {
    return withHashMeta({ view: 'roadmap', workspaceLens: 'all' });
  }
  if (cleanPath === '/app') {
    return withEditorMeta({
      view: 'editor',
      workspaceLens: validAppParam || 'all',
      subApp: validAppParam,
    });
  }
  if (cleanPath.startsWith('/deck-live/')) {
    const id = rawTrimmed.slice('/deck-live/'.length).split('/')[0];
    if (id) {
      return withHashMeta({
        view: 'deck-live',
        workspaceLens: 'deck',
        subApp: 'deck',
        resourceId: id,
      });
    }
  }
  if (cleanPath.startsWith('/room/')) {
    const id = rawTrimmed.slice('/room/'.length).split('/')[0];
    if (id) {
      return withHashMeta({
        view: 'review-room',
        workspaceLens: 'deck',
        subApp: 'deck',
        resourceId: id,
      });
    }
  }
  if (cleanPath.startsWith('/embed/')) {
    const id = rawTrimmed.slice('/embed/'.length).split('/')[0];
    if (id) {
      return withHashMeta({
        view: 'embed',
        workspaceLens: 'all',
        sceneId: id,
      });
    }
  }
  if (cleanPath.startsWith('/app/')) {
    const slug = cleanPath.slice('/app/'.length);
    const editorApp = normalizeAppAlias(slug);
    if (editorApp) {
      return withEditorMeta({
        view: 'editor',
        workspaceLens: editorApp,
        subApp: editorApp,
      });
    }
  }

  // Backward-compatible query params on root path
  if (viewParam === 'editor') {
    return withEditorMeta({ view: 'editor', workspaceLens: validAppParam || 'all', subApp: validAppParam });
  }
  if (viewParam === 'workspace') {
    return withHashMeta({ view: 'workspace', workspaceLens: validAppParam || 'all', subApp: validAppParam });
  }
  const viewApp = normalizeAppAlias(viewParam);
  if (viewApp) {
    return withHashMeta({
      view: subAppToProductView(viewApp),
      workspaceLens: viewApp,
      subApp: viewApp,
    });
  }
  if (viewParam === 'pricing') {
    return withHashMeta({ view: 'pricing', workspaceLens: 'all' });
  }
  if (viewParam === 'roadmap' || viewParam === 'releases') {
    return withHashMeta({ view: 'roadmap', workspaceLens: 'all' });
  }
  if (viewParam === 'home') {
    return withHashMeta({ view: 'home', workspaceLens: 'all' });
  }
  if (validAppParam) {
    return withEditorMeta({ view: 'editor', workspaceLens: validAppParam, subApp: validAppParam });
  }

  if (cleanPath === '/' || cleanPath === '/home') {
    return withHashMeta({ view: 'home', workspaceLens: 'all' });
  }

  // Unknown path safely resolves to Home and marks isFallback so the SPA can canonicalize URL
  return { view: 'home', workspaceLens: 'all', isFallback: true };
}

export function buildUrlForRoute(
  view: SuiteAppView,
  options?: {
    workspaceLens?: WorkspaceProductLens;
    subApp?: SubAppId;
    sceneId?: string;
    resourceId?: string;
    editorMode?: FileEditorRouteMode;
    settingsTab?: SettingsRouteTab;
    hash?: string;
  }
): string {
  const hashSuffix = options?.hash
    ? options.hash.startsWith('#')
      ? options.hash
      : `#${options.hash}`
    : '';

  switch (view) {
    case 'home':
      return `/${hashSuffix}`;
    case 'product-sketch':
      return `/sketch${hashSuffix}`;
    case 'product-workshop':
      return `/workshop${hashSuffix}`;
    case 'product-architect':
      return `/architect${hashSuffix}`;
    case 'product-plan':
      return `/plan${hashSuffix}`;
    case 'product-frame':
      return `/frame${hashSuffix}`;
    case 'product-flow':
      return `/flow${hashSuffix}`;
    case 'product-atlas':
      return `/atlas${hashSuffix}`;
    case 'product-deck':
      return `/deck${hashSuffix}`;
    case 'pricing':
      return `/pricing${hashSuffix}`;
    case 'roadmap':
      return `/roadmap${hashSuffix}`;
    case 'workspace': {
      const lens = options?.workspaceLens;
      return `${lens && lens !== 'all' ? `/workspace?app=${lens}` : '/workspace'}${hashSuffix}`;
    }
    case 'editor': {
      const app = options?.subApp || 'sketch';
      if (app === 'deck' && options?.sceneId) {
        return `/app/deck/files/${encodeURIComponent(options.sceneId)}${hashSuffix}`;
      }
      if (app === 'architect' && options?.sceneId) {
        const suffix =
          options.editorMode === 'document'
            ? '/document'
            : options.editorMode === 'canvas'
              ? '/canvas'
              : '';
        return `/app/schema/files/${encodeURIComponent(options.sceneId)}${suffix}${hashSuffix}`;
      }
      const sceneQuery = options?.sceneId
        ? `?scene=${encodeURIComponent(options.sceneId)}`
        : '';
      return `/app/${app}${sceneQuery}`;
    }
    case 'deck-live': {
      const id = options?.resourceId || 'live';
      return `/deck-live/${encodeURIComponent(id)}${hashSuffix}`;
    }
    case 'review-room': {
      const id = options?.resourceId || 'room';
      return `/room/${encodeURIComponent(id)}${hashSuffix}`;
    }
    case 'embed': {
      const id = options?.sceneId || options?.resourceId || 'scene';
      return `/embed/${encodeURIComponent(id)}${hashSuffix}`;
    }
    case 'app-home':
      return `/app/home${hashSuffix}`;
    case 'app-files':
      return `/app/files${hashSuffix}`;
    case 'app-projects':
      return `/app/projects${hashSuffix}`;
    case 'app-project-detail': {
      const pid = options?.resourceId || 'default';
      return `/app/projects/${encodeURIComponent(pid)}${hashSuffix}`;
    }
    case 'app-folder-detail': {
      const fid = options?.resourceId || 'root';
      return `/app/folders/${encodeURIComponent(fid)}${hashSuffix}`;
    }
    case 'app-file-editor': {
      const fid = options?.sceneId || options?.resourceId || 'scene_cloud_arch';
      const suffix =
        options?.editorMode === 'document'
          ? '/document'
          : options?.editorMode === 'canvas'
          ? '/canvas'
          : '';
      return `/app/files/${encodeURIComponent(fid)}${suffix}${hashSuffix}`;
    }
    case 'app-ai':
      return `/app/ai${hashSuffix}`;
    case 'app-templates':
      return `/app/templates${hashSuffix}`;
    case 'app-library':
      return `/app/library${hashSuffix}`;
    case 'app-styles':
      return `/app/styles${hashSuffix}`;
    case 'app-integrations':
      return `/app/integrations${hashSuffix}`;
    case 'app-deck': {
      const tab = options?.resourceId;
      const suffix = tab && tab !== 'files' ? `/${encodeURIComponent(tab)}` : '';
      return `/app/deck${suffix}${hashSuffix}`;
    }
    case 'app-schema': {
      const tab = options?.resourceId;
      const suffix = tab && tab !== 'files' ? `/${encodeURIComponent(tab)}` : '';
      return `/app/schema${suffix}${hashSuffix}`;
    }
    case 'schema-page': {
      const slug = (options?.resourceId || 'product/ai-diagrams').replace(/^\/+/, '');
      return `/schema/${slug}${hashSuffix}`;
    }
    case 'app-settings': {
      const tab = options?.settingsTab;
      if (tab === 'ai') return `/app/settings/ai${hashSuffix}`;
      if (tab === 'account') return `/app/settings/account${hashSuffix}`;
      if (tab === 'workspace') return `/app/settings/workspace${hashSuffix}`;
      return `/app/settings${hashSuffix}`;
    }
    default:
      return '/';
  }
}
