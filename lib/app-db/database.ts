import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool } from 'pg';
import type { PGlite } from '@electric-sql/pglite';

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
}

export interface AppDatabase {
  engine: 'postgres' | 'pglite';
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
  exec(sql: string): Promise<void>;
}

const g = globalThis as typeof globalThis & {
  __phoneCommanderAppDb?: Promise<AppDatabase>;
};

async function createDatabase(): Promise<AppDatabase> {
  const connectionString = process.env.DATABASE_URL || process.env.REMOTE_DATABASE_URL;
  const schemaSql = await readFile(join(process.cwd(), 'db', 'app', '001_workspace_schema.sql'), 'utf8');

  if (connectionString) {
    const pool = new Pool({
      connectionString,
      max: 5,
      connectionTimeoutMillis: 12000,
      idleTimeoutMillis: 10000,
    });
    try {
      await pool.query(schemaSql);
      return {
        engine: 'postgres',
        async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
          const res = await pool.query(sql, params);
          return { rows: res.rows as T[] };
        },
        async exec(sql: string) {
          await pool.query(sql);
        },
      };
    } catch (err) {
      await pool.end().catch(() => undefined);
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      // If REMOTE_DATABASE_URL is a least-privilege role without CREATE SCHEMA rights, fall back cleanly to PGlite.
      if (code !== '42501') throw err;
    }
  }

  const { PGlite: PGliteCtor } = await import('@electric-sql/pglite');
  const dataDir = process.env.VERCEL === '1'
    ? join('/tmp', 'phone-commander-db')
    : join(process.cwd(), 'data', 'phone-commander-db');
  await mkdir(dataDir, { recursive: true });
  const pg: PGlite = new PGliteCtor(dataDir);
  await pg.exec(schemaSql);

  return {
    engine: 'pglite',
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const res = await pg.query(sql, params);
      return { rows: res.rows as T[] };
    },
    async exec(sql: string) {
      await pg.exec(sql);
    },
  };
}

export function getAppDatabase(): Promise<AppDatabase> {
  g.__phoneCommanderAppDb ??= createDatabase().catch((err) => {
    g.__phoneCommanderAppDb = undefined;
    throw err;
  });
  return g.__phoneCommanderAppDb;
}
