declare module 'pg' {
  export interface PoolConfig {
    connectionString?: string;
    max?: number;
  }
  export class Pool {
    constructor(config?: PoolConfig);
    query<R = Record<string, unknown>>(
      text: string,
      values?: unknown[]
    ): Promise<{ rows: R[]; rowCount?: number | null }>;
    end(): Promise<void>;
  }
  const pgDefault: { Pool: typeof Pool };
  export default pgDefault;
}
