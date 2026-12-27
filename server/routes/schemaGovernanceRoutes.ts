import type { Express, Request, RequestHandler } from 'express';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import type { AuthorizedAiResult } from './studioAiRoutes.ts';
import { getStorageAdapter, migrateJsonFileToStorage } from '../../packages/storage/src/index.ts';
import {
  buildStarterGovernanceRules,
  computeImportDiffPreview,
  computeProposalBomDelta,
  computeReviewCategorySummary,
  evaluateGovernanceRules,
  parseSchemaImportToModels,
  slugifyModelKey,
} from '../../src/utils/schemaGovernanceEngine.ts';
import { evaluateEraserbotPrTrigger } from '../../src/utils/eraserPhase7McpAndGitEngine.ts';
import {
  ARCH_RULE_CATEGORY_META,
  type ArchImportFormat,
  type ArchModelRecord,
  type ArchProposalRecord,
  type ArchReviewFinding,
  type ArchRuleCategory,
  type ArchRuleRecord,
} from '../../src/types/schemaGovernance.ts';

export interface ServerSchemaGovernanceState {
  models: ArchModelRecord[];
  rules: ArchRuleRecord[];
  proposals: ArchProposalRecord[];
  updatedAt: string;
}

const VALID_CATEGORIES = new Set<ArchRuleCategory>(
  ARCH_RULE_CATEGORY_META.map((c) => c.id)
);

const VALID_IMPORT_FORMATS = new Set<ArchImportFormat>([
  'sql',
  'prisma',
  'terraform',
  'openapi',
  'csv',
  'json',
]);

const DEFAULT_MONITORED_GLOBS = [
  '**/*.tf',
  '**/*.tfvars',
  '**/terraform.tfstate*',
  '**/prisma/schema.prisma',
  '**/*.sql',
  '**/openapi*.json',
  '**/openapi*.yaml',
  '**/openapi*.yml',
  '**/docker-compose*.yml',
  '**/k8s/**/*.yaml',
  '**/infra/**/*',
];

function resolveGovernanceFile(dataDir: string): string {
  const root = path.resolve(dataDir);
  const target = path.resolve(root, 'schema-governance.json');
  if (!target.startsWith(root + path.sep)) {
    throw new Error('Invalid governance store path.');
  }
  return target;
}

const govStoreLocks = new Map<string, Promise<unknown>>();

export function withGovernanceStoreLock<T>(dataDir: string, fn: () => Promise<T>): Promise<T> {
  const key = path.resolve(dataDir);
  const prev = govStoreLocks.get(key) || Promise.resolve();
  const next = prev.catch(() => undefined).then(fn);
  govStoreLocks.set(key, next.finally(() => {
    if (govStoreLocks.get(key) === next) govStoreLocks.delete(key);
  }));
  return next;
}

export async function loadServerSchemaGovernance(
  dataDir: string
): Promise<ServerSchemaGovernanceState> {
  const storage = getStorageAdapter({ dataDir });
  const legacyPath = resolveGovernanceFile(dataDir);
  const parsed =
    migrateJsonFileToStorage<Partial<ServerSchemaGovernanceState>>(storage, 'schema', 'governance', legacyPath) ||
    storage.get<Partial<ServerSchemaGovernanceState>>('schema', 'governance');
  if (!parsed) {
    return {
      models: [],
      rules: [],
      proposals: [],
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    models: Array.isArray(parsed.models) ? parsed.models : [],
    rules: Array.isArray(parsed.rules) ? parsed.rules : [],
    proposals: Array.isArray(parsed.proposals) ? parsed.proposals : [],
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
  };
}

export async function saveServerSchemaGovernance(
  dataDir: string,
  state: ServerSchemaGovernanceState
): Promise<void> {
  const storage = getStorageAdapter({ dataDir });
  const payload: ServerSchemaGovernanceState = {
    models: state.models.slice(0, 500),
    rules: state.rules.slice(0, 200),
    proposals: state.proposals.slice(0, 120),
    updatedAt: new Date().toISOString(),
  };
  storage.set('schema', 'governance', payload);
}

function cleanJsonText(raw: string): string {
  return raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function safeModelContext(models: ArchModelRecord[]): string {
  return JSON.stringify(
    models.slice(0, 80).map((m) => ({
      key: m.key,
      name: m.name,
      kind: m.kind,
      owner: m.owner,
      criticality: m.criticality,
      lifecycle: m.lifecycle,
      region: m.region,
      vpcName: m.vpcName,
      subnetTier: m.subnetTier,
      runtime: m.runtime,
      database: m.database,
      slaTarget: m.slaTarget,
      tags: m.tags,
      connections: m.connections.map((c) => `${c.verb}:${c.targetModelKey}(${c.protocol || 'unspecified'})`),
      description: m.description.slice(0, 240),
    }))
  );
}

function safeRuleContext(rules: ArchRuleRecord[]): string {
  return JSON.stringify(
    rules
      .filter((r) => r.enabled)
      .slice(0, 60)
      .map((r) => ({
        code: r.code,
        title: r.title,
        category: r.category,
        severity: r.severity,
        checkKind: r.checkKind,
        description: r.description.slice(0, 240),
      }))
  );
}

function verifyGithubHmacSignature(req: Request, secret: string): boolean {
  const sigHeader = req.headers['x-hub-signature-256'];
  if (typeof sigHeader !== 'string' || !sigHeader.startsWith('sha256=')) {
    return false;
  }
  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
  const payload = rawBody ?? Buffer.from(JSON.stringify(req.body || {}), 'utf8');
  const expected =
    'sha256=' + crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const a = Buffer.from(sigHeader, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface SchemaGovernanceRoutesDeps {
  dataDir: string;
  requireAuth: (minScope?: 'read' | 'read-write' | 'admin') => RequestHandler;
  aiAssistLimiter: RequestHandler;
  resolveAuthorizedAiClient: () => Promise<AuthorizedAiResult>;
  extractCleanErrorMessage: (err: unknown, fallback: string) => string;
}

export const SCHEMA_GOVERNANCE_MCP_TOOLS = [
  {
    name: 'list_models',
    description: 'List canonical IT architecture model records from the Schema CMDB.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string' },
        region: { type: 'string' },
      },
    },
  },
  {
    name: 'get_model',
    description: 'Retrieve a single canonical architecture model record by key.',
    inputSchema: {
      type: 'object',
      properties: { key: { type: 'string' } },
      required: ['key'],
    },
  },
  {
    name: 'upsert_model',
    description: 'Create or update a canonical architecture model record (read-write scope).',
    inputSchema: {
      type: 'object',
      properties: {
        key: { type: 'string' },
        name: { type: 'string' },
        kind: { type: 'string' },
        owner: { type: 'string' },
        description: { type: 'string' },
        region: { type: 'string' },
        vpcName: { type: 'string' },
        subnetTier: { type: 'string' },
        runtime: { type: 'string' },
        database: { type: 'string' },
      },
      required: ['name'],
    },
  },
  {
    name: 'list_rules',
    description: 'List active architecture governance rules across all 8 review categories.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'list_proposals',
    description: 'List architecture change proposals and their review status.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'draft_proposal',
    description: 'Create a draft architecture proposal record with BOM delta computation.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        summary: { type: 'string' },
        planMarkdown: { type: 'string' },
        appliedRuleCodes: { type: 'array', items: { type: 'string' } },
      },
      required: ['title'],
    },
  },
  {
    name: 'get_bill_of_materials',
    description: 'Get diff-aware Bill of Materials (added/modified/removed) for a proposal.',
    inputSchema: {
      type: 'object',
      properties: { proposalId: { type: 'string' } },
      required: ['proposalId'],
    },
  },
  {
    name: 'run_review_agent',
    description: 'Execute deterministic governance review rules against current or proposal models.',
    inputSchema: {
      type: 'object',
      properties: { proposalId: { type: 'string' } },
    },
  },
] as const;

export function registerSchemaGovernanceRoutes(
  app: Express,
  deps: SchemaGovernanceRoutesDeps
): void {
  const {
    dataDir,
    requireAuth,
    aiAssistLimiter,
    resolveAuthorizedAiClient,
    extractCleanErrorMessage,
  } = deps;

  const AI_MODEL = 'gemini-helium';

  // Read/sync server-side mirror used by MCP tools
  app.get('/api/schema/governance', requireAuth('read'), async (_req, res) => {
    try {
      const state = await loadServerSchemaGovernance(dataDir);
      res.json({ ok: true, state });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: extractCleanErrorMessage(err, 'Failed to read schema governance state.'),
      });
    }
  });

  app.put('/api/schema/governance', requireAuth('read-write'), async (req, res) => {
    try {
      const body = (req.body || {}) as Partial<ServerSchemaGovernanceState>;
      const existing = await loadServerSchemaGovernance(dataDir);
      const next: ServerSchemaGovernanceState = {
        models: Array.isArray(body.models) ? body.models.slice(0, 500) : existing.models,
        rules: Array.isArray(body.rules) ? body.rules.slice(0, 200) : existing.rules,
        proposals: Array.isArray(body.proposals) ? body.proposals.slice(0, 120) : existing.proposals,
        updatedAt: new Date().toISOString(),
      };
      await saveServerSchemaGovernance(dataDir, next);
      res.json({ ok: true, updatedAt: next.updatedAt });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: extractCleanErrorMessage(err, 'Failed to persist schema governance snapshot.'),
      });
    }
  });

  // -------------------------------------------------------------------------
  // POST /api/schema/ai/review — Real AI Review Agent (8 Eraser categories)
  // -------------------------------------------------------------------------
  app.post('/api/schema/ai/review', requireAuth('read-write'), aiAssistLimiter, async (req, res) => {
    const models = Array.isArray(req.body?.models) ? (req.body.models as ArchModelRecord[]).slice(0, 120) : [];
    const rules = Array.isArray(req.body?.rules) ? (req.body.rules as ArchRuleRecord[]).slice(0, 80) : [];
    const proposal = req.body?.proposal as Partial<ArchProposalRecord> | undefined;

    if (models.length === 0 && !proposal?.planMarkdown) {
      res.status(400).json({
        ok: false,
        error: 'Provide at least one architecture model record or proposal plan to review.',
      });
      return;
    }

    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }

    const reviewSchema = {
      type: 'object',
      properties: {
        engineSummary: { type: 'string' },
        findings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              ruleCode: { type: 'string' },
              category: {
                type: 'string',
                enum: ARCH_RULE_CATEGORY_META.map((c) => c.id),
              },
              severity: { type: 'string', enum: ['must_fix', 'optional'] },
              title: { type: 'string' },
              detail: { type: 'string' },
              affectedModelKeys: { type: 'array', items: { type: 'string' } },
              suggestedFix: { type: 'string' },
            },
            required: [
              'ruleCode',
              'category',
              'severity',
              'title',
              'detail',
              'affectedModelKeys',
              'suggestedFix',
            ],
          },
        },
      },
      required: ['engineSummary', 'findings'],
    };

    const promptInput = [
      'Review the following IT architecture proposal and canonical models against the active governance rules.',
      'Only report real, concrete findings grounded in the provided data. Do not invent resources that do not exist.',
      'Prefer citing exact active rule codes when relevant (or a concise code like AI-SEC-1 for a custom risk).',
      'Return at most 10 high-signal findings spanning the 8 categories where applicable.',
      '',
      proposal?.title ? `Proposal Title: ${clampString(proposal.title, 160)}` : '',
      proposal?.planMarkdown ? `Proposal Plan:\n${clampString(proposal.planMarkdown, 6000)}` : '',
      `Active Rules:\n${safeRuleContext(rules)}`,
      `Models:\n${safeModelContext(models)}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await aiAuth.ai.interactions.create({
        model: AI_MODEL,
        store: false,
        system_instruction:
          'You are an enterprise principal architecture review agent. Evaluate models and proposals rigorously across Business fit, Business sensitivity, Documentation, Standards alignment, Security, Availability and recovery, Cost, and Modernization. Return strict JSON matching the schema.',
        input: promptInput,
        generation_config: { thinking_level: 'high' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: reviewSchema,
        },
      });

      const rawText = interaction.output_text || '';
      const parsed = JSON.parse(cleanJsonText(rawText)) as {
        engineSummary?: string;
        findings?: Array<{
          ruleCode?: string;
          category?: ArchRuleCategory;
          severity?: 'must_fix' | 'optional';
          title?: string;
          detail?: string;
          affectedModelKeys?: string[];
          suggestedFix?: string;
        }>;
      };

      const validKeys = new Set(models.map((m) => m.key));
      const aiFindings: ArchReviewFinding[] = (parsed.findings || [])
        .slice(0, 12)
        .map((f, idx) => ({
          id: `ai_find_${Date.now()}_${idx}`,
          ruleCode: clampString(f.ruleCode, 32, `AI-${idx + 1}`).toUpperCase(),
          category:
            f.category && VALID_CATEGORIES.has(f.category)
              ? f.category
              : 'standards_alignment',
          severity: f.severity === 'must_fix' ? 'must_fix' : 'optional',
          checkMode: 'ai',
          title: clampString(f.title, 140, 'AI governance observation'),
          detail: clampString(f.detail, 500, ''),
          affectedModelKeys: Array.isArray(f.affectedModelKeys)
            ? f.affectedModelKeys.map((k) => String(k)).filter((k) => validKeys.has(k) || k.length > 0).slice(0, 8)
            : [],
          suggestedFix: clampString(f.suggestedFix, 320, 'Review against active architecture policy.'),
        }));

      const deterministic = evaluateGovernanceRules(models, rules);
      const mergedFindings = [...deterministic, ...aiFindings];
      const categorySummary = computeReviewCategorySummary(mergedFindings, true);

      res.json({
        ok: true,
        model: AI_MODEL,
        engineSummary: clampString(
          parsed.engineSummary,
          400,
          `Combined ${deterministic.length} programmatic check(s) and ${aiFindings.length} AI finding(s).`
        ),
        aiFindings,
        findings: mergedFindings,
        categorySummary,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage(err, 'AI Review Agent request failed.'),
      });
    }
  });

  // -------------------------------------------------------------------------
  // POST /api/schema/ai/proposal — Real AI Proposal Drafter (Plan + Map + BOM)
  // -------------------------------------------------------------------------
  app.post('/api/schema/ai/proposal', requireAuth('read-write'), aiAssistLimiter, async (req, res) => {
    const prompt = clampString(req.body?.prompt, 2500);
    const models = Array.isArray(req.body?.models) ? (req.body.models as ArchModelRecord[]).slice(0, 80) : [];
    const rules = Array.isArray(req.body?.rules) ? (req.body.rules as ArchRuleRecord[]).slice(0, 60) : [];

    if (!prompt) {
      res.status(400).json({ ok: false, error: 'Describe the target architecture change to draft a proposal.' });
      return;
    }

    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }

    const proposalSchema = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        summary: { type: 'string' },
        planMarkdown: { type: 'string' },
        appliedRuleCodes: { type: 'array', items: { type: 'string' } },
        changes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              action: { type: 'string', enum: ['add', 'update', 'remove'] },
              key: { type: 'string' },
              name: { type: 'string' },
              kind: {
                type: 'string',
                enum: [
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
                ],
              },
              systemGroup: { type: 'string' },
              description: { type: 'string' },
              owner: { type: 'string' },
              criticality: { type: 'string', enum: ['Tier 1', 'Tier 2', 'Tier 3', 'Infra'] },
              lifecycle: { type: 'string', enum: ['planned', 'active', 'staging', 'degraded', 'deprecated', 'retired'] },
              region: { type: 'string' },
              vpcName: { type: 'string' },
              subnetTier: { type: 'string', enum: ['edge', 'public', 'app', 'data', 'isolated', 'none'] },
              database: { type: 'string' },
              runtime: { type: 'string' },
              slaTarget: { type: 'string' },
              tags: { type: 'array', items: { type: 'string' } },
              connectTo: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    targetModelKey: { type: 'string' },
                    verb: {
                      type: 'string',
                      enum: ['posts_to', 'feeds', 'reads_from', 'replicates_to', 'depends_on', 'protects'],
                    },
                    protocol: { type: 'string' },
                  },
                  required: ['targetModelKey', 'verb'],
                },
              },
            },
            required: ['action', 'key', 'name', 'kind', 'description', 'subnetTier'],
          },
        },
      },
      required: ['title', 'summary', 'planMarkdown', 'appliedRuleCodes', 'changes'],
    };

    const promptInput = [
      `Design Goal: ${prompt}`,
      '',
      'Use the existing canonical models and active rules below to draft a realistic, compliant target-state proposal.',
      'Use lowercase kebab-case keys. Set owner to "Unassigned" unless specified in the goal or existing model.',
      `Active Rules:\n${safeRuleContext(rules)}`,
      `Current Models:\n${safeModelContext(models)}`,
    ].join('\n');

    try {
      const interaction = await aiAuth.ai.interactions.create({
        model: AI_MODEL,
        store: false,
        system_instruction:
          'You are a staff cloud architect drafting an Eraser-style 3-pane architecture proposal (Plan document + target model delta + Bill of Materials). Strictly comply with active governance rules (private subnets for datastores, kebab-case keys, protocols on links, async queues/DLQs where applicable).',
        input: promptInput,
        generation_config: { thinking_level: 'high' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: proposalSchema,
        },
      });

      const parsed = JSON.parse(cleanJsonText(interaction.output_text || '')) as {
        title?: string;
        summary?: string;
        planMarkdown?: string;
        appliedRuleCodes?: string[];
        changes?: Array<Record<string, unknown>>;
      };

      const now = new Date().toISOString();
      const targetByKey = new Map<string, ArchModelRecord>(models.map((m) => [m.key, { ...m }]));

      for (const ch of (parsed.changes || []).slice(0, 24)) {
        const key = slugifyModelKey(String(ch.key || ch.name || 'resource'));
        const action = String(ch.action || 'add');
        if (action === 'remove') {
          targetByKey.delete(key);
          continue;
        }
        const prev = targetByKey.get(key);
        const rawConns = Array.isArray(ch.connectTo)
          ? (ch.connectTo as Array<{ targetModelKey?: string; verb?: string; protocol?: string }>)
          : [];
        const connections = rawConns
          .filter((c) => c && c.targetModelKey)
          .slice(0, 12)
          .map((c, idx) => ({
            id: `conn_${key}_${idx}`,
            verb: (c.verb || 'posts_to') as ArchModelRecord['connections'][number]['verb'],
            targetModelKey: slugifyModelKey(String(c.targetModelKey)),
            protocol: c.protocol ? clampString(c.protocol, 40) : undefined,
          }));

        const nextRec: ArchModelRecord = {
          id: prev?.id || `mdl_${key}`,
          key,
          name: clampString(ch.name, 120, prev?.name || key),
          kind: (ch.kind || prev?.kind || 'Service') as ArchModelRecord['kind'],
          systemGroup: clampString(ch.systemGroup, 100, prev?.systemGroup || 'Target Design'),
          description: clampString(ch.description, 800, prev?.description || ''),
          owner: clampString(ch.owner, 100, prev?.owner || 'Unassigned'),
          capability: prev?.capability || '',
          criticality: (ch.criticality || prev?.criticality || 'Tier 1') as ArchModelRecord['criticality'],
          lifecycle: (ch.lifecycle || (action === 'add' ? 'planned' : prev?.lifecycle || 'active')) as ArchModelRecord['lifecycle'],
          environment: prev?.environment || 'production',
          region: clampString(ch.region, 64, prev?.region || 'us-east-1'),
          vpcName: clampString(ch.vpcName, 80, prev?.vpcName || 'primary-vpc'),
          subnetTier: (ch.subnetTier || prev?.subnetTier || 'app') as ArchModelRecord['subnetTier'],
          database: clampString(ch.database, 100, prev?.database || ''),
          runtime: clampString(ch.runtime, 100, prev?.runtime || ''),
          slaTarget: clampString(ch.slaTarget, 80, prev?.slaTarget || ''),
          tags: Array.isArray(ch.tags)
            ? ch.tags.map((t) => clampString(t, 40)).filter(Boolean).slice(0, 12)
            : prev?.tags || [],
          source: prev?.source || 'manual',
          sourceRef: 'ai-proposal-drafter',
          lastSyncedAt: prev?.lastSyncedAt || null,
          connections: connections.length > 0 ? connections : prev?.connections || [],
          linkedElementIds: prev?.linkedElementIds || [],
          customFields: prev?.customFields || {},
          rev: prev ? prev.rev + 1 : 1,
          createdAt: prev?.createdAt || now,
          updatedAt: now,
        };
        targetByKey.set(key, nextRec);
      }

      const targetModels = Array.from(targetByKey.values());
      const bomDelta = computeProposalBomDelta(models, targetModels);

      res.json({
        ok: true,
        model: AI_MODEL,
        draft: {
          title: clampString(parsed.title, 160, 'Proposed Architecture Change'),
          summary: clampString(parsed.summary, 400, ''),
          planMarkdown: clampString(parsed.planMarkdown, 20000, `# Proposal\n\n${prompt}`),
          appliedRuleCodes: Array.isArray(parsed.appliedRuleCodes)
            ? parsed.appliedRuleCodes.map((c) => clampString(c, 32).toUpperCase()).slice(0, 20)
            : [],
          targetModels,
          bomDelta,
        },
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage(err, 'AI Proposal Drafter request failed.'),
      });
    }
  });

  // -------------------------------------------------------------------------
  // POST /api/schema/ai/rules-extract — Extract governance rules from RFC/Doc
  // -------------------------------------------------------------------------
  app.post('/api/schema/ai/rules-extract', requireAuth('read-write'), aiAssistLimiter, async (req, res) => {
    const documentText = clampString(req.body?.documentText, 12000);
    const sourceDocRef = clampString(req.body?.sourceDocRef, 140, 'pasted-policy.md');
    if (!documentText) {
      res.status(400).json({ ok: false, error: 'Paste policy, RFC, or standards Markdown to extract rules.' });
      return;
    }

    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }

    const rulesSchema = {
      type: 'object',
      properties: {
        rules: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              title: { type: 'string' },
              description: { type: 'string' },
              category: { type: 'string', enum: ARCH_RULE_CATEGORY_META.map((c) => c.id) },
              severity: { type: 'string', enum: ['must_fix', 'optional'] },
              checkKind: { type: 'string', enum: ['programmatic', 'ai', 'both'] },
              predicateKind: {
                type: 'string',
                enum: [
                  'require_owner',
                  'require_sla',
                  'require_description',
                  'require_tags',
                  'require_naming_pattern',
                  'require_private_subnet_for_data',
                  'require_boundary_for_datastores',
                  'require_protocol_labels',
                  'require_no_orphans',
                  'require_no_secrets',
                  'require_async_queue_or_dlq',
                  'require_runtime_spec',
                  'require_non_deprecated_deps',
                  'custom_ai',
                ],
              },
              predicatePattern: { type: 'string' },
              scopeTags: { type: 'array', items: { type: 'string' } },
            },
            required: ['code', 'title', 'description', 'category', 'severity', 'checkKind', 'predicateKind'],
          },
        },
      },
      required: ['rules'],
    };

    try {
      const interaction = await aiAuth.ai.interactions.create({
        model: AI_MODEL,
        store: false,
        system_instruction:
          'Extract concrete, enforceable IT architecture governance rules from the provided document. Use concise rule codes (e.g. SEC-101, STD-102, ARR-103) and map to a programmatic predicateKind when possible, otherwise custom_ai.',
        input: `Source document (${sourceDocRef}):\n\n${documentText}`,
        generation_config: { thinking_level: 'medium' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: rulesSchema,
        },
      });

      const parsed = JSON.parse(cleanJsonText(interaction.output_text || '')) as {
        rules?: Array<Record<string, unknown>>;
      };

      const now = new Date().toISOString();
      const extracted: ArchRuleRecord[] = (parsed.rules || []).slice(0, 20).map((r, idx) => {
        const code = clampString(r.code, 32, `POL-${100 + idx}`)
          .toUpperCase()
          .replace(/[^A-Z0-9_-]/g, '-');
        const rawCat = String(r.category || 'standards_alignment') as ArchRuleCategory;
        return {
          id: `rule_${code.toLowerCase()}_${Date.now()}_${idx}`,
          code,
          title: clampString(r.title, 140, code),
          description: clampString(r.description, 800, ''),
          category: VALID_CATEGORIES.has(rawCat) ? rawCat : 'standards_alignment',
          severity: r.severity === 'must_fix' ? 'must_fix' : 'optional',
          checkKind:
            r.checkKind === 'programmatic' || r.checkKind === 'ai' || r.checkKind === 'both'
              ? r.checkKind
              : 'ai',
          predicateKind: clampString(r.predicateKind, 64, 'custom_ai') as ArchRuleRecord['predicateKind'],
          predicatePattern: r.predicatePattern ? clampString(r.predicatePattern, 200) : undefined,
          scopeTags: Array.isArray(r.scopeTags)
            ? r.scopeTags.map((t) => clampString(t, 40)).filter(Boolean).slice(0, 10)
            : [],
          enabled: true,
          sourceDocRef,
          createdAt: now,
          updatedAt: now,
        };
      });

      res.json({ ok: true, model: AI_MODEL, rules: extracted });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage(err, 'Failed to extract rules from document.'),
      });
    }
  });

  // -------------------------------------------------------------------------
  // POST /api/schema/ai/map-edit — Natural-language edit on Models / Map
  // -------------------------------------------------------------------------
  app.post('/api/schema/ai/map-edit', requireAuth('read-write'), aiAssistLimiter, async (req, res) => {
    const instruction = clampString(req.body?.instruction, 1200);
    const models = Array.isArray(req.body?.models) ? (req.body.models as ArchModelRecord[]).slice(0, 80) : [];
    if (!instruction) {
      res.status(400).json({ ok: false, error: 'Enter a plain-language architecture change.' });
      return;
    }

    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }

    const editSchema = {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        upserts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              key: { type: 'string' },
              name: { type: 'string' },
              kind: {
                type: 'string',
                enum: [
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
                ],
              },
              description: { type: 'string' },
              owner: { type: 'string' },
              region: { type: 'string' },
              vpcName: { type: 'string' },
              subnetTier: { type: 'string', enum: ['edge', 'public', 'app', 'data', 'isolated', 'none'] },
              runtime: { type: 'string' },
              database: { type: 'string' },
              connectToKey: { type: 'string' },
              connectProtocol: { type: 'string' },
            },
            required: ['key', 'name', 'kind', 'subnetTier'],
          },
        },
        removeKeys: { type: 'array', items: { type: 'string' } },
      },
      required: ['summary', 'upserts', 'removeKeys'],
    };

    try {
      const interaction = await aiAuth.ai.interactions.create({
        model: AI_MODEL,
        store: false,
        system_instruction:
          'Apply the user’s plain-language edit to the canonical architecture model list. Return concise upserts and removeKeys.',
        input: `Instruction: ${instruction}\nCurrent Models:\n${safeModelContext(models)}`,
        generation_config: { thinking_level: 'medium' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: editSchema,
        },
      });

      const parsed = JSON.parse(cleanJsonText(interaction.output_text || '')) as {
        summary?: string;
        upserts?: Array<Record<string, unknown>>;
        removeKeys?: string[];
      };

      res.json({
        ok: true,
        model: AI_MODEL,
        summary: clampString(parsed.summary, 300, 'Applied architecture map edit.'),
        upserts: Array.isArray(parsed.upserts) ? parsed.upserts.slice(0, 15) : [],
        removeKeys: Array.isArray(parsed.removeKeys) ? parsed.removeKeys.map(String).slice(0, 15) : [],
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage(err, 'Failed to apply natural-language map edit.'),
      });
    }
  });

  // -------------------------------------------------------------------------
  // POST /api/schema/import/preview — Server-side Importer + Diff Preview
  // -------------------------------------------------------------------------
  app.post('/api/schema/import/preview', requireAuth('read'), (req, res) => {
    const rawFormat = clampString(req.body?.format, 20, 'sql').toLowerCase() as ArchImportFormat;
    if (!VALID_IMPORT_FORMATS.has(rawFormat)) {
      res.status(400).json({ ok: false, error: 'Unsupported import format.' });
      return;
    }
    const content = typeof req.body?.content === 'string' ? req.body.content.slice(0, 200_000) : '';
    const sourceLabel = clampString(req.body?.sourceLabel, 120, `import.${rawFormat}`);
    const existingModels = Array.isArray(req.body?.existingModels)
      ? (req.body.existingModels as ArchModelRecord[]).slice(0, 500)
      : [];

    const { records, warnings } = parseSchemaImportToModels(content, rawFormat, sourceLabel);
    const preview = computeImportDiffPreview(
      existingModels,
      records,
      rawFormat,
      sourceLabel,
      warnings
    );

    res.json({ ok: true, preview });
  });

  // -------------------------------------------------------------------------
  // POST /api/integrations/github/pr-sync — Relevance-gated PR check
  // -------------------------------------------------------------------------
  app.post('/api/integrations/github/pr-sync', async (req, res, next) => {
    const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET || '';
    const hasSig = typeof req.headers['x-hub-signature-256'] === 'string';
    if (webhookSecret && hasSig) {
      if (!verifyGithubHmacSignature(req, webhookSecret)) {
        res.status(401).json({ ok: false, error: 'Invalid GitHub webhook signature.' });
        return;
      }
      next();
      return;
    }
    requireAuth('read-write')(req, res, next);
  }, async (req, res) => {

    const body = (req.body || {}) as {
      repo?: string;
      prNumber?: number;
      title?: string;
      baseBranch?: string;
      headBranch?: string;
      defaultBranch?: string;
      changedFiles?: string[];
      monitoredGlobs?: string[];
      commitSha?: string;
    };

    const changedFiles = Array.isArray(body.changedFiles)
      ? body.changedFiles.map((f) => String(f).slice(0, 260)).slice(0, 300)
      : [];
    const monitoredGlobs =
      Array.isArray(body.monitoredGlobs) && body.monitoredGlobs.length > 0
        ? body.monitoredGlobs.map((g) => String(g).slice(0, 120)).slice(0, 40)
        : DEFAULT_MONITORED_GLOBS;

    const gate = evaluateEraserbotPrTrigger({
      changedFiles,
      monitoredGlobs,
      defaultBranch: clampString(body.defaultBranch, 80, 'main'),
      baseBranch: clampString(body.baseBranch, 80, 'main'),
      headBranch: clampString(body.headBranch, 120, 'feat/update'),
    });

    if (!gate.shouldRegenerate) {
      res.json({
        ok: true,
        skipped: true,
        creditsCharged: 0,
        matchedFiles: [],
        summary: gate.summary,
        reviewStatus: 'neutral',
      });
      return;
    }

    // Run deterministic governance check against server-stored models & rules (or starter rules)
    const gov = await loadServerSchemaGovernance(dataDir);
    const activeRules = gov.rules.length > 0 ? gov.rules : buildStarterGovernanceRules();
    const findings = evaluateGovernanceRules(gov.models, activeRules);
    const mustFixCount = findings.filter((f) => f.severity === 'must_fix').length;

    res.json({
      ok: true,
      skipped: false,
      creditsCharged: gate.creditsCharged,
      matchedFiles: gate.matchedFiles,
      summary: gate.summary,
      reviewStatus: mustFixCount > 0 ? 'changes_requested' : 'approved',
      mustFixCount,
      optionalCount: findings.length - mustFixCount,
      suggestedProposal: {
        title: clampString(body.title, 140, `PR #${body.prNumber || 0}: Architecture sync`),
        repo: clampString(body.repo, 140, 'connected-repo'),
        prNumber: Number(body.prNumber) || 0,
        branch: clampString(body.headBranch, 120, 'feat/update'),
        commitSha: clampString(body.commitSha, 64, 'HEAD'),
      },
    });
  });
}
