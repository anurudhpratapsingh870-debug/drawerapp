import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

export interface StoredBlobMetadata {
  blobId: string;
  sha256: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt: string;
  url: string;
}

const ALLOWED_BLOB_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'application/pdf',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'video/webm',
  'video/mp4',
]);

const MAX_BLOB_BYTES = 10 * 1024 * 1024; // 10MB max asset size

function isSafeBlobId(blobId: string): boolean {
  return /^[a-f0-9]{64}$/i.test(blobId);
}

/**
 * Content-addressed Cloud Object Storage service (.velum-data/blobs/<sha256>.bin + .meta.json)
 * preventing large binary media from bloating Firestore documents or CRDT scene snapshots.
 */
export class ServerBlobStore {
  private readonly blobsDir: string;

  constructor(dataDir: string) {
    this.blobsDir = path.join(dataDir, 'blobs');
  }

  private binPath(blobId: string): string {
    return path.join(this.blobsDir, `${blobId.toLowerCase()}.bin`);
  }

  private metaPath(blobId: string): string {
    return path.join(this.blobsDir, `${blobId.toLowerCase()}.meta.json`);
  }

  public async putBlob(input: {
    bytes: Buffer;
    mimeType: string;
    fileName?: string;
    uploadedBy?: string;
  }): Promise<StoredBlobMetadata> {
    const cleanMime = input.mimeType.split(';')[0].trim().toLowerCase();
    if (!ALLOWED_BLOB_MIMES.has(cleanMime)) {
      throw new Error(`Unsupported asset MIME type "${cleanMime}". Allowed: PNG, JPEG, WebP, GIF, SVG, PDF.`);
    }
    if (!input.bytes || input.bytes.byteLength === 0) {
      throw new Error('Empty asset payload.');
    }
    if (input.bytes.byteLength > MAX_BLOB_BYTES) {
      throw new Error('Asset exceeds 10MB storage limit.');
    }

    const sha256 = crypto.createHash('sha256').update(input.bytes).digest('hex');
    const blobId = sha256;
    const cleanFileName = (input.fileName || `asset_${blobId.slice(0, 8)}`)
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 120);

    await fs.mkdir(this.blobsDir, { recursive: true });

    // Content-addressed dedup: reuse existing blob if already stored
    try {
      const existingRaw = await fs.readFile(this.metaPath(blobId), 'utf-8');
      const existing = JSON.parse(existingRaw) as StoredBlobMetadata;
      if (existing && existing.sha256 === sha256) {
        return existing;
      }
    } catch {
      // store fresh
    }

    const meta: StoredBlobMetadata = {
      blobId,
      sha256,
      mimeType: cleanMime,
      fileName: cleanFileName,
      sizeBytes: input.bytes.byteLength,
      uploadedBy: (input.uploadedBy || 'workspace-user').slice(0, 120),
      createdAt: new Date().toISOString(),
      url: `/api/storage/blobs/${blobId}`,
    };

    const binTmp = `${this.binPath(blobId)}.${Date.now()}.tmp`;
    await fs.writeFile(binTmp, input.bytes);
    await fs.rename(binTmp, this.binPath(blobId));

    const metaTmp = `${this.metaPath(blobId)}.${Date.now()}.tmp`;
    await fs.writeFile(metaTmp, JSON.stringify(meta, null, 2), 'utf-8');
    await fs.rename(metaTmp, this.metaPath(blobId));

    return meta;
  }

  public async getBlob(blobId: string): Promise<{ bytes: Buffer; meta: StoredBlobMetadata } | null> {
    if (!isSafeBlobId(blobId)) return null;
    try {
      const [bytes, metaRaw] = await Promise.all([
        fs.readFile(this.binPath(blobId)),
        fs.readFile(this.metaPath(blobId), 'utf-8'),
      ]);
      const meta = JSON.parse(metaRaw) as StoredBlobMetadata;
      return { bytes, meta };
    } catch {
      return null;
    }
  }

  public async deleteBlob(blobId: string): Promise<boolean> {
    if (!isSafeBlobId(blobId)) return false;
    let existed = false;
    try {
      await fs.unlink(this.binPath(blobId));
      existed = true;
    } catch {
      // ignore missing
    }
    try {
      await fs.unlink(this.metaPath(blobId));
      existed = true;
    } catch {
      // ignore missing
    }
    return existed;
  }

  public async listBlobs(): Promise<{ blobs: StoredBlobMetadata[]; totalBytes: number }> {
    try {
      const files = await fs.readdir(this.blobsDir);
      const metaFiles = files.filter((f) => f.endsWith('.meta.json'));
      const blobs: StoredBlobMetadata[] = [];
      let totalBytes = 0;
      for (const mf of metaFiles) {
        try {
          const raw = await fs.readFile(path.join(this.blobsDir, mf), 'utf-8');
          const meta = JSON.parse(raw) as StoredBlobMetadata;
          if (meta && typeof meta.blobId === 'string') {
            blobs.push(meta);
            totalBytes += Number(meta.sizeBytes) || 0;
          }
        } catch {
          // skip corrupt metadata
        }
      }
      blobs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { blobs, totalBytes };
    } catch {
      return { blobs: [], totalBytes: 0 };
    }
  }
}
