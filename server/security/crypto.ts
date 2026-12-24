import crypto from 'node:crypto';

/**
 * Envelope encryption utilities for OAuth tokens, TOTP secrets, webhook secrets,
 * and enterprise BYOK AI keys using authenticated AES-256-GCM.
 *
 * Ciphertext wire format: `<keyId>:<base64(iv)>:<base64(authTag)>:<base64(ciphertext)>`
 */

export interface EncryptionKeyRing {
  activeKeyId: string;
  /** Map of keyId -> 32-byte Buffer */
  keys: Record<string, Buffer>;
}

export function deriveKeyFromSecret(secret: string): Buffer {
  return crypto.createHash('sha256').update(secret, 'utf8').digest();
}

export function loadEncryptionKeyRingFromEnv(
  env: NodeJS.ProcessEnv = process.env
): EncryptionKeyRing {
  const activeKeyId = (env.CALQUE_ENC_ACTIVE_KEY_ID || 'v1').trim();
  const primaryRaw = (env.CALQUE_ENCRYPTION_KEY || '').trim();
  const prevRaw = (env.CALQUE_ENCRYPTION_KEY_PREV || '').trim();

  if (!primaryRaw) {
    throw new Error(
      'CALQUE_ENCRYPTION_KEY is not configured. Set a high-entropy 32+ byte secret before encrypting credentials.'
    );
  }

  const keys: Record<string, Buffer> = {
    [activeKeyId]: deriveKeyFromSecret(primaryRaw),
  };
  if (prevRaw) {
    const prevId = (env.CALQUE_ENC_PREV_KEY_ID || 'v0').trim();
    keys[prevId] = deriveKeyFromSecret(prevRaw);
  }
  return { activeKeyId, keys };
}

export function encryptSecret(plaintext: string, keyRing: EncryptionKeyRing): string {
  const key = keyRing.keys[keyRing.activeKeyId];
  if (!key || key.length !== 32) {
    throw new Error(`Invalid active encryption key '${keyRing.activeKeyId}'.`);
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [
    keyRing.activeKeyId,
    iv.toString('base64'),
    authTag.toString('base64'),
    encrypted.toString('base64'),
  ].join(':');
}

export function decryptSecret(envelope: string, keyRing: EncryptionKeyRing): string {
  const parts = envelope.split(':');
  if (parts.length !== 4) {
    throw new Error('Malformed encrypted credential envelope.');
  }
  const [keyId, ivB64, tagB64, ctB64] = parts;
  const key = keyRing.keys[keyId];
  if (!key || key.length !== 32) {
    throw new Error(`Unknown encryption key version '${keyId}'.`);
  }
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const ciphertext = Buffer.from(ctB64, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

export function generateOpaqueToken(prefix = 'cq', byteLength = 32): string {
  return `${prefix}_${crypto.randomBytes(byteLength).toString('base64url')}`;
}

export function hashTokenSha256(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

export function signHmacSha256(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
}
