/**
 * Pure RFC-4226 / RFC-6238 TOTP Two-Factor Authentication Engine
 * Zero external dependencies — deterministic SHA-1 + HMAC-SHA1 + Base32.
 */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(input: string): Uint8Array {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

function rotl(n: number, s: number): number {
  return ((n << s) | (n >>> (32 - s))) >>> 0;
}

export function sha1Bytes(message: Uint8Array): Uint8Array {
  const ml = message.length * 8;
  const padLen = ((56 - ((message.length + 1) % 64)) + 64) % 64;
  const totalLen = message.length + 1 + padLen + 8;
  const buf = new Uint8Array(totalLen);
  buf.set(message, 0);
  buf[message.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(totalLen - 8, Math.floor(ml / 0x100000000), false);
  view.setUint32(totalLen - 4, ml >>> 0, false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;

  const w = new Uint32Array(80);
  for (let offset = 0; offset < buf.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 80; i++) {
      w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let i = 0; i < 80; i++) {
      let f = 0;
      let k = 0;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const temp = (rotl(a, 5) + f + e + k + w[i]) >>> 0;
      e = d;
      d = c;
      c = rotl(b, 30);
      b = a;
      a = temp;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  const out = new Uint8Array(20);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  return out;
}

export function hmacSha1(key: Uint8Array, message: Uint8Array): Uint8Array {
  const blockSize = 64;
  const k = key.length > blockSize ? sha1Bytes(key) : key;
  const oKey = new Uint8Array(blockSize + 20);
  const iKey = new Uint8Array(blockSize + message.length);

  for (let i = 0; i < blockSize; i++) {
    const b = i < k.length ? k[i] : 0;
    oKey[i] = b ^ 0x5c;
    iKey[i] = b ^ 0x36;
  }
  iKey.set(message, blockSize);
  const inner = sha1Bytes(iKey);
  oKey.set(inner, blockSize);
  return sha1Bytes(oKey);
}

export function generateTotpForCounter(base32Secret: string, counter: number, digits = 6): string {
  const key = decodeBase32(base32Secret);
  const msg = new Uint8Array(8);
  const view = new DataView(msg.buffer);
  view.setUint32(0, Math.floor(counter / 0x100000000), false);
  view.setUint32(4, counter >>> 0, false);
  const digest = hmacSha1(key, msg);
  const offset = digest[digest.length - 1] & 0x0f;
  const code =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  const mod = Math.pow(10, digits);
  return String(code % mod).padStart(digits, '0');
}

export function generateCurrentTotp(base32Secret: string, timestampMs = Date.now(), periodSec = 30): string {
  const counter = Math.floor(timestampMs / 1000 / periodSec);
  return generateTotpForCounter(base32Secret, counter, 6);
}

export function verifyTotpCode(
  base32Secret: string,
  candidateCode: string,
  timestampMs = Date.now(),
  windowSteps = 1,
  periodSec = 30
): boolean {
  const cleaned = String(candidateCode || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleaned)) return false;
  const counter = Math.floor(timestampMs / 1000 / periodSec);
  for (let offset = -windowSteps; offset <= windowSteps; offset++) {
    if (generateTotpForCounter(base32Secret, counter + offset, 6) === cleaned) {
      return true;
    }
  }
  return false;
}

export function buildOtpAuthUri(accountEmail: string, base32Secret: string, issuer = 'Velum Studio'): string {
  const label = encodeURIComponent(`${issuer}:${accountEmail}`);
  const iss = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${encodeURIComponent(base32Secret)}&issuer=${iss}&algorithm=SHA1&digits=6&period=30`;
}

export function generateTotpSecret(randomBytesInput?: Uint8Array): string {
  if (randomBytesInput && randomBytesInput.length > 0) {
    return encodeBase32(randomBytesInput);
  }
  const bytes = new Uint8Array(new ArrayBuffer(20));
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return encodeBase32(bytes);
}

export function generateBackupCodes(nextBytesFn?: () => Uint8Array, count = 6): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = nextBytesFn ? nextBytesFn() : new Uint8Array(new ArrayBuffer(5));
    if (!nextBytesFn) {
      if (typeof globalThis.crypto?.getRandomValues === 'function') {
        globalThis.crypto.getRandomValues(bytes as Uint8Array<ArrayBuffer>);
      } else {
        for (let j = 0; j < bytes.length; j++) bytes[j] = Math.floor(Math.random() * 256);
      }
    }
    const raw = encodeBase32(bytes).slice(0, 8);
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}
