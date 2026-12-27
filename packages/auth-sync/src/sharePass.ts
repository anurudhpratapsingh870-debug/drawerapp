import crypto from 'node:crypto';

export type SharePassRole = 'viewer' | 'commenter' | 'editor';

export interface SharePassRecord {
  id: string;
  fileId: string;
  tokenHash: string;
  tokenPrefix: string;
  role: SharePassRole;
  passwordHash?: string;
  allowedDomains: string[];
  expiresAt?: string;
  maxUses?: number;
  usesCount: number;
  revokedAt?: string;
  createdAt: string;
}

export function hashShareToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function hashSharePassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySharePassword(password: string, storedHash: string): boolean {
  const [salt, hex] = storedHash.split(':');
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(password, salt, 32);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function generateSharePass(input: {
  fileId: string;
  role?: SharePassRole;
  password?: string;
  allowedDomains?: string[];
  expiresInHours?: number;
  maxUses?: number;
}): { record: SharePassRecord; plaintextToken: string } {
  const plaintextToken = `csp_${crypto.randomBytes(20).toString('base64url')}`;
  const role: SharePassRole =
    input.role === 'editor' || input.role === 'commenter' ? input.role : 'viewer';
  const expiresAt =
    typeof input.expiresInHours === 'number' && input.expiresInHours > 0
      ? new Date(Date.now() + input.expiresInHours * 3_600_000).toISOString()
      : undefined;
  const record: SharePassRecord = {
    id: `sp_${crypto.randomBytes(6).toString('hex')}`,
    fileId: input.fileId,
    tokenHash: hashShareToken(plaintextToken),
    tokenPrefix: plaintextToken.slice(0, 10),
    role,
    passwordHash: input.password?.trim() ? hashSharePassword(input.password.trim()) : undefined,
    allowedDomains: (input.allowedDomains || [])
      .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
      .filter(Boolean)
      .slice(0, 20),
    expiresAt,
    maxUses: typeof input.maxUses === 'number' && input.maxUses > 0 ? Math.floor(input.maxUses) : undefined,
    usesCount: 0,
    createdAt: new Date().toISOString(),
  };
  return { record, plaintextToken };
}

export function evaluateSharePassAccess(
  pass: SharePassRecord,
  input: { password?: string; email?: string; nowMs?: number } = {}
): { ok: true; role: SharePassRole } | { ok: false; status: number; reason: string } {
  const now = input.nowMs ?? Date.now();
  if (pass.revokedAt) return { ok: false, status: 403, reason: 'Share pass has been revoked.' };
  if (pass.expiresAt && now > Date.parse(pass.expiresAt)) {
    return { ok: false, status: 403, reason: 'Share pass has expired.' };
  }
  if (pass.maxUses !== undefined && pass.usesCount >= pass.maxUses) {
    return { ok: false, status: 403, reason: 'Share pass reached its maximum uses.' };
  }
  if (pass.allowedDomains.length > 0) {
    const email = (input.email || '').trim().toLowerCase();
    const domain = email.includes('@') ? email.split('@')[1] : '';
    if (!domain || !pass.allowedDomains.includes(domain)) {
      return { ok: false, status: 403, reason: 'Email domain is not permitted by this share pass.' };
    }
  }
  if (pass.passwordHash) {
    if (!input.password || !verifySharePassword(input.password, pass.passwordHash)) {
      return { ok: false, status: 403, reason: 'Password required or incorrect.' };
    }
  }
  return { ok: true, role: pass.role };
}
