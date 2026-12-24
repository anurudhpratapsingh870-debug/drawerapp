import { signHmacSha256, timingSafeEqualHex } from '../security/crypto.ts';

/**
 * Stripe Billing Webhook Signature Verifier & Server-Side Quota Enforcer.
 */

export type BillingPlanTier = 'free' | 'pro' | 'team' | 'enterprise';

export interface PlanQuotaLimits {
  maxSeats: number;
  maxBoards: number;
  maxStorageMb: number;
  maxAiTokensPerMonth: number;
  allowsSso: boolean;
  allowsByok: boolean;
  allowsAuditExport: boolean;
}

export const PLAN_QUOTAS: Record<BillingPlanTier, PlanQuotaLimits> = {
  free: {
    maxSeats: 3,
    maxBoards: 25,
    maxStorageMb: 256,
    maxAiTokensPerMonth: 50_000,
    allowsSso: false,
    allowsByok: false,
    allowsAuditExport: false,
  },
  pro: {
    maxSeats: 15,
    maxBoards: 500,
    maxStorageMb: 10_240,
    maxAiTokensPerMonth: 1_000_000,
    allowsSso: false,
    allowsByok: false,
    allowsAuditExport: false,
  },
  team: {
    maxSeats: 100,
    maxBoards: 5_000,
    maxStorageMb: 102_400,
    maxAiTokensPerMonth: 5_000_000,
    allowsSso: true,
    allowsByok: false,
    allowsAuditExport: true,
  },
  enterprise: {
    maxSeats: 100_000,
    maxBoards: 1_000_000,
    maxStorageMb: 10_240_000,
    maxAiTokensPerMonth: 100_000_000,
    allowsSso: true,
    allowsByok: true,
    allowsAuditExport: true,
  },
};

export interface QuotaCheckResult {
  allowed: boolean;
  limit: number;
  current: number;
  projected: number;
  reason?: string;
}

export function evaluateQuota(
  plan: BillingPlanTier,
  metric: 'seats' | 'boards' | 'storageMb' | 'aiTokens',
  currentUsage: number,
  increment = 1
): QuotaCheckResult {
  const limits = PLAN_QUOTAS[plan] || PLAN_QUOTAS.free;
  const limit =
    metric === 'seats'
      ? limits.maxSeats
      : metric === 'boards'
      ? limits.maxBoards
      : metric === 'storageMb'
      ? limits.maxStorageMb
      : limits.maxAiTokensPerMonth;
  const projected = currentUsage + increment;
  if (projected > limit) {
    return {
      allowed: false,
      limit,
      current: currentUsage,
      projected,
      reason: `Plan '${plan}' limit reached for ${metric} (${currentUsage}/${limit}). Upgrade plan to continue.`,
    };
  }
  return { allowed: true, limit, current: currentUsage, projected };
}

/**
 * Verifies Stripe `Stripe-Signature` header (`t=<ts>,v1=<sig>`) with replay window.
 */
export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  webhookSecret: string,
  maxSkewSec = 300,
  nowSec = Math.floor(Date.now() / 1000)
): boolean {
  if (!signatureHeader || !webhookSecret) return false;
  let timestamp = '';
  const v1Sigs: string[] = [];

  for (const part of signatureHeader.split(',')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key === 't') timestamp = val;
    if (key === 'v1') v1Sigs.push(val);
  }

  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || v1Sigs.length === 0) return false;
  if (Math.abs(nowSec - ts) > maxSkewSec) return false;

  const expected = signHmacSha256(`${timestamp}.${rawBody}`, webhookSecret);
  return v1Sigs.some((sig) => timingSafeEqualHex(sig, expected));
}
