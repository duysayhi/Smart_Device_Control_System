import { randomUUID } from 'node:crypto';
import { getAppDatabase } from './database';

export interface AppMemoryRecord {
  id: string;
  packageName: string;
  appLabel: string;
  tips: string;
  successCount: number;
  updatedAt: string;
}

let tableEnsured = false;

async function ensureAppMemoryTable() {
  const db = await getAppDatabase();
  if (!tableEnsured) {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS app_workspace.app_memory (
        id uuid PRIMARY KEY,
        package_name text NOT NULL UNIQUE,
        app_label text NOT NULL DEFAULT '',
        tips text NOT NULL,
        success_count integer NOT NULL DEFAULT 1,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS app_memory_updated_idx ON app_workspace.app_memory(updated_at DESC);
    `);
    tableEnsured = true;
  }
  return db;
}

export async function listAppMemories(limit = 20): Promise<AppMemoryRecord[]> {
  const db = await ensureAppMemoryTable();
  const { rows } = await db.query(
    `SELECT id, package_name, app_label, tips, success_count, updated_at
     FROM app_workspace.app_memory
     ORDER BY updated_at DESC
     LIMIT $1`,
    [limit],
  );
  return rows.map((r) => ({
    id: String(r.id),
    packageName: String(r.package_name),
    appLabel: String(r.app_label ?? ''),
    tips: String(r.tips),
    successCount: Number(r.success_count ?? 1),
    updatedAt: new Date(String(r.updated_at)).toISOString(),
  }));
}

export async function saveAppMemory(packageName: string, tipRaw: string, appLabel = ''): Promise<AppMemoryRecord | null> {
  const pkg = packageName.trim();
  const tip = tipRaw.trim().slice(0, 260);
  if (!pkg || pkg === 'unknown' || !tip) return null;

  const db = await ensureAppMemoryTable();
  const existing = await db.query<{ tips: string; app_label: string }>(
    `SELECT tips, app_label FROM app_workspace.app_memory WHERE package_name = $1 LIMIT 1`,
    [pkg],
  );

  let mergedTips = tip;
  if (existing.rows.length) {
    const prevParts = existing.rows[0].tips
      .split(' | ')
      .map((s) => s.trim())
      .filter(Boolean);
    const normNew = tip.toLowerCase();
    if (!prevParts.some((p) => p.toLowerCase() === normNew || p.toLowerCase().includes(normNew))) {
      prevParts.unshift(tip);
    }
    mergedTips = prevParts.slice(0, 3).join(' | ').slice(0, 420);
  }

  const label = appLabel.trim() || existing.rows[0]?.app_label || pkg.split('.').pop() || pkg;
  const res = await db.query(
    `INSERT INTO app_workspace.app_memory (id, package_name, app_label, tips, success_count, updated_at)
     VALUES ($1, $2, $3, $4, 1, now())
     ON CONFLICT (package_name) DO UPDATE SET
       app_label = CASE WHEN EXCLUDED.app_label <> '' THEN EXCLUDED.app_label ELSE app_workspace.app_memory.app_label END,
       tips = EXCLUDED.tips,
       success_count = app_workspace.app_memory.success_count + 1,
       updated_at = now()
     RETURNING id, package_name, app_label, tips, success_count, updated_at`,
    [randomUUID(), pkg, label, mergedTips],
  );
  const r = res.rows[0];
  return {
    id: String(r.id),
    packageName: String(r.package_name),
    appLabel: String(r.app_label ?? ''),
    tips: String(r.tips),
    successCount: Number(r.success_count ?? 1),
    updatedAt: new Date(String(r.updated_at)).toISOString(),
  };
}

export async function deleteAppMemory(packageName: string): Promise<void> {
  const db = await ensureAppMemoryTable();
  await db.query(`DELETE FROM app_workspace.app_memory WHERE package_name = $1`, [packageName]);
}
