import { mkdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const state = globalThis as typeof globalThis & { phoneRemoteDevDatabase?: Promise<PGlite> };

async function migrate(db: PGlite) {
  await db.exec('CREATE TABLE IF NOT EXISTS public.remote_dev_migrations (name text PRIMARY KEY)');
  for (const migration of ['001_foundation.sql', '002_web_pairing.sql', '003_screen_signaling.sql', '004_android_control.sql', '005_account_plans.sql']) {
    const sql = await readFile(join(process.cwd(), 'db', 'remote-access', migration), 'utf8');
    await db.transaction(async (connection) => {
      const { rows } = await connection.query(
        'SELECT name FROM public.remote_dev_migrations WHERE name = $1',
        [migration],
      );
      if (!rows.length) {
        await connection.exec(sql.replace(/^[\s\S]*?\bBEGIN;/, '').replace(/COMMIT;\s*$/, ''));
        await connection.query('INSERT INTO public.remote_dev_migrations(name) VALUES ($1)', [migration]);
      }
    });
  }
}

async function initAndMigrate(): Promise<PGlite> {
  const namespace = process.env.REMOTE_DEV_DATABASE_NAMESPACE;
  if (namespace && !/^[a-z0-9-]{1,40}$/.test(namespace)) throw new Error('Invalid remote development database namespace.');
  const directory = join(process.cwd(), 'data', namespace ? 'remote-access-dev-' + namespace : 'remote-access-dev');
  try {
    await mkdir(directory, { recursive: true });
    const db = new PGlite(directory);
    await migrate(db);
    return db;
  } catch {
    // Recover cleanly if a previous unclean shutdown corrupted local PGlite WAL files
    try {
      await rm(directory, { recursive: true, force: true });
      await mkdir(directory, { recursive: true });
      const fresh = new PGlite(directory);
      await migrate(fresh);
      return fresh;
    } catch {
      const mem = new PGlite();
      await migrate(mem);
      return mem;
    }
  }
}

export async function remoteDevDatabase() {
  state.phoneRemoteDevDatabase ??= initAndMigrate().catch((error) => {
    state.phoneRemoteDevDatabase = undefined;
    throw error;
  });
  return state.phoneRemoteDevDatabase;
}
