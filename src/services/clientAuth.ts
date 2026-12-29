import { loadAiSpeedProfile } from '../utils/aiProviderLayer';

let firebaseTokenGetter: ((forceRefresh: boolean) => Promise<string | null>) | null = null;

export function registerFirebaseTokenGetter(
  getter: ((forceRefresh: boolean) => Promise<string | null>) | null
): void {
  firebaseTokenGetter = getter;
}

const GUEST_TOKEN_STORAGE_KEY = 'velum_guest_session_token_v1';
const TWO_FACTOR_SESSION_KEY = 'velum_2fa_elevation_token_v1';
const ACTIVE_MEMBER_ID_KEY = 'calque_active_member_id_v1';

let inMemoryGuestToken: string | null = null;
let guestTokenPromise: Promise<string | null> | null = null;
let guestTokenCooldownUntil = 0;

export function getActiveWorkspaceMemberId(): string {
  try {
    return sessionStorage.getItem(ACTIVE_MEMBER_ID_KEY) || 'owner_local';
  } catch {
    return 'owner_local';
  }
}

export function setActiveWorkspaceMemberId(memberId: string | null): void {
  try {
    if (memberId && memberId !== 'owner_local') {
      sessionStorage.setItem(ACTIVE_MEMBER_ID_KEY, memberId);
    } else {
      sessionStorage.removeItem(ACTIVE_MEMBER_ID_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function getStoredGuestToken(): string | null {
  if (inMemoryGuestToken) return inMemoryGuestToken;
  try {
    const val = sessionStorage.getItem(GUEST_TOKEN_STORAGE_KEY);
    if (val) inMemoryGuestToken = val;
    return val;
  } catch {
    return null;
  }
}

function storeGuestToken(token: string | null): void {
  inMemoryGuestToken = token;
  try {
    if (token) {
      sessionStorage.setItem(GUEST_TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(GUEST_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getTwoFactorSessionToken(): string | null {
  try {
    return sessionStorage.getItem(TWO_FACTOR_SESSION_KEY);
  } catch {
    return null;
  }
}

export function setTwoFactorSessionToken(token: string | null): void {
  try {
    if (token) {
      sessionStorage.setItem(TWO_FACTOR_SESSION_KEY, token);
    } else {
      sessionStorage.removeItem(TWO_FACTOR_SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function fetchFreshGuestToken(actorName = 'Workspace Guest'): Promise<string | null> {
  if (Date.now() < guestTokenCooldownUntil) return null;
  if (guestTokenPromise) return guestTokenPromise;
  guestTokenPromise = (async () => {
    try {
      let resolvedName = actorName;
      let collaboratorId: string | undefined;
      try {
        const stored = localStorage.getItem('calque_collab_identity_v1');
        if (stored) {
          const parsed = JSON.parse(stored) as { displayName?: string; uniqueId?: string };
          if (typeof parsed.displayName === 'string' && parsed.displayName.trim()) {
            resolvedName = parsed.displayName.trim().slice(0, 60);
          }
          if (typeof parsed.uniqueId === 'string' && parsed.uniqueId.trim()) {
            collaboratorId = parsed.uniqueId.trim().slice(0, 32);
          }
        }
      } catch {
        // ignore storage errors
      }
      const resp = await fetch('/api/auth/guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name: resolvedName, collaboratorId }),
      });
      if (resp.status === 429) {
        const retryAfterSec = Number(resp.headers.get('Retry-After'));
        const cooldownMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? Math.min(retryAfterSec * 1000, 60_000)
          : 15_000;
        guestTokenCooldownUntil = Date.now() + cooldownMs;
        return null;
      }
      if (!resp.ok) {
        guestTokenCooldownUntil = Date.now() + 15_000;
        return null;
      }
      const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; token?: string };
      if (data.ok && typeof data.token === 'string' && data.token) {
        guestTokenCooldownUntil = 0;
        storeGuestToken(data.token);
        return data.token;
      }
      guestTokenCooldownUntil = Date.now() + 15_000;
      return null;
    } catch {
      guestTokenCooldownUntil = Date.now() + 15_000;
      return null;
    } finally {
      guestTokenPromise = null;
    }
  })();
  return guestTokenPromise;
}

/**
 * Returns a valid Bearer credential for Express routes and WebSocket connections:
 * - Signed-in Firebase user: Firebase ID token (`verifyIdToken` via firebase-admin on server)
 * - Local-first / Guest mode: HMAC-signed server guest token (`POST /api/auth/guest`)
 */
export async function getClientAuthToken(forceRefresh = false): Promise<string | null> {
  try {
    if (firebaseTokenGetter) {
      const idToken = await firebaseTokenGetter(forceRefresh);
      if (idToken) return idToken;
    }
  } catch {
    // fall through to guest session credential if Firebase refresh fails offline
  }

  if (!forceRefresh) {
    const existing = getStoredGuestToken();
    if (existing) return existing;
  } else {
    storeGuestToken(null);
  }

  return fetchFreshGuestToken();
}

/**
 * Drop-in authenticated fetch wrapper attaching Firebase/session Bearer auth
 * and elevated 2FA session tokens when present. Automatically refreshes once on 401.
 */
export async function authorizedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const buildHeaders = async (forceRefresh: boolean): Promise<Headers> => {
    const headers = new Headers(init.headers);
    if (!headers.has('Authorization')) {
      const token = await getClientAuthToken(forceRefresh);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }
    const twoFaToken = getTwoFactorSessionToken();
    if (twoFaToken && !headers.has('X-Velum-2FA-Session')) {
      headers.set('X-Velum-2FA-Session', twoFaToken);
    }
    const activeMemberId = getActiveWorkspaceMemberId();
    if (activeMemberId && activeMemberId !== 'owner_local' && !headers.has('X-Calque-Member-Id')) {
      headers.set('X-Calque-Member-Id', activeMemberId);
    }
    if (!headers.has('X-Calque-Ai-Speed')) {
      headers.set('X-Calque-Ai-Speed', loadAiSpeedProfile());
    }
    return headers;
  };

  const firstHeaders = await buildHeaders(false);
  const firstResp = await fetch(input, {
    ...init,
    headers: firstHeaders,
  });

  if (
    firstResp.status === 401 &&
    firstHeaders.has('Authorization') &&
    Date.now() >= guestTokenCooldownUntil &&
    !(init.headers instanceof Headers && init.headers.has('Authorization'))
  ) {
    const retryHeaders = await buildHeaders(true);
    if (!retryHeaders.has('Authorization')) {
      return firstResp;
    }
    return fetch(input, {
      ...init,
      headers: retryHeaders,
    });
  }

  return firstResp;
}
