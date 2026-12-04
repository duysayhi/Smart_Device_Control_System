import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import pg from 'pg';

const directory = new URL('../db/remote-access/', import.meta.url);
const apply = process.argv.includes('--apply');
const connectionString = apply ? process.env.REMOTE_MIGRATION_DATABASE_URL : process.env.REMOTE_DATABASE_URL;
const variable = apply ? 'REMOTE_MIGRATION_DATABASE_URL' : 'REMOTE_DATABASE_URL';

async function verify(client) {
  // These statements run with the real application's credentials in check mode.
  await client.query('SELECT id, email_normalized, password_hash, plan FROM remote_access.users LIMIT 0');
  await client.query('SELECT user_id, usage_date, attempts FROM remote_access.agent_daily_usage LIMIT 0');
  await client.query('SELECT token_hash, expires_at, revoked_at FROM remote_access.login_sessions LIMIT 0');
  await client.query('SELECT code_hash, consumed_at FROM remote_access.pairing_requests LIMIT 0');
  await client.query('SELECT owner_id, browser_token_hash, last_seen_at, android_control FROM remote_access.devices LIMIT 0');
  await client.query('SELECT device_id, screen_offer, screen_answer, android_agent_allowed, android_command, android_queued_at, android_claimed_at, android_result FROM remote_access.support_sessions LIMIT 0');
  await client.query('SELECT scope, bucket, attempts FROM remote_access.rate_limits LIMIT 0');
}

async function migrate(client) {
  const names = (await readdir(directory)).filter(name => /^[0-9]{3}_[a-z_]+\.sql$/.test(name)).sort();
  if (!names.length) throw new Error('Không tìm thấy migration.');
  await client.query('BEGIN');
  try {
    await client.query('SELECT pg_advisory_xact_lock($1)', [1493048029]);
    const found = (await client.query(`SELECT to_regclass('remote_access.users') AS users,
      to_regclass('remote_access.applied_migrations') AS tracker`)).rows[0];
    if (found.users && !found.tracker) {
      throw new Error('Schema đã được tạo thủ công. Kiểm tra migration đã áp dụng trước khi chạy --apply.');
    }
    await client.query('CREATE SCHEMA IF NOT EXISTS remote_access');
    await client.query('CREATE TABLE IF NOT EXISTS remote_access.applied_migrations (name text PRIMARY KEY, sha256 text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
    for (const name of names) {
      const source = await readFile(new URL(name, directory), 'utf8');
      const sha256 = createHash('sha256').update(source.replace(/\r\n/g, '\n')).digest('hex');
      const existing = (await client.query('SELECT sha256 FROM remote_access.applied_migrations WHERE name = $1', [name])).rows[0];
      if (existing?.sha256 === sha256) continue;
      if (existing) throw new Error('Migration đã áp dụng bị thay đổi: ' + name);
      const match = /(?:^|\n)BEGIN;([\s\S]*)\bCOMMIT;\s*$/.exec(source);
      if (!match) throw new Error('Migration thiếu BEGIN/COMMIT: ' + name);
      await client.query(match[1]);
      await client.query('INSERT INTO remote_access.applied_migrations (name, sha256) VALUES ($1, $2)', [name, sha256]);
    }
    await verify(client);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  }
}

async function main() {
  if (!connectionString) {
    console.error('Chưa cấu hình ' + variable + '.');
    process.exitCode = 2;
    return;
  }
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 5000, statement_timeout: 20000 });
  try {
    await client.connect();
    if (apply) await migrate(client);
    else {
      await client.query('BEGIN READ ONLY');
      try { await verify(client); } finally { await client.query('ROLLBACK'); }
    }
    console.log(apply ? 'Migration hỗ trợ từ xa đã được áp dụng.' : 'Schema hỗ trợ từ xa đã sẵn sàng để đọc.');
  } catch (error) {
    // PostgreSQL diagnostics and connection strings may include credentials or infrastructure details.
    if (typeof error?.code === 'string') console.error('Kiểm tra database thất bại. Mã PostgreSQL: ' + error.code);
    else console.error(error?.message?.startsWith('Schema đã') || error?.message?.startsWith('Migration ') ? error.message : 'Không thể kết nối hoặc kiểm tra schema.');
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => undefined);
  }
}

await main();
