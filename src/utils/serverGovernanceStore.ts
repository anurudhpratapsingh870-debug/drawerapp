import crypto from 'crypto';
import { resolveTxt as nodeResolveTxt } from 'dns/promises';
import fs from 'fs/promises';
import path from 'path';
import { safeAtomicWriteFile } from './serverAtomicWrite.ts';
import type { WorkspaceMember } from '../types/excalidraw.ts';
import {
  type WorkspaceAiConfigPublic,
  type WorkspaceApiTokenSummary,
  type WorkspaceAuditLogEntry,
  type WorkspaceGovernancePublic,
  type WorkspaceSecurityPoliciesExtended,
  type WorkspaceTeamGroup,
  type WorkspaceWebhookDelivery,
  type WorkspaceWebhookSummary,
  createDefaultWorkspaceAiConfig,
  createDefaultWorkspacePolicies,
  isSafeWebhookTargetUrl,
  maskSecretKeyHint,
} from './workspaceGovernanceEngine.ts';
import { generateBackupCodes, generateTotpSecret, buildOtpAuthUri, verifyTotpCode } from './totpEngine.ts';

interface StoredApiToken extends WorkspaceApiTokenSummary {
  tokenHash: string;
}

interface StoredWebhook extends WorkspaceWebhookSummary {
  secret: string;
}

interface StoredAiConfig extends WorkspaceAiConfigPublic {
  customApiKey?: string;
}

export interface StoredShareProtection {
  shareId: string;
  sceneId: string;
  mode?: 'private' | 'view' | 'edit' | 'open-session';
  token?: string;
  allowEmbed?: boolean;
  passwordHint?: string;
  sceneSnapshot?: Record<string, unknown>;
  passcodeHash?: string;
  passcodeSalt?: string;
  expiresAt?: string | null;
  updatedAt: string;
}

interface PersistedGovernanceRecord {
  version: 1;
  policies: WorkspaceSecurityPoliciesExtended;
  members: WorkspaceMember[];
  teams: WorkspaceTeamGroup[];
  twoFactor: {
    enabled: boolean;
    pendingSecret?: string;
    activeSecret?: string;
    verifiedAt?: string | null;
    backupCodeHashes: string[];
  };
  apiTokens: StoredApiToken[];
  webhooks: StoredWebhook[];
  webhookDeliveries: WorkspaceWebhookDelivery[];
  aiConfig: StoredAiConfig;
  shareProtections: Record<string, StoredShareProtection>;
  auditLogs: WorkspaceAuditLogEntry[];
}

export type TxtResolverFn = (hostname: string) => Promise<string[][]>;
export type WebhookFetchFn = typeof fetch;

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function buildHmacWebhookSignature(secret: string, timestampSec: number, rawBody: string): string {
  const digest = crypto
    .createHmac('sha256', secret)
    .update(`${timestampSec}.${rawBody}`)
    .digest('hex');
  return `t=${timestampSec},v1=${digest}`;
}

export function verifyHmacWebhookSignature(
  secret: string,
  signatureHeader: string,
  rawBody: string
): boolean {
  const parts = Object.fromEntries(
    signatureHeader
      .split(',')
      .map((kv) => kv.trim().split('='))
      .filter(([k, v]) => k && v)
  ) as { t?: string; v1?: string };
  if (!parts.t || !parts.v1) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${parts.t}.${rawBody}`)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(parts.v1, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

function createInitialGovernanceRecord(): PersistedGovernanceRecord {
  const defaultTokenPlain = 'vlm_live_sk_bootstrapped_local_dev';
  return {
    version: 1,
    policies: createDefaultWorkspacePolicies(),
    members: [
      {
        id: 'mem_seed_editor',
        name: 'Maya Lin',
        email: 'maya@calque.dev',
        role: 'Editor',
        status: 'Active',
        avatarColor: '#ec4899',
        twoFactorEnabled: false,
      },
      {
        id: 'mem_seed_viewer',
        name: 'Sam Patel',
        email: 'sam.viewer@calque.dev',
        role: 'Viewer',
        status: 'Active',
        avatarColor: '#6366f1',
        twoFactorEnabled: false,
      },
    ],
    teams: [
      {
        id: 'team_core',
        name: 'Core Product & Architecture',
        description: 'Default workspace owners and workshop facilitators',
        memberEmails: ['anurudhpratapsingh870@gmail.com'],
        createdAt: new Date().toISOString(),
      },
    ],
    twoFactor: {
      enabled: false,
      verifiedAt: null,
      backupCodeHashes: [],
    },
    apiTokens: [
      {
        id: 'tok_initial_default',
        name: 'Primary Workspace REST & MCP Token',
        prefix: 'vlm_live_sk_••••_dev',
        scope: 'read-write',
        tokenHash: sha256Hex(defaultTokenPlain),
        createdAt: new Date().toISOString(),
        lastUsedAt: null,
      },
    ],
    webhooks: [],
    webhookDeliveries: [],
    aiConfig: createDefaultWorkspaceAiConfig(),
    shareProtections: {},
    auditLogs: [
      {
        id: 'aud_boot',
        timestamp: new Date().toISOString(),
        actor: 'system',
        action: 'workspace.initialized',
        target: 'governance',
        detail: 'Initialized workspace governance, audit trail, and security policies.',
        severity: 'info',
      },
    ],
  };
}

export class ServerGovernanceStore {
  private filePath: string;
  private cache: PersistedGovernanceRecord | null = null;
  private txtResolver: TxtResolverFn;
  private webhookFetch: WebhookFetchFn;
  private twoFactorSessions = new Map<string, { actor: string; expiresAt: number }>();

  constructor(
    dataDir: string,
    deps?: { txtResolver?: TxtResolverFn; webhookFetch?: WebhookFetchFn }
  ) {
    this.filePath = path.join(dataDir, 'governance.json');
    this.txtResolver = deps?.txtResolver || ((host) => nodeResolveTxt(host));
    this.webhookFetch = deps?.webhookFetch || fetch;
  }

  private async load(): Promise<PersistedGovernanceRecord> {
    if (this.cache) return this.cache;
    try {
      const raw = await fs.readFile(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as PersistedGovernanceRecord;
      if (parsed && parsed.version === 1 && parsed.policies) {
        this.cache = {
          ...createInitialGovernanceRecord(),
          ...parsed,
          policies: {
            ...createDefaultWorkspacePolicies(),
            ...parsed.policies,
          },
          twoFactor: {
            enabled: Boolean(parsed.twoFactor?.enabled),
            pendingSecret: parsed.twoFactor?.pendingSecret,
            activeSecret: parsed.twoFactor?.activeSecret,
            verifiedAt: parsed.twoFactor?.verifiedAt || null,
            backupCodeHashes: Array.isArray(parsed.twoFactor?.backupCodeHashes)
              ? parsed.twoFactor.backupCodeHashes
              : [],
          },
          apiTokens: Array.isArray(parsed.apiTokens) ? parsed.apiTokens : [],
          webhooks: Array.isArray(parsed.webhooks)
            ? parsed.webhooks.map((w) => ({
                ...w,
                secret: w.secret || `whsec_${crypto.randomBytes(24).toString('hex')}`,
                secretHint: w.secretHint || maskSecretKeyHint(w.secret || 'whsec_rotated'),
              }))
            : [],
          webhookDeliveries: Array.isArray(parsed.webhookDeliveries) ? parsed.webhookDeliveries : [],
          members: Array.isArray(parsed.members) ? parsed.members : createInitialGovernanceRecord().members,
          teams: Array.isArray(parsed.teams) ? parsed.teams : [],
          shareProtections:
            parsed.shareProtections && typeof parsed.shareProtections === 'object'
              ? parsed.shareProtections
              : {},
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        };
        return this.cache;
      }
    } catch {
      // missing or unreadable, seed fresh
    }
    const fresh = createInitialGovernanceRecord();
    await this.save(fresh);
    return fresh;
  }

  private async save(next: PersistedGovernanceRecord): Promise<void> {
    this.cache = next;
    await safeAtomicWriteFile(this.filePath, JSON.stringify(next, null, 2));
  }

  private pushAudit(
    rec: PersistedGovernanceRecord,
    actor: string,
    action: string,
    target: string,
    detail: string,
    severity: 'info' | 'security' = 'info'
  ) {
    const entry: WorkspaceAuditLogEntry = {
      id: `aud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      timestamp: new Date().toISOString(),
      actor: actor.slice(0, 120) || 'workspace-admin',
      action,
      target: target.slice(0, 120),
      detail: detail.slice(0, 240),
      severity,
    };
    rec.auditLogs = [entry, ...rec.auditLogs].slice(0, 200);
  }

  public toPublic(rec: PersistedGovernanceRecord): WorkspaceGovernancePublic {
    return {
      policies: { ...rec.policies },
      members: rec.members || [],
      teams: rec.teams,
      twoFactor: {
        enabled: rec.twoFactor.enabled,
        verifiedAt: rec.twoFactor.verifiedAt || null,
        backupCodesRemaining: rec.twoFactor.backupCodeHashes.length,
        challengeRequired: Boolean(rec.policies.requireTwoFactorForAdmins && rec.twoFactor.enabled),
      },
      apiTokens: rec.apiTokens.map(({ tokenHash: _omit, ...pub }) => pub),
      webhooks: rec.webhooks.map(({ secret: _omitSecret, ...pub }) => ({
        ...pub,
        secretHint: pub.secretHint || maskSecretKeyHint(_omitSecret),
      })),
      webhookDeliveries: rec.webhookDeliveries.slice(0, 40),
      aiConfig: {
        aiEnabled: rec.aiConfig.aiEnabled,
        allowExternalProviders: rec.aiConfig.allowExternalProviders,
        trainingOptOut: rec.aiConfig.trainingOptOut,
        provider: rec.aiConfig.provider,
        model: rec.aiConfig.model,
        customBaseUrl: rec.aiConfig.customBaseUrl,
        hasCustomApiKey: Boolean(rec.aiConfig.customApiKey),
        maskedKeyHint: rec.aiConfig.maskedKeyHint,
        updatedAt: rec.aiConfig.updatedAt,
      },
      auditLogs: rec.auditLogs,
    };
  }

  public async getPublicSnapshot(): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    return this.toPublic(rec);
  }

  public async getAiExecutionConfig(): Promise<{
    aiConfig: StoredAiConfig;
    hasCustomKey: boolean;
  }> {
    const rec = await this.load();
    return {
      aiConfig: rec.aiConfig,
      hasCustomKey: Boolean(rec.aiConfig.customApiKey),
    };
  }

  /**
   * Enforces admin 2FA verification when both `requireTwoFactorForAdmins` and `twoFactor.enabled` are active.
   */
  public async verifyAdminTwoFactorGate(input: {
    codeOrBackup?: string;
    sessionToken?: string;
    actor?: string;
  }): Promise<{ ok: true } | { ok: false; error: string }> {
    const rec = await this.load();
    if (!rec.policies.requireTwoFactorForAdmins || !rec.twoFactor.enabled) {
      return { ok: true };
    }

    if (input.sessionToken) {
      const sess = this.twoFactorSessions.get(input.sessionToken.trim());
      if (sess && sess.expiresAt > Date.now()) {
        return { ok: true };
      }
      if (sess) this.twoFactorSessions.delete(input.sessionToken.trim());
    }

    const candidate = (input.codeOrBackup || '').trim();
    if (!candidate) {
      return {
        ok: false,
        error: 'Two-factor verification code required because TOTP 2FA is enforced for workspace admins.',
      };
    }

    const verified = await this.verifyTwoFactorChallenge(candidate, input.actor || 'admin');
    if (!verified.ok) {
      return {
        ok: false,
        error: 'Invalid TOTP 2FA or backup recovery code.',
      };
    }
    return { ok: true };
  }

  public async createTwoFactorElevationSession(
    codeOrBackup: string,
    actor = 'admin'
  ): Promise<{ sessionToken: string; expiresAt: string }> {
    const res = await this.verifyTwoFactorChallenge(codeOrBackup, actor);
    if (!res.ok) {
      throw new Error('Invalid 6-digit authenticator code or backup recovery code.');
    }
    const sessionToken = `vlm_2fa_${crypto.randomBytes(20).toString('hex')}`;
    const expiresAt = Date.now() + 15 * 60_000;
    this.twoFactorSessions.set(sessionToken, { actor, expiresAt });
    return { sessionToken, expiresAt: new Date(expiresAt).toISOString() };
  }

  public async verifyTwoFactorChallenge(
    codeOrBackup: string,
    actor = 'admin'
  ): Promise<{ ok: boolean; usedBackupCode?: boolean }> {
    const rec = await this.load();
    if (!rec.twoFactor.enabled || !rec.twoFactor.activeSecret) {
      return { ok: false };
    }
    const cleaned = codeOrBackup.trim();
    if (verifyTotpCode(rec.twoFactor.activeSecret, cleaned, Date.now(), 1)) {
      return { ok: true, usedBackupCode: false };
    }
    const candidateHash = sha256Hex(cleaned.toUpperCase());
    const idx = rec.twoFactor.backupCodeHashes.findIndex((h) => {
      try {
        return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(candidateHash, 'hex'));
      } catch {
        return false;
      }
    });
    if (idx >= 0) {
      rec.twoFactor.backupCodeHashes.splice(idx, 1);
      this.pushAudit(
        rec,
        actor,
        'security.2fa_backup_used',
        actor,
        `Used 1 single-use backup code (${rec.twoFactor.backupCodeHashes.length} remaining)`,
        'security'
      );
      await this.save(rec);
      return { ok: true, usedBackupCode: true };
    }
    return { ok: false };
  }

  public async updatePolicies(
    patch: Partial<WorkspaceSecurityPoliciesExtended>,
    actor = 'admin'
  ): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    const prevDomain = rec.policies.verifiedDomain;
    const nextDomain =
      typeof patch.verifiedDomain === 'string'
        ? patch.verifiedDomain.trim().toLowerCase().slice(0, 120)
        : rec.policies.verifiedDomain;

    rec.policies = {
      ...rec.policies,
      ...patch,
      verifiedDomain: nextDomain,
      // Reset domainVerified if the configured domain changed without verification
      domainVerified:
        nextDomain !== prevDomain ? false : rec.policies.domainVerified,
      domainVerificationToken: rec.policies.domainVerificationToken,
    };
    this.pushAudit(
      rec,
      actor,
      'policies.updated',
      'security_policies',
      `Updated policies (SSO=${rec.policies.ssoEnabled}, SCIM=${rec.policies.scimEnabled}, 2FA=${rec.policies.requireTwoFactorForAdmins}, Retention=${rec.policies.retentionDays}d)`,
      'security'
    );
    await this.save(rec);
    return this.toPublic(rec);
  }

  /**
   * Performs genuine DNS TXT lookup against `_velum-verification.<domain>` and `<domain>`
   * checking for `policies.domainVerificationToken`.
   */
  public async verifyDomain(domain: string, actor = 'admin'): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    const cleaned = domain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .split('/')[0]
      .replace(/:\d+$/, '');
    if (!cleaned || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(cleaned)) {
      throw new Error('Provide a valid domain name such as acme.io.');
    }

    const expectedToken = rec.policies.domainVerificationToken;
    const hostsToCheck = [`_velum-verification.${cleaned}`, cleaned];
    const observedTxtValues: string[] = [];

    for (const host of hostsToCheck) {
      try {
        const records = await this.txtResolver(host);
        for (const chunks of records) {
          const joined = chunks.join('').trim();
          if (joined) observedTxtValues.push(joined);
        }
      } catch {
        // Host may have NXDOMAIN/ENODATA while the alternate record exists
      }
    }

    const matched = observedTxtValues.some((txt) => txt.includes(expectedToken));
    const checkedAt = new Date().toISOString();
    rec.policies.verifiedDomain = cleaned;
    rec.policies.lastDnsCheckAt = checkedAt;

    if (!matched) {
      rec.policies.domainVerified = false;
      rec.policies.lastDnsStatus = `Missing TXT record on _velum-verification.${cleaned}`;
      this.pushAudit(
        rec,
        actor,
        'domain.verification_failed',
        cleaned,
        `DNS TXT verification failed for ${cleaned} (found ${observedTxtValues.length} TXT records, missing ${expectedToken})`,
        'security'
      );
      await this.save(rec);
      throw new Error(
        `DNS TXT record not found for ${cleaned}. Add TXT "${expectedToken}" to _velum-verification.${cleaned} (or root @) and retry.`
      );
    }

    rec.policies.domainVerified = true;
    rec.policies.lastDnsStatus = `Verified via DNS TXT (${checkedAt})`;
    this.pushAudit(
      rec,
      actor,
      'domain.verified',
      cleaned,
      `Verified DNS TXT ownership for ${cleaned}`,
      'security'
    );
    await this.save(rec);
    return this.toPublic(rec);
  }

  public async createTeam(
    name: string,
    description: string,
    memberEmails: string[],
    actor = 'admin'
  ): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    const cleanName = name.trim().slice(0, 80);
    if (!cleanName) throw new Error('Team name is required.');
    const group: WorkspaceTeamGroup = {
      id: `team_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      name: cleanName,
      description: description.trim().slice(0, 180) || 'Collaborative workspace group',
      memberEmails: memberEmails
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes('@'))
        .slice(0, 50),
      createdAt: new Date().toISOString(),
    };
    rec.teams = [group, ...rec.teams];
    this.pushAudit(rec, actor, 'team.created', group.name, `Created team with ${group.memberEmails.length} members`);
    await this.save(rec);
    return this.toPublic(rec);
  }

  public async deleteTeam(teamId: string, actor = 'admin'): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    const target = rec.teams.find((t) => t.id === teamId);
    rec.teams = rec.teams.filter((t) => t.id !== teamId);
    if (target) {
      this.pushAudit(rec, actor, 'team.deleted', target.name, `Removed team group ${target.name}`);
      await this.save(rec);
    }
    return this.toPublic(rec);
  }

  public async beginTwoFactorSetup(accountLabel: string): Promise<{
    secret: string;
    otpauthUri: string;
  }> {
    const rec = await this.load();
    const secret = generateTotpSecret(crypto.randomBytes(20));
    rec.twoFactor.pendingSecret = secret;
    await this.save(rec);
    return {
      secret,
      otpauthUri: buildOtpAuthUri(accountLabel || 'admin@velum.design', secret, 'Velum Studio'),
    };
  }

  public async verifyTwoFactorSetup(
    code: string,
    actor = 'admin'
  ): Promise<{ governance: WorkspaceGovernancePublic; backupCodes: string[] }> {
    const rec = await this.load();
    const candidateSecret = rec.twoFactor.pendingSecret || rec.twoFactor.activeSecret;
    if (!candidateSecret) {
      throw new Error('Start 2FA setup first to generate an authenticator secret.');
    }
    const ok = verifyTotpCode(candidateSecret, code, Date.now(), 1);
    if (!ok) {
      throw new Error('Invalid 6-digit verification code. Check your authenticator clock and try again.');
    }
    const backupCodes = generateBackupCodes(() => crypto.randomBytes(5), 6);
    rec.twoFactor = {
      enabled: true,
      activeSecret: candidateSecret,
      pendingSecret: undefined,
      verifiedAt: new Date().toISOString(),
      backupCodeHashes: backupCodes.map((c) => sha256Hex(c.toUpperCase())),
    };
    this.pushAudit(
      rec,
      actor,
      'security.2fa_enabled',
      actor,
      'Enabled TOTP two-factor authentication and generated 6 single-use backup codes.',
      'security'
    );
    await this.save(rec);
    return {
      governance: this.toPublic(rec),
      backupCodes,
    };
  }

  public async disableTwoFactor(actor = 'admin'): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    rec.twoFactor = {
      enabled: false,
      verifiedAt: null,
      backupCodeHashes: [],
    };
    this.twoFactorSessions.clear();
    this.pushAudit(rec, actor, 'security.2fa_disabled', actor, 'Disabled TOTP two-factor authentication.', 'security');
    await this.save(rec);
    return this.toPublic(rec);
  }

  public async createApiToken(
    name: string,
    scope: 'read' | 'read-write' | 'admin',
    actor = 'admin'
  ): Promise<{ plainToken: string; token: WorkspaceApiTokenSummary; governance: WorkspaceGovernancePublic }> {
    const rec = await this.load();
    const cleanName = name.trim().slice(0, 80) || 'API Client Token';
    const rawHex = crypto.randomBytes(20).toString('hex');
    const plainToken = `vlm_live_${rawHex}`;
    const stored: StoredApiToken = {
      id: `tok_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      name: cleanName,
      prefix: `${plainToken.slice(0, 14)}••••${plainToken.slice(-4)}`,
      scope,
      tokenHash: sha256Hex(plainToken),
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
    };
    rec.apiTokens = [stored, ...rec.apiTokens].slice(0, 40);
    this.pushAudit(
      rec,
      actor,
      'api_token.created',
      stored.name,
      `Issued ${scope} API token (${stored.prefix})`,
      'security'
    );
    await this.save(rec);
    const { tokenHash: _omit, ...pub } = stored;
    return { plainToken, token: pub, governance: this.toPublic(rec) };
  }

  public async revokeApiToken(tokenId: string, actor = 'admin'): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    const target = rec.apiTokens.find((t) => t.id === tokenId);
    rec.apiTokens = rec.apiTokens.filter((t) => t.id !== tokenId);
    if (target) {
      this.pushAudit(
        rec,
        actor,
        'api_token.revoked',
        target.name,
        `Revoked API token (${target.prefix})`,
        'security'
      );
      await this.save(rec);
    }
    return this.toPublic(rec);
  }

  public async authenticateBearerToken(
    authHeader: string | undefined
  ): Promise<{ ok: true; token: WorkspaceApiTokenSummary } | { ok: false }> {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return { ok: false };
    const candidate = authHeader.slice(7).trim();
    if (!candidate) return { ok: false };
    const candidateHash = sha256Hex(candidate);
    const rec = await this.load();
    const match = rec.apiTokens.find((t) => {
      try {
        return crypto.timingSafeEqual(Buffer.from(t.tokenHash, 'hex'), Buffer.from(candidateHash, 'hex'));
      } catch {
        return false;
      }
    });
    if (!match) return { ok: false };
    match.lastUsedAt = new Date().toISOString();
    await this.save(rec);
    const { tokenHash: _omit, ...pub } = match;
    return { ok: true, token: pub };
  }

  public async createWebhook(
    input: {
      name: string;
      url: string;
      events: WorkspaceWebhookSummary['events'];
    },
    actor = 'admin'
  ): Promise<{ signingSecret: string; governance: WorkspaceGovernancePublic }> {
    const checked = isSafeWebhookTargetUrl(input.url);
    if (!checked.ok) {
      throw new Error(checked.error);
    }
    const rec = await this.load();
    const signingSecret = `whsec_${crypto.randomBytes(24).toString('hex')}`;
    const hook: StoredWebhook = {
      id: `wh_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      name: input.name.trim().slice(0, 80) || checked.url.hostname,
      url: checked.url.toString(),
      events: input.events.length > 0 ? input.events : ['board.updated'],
      enabled: true,
      secret: signingSecret,
      secretHint: maskSecretKeyHint(signingSecret),
      lastDeliveryStatus: 'Ready (HMAC-SHA256 signed)',
      lastDeliveryAt: null,
    };
    rec.webhooks = [hook, ...rec.webhooks].slice(0, 30);
    this.pushAudit(rec, actor, 'webhook.created', hook.url, `Configured HMAC webhook "${hook.name}"`, 'security');
    await this.save(rec);
    return { signingSecret, governance: this.toPublic(rec) };
  }

  public async rotateWebhookSecret(
    webhookId: string,
    actor = 'admin'
  ): Promise<{ signingSecret: string; governance: WorkspaceGovernancePublic }> {
    const rec = await this.load();
    const hook = rec.webhooks.find((w) => w.id === webhookId);
    if (!hook) throw new Error('Webhook not found.');
    const nextSecret = `whsec_${crypto.randomBytes(24).toString('hex')}`;
    hook.secret = nextSecret;
    hook.secretHint = maskSecretKeyHint(nextSecret);
    this.pushAudit(rec, actor, 'webhook.secret_rotated', hook.name, `Rotated signing secret (${hook.secretHint})`, 'security');
    await this.save(rec);
    return { signingSecret: nextSecret, governance: this.toPublic(rec) };
  }

  private async deliverSingleWebhook(
    rec: PersistedGovernanceRecord,
    hook: StoredWebhook,
    event: string,
    payload: Record<string, unknown>
  ): Promise<WorkspaceWebhookDelivery> {
    const checked = isSafeWebhookTargetUrl(hook.url);
    const deliveryId = `whd_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const timestampSec = Math.floor(Date.now() / 1000);
    const bodyObj = {
      id: deliveryId,
      event,
      sentAt: new Date(timestampSec * 1000).toISOString(),
      webhookId: hook.id,
      data: payload,
    };
    const rawBody = JSON.stringify(bodyObj);
    const signatureHeader = buildHmacWebhookSignature(hook.secret, timestampSec, rawBody);
    const started = Date.now();

    let statusCode: number | null = null;
    let ok = false;
    let statusText = 'Blocked by URL policy';

    if (checked.ok) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3500);
        const resp = await this.webhookFetch(checked.url.toString(), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Velum-Event': event,
            'X-Velum-Delivery': deliveryId,
            'X-Velum-Timestamp': String(timestampSec),
            'X-Velum-Signature-256': signatureHeader,
          },
          body: rawBody,
          signal: controller.signal,
        });
        clearTimeout(timeout);
        statusCode = resp.status;
        ok = resp.ok;
        statusText = resp.ok ? `Delivered (${resp.status})` : `Remote returned ${resp.status}`;
      } catch (err) {
        statusText = `Queued / unreachable (${err instanceof Error ? err.message.slice(0, 48) : 'network'})`;
      }
    }

    const delivery: WorkspaceWebhookDelivery = {
      id: deliveryId,
      webhookId: hook.id,
      webhookName: hook.name,
      event,
      timestamp: new Date().toISOString(),
      ok,
      statusCode,
      statusText,
      durationMs: Math.max(1, Date.now() - started),
      signatureHeader: `${signatureHeader.slice(0, 26)}…`,
    };

    hook.lastDeliveryStatus = statusText;
    hook.lastDeliveryAt = delivery.timestamp;
    rec.webhookDeliveries = [delivery, ...rec.webhookDeliveries].slice(0, 50);
    return delivery;
  }

  public async testWebhook(webhookId: string, actor = 'admin'): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    const hook = rec.webhooks.find((w) => w.id === webhookId);
    if (!hook) throw new Error('Webhook not found.');
    const checked = isSafeWebhookTargetUrl(hook.url);
    if (!checked.ok) throw new Error(checked.error);

    const delivery = await this.deliverSingleWebhook(rec, hook, 'webhook.test', {
      triggeredBy: actor,
      message: 'Signed HMAC-SHA256 verification ping from Velum Studio',
    });
    this.pushAudit(rec, actor, 'webhook.tested', hook.name, delivery.statusText);
    await this.save(rec);
    return this.toPublic(rec);
  }

  public async dispatchEvent(
    event: 'board.updated' | 'share.created' | 'member.invited' | 'comment.added',
    payload: Record<string, unknown>,
    actor = 'system'
  ): Promise<WorkspaceWebhookDelivery[]> {
    const rec = await this.load();
    const matching = rec.webhooks.filter((w) => w.enabled && w.events.includes(event));
    if (matching.length === 0) return [];

    const deliveries: WorkspaceWebhookDelivery[] = [];
    for (const hook of matching) {
      const delivery = await this.deliverSingleWebhook(rec, hook, event, {
        actor,
        ...payload,
      });
      deliveries.push(delivery);
    }
    this.pushAudit(
      rec,
      actor,
      `webhook.dispatched`,
      event,
      `Dispatched HMAC-signed "${event}" to ${deliveries.length} subscriber(s)`
    );
    await this.save(rec);
    return deliveries;
  }

  public async deleteWebhook(webhookId: string, actor = 'admin'): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    const target = rec.webhooks.find((w) => w.id === webhookId);
    rec.webhooks = rec.webhooks.filter((w) => w.id !== webhookId);
    if (target) {
      this.pushAudit(rec, actor, 'webhook.deleted', target.name, `Removed webhook ${target.url}`, 'security');
      await this.save(rec);
    }
    return this.toPublic(rec);
  }

  public async updateAiConfig(
    patch: Partial<WorkspaceAiConfigPublic> & { customApiKey?: string; clearApiKey?: boolean },
    actor = 'admin'
  ): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    if (patch.customBaseUrl && patch.customBaseUrl.trim()) {
      const checked = isSafeWebhookTargetUrl(patch.customBaseUrl);
      if (!checked.ok) {
        throw new Error(`Invalid external AI endpoint: ${checked.error}`);
      }
    }
    let nextKey = rec.aiConfig.customApiKey;
    let nextHint = rec.aiConfig.maskedKeyHint;
    if (patch.clearApiKey) {
      nextKey = undefined;
      nextHint = undefined;
    } else if (typeof patch.customApiKey === 'string' && patch.customApiKey.trim()) {
      nextKey = patch.customApiKey.trim();
      nextHint = maskSecretKeyHint(nextKey);
    }

    rec.aiConfig = {
      ...rec.aiConfig,
      aiEnabled: patch.aiEnabled ?? rec.aiConfig.aiEnabled,
      allowExternalProviders: patch.allowExternalProviders ?? rec.aiConfig.allowExternalProviders,
      trainingOptOut: patch.trainingOptOut ?? rec.aiConfig.trainingOptOut,
      provider: patch.provider ?? rec.aiConfig.provider,
      model: (patch.model ?? rec.aiConfig.model).slice(0, 100),
      customBaseUrl:
        patch.customBaseUrl !== undefined ? patch.customBaseUrl.trim().slice(0, 240) : rec.aiConfig.customBaseUrl,
      customApiKey: nextKey,
      maskedKeyHint: nextHint,
      hasCustomApiKey: Boolean(nextKey),
      updatedAt: new Date().toISOString(),
    };
    this.pushAudit(
      rec,
      actor,
      'ai_policy.updated',
      rec.aiConfig.provider,
      `AI enabled=${rec.aiConfig.aiEnabled}, provider=${rec.aiConfig.provider}, model=${rec.aiConfig.model}`,
      'security'
    );
    await this.save(rec);
    return this.toPublic(rec);
  }

  public async getMemberByIdOrEmail(idOrEmail: string): Promise<WorkspaceMember | null> {
    const rec = await this.load();
    const clean = idOrEmail.trim().toLowerCase();
    if (!clean) return null;
    return (
      rec.members.find(
        (m) => m.id.toLowerCase() === clean || m.email.toLowerCase() === clean
      ) || null
    );
  }

  public async inviteMember(
    email: string,
    role: WorkspaceMember['role'],
    actor = 'admin'
  ): Promise<{ member: WorkspaceMember; governance: WorkspaceGovernancePublic }> {
    const rec = await this.load();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('A valid work email address is required.');
    }
    const allowedRole: WorkspaceMember['role'] =
      role === 'Admin' || role === 'Editor' || role === 'Viewer' ? role : 'Editor';

    const existing = rec.members.find((m) => m.email.toLowerCase() === cleanEmail);
    if (existing) {
      existing.role = allowedRole;
      this.pushAudit(
        rec,
        actor,
        'member.role_updated',
        cleanEmail,
        `Updated existing member ${cleanEmail} to ${allowedRole}`,
        'security'
      );
      await this.save(rec);
      return { member: existing, governance: this.toPublic(rec) };
    }

    const rawName = cleanEmail.split('@')[0] || 'Invited User';
    const member: WorkspaceMember = {
      id: `mem_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      name: rawName.charAt(0).toUpperCase() + rawName.slice(1),
      email: cleanEmail,
      role: allowedRole,
      status: 'Invited',
      avatarColor: allowedRole === 'Admin' ? '#10b981' : allowedRole === 'Viewer' ? '#6366f1' : '#e67700',
      twoFactorEnabled: false,
    };
    rec.members = [...rec.members, member];
    this.pushAudit(
      rec,
      actor,
      'member.invited',
      cleanEmail,
      `Invited ${cleanEmail} with role ${allowedRole}`,
      'security'
    );
    await this.save(rec);
    return { member, governance: this.toPublic(rec) };
  }

  public async updateMemberRole(
    memberId: string,
    role: WorkspaceMember['role'],
    actor = 'admin'
  ): Promise<{ member: WorkspaceMember; governance: WorkspaceGovernancePublic }> {
    const rec = await this.load();
    const target = rec.members.find((m) => m.id === memberId);
    if (!target) {
      throw new Error('Workspace member not found.');
    }
    const allowedRole: WorkspaceMember['role'] =
      role === 'Admin' || role === 'Editor' || role === 'Viewer' ? role : target.role;
    target.role = allowedRole;
    this.pushAudit(
      rec,
      actor,
      'member.role_updated',
      target.email,
      `Changed role for ${target.email} to ${allowedRole}`,
      'security'
    );
    await this.save(rec);
    return { member: target, governance: this.toPublic(rec) };
  }

  public async removeMember(
    memberId: string,
    actor = 'admin'
  ): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    const target = rec.members.find((m) => m.id === memberId);
    if (!target) {
      throw new Error('Workspace member not found.');
    }
    rec.members = rec.members.filter((m) => m.id !== memberId);
    this.pushAudit(
      rec,
      actor,
      'member.removed',
      target.email,
      `Removed ${target.email} from workspace`,
      'security'
    );
    await this.save(rec);
    return this.toPublic(rec);
  }

  public async setShareProtection(
    input: {
      shareId: string;
      sceneId: string;
      mode?: 'private' | 'view' | 'edit' | 'open-session';
      token?: string;
      allowEmbed?: boolean;
      passwordHint?: string;
      sceneSnapshot?: Record<string, unknown>;
      passcode?: string;
      clearPasscode?: boolean;
      expiresAt?: string | number | null;
    },
    actor = 'admin'
  ): Promise<{ shareId: string; hasPasscode: boolean; expiresAt: string | null; revoked?: boolean }> {
    const rec = await this.load();
    if (input.mode === 'private') {
      for (const [k, v] of Object.entries(rec.shareProtections)) {
        if (k === input.shareId || v.sceneId === input.sceneId || (input.token && v.token === input.token)) {
          delete rec.shareProtections[k];
        }
      }
      this.pushAudit(
        rec,
        actor,
        'share.revoked',
        input.sceneId,
        `Revoked public share/open-session link for ${input.sceneId}`,
        'security'
      );
      await this.save(rec);
      return { shareId: input.shareId, hasPasscode: false, expiresAt: null, revoked: true };
    }

    const existing = rec.shareProtections[input.shareId] || {
      shareId: input.shareId,
      sceneId: input.sceneId,
      updatedAt: new Date().toISOString(),
    };
    if (input.mode) existing.mode = input.mode;
    if (input.token) existing.token = input.token;
    if (input.allowEmbed !== undefined) existing.allowEmbed = input.allowEmbed;
    if (input.passwordHint !== undefined) existing.passwordHint = input.passwordHint;
    if (input.sceneSnapshot && typeof input.sceneSnapshot === 'object') {
      existing.sceneSnapshot = input.sceneSnapshot;
    }

    if (input.clearPasscode) {
      delete existing.passcodeHash;
      delete existing.passcodeSalt;
    } else if (typeof input.passcode === 'string' && input.passcode.trim().length > 0) {
      const salt = crypto.randomBytes(16).toString('hex');
      const derived = crypto.scryptSync(input.passcode.trim(), salt, 32).toString('hex');
      existing.passcodeSalt = salt;
      existing.passcodeHash = derived;
    }
    if (input.expiresAt !== undefined) {
      if (typeof input.expiresAt === 'number' && Number.isFinite(input.expiresAt)) {
        existing.expiresAt = new Date(input.expiresAt).toISOString();
      } else if (typeof input.expiresAt === 'string' || input.expiresAt === null) {
        existing.expiresAt = input.expiresAt;
      }
    } else if (input.mode === 'open-session' && !existing.expiresAt) {
      existing.expiresAt = new Date(Date.now() + 24 * 3600_000).toISOString();
    }
    existing.updatedAt = new Date().toISOString();
    rec.shareProtections[input.shareId] = existing;
    this.pushAudit(
      rec,
      actor,
      'share.policy_updated',
      input.sceneId,
      `Share link protection updated (mode=${existing.mode || 'protected'}, passcode=${Boolean(existing.passcodeHash)})`,
      'security'
    );
    await this.save(rec);
    return {
      shareId: input.shareId,
      hasPasscode: Boolean(existing.passcodeHash),
      expiresAt: existing.expiresAt || null,
    };
  }

  public async getShareStatus(shareId: string): Promise<{
    exists: boolean;
    hasPasscode: boolean;
    expired: boolean;
    expiresAt: string | null;
    mode?: string;
    sceneId?: string;
    allowEmbed?: boolean;
  }> {
    const rec = await this.load();
    const p =
      rec.shareProtections[shareId] ||
      Object.values(rec.shareProtections).find((entry) => entry.token === shareId);
    if (!p) return { exists: false, hasPasscode: false, expired: false, expiresAt: null };
    const rawExpires = p.expiresAt as unknown;
    const expiresMs =
      typeof rawExpires === 'number'
        ? rawExpires
        : typeof rawExpires === 'string' && /^\d+$/.test(rawExpires.trim())
        ? Number(rawExpires.trim())
        : typeof rawExpires === 'string'
        ? Date.parse(rawExpires)
        : NaN;
    const expired = Number.isFinite(expiresMs) ? expiresMs < Date.now() : false;
    return {
      exists: true,
      hasPasscode: Boolean(p.passcodeHash),
      expired,
      expiresAt: Number.isFinite(expiresMs) ? new Date(expiresMs).toISOString() : p.expiresAt || null,
      mode: p.mode,
      sceneId: p.sceneId,
      allowEmbed: p.allowEmbed !== false,
    };
  }

  public async validateShareSession(params: {
    sceneId?: string;
    token?: string;
    mode?: string;
  }): Promise<
    | {
        ok: true;
        mode: string;
        expiresAt: string | null;
        sceneId: string;
        allowEmbed: boolean;
        hasPasscode: boolean;
        sceneSnapshot: Record<string, unknown> | null;
      }
    | {
        ok: false;
        status: 403 | 404 | 410;
        expired?: boolean;
        code?: 'SESSION_EXPIRED' | 'BOARD_NOT_FOUND';
        error: string;
      }
  > {
    const rec = await this.load();
    const requestedMode = params.mode || 'open-session';
    if (requestedMode === 'open-session' && !rec.policies.allowOpenSessions) {
      return {
        ok: false,
        status: 403,
        error: '24h Open Sessions are disabled by workspace administrator policy.',
      };
    }

    const token = (params.token || '').trim();
    if (!token) {
      return {
        ok: false,
        status: 403,
        error: 'A valid session token is required to join this shared session.',
      };
    }

    const exactSceneEntry = params.sceneId
      ? Object.values(rec.shareProtections).find(
          (p) => (p.token === token || p.shareId === token) && p.sceneId === params.sceneId
        )
      : undefined;
    const fallbackTokenEntry =
      rec.shareProtections[token] ||
      Object.values(rec.shareProtections).find((p) => p.token === token || p.shareId === token);
    const entry = exactSceneEntry || fallbackTokenEntry;

    if (!entry) {
      return {
        ok: false,
        status: 404,
        error: 'Session link is invalid, revoked, or no longer active.',
      };
    }
    if (entry.mode === 'private') {
      return {
        ok: false,
        status: 403,
        error: 'This board has been switched back to private access.',
      };
    }
    const rawExpires = entry.expiresAt as unknown;
    const expiresMs =
      typeof rawExpires === 'number'
        ? rawExpires
        : typeof rawExpires === 'string' && /^\d+$/.test(rawExpires.trim())
        ? Number(rawExpires.trim())
        : typeof rawExpires === 'string'
        ? Date.parse(rawExpires)
        : NaN;
    if (Number.isFinite(expiresMs) && expiresMs < Date.now()) {
      return {
        ok: false,
        status: 410,
        expired: true,
        code: 'SESSION_EXPIRED',
        error: 'This 24h Open Session link has expired.',
      };
    }
    if (params.sceneId && entry.sceneId !== params.sceneId) {
      return {
        ok: false,
        status: 404,
        code: 'BOARD_NOT_FOUND',
        error: `No active board matches "${params.sceneId}" for this shared session.`,
      };
    }

    return {
      ok: true,
      mode: entry.mode || requestedMode,
      expiresAt: Number.isFinite(expiresMs) ? new Date(expiresMs).toISOString() : entry.expiresAt || null,
      sceneId: entry.sceneId,
      allowEmbed: entry.allowEmbed !== false,
      hasPasscode: Boolean(entry.passcodeHash),
      sceneSnapshot: entry.sceneSnapshot || null,
    };
  }

  public async verifySharePasscode(
    shareId: string,
    passcode: string
  ): Promise<{ ok: boolean; expired: boolean }> {
    const rec = await this.load();
    const p =
      rec.shareProtections[shareId] ||
      Object.values(rec.shareProtections).find((entry) => entry.token === shareId);
    if (!p) return { ok: true, expired: false };
    const rawExpires = p.expiresAt as unknown;
    const expiresMs =
      typeof rawExpires === 'number'
        ? rawExpires
        : typeof rawExpires === 'string' && /^\d+$/.test(rawExpires.trim())
        ? Number(rawExpires.trim())
        : typeof rawExpires === 'string'
        ? Date.parse(rawExpires)
        : NaN;
    if (Number.isFinite(expiresMs) && expiresMs < Date.now()) {
      return { ok: false, expired: true };
    }
    if (!p.passcodeHash || !p.passcodeSalt) return { ok: true, expired: false };
    const derived = crypto.scryptSync(passcode.trim(), p.passcodeSalt, 32).toString('hex');
    try {
      const ok = crypto.timingSafeEqual(Buffer.from(p.passcodeHash, 'hex'), Buffer.from(derived, 'hex'));
      return { ok, expired: false };
    } catch {
      return { ok: false, expired: false };
    }
  }

  public async appendAudit(
    actor: string,
    action: string,
    target: string,
    detail: string,
    severity: 'info' | 'security' = 'info'
  ) {
    const rec = await this.load();
    this.pushAudit(rec, actor, action, target, detail, severity);
    await this.save(rec);
  }
}
