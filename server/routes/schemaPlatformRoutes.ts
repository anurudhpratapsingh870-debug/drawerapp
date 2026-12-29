import crypto from 'crypto';
import path from 'path';
import type { Express, RequestHandler } from 'express';
import { getStorageAdapter, migrateJsonFileToStorage } from '../../packages/storage/src/index.ts';
import {
  SCHEMA_GOVERNANCE_MCP_TOOLS,
  loadServerSchemaGovernance,
  saveServerSchemaGovernance,
} from './schemaGovernanceRoutes.ts';
import {
  buildStarterGovernanceRules,
  computeImportDiffPreview,
  computeProposalBomDelta,
  computeReviewCategorySummary,
  evaluateGovernanceRules,
  parseSchemaImportToModels,
  slugifyModelKey,
} from '../../src/utils/schemaGovernanceEngine.ts';
import {
  parseAnyDiagram,
  renderDiagramToSvg,
  type CanonicalDiagramType,
} from '../../src/utils/dslFacade.ts';
import { runEraserbotPipeline } from '../services/eraserbotPipeline.ts';
import type {
  ArchImportFormat,
  ArchModelRecord,
  ArchProposalRecord,
} from '../../src/types/schemaGovernance.ts';

export interface SchemaMonitorRecord {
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

export function matchMonitorPaths(monitorPaths: string[], changedFiles: string[]): boolean {
  if (!monitorPaths || monitorPaths.length === 0) return changedFiles.length > 0;
  return changedFiles.some((file) =>
    monitorPaths.some((pattern) => {
      const clean = pattern.trim().replace(/^\.?\//, '').replace(/\*+$/, '');
      if (!clean) return false;
      const normFile = file.trim().replace(/^\.?\//, '');
      return normFile === clean || normFile.startsWith(clean);
    })
  );
}

export function verifyGitHubSignature(
  rawPayload: string,
  signatureHeader: string | undefined,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = `sha256=${crypto.createHmac('sha256', secret).update(rawPayload).digest('hex')}`;
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface SchemaTokenRecord {
  id: string;
  label: string;
  prefix: string;
  tokenHash: string;
  scope?: 'read' | 'read-write' | 'admin';
  expiresAt?: string;
  lastUsedAt?: string;
  createdAt: string;
}

export interface SchemaMonitorRunRecord {
  id: string;
  deliveryId?: string;
  event: string;
  repo: string;
  prNumber?: number;
  changedFilesCount: number;
  matchedMonitors: number;
  signatureVerified: boolean;
  commentPosted: boolean;
  timestamp: string;
}

interface SchemaPlatformStore {
  monitors: SchemaMonitorRecord[];
  tokens: SchemaTokenRecord[];
  runs: SchemaMonitorRunRecord[];
  seenDeliveries: string[];
}

const DEFAULT_STORE: SchemaPlatformStore = {
  monitors: [],
  tokens: [],
  runs: [],
  seenDeliveries: [],
};

const platformStoreLocks = new Map<string, Promise<unknown>>();

function withPlatformStoreLock<T>(dataDir: string, fn: () => Promise<T>): Promise<T> {
  const key = path.resolve(dataDir);
  const prev = platformStoreLocks.get(key) || Promise.resolve();
  const next = prev.catch(() => undefined).then(fn);
  platformStoreLocks.set(key, next.finally(() => {
    if (platformStoreLocks.get(key) === next) platformStoreLocks.delete(key);
  }));
  return next;
}

function safeString(v: unknown, maxLen: number): string {
  return typeof v === 'string' ? v.trim().slice(0, maxLen) : '';
}

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export async function loadSchemaPlatformStore(dataDir: string): Promise<SchemaPlatformStore> {
  const storage = getStorageAdapter({ dataDir });
  const legacyPath = path.join(dataDir, 'schema-platform.json');
  const parsed =
    migrateJsonFileToStorage<Partial<SchemaPlatformStore>>(storage, 'schema', 'platform', legacyPath) ||
    storage.get<Partial<SchemaPlatformStore>>('schema', 'platform');
  if (!parsed) {
    return { monitors: [], tokens: [], runs: [], seenDeliveries: [] };
  }
  return {
    monitors: Array.isArray(parsed.monitors) ? parsed.monitors : [],
    tokens: Array.isArray(parsed.tokens) ? parsed.tokens : [],
    runs: Array.isArray(parsed.runs) ? parsed.runs : [],
    seenDeliveries: Array.isArray(parsed.seenDeliveries) ? parsed.seenDeliveries : [],
  };
}

async function saveSchemaPlatformStore(dataDir: string, store: SchemaPlatformStore): Promise<void> {
  const storage = getStorageAdapter({ dataDir });
  storage.set('schema', 'platform', store);
}

/**
 * Verifies a SHA-256 hashed Schema API Token (`cs_*`) in constant time,
 * checking optional expiration and updating `lastUsedAt` safely under lock.
 */
export async function verifySchemaApiToken(
  dataDir: string,
  rawToken: string
): Promise<
  | { ok: true; token: { id: string; label: string; prefix: string; scope: 'read' | 'read-write' | 'admin' } }
  | { ok: false }
> {
  if (!rawToken || !rawToken.startsWith('cs_')) return { ok: false };
  const candidateHashBuf = Buffer.from(hashToken(rawToken), 'hex');
  return withPlatformStoreLock(dataDir, async () => {
    const store = await loadSchemaPlatformStore(dataDir);
    const now = Date.now();
    const match = store.tokens.find((t) => {
      if (!t.tokenHash || typeof t.tokenHash !== 'string') return false;
      const storedBuf = Buffer.from(t.tokenHash, 'hex');
      if (storedBuf.length !== candidateHashBuf.length) return false;
      return crypto.timingSafeEqual(storedBuf, candidateHashBuf);
    });
    if (!match) return { ok: false };
    if (match.expiresAt && Date.parse(match.expiresAt) <= now) return { ok: false };
    match.lastUsedAt = new Date(now).toISOString();
    await saveSchemaPlatformStore(dataDir, store);
    const scope =
      match.scope === 'read' || match.scope === 'admin' || match.scope === 'read-write'
        ? match.scope
        : 'read-write';
    return {
      ok: true,
      token: { id: match.id, label: match.label, prefix: match.prefix, scope },
    };
  });
}

export const PLATFORM_MCP_TOOLS = [
  ...SCHEMA_GOVERNANCE_MCP_TOOLS,
  {
    name: 'schema_list_monitors',
    description: 'List configured Eraserbot / Schema Bot PR architecture monitors.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'schema_create_monitor',
    description: 'Create a repository PR monitor that regenerates a canonical architecture diagram.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        repo: { type: 'string' },
        prompt: { type: 'string' },
        saveToGit: { type: 'boolean' },
      },
      required: ['name', 'repo', 'prompt'],
    },
  },
  {
    name: 'eraserbot_run_monitor',
    description: 'Run the Eraserbot PR diff & architecture regeneration pipeline on a monitor or pasted unified diff.',
    inputSchema: {
      type: 'object',
      properties: {
        monitorId: { type: 'string' },
        repo: { type: 'string' },
        prNumber: { type: 'number' },
        branch: { type: 'string' },
        unifiedDiff: { type: 'string' },
        changedFiles: { type: 'array', items: { type: 'string' } },
        saveToGit: { type: 'boolean' },
      },
      required: ['repo'],
    },
  },
  {
    name: 'schema_list_versions',
    description: 'List immutable server-side version snapshots for a Schema sceneId.',
    inputSchema: { type: 'object', properties: { sceneId: { type: 'string' } }, required: ['sceneId'] },
  },
  {
    name: 'schema_save_version',
    description: 'Save a new immutable version snapshot for a Schema sceneId.',
    inputSchema: {
      type: 'object',
      properties: {
        sceneId: { type: 'string' },
        label: { type: 'string' },
        author: { type: 'string' },
        elements: { type: 'array' },
        proposalMarkdown: { type: 'string' },
        architectureDsl: { type: 'string' },
      },
      required: ['sceneId'],
    },
  },
  {
    name: 'schema_diff_versions',
    description: 'Compute structured element, doc, and DSL diff between two Schema version snapshots.',
    inputSchema: {
      type: 'object',
      properties: {
        sceneId: { type: 'string' },
        fromId: { type: 'string' },
        toId: { type: 'string' },
      },
      required: ['sceneId', 'fromId', 'toId'],
    },
  },
  {
    name: 'schema_list_chats',
    description: 'List persistent Schema AI chat threads stored in SQLite/Postgres.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'schema_render_diagram',
    description: 'Deterministically render Architecture/Flowchart/ERD/Sequence/BPMN DSL into crisp SVG.',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string' },
        diagramType: { type: 'string' },
        theme: { type: 'string', enum: ['light', 'dark'] },
      },
      required: ['code'],
    },
  },
  {
    name: 'schema_import_models',
    description: 'Parse and optionally commit SQL, Prisma, Terraform, OpenAPI, CSV, JSON, or YAML models into governance.',
    inputSchema: {
      type: 'object',
      properties: {
        format: { type: 'string' },
        content: { type: 'string' },
        sourceLabel: { type: 'string' },
        commit: { type: 'boolean' },
      },
      required: ['format', 'content'],
    },
  },
];

const VALID_IMPORT_FORMATS = new Set<ArchImportFormat>([
  'sql',
  'prisma',
  'terraform',
  'openapi',
  'csv',
  'json',
]);

const VALID_MODEL_KINDS = new Set<ArchModelRecord['kind']>([
  'Gateway',
  'Service',
  'Datastore',
  'Cache',
  'Event Bus',
  'Client',
  'Storage',
  'Boundary',
  'ERD Table',
  'External',
  'Network',
  'Component',
]);

export function parseYamlModelsToJson(yamlText: string): string {
  const items: Array<Record<string, string>> = [];
  let current: Record<string, string> | null = null;
  for (const rawLine of yamlText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('- ')) {
      if (current && Object.keys(current).length > 0) items.push(current);
      current = {};
      const rest = line.slice(2).trim();
      const idx = rest.indexOf(':');
      if (idx > 0) {
        current[rest.slice(0, idx).trim()] = rest.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      }
    } else if (current) {
      const idx = line.indexOf(':');
      if (idx > 0) {
        current[line.slice(0, idx).trim()] = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      }
    }
  }
  if (current && Object.keys(current).length > 0) items.push(current);
  return JSON.stringify(items);
}

export async function postGitHubPrComment(
  repo: string,
  prNumber: number,
  body: string,
  token: string | undefined,
  fetchImpl: typeof fetch = fetch
): Promise<{ posted: boolean; reason?: string; commentUrl?: string }> {
  if (!token) {
    return { posted: false, reason: 'GITHUB_APP_TOKEN not configured' };
  }
  if (!repo || !prNumber || prNumber <= 0) {
    return { posted: false, reason: 'Missing repository or PR number' };
  }
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/issues/${prNumber}/comments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'Calque-Schema-Bot',
      },
      body: JSON.stringify({ body }),
    });
    if (!res.ok) {
      return { posted: false, reason: `GitHub API returned HTTP ${res.status}` };
    }
    const json = (await res.json().catch(() => ({}))) as { html_url?: string };
    return { posted: true, commentUrl: json.html_url };
  } catch (err) {
    return { posted: false, reason: err instanceof Error ? err.message : 'Network error posting comment' };
  }
}

export async function executeSchemaMcpTool(
  dataDir: string,
  toolName: string,
  args: Record<string, unknown>
): Promise<{ ok: true; payload: unknown } | { ok: false; code: number; message: string }> {
  if (toolName === 'schema_list_monitors') {
    const store = await loadSchemaPlatformStore(dataDir);
    return { ok: true, payload: store.monitors };
  }

  if (toolName === 'schema_list_versions') {
    const sceneId = safeString(args.sceneId, 120).replace(/[^a-zA-Z0-9_.-]/g, '');
    if (!sceneId) return { ok: false, code: -32602, message: 'sceneId is required.' };
    const storage = getStorageAdapter({ dataDir });
    const list = storage.get<Array<Record<string, unknown>>>('schema_versions', sceneId) || [];
    return {
      ok: true,
      payload: list.map(({ elements: _e, proposalMarkdown: _m, architectureDsl: _d, ...meta }) => meta),
    };
  }

  if (toolName === 'schema_save_version') {
    const sceneId = safeString(args.sceneId, 120).replace(/[^a-zA-Z0-9_.-]/g, '');
    if (!sceneId) return { ok: false, code: -32602, message: 'sceneId is required.' };
    const elements = Array.isArray(args.elements) ? args.elements.slice(0, 2000) : [];
    const storage = getStorageAdapter({ dataDir });
    const created = storage.transaction(() => {
      const existing = storage.get<Array<Record<string, unknown>>>('schema_versions', sceneId) || [];
      const nextRev = existing.reduce((max, v) => Math.max(max, Number(v.rev) || 0), 0) + 1;
      const rec = {
        id: `ver_${crypto.randomBytes(6).toString('hex')}`,
        sceneId,
        rev: nextRev,
        label: safeString(args.label, 120) || 'MCP Checkpoint',
        author: safeString(args.author, 80) || 'MCP Agent',
        elementCount: elements.length,
        elements,
        proposalMarkdown: typeof args.proposalMarkdown === 'string' ? args.proposalMarkdown.slice(0, 200_000) : '',
        architectureDsl: typeof args.architectureDsl === 'string' ? args.architectureDsl.slice(0, 120_000) : '',
        createdAt: new Date().toISOString(),
      };
      storage.set('schema_versions', sceneId, [rec, ...existing].slice(0, 100));
      return rec;
    });
    const { elements: _e, proposalMarkdown: _m, architectureDsl: _d, ...meta } = created;
    return { ok: true, payload: meta };
  }

  if (toolName === 'schema_diff_versions') {
    const sceneId = safeString(args.sceneId, 120).replace(/[^a-zA-Z0-9_.-]/g, '');
    const fromId = safeString(args.fromId, 64);
    const toId = safeString(args.toId, 64);
    const storage = getStorageAdapter({ dataDir });
    const list = storage.get<Array<{ id: string; rev: number; elements: Array<Record<string, unknown>>; proposalMarkdown: string; architectureDsl: string }>>('schema_versions', sceneId) || [];
    const fromVer = list.find((v) => v.id === fromId);
    const toVer = list.find((v) => v.id === toId);
    if (!fromVer || !toVer) return { ok: false, code: -32004, message: 'One or both versions not found.' };
    const fromMap = new Map(fromVer.elements.map((e) => [String(e.id || ''), JSON.stringify(e)]));
    const toMap = new Map(toVer.elements.map((e) => [String(e.id || ''), JSON.stringify(e)]));
    let addedCount = 0;
    let removedCount = 0;
    let changedCount = 0;
    for (const [id, raw] of toMap.entries()) {
      if (!fromMap.has(id)) addedCount += 1;
      else if (fromMap.get(id) !== raw) changedCount += 1;
    }
    for (const id of fromMap.keys()) if (!toMap.has(id)) removedCount += 1;
    return {
      ok: true,
      payload: {
        fromRev: fromVer.rev,
        toRev: toVer.rev,
        addedCount,
        removedCount,
        changedCount,
        markdownChanged: fromVer.proposalMarkdown !== toVer.proposalMarkdown,
        dslChanged: fromVer.architectureDsl !== toVer.architectureDsl,
      },
    };
  }

  if (toolName === 'schema_list_chats') {
    const storage = getStorageAdapter({ dataDir });
    return { ok: true, payload: storage.list('schema_chats').map((r) => r.value) };
  }

  if (toolName === 'schema_render_diagram') {
    const code = typeof args.code === 'string' ? args.code.slice(0, 120_000) : '';
    if (!code.trim()) return { ok: false, code: -32602, message: 'code is required.' };
    const dt = (safeString(args.diagramType, 48) || 'cloud-architecture-diagram') as CanonicalDiagramType;
    const theme = args.theme === 'dark' ? 'dark' : 'light';
    const parsed = parseAnyDiagram(code, dt);
    if (!parsed.ok) return { ok: false, code: -32602, message: 'Invalid diagram DSL.', };
    const svg = renderDiagramToSvg(parsed.diagramType, { code, theme, background: true });
    return {
      ok: true,
      payload: {
        diagramType: parsed.diagramType,
        stats: { nodes: parsed.nodeCount, edges: parsed.edgeCount, groups: parsed.groupCount },
        svg,
      },
    };
  }

  if (toolName === 'schema_import_models') {
    const fmtRaw = safeString(args.format, 20).toLowerCase();
    const content = typeof args.content === 'string' ? args.content.slice(0, 250_000) : '';
    if (!content.trim()) return { ok: false, code: -32602, message: 'content is required.' };
    const effectiveFormat: ArchImportFormat =
      fmtRaw === 'yaml' || fmtRaw === 'yml'
        ? 'json'
        : VALID_IMPORT_FORMATS.has(fmtRaw as ArchImportFormat)
        ? (fmtRaw as ArchImportFormat)
        : 'json';
    const effectiveContent = fmtRaw === 'yaml' || fmtRaw === 'yml' ? parseYamlModelsToJson(content) : content;
    const sourceLabel = safeString(args.sourceLabel, 120) || `mcp.${fmtRaw || 'json'}`;
    const gov = await loadServerSchemaGovernance(dataDir);
    const { records, warnings } = parseSchemaImportToModels(effectiveContent, effectiveFormat, sourceLabel);
    const preview = computeImportDiffPreview(gov.models, records, effectiveFormat, sourceLabel, warnings);
    if (args.commit && records.length > 0) {
      const byKey = new Map(gov.models.map((m) => [m.key, m]));
      const now = new Date().toISOString();
      for (const rec of records) {
        const key = rec.key || slugifyModelKey(rec.name || 'model');
        const prev = byKey.get(key);
        byKey.set(
          key,
          prev
            ? { ...prev, ...rec, key, id: prev.id, rev: prev.rev + 1, createdAt: prev.createdAt, updatedAt: now, lastSyncedAt: now }
            : {
                id: rec.id || `mod_${crypto.randomBytes(6).toString('hex')}`,
                key,
                name: rec.name || key,
                kind: rec.kind || 'Component',
                systemGroup: rec.systemGroup || 'Imported',
                description: rec.description || '',
                owner: rec.owner || 'Unassigned',
                capability: rec.capability || '',
                criticality: rec.criticality || 'Tier 2',
                lifecycle: rec.lifecycle || 'active',
                environment: rec.environment || 'production',
                region: rec.region || 'us-east-1',
                vpcName: rec.vpcName || 'main-vpc',
                subnetTier: rec.subnetTier || 'app',
                database: rec.database || '',
                runtime: rec.runtime || '',
                slaTarget: rec.slaTarget || '',
                tags: Array.isArray(rec.tags) ? rec.tags : [effectiveFormat],
                source: rec.source || 'csv',
                sourceRef: rec.sourceRef || sourceLabel,
                lastSyncedAt: now,
                connections: Array.isArray(rec.connections) ? rec.connections : [],
                linkedElementIds: Array.isArray(rec.linkedElementIds) ? rec.linkedElementIds : [],
                customFields: rec.customFields && typeof rec.customFields === 'object' ? rec.customFields : {},
                rev: 1,
                createdAt: now,
                updatedAt: now,
              }
        );
      }
      gov.models = Array.from(byKey.values());
      await saveServerSchemaGovernance(dataDir, gov);
    }
    return { ok: true, payload: { committed: Boolean(args.commit), parsedCount: records.length, preview, totalModels: gov.models.length } };
  }

  if (toolName === 'eraserbot_run_monitor') {
    const repo = safeString(args.repo, 200);
    if (!repo) return { ok: false, code: -32602, message: 'repo is required.' };
    const result = await runEraserbotPipeline({
      repo,
      prNumber: typeof args.prNumber === 'number' ? args.prNumber : undefined,
      branch: safeString(args.branch, 120) || undefined,
      unifiedDiff: typeof args.unifiedDiff === 'string' ? args.unifiedDiff : undefined,
      changedFiles: Array.isArray(args.changedFiles) ? args.changedFiles.map((f) => safeString(f, 200)).filter(Boolean) : undefined,
      saveToGit: Boolean(args.saveToGit),
      githubToken: process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN,
    });
    return { ok: true, payload: result };
  }

  if (toolName === 'schema_create_monitor') {
    const name = safeString(args.name, 120);
    const repo = safeString(args.repo, 200);
    const prompt = safeString(args.prompt, 2000);
    if (!name || !repo) {
      return { ok: false, code: -32602, message: 'name and repo are required.' };
    }
    const now = new Date().toISOString();
    const paths = Array.isArray(args.paths)
      ? args.paths.map((p) => safeString(p, 200)).filter(Boolean).slice(0, 20)
      : [];
    const record: SchemaMonitorRecord = {
      id: `mon_${crypto.randomBytes(6).toString('hex')}`,
      name,
      repo,
      prompt: prompt || 'Map architecture from repository.',
      paths,
      saveToGit: Boolean(args.saveToGit),
      active: true,
      createdAt: now,
      updatedAt: now,
    };
    const store = await loadSchemaPlatformStore(dataDir);
    store.monitors = [record, ...store.monitors];
    await saveSchemaPlatformStore(dataDir, store);
    return { ok: true, payload: record };
  }

  if (toolName === 'list_models') {
    const gov = await loadServerSchemaGovernance(dataDir);
    const kindFilter = safeString(args.kind, 40).toLowerCase();
    const regionFilter = safeString(args.region, 60).toLowerCase();
    const models = gov.models.filter((m) => {
      if (kindFilter && m.kind.toLowerCase() !== kindFilter) return false;
      if (regionFilter && m.region.toLowerCase() !== regionFilter) return false;
      return true;
    });
    return { ok: true, payload: { count: models.length, models } };
  }

  if (toolName === 'get_model') {
    const key = safeString(args.key, 120);
    if (!key) return { ok: false, code: -32602, message: 'key is required.' };
    const gov = await loadServerSchemaGovernance(dataDir);
    const found = gov.models.find((m) => m.key === key || m.id === key);
    if (!found) return { ok: false, code: -32004, message: `Model not found: ${key}` };
    return { ok: true, payload: found };
  }

  if (toolName === 'upsert_model') {
    const name = safeString(args.name, 140);
    if (!name) return { ok: false, code: -32602, message: 'name is required.' };
    const key = safeString(args.key, 120) || slugifyModelKey(name);
    const gov = await loadServerSchemaGovernance(dataDir);
    const now = new Date().toISOString();
    const existingIdx = gov.models.findIndex((m) => m.key === key);
    const rawKind = safeString(args.kind, 40) as ArchModelRecord['kind'];
    const kind = VALID_MODEL_KINDS.has(rawKind) ? rawKind : 'Service';
    const rawTier = safeString(args.subnetTier, 20) as ArchModelRecord['subnetTier'];
    const subnetTier: ArchModelRecord['subnetTier'] = ['edge', 'public', 'app', 'data', 'isolated', 'none'].includes(rawTier)
      ? rawTier
      : 'app';

    let saved: ArchModelRecord;
    if (existingIdx >= 0) {
      const prev = gov.models[existingIdx];
      saved = {
        ...prev,
        name,
        kind: args.kind !== undefined ? kind : prev.kind,
        owner: args.owner !== undefined ? safeString(args.owner, 100) : prev.owner,
        description: args.description !== undefined ? safeString(args.description, 1000) : prev.description,
        region: args.region !== undefined ? safeString(args.region, 60) : prev.region,
        vpcName: args.vpcName !== undefined ? safeString(args.vpcName, 100) : prev.vpcName,
        subnetTier: args.subnetTier !== undefined ? subnetTier : prev.subnetTier,
        runtime: args.runtime !== undefined ? safeString(args.runtime, 120) : prev.runtime,
        database: args.database !== undefined ? safeString(args.database, 120) : prev.database,
        rev: prev.rev + 1,
        updatedAt: now,
      };
      gov.models[existingIdx] = saved;
    } else {
      saved = {
        id: `mod_${crypto.randomBytes(6).toString('hex')}`,
        key,
        name,
        kind,
        systemGroup: safeString(args.systemGroup, 100) || 'Core Platform',
        description: safeString(args.description, 1000) || '',
        owner: safeString(args.owner, 100) || 'Unassigned',
        capability: safeString(args.capability, 100) || '',
        criticality: 'Tier 2',
        lifecycle: 'active',
        environment: 'production',
        region: safeString(args.region, 60) || 'us-east-1',
        vpcName: safeString(args.vpcName, 100) || 'main-vpc',
        subnetTier,
        database: safeString(args.database, 120) || '',
        runtime: safeString(args.runtime, 120) || '',
        slaTarget: safeString(args.slaTarget, 40) || '',
        tags: ['mcp'],
        source: 'manual',
        sourceRef: 'mcp://upsert_model',
        lastSyncedAt: now,
        connections: [],
        linkedElementIds: [],
        customFields: {},
        rev: 1,
        createdAt: now,
        updatedAt: now,
      };
      gov.models = [saved, ...gov.models];
    }
    await saveServerSchemaGovernance(dataDir, gov);
    return { ok: true, payload: { model: saved, created: existingIdx === -1 } };
  }

  if (toolName === 'list_rules') {
    const gov = await loadServerSchemaGovernance(dataDir);
    const rules = gov.rules.length > 0 ? gov.rules : buildStarterGovernanceRules();
    return { ok: true, payload: { count: rules.length, rules } };
  }

  if (toolName === 'list_proposals') {
    const gov = await loadServerSchemaGovernance(dataDir);
    return { ok: true, payload: { count: gov.proposals.length, proposals: gov.proposals } };
  }

  if (toolName === 'draft_proposal') {
    const title = safeString(args.title, 140);
    if (!title) return { ok: false, code: -32602, message: 'title is required.' };
    const gov = await loadServerSchemaGovernance(dataDir);
    const now = new Date().toISOString();
    const targetModels = Array.isArray(args.targetModels) && args.targetModels.length > 0
      ? (args.targetModels as ArchModelRecord[])
      : gov.models;
    const bomDelta = computeProposalBomDelta(gov.models, targetModels);
    const appliedRuleCodes = Array.isArray(args.appliedRuleCodes)
      ? args.appliedRuleCodes.map((c) => safeString(c, 40)).filter(Boolean)
      : [];
    const proposal: ArchProposalRecord = {
      id: `prop_${crypto.randomBytes(6).toString('hex')}`,
      title,
      summary: safeString(args.summary, 600) || `Draft proposal for ${title}`,
      status: 'draft',
      authorType: 'mcp_agent',
      authorName: 'MCP Agent',
      baseRevision: gov.models.reduce((max, m) => Math.max(max, m.rev || 1), 1),
      planMarkdown: safeString(args.planMarkdown, 8000) || `## ${title}\n\n${safeString(args.summary, 600)}`,
      appliedRuleCodes,
      bomDelta,
      targetModels,
      requiredApprovals: 1,
      reviewerDecisions: [],
      latestRunVersion: null,
      createdAt: now,
      updatedAt: now,
    };
    gov.proposals = [proposal, ...gov.proposals];
    await saveServerSchemaGovernance(dataDir, gov);
    return { ok: true, payload: proposal };
  }

  if (toolName === 'get_bill_of_materials') {
    const proposalId = safeString(args.proposalId, 80);
    if (!proposalId) return { ok: false, code: -32602, message: 'proposalId is required.' };
    const gov = await loadServerSchemaGovernance(dataDir);
    const proposal = gov.proposals.find((p) => p.id === proposalId);
    if (!proposal) return { ok: false, code: -32004, message: `Proposal not found: ${proposalId}` };
    const bom = proposal.bomDelta?.length
      ? proposal.bomDelta
      : computeProposalBomDelta(gov.models, proposal.targetModels || gov.models);
    return {
      ok: true,
      payload: {
        proposalId: proposal.id,
        title: proposal.title,
        added: bom.filter((i) => i.change === 'added').length,
        modified: bom.filter((i) => i.change === 'modified').length,
        removed: bom.filter((i) => i.change === 'removed').length,
        items: bom,
      },
    };
  }

  if (toolName === 'run_review_agent') {
    const gov = await loadServerSchemaGovernance(dataDir);
    const proposalId = safeString(args.proposalId, 80);
    const proposal = proposalId ? gov.proposals.find((p) => p.id === proposalId) : undefined;
    if (proposalId && !proposal) {
      return { ok: false, code: -32004, message: `Proposal not found: ${proposalId}` };
    }
    const targetModels = proposal?.targetModels?.length ? proposal.targetModels : gov.models;
    const rules = gov.rules.length > 0 ? gov.rules : buildStarterGovernanceRules();
    const findings = evaluateGovernanceRules(targetModels, rules);
    const summary = computeReviewCategorySummary(findings, false);
    const mustFixCount = findings.filter((f) => f.severity === 'must_fix').length;
    return {
      ok: true,
      payload: {
        proposalId: proposal?.id || null,
        evaluatedModels: targetModels.length,
        evaluatedRules: rules.length,
        mustFixCount,
        optionalCount: findings.length - mustFixCount,
        status: mustFixCount > 0 ? 'changes_requested' : 'approved',
        categorySummary: summary,
        findings,
      },
    };
  }

  return { ok: false, code: -32601, message: `Unsupported MCP tool: ${toolName || 'unknown'}` };
}


export function registerSchemaPlatformRoutes(
  app: Express,
  opts: {
    dataDir: string;
    requireAuth: (minScope?: 'read' | 'read-write' | 'admin') => RequestHandler;
    /** Set false in unified server.ts so Schema MCP doesn't shadow the 8-studio /api/mcp endpoint. */
    mountMcp?: boolean;
  }
): void {
  const { dataDir, requireAuth, mountMcp = true } = opts;

  // --- Schema Backend Status & Diagnostics (safe read metadata, zero secrets) ---
  app.get('/api/schema/status', requireAuth('read'), async (_req, res) => {
    try {
      const [platform, gov] = await Promise.all([
        loadSchemaPlatformStore(dataDir),
        loadServerSchemaGovernance(dataDir),
      ]);
      res.json({
        ok: true,
        counts: {
          monitors: platform.monitors.length,
          activeMonitors: platform.monitors.filter((m) => m.active).length,
          tokens: platform.tokens.length,
          webhookRuns: platform.runs.length,
          models: gov.models.length,
          rules: gov.rules.length,
          proposals: gov.proposals.length,
        },
        githubOAuthConfigured: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
        githubWebhookSecretConfigured: Boolean(process.env.GITHUB_WEBHOOK_SECRET),
        githubAppTokenConfigured: Boolean(process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN),
        env: {
          githubOAuthConfigured: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
          githubWebhookSecretConfigured: Boolean(process.env.GITHUB_WEBHOOK_SECRET),
          githubAppTokenConfigured: Boolean(process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN),
          notionOAuthConfigured: Boolean(process.env.NOTION_CLIENT_ID && process.env.NOTION_CLIENT_SECRET),
          confluenceOAuthConfigured: Boolean(process.env.CONFLUENCE_CLIENT_ID && process.env.CONFLUENCE_CLIENT_SECRET),
        },
        lastRun: platform.runs[0] || null,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load Schema backend status.' });
    }
  });

  // --- Eraserbot / Schema Bot PR Monitor Run Audit Log ---
  app.get('/api/schema/monitors/runs', requireAuth('read'), async (_req, res) => {
    try {
      const store = await loadSchemaPlatformStore(dataDir);
      res.json({ ok: true, runs: store.runs });
    } catch {
      res.status(500).json({ error: 'Unable to load monitor runs.' });
    }
  });

  // --- Eraserbot / Schema Bot PR Monitors ---
  app.get('/api/schema/monitors', requireAuth('read'), async (_req, res) => {
    try {
      const store = await loadSchemaPlatformStore(dataDir);
      res.json({ ok: true, monitors: store.monitors });
    } catch {
      res.status(500).json({ error: 'Unable to load monitors.' });
    }
  });

  app.post('/api/schema/monitors', requireAuth('read-write'), async (req, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const name = safeString(body.name, 120);
      const repo = safeString(body.repo, 200);
      const prompt = safeString(body.prompt, 2000);
      if (!name || !repo) {
        res.status(400).json({ error: 'Monitor name and repository are required.' });
        return;
      }
      const paths = Array.isArray(body.paths)
        ? body.paths.map((p) => safeString(p, 200)).filter(Boolean).slice(0, 20)
        : [];
      const now = new Date().toISOString();
      const record: SchemaMonitorRecord = {
        id: `mon_${crypto.randomBytes(6).toString('hex')}`,
        name,
        repo,
        prompt: prompt || 'Map production VPC, ingress, API services, and primary databases.',
        paths,
        saveToGit: Boolean(body.saveToGit),
        active: true,
        createdAt: now,
        updatedAt: now,
      };
      const store = await loadSchemaPlatformStore(dataDir);
      store.monitors = [record, ...store.monitors];
      await saveSchemaPlatformStore(dataDir, store);
      res.status(201).json({ ok: true, monitor: record });
    } catch {
      res.status(500).json({ error: 'Unable to create monitor.' });
    }
  });

  app.patch('/api/schema/monitors/:id', requireAuth('read-write'), async (req, res) => {
    try {
      const id = safeString(req.params.id, 64);
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const store = await loadSchemaPlatformStore(dataDir);
      const idx = store.monitors.findIndex((m) => m.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Monitor not found.' });
        return;
      }
      const prev = store.monitors[idx];
      const updated: SchemaMonitorRecord = {
        ...prev,
        name: body.name !== undefined ? safeString(body.name, 120) || prev.name : prev.name,
        repo: body.repo !== undefined ? safeString(body.repo, 200) || prev.repo : prev.repo,
        prompt: body.prompt !== undefined ? safeString(body.prompt, 2000) || prev.prompt : prev.prompt,
        saveToGit: typeof body.saveToGit === 'boolean' ? body.saveToGit : prev.saveToGit,
        active: typeof body.active === 'boolean' ? body.active : prev.active,
        updatedAt: new Date().toISOString(),
      };
      store.monitors[idx] = updated;
      await saveSchemaPlatformStore(dataDir, store);
      res.json({ ok: true, monitor: updated });
    } catch {
      res.status(500).json({ error: 'Unable to update monitor.' });
    }
  });

  app.delete('/api/schema/monitors/:id', requireAuth('read-write'), async (req, res) => {
    try {
      const id = safeString(req.params.id, 64);
      const store = await loadSchemaPlatformStore(dataDir);
      const next = store.monitors.filter((m) => m.id !== id);
      if (next.length === store.monitors.length) {
        res.status(404).json({ error: 'Monitor not found.' });
        return;
      }
      store.monitors = next;
      await saveSchemaPlatformStore(dataDir, store);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete monitor.' });
    }
  });

  app.post('/api/schema/monitors/:id/run', requireAuth('read-write'), async (req, res) => {
    try {
      const id = safeString(req.params.id, 64);
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const store = await loadSchemaPlatformStore(dataDir);
      const monitor = store.monitors.find((m) => m.id === id);
      if (!monitor) {
        res.status(404).json({ ok: false, error: 'Monitor not found.' });
        return;
      }
      const result = await runEraserbotPipeline({
        repo: monitor.repo,
        prNumber: typeof body.prNumber === 'number' ? body.prNumber : undefined,
        branch: safeString(body.branch, 120) || undefined,
        title: monitor.name,
        unifiedDiff: typeof body.unifiedDiff === 'string' ? body.unifiedDiff.slice(0, 250_000) : undefined,
        changedFiles: Array.isArray(body.changedFiles)
          ? body.changedFiles.map((f) => safeString(f, 200)).filter(Boolean).slice(0, 100)
          : undefined,
        saveToGit: typeof body.saveToGit === 'boolean' ? body.saveToGit : monitor.saveToGit,
        githubToken: process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN,
      });
      await withPlatformStoreLock(dataDir, async () => {
        const fresh = await loadSchemaPlatformStore(dataDir);
        const idx = fresh.monitors.findIndex((m) => m.id === id);
        if (idx >= 0) {
          fresh.monitors[idx] = {
            ...fresh.monitors[idx],
            lastRunAt: new Date().toISOString(),
            lastStatus: result.entities.length > 0 ? 'updated' : 'no_arch_change',
            ...(result.prNumber ? { lastPrNumber: result.prNumber } : {}),
          };
        }
        fresh.runs = [
          {
            id: `run_${crypto.randomBytes(6).toString('hex')}`,
            deliveryId: `manual_${Date.now()}`,
            repo: monitor.repo,
            event: result.mode === 'live-github' ? 'manual_pr_fetch' : 'manual_dry_run',
            prNumber: result.prNumber,
            changedFilesCount: result.filesAnalyzed,
            matchedMonitors: result.entities.length > 0 ? 1 : 0,
            commentPosted: false,
            signatureVerified: result.mode === 'live-github',
            timestamp: new Date().toISOString(),
          },
          ...(fresh.runs || []),
        ].slice(0, 100);
        await saveSchemaPlatformStore(dataDir, fresh);
      });
      res.json({ ok: true, result });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Pipeline run failed.' });
    }
  });

  // --- API Tokens (SHA-256 hashed at rest; plaintext shown once on creation) ---
  app.get('/api/schema/tokens', requireAuth('read'), async (_req, res) => {
    try {
      const store = await loadSchemaPlatformStore(dataDir);
      res.json({
        ok: true,
        tokens: store.tokens.map(({ id, label, prefix, scope, expiresAt, lastUsedAt, createdAt }) => ({
          id,
          label,
          prefix,
          scope: scope || 'read-write',
          expiresAt: expiresAt || null,
          lastUsedAt: lastUsedAt || null,
          createdAt,
        })),
      });
    } catch {
      res.status(500).json({ error: 'Unable to load API tokens.' });
    }
  });

  app.post('/api/schema/tokens', requireAuth('read-write'), async (req, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const label = safeString(body.label, 80) || 'CI / Diagramming Token';
      const secret = `cs_${crypto.randomBytes(24).toString('base64url')}`;
      const prefix = secret.slice(0, 10);
      const rawScope = safeString(body.scope, 20);
      const scope: 'read' | 'read-write' | 'admin' =
        rawScope === 'read' || rawScope === 'admin' ? rawScope : 'read-write';
      const expiresInDays = Number(body.expiresInDays);
      const expiresAt =
        Number.isFinite(expiresInDays) && expiresInDays > 0 && expiresInDays <= 365
          ? new Date(Date.now() + expiresInDays * 86_400_000).toISOString()
          : undefined;
      const record: SchemaTokenRecord = {
        id: `tok_${crypto.randomBytes(6).toString('hex')}`,
        label,
        prefix,
        tokenHash: hashToken(secret),
        scope,
        expiresAt,
        createdAt: new Date().toISOString(),
      };
      await withPlatformStoreLock(dataDir, async () => {
        const store = await loadSchemaPlatformStore(dataDir);
        store.tokens = [record, ...store.tokens];
        await saveSchemaPlatformStore(dataDir, store);
      });
      res.status(201).json({
        ok: true,
        token: {
          id: record.id,
          label: record.label,
          prefix: record.prefix,
          scope: record.scope,
          expiresAt: record.expiresAt || null,
          createdAt: record.createdAt,
        },
        secret,
      });
    } catch {
      res.status(500).json({ error: 'Unable to create API token.' });
    }
  });

  app.delete('/api/schema/tokens/:id', requireAuth('read-write'), async (req, res) => {
    try {
      const id = safeString(req.params.id, 64);
      const store = await loadSchemaPlatformStore(dataDir);
      const next = store.tokens.filter((t) => t.id !== id);
      if (next.length === store.tokens.length) {
        res.status(404).json({ error: 'Token not found.' });
        return;
      }
      store.tokens = next;
      await saveSchemaPlatformStore(dataDir, store);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to revoke API token.' });
    }
  });

  // --- Structured Data Source Importer (parse + persist real ArchModelRecords) ---
  app.post('/api/schema/models/import', requireAuth('read-write'), async (req, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const rawFormatInput = safeString(body.format, 20).toLowerCase();
      const sourceLabel = safeString(body.sourceLabel, 120) || `import.${rawFormatInput || 'json'}`;
      const rawContent = typeof body.content === 'string' ? body.content.slice(0, 250_000) : '';
      const commit = Boolean(body.commit);

      let effectiveFormat: ArchImportFormat = 'json';
      let effectiveContent = rawContent;
      if (rawFormatInput === 'yaml' || rawFormatInput === 'yml') {
        effectiveFormat = 'json';
        effectiveContent = parseYamlModelsToJson(rawContent);
      } else if (VALID_IMPORT_FORMATS.has(rawFormatInput as ArchImportFormat)) {
        effectiveFormat = rawFormatInput as ArchImportFormat;
      } else {
        res.status(400).json({ ok: false, error: `Unsupported import format: ${rawFormatInput || 'missing'}` });
        return;
      }

      if (!rawContent.trim()) {
        res.status(400).json({ ok: false, error: 'Import content cannot be empty.' });
        return;
      }

      const gov = await loadServerSchemaGovernance(dataDir);
      const { records, warnings } = parseSchemaImportToModels(effectiveContent, effectiveFormat, sourceLabel);
      const preview = computeImportDiffPreview(gov.models, records, effectiveFormat, sourceLabel, warnings);

      let importedCount = 0;
      if (commit && records.length > 0) {
        const byKey = new Map(gov.models.map((m) => [m.key, m]));
        const now = new Date().toISOString();
        for (const rec of records) {
          const recKey = rec.key || slugifyModelKey(rec.name || 'model');
          const prev = byKey.get(recKey);
          if (prev) {
            byKey.set(recKey, {
              ...prev,
              ...rec,
              key: recKey,
              id: prev.id,
              rev: prev.rev + 1,
              createdAt: prev.createdAt,
              updatedAt: now,
              lastSyncedAt: now,
            });
          } else {
            const normalized: ArchModelRecord = {
              id: rec.id || `mod_${crypto.randomBytes(6).toString('hex')}`,
              key: recKey,
              name: rec.name || recKey,
              kind: rec.kind || 'Component',
              systemGroup: rec.systemGroup || 'Imported',
              description: rec.description || '',
              owner: rec.owner || 'Unassigned',
              capability: rec.capability || '',
              criticality: rec.criticality || 'Tier 2',
              lifecycle: rec.lifecycle || 'active',
              environment: rec.environment || 'production',
              region: rec.region || 'us-east-1',
              vpcName: rec.vpcName || 'main-vpc',
              subnetTier: rec.subnetTier || 'app',
              database: rec.database || '',
              runtime: rec.runtime || '',
              slaTarget: rec.slaTarget || '',
              tags: Array.isArray(rec.tags) ? rec.tags : [effectiveFormat],
              source: rec.source || 'csv',
              sourceRef: rec.sourceRef || sourceLabel,
              lastSyncedAt: now,
              connections: Array.isArray(rec.connections) ? rec.connections : [],
              linkedElementIds: Array.isArray(rec.linkedElementIds) ? rec.linkedElementIds : [],
              customFields: rec.customFields && typeof rec.customFields === 'object' ? rec.customFields : {},
              rev: 1,
              createdAt: now,
              updatedAt: now,
            };
            byKey.set(recKey, normalized);
          }
          importedCount += 1;
        }
        gov.models = Array.from(byKey.values());
        await saveServerSchemaGovernance(dataDir, gov);
      }

      res.json({
        ok: true,
        committed: commit,
        importedCount,
        totalModels: gov.models.length,
        preview,
        records,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to import models.',
      });
    }
  });

  // --- Model Context Protocol (MCP) Discovery & Tool Listing ---
  const mcpPaths = mountMcp ? ['/api/mcp', '/api/schema/mcp'] : ['/api/schema/mcp'];
  app.get(mcpPaths, (_req, res) => {
    res.json({
      ok: true,
      name: 'calque-schema-mcp',
      version: '1.0.0',
      transport: 'http',
      protocolVersion: '2024-11-05',
      tools: PLATFORM_MCP_TOOLS,
    });
  });

  app.post(mcpPaths, requireAuth('read'), async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const method = safeString(body.method, 64);
    const id = body.id ?? null;

    if (method === 'initialize') {
      res.json({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: 'calque-schema-mcp', version: '1.0.0' },
        },
      });
      return;
    }

    if (method === 'tools/list') {
      res.json({
        jsonrpc: '2.0',
        id,
        result: { tools: PLATFORM_MCP_TOOLS },
      });
      return;
    }

    if (method === 'tools/call') {
      const params = (body.params && typeof body.params === 'object' ? body.params : {}) as Record<string, unknown>;
      const toolName = safeString(params.name, 80);
      const args = (params.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Record<string, unknown>;
      try {
        const outcome = await executeSchemaMcpTool(dataDir, toolName, args);
        if (!outcome.ok) {
          res.json({
            jsonrpc: '2.0',
            id,
            error: { code: outcome.code, message: outcome.message },
          });
          return;
        }
        res.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(outcome.payload, null, 2) }],
          },
        });
      } catch (err) {
        res.json({
          jsonrpc: '2.0',
          id,
          error: { code: -32603, message: err instanceof Error ? err.message : 'Internal MCP execution error.' },
        });
      }
      return;
    }

    res.status(400).json({
      jsonrpc: '2.0',
      id,
      error: { code: -32600, message: `Unsupported MCP method: ${method || 'missing'}` },
    });
  });

  // --- Dry-run monitor path matcher ---
  app.post('/api/schema/monitors/test', requireAuth('read'), async (req, res) => {
    try {
      const changedFiles = Array.isArray(req.body?.changedFiles)
        ? req.body.changedFiles.map((f: unknown) => safeString(f, 300)).filter(Boolean)
        : [];
      const repoFilter = safeString(req.body?.repo, 200).toLowerCase();
      const store = await loadSchemaPlatformStore(dataDir);
      const matches = store.monitors
        .filter((m) => m.active && (!repoFilter || m.repo.toLowerCase() === repoFilter))
        .filter((m) => matchMonitorPaths(m.paths, changedFiles))
        .map((m) => ({ id: m.id, name: m.name, repo: m.repo, paths: m.paths, saveToGit: m.saveToGit }));
      res.json({ ok: true, changedFiles, matchedCount: matches.length, matches });
    } catch {
      res.status(500).json({ error: 'Unable to test monitor paths.' });
    }
  });

  // --- Eraserbot GitHub / Git PR Webhook (raw-byte HMAC, idempotent delivery dedupe, push+PR support, run audit log) ---
  app.post(['/api/webhooks/github', '/api/webhooks/github/eraserbot'], async (req, res) => {
    try {
      const secret = process.env.GITHUB_WEBHOOK_SECRET || '';
      const raw =
        typeof (req as { rawBody?: string }).rawBody === 'string'
          ? (req as { rawBody?: string }).rawBody!
          : JSON.stringify(req.body || {});
      if (secret) {
        const sig = req.header('x-hub-signature-256');
        if (!verifyGitHubSignature(raw, sig, secret)) {
          res.status(401).json({ error: 'Invalid webhook signature.' });
          return;
        }
      }
      const deliveryId = safeString(req.header('x-github-delivery'), 100) || undefined;
      const eventName = safeString(req.header('x-github-event'), 60) || 'pull_request';
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const repoObj = (body.repository && typeof body.repository === 'object' ? body.repository : {}) as Record<string, unknown>;
      const repoFull = safeString(repoObj.full_name, 200);
      const prObj = (body.pull_request && typeof body.pull_request === 'object' ? body.pull_request : {}) as Record<string, unknown>;
      const prNumber = typeof prObj.number === 'number' ? prObj.number : undefined;

      // Collect changed files across explicit changed_files, head_commit, or commits[] push payloads
      const fileSet = new Set<string>();
      if (Array.isArray(body.changed_files)) {
        for (const f of body.changed_files) {
          const s = safeString(f, 300);
          if (s) fileSet.add(s);
        }
      }
      const pushCommitSources: Array<Record<string, unknown>> = [];
      if (body.head_commit && typeof body.head_commit === 'object') {
        pushCommitSources.push(body.head_commit as Record<string, unknown>);
      }
      if (Array.isArray(body.commits)) {
        for (const c of body.commits) {
          if (c && typeof c === 'object') pushCommitSources.push(c as Record<string, unknown>);
        }
      }
      for (const c of pushCommitSources) {
        for (const field of ['added', 'modified', 'removed'] as const) {
          const arr = c[field];
          if (Array.isArray(arr)) {
            for (const f of arr) {
              const s = safeString(f, 300);
              if (s) fileSet.add(s);
            }
          }
        }
      }
      const changedFiles = Array.from(fileSet);

      const outcome = await withPlatformStoreLock(dataDir, async () => {
        const store = await loadSchemaPlatformStore(dataDir);
        if (deliveryId && store.seenDeliveries.includes(deliveryId)) {
          return { duplicate: true as const, matched: [] as SchemaMonitorRecord[] };
        }
        const matched: SchemaMonitorRecord[] = [];
        const now = new Date().toISOString();

        store.monitors = store.monitors.map((m) => {
          if (!m.active) return m;
          const repoMatches = !repoFull || m.repo.toLowerCase() === repoFull.toLowerCase();
          if (!repoMatches) return m;
          const pathMatches = matchMonitorPaths(m.paths, changedFiles.length ? changedFiles : ['*']);
          if (!pathMatches && changedFiles.length > 0) return m;
          const updated: SchemaMonitorRecord = {
            ...m,
            lastRunAt: now,
            lastStatus: changedFiles.length > 0 ? 'updated' : 'no_arch_change',
            lastPrNumber: prNumber,
            updatedAt: now,
          };
          matched.push(updated);
          return updated;
        });

        if (deliveryId) {
          store.seenDeliveries = [deliveryId, ...store.seenDeliveries].slice(0, 200);
        }

        const runRecord: SchemaMonitorRunRecord = {
          id: `run_${crypto.randomBytes(6).toString('hex')}`,
          deliveryId,
          event: eventName,
          repo: repoFull || 'unknown',
          prNumber,
          changedFilesCount: changedFiles.length,
          matchedMonitors: matched.length,
          signatureVerified: Boolean(secret),
          commentPosted: false,
          timestamp: now,
        };
        store.runs = [runRecord, ...store.runs].slice(0, 100);
        await saveSchemaPlatformStore(dataDir, store);
        return { duplicate: false as const, matched, runId: runRecord.id };
      });

      if (outcome.duplicate) {
        res.json({ ok: true, duplicate: true, matchedMonitors: 0 });
        return;
      }

      const commentBody =
        outcome.matched.length === 0
          ? 'No active Schema monitors matched this Pull Request.'
          : [
              '### Calque Schema Bot Update',
              `Matched **${outcome.matched.length}** architecture monitor(s)${prNumber ? ` on PR #${prNumber}` : ''}:`,
              ...outcome.matched.map((m) => `- **${m.name}** (\`${m.repo}\`) — status: \`${m.lastStatus}\``),
            ].join('\n');

      const prCommentResult =
        outcome.matched.length > 0 && prNumber
          ? await postGitHubPrComment(
              repoFull,
              prNumber,
              commentBody,
              process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN
            )
          : { posted: false, reason: outcome.matched.length === 0 ? 'No matching monitors' : 'No PR number' };

      if (prCommentResult.posted && outcome.runId) {
        await withPlatformStoreLock(dataDir, async () => {
          const store = await loadSchemaPlatformStore(dataDir);
          const target = store.runs.find((r) => r.id === outcome.runId);
          if (target) {
            target.commentPosted = true;
            await saveSchemaPlatformStore(dataDir, store);
          }
        });
      }

      res.json({
        ok: true,
        duplicate: false,
        runId: outcome.runId,
        matchedMonitors: outcome.matched.length,
        signatureVerified: Boolean(secret),
        commentBody,
        commentPosted: prCommentResult.posted,
        commentPostReason: prCommentResult.reason,
        commentUrl: prCommentResult.commentUrl,
      });
    } catch {
      res.status(500).json({ error: 'Unable to process GitHub webhook.' });
    }
  });

  // --- Immutable Server-Side Version Snapshots (SQLite-backed) ---
  interface SchemaVersionRecord {
    id: string;
    sceneId: string;
    rev: number;
    label: string;
    author: string;
    elementCount: number;
    elements: Array<Record<string, unknown>>;
    proposalMarkdown: string;
    architectureDsl: string;
    createdAt: string;
  }

  const cleanSceneKey = (raw: string) => raw.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 120);

  app.get('/api/schema/versions/:sceneId', requireAuth('read'), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ''));
    if (!sceneId) {
      res.status(400).json({ ok: false, error: 'Valid sceneId is required.' });
      return;
    }
    const storage = getStorageAdapter({ dataDir });
    const list = storage.get<SchemaVersionRecord[]>('schema_versions', sceneId) || [];
    res.json({
      ok: true,
      sceneId,
      versions: list.map(({ elements: _e, proposalMarkdown: _m, architectureDsl: _d, ...meta }) => meta),
    });
  });

  app.post('/api/schema/versions/:sceneId', requireAuth('read-write'), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ''));
    if (!sceneId) {
      res.status(400).json({ ok: false, error: 'Valid sceneId is required.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const elements = Array.isArray(body.elements)
      ? (body.elements.slice(0, 2000) as Array<Record<string, unknown>>)
      : [];
    const label = safeString(body.label, 120) || 'Checkpoint';
    const author = safeString(body.author, 80) || 'Schema User';
    const proposalMarkdown = typeof body.proposalMarkdown === 'string' ? body.proposalMarkdown.slice(0, 200_000) : '';
    const architectureDsl = typeof body.architectureDsl === 'string' ? body.architectureDsl.slice(0, 120_000) : '';
    const storage = getStorageAdapter({ dataDir });
    const created = storage.transaction(() => {
      const existing = storage.get<SchemaVersionRecord[]>('schema_versions', sceneId) || [];
      const nextRev = existing.reduce((max, v) => Math.max(max, v.rev || 0), 0) + 1;
      const rec: SchemaVersionRecord = {
        id: `ver_${crypto.randomBytes(6).toString('hex')}`,
        sceneId,
        rev: nextRev,
        label,
        author,
        elementCount: elements.length,
        elements,
        proposalMarkdown,
        architectureDsl,
        createdAt: new Date().toISOString(),
      };
      storage.set('schema_versions', sceneId, [rec, ...existing].slice(0, 100));
      return rec;
    });
    const { elements: _e, proposalMarkdown: _m, architectureDsl: _d, ...meta } = created;
    res.status(201).json({ ok: true, version: meta });
  });

  app.get('/api/schema/versions/:sceneId/:versionId', requireAuth('read'), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ''));
    const versionId = safeString(req.params.versionId, 64);
    const storage = getStorageAdapter({ dataDir });
    const list = storage.get<SchemaVersionRecord[]>('schema_versions', sceneId) || [];
    const found = list.find((v) => v.id === versionId);
    if (!found) {
      res.status(404).json({ ok: false, error: 'Version snapshot not found.' });
      return;
    }
    res.json({ ok: true, version: found });
  });

  app.get('/api/schema/versions/:sceneId/:fromId/diff/:toId', requireAuth('read'), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ''));
    const fromId = safeString(req.params.fromId, 64);
    const toId = safeString(req.params.toId, 64);
    const storage = getStorageAdapter({ dataDir });
    const list = storage.get<SchemaVersionRecord[]>('schema_versions', sceneId) || [];
    const fromVer = list.find((v) => v.id === fromId);
    const toVer = list.find((v) => v.id === toId);
    if (!fromVer || !toVer) {
      res.status(404).json({ ok: false, error: 'One or both version snapshots not found.' });
      return;
    }
    const fromMap = new Map(fromVer.elements.map((e) => [String(e.id || ''), JSON.stringify(e)]));
    const toMap = new Map(toVer.elements.map((e) => [String(e.id || ''), JSON.stringify(e)]));
    let added = 0;
    let removed = 0;
    let changed = 0;
    for (const [id, raw] of toMap.entries()) {
      if (!fromMap.has(id)) added += 1;
      else if (fromMap.get(id) !== raw) changed += 1;
    }
    for (const id of fromMap.keys()) {
      if (!toMap.has(id)) removed += 1;
    }
    res.json({
      ok: true,
      fromRev: fromVer.rev,
      toRev: toVer.rev,
      addedCount: added,
      removedCount: removed,
      changedCount: changed,
      markdownChanged: fromVer.proposalMarkdown !== toVer.proposalMarkdown,
      dslChanged: fromVer.architectureDsl !== toVer.architectureDsl,
    });
  });

  app.delete('/api/schema/versions/:sceneId/:versionId', requireAuth('read-write'), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ''));
    const versionId = safeString(req.params.versionId, 64);
    const storage = getStorageAdapter({ dataDir });
    const deleted = storage.transaction(() => {
      const list = storage.get<SchemaVersionRecord[]>('schema_versions', sceneId) || [];
      const next = list.filter((v) => v.id !== versionId);
      if (next.length === list.length) return false;
      storage.set('schema_versions', sceneId, next);
      return true;
    });
    if (!deleted) {
      res.status(404).json({ ok: false, error: 'Version snapshot not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Persistent Server-Side Schema AI Chat Threads (SQLite-backed) ---
  interface SchemaChatThread {
    id: string;
    title: string;
    sceneId?: string;
    messages: Array<{ role: 'user' | 'assistant'; text: string; createdAt: string }>;
    updatedAt: string;
  }

  app.get('/api/schema/chats', requireAuth('read'), (_req, res) => {
    const storage = getStorageAdapter({ dataDir });
    const rows = storage.list<SchemaChatThread>('schema_chats');
    res.json({ ok: true, chats: rows.map((r) => r.value) });
  });

  app.post('/api/schema/chats', requireAuth('read-write'), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const storage = getStorageAdapter({ dataDir });
    const id = safeString(body.id, 64) || `chat_${crypto.randomBytes(6).toString('hex')}`;
    const existing = storage.get<SchemaChatThread>('schema_chats', id);
    const role: 'user' | 'assistant' = body.role === 'assistant' ? 'assistant' : 'user';
    const text = safeString(body.text, 8000);
    if (!text) {
      res.status(400).json({ ok: false, error: 'Message "text" is required.' });
      return;
    }
    const now = new Date().toISOString();
    const thread: SchemaChatThread = {
      id,
      title: safeString(body.title, 120) || existing?.title || text.slice(0, 60),
      sceneId: safeString(body.sceneId, 120) || existing?.sceneId,
      messages: [
        ...(existing?.messages || []),
        { role, text, createdAt: now },
      ].slice(-100),
      updatedAt: now,
    };
    storage.set('schema_chats', id, thread);
    res.status(existing ? 200 : 201).json({ ok: true, chat: thread });
  });

  app.delete('/api/schema/chats/:id', requireAuth('read-write'), (req, res) => {
    const id = safeString(req.params.id, 64);
    const storage = getStorageAdapter({ dataDir });
    if (!storage.delete('schema_chats', id)) {
      res.status(404).json({ ok: false, error: 'Chat thread not found.' });
      return;
    }
    res.json({ ok: true });
  });
}
