/**
 * PostgreSQL Multi-Replica Storage Adapter (`@calque/storage/postgres`).
 *
 * Uses `pg` Pool when `DATABASE_URL` points to Postgres.
 * Safe for containerized horizontal scaling across ECS / Kubernetes / Docker Compose.
 */
import { encryptAesGcm, decryptAesGcm } from './index.ts';

export interface PostgresPoolLike {
  query<R = Record<string, unknown>>(text: string, values?: unknown[]): Promise<{ rows: R[]; rowCount?: number | null }>;
  end(): Promise<void>;
}

export class PostgresStorageAdapter {
  readonly engine = 'postgres' as const;
  private pool: PostgresPoolLike | null = null;
  private readonly url: string;
  private readonly key: Buffer;
  private initialized = false;

  constructor(url: string, encryptionKey: Buffer) {
    this.url = url;
    this.key = encryptionKey;
  }

  private async ensurePool(): Promise<PostgresPoolLike> {
    if (this.pool) return this.pool;
    const pgMod = (await import('pg')) as unknown as {
      Pool?: new (cfg: { connectionString: string; max?: number }) => PostgresPoolLike;
      default?: { Pool: new (cfg: { connectionString: string; max?: number }) => PostgresPoolLike };
    };
    const PoolCtor = pgMod.Pool || pgMod.default?.Pool;
    if (!PoolCtor) {
      throw new Error('pg package did not expose Pool constructor.');
    }
    this.pool = new PoolCtor({ connectionString: this.url, max: 10 });
    return this.pool;
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    const pool = await this.ensurePool();
    await pool.query(`
      CREATE TABLE IF NOT EXISTS calque_kv (
        namespace TEXT NOT NULL,
        key TEXT NOT NULL,
        value_json JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (namespace, key)
      );
      CREATE TABLE IF NOT EXISTS calque_oauth_vault (
        provider TEXT PRIMARY KEY,
        payload_enc TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    this.initialized = true;
  }

  async get<T = unknown>(namespace: string, key: string): Promise<T | null> {
    await this.init();
    const pool = await this.ensurePool();
    const res = await pool.query<{ value_json: T }>(
      'SELECT value_json FROM calque_kv WHERE namespace = $1 AND key = $2',
      [namespace, key]
    );
    return res.rows[0] ? res.rows[0].value_json : null;
  }

  async set<T = unknown>(namespace: string, key: string, value: T): Promise<void> {
    await this.init();
    const pool = await this.ensurePool();
    await pool.query(
      `INSERT INTO calque_kv (namespace, key, value_json, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (namespace, key)
       DO UPDATE SET value_json = EXCLUDED.value_json, updated_at = NOW()`,
      [namespace, key, JSON.stringify(value)]
    );
  }

  async delete(namespace: string, key: string): Promise<boolean> {
    await this.init();
    const pool = await this.ensurePool();
    const res = await pool.query(
      'DELETE FROM calque_kv WHERE namespace = $1 AND key = $2',
      [namespace, key]
    );
    return Number(res.rowCount || 0) > 0;
  }

  async list<T = unknown>(namespace: string): Promise<Array<{ key: string; value: T; updatedAt: string }>> {
    await this.init();
    const pool = await this.ensurePool();
    const res = await pool.query<{ key: string; value_json: T; updated_at: Date | string }>(
      'SELECT key, value_json, updated_at FROM calque_kv WHERE namespace = $1 ORDER BY updated_at DESC',
      [namespace]
    );
    return res.rows.map((r) => ({
      key: r.key,
      value: r.value_json,
      updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : String(r.updated_at),
    }));
  }

  async ping(): Promise<boolean> {
    try {
      const pool = await this.ensurePool();
      await pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  encryptSecret(plaintext: string): string {
    return encryptAesGcm(plaintext, this.key);
  }

  decryptSecret(ciphertext: string): string | null {
    return decryptAesGcm(ciphertext, this.key);
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
      this.initialized = false;
    }
  }
}
