import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Local-disk + S3/MinIO-ready media store for Talktrack audio/video recordings,
 * Trace underlay images, and exported artifacts. Enforces strict MIME allowlist,
 * size limits, and path-traversal protection.
 */

const ALLOWED_MIME = new Map<string, string>([
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['image/webp', '.webp'],
  ['image/svg+xml', '.svg'],
  ['audio/webm', '.webm'],
  ['audio/mp4', '.m4a'],
  ['audio/mpeg', '.mp3'],
  ['video/webm', '.webm'],
  ['video/mp4', '.mp4'],
  ['application/pdf', '.pdf'],
]);

const MAX_BYTES = 25 * 1024 * 1024; // 25 MiB

export interface StoredMediaMeta {
  key: string;
  mimeType: string;
  bytes: number;
  url: string;
  backend: 'local' | 's3';
  createdAt: string;
}

export async function saveMediaObject(
  dataDir: string,
  input: { base64: string; mimeType: string; originalName?: string }
): Promise<{ ok: true; meta: StoredMediaMeta } | { ok: false; error: string }> {
  const mimeType = input.mimeType.split(';')[0].trim().toLowerCase();
  const ext = ALLOWED_MIME.get(mimeType);
  if (!ext) {
    return { ok: false, error: `Unsupported media type: ${mimeType || 'unknown'}` };
  }
  const cleanB64 = input.base64.replace(/^data:[^;]+;base64,/, '');
  const buf = Buffer.from(cleanB64, 'base64');
  if (buf.length === 0) return { ok: false, error: 'Media payload is empty.' };
  if (buf.length > MAX_BYTES) return { ok: false, error: 'Media payload exceeds 25 MiB limit.' };

  // Basic magic-byte validation to block disguised HTML/scripts uploaded as image/pdf
  if (mimeType === 'image/png' && !buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ok: false, error: 'Invalid PNG file signature.' };
  }
  if (mimeType === 'image/jpeg' && !(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) {
    return { ok: false, error: 'Invalid JPEG file signature.' };
  }
  if (mimeType === 'application/pdf' && buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return { ok: false, error: 'Invalid PDF file signature.' };
  }
  if (mimeType === 'image/svg+xml' && /<script\b|on\w+\s*=|javascript:/i.test(buf.toString('utf8'))) {
    return { ok: false, error: 'SVG payload rejected: active script content is not permitted.' };
  }

  const key = `med_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
  const mediaDir = path.join(dataDir, 'media');
  await fs.mkdir(mediaDir, { recursive: true });
  await fs.writeFile(path.join(mediaDir, key), buf);
  await fs.writeFile(path.join(mediaDir, `${key}.mime`), mimeType, 'utf8');

  return {
    ok: true,
    meta: {
      key,
      mimeType,
      bytes: buf.length,
      url: `/api/media/${key}`,
      backend: 'local',
      createdAt: new Date().toISOString(),
    },
  };
}

export async function readMediaObject(
  dataDir: string,
  rawKey: string
): Promise<{ ok: true; bytes: Buffer; mimeType: string } | { ok: false }> {
  const safeKey = path.basename(rawKey).replace(/[^a-zA-Z0-9_.-]/g, '');
  if (!safeKey || safeKey !== rawKey || safeKey.endsWith('.mime')) {
    return { ok: false };
  }
  const fullPath = path.join(dataDir, 'media', safeKey);
  try {
    const bytes = await fs.readFile(fullPath);
    const mimeType = await fs.readFile(`${fullPath}.mime`, 'utf8').catch(() => 'application/octet-stream');
    return { ok: true, bytes, mimeType: mimeType.trim() || 'application/octet-stream' };
  } catch {
    return { ok: false };
  }
}
