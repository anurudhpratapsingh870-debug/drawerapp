import crypto from 'crypto';
import type { CalqueAuthScope, CalqueSessionClaims } from '../../contracts/src/index.ts';

const TOKEN_PREFIX = 'cs_jwt';

export const CALQUE_SCOPE_RANK: Readonly<Record<CalqueAuthScope, number>> = {
  read: 1,
  'read-write': 2,
  admin: 3,
};

/**
 * Signs an SSO-compatible bearer token shared across all Calque SaaS apps
 * configured with the same `CALQUE_SESSION_SECRET`.
 */
export function signCalqueSessionToken(
  input: { sub: string; scope?: CalqueAuthScope; ttlMs?: number },
  secret: string
): string {
  const claims: CalqueSessionClaims = {
    sub: input.sub,
    scope: input.scope ?? 'read-write',
    iss: 'calque-suite',
    exp: Date.now() + (input.ttlMs ?? 24 * 60 * 60 * 1000),
  };
  const body = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${TOKEN_PREFIX}.${body}.${sig}`;
}

/**
 * Verifies signature (constant-time), issuer, and expiry of a Calque SSO bearer token.
 */
export function verifyCalqueSessionToken(token: string, secret: string): CalqueSessionClaims | null {
  if (!token || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) return null;
  const expected = crypto.createHmac('sha256', secret).update(parts[1]).digest('base64url');
  const a = Buffer.from(parts[2]);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as Partial<CalqueSessionClaims>;
    if (parsed.iss !== 'calque-suite') return null;
    if (typeof parsed.sub !== 'string' || !parsed.sub.trim()) return null;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    if (parsed.scope !== 'read' && parsed.scope !== 'read-write' && parsed.scope !== 'admin') return null;
    return parsed as CalqueSessionClaims;
  } catch {
    return null;
  }
}

export function extractBearerToken(authorizationHeader: string | undefined): string {
  if (!authorizationHeader) return '';
  return authorizationHeader.startsWith('Bearer ') ? authorizationHeader.slice(7).trim() : '';
}

export function hasRequiredScope(actual: CalqueAuthScope, required: CalqueAuthScope): boolean {
  return CALQUE_SCOPE_RANK[actual] >= CALQUE_SCOPE_RANK[required];
}

export function resolveSessionSecret(env: NodeJS.ProcessEnv = process.env): string {
  return (
    env.CALQUE_SESSION_SECRET ||
    env.SESSION_SECRET ||
    crypto.randomBytes(32).toString('hex')
  );
}
