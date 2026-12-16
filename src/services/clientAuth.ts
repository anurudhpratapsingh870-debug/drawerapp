import { auth } from '../firebase';

const GUEST_TOKEN_STORAGE_KEY = 'velum_guest_session_token_v1';
const TWO_FACTOR_SESSION_KEY = 'velum_2fa_elevation_token_v1';

let inMemoryGuestToken: string | null = null;
let guestTokenPromise: Promise<string | null> | null = null;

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
  if (guestTokenPromise) return guestTokenPromise;
  guestTokenPromise = (async () => {
    try {
      const resp = await fetch('/api/auth/guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name: actorName }),
      });
      if (!resp.ok) return null;
      const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; token?: string };
      if (data.ok && typeof data.token === 'string' && data.token) {
        storeGuestToken(data.token);
        return data.token;
      }
      return null;
    } catch {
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
    if (auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken(forceRefresh);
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
    return headers;
  };

  const firstResp = await fetch(input, {
    ...init,
    headers: await buildHeaders(false),
  });

  if (firstResp.status === 401 && !(init.headers instanceof Headers && init.headers.has('Authorization'))) {
    const retryResp = await fetch(input, {
      ...init,
      headers: await buildHeaders(true),
    });
    return retryResp;
  }

  return firstResp;
}
