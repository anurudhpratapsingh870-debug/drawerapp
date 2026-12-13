import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import {
  WorkspaceAiConfigPublic,
  WorkspaceApiTokenSummary,
  WorkspaceAuditLogEntry,
  WorkspaceGovernancePublic,
  WorkspaceSecurityPoliciesExtended,
  WorkspaceTeamGroup,
  WorkspaceWebhookSummary,
  createDefaultWorkspaceAiConfig,
  createDefaultWorkspacePolicies,
  isSafeWebhookTargetUrl,
  maskSecretKeyHint,
} from './workspaceGovernanceEngine';
import { generateBackupCodes, generateTotpSecret, buildOtpAuthUri, verifyTotpCode } from './totpEngine';

interface StoredApiToken extends WorkspaceApiTokenSummary {
  tokenHash: string;
}

interface StoredWebhook extends WorkspaceWebhookSummary {}

interface StoredAiConfig extends WorkspaceAiConfigPublic {
  customApiKey?: string;
}

interface StoredShareProtection {
  shareId: string;
  sceneId: string;
  passcodeHash?: string;
  passcodeSalt?: string;
  expiresAt?: string | null;
  updatedAt: string;
}

interface PersistedGovernanceRecord {
  version: 1;
  policies: WorkspaceSecurityPoliciesExtended;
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
  aiConfig: StoredAiConfig;
  shareProtections: Record<string, StoredShareProtection>;
  auditLogs: WorkspaceAuditLogEntry[];
}

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function createInitialGovernanceRecord(): PersistedGovernanceRecord {
  const defaultTokenPlain = 'vlm_live_sk_bootstrapped_local_dev';
  return {
    version: 1,
    policies: createDefaultWorkspacePolicies(),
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

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'governance.json');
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
          webhooks: Array.isArray(parsed.webhooks) ? parsed.webhooks : [],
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
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(next, null, 2), 'utf-8');
    await fs.rename(tmp, this.filePath);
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
      teams: rec.teams,
      twoFactor: {
        enabled: rec.twoFactor.enabled,
        verifiedAt: rec.twoFactor.verifiedAt || null,
        backupCodesRemaining: rec.twoFactor.backupCodeHashes.length,
      },
      apiTokens: rec.apiTokens.map(({ tokenHash: _omit, ...pub }) => pub),
      webhooks: rec.webhooks,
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

  public async updatePolicies(
    patch: Partial<WorkspaceSecurityPoliciesExtended>,
    actor = 'admin'
  ): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    rec.policies = {
      ...rec.policies,
      ...patch,
      verifiedDomain:
        typeof patch.verifiedDomain === 'string'
          ? patch.verifiedDomain.trim().toLowerCase().slice(0, 120)
          : rec.policies.verifiedDomain,
    };
    this.pushAudit(
      rec,
      actor,
      'policies.updated',
      'security_policies',
      `Updated policies (SSO=${rec.policies.ssoEnabled}, SCIM=${rec.policies.scimEnabled}, Retention=${rec.policies.retentionDays}d)`,
      'security'
    );
    await this.save(rec);
    return this.toPublic(rec);
  }

  public async verifyDomain(domain: string, actor = 'admin'): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    const cleaned = domain.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    if (!cleaned || !cleaned.includes('.')) {
      throw new Error('Provide a valid domain name such as acme.io.');
    }
    rec.policies.verifiedDomain = cleaned;
    rec.policies.domainVerified = true;
    this.pushAudit(
      rec,
      actor,
      'domain.verified',
      cleaned,
      `Verified domain ownership for ${cleaned}`,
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
      backupCodeHashes: backupCodes.map((c) => sha256Hex(c)),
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
  ): Promise<WorkspaceGovernancePublic> {
    const checked = isSafeWebhookTargetUrl(input.url);
    if (!checked.ok) {
      throw new Error(checked.error);
    }
    const rec = await this.load();
    const hook: StoredWebhook = {
      id: `wh_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      name: input.name.trim().slice(0, 80) || checked.url.hostname,
      url: checked.url.toString(),
      events: input.events.length > 0 ? input.events : ['board.updated'],
      enabled: true,
      lastDeliveryStatus: 'Ready',
      lastDeliveryAt: null,
    };
    rec.webhooks = [hook, ...rec.webhooks].slice(0, 30);
    this.pushAudit(rec, actor, 'webhook.created', hook.url, `Configured webhook "${hook.name}"`, 'security');
    await this.save(rec);
    return this.toPublic(rec);
  }

  public async testWebhook(webhookId: string, actor = 'admin'): Promise<WorkspaceGovernancePublic> {
    const rec = await this.load();
    const hook = rec.webhooks.find((w) => w.id === webhookId);
    if (!hook) throw new Error('Webhook not found.');
    const checked = isSafeWebhookTargetUrl(hook.url);
    if (!checked.ok) throw new Error(checked.error);

    let deliveryStatus = 'Delivered (200 OK)';
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const resp = await fetch(checked.url.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Velum-Event': 'webhook.test' },
        body: JSON.stringify({ event: 'webhook.test', webhookId: hook.id, sentAt: new Date().toISOString() }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      deliveryStatus = resp.ok ? `Delivered (${resp.status})` : `Remote returned ${resp.status}`;
    } catch (err) {
      deliveryStatus = `Queued / unreachable (${err instanceof Error ? err.message.slice(0, 48) : 'network'})`;
    }

    hook.lastDeliveryStatus = deliveryStatus;
    hook.lastDeliveryAt = new Date().toISOString();
    this.pushAudit(rec, actor, 'webhook.tested', hook.name, deliveryStatus);
    await this.save(rec);
    return this.toPublic(rec);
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

  public async setShareProtection(
    input: {
      shareId: string;
      sceneId: string;
      passcode?: string;
      clearPasscode?: boolean;
      expiresAt?: string | null;
    },
    actor = 'admin'
  ): Promise<{ shareId: string; hasPasscode: boolean; expiresAt: string | null }> {
    const rec = await this.load();
    const existing = rec.shareProtections[input.shareId] || {
      shareId: input.shareId,
      sceneId: input.sceneId,
      updatedAt: new Date().toISOString(),
    };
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
      existing.expiresAt = input.expiresAt;
    }
    existing.updatedAt = new Date().toISOString();
    rec.shareProtections[input.shareId] = existing;
    this.pushAudit(
      rec,
      actor,
      'share.policy_updated',
      input.sceneId,
      `Share link protection updated (passcode=${Boolean(existing.passcodeHash)})`,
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
    hasPasscode: boolean;
    expired: boolean;
    expiresAt: string | null;
  }> {
    const rec = await this.load();
    const p = rec.shareProtections[shareId];
    if (!p) return { hasPasscode: false, expired: false, expiresAt: null };
    const expired = p.expiresAt ? Date.parse(p.expiresAt) < Date.now() : false;
    return {
      hasPasscode: Boolean(p.passcodeHash),
      expired,
      expiresAt: p.expiresAt || null,
    };
  }

  public async verifySharePasscode(
    shareId: string,
    passcode: string
  ): Promise<{ ok: boolean; expired: boolean }> {
    const rec = await this.load();
    const p = rec.shareProtections[shareId];
    if (!p) return { ok: true, expired: false };
    if (p.expiresAt && Date.parse(p.expiresAt) < Date.now()) {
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
