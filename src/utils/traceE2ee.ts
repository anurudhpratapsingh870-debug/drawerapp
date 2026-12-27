/**
 * Trace+ Client-Side End-to-End Encryption (WebCrypto AES-256-GCM).
 *
 * Room key lives ONLY in the URL fragment (`#key=<base64url>`) — browsers never
 * send URL fragments to the server, so stored Yjs updates and snapshots are
 * opaque zero-knowledge ciphertext. Works in modern browsers & Node 24.
 */

const subtle = () => globalThis.crypto.subtle;

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function generateTraceE2eeKey(): Promise<string> {
  const key = await subtle().generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const raw = new Uint8Array(await subtle().exportKey('raw', key));
  return bytesToBase64Url(raw);
}

async function importKey(base64UrlKey: string): Promise<CryptoKey> {
  const raw = base64UrlToBytes(base64UrlKey);
  if (raw.byteLength !== 32) {
    throw new Error('Trace E2EE key must be 256 bits (32 bytes).');
  }
  return subtle().importKey('raw', raw as BufferSource, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptTracePayload(
  plaintext: string,
  base64UrlKey: string
): Promise<string> {
  const key = await importKey(base64UrlKey);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(plaintext);
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, data));
  return `e2ee.v1.${bytesToBase64Url(iv)}.${bytesToBase64Url(ct)}`;
}

export async function decryptTracePayload(
  envelope: string,
  base64UrlKey: string
): Promise<string | null> {
  const parts = envelope.split('.');
  if (parts.length !== 4 || parts[0] !== 'e2ee' || parts[1] !== 'v1') return null;
  try {
    const key = await importKey(base64UrlKey);
    const iv = base64UrlToBytes(parts[2]);
    const ct = base64UrlToBytes(parts[3]);
    const pt = await subtle().decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, ct as BufferSource);
    return new TextDecoder().decode(pt);
  } catch {
    return null;
  }
}

export function extractE2eeKeyFromHash(hash = ''): string | null {
  const m = hash.match(/(?:^#|&)key=([A-Za-z0-9_-]{40,})/);
  return m ? m[1] : null;
}

export function appendE2eeKeyToUrl(url: string, base64UrlKey: string): string {
  const base = url.split('#')[0];
  return `${base}#key=${base64UrlKey}`;
}
