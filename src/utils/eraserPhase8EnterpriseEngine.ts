/**
 * Phase 8 Engine — Enterprise SCIM 2.0, Audit Logs (ECS + Splunk CIM),
 * Usage Reports, Atomic Billing & Credit Spend-Cap Ledger, SAML 2.0 Metadata
 * Validation, and Notion/Confluence oEmbed Descriptors.
 */

export interface EnterpriseAuditEvent {
  id: string;
  timestamp: string;
  organizationId?: string;
  teamId?: string;
  actor: string;
  action: string;
  resourceType?: string;
  resourceId?: string;
  detail?: string;
  ipAddress?: string;
  userAgent?: string;
  severity?: 'info' | 'warning' | 'critical';
}

/**
 * Formats an audit log entry in Elastic Common Schema (ECS) — the default Enterprise format.
 */
export function formatAuditLogEcs(entry: EnterpriseAuditEvent): Record<string, unknown> {
  return {
    '@timestamp': entry.timestamp,
    ecs: { version: '8.11.0' },
    event: {
      id: entry.id,
      action: entry.action,
      kind: 'event',
      severity: entry.severity === 'critical' ? 2 : entry.severity === 'warning' ? 4 : 6,
      outcome: 'success',
    },
    user: { name: entry.actor },
    organization: { id: entry.organizationId || 'org_primary' },
    labels: {
      team_id: entry.teamId || 'team_core',
      resource_type: entry.resourceType || 'workspace',
      resource_id: entry.resourceId || '',
    },
    source: entry.ipAddress ? { ip: entry.ipAddress } : undefined,
    user_agent: entry.userAgent ? { original: entry.userAgent } : undefined,
    message: entry.detail || `${entry.actor} performed ${entry.action}`,
  };
}

/**
 * Formats an audit log entry in Splunk Common Information Model (CIM).
 */
export function formatAuditLogSplunkCim(entry: EnterpriseAuditEvent): Record<string, unknown> {
  return {
    time: Math.floor(Date.parse(entry.timestamp) / 1000) || Math.floor(Date.now() / 1000),
    sourcetype: 'calque:audit',
    event: {
      action: entry.action,
      app: 'calque',
      src_user: entry.actor,
      object: entry.resourceId || entry.resourceType || 'workspace',
      object_category: entry.resourceType || 'workspace',
      status: 'success',
      severity: entry.severity || 'info',
      src_ip: entry.ipAddress || '',
      description: entry.detail || '',
      team_id: entry.teamId || 'team_core',
    },
  };
}

export interface CreditSubscriptionState {
  plan: 'free' | 'business' | 'business_plus' | 'enterprise' | 'starter_legacy';
  monthlyIncludedCredits: number | null; // null = unlimited
  creditsUsedThisPeriod: number;
  usageBasedEnabled: boolean;
  monthlySpendCapCents: number;
  overageCentsThisPeriod: number;
  costPerOverageCreditCents: number;
}

/**
 * Atomically evaluates and computes a credit deduction against plan allowance
 * and optional usage-based pricing spend cap.
 */
export function computeCreditCharge(
  sub: CreditSubscriptionState,
  credits: number
):
  | { ok: true; next: CreditSubscriptionState; overageChargedCents: number }
  | { ok: false; status: 402; error: string } {
  const amt = Math.max(0, Math.floor(credits));
  if (amt === 0) return { ok: true, next: { ...sub }, overageChargedCents: 0 };

  if (sub.monthlyIncludedCredits === null) {
    return {
      ok: true,
      next: { ...sub, creditsUsedThisPeriod: sub.creditsUsedThisPeriod + amt },
      overageChargedCents: 0,
    };
  }

  const nextUsed = sub.creditsUsedThisPeriod + amt;
  if (nextUsed <= sub.monthlyIncludedCredits) {
    return {
      ok: true,
      next: { ...sub, creditsUsedThisPeriod: nextUsed },
      overageChargedCents: 0,
    };
  }

  if (!sub.usageBasedEnabled) {
    return {
      ok: false,
      status: 402,
      error: `Monthly credit allowance (${sub.monthlyIncludedCredits}) reached. Enable Usage-Based Pricing or upgrade your plan.`,
    };
  }

  const billableOverageCredits =
    nextUsed - Math.max(sub.monthlyIncludedCredits, sub.creditsUsedThisPeriod);
  const chargeCents = billableOverageCredits * Math.max(1, sub.costPerOverageCreditCents);
  const nextOverage = sub.overageCentsThisPeriod + chargeCents;

  if (sub.monthlySpendCapCents > 0 && nextOverage > sub.monthlySpendCapCents) {
    return {
      ok: false,
      status: 402,
      error: `Monthly usage-based spend cap ($${(sub.monthlySpendCapCents / 100).toFixed(2)}) reached.`,
    };
  }

  return {
    ok: true,
    next: {
      ...sub,
      creditsUsedThisPeriod: nextUsed,
      overageCentsThisPeriod: nextOverage,
    },
    overageChargedCents: chargeCents,
  };
}

export interface UsageLedgerItem {
  userId: string;
  eventType: string;
  credits: number;
  costCents: number;
  timestamp: string;
}

export function buildUsageReportSummary(
  ledger: UsageLedgerItem[],
  rangeDays = 30
): {
  rangeDays: number;
  totalEvents: number;
  totalCredits: number;
  totalOverageCents: number;
  byMember: Array<{ userId: string; events: number; credits: number; costCents: number }>;
} {
  const days = Math.min(365, Math.max(1, Math.floor(rangeDays)));
  const cutoff = Date.now() - days * 86400_000;
  const scoped = ledger.filter((e) => Date.parse(e.timestamp) >= cutoff);
  const byUser = new Map<string, { userId: string; events: number; credits: number; costCents: number }>();
  let totalCredits = 0;
  let totalOverageCents = 0;

  for (const e of scoped) {
    totalCredits += e.credits;
    totalOverageCents += e.costCents;
    const prev = byUser.get(e.userId) || { userId: e.userId, events: 0, credits: 0, costCents: 0 };
    prev.events += 1;
    prev.credits += e.credits;
    prev.costCents += e.costCents;
    byUser.set(e.userId, prev);
  }

  return {
    rangeDays: days,
    totalEvents: scoped.length,
    totalCredits,
    totalOverageCents,
    byMember: Array.from(byUser.values()).sort((a, b) => b.credits - a.credits),
  };
}

export interface ScimUserResource {
  schemas: string[];
  id: string;
  userName: string;
  displayName: string;
  active: boolean;
  emails: Array<{ value: string; primary: boolean }>;
  meta: { resourceType: 'User'; lastModified: string };
}

export function toScimUserResource(user: {
  id: string;
  email: string;
  displayName: string;
  active?: boolean;
  updatedAt?: string;
}): ScimUserResource {
  return {
    schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
    id: user.id,
    userName: user.email,
    displayName: user.displayName,
    active: user.active !== false,
    emails: [{ value: user.email, primary: true }],
    meta: {
      resourceType: 'User',
      lastModified: user.updatedAt || new Date().toISOString(),
    },
  };
}

export function buildOEmbedResponse(input: {
  url: string;
  title: string;
  embedUrl: string;
  width?: number;
  height?: number;
}): Record<string, unknown> {
  const width = Math.min(1600, Math.max(320, input.width || 800));
  const height = Math.min(1000, Math.max(200, input.height || 480));
  const safeSrc = input.embedUrl.replace(/"/g, '&quot;');
  const safeTitle = input.title.replace(/"/g, '&quot;');
  return {
    version: '1.0',
    type: 'rich',
    provider_name: 'Calque Studio',
    provider_url: input.url.split('/').slice(0, 3).join('/'),
    title: input.title,
    width,
    height,
    html: `<iframe src="${safeSrc}" title="${safeTitle}" width="${width}" height="${height}" frameborder="0" allowfullscreen style="border:1px solid #e2e8f0;border-radius:8px;max-width:100%;"></iframe>`,
  };
}

export function validateSamlConfigFields(input: {
  entryPoint?: string;
  issuer?: string;
  certPem?: string;
}): { ok: true } | { ok: false; error: string } {
  if (!input.entryPoint || !/^https:\/\//i.test(input.entryPoint.trim())) {
    return { ok: false, error: 'SAML IdP entryPoint must be a valid https:// URL.' };
  }
  if (!input.issuer || input.issuer.trim().length < 3) {
    return { ok: false, error: 'SAML issuer / Entity ID is required.' };
  }
  if (!input.certPem || !/BEGIN CERTIFICATE/i.test(input.certPem)) {
    return { ok: false, error: 'SAML X.509 certificate PEM block is required.' };
  }
  return { ok: true };
}
