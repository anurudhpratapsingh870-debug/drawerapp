export const CALQUE_CONTRACT_VERSION = '1.0.0' as const;

export type CalqueAppId =
  | 'hq'
  | 'schema'
  | 'deck'
  | 'frame'
  | 'flow'
  | 'plan'
  | 'atlas'
  | 'sketch'
  | 'workshop';

export type CalqueCapability =
  | 'canvas'
  | 'documents'
  | 'dsl'
  | 'governance'
  | 'presentations'
  | 'wireframes'
  | 'workflows'
  | 'planning'
  | 'knowledge'
  | 'whiteboard'
  | 'mcp';

export interface CalqueAppManifest {
  id: CalqueAppId;
  name: string;
  tagline: string;
  basePath: string;
  defaultPort: number;
  restBasePath: string;
  mcpEndpoint: string | null;
  capabilities: readonly CalqueCapability[];
  standalonePackage: string;
  extractionStage: 'standalone' | 'ready-next' | 'coupled-canvas';
}

export const CALQUE_APP_MANIFESTS: Readonly<Record<CalqueAppId, CalqueAppManifest>> = {
  hq: {
    id: 'hq',
    name: 'Calque HQ',
    tagline: 'Unified workspace hub, SSO, catalog, and cross-app search.',
    basePath: '/app/home',
    defaultPort: 3100,
    restBasePath: '/api/hq',
    mcpEndpoint: '/api/mcp',
    capabilities: ['documents', 'planning', 'mcp'],
    standalonePackage: 'apps/hq',
    extractionStage: 'standalone',
  },
  schema: {
    id: 'schema',
    name: 'Calque Schema',
    tagline: 'Diagram-as-code, technical RFC docs, governance CMDB, and PR monitors.',
    basePath: '/app/schema',
    defaultPort: 3101,
    restBasePath: '/api/schema',
    mcpEndpoint: '/api/mcp',
    capabilities: ['canvas', 'documents', 'dsl', 'governance', 'mcp'],
    standalonePackage: 'apps/schema',
    extractionStage: 'standalone',
  },
  deck: {
    id: 'deck',
    name: 'Calque Deck',
    tagline: 'Interactive presentations with live embedded architecture diagrams.',
    basePath: '/app/deck',
    defaultPort: 3102,
    restBasePath: '/api/deck',
    mcpEndpoint: '/api/mcp',
    capabilities: ['presentations', 'mcp'],
    standalonePackage: 'apps/deck',
    extractionStage: 'standalone',
  },
  frame: {
    id: 'frame',
    name: 'Calque Frame',
    tagline: 'UI wireframing and interactive product prototyping studio.',
    basePath: '/app/frame',
    defaultPort: 3103,
    restBasePath: '/api/frame',
    mcpEndpoint: '/api/mcp',
    capabilities: ['wireframes', 'mcp'],
    standalonePackage: 'apps/frame',
    extractionStage: 'standalone',
  },
  flow: {
    id: 'flow',
    name: 'Calque Flow',
    tagline: 'Process maps, SOPs, and operational automation flows.',
    basePath: '/app/flow',
    defaultPort: 3104,
    restBasePath: '/api/flow',
    mcpEndpoint: '/api/mcp',
    capabilities: ['workflows', 'mcp'],
    standalonePackage: 'apps/flow',
    extractionStage: 'standalone',
  },
  plan: {
    id: 'plan',
    name: 'Calque Plan',
    tagline: 'Roadmaps, tasks, specs, and cross-app delivery boards.',
    basePath: '/app/plan',
    defaultPort: 3105,
    restBasePath: '/api/plan',
    mcpEndpoint: '/api/mcp',
    capabilities: ['planning', 'documents', 'mcp'],
    standalonePackage: 'apps/plan',
    extractionStage: 'standalone',
  },
  atlas: {
    id: 'atlas',
    name: 'Calque Atlas',
    tagline: 'Connected knowledge base and engineering wiki.',
    basePath: '/app/atlas',
    defaultPort: 3106,
    restBasePath: '/api/atlas',
    mcpEndpoint: '/api/mcp',
    capabilities: ['knowledge', 'documents', 'mcp'],
    standalonePackage: 'apps/atlas',
    extractionStage: 'standalone',
  },
  sketch: {
    id: 'sketch',
    name: 'Calque Sketch',
    tagline: 'Freehand drawing and visual ideation canvas.',
    basePath: '/app/sketch',
    defaultPort: 3107,
    restBasePath: '/api/sketch',
    mcpEndpoint: '/api/mcp',
    capabilities: ['canvas', 'whiteboard', 'mcp'],
    standalonePackage: 'apps/sketch',
    extractionStage: 'standalone',
  },
  workshop: {
    id: 'workshop',
    name: 'Calque Workshop',
    tagline: 'Collaborative workshops, retros, and live facilitation boards.',
    basePath: '/app/workshop',
    defaultPort: 3108,
    restBasePath: '/api/workshop',
    mcpEndpoint: '/api/mcp',
    capabilities: ['canvas', 'whiteboard', 'mcp'],
    standalonePackage: 'apps/workshop',
    extractionStage: 'standalone',
  },
} as const;

export const CALQUE_REST_ROUTES = {
  health: '/api/health',
  guestAuth: '/api/auth/guest',
  mcp: '/api/mcp',
  githubWebhook: '/api/webhooks/github',
  suiteApps: '/api/suite/apps',
  appItems: (appId: CalqueAppId) => `/api/${appId}/items`,
  appItemById: (appId: CalqueAppId, id: string) => `/api/${appId}/items/${encodeURIComponent(id)}`,
  appLinks: (appId: CalqueAppId) => `/api/${appId}/links`,
  appLinkById: (appId: CalqueAppId, id: string) => `/api/${appId}/links/${encodeURIComponent(id)}`,
  appEmbed: (appId: CalqueAppId, id: string) => `/api/${appId}/embed/${encodeURIComponent(id)}`,
  schema: {
    monitors: '/api/schema/monitors',
    monitorById: (id: string) => `/api/schema/monitors/${encodeURIComponent(id)}`,
    tokens: '/api/schema/tokens',
    tokenById: (id: string) => `/api/schema/tokens/${encodeURIComponent(id)}`,
    governance: '/api/schema/governance',
    importModels: '/api/schema/models/import',
    importPreview: '/api/schema/import/preview',
  },
} as const;

export type CalqueAuthScope = 'read' | 'read-write' | 'admin';

export interface CalqueSessionClaims {
  sub: string;
  scope: CalqueAuthScope;
  iss: 'calque-suite';
  exp: number;
}

export interface CalqueAppItemRecord {
  id: string;
  appId: CalqueAppId;
  itemType: string;
  title: string;
  summary: string;
  status: string;
  tags: string[];
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CalqueCrossAppLinkRecord {
  id: string;
  sourceAppId: CalqueAppId;
  sourceItemId: string;
  targetAppId: CalqueAppId;
  targetItemId: string;
  relation: 'embeds' | 'references' | 'depends_on' | 'documents' | 'presents' | 'tracks';
  label?: string;
  createdAt: string;
}

export interface CalqueFederatedSearchResult {
  appId: CalqueAppId;
  ok: boolean;
  error?: string;
  items: CalqueAppItemRecord[];
}

export type SchemaImportFormat =
  | 'sql'
  | 'prisma'
  | 'terraform'
  | 'openapi'
  | 'csv'
  | 'json'
  | 'yaml';

export interface CalqueHealthResponse {
  ok: boolean;
  status: string;
  storageReady: boolean;
  activeRooms?: number;
  activePeers?: number;
  uptimeSeconds?: number;
  memoryRssMb?: number;
  timestamp: string;
}

export interface SchemaMonitorContract {
  id: string;
  name: string;
  repo: string;
  prompt: string;
  paths: string[];
  saveToGit: boolean;
  active: boolean;
  lastRunAt?: string;
  lastStatus?: 'updated' | 'no_arch_change' | 'matched';
  lastPrNumber?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SchemaTokenSummary {
  id: string;
  label: string;
  prefix: string;
  createdAt: string;
}

export interface CrossAppEntityRef {
  contractVersion: typeof CALQUE_CONTRACT_VERSION;
  appId: CalqueAppId;
  entityType: 'file' | 'model' | 'rule' | 'proposal' | 'monitor' | 'slide' | 'task' | 'page';
  entityId: string;
  title?: string;
}

export interface CrossAppEmbedContract {
  contractVersion: typeof CALQUE_CONTRACT_VERSION;
  source: CrossAppEntityRef;
  targetAppId: CalqueAppId;
  embedUrl: string;
  openUrl: string;
  mode: 'view' | 'interactive';
}

export interface CalqueMcpToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface CalqueMcpRequest {
  jsonrpc: '2.0';
  id: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface CalqueMcpError {
  code: number;
  message: string;
}

export interface CalqueMcpResponse<T = unknown> {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: T;
  error?: CalqueMcpError;
}

/**
 * Builds the canonical deep-link URL for any app entity across monorepo or standalone subdomains.
 */
export function buildCrossAppUrl(
  appId: CalqueAppId,
  entityId?: string,
  options?: { baseOrigin?: string; editorMode?: 'split' | 'document' | 'canvas' }
): string {
  const manifest = CALQUE_APP_MANIFESTS[appId];
  const origin = options?.baseOrigin ? options.baseOrigin.replace(/\/+$/, '') : '';
  if (!entityId) return `${origin}${manifest.basePath}`;
  if (appId === 'schema') {
    const modeSuffix =
      options?.editorMode === 'document'
        ? '/document'
        : options?.editorMode === 'canvas'
          ? '/canvas'
          : '';
    return `${origin}/app/schema/files/${encodeURIComponent(entityId)}${modeSuffix}`;
  }
  return `${origin}${manifest.basePath}?scene=${encodeURIComponent(entityId)}`;
}

/**
 * Constructs a versioned cross-app embed contract used by Deck/Plan/Atlas/Flow to embed live Schema boards.
 */
export function buildCrossAppEmbedContract(
  source: Omit<CrossAppEntityRef, 'contractVersion'>,
  targetAppId: CalqueAppId,
  options?: { baseOrigin?: string; mode?: 'view' | 'interactive' }
): CrossAppEmbedContract {
  const origin = options?.baseOrigin ? options.baseOrigin.replace(/\/+$/, '') : '';
  const openUrl = buildCrossAppUrl(source.appId, source.entityId, { baseOrigin: origin });
  const embedUrl = `${origin}/embed/${encodeURIComponent(source.entityId)}?source=${encodeURIComponent(source.appId)}&target=${encodeURIComponent(targetAppId)}`;
  return {
    contractVersion: CALQUE_CONTRACT_VERSION,
    source: { ...source, contractVersion: CALQUE_CONTRACT_VERSION },
    targetAppId,
    embedUrl,
    openUrl,
    mode: options?.mode ?? 'view',
  };
}

/**
 * Validates that an incoming payload is a well-formed JSON-RPC 2.0 MCP request envelope.
 */
export function validateMcpJsonRpcEnvelope(input: unknown): { ok: true; request: CalqueMcpRequest } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Payload must be an object.' };
  const obj = input as Record<string, unknown>;
  if (obj.jsonrpc !== '2.0') return { ok: false, error: 'jsonrpc must equal "2.0".' };
  if (typeof obj.method !== 'string' || !obj.method.trim()) return { ok: false, error: 'method is required.' };
  if (obj.id !== undefined && obj.id !== null && typeof obj.id !== 'string' && typeof obj.id !== 'number') {
    return { ok: false, error: 'id must be a string, number, or null.' };
  }
  return {
    ok: true,
    request: {
      jsonrpc: '2.0',
      id: (obj.id ?? null) as string | number | null,
      method: obj.method.trim(),
      params: obj.params && typeof obj.params === 'object' ? (obj.params as Record<string, unknown>) : undefined,
    },
  };
}
