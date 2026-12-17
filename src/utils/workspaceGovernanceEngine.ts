/**
 * Workspace Governance, RBAC, Security Policies, Webhooks, API Keys & AI Policy Types/Defaults
 */

import type { WorkspaceMember } from '../types/excalidraw.ts';

export interface WorkspaceTeamGroup {
  id: string;
  name: string;
  description: string;
  memberEmails: string[];
  createdAt: string;
}

export interface WorkspaceApiTokenSummary {
  id: string;
  name: string;
  prefix: string;
  scope: 'read' | 'read-write' | 'admin';
  createdAt: string;
  lastUsedAt?: string | null;
}

export interface WorkspaceWebhookSummary {
  id: string;
  name: string;
  url: string;
  events: Array<'board.updated' | 'share.created' | 'member.invited' | 'comment.added'>;
  enabled: boolean;
  secretHint?: string;
  lastDeliveryStatus?: string | null;
  lastDeliveryAt?: string | null;
}

export interface WorkspaceWebhookDelivery {
  id: string;
  webhookId: string;
  webhookName: string;
  event: string;
  timestamp: string;
  ok: boolean;
  statusCode: number | null;
  statusText: string;
  durationMs: number;
  signatureHeader?: string;
}

export interface WorkspaceAuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  severity: 'info' | 'security';
}

export type ExternalAiProvider = 'gemini' | 'openai-compatible' | 'anthropic-compatible' | 'local-offline';

export interface WorkspaceAiConfigPublic {
  aiEnabled: boolean;
  allowExternalProviders: boolean;
  trainingOptOut: boolean;
  provider: ExternalAiProvider;
  model: string;
  customBaseUrl?: string;
  hasCustomApiKey: boolean;
  maskedKeyHint?: string;
  updatedAt?: string;
}

export interface WorkspaceSecurityPoliciesExtended {
  allowOpenSessions: boolean;
  ssoEnabled: boolean;
  ssoProvider: 'google' | 'saml' | 'oidc';
  ssoEntryPoint?: string;
  ssoIssuer?: string;
  scimEnabled: boolean;
  scimEndpoint?: string;
  domainCaptureEnabled: boolean;
  verifiedDomain: string;
  domainVerificationToken: string;
  domainVerified: boolean;
  lastDnsCheckAt?: string | null;
  lastDnsStatus?: string | null;
  retentionDays: 0 | 30 | 90 | 365;
  requireTwoFactorForAdmins: boolean;
}

export interface WorkspaceGovernancePublic {
  policies: WorkspaceSecurityPoliciesExtended;
  members: WorkspaceMember[];
  teams: WorkspaceTeamGroup[];
  twoFactor: {
    enabled: boolean;
    verifiedAt?: string | null;
    backupCodesRemaining: number;
    challengeRequired?: boolean;
  };
  apiTokens: WorkspaceApiTokenSummary[];
  webhooks: WorkspaceWebhookSummary[];
  webhookDeliveries: WorkspaceWebhookDelivery[];
  aiConfig: WorkspaceAiConfigPublic;
  auditLogs: WorkspaceAuditLogEntry[];
}

export function createDefaultWorkspacePolicies(): WorkspaceSecurityPoliciesExtended {
  return {
    allowOpenSessions: true,
    ssoEnabled: false,
    ssoProvider: 'google',
    ssoEntryPoint: '',
    ssoIssuer: '',
    scimEnabled: false,
    scimEndpoint: '/api/workspace/scim/v2',
    domainCaptureEnabled: false,
    verifiedDomain: 'company.com',
    domainVerificationToken: 'velum-domain-verify=vlm_784a21c9e',
    domainVerified: false,
    lastDnsCheckAt: null,
    lastDnsStatus: 'Pending DNS TXT lookup',
    retentionDays: 90,
    requireTwoFactorForAdmins: false,
  };
}

export function createDefaultWorkspaceAiConfig(): WorkspaceAiConfigPublic {
  return {
    aiEnabled: true,
    allowExternalProviders: true,
    trainingOptOut: true,
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    customBaseUrl: '',
    hasCustomApiKey: false,
    maskedKeyHint: undefined,
  };
}

export function maskSecretKeyHint(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function canMemberPerformGovernanceAction(
  role: WorkspaceMember['role'] | undefined,
  action: 'view' | 'edit_board' | 'manage_security' | 'manage_tokens' | 'manage_members'
): boolean {
  const effective = role || 'Owner';
  if (effective === 'Owner' || effective === 'Admin') return true;
  if (effective === 'Editor') return action === 'view' || action === 'edit_board';
  return action === 'view';
}

/**
 * Validates outbound webhook URLs against SSRF targets (blocks localhost, private IPv4/IPv6, metadata IPs).
 */
export function isSafeWebhookTargetUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, error: 'Webhook URL must use https:// or http://.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host === 'metadata.google.internal' ||
      host === '169.254.169.254' ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^169\.254\./.test(host)
    ) {
      return { ok: false, error: 'Private, loopback, or metadata webhook hosts are blocked for security.' };
    }
    return { ok: true, url: parsed };
  } catch {
    return { ok: false, error: 'Enter a valid webhook URL.' };
  }
}
