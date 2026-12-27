import {
  CALQUE_APP_MANIFESTS,
  CALQUE_REST_ROUTES,
  type CalqueAppId,
  type CalqueAppItemRecord,
  type CalqueCrossAppLinkRecord,
  type CalqueHealthResponse,
  type CalqueMcpResponse,
  type CalqueMcpToolDef,
  type CrossAppEmbedContract,
  type SchemaImportFormat,
  type SchemaMonitorContract,
  type SchemaTokenSummary,
} from '../../contracts/src/index.ts';

export class CalqueApiError extends Error {
  readonly status: number;
  readonly path: string;
  readonly body: unknown;

  constructor(message: string, status: number, path: string, body?: unknown) {
    super(message);
    this.name = 'CalqueApiError';
    this.status = status;
    this.path = path;
    this.body = body;
  }
}

export interface CalqueClientOptions {
  baseUrl: string;
  token?: string;
  getToken?: () => string | undefined | Promise<string | undefined>;
  fetchImpl?: typeof fetch;
}

export interface CalqueImportModelsParams {
  format: SchemaImportFormat;
  content: string;
  sourceLabel?: string;
  commit?: boolean;
}

export interface CalqueImportModelsResult {
  ok: boolean;
  committed: boolean;
  importedCount: number;
  totalModels: number;
  preview: unknown;
  records: unknown[];
}

export class CalqueMcpClient {
  private readonly requestJson: <T>(path: string, init?: RequestInit) => Promise<T>;
  private rpcSeq = 0;

  constructor(requestJson: <T>(path: string, init?: RequestInit) => Promise<T>) {
    this.requestJson = requestJson;
  }

  async discover(): Promise<{ name: string; version: string; protocolVersion: string; tools: CalqueMcpToolDef[] }> {
    return this.requestJson(CALQUE_REST_ROUTES.mcp, { method: 'GET' });
  }

  async initialize(): Promise<CalqueMcpResponse<{ protocolVersion: string; serverInfo: { name: string; version: string } }>> {
    return this.requestJson(CALQUE_REST_ROUTES.mcp, {
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: ++this.rpcSeq, method: 'initialize' }),
    });
  }

  async listTools(): Promise<CalqueMcpToolDef[]> {
    const res = await this.requestJson<CalqueMcpResponse<{ tools: CalqueMcpToolDef[] }>>(CALQUE_REST_ROUTES.mcp, {
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: ++this.rpcSeq, method: 'tools/list' }),
    });
    if (res.error) throw new CalqueApiError(res.error.message, 400, CALQUE_REST_ROUTES.mcp, res.error);
    return res.result?.tools || [];
  }

  async callTool<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T> {
    const res = await this.requestJson<CalqueMcpResponse<{ content?: Array<{ type: string; text?: string }> }>>(
      CALQUE_REST_ROUTES.mcp,
      {
        method: 'POST',
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: ++this.rpcSeq,
          method: 'tools/call',
          params: { name, arguments: args },
        }),
      }
    );
    if (res.error) {
      throw new CalqueApiError(res.error.message, 400, CALQUE_REST_ROUTES.mcp, res.error);
    }
    const rawText = res.result?.content?.[0]?.text;
    if (!rawText) return res.result as T;
    try {
      return JSON.parse(rawText) as T;
    } catch {
      return rawText as T;
    }
  }
}

export class CalqueClient {
  readonly baseUrl: string;
  readonly mcp: CalqueMcpClient;
  private readonly options: CalqueClientOptions;

  constructor(options: CalqueClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.options = options;
    this.mcp = new CalqueMcpClient((p, init) => this.requestJson(p, init));
  }

  private async requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
    const fetchFn = this.options.fetchImpl || fetch;
    const token = this.options.getToken ? await this.options.getToken() : this.options.token;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetchFn(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });
    const text = await res.text();
    let json: Record<string, unknown> | null = null;
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const msg =
        (json && typeof json.error === 'string' && json.error) ||
        `Calque API request failed (${res.status}) for ${path}`;
      throw new CalqueApiError(msg, res.status, path, json ?? text);
    }
    return json as T;
  }

  async health(): Promise<CalqueHealthResponse> {
    return this.requestJson<CalqueHealthResponse>(CALQUE_REST_ROUTES.health, { method: 'GET' });
  }

  async createGuestSession(): Promise<{ token: string; userId?: string }> {
    return this.requestJson(CALQUE_REST_ROUTES.guestAuth, { method: 'POST', body: '{}' });
  }

  async listMonitors(): Promise<SchemaMonitorContract[]> {
    const res = await this.requestJson<{ ok: boolean; monitors: SchemaMonitorContract[] }>(
      CALQUE_REST_ROUTES.schema.monitors,
      { method: 'GET' }
    );
    return res.monitors || [];
  }

  async createMonitor(input: {
    name: string;
    repo: string;
    prompt: string;
    paths?: string[];
    saveToGit?: boolean;
  }): Promise<SchemaMonitorContract> {
    const res = await this.requestJson<{ ok: boolean; monitor: SchemaMonitorContract }>(
      CALQUE_REST_ROUTES.schema.monitors,
      { method: 'POST', body: JSON.stringify(input) }
    );
    return res.monitor;
  }

  async updateMonitor(
    id: string,
    patch: Partial<Pick<SchemaMonitorContract, 'name' | 'repo' | 'prompt' | 'active' | 'saveToGit'>>
  ): Promise<SchemaMonitorContract> {
    const res = await this.requestJson<{ ok: boolean; monitor: SchemaMonitorContract }>(
      CALQUE_REST_ROUTES.schema.monitorById(id),
      { method: 'PATCH', body: JSON.stringify(patch) }
    );
    return res.monitor;
  }

  async deleteMonitor(id: string): Promise<void> {
    await this.requestJson(CALQUE_REST_ROUTES.schema.monitorById(id), { method: 'DELETE' });
  }

  async listTokens(): Promise<SchemaTokenSummary[]> {
    const res = await this.requestJson<{ ok: boolean; tokens: SchemaTokenSummary[] }>(
      CALQUE_REST_ROUTES.schema.tokens,
      { method: 'GET' }
    );
    return res.tokens || [];
  }

  async createToken(label: string): Promise<{ token: SchemaTokenSummary; secret: string }> {
    return this.requestJson(CALQUE_REST_ROUTES.schema.tokens, {
      method: 'POST',
      body: JSON.stringify({ label }),
    });
  }

  async revokeToken(id: string): Promise<void> {
    await this.requestJson(CALQUE_REST_ROUTES.schema.tokenById(id), { method: 'DELETE' });
  }

  async importModels(params: CalqueImportModelsParams): Promise<CalqueImportModelsResult> {
    return this.requestJson<CalqueImportModelsResult>(CALQUE_REST_ROUTES.schema.importModels, {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }
}

export function createCalqueClient(options: CalqueClientOptions): CalqueClient {
  return new CalqueClient(options);
}

/**
 * Generic typed REST + MCP client for any standalone Calque app (`hq`, `schema`, `deck`, `frame`, `flow`, `plan`, `atlas`, `sketch`, `workshop`).
 */
export class CalqueAppClient {
  readonly appId: CalqueAppId;
  readonly baseUrl: string;
  readonly mcp: CalqueMcpClient;
  private readonly options: CalqueClientOptions;

  constructor(appId: CalqueAppId, options: CalqueClientOptions) {
    this.appId = appId;
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.options = options;
    this.mcp = new CalqueMcpClient((p, init) => this.requestJson(p, init));
  }

  private async requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
    const fetchFn = this.options.fetchImpl || fetch;
    const token = this.options.getToken ? await this.options.getToken() : this.options.token;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetchFn(`${this.baseUrl}${path}`, { ...init, headers });
    const text = await res.text();
    let json: Record<string, unknown> | null = null;
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const msg =
        (json && typeof json.error === 'string' && json.error) ||
        `Calque ${this.appId} API error (${res.status}) for ${path}`;
      throw new CalqueApiError(msg, res.status, path, json ?? text);
    }
    return json as T;
  }

  async health(): Promise<CalqueHealthResponse> {
    return this.requestJson<CalqueHealthResponse>(CALQUE_REST_ROUTES.health, { method: 'GET' });
  }

  async createGuestSession(scope: 'read' | 'read-write' = 'read-write'): Promise<{ token: string; userId?: string; scope: string }> {
    return this.requestJson(CALQUE_REST_ROUTES.guestAuth, {
      method: 'POST',
      body: JSON.stringify({ scope }),
    });
  }

  async listItems(params?: { q?: string; type?: string }): Promise<CalqueAppItemRecord[]> {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.type) qs.set('type', params.type);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const res = await this.requestJson<{ ok: boolean; items: CalqueAppItemRecord[] }>(
      `${CALQUE_REST_ROUTES.appItems(this.appId)}${suffix}`,
      { method: 'GET' }
    );
    return res.items || [];
  }

  async getItem(id: string): Promise<CalqueAppItemRecord> {
    const res = await this.requestJson<{ ok: boolean; item: CalqueAppItemRecord }>(
      CALQUE_REST_ROUTES.appItemById(this.appId, id),
      { method: 'GET' }
    );
    return res.item;
  }

  async upsertItem(input: {
    id?: string;
    itemType?: string;
    title: string;
    summary?: string;
    status?: string;
    tags?: string[];
    data?: Record<string, unknown>;
  }): Promise<{ item: CalqueAppItemRecord; created: boolean }> {
    return this.requestJson(CALQUE_REST_ROUTES.appItems(this.appId), {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async deleteItem(id: string): Promise<void> {
    await this.requestJson(CALQUE_REST_ROUTES.appItemById(this.appId, id), { method: 'DELETE' });
  }

  async createLink(input: {
    sourceItemId: string;
    targetAppId: CalqueAppId;
    targetItemId: string;
    relation?: CalqueCrossAppLinkRecord['relation'];
    label?: string;
  }): Promise<CalqueCrossAppLinkRecord> {
    const res = await this.requestJson<{ ok: boolean; link: CalqueCrossAppLinkRecord }>(
      CALQUE_REST_ROUTES.appLinks(this.appId),
      { method: 'POST', body: JSON.stringify(input) }
    );
    return res.link;
  }

  async listLinks(itemId?: string): Promise<CalqueCrossAppLinkRecord[]> {
    const suffix = itemId ? `?itemId=${encodeURIComponent(itemId)}` : '';
    const res = await this.requestJson<{ ok: boolean; links: CalqueCrossAppLinkRecord[] }>(
      `${CALQUE_REST_ROUTES.appLinks(this.appId)}${suffix}`,
      { method: 'GET' }
    );
    return res.links || [];
  }

  async getEmbedContract(
    id: string,
    targetAppId: CalqueAppId,
    options?: { mode?: 'view' | 'interactive'; origin?: string }
  ): Promise<CrossAppEmbedContract> {
    const qs = new URLSearchParams({ target: targetAppId });
    if (options?.mode) qs.set('mode', options.mode);
    if (options?.origin) qs.set('origin', options.origin);
    const res = await this.requestJson<{ ok: boolean; embed: CrossAppEmbedContract }>(
      `${CALQUE_REST_ROUTES.appEmbed(this.appId, id)}?${qs.toString()}`,
      { method: 'GET' }
    );
    return res.embed;
  }
}

export function createAppClient(appId: CalqueAppId, options: CalqueClientOptions): CalqueAppClient {
  return new CalqueAppClient(appId, options);
}

/**
 * Federated multi-app client connecting all 9 standalone Calque services with one SSO token.
 */
export function createSuiteClient(options: {
  baseUrls?: Partial<Record<CalqueAppId, string>>;
  token?: string;
  getToken?: () => string | undefined | Promise<string | undefined>;
  fetchImpl?: typeof fetch;
}): Record<CalqueAppId, CalqueAppClient> & { schemaApi: CalqueClient } {
  const resolveUrl = (id: CalqueAppId) =>
    options.baseUrls?.[id] || `http://localhost:${CALQUE_APP_MANIFESTS[id].defaultPort}`;
  const mk = (id: CalqueAppId) =>
    new CalqueAppClient(id, {
      baseUrl: resolveUrl(id),
      token: options.token,
      getToken: options.getToken,
      fetchImpl: options.fetchImpl,
    });
  return {
    hq: mk('hq'),
    schema: mk('schema'),
    deck: mk('deck'),
    frame: mk('frame'),
    flow: mk('flow'),
    plan: mk('plan'),
    atlas: mk('atlas'),
    sketch: mk('sketch'),
    workshop: mk('workshop'),
    schemaApi: new CalqueClient({
      baseUrl: resolveUrl('schema'),
      token: options.token,
      getToken: options.getToken,
      fetchImpl: options.fetchImpl,
    }),
  };
}
