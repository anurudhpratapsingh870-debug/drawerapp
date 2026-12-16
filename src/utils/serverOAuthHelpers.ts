import crypto from 'node:crypto';

export type OAuthProviderId = 'github' | 'linear' | 'jira' | 'slack';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;

export interface PendingOAuthStateEntry {
  provider: OAuthProviderId;
  nonceHash: string;
  codeVerifier?: string;
  expiresAt: number;
}

export interface ProviderOAuthTokenRecord {
  accessToken: string;
  refreshToken?: string;
  cloudId?: string;
  accountLabel?: string;
  connectedAt: string;
}

export interface OAuthSessionEntry {
  providers: Partial<Record<OAuthProviderId, ProviderOAuthTokenRecord>>;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __velumOAuthPendingStates?: Map<string, PendingOAuthStateEntry>;
  __velumOAuthSessions?: Map<string, OAuthSessionEntry>;
};

const pendingStates = (globalStore.__velumOAuthPendingStates ??= new Map());
const sessions = (globalStore.__velumOAuthSessions ??= new Map());

export const OAUTH_STATE_COOKIE_NAME = 'oauth_state_nonce';
export const OAUTH_SESSION_COOKIE_NAME = 'oauth_session';

export interface OAuthProviderMetadata {
  id: OAuthProviderId;
  label: string;
  clientIdEnv: string;
  clientSecretEnv: string;
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  callbackPath: string;
  extraAuthParams?: Record<string, string>;
}

export const OAUTH_PROVIDER_CONFIGS: Record<OAuthProviderId, OAuthProviderMetadata> = {
  github: {
    id: 'github',
    label: 'GitHub',
    clientIdEnv: 'GITHUB_CLIENT_ID',
    clientSecretEnv: 'GITHUB_CLIENT_SECRET',
    authorizeUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    scope: 'repo read:user',
    callbackPath: '/auth/callback/github',
  },
  linear: {
    id: 'linear',
    label: 'Linear',
    clientIdEnv: 'LINEAR_CLIENT_ID',
    clientSecretEnv: 'LINEAR_CLIENT_SECRET',
    authorizeUrl: 'https://linear.app/oauth/authorize',
    tokenUrl: 'https://api.linear.app/oauth/token',
    scope: 'read,write,issues:create',
    callbackPath: '/auth/callback/linear',
    extraAuthParams: { prompt: 'consent' },
  },
  jira: {
    id: 'jira',
    label: 'Atlassian Jira',
    clientIdEnv: 'JIRA_CLIENT_ID',
    clientSecretEnv: 'JIRA_CLIENT_SECRET',
    authorizeUrl: 'https://auth.atlassian.com/authorize',
    tokenUrl: 'https://auth.atlassian.com/oauth/token',
    scope: 'read:jira-work write:jira-work offline_access',
    callbackPath: '/auth/callback/jira',
    extraAuthParams: { audience: 'api.atlassian.com', prompt: 'consent' },
  },
  slack: {
    id: 'slack',
    label: 'Slack',
    clientIdEnv: 'SLACK_CLIENT_ID',
    clientSecretEnv: 'SLACK_CLIENT_SECRET',
    authorizeUrl: 'https://slack.com/oauth/v2/authorize',
    tokenUrl: 'https://slack.com/api/oauth.v2.access',
    scope: 'chat:write,incoming-webhook',
    callbackPath: '/auth/callback/slack',
  },
};

export function isValidOAuthProvider(raw: string): raw is OAuthProviderId {
  return raw === 'github' || raw === 'linear' || raw === 'jira' || raw === 'slack';
}

export function getAppUrl(): string {
  const raw = process.env['APP_URL'];
  const effective = raw && raw !== 'MY_APP_URL' ? raw : 'http://localhost:3000';
  return effective.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  return originHeader === getExpectedOrigin();
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createPkceVerifierAndChallenge(): {
  codeVerifier: string;
  codeChallenge: string;
} {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier, 'ascii')
    .digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function createOAuthState(
  provider: OAuthProviderId,
  options?: { withPkce?: boolean }
): { state: string; nonce: string; codeChallenge?: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldest = pendingStates.keys().next().value;
    if (!oldest) break;
    pendingStates.delete(oldest);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  let codeVerifier: string | undefined;
  let codeChallenge: string | undefined;
  if (options?.withPkce) {
    const pkce = createPkceVerifierAndChallenge();
    codeVerifier = pkce.codeVerifier;
    codeChallenge = pkce.codeChallenge;
  }

  pendingStates.set(state, {
    provider,
    nonceHash: sha256Hex(nonce),
    codeVerifier,
    expiresAt: now + STATE_TTL_MS,
  });

  return { state, nonce, codeChallenge };
}

export function consumeOAuthState(
  expectedProvider: OAuthProviderId,
  incomingState: string | undefined,
  cookieNonce: string | undefined
): { ok: true; codeVerifier?: string } | { ok: false } {
  if (!incomingState || !cookieNonce) return { ok: false };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { ok: false };
  pendingStates.delete(incomingState); // Single-use
  if (entry.provider !== expectedProvider || entry.expiresAt <= Date.now()) {
    return { ok: false };
  }

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return { ok: false };
  }
  return { ok: true, codeVerifier: entry.codeVerifier };
}

export function saveProviderSessionToken(
  existingSessionId: string | undefined,
  provider: OAuthProviderId,
  record: ProviderOAuthTokenRecord
): string {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldest = sessions.keys().next().value;
    if (!oldest) break;
    sessions.delete(oldest);
  }

  const sessionId =
    existingSessionId && sessions.has(existingSessionId)
      ? existingSessionId
      : crypto.randomBytes(32).toString('hex');

  const current = sessions.get(sessionId);
  sessions.set(sessionId, {
    providers: {
      ...(current?.providers || {}),
      [provider]: record,
    },
    expiresAt: now + SESSION_TTL_MS,
  });
  return sessionId;
}

export function getProviderSessionRecord(
  sessionId: string | undefined,
  provider: OAuthProviderId
): ProviderOAuthTokenRecord | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry.providers[provider] || null;
}

export function getOAuthSessionSummary(sessionId: string | undefined): Record<
  OAuthProviderId,
  { connected: boolean; configured: boolean; callbackPath: string; accountLabel?: string; cloudId?: string }
> {
  const result = {} as Record<
    OAuthProviderId,
    { connected: boolean; configured: boolean; callbackPath: string; accountLabel?: string; cloudId?: string }
  >;

  (Object.keys(OAUTH_PROVIDER_CONFIGS) as OAuthProviderId[]).forEach((pid) => {
    const cfg = OAUTH_PROVIDER_CONFIGS[pid];
    const rec = getProviderSessionRecord(sessionId, pid);
    const configured = Boolean(process.env[cfg.clientIdEnv] && process.env[cfg.clientSecretEnv]);
    result[pid] = {
      connected: Boolean(rec?.accessToken),
      configured,
      callbackPath: cfg.callbackPath,
      accountLabel: rec?.accountLabel,
      cloudId: rec?.cloudId,
    };
  });
  return result;
}

export function removeProviderFromSession(
  sessionId: string | undefined,
  provider?: OAuthProviderId
): void {
  if (!sessionId) return;
  if (!provider) {
    sessions.delete(sessionId);
    return;
  }
  const entry = sessions.get(sessionId);
  if (!entry) return;
  delete entry.providers[provider];
  if (Object.keys(entry.providers).length === 0) {
    sessions.delete(sessionId);
  }
}

export function renderOAuthCallbackHtml(
  success: boolean,
  provider: OAuthProviderId,
  errorMessage?: string
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider }
    : { type: 'OAUTH_AUTH_ERROR', provider, error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? `${OAUTH_PROVIDER_CONFIGS[provider].label} connected successfully. This window will close automatically.`
    : `${OAUTH_PROVIDER_CONFIGS[provider].label} authentication failed. You can close this window and try again.`;

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Velum OAuth Callback</title></head>
  <body>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
