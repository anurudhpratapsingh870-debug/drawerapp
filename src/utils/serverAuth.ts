import crypto from 'crypto';
import fs from 'fs/promises';
import { readFileSync } from 'fs';
import path from 'path';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { ServerGovernanceStore } from './serverGovernanceStore.ts';

function getFirebaseProjectId(): string {
  try {
    const candidates = [
      new URL('../../firebase-applet-config.json', import.meta.url),
      new URL('./firebase-applet-config.json', import.meta.url),
      path.resolve(process.cwd(), 'firebase-applet-config.json'),
    ];
    for (const cand of candidates) {
      try {
        const raw = readFileSync(cand, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed?.projectId) return String(parsed.projectId);
      } catch {
        // try next candidate
      }
    }
  } catch {
    // ignore
  }
  return process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || 'steam-diagram-p3bk6';
}

const firebaseConfig = { projectId: getFirebaseProjectId() };

export type AuthScope = 'read' | 'read-write' | 'admin';

export interface VerifiedRequestAuth {
  kind: 'firebase' | 'api-token' | 'guest-session';
  uid: string;
  actor: string;
  email?: string;
  scope: AuthScope;
  tokenPrefix?: string;
}

export interface FirebaseDecodedToken {
  uid: string;
  email?: string;
  name?: string;
  email_verified?: boolean;
}

export type FirebaseTokenVerifier = (idToken: string) => Promise<FirebaseDecodedToken>;

let cachedAdminVerifier: FirebaseTokenVerifier | null = null;

export function getFirebaseIdTokenVerifier(): FirebaseTokenVerifier {
  if (cachedAdminVerifier) return cachedAdminVerifier;
  const app =
    getApps().length === 0
      ? initializeApp({ projectId: firebaseConfig.projectId })
      : getApp();
  const adminAuth = getAuth(app);
  cachedAdminVerifier = async (idToken: string) => {
    // Non-revocation check requires zero IAM permissions and works cleanly across environments.
    const decoded = await adminAuth.verifyIdToken(idToken);
    return {
      uid: decoded.uid,
      email: decoded.email,
      name: typeof decoded.name === 'string' ? decoded.name : undefined,
      email_verified: decoded.email_verified,
    };
  };
  return cachedAdminVerifier;
}

export function scopeSatisfies(actual: AuthScope, required: AuthScope): boolean {
  const rank: Record<AuthScope, number> = {
    read: 1,
    'read-write': 2,
    admin: 3,
  };
  return rank[actual] >= rank[required];
}

/**
 * Manages server-signed local guest session tokens (for browsers using local-first vault
 * prior to optional Google Sign-In) so zero routes accept unauthenticated requests.
 */
export class ServerSessionSigner {
  private secretFile: string;
  private secretHex: string | null = null;

  constructor(dataDir: string) {
    this.secretFile = path.join(dataDir, 'session-secret.key');
  }

  private async getSecret(): Promise<string> {
    if (this.secretHex) return this.secretHex;
    if (process.env.VELUM_SESSION_SECRET && process.env.VELUM_SESSION_SECRET.length >= 32) {
      this.secretHex = process.env.VELUM_SESSION_SECRET;
      return this.secretHex;
    }
    try {
      const existing = (await fs.readFile(this.secretFile, 'utf-8')).trim();
      if (existing.length >= 32) {
        this.secretHex = existing;
        return existing;
      }
    } catch {
      // create fresh secret
    }
    const generated = crypto.randomBytes(32).toString('hex');
    await fs.mkdir(path.dirname(this.secretFile), { recursive: true });
    await fs.writeFile(this.secretFile, generated, { mode: 0o600 });
    this.secretHex = generated;
    return generated;
  }

  public async issueGuestToken(label = 'Local Workspace User', ttlMs = 12 * 3600_000): Promise<{
    token: string;
    expiresAt: string;
    uid: string;
  }> {
    const secret = await this.getSecret();
    const uid = `guest_${crypto.randomBytes(6).toString('hex')}`;
    const exp = Date.now() + ttlMs;
    const payload = Buffer.from(
      JSON.stringify({
        typ: 'guest-session',
        uid,
        actor: label.slice(0, 80) || 'Guest Creator',
        scope: 'read-write' as AuthScope,
        exp,
      })
    ).toString('base64url');
    const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    return {
      token: `vlm_sess_${payload}.${sig}`,
      expiresAt: new Date(exp).toISOString(),
      uid,
    };
  }

  public async verifyGuestToken(rawToken: string): Promise<VerifiedRequestAuth | null> {
    if (!rawToken.startsWith('vlm_sess_')) return null;
    const body = rawToken.slice('vlm_sess_'.length);
    const parts = body.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    if (!payload || !sig) return null;
    const secret = await this.getSecret();
    const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    try {
      const a = Buffer.from(sig);
      const b = Buffer.from(expectedSig);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
      const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
        typ?: string;
        uid?: string;
        actor?: string;
        scope?: AuthScope;
        exp?: number;
      };
      if (decoded.typ !== 'guest-session' || !decoded.uid || !decoded.exp || decoded.exp < Date.now()) {
        return null;
      }
      return {
        kind: 'guest-session',
        uid: decoded.uid,
        actor: decoded.actor || 'Guest Creator',
        scope: decoded.scope || 'read-write',
      };
    } catch {
      return null;
    }
  }
}

export async function authenticateBearerCredential(
  rawCredential: string | undefined,
  deps: {
    governanceStore: ServerGovernanceStore;
    sessionSigner: ServerSessionSigner;
    verifyFirebaseToken?: FirebaseTokenVerifier;
    verifySchemaApiToken?: (rawToken: string) => Promise<{
      ok: true;
      token: { id: string; label: string; prefix: string; scope: 'read' | 'read-write' | 'admin' };
    } | { ok: false }>;
  }
): Promise<{ ok: true; auth: VerifiedRequestAuth } | { ok: false; error: string }> {
  if (!rawCredential) {
    return { ok: false, error: 'Missing Authorization Bearer token.' };
  }
  const token = rawCredential.startsWith('Bearer ')
    ? rawCredential.slice(7).trim()
    : rawCredential.trim();

  if (!token) {
    return { ok: false, error: 'Empty Bearer token.' };
  }

  // 1. Scoped Workspace API Tokens (vlm_live_*)
  if (token.startsWith('vlm_live_')) {
    const apiAuth = await deps.governanceStore.authenticateBearerToken(`Bearer ${token}`);
    if (!apiAuth.ok) {
      return { ok: false, error: 'Invalid or revoked Workspace API token.' };
    }
    return {
      ok: true,
      auth: {
        kind: 'api-token',
        uid: apiAuth.token.id,
        actor: apiAuth.token.name,
        scope: apiAuth.token.scope,
        tokenPrefix: apiAuth.token.prefix,
      },
    };
  }

  // 1b. Scoped Schema Platform API Tokens (cs_*, excluding SSO cs_jwt.* tokens)
  if (token.startsWith('cs_') && !token.startsWith('cs_jwt.') && deps.verifySchemaApiToken) {
    const schemaAuth = await deps.verifySchemaApiToken(token);
    if (!schemaAuth.ok) {
      return { ok: false, error: 'Invalid, expired, or revoked Schema API token.' };
    }
    return {
      ok: true,
      auth: {
        kind: 'api-token',
        uid: schemaAuth.token.id,
        actor: `Schema Token: ${schemaAuth.token.label}`,
        scope: schemaAuth.token.scope,
        tokenPrefix: schemaAuth.token.prefix,
      },
    };
  }

  // 2. Signed Local-First Guest Session Tokens (vlm_sess_*)
  if (token.startsWith('vlm_sess_')) {
    const guest = await deps.sessionSigner.verifyGuestToken(token);
    if (!guest) {
      return { ok: false, error: 'Expired or invalid workspace session token.' };
    }
    return { ok: true, auth: guest };
  }

  // 3. Firebase ID Token (JWT verified via firebase-admin verifyIdToken)
  if (token.split('.').length === 3) {
    try {
      const verifier = deps.verifyFirebaseToken || getFirebaseIdTokenVerifier();
      const decoded = await verifier(token);
      if (!decoded || !decoded.uid) {
        return { ok: false, error: 'Invalid Firebase ID token.' };
      }
      return {
        ok: true,
        auth: {
          kind: 'firebase',
          uid: decoded.uid,
          email: decoded.email,
          actor: decoded.email || decoded.name || decoded.uid,
          scope: 'admin',
        },
      };
    } catch {
      return { ok: false, error: 'Firebase ID token verification failed or expired.' };
    }
  }

  return { ok: false, error: 'Unrecognized credential format.' };
}
