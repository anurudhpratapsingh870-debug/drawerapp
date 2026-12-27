import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

/**
 * Calque Unified Storage & Secret Vault (`@calque/storage`).
 *
 * Provides a single ACID storage interface across all 9 Calque apps:
 * - Local / self-hosted: built-in Node 24 `node:sqlite` (`WAL` mode, busy timeout, migrations)
 * - Multi-replica SaaS: PostgreSQL adapter contract (`DATABASE_URL` — fails honestly if `pg` driver is not installed)
 * - Encrypted-at-rest secret helpers using AES-256-GCM with random 12-byte IV + auth tag
 */

export type StorageEngineKind = 'sqlite' | 'postgres';

export interface CalqueStorageAdapter {
  readonly engine: StorageEngineKind;
  readonly location: string;
  get<T = unknown>(namespace: string, key: string): T | null;
  set<T = unknown>(namespace: string, key: string, value: T): void;
  delete(namespace: string, key: string): boolean;
  list<T = unknown>(namespace: string): Array<{ key: string; value: T; updatedAt: string }>;
  transaction<T>(fn: () => T): T;
  encryptSecret(plaintext: string): string;
  decryptSecret(ciphertext: string): string | null;
  close(): void;
}

interface SqliteStatementLike {
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Array<Record<string, unknown>>;
  run(...params: unknown[]): { changes?: number };
}

interface SqliteDatabaseLike {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatementLike;
  close(): void;
}

interface NodeSqliteModuleLike {
  DatabaseSync: new (filePath: string) => SqliteDatabaseLike;
}

const require = createRequire(import.meta.url);

function loadNodeSqlite(): NodeSqliteModuleLike {
  const mod = require('node:sqlite') as NodeSqliteModuleLike;
  if (!mod || typeof mod.DatabaseSync !== 'function') {
    throw new Error('Built-in node:sqlite (DatabaseSync) is unavailable in this Node runtime.');
  }
  return mod;
}

function resolveEncryptionKey(dataDir: string): Buffer {
  const envKey = process.env.CALQUE_ENCRYPTION_KEY?.trim();
  if (envKey) {
    // Support 64-char hex or arbitrary passphrase derived via SHA-256
    if (/^[0-9a-fA-F]{64}$/.test(envKey)) {
      return Buffer.from(envKey, 'hex');
    }
    return crypto.createHash('sha256').update(envKey, 'utf8').digest();
  }
  fs.mkdirSync(dataDir, { recursive: true });
  const keyFile = path.join(dataDir, '.calque-vault.key');
  try {
    const existing = fs.readFileSync(keyFile, 'utf8').trim();
    if (/^[0-9a-fA-F]{64}$/.test(existing)) {
      return Buffer.from(existing, 'hex');
    }
  } catch {
    // generate once below
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(keyFile, generated, { encoding: 'utf8', mode: 0o600 });
  return Buffer.from(generated, 'hex');
}

export function encryptAesGcm(plaintext: string, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptAesGcm(payload: string, key: Buffer): string | null {
  if (!payload || !payload.startsWith('enc:v1:')) return null;
  const parts = payload.split(':');
  if (parts.length !== 5) return null;
  try {
    const iv = Buffer.from(parts[2], 'base64url');
    const tag = Buffer.from(parts[3], 'base64url');
    const ciphertext = Buffer.from(parts[4], 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

class SqliteStorageAdapter implements CalqueStorageAdapter {
  readonly engine: StorageEngineKind = 'sqlite';
  readonly location: string;
  private readonly db: SqliteDatabaseLike;
  private readonly key: Buffer;
  private inTx = false;

  constructor(dataDir: string, dbFileName = 'calque.db') {
    fs.mkdirSync(dataDir, { recursive: true });
    this.location = path.join(path.resolve(dataDir), dbFileName);
    this.key = resolveEncryptionKey(dataDir);
    const { DatabaseSync } = loadNodeSqlite();
    this.db = new DatabaseSync(this.location);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;
    `);
    this.runMigrations();
  }

  private runMigrations(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS calque_migrations (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `);

    const applied = new Set<number>(
      this.db
        .prepare('SELECT id FROM calque_migrations')
        .all()
        .map((r) => Number(r.id))
    );

    const migrations: Array<{ id: number; name: string; sql: string }> = [
      {
        id: 1,
        name: 'create_calque_kv',
        sql: `
          CREATE TABLE IF NOT EXISTS calque_kv (
            namespace TEXT NOT NULL,
            key TEXT NOT NULL,
            value_json TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (namespace, key)
          );
          CREATE INDEX IF NOT EXISTS idx_calque_kv_ns ON calque_kv(namespace);
        `,
      },
      {
        id: 2,
        name: 'create_calque_oauth_vault',
        sql: `
          CREATE TABLE IF NOT EXISTS calque_oauth_vault (
            session_id TEXT NOT NULL,
            provider TEXT NOT NULL,
            secret_enc TEXT NOT NULL,
            expires_at INTEGER NOT NULL,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (session_id, provider)
          );
          CREATE INDEX IF NOT EXISTS idx_calque_oauth_exp ON calque_oauth_vault(expires_at);
        `,
      },
    ];

    const insertMig = this.db.prepare(
      'INSERT INTO calque_migrations (id, name, applied_at) VALUES (?, ?, ?)'
    );
    for (const mig of migrations) {
      if (applied.has(mig.id)) continue;
      this.transaction(() => {
        this.db.exec(mig.sql);
        insertMig.run(mig.id, mig.name, new Date().toISOString());
      });
    }
  }

  get<T = unknown>(namespace: string, key: string): T | null {
    const row = this.db
      .prepare('SELECT value_json FROM calque_kv WHERE namespace = ? AND key = ?')
      .get(namespace, key);
    if (!row || typeof row.value_json !== 'string') return null;
    try {
      return JSON.parse(row.value_json) as T;
    } catch {
      return null;
    }
  }

  set<T = unknown>(namespace: string, key: string, value: T): void {
    const now = new Date().toISOString();
    const json = JSON.stringify(value);
    this.db
      .prepare(
        `INSERT INTO calque_kv (namespace, key, value_json, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(namespace, key) DO UPDATE SET
           value_json = excluded.value_json,
           updated_at = excluded.updated_at`
      )
      .run(namespace, key, json, now);
  }

  delete(namespace: string, key: string): boolean {
    const res = this.db
      .prepare('DELETE FROM calque_kv WHERE namespace = ? AND key = ?')
      .run(namespace, key);
    return Number(res.changes || 0) > 0;
  }

  list<T = unknown>(namespace: string): Array<{ key: string; value: T; updatedAt: string }> {
    const rows = this.db
      .prepare('SELECT key, value_json, updated_at FROM calque_kv WHERE namespace = ? ORDER BY updated_at DESC')
      .all(namespace);
    const out: Array<{ key: string; value: T; updatedAt: string }> = [];
    for (const row of rows) {
      if (typeof row.key !== 'string' || typeof row.value_json !== 'string') continue;
      try {
        out.push({
          key: row.key,
          value: JSON.parse(row.value_json) as T,
          updatedAt: typeof row.updated_at === 'string' ? row.updated_at : '',
        });
      } catch {
        // skip corrupted JSON row
      }
    }
    return out;
  }

  transaction<T>(fn: () => T): T {
    if (this.inTx) return fn();
    this.inTx = true;
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback failure
      }
      throw err;
    } finally {
      this.inTx = false;
    }
  }

  encryptSecret(plaintext: string): string {
    return encryptAesGcm(plaintext, this.key);
  }

  decryptSecret(ciphertext: string): string | null {
    return decryptAesGcm(ciphertext, this.key);
  }

  close(): void {
    this.db.close();
  }
}

const adapterCache = new Map<string, CalqueStorageAdapter>();

export function getStorageAdapter(opts: {
  dataDir: string;
  dbFileName?: string;
  databaseUrl?: string;
}): CalqueStorageAdapter {
  const dbUrl = (opts.databaseUrl ?? process.env.DATABASE_URL ?? '').trim();
  if (dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://')) {
    throw new Error(
      'PostgreSQL adapter configured via DATABASE_URL, but the "pg" driver is not installed yet. Install "pg" or unset DATABASE_URL to use built-in SQLite.'
    );
  }
  const dbFileName = opts.dbFileName || 'calque.db';
  const cacheKey = path.resolve(opts.dataDir, dbFileName);
  const existing = adapterCache.get(cacheKey);
  if (existing) return existing;
  const created = new SqliteStorageAdapter(opts.dataDir, dbFileName);
  adapterCache.set(cacheKey, created);
  return created;
}

export { PostgresStorageAdapter, type PostgresPoolLike } from './postgres.ts';

export function closeAllStorageAdapters(): void {
  for (const adapter of adapterCache.values()) {
    try {
      adapter.close();
    } catch {
      // ignore close error
    }
  }
  adapterCache.clear();
}

/**
 * One-time idempotent migration helper: imports a legacy JSON file into
 * SQLite (`namespace`/`key`) if the SQLite key does not yet exist.
 */
export function migrateJsonFileToStorage<T>(
  storage: CalqueStorageAdapter,
  namespace: string,
  key: string,
  legacyFilePath: string
): T | null {
  const existing = storage.get<T>(namespace, key);
  if (existing !== null) return existing;
  try {
    if (!fs.existsSync(legacyFilePath)) return null;
    const raw = fs.readFileSync(legacyFilePath, 'utf8');
    const parsed = JSON.parse(raw) as T;
    storage.set(namespace, key, parsed);
    return parsed;
  } catch {
    return null;
  }
}
