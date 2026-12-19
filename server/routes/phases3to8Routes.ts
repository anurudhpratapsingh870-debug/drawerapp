import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import type { PersistedWorkspacePayload } from '../../src/utils/workspaceStoreLogic.ts';
import type { ServerGovernanceStore } from '../../src/utils/serverGovernanceStore.ts';
import type { VerifiedRequestAuth } from '../../src/utils/serverAuth.ts';
import { safeAtomicWriteFile } from '../../src/utils/serverAtomicWrite.ts';
import {
  isValidLinkAccessMode,
  type FolderNode,
  type LinkAccessMode,
  type PlanTier,
  validateFolderParent,
} from '../../src/utils/eraserPhase1Core.ts';
import {
  convertDslToFreeformDiagram,
  detectCanonicalDiagramType,
  renderDiagramToSvg,
  type CanonicalDiagramType,
} from '../../src/utils/dslFacade.ts';
import {
  validateFreeformDiagramJson,
  type FreeformDiagram,
} from '../../src/utils/freeformDiagramEngine.ts';
import {
  evaluateLinkAccess,
  extractDocumentRefs,
  signEmbedToken,
  verifyEmbedToken,
  type EmbedContentItem,
} from '../../src/utils/eraserShareAndEmbedEngine.ts';
import {
  checkExportPlanGate,
  exportDiagramArtifact,
  type ExportFormatId,
} from '../../src/utils/eraserConvertersEngine.ts';
import {
  enforceBriefWordLimit,
  extractStylePaletteFromSample,
  summarizeTfStateSafely,
  validateAiAttachment,
  verifyFreeformDiagram,
  type AiPresetRecord,
  type AiRequestRecord,
  type CustomStyleRecord,
} from '../../src/utils/eraserAiPlatformEngine.ts';
import {
  DATA_SOURCE_PROVIDERS,
  carryOverMapFilters,
  encryptCredentialSecret,
  parseInventoryCsv,
  queryModelSubgraphBfs,
  stepMapFlowPlayback,
  type DataSourceProvider,
  type EncryptedEnvelope,
  type MapFlowStep,
  type ModelRecordItem,
  type ModelRelationshipItem,
} from '../../src/utils/eraserDataAndMapsEngine.ts';
import {
  FULL_MCP_TOOL_CATALOG,
  evaluateEraserbotPrTrigger,
  validateGitSyncPrRequest,
} from '../../src/utils/eraserPhase7McpAndGitEngine.ts';
import {
  buildOEmbedResponse,
  buildUsageReportSummary,
  computeCreditCharge,
  formatAuditLogEcs,
  formatAuditLogSplunkCim,
  toScimUserResource,
  validateSamlConfigFields,
  type CreditSubscriptionState,
  type EnterpriseAuditEvent,
  type ScimUserResource,
  type UsageLedgerItem,
} from '../../src/utils/eraserPhase8EnterpriseEngine.ts';

interface AuthedRequest extends Request {
  velumAuth?: VerifiedRequestAuth;
}

function safeAsync(
  fn: (req: AuthedRequest, res: Response) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    void fn(req as AuthedRequest, res).catch(next);
  };
}

export interface Phases3to8RoutesDeps {
  dataDir: string;
  requireAuth: (minScope?: 'read' | 'read-write' | 'admin') => RequestHandler;
  governanceStore: ServerGovernanceStore;
  readPersistedWorkspace: () => Promise<PersistedWorkspacePayload | null>;
  writePersistedWorkspace: (payload: PersistedWorkspacePayload) => Promise<void>;
}

const VALID_PLAN_TIERS = new Set<PlanTier>([
  'free',
  'business',
  'business_plus',
  'enterprise',
  'starter_legacy',
]);

const VALID_EXPORT_FORMATS = new Set<ExportFormatId>([
  'png',
  'jpeg',
  'svg',
  'pdf',
  'bpmn',
  'drawio',
  'visio',
  'powerpoint',
  'markdown',
  'html',
]);

const VALID_CANONICAL_TYPES = new Set<CanonicalDiagramType>([
  'freeform-diagram',
  'cloud-architecture-diagram',
  'flowchart-diagram',
  'entity-relationship-diagram',
  'sequence-diagram',
  'bpmn-diagram',
]);

interface StoredDataSource {
  id: string;
  name: string;
  provider: DataSourceProvider;
  status: 'connected' | 'pending' | 'error';
  region?: string;
  accountLabel?: string;
  encryptedCredential?: EncryptedEnvelope;
  recordCount: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredScimUser {
  id: string;
  email: string;
  displayName: string;
  active: boolean;
  updatedAt: string;
}

interface BillingStateFile {
  subscription: CreditSubscriptionState;
  ledger: UsageLedgerItem[];
}

function parsePlanTier(raw: unknown): PlanTier {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return VALID_PLAN_TIERS.has(s as PlanTier) ? (s as PlanTier) : 'business';
}

function normalizeWorkspace(raw: PersistedWorkspacePayload | null): PersistedWorkspacePayload {
  return {
    version: 1,
    updatedAt: raw?.updatedAt || new Date().toISOString(),
    scenes: Array.isArray(raw?.scenes) ? [...raw.scenes] : [],
    folders: Array.isArray(raw?.folders) ? [...raw.folders] : [],
    libraries: Array.isArray(raw?.libraries) ? [...raw.libraries] : [],
    folderContexts:
      raw?.folderContexts && typeof raw.folderContexts === 'object' ? { ...raw.folderContexts } : {},
    ...(Array.isArray(raw?.projectSpaces) ? { projectSpaces: [...raw.projectSpaces] } : {}),
    ...(Array.isArray(raw?.notifications) ? { notifications: [...raw.notifications] } : {}),
  };
}

function defaultStyleDefaults(): CustomStyleRecord['defaults'] {
  return {
    shape: {
      corners: 'rounded',
      borderStyle: 'solid',
      borderWidth: 1.5,
      align: 'center',
      iconSize: 'md',
      typeface: 'clean',
      fontSize: 'md',
    },
    group: {
      borderStyle: 'dashed',
      align: 'left',
      typeface: 'clean',
      fontSize: 'md',
    },
    relationship: {
      connectorStyle: 'elbow',
      lineStyle: 'solid',
      lineWidth: 1.5,
      endArrowhead: 'arrow',
      typeface: 'clean',
    },
  };
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function registerPhases3to8Routes(app: Express, deps: Phases3to8RoutesDeps): void {
  const { dataDir, requireAuth, governanceStore, readPersistedWorkspace, writePersistedWorkspace } = deps;

  const embedSecretFile = path.join(dataDir, 'embed-secret.key');
  const dsKeyFile = path.join(dataDir, 'ds-encryption.key');
  const revokedTokensFile = path.join(dataDir, 'revoked-embed-tokens.json');
  const presetsFile = path.join(dataDir, 'ai-presets.json');
  const stylesFile = path.join(dataDir, 'custom-styles.json');
  const aiRequestsFile = path.join(dataDir, 'ai-requests.json');
  const dataSourcesFile = path.join(dataDir, 'data-sources.json');
  const scimUsersFile = path.join(dataDir, 'scim-users.json');
  const billingFile = path.join(dataDir, 'billing-ledger.json');

  async function readJson<T>(filePath: string, fallback: T): Promise<T> {
    try {
      const raw = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  async function writeJson(filePath: string, value: unknown): Promise<void> {
    await safeAtomicWriteFile(filePath, JSON.stringify(value, null, 2), 0o600);
  }

  let cachedEmbedSecret: string | null = null;
  async function getEmbedSecret(): Promise<string> {
    const envSecret = process.env.VELUM_SESSION_SECRET?.trim();
    if (envSecret && envSecret.length >= 16) return envSecret;
    if (cachedEmbedSecret) return cachedEmbedSecret;
    try {
      const existing = (await fs.readFile(embedSecretFile, 'utf-8')).trim();
      if (existing.length >= 32) {
        cachedEmbedSecret = existing;
        return existing;
      }
    } catch {
      // generate fresh secret below
    }
    const generated = crypto.randomBytes(32).toString('hex');
    await safeAtomicWriteFile(embedSecretFile, generated, 0o600);
    cachedEmbedSecret = generated;
    return generated;
  }

  let cachedDsKey: string | null = null;
  async function getDataSourceKey(): Promise<string> {
    const envKey = process.env.DATA_SOURCE_ENCRYPTION_KEY?.trim();
    if (envKey && envKey.length >= 16) return envKey;
    if (cachedDsKey) return cachedDsKey;
    try {
      const existing = (await fs.readFile(dsKeyFile, 'utf-8')).trim();
      if (existing.length >= 32) {
        cachedDsKey = existing;
        return existing;
      }
    } catch {
      // generate fresh encryption key below
    }
    const generated = crypto.randomBytes(32).toString('hex');
    await safeAtomicWriteFile(dsKeyFile, generated, 0o600);
    cachedDsKey = generated;
    return generated;
  }

  async function readBillingState(): Promise<BillingStateFile> {
    return readJson<BillingStateFile>(billingFile, {
      subscription: {
        plan: 'business',
        monthlyIncludedCredits: 5000,
        creditsUsedThisPeriod: 0,
        usageBasedEnabled: true,
        monthlySpendCapCents: 10000,
        overageCentsThisPeriod: 0,
        costPerOverageCreditCents: 2,
      },
      ledger: [],
    });
  }

  // Middleware for SCIM endpoints: accepts SCIM_BEARER_TOKEN (timing-safe) OR admin auth.
  const adminFallbackAuth = requireAuth('admin');
  const requireScimAuth: RequestHandler = (req, res, next) => {
    const configured = process.env.SCIM_BEARER_TOKEN?.trim();
    if (configured) {
      const header = String(req.headers.authorization || '');
      const match = /^Bearer\s+(.+)$/i.exec(header);
      if (match) {
        const a = Buffer.from(match[1].trim());
        const b = Buffer.from(configured);
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          next();
          return;
        }
      }
      res.status(401).json({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:Error'],
        status: '401',
        detail: 'Valid SCIM Bearer token required.',
      });
      return;
    }
    adminFallbackAuth(req, res, next);
  };

  // =========================================================================
  // PHASE 3: Sharing (6 linkAccess modes), Signed Embed Tokens & Doc Refs
  // =========================================================================

  app.post(
    '/api/embedTokens',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const fileId = typeof req.body?.fileId === 'string' ? req.body.fileId.trim() : '';
      if (!fileId) {
        res.status(400).json({ ok: false, error: 'fileId is required.' });
        return;
      }
      const ws = normalizeWorkspace(await readPersistedWorkspace());
      const scene = ws.scenes.find(
        (s): s is Record<string, unknown> => Boolean(s && typeof s === 'object' && (s as Record<string, unknown>).id === fileId)
      );
      if (!scene) {
        res.status(404).json({ ok: false, error: 'File not found.' });
        return;
      }
      if (scene.archived === true || scene.deleted === true) {
        res.status(400).json({ ok: false, error: 'Cannot create embed token for archived or deleted file.' });
        return;
      }
      const rawContent = Array.isArray(req.body?.content) ? req.body.content : [];
      const content: EmbedContentItem[] = rawContent
        .slice(0, 20)
        .filter((it: unknown): it is EmbedContentItem => {
          if (!it || typeof it !== 'object') return false;
          const rec = it as Record<string, unknown>;
          return (rec.type === 'diagram' || rec.type === 'figure') && typeof rec.id === 'string' && rec.id.trim().length > 0;
        })
        .map((it: EmbedContentItem) => ({ type: it.type, id: it.id.trim() }));

      const secret = await getEmbedSecret();
      const apiTokenId = req.velumAuth?.tokenPrefix || req.velumAuth?.actor || 'session';
      const signed = signEmbedToken(secret, {
        fileId,
        apiTokenId,
        content,
        theme: req.body?.theme === 'dark' ? 'dark' : 'light',
        footer: req.body?.footer === 'always' || req.body?.footer === 'never' ? req.body.footer : 'auto',
        titleLink: Boolean(req.body?.titleLink),
        expiresIn:
          typeof req.body?.expiresIn === 'string' || typeof req.body?.expiresIn === 'number'
            ? req.body.expiresIn
            : '1d',
      });

      const baseUrl = `${req.protocol}://${req.get('host')}`;
      res.status(201).json({
        ok: true,
        token: signed.token,
        expiresAt: signed.expiresAt,
        embedUrl: `${baseUrl}/api/embed/${encodeURIComponent(signed.token)}`,
        payload: signed.payload,
      });
    })
  );

  app.post(
    '/api/embedTokens/revoke',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const apiTokenId = typeof req.body?.apiTokenId === 'string' ? req.body.apiTokenId.trim() : '';
      if (!apiTokenId) {
        res.status(400).json({ ok: false, error: 'apiTokenId is required.' });
        return;
      }
      const revoked = await readJson<string[]>(revokedTokensFile, []);
      const next = Array.from(new Set([...revoked, apiTokenId]));
      await writeJson(revokedTokensFile, next);
      res.json({ ok: true, revokedApiTokenIds: next });
    })
  );

  app.get(
    '/api/embed/:token',
    safeAsync(async (req, res) => {
      const rawToken = String(req.params.token || '');
      const secret = await getEmbedSecret();
      const revoked = new Set(await readJson<string[]>(revokedTokensFile, []));

      // Peek fileId only after HMAC check inside verifyEmbedToken by checking scene state dynamically
      const preCheck = verifyEmbedToken(secret, rawToken, {
        revokedApiTokenIds: revoked,
        isFilePrivate: false,
        isFileArchived: false,
        isFileDeleted: false,
      });
      if (!preCheck.ok) {
        res.status(403).json({ ok: false, error: preCheck.error });
        return;
      }
      const ws = normalizeWorkspace(await readPersistedWorkspace());
      const scene = ws.scenes.find(
        (s): s is Record<string, unknown> =>
          Boolean(s && typeof s === 'object' && (s as Record<string, unknown>).id === preCheck.payload.fileId)
      );
      if (!scene) {
        res.status(404).json({ ok: false, error: 'Embedded file no longer exists.' });
        return;
      }
      const finalCheck = verifyEmbedToken(secret, rawToken, {
        revokedApiTokenIds: revoked,
        isFilePrivate: Boolean(scene.isPrivate),
        isFileArchived: Boolean(scene.archived),
        isFileDeleted: Boolean(scene.deleted),
        isTemplateOrRef: Boolean(scene.isTemplate || scene.isReference),
      });
      if (!finalCheck.ok) {
        res.status(403).json({ ok: false, error: finalCheck.error });
        return;
      }

      const diagramsRaw = Array.isArray(scene.diagrams)
        ? (scene.diagrams as Array<Record<string, unknown>>)
        : [];
      const requestedIds = new Set(finalCheck.payload.content.map((c) => c.id));
      const filtered =
        requestedIds.size > 0
          ? diagramsRaw.filter((d) => requestedIds.has(String(d.id || '')))
          : diagramsRaw;

      const items = filtered.map((d) => {
        const dType = (String(d.diagramType || 'cloud-architecture-diagram') as CanonicalDiagramType);
        const code = typeof d.code === 'string' ? d.code : '';
        let svg = '';
        if (dType === 'freeform-diagram' && d.freeformJson) {
          svg = renderDiagramToSvg('freeform-diagram', {
            freeformDiagram: d.freeformJson as FreeformDiagram,
            theme: finalCheck.payload.theme,
            background: true,
          });
        } else if (code) {
          svg = renderDiagramToSvg(
            VALID_CANONICAL_TYPES.has(dType) ? dType : detectCanonicalDiagramType(code),
            { code, theme: finalCheck.payload.theme, background: true }
          );
        }
        return { id: String(d.id || ''), title: String(d.title || 'Diagram'), diagramType: dType, svg };
      });

      res.json({
        ok: true,
        fileId: finalCheck.payload.fileId,
        title: String(scene.title || 'Untitled File'),
        theme: finalCheck.payload.theme,
        footer: finalCheck.payload.footer,
        titleLink: finalCheck.payload.titleLink,
        items,
      });
    })
  );

  app.post(
    '/api/share/evaluate-access',
    requireAuth('read'),
    safeAsync(async (req, res) => {
      const modeRaw = req.body?.mode;
      if (!isValidLinkAccessMode(modeRaw)) {
        res.status(400).json({ ok: false, error: 'Invalid linkAccess mode.' });
        return;
      }
      const decision = evaluateLinkAccess(modeRaw as LinkAccessMode, Boolean(req.body?.isPrivate), {
        isAuthenticated: Boolean(req.body?.actor?.isAuthenticated),
        isTeamMember: Boolean(req.body?.actor?.isTeamMember),
        isSsoVerified: Boolean(req.body?.actor?.isSsoVerified),
        isAdmin: Boolean(req.body?.actor?.isAdmin),
      });
      res.json({ ok: true, decision });
    })
  );

  app.post(
    '/api/docs/extract-refs',
    requireAuth('read'),
    safeAsync(async (req, res) => {
      const markdown = typeof req.body?.markdown === 'string' ? req.body.markdown.slice(0, 200_000) : '';
      res.json({ ok: true, refs: extractDocumentRefs(markdown) });
    })
  );

  // =========================================================================
  // PHASE 4: Real Multi-Format Converters (.vsdx / .pptx / .drawio / .html)
  // =========================================================================

  app.post(
    '/api/export/diagram',
    requireAuth('read'),
    safeAsync(async (req, res) => {
      const format = String(req.body?.format || 'svg').trim().toLowerCase() as ExportFormatId;
      if (!VALID_EXPORT_FORMATS.has(format)) {
        res.status(400).json({
          ok: false,
          error: `Unsupported export format "${format}". Supported: ${Array.from(VALID_EXPORT_FORMATS).join(', ')}.`,
        });
        return;
      }
      const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 120_000) : undefined;
      const rawFreeform = req.body?.freeformDiagram || req.body?.freeformJson;
      let validatedFreeform: FreeformDiagram | undefined;
      if (rawFreeform) {
        const checked = validateFreeformDiagramJson(rawFreeform);
        if (!checked.ok || !checked.diagram) {
          res.status(400).json({ ok: false, error: 'Invalid freeformDiagram payload.', issues: checked.issues });
          return;
        }
        validatedFreeform = checked.diagram as FreeformDiagram;
      }

      const diagramTypeRaw = typeof req.body?.diagramType === 'string' ? req.body.diagramType.trim() : '';
      const diagramType: CanonicalDiagramType = VALID_CANONICAL_TYPES.has(diagramTypeRaw as CanonicalDiagramType)
        ? (diagramTypeRaw as CanonicalDiagramType)
        : validatedFreeform
        ? 'freeform-diagram'
        : code
        ? detectCanonicalDiagramType(code)
        : 'cloud-architecture-diagram';

      const billing = await readBillingState();
      const plan = req.body?.plan ? parsePlanTier(req.body.plan) : billing.subscription.plan;
      const imageQuality = Number(req.body?.imageQuality) || 1;
      const gate = checkExportPlanGate(plan, format, diagramType, imageQuality);
      if (!gate.ok) {
        res.status(gate.status).json({ ok: false, error: gate.error });
        return;
      }

      const artifact = exportDiagramArtifact({
        format,
        diagramType,
        code,
        freeformDiagram: validatedFreeform,
        theme: req.body?.theme === 'dark' ? 'dark' : 'light',
        background: req.body?.background !== false,
        title: typeof req.body?.title === 'string' ? req.body.title.slice(0, 120) : undefined,
      });

      const isBinary = artifact.data instanceof Uint8Array;
      if (req.body?.returnAs === 'file') {
        res.setHeader('Content-Type', artifact.contentType);
        res.setHeader('Content-Disposition', `attachment; filename="calque-export.${artifact.ext}"`);
        res.send(isBinary ? Buffer.from(artifact.data as Uint8Array) : artifact.data);
        return;
      }

      res.json({
        ok: true,
        format,
        diagramType,
        ext: artifact.ext,
        contentType: artifact.contentType,
        watermark: gate.watermark,
        byteLength: isBinary
          ? (artifact.data as Uint8Array).byteLength
          : Buffer.byteLength(artifact.data as string, 'utf-8'),
        encoding: isBinary ? 'base64' : 'utf-8',
        data: isBinary ? Buffer.from(artifact.data as Uint8Array).toString('base64') : artifact.data,
      });
    })
  );

  // =========================================================================
  // PHASE 5: AI Presets, Custom Styles, Non-Mutating Verify & Attachment Safety
  // =========================================================================

  app.get(
    '/api/presets',
    requireAuth('read'),
    safeAsync(async (_req, res) => {
      const presets = await readJson<AiPresetRecord[]>(presetsFile, []);
      res.json({ ok: true, presets });
    })
  );

  app.get(
    '/api/presets/:presetId',
    requireAuth('read'),
    safeAsync(async (req, res) => {
      const presets = await readJson<AiPresetRecord[]>(presetsFile, []);
      const found = presets.find((p) => p.id === req.params.presetId);
      if (!found) {
        res.status(404).json({ ok: false, error: 'Preset not found.' });
        return;
      }
      res.json({ ok: true, preset: found });
    })
  );

  app.post(
    '/api/presets',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
      if (!name) {
        res.status(400).json({ ok: false, error: 'Preset name is required.' });
        return;
      }
      const actor = req.velumAuth?.actor || 'workspace-user';
      const now = new Date().toISOString();
      const presets = await readJson<AiPresetRecord[]>(presetsFile, []);
      const preset: AiPresetRecord = {
        id: `pst_${crypto.randomBytes(6).toString('hex')}`,
        name,
        description: typeof req.body?.description === 'string' ? req.body.description.slice(0, 1000) : '',
        scope: req.body?.scope === 'organization' ? 'organization' : 'team',
        isDefault: Boolean(req.body?.isDefault),
        rules: Array.isArray(req.body?.rules)
          ? req.body.rules
              .filter((r: unknown): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
              .map((r: Record<string, unknown>) => ({
                id: typeof r.id === 'string' && r.id ? r.id : `rule_${crypto.randomBytes(4).toString('hex')}`,
                statement: String(r.statement || '').trim().slice(0, 500),
                createdBy: typeof r.createdBy === 'string' ? r.createdBy : actor,
                updatedAt: now,
              }))
              .filter((r: { statement: string }) => r.statement.length > 0)
          : [],
        templates: Array.isArray(req.body?.templates) ? req.body.templates : [],
        references: Array.isArray(req.body?.references) ? req.body.references : [],
        updatedAt: now,
      };
      const next = preset.isDefault
        ? [preset, ...presets.map((p) => ({ ...p, isDefault: false }))]
        : [preset, ...presets];
      await writeJson(presetsFile, next);
      res.status(201).json({ ok: true, preset });
    })
  );

  app.put(
    '/api/presets/:presetId',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const presets = await readJson<AiPresetRecord[]>(presetsFile, []);
      const idx = presets.findIndex((p) => p.id === req.params.presetId);
      if (idx < 0) {
        res.status(404).json({ ok: false, error: 'Preset not found.' });
        return;
      }
      const prev = presets[idx];
      const actor = req.velumAuth?.actor || 'workspace-user';
      const now = new Date().toISOString();
      const updated: AiPresetRecord = {
        ...prev,
        name: typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim().slice(0, 120) : prev.name,
        description: typeof req.body?.description === 'string' ? req.body.description.slice(0, 1000) : prev.description,
        scope: req.body?.scope === 'organization' || req.body?.scope === 'team' ? req.body.scope : prev.scope,
        isDefault: typeof req.body?.isDefault === 'boolean' ? req.body.isDefault : prev.isDefault,
        rules: Array.isArray(req.body?.rules)
          ? req.body.rules
              .filter((r: unknown): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
              .map((r: Record<string, unknown>) => ({
                id: typeof r.id === 'string' && r.id ? r.id : `rule_${crypto.randomBytes(4).toString('hex')}`,
                statement: String(r.statement || '').trim().slice(0, 500),
                createdBy: typeof r.createdBy === 'string' ? r.createdBy : actor,
                updatedAt: now,
              }))
              .filter((r: { statement: string }) => r.statement.length > 0)
          : prev.rules,
        templates: Array.isArray(req.body?.templates) ? req.body.templates : prev.templates,
        references: Array.isArray(req.body?.references) ? req.body.references : prev.references,
        updatedAt: now,
      };
      const next = presets.map((p, i) =>
        i === idx ? updated : updated.isDefault ? { ...p, isDefault: false } : p
      );
      await writeJson(presetsFile, next);
      res.json({ ok: true, preset: updated });
    })
  );

  app.delete(
    '/api/presets/:presetId',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const presets = await readJson<AiPresetRecord[]>(presetsFile, []);
      const next = presets.filter((p) => p.id !== req.params.presetId);
      if (next.length === presets.length) {
        res.status(404).json({ ok: false, error: 'Preset not found.' });
        return;
      }
      await writeJson(presetsFile, next);
      res.json({ ok: true, deletedPresetId: req.params.presetId });
    })
  );

  app.get(
    '/api/styles',
    requireAuth('read'),
    safeAsync(async (_req, res) => {
      const styles = await readJson<CustomStyleRecord[]>(stylesFile, []);
      res.json({ ok: true, styles });
    })
  );

  app.post(
    '/api/styles/extract',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const sampleText = typeof req.body?.sampleText === 'string' ? req.body.sampleText.slice(0, 120_000) : '';
      if (!sampleText.trim()) {
        res.status(400).json({ ok: false, error: 'sampleText (SVG/draw.io/JSON) is required.' });
        return;
      }
      res.json({ ok: true, palette: extractStylePaletteFromSample(sampleText) });
    })
  );

  app.post(
    '/api/styles',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
      if (!name) {
        res.status(400).json({ ok: false, error: 'Style name is required.' });
        return;
      }
      const styles = await readJson<CustomStyleRecord[]>(stylesFile, []);
      const style: CustomStyleRecord = {
        id: `sty_${crypto.randomBytes(6).toString('hex')}`,
        name,
        description: typeof req.body?.description === 'string' ? req.body.description.slice(0, 500) : '',
        isDefault: Boolean(req.body?.isDefault),
        brief: enforceBriefWordLimit(typeof req.body?.brief === 'string' ? req.body.brief : '', 300),
        palette: Array.isArray(req.body?.palette)
          ? req.body.palette
          : extractStylePaletteFromSample(typeof req.body?.sampleText === 'string' ? req.body.sampleText : ''),
        defaults: req.body?.defaults && typeof req.body.defaults === 'object' ? req.body.defaults : defaultStyleDefaults(),
        updatedAt: new Date().toISOString(),
      };
      const next = style.isDefault
        ? [style, ...styles.map((s) => ({ ...s, isDefault: false }))]
        : [style, ...styles];
      await writeJson(stylesFile, next);
      res.status(201).json({ ok: true, style });
    })
  );

  app.put(
    '/api/styles/:styleId',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const styles = await readJson<CustomStyleRecord[]>(stylesFile, []);
      const idx = styles.findIndex((s) => s.id === req.params.styleId);
      if (idx < 0) {
        res.status(404).json({ ok: false, error: 'Style not found.' });
        return;
      }
      const prev = styles[idx];
      const updated: CustomStyleRecord = {
        ...prev,
        name: typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim().slice(0, 120) : prev.name,
        description: typeof req.body?.description === 'string' ? req.body.description.slice(0, 500) : prev.description,
        isDefault: typeof req.body?.isDefault === 'boolean' ? req.body.isDefault : prev.isDefault,
        brief:
          typeof req.body?.brief === 'string'
            ? enforceBriefWordLimit(req.body.brief, 300)
            : prev.brief,
        palette: Array.isArray(req.body?.palette) ? req.body.palette : prev.palette,
        defaults: req.body?.defaults && typeof req.body.defaults === 'object' ? req.body.defaults : prev.defaults,
        updatedAt: new Date().toISOString(),
      };
      const next = styles.map((s, i) =>
        i === idx ? updated : updated.isDefault ? { ...s, isDefault: false } : s
      );
      await writeJson(stylesFile, next);
      res.json({ ok: true, style: updated });
    })
  );

  app.delete(
    '/api/styles/:styleId',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const styles = await readJson<CustomStyleRecord[]>(stylesFile, []);
      const next = styles.filter((s) => s.id !== req.params.styleId);
      if (next.length === styles.length) {
        res.status(404).json({ ok: false, error: 'Style not found.' });
        return;
      }
      await writeJson(stylesFile, next);
      res.json({ ok: true, deletedStyleId: req.params.styleId });
    })
  );

  app.post(
    '/api/diagrams/verify',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      let diagram: FreeformDiagram | null = null;
      if (req.body?.freeformDiagram || req.body?.freeformJson) {
        const checked = validateFreeformDiagramJson(req.body.freeformDiagram || req.body.freeformJson);
        if (!checked.ok || !checked.diagram) {
          res.status(400).json({ ok: false, error: 'Invalid freeform diagram payload.', issues: checked.issues });
          return;
        }
        diagram = checked.diagram as FreeformDiagram;
      } else if (typeof req.body?.code === 'string' && req.body.code.trim()) {
        diagram = convertDslToFreeformDiagram(req.body.code);
      } else {
        res.status(400).json({ ok: false, error: 'Either freeformDiagram or DSL code is required.' });
        return;
      }

      let rules = Array.isArray(req.body?.rules) ? req.body.rules : [];
      if (typeof req.body?.presetId === 'string' && req.body.presetId.trim()) {
        const presets = await readJson<AiPresetRecord[]>(presetsFile, []);
        const found = presets.find((p) => p.id === req.body.presetId);
        if (found) rules = [...rules, ...found.rules];
      }

      const verification = verifyFreeformDiagram({
        diagram,
        rules,
        modelRecordNames: Array.isArray(req.body?.modelRecordNames) ? req.body.modelRecordNames : undefined,
        standard: typeof req.body?.standard === 'string' ? req.body.standard : undefined,
      });

      const requestId = `req_${crypto.randomBytes(6).toString('hex')}`;
      const requests = await readJson<AiRequestRecord[]>(aiRequestsFile, []);
      const entry: AiRequestRecord = {
        requestId,
        prompt: `verify:${typeof req.body?.standard === 'string' ? req.body.standard : 'structure'}`,
        diagramType: 'freeform-diagram',
        mode: 'standard',
        presetId: typeof req.body?.presetId === 'string' ? req.body.presetId : null,
        styleId: null,
        templateId: null,
        priorRequestId: null,
        appliedRules: verification.appliedRuleCitations,
        policyViolations: verification.issues
          .filter((i) => i.severity === 'error')
          .map((i) => ({ ruleId: i.id, reason: i.message })),
        relevantFilePaths: [],
        creditsCharged: 0,
        status: 'completed',
        createdAt: new Date().toISOString(),
      };
      await writeJson(aiRequestsFile, [entry, ...requests].slice(0, 200));

      res.json({ ok: true, requestId, nonMutating: true, ...verification });
    })
  );

  app.post(
    '/api/attachments/validate',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const filename = typeof req.body?.filename === 'string' ? req.body.filename.trim() : '';
      if (!filename) {
        res.status(400).json({ ok: false, error: 'filename is required.' });
        return;
      }
      const sizeBytes = typeof req.body?.sizeBytes === 'number' ? req.body.sizeBytes : undefined;
      const check = validateAiAttachment({ filename, sizeBytes });
      if (!check.ok) {
        res.status(check.status).json({ ok: false, error: check.error });
        return;
      }
      let tfStateSummary = undefined;
      if (
        filename.toLowerCase().endsWith('.tfstate') &&
        typeof req.body?.content === 'string' &&
        req.body.content.trim()
      ) {
        try {
          tfStateSummary = summarizeTfStateSafely(req.body.content);
        } catch {
          res.status(400).json({ ok: false, error: 'Invalid Terraform state JSON.' });
          return;
        }
      }
      res.json({ ok: true, filename, tfStateSummary });
    })
  );

  app.get(
    '/api/ai-requests',
    requireAuth('read'),
    safeAsync(async (_req, res) => {
      const items = await readJson<AiRequestRecord[]>(aiRequestsFile, []);
      res.json({ ok: true, count: items.length, requests: items });
    })
  );

  app.get(
    '/api/ai-requests/:requestId',
    requireAuth('read'),
    safeAsync(async (req, res) => {
      const items = await readJson<AiRequestRecord[]>(aiRequestsFile, []);
      const found = items.find((r) => r.requestId === req.params.requestId);
      if (!found) {
        res.status(404).json({ ok: false, error: 'AI request log not found.' });
        return;
      }
      res.json({ ok: true, request: found });
    })
  );

  // =========================================================================
  // PHASE 6: Data Sources (AES-256-GCM), CSV Inventory, Subgraphs & Maps
  // =========================================================================

  app.get(
    '/api/data-sources',
    requireAuth('read'),
    safeAsync(async (_req, res) => {
      const sources = await readJson<StoredDataSource[]>(dataSourcesFile, []);
      // NEVER return encrypted or plaintext credential material.
      const sanitized = sources.map(({ encryptedCredential, ...rest }) => ({
        ...rest,
        hasSecret: Boolean(encryptedCredential),
      }));
      res.json({ ok: true, providers: DATA_SOURCE_PROVIDERS, dataSources: sanitized });
    })
  );

  app.post(
    '/api/data-sources',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
      const providerRaw = String(req.body?.provider || '').trim().toLowerCase();
      if (!name || !(DATA_SOURCE_PROVIDERS as readonly string[]).includes(providerRaw)) {
        res.status(400).json({
          ok: false,
          error: `Valid name and provider (${DATA_SOURCE_PROVIDERS.join(', ')}) are required.`,
        });
        return;
      }
      let encryptedCredential: EncryptedEnvelope | undefined;
      if (typeof req.body?.secret === 'string' && req.body.secret.trim()) {
        const key = await getDataSourceKey();
        encryptedCredential = encryptCredentialSecret(req.body.secret.trim(), key);
      }
      const now = new Date().toISOString();
      const record: StoredDataSource = {
        id: `ds_${crypto.randomBytes(6).toString('hex')}`,
        name,
        provider: providerRaw as DataSourceProvider,
        status: encryptedCredential || providerRaw === 'file_upload' ? 'connected' : 'pending',
        region: typeof req.body?.region === 'string' ? req.body.region.slice(0, 64) : undefined,
        accountLabel: typeof req.body?.accountLabel === 'string' ? req.body.accountLabel.slice(0, 120) : undefined,
        encryptedCredential,
        recordCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      const existing = await readJson<StoredDataSource[]>(dataSourcesFile, []);
      await writeJson(dataSourcesFile, [record, ...existing]);
      const { encryptedCredential: _omit, ...publicRecord } = record;
      res.status(201).json({ ok: true, dataSource: { ...publicRecord, hasSecret: Boolean(_omit) } });
    })
  );

  app.delete(
    '/api/data-sources/:sourceId',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const existing = await readJson<StoredDataSource[]>(dataSourcesFile, []);
      const next = existing.filter((d) => d.id !== req.params.sourceId);
      if (next.length === existing.length) {
        res.status(404).json({ ok: false, error: 'Data source not found.' });
        return;
      }
      await writeJson(dataSourcesFile, next);
      res.json({ ok: true, deletedSourceId: req.params.sourceId });
    })
  );

  app.post(
    '/api/data-sources/import-csv',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const csvText = typeof req.body?.csv === 'string' ? req.body.csv : '';
      if (!csvText.trim()) {
        res.status(400).json({ ok: false, error: 'CSV content is required.' });
        return;
      }
      const billing = await readBillingState();
      const plan = req.body?.plan ? parsePlanTier(req.body.plan) : billing.subscription.plan;
      const parsed = parseInventoryCsv(csvText, plan);
      res.json({
        ok: true,
        plan,
        recordCount: parsed.records.length,
        duplicateIds: parsed.duplicateIds,
        strippedColumns: parsed.strippedColumns,
        truncatedByPlan: parsed.truncatedByPlan,
        records: parsed.records,
      });
    })
  );

  app.post(
    '/api/models/subgraph',
    requireAuth('read'),
    safeAsync(async (req, res) => {
      const records = Array.isArray(req.body?.records) ? (req.body.records as ModelRecordItem[]) : [];
      const relationships = Array.isArray(req.body?.relationships)
        ? (req.body.relationships as ModelRelationshipItem[])
        : [];
      const queryTerms = Array.isArray(req.body?.queryTerms)
        ? req.body.queryTerms.map((t: unknown) => String(t))
        : [];
      const maxDepth = Math.min(5, Math.max(1, Number(req.body?.maxDepth) || 2));
      const maxNodes = Math.min(100, Math.max(1, Number(req.body?.maxNodes) || 25));
      const subgraph = queryModelSubgraphBfs(records, relationships, queryTerms, maxDepth, maxNodes);
      res.json({ ok: true, ...subgraph });
    })
  );

  app.post(
    '/api/maps/carry-filters',
    requireAuth('read'),
    safeAsync(async (req, res) => {
      const sourceFilters =
        req.body?.sourceFilters && typeof req.body.sourceFilters === 'object'
          ? (req.body.sourceFilters as Record<string, string[]>)
          : {};
      const targetViewFields = Array.isArray(req.body?.targetViewFields)
        ? req.body.targetViewFields.map((f: unknown) => String(f))
        : [];
      res.json({ ok: true, carriedFilters: carryOverMapFilters(sourceFilters, targetViewFields) });
    })
  );

  app.post(
    '/api/maps/flow-step',
    requireAuth('read'),
    safeAsync(async (req, res) => {
      const steps = Array.isArray(req.body?.steps) ? (req.body.steps as MapFlowStep[]) : [];
      const currentIndex = Number(req.body?.currentIndex) || 0;
      const action =
        req.body?.action === 'prev' || req.body?.action === 'reset' ? req.body.action : 'next';
      res.json({ ok: true, ...stepMapFlowPlayback(steps, currentIndex, action) });
    })
  );

  // =========================================================================
  // PHASE 7: Full MCP Tool Catalog, Zero-AI Executor, Eraserbot & Git Sync
  // =========================================================================

  app.get(
    '/api/mcp/catalog',
    requireAuth('read'),
    safeAsync(async (_req, res) => {
      res.json({
        ok: true,
        toolCount: FULL_MCP_TOOL_CATALOG.length,
        tools: FULL_MCP_TOOL_CATALOG,
      });
    })
  );

  app.post(
    '/api/mcp/execute',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const toolName = typeof req.body?.tool === 'string' ? req.body.tool.trim() : '';
      const args = (req.body?.arguments && typeof req.body.arguments === 'object'
        ? req.body.arguments
        : {}) as Record<string, unknown>;
      const def = FULL_MCP_TOOL_CATALOG.find((t) => t.name === toolName);
      if (!def) {
        res.status(404).json({ ok: false, error: `Unknown MCP tool "${toolName}".` });
        return;
      }

      if (toolName === 'get_me') {
        res.json({
          ok: true,
          tool: toolName,
          creditsCharged: 0,
          result: {
            actor: req.velumAuth?.actor || 'workspace-user',
            scope: req.velumAuth?.scope || 'read',
            kind: req.velumAuth?.kind || 'session',
          },
        });
        return;
      }

      if (toolName === 'list_teams') {
        const snap = await governanceStore.getPublicSnapshot();
        res.json({
          ok: true,
          tool: toolName,
          creditsCharged: 0,
          result: { teams: snap.teams || [] },
        });
        return;
      }

      if (toolName === 'list_files') {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        const folderId = typeof args.folderId === 'string' ? args.folderId : null;
        const files = ws.scenes
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
          .filter((s) => !s.deleted && (!folderId || s.folderId === folderId))
          .map((s) => ({
            id: String(s.id || ''),
            title: String(s.title || 'Untitled'),
            folderId: (s.folderId as string) || null,
            archived: Boolean(s.archived),
            updatedAt: String(s.updatedAt || ''),
          }));
        res.json({ ok: true, tool: toolName, creditsCharged: 0, result: { count: files.length, files } });
        return;
      }

      if (toolName === 'get_file') {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        const fileId = typeof args.fileId === 'string' ? args.fileId : '';
        const found = ws.scenes.find(
          (s): s is Record<string, unknown> => Boolean(s && typeof s === 'object' && (s as Record<string, unknown>).id === fileId)
        );
        if (!found) {
          res.status(404).json({ ok: false, error: 'File not found.' });
          return;
        }
        res.json({ ok: true, tool: toolName, creditsCharged: 0, result: found });
        return;
      }

      if (toolName === 'create_file') {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        const title = typeof args.title === 'string' && args.title.trim() ? args.title.trim().slice(0, 120) : 'Untitled File';
        const now = new Date().toISOString();
        const scene: Record<string, unknown> = {
          id: `file_${crypto.randomBytes(6).toString('hex')}`,
          title,
          appType: args.fileKind === 'map' ? 'atlas' : 'architect',
          folderId: typeof args.folderId === 'string' ? args.folderId : null,
          elements: [],
          diagrams: [],
          createdAt: now,
          updatedAt: now,
          archived: false,
        };
        ws.scenes.unshift(scene);
        ws.updatedAt = now;
        await writePersistedWorkspace(ws);
        res.status(201).json({ ok: true, tool: toolName, creditsCharged: 0, result: scene });
        return;
      }

      if (toolName === 'list_folders') {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        res.json({ ok: true, tool: toolName, creditsCharged: 0, result: { folders: ws.folders } });
        return;
      }

      if (toolName === 'create_folder') {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        const name = typeof args.name === 'string' ? args.name.trim().slice(0, 80) : '';
        if (!name) {
          res.status(400).json({ ok: false, error: 'Folder name is required.' });
          return;
        }
        const folders = ws.folders as FolderNode[];
        const parentId = typeof args.parentId === 'string' && args.parentId.trim() ? args.parentId.trim() : undefined;
        const folderId = `fld_${crypto.randomBytes(6).toString('hex')}`;
        const validation = validateFolderParent(folders, folderId, parentId);
        if (!validation.ok) {
          res.status(400).json({ ok: false, error: validation.error });
          return;
        }
        const now = new Date().toISOString();
        const folder: FolderNode = {
          id: folderId,
          name,
          parentId,
          updatedAt: now,
        };
        ws.folders.push(folder);
        ws.updatedAt = now;
        await writePersistedWorkspace(ws);
        res.status(201).json({ ok: true, tool: toolName, creditsCharged: 0, result: folder });
        return;
      }

      if (toolName === 'search') {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        const q = String(args.query || '').trim().toLowerCase();
        const matches = ws.scenes
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
          .filter((s) => !q || String(s.title || '').toLowerCase().includes(q) || JSON.stringify(s.diagrams || []).toLowerCase().includes(q))
          .slice(0, 50)
          .map((s) => ({ id: String(s.id || ''), title: String(s.title || 'Untitled') }));
        res.json({ ok: true, tool: toolName, creditsCharged: 0, result: { count: matches.length, matches } });
        return;
      }

      if (toolName === 'manually_create_diagram') {
        const ws = normalizeWorkspace(await readPersistedWorkspace());
        const fileId = typeof args.fileId === 'string' ? args.fileId : '';
        const code = typeof args.code === 'string' ? args.code : '';
        const idx = ws.scenes.findIndex(
          (s): s is Record<string, unknown> => Boolean(s && typeof s === 'object' && (s as Record<string, unknown>).id === fileId)
        );
        if (idx < 0) {
          res.status(404).json({ ok: false, error: 'Target fileId not found.' });
          return;
        }
        const diagram = {
          id: `dgm_${crypto.randomBytes(6).toString('hex')}`,
          title: typeof args.title === 'string' ? args.title : 'Diagram',
          diagramType: detectCanonicalDiagramType(code),
          code,
          updatedAt: new Date().toISOString(),
        };
        const target = ws.scenes[idx] as Record<string, unknown>;
        const existing = Array.isArray(target.diagrams) ? [...target.diagrams] : [];
        existing.push(diagram);
        target.diagrams = existing;
        target.updatedAt = diagram.updatedAt;
        ws.updatedAt = diagram.updatedAt;
        await writePersistedWorkspace(ws);
        res.status(201).json({ ok: true, tool: toolName, creditsCharged: 0, result: diagram });
        return;
      }

      if (toolName === 'list_presets') {
        const presets = await readJson<AiPresetRecord[]>(presetsFile, []);
        res.json({ ok: true, tool: toolName, creditsCharged: 0, result: { presets } });
        return;
      }

      if (toolName === 'create_preset') {
        const name = typeof args.name === 'string' ? args.name.trim() : '';
        if (!name) {
          res.status(400).json({ ok: false, error: 'Preset name is required.' });
          return;
        }
        const presets = await readJson<AiPresetRecord[]>(presetsFile, []);
        const preset: AiPresetRecord = {
          id: `pst_${crypto.randomBytes(6).toString('hex')}`,
          name,
          description: typeof args.description === 'string' ? args.description : '',
          scope: 'team',
          isDefault: false,
          rules: [],
          templates: [],
          references: [],
          updatedAt: new Date().toISOString(),
        };
        await writeJson(presetsFile, [preset, ...presets]);
        res.status(201).json({ ok: true, tool: toolName, creditsCharged: 0, result: preset });
        return;
      }

      if (toolName === 'export_diagram') {
        const code = typeof args.code === 'string' ? args.code : '';
        const format = (typeof args.format === 'string' ? args.format : 'svg') as ExportFormatId;
        if (!VALID_EXPORT_FORMATS.has(format)) {
          res.status(400).json({ ok: false, error: `Unsupported format "${format}".` });
          return;
        }
        const artifact = exportDiagramArtifact({
          format,
          diagramType: detectCanonicalDiagramType(code),
          code,
        });
        const isBinary = artifact.data instanceof Uint8Array;
        res.json({
          ok: true,
          tool: toolName,
          creditsCharged: 0,
          result: {
            ext: artifact.ext,
            contentType: artifact.contentType,
            encoding: isBinary ? 'base64' : 'utf-8',
            data: isBinary ? Buffer.from(artifact.data as Uint8Array).toString('base64') : artifact.data,
          },
        });
        return;
      }

      // Honest response for AI-backed or specialized mutation tools routed through dedicated endpoints
      res.status(def.usesAi ? 501 : 400).json({
        ok: false,
        tool: toolName,
        usesAi: def.usesAi,
        error: def.usesAi
          ? `Tool "${toolName}" requires an active AI generation request via /api/ai/*.`
          : `Tool "${toolName}" is registered in the catalog; invoke its matching REST route directly.`,
      });
    })
  );

  app.post(
    '/api/eraserbot/evaluate-pr',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const changedFiles = Array.isArray(req.body?.changedFiles)
        ? req.body.changedFiles.map((f: unknown) => String(f))
        : [];
      const monitoredGlobs = Array.isArray(req.body?.monitoredGlobs)
        ? req.body.monitoredGlobs.map((g: unknown) => String(g))
        : ['infra/**/*.tf', 'k8s/**/*.yaml', 'src/server/**'];
      const result = evaluateEraserbotPrTrigger({
        changedFiles,
        monitoredGlobs,
        defaultBranch: String(req.body?.defaultBranch || 'main'),
        baseBranch: String(req.body?.baseBranch || 'main'),
        headBranch: String(req.body?.headBranch || 'feature/update'),
      });
      res.json({ ok: true, ...result });
    })
  );

  app.post(
    '/api/git/validate-pr',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const check = validateGitSyncPrRequest({
        defaultBranch: String(req.body?.defaultBranch || 'main'),
        targetBranch: String(req.body?.targetBranch || ''),
        existingOpenBranches: Array.isArray(req.body?.existingOpenBranches)
          ? req.body.existingOpenBranches.map((b: unknown) => String(b))
          : [],
      });
      if (!check.ok) {
        res.status(check.status).json({ ok: false, error: check.error });
        return;
      }
      res.json({ ok: true, valid: true });
    })
  );

  // =========================================================================
  // PHASE 8: SCIM 2.0, ECS/Splunk Audit Logs, Billing, Usage, SAML, oEmbed
  // =========================================================================

  app.get(
    '/scim/v2/Users',
    requireScimAuth,
    safeAsync(async (_req, res) => {
      const stored = await readJson<StoredScimUser[]>(scimUsersFile, []);
      const resources: ScimUserResource[] = stored.map(toScimUserResource);
      res.json({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
        totalResults: resources.length,
        startIndex: 1,
        itemsPerPage: resources.length,
        Resources: resources,
      });
    })
  );

  app.post(
    '/scim/v2/Users',
    requireScimAuth,
    safeAsync(async (req, res) => {
      const email = String(req.body?.userName || req.body?.emails?.[0]?.value || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        res.status(400).json({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:Error'],
          status: '400',
          detail: 'Valid userName email is required.',
        });
        return;
      }
      const displayName =
        typeof req.body?.displayName === 'string' && req.body.displayName.trim()
          ? req.body.displayName.trim()
          : email.split('@')[0];
      const users = await readJson<StoredScimUser[]>(scimUsersFile, []);
      const existing = users.find((u) => u.email === email);
      if (existing) {
        res.status(409).json({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:Error'],
          status: '409',
          detail: 'User already exists.',
        });
        return;
      }
      const user: StoredScimUser = {
        id: `usr_${crypto.randomBytes(6).toString('hex')}`,
        email,
        displayName,
        active: req.body?.active !== false,
        updatedAt: new Date().toISOString(),
      };
      await writeJson(scimUsersFile, [user, ...users]);
      res.status(201).json(toScimUserResource(user));
    })
  );

  app.patch(
    '/scim/v2/Users/:id',
    requireScimAuth,
    safeAsync(async (req, res) => {
      const users = await readJson<StoredScimUser[]>(scimUsersFile, []);
      const idx = users.findIndex((u) => u.id === req.params.id);
      if (idx < 0) {
        res.status(404).json({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:Error'],
          status: '404',
          detail: 'User not found.',
        });
        return;
      }
      const prev = users[idx];
      let nextActive = prev.active;
      let nextDisplayName = prev.displayName;
      if (typeof req.body?.active === 'boolean') nextActive = req.body.active;
      if (typeof req.body?.displayName === 'string' && req.body.displayName.trim()) {
        nextDisplayName = req.body.displayName.trim();
      }
      if (Array.isArray(req.body?.Operations)) {
        for (const op of req.body.Operations) {
          if (op?.path === 'active' && typeof op.value === 'boolean') nextActive = op.value;
          if (op?.path === 'displayName' && typeof op.value === 'string') nextDisplayName = op.value;
          if (!op?.path && op?.value && typeof op.value === 'object' && typeof op.value.active === 'boolean') {
            nextActive = op.value.active;
          }
        }
      }
      const updated: StoredScimUser = {
        ...prev,
        active: nextActive,
        displayName: nextDisplayName,
        updatedAt: new Date().toISOString(),
      };
      users[idx] = updated;
      await writeJson(scimUsersFile, users);
      res.json(toScimUserResource(updated));
    })
  );

  app.delete(
    '/scim/v2/Users/:id',
    requireScimAuth,
    safeAsync(async (req, res) => {
      const users = await readJson<StoredScimUser[]>(scimUsersFile, []);
      const next = users.filter((u) => u.id !== req.params.id);
      if (next.length === users.length) {
        res.status(404).json({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:Error'],
          status: '404',
          detail: 'User not found.',
        });
        return;
      }
      await writeJson(scimUsersFile, next);
      res.status(204).end();
    })
  );

  app.get(
    '/scim/v2/Groups',
    requireScimAuth,
    safeAsync(async (_req, res) => {
      const snap = await governanceStore.getPublicSnapshot();
      const groups = (snap.teams || []).map((t) => ({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: t.id,
        displayName: t.name,
        members: (t.memberEmails || []).map((email: string) => ({ value: email, display: email })),
      }));
      res.json({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
        totalResults: groups.length,
        startIndex: 1,
        itemsPerPage: groups.length,
        Resources: groups,
      });
    })
  );

  app.get(
    '/api/audit-logs',
    requireAuth('read'),
    safeAsync(async (req, res) => {
      const snap = await governanceStore.getPublicSnapshot();
      const format = String(req.query.format || 'ecs').toLowerCase();
      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
      const offset = Math.max(0, Number(req.query.cursor) || 0);
      const allLogs = Array.isArray(snap.auditLogs) ? snap.auditLogs : [];
      const slice = allLogs.slice(offset, offset + limit);
      const nextCursor = offset + limit < allLogs.length ? String(offset + limit) : null;

      const entries = slice.map((entry) => {
        const evt: EnterpriseAuditEvent = {
          id: entry.id,
          timestamp: entry.timestamp,
          actor: entry.actor,
          action: entry.action,
          resourceType: 'workspace',
          resourceId: entry.target,
          detail: entry.detail,
          severity: entry.severity === 'security' ? 'critical' : 'info',
        };
        return format === 'splunk' ? formatAuditLogSplunkCim(evt) : formatAuditLogEcs(evt);
      });

      res.json({
        ok: true,
        format: format === 'splunk' ? 'splunk' : 'ecs',
        total: allLogs.length,
        nextCursor,
        entries,
      });
    })
  );

  app.get(
    '/api/reports/usage',
    requireAuth('read'),
    safeAsync(async (req, res) => {
      const billing = await readBillingState();
      const rangeDays = Number(req.query.rangeDays) || 30;
      const summary = buildUsageReportSummary(billing.ledger, rangeDays);
      res.json({ ok: true, subscription: billing.subscription, ...summary });
    })
  );

  app.get(
    '/api/billing/subscription',
    requireAuth('read'),
    safeAsync(async (_req, res) => {
      const billing = await readBillingState();
      res.json({ ok: true, subscription: billing.subscription });
    })
  );

  app.patch(
    '/api/billing/subscription',
    requireAuth('admin'),
    safeAsync(async (req, res) => {
      const billing = await readBillingState();
      const s = billing.subscription;
      billing.subscription = {
        ...s,
        plan: req.body?.plan ? parsePlanTier(req.body.plan) : s.plan,
        usageBasedEnabled:
          typeof req.body?.usageBasedEnabled === 'boolean' ? req.body.usageBasedEnabled : s.usageBasedEnabled,
        monthlySpendCapCents:
          typeof req.body?.monthlySpendCapCents === 'number' && req.body.monthlySpendCapCents >= 0
            ? Math.floor(req.body.monthlySpendCapCents)
            : s.monthlySpendCapCents,
      };
      await writeJson(billingFile, billing);
      res.json({ ok: true, subscription: billing.subscription });
    })
  );

  app.post(
    '/api/billing/charge',
    requireAuth('read-write'),
    safeAsync(async (req, res) => {
      const credits = Math.max(0, Math.floor(Number(req.body?.credits) || 0));
      const eventType = typeof req.body?.eventType === 'string' ? req.body.eventType.slice(0, 64) : 'ai.request';
      const billing = await readBillingState();
      const outcome = computeCreditCharge(billing.subscription, credits);
      if (!outcome.ok) {
        res.status(outcome.status).json({ ok: false, error: outcome.error });
        return;
      }
      billing.subscription = outcome.next;
      billing.ledger = [
        {
          userId: req.velumAuth?.actor || 'workspace-user',
          eventType,
          credits,
          costCents: outcome.overageChargedCents,
          timestamp: new Date().toISOString(),
        },
        ...billing.ledger,
      ].slice(0, 5000);
      await writeJson(billingFile, billing);
      res.json({
        ok: true,
        overageChargedCents: outcome.overageChargedCents,
        subscription: billing.subscription,
      });
    })
  );

  app.post(
    '/api/auth/saml/validate',
    requireAuth('admin'),
    safeAsync(async (req, res) => {
      const result = validateSamlConfigFields({
        entryPoint: typeof req.body?.entryPoint === 'string' ? req.body.entryPoint : undefined,
        issuer: typeof req.body?.issuer === 'string' ? req.body.issuer : undefined,
        certPem: typeof req.body?.certPem === 'string' ? req.body.certPem : undefined,
      });
      if (!result.ok) {
        res.status(400).json({ ok: false, error: result.error });
        return;
      }
      res.json({ ok: true, valid: true });
    })
  );

  app.get(
    '/api/oembed',
    safeAsync(async (req, res) => {
      const targetUrl = String(req.query.url || '').trim();
      if (!targetUrl || !isSafeHttpUrl(targetUrl)) {
        res.status(400).json({ ok: false, error: 'Valid http(s) "url" query parameter is required.' });
        return;
      }
      const title = typeof req.query.title === 'string' ? req.query.title.slice(0, 120) : 'Calque Studio Diagram';
      const embedUrl =
        typeof req.query.embedUrl === 'string' && isSafeHttpUrl(req.query.embedUrl)
          ? req.query.embedUrl
          : targetUrl;
      res.json(
        buildOEmbedResponse({
          url: targetUrl,
          title,
          embedUrl,
          width: Number(req.query.maxwidth) || 800,
          height: Number(req.query.maxheight) || 480,
        })
      );
    })
  );

  app.get('/.well-known/oauth-authorization-server', (req, res) => {
    const issuer = `${req.protocol}://${req.get('host')}`;
    res.json({
      issuer,
      authorization_endpoint: `${issuer}/api/auth/oauth/google/start`,
      token_endpoint: `${issuer}/api/auth/token`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      scopes_supported: ['read', 'read-write', 'admin'],
      token_endpoint_auth_methods_supported: ['client_secret_post', 'none'],
    });
  });
}
