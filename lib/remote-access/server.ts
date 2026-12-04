import { Pool } from 'pg';
import { RemoteAccess, RemoteError } from './service';

const cache = globalThis as typeof globalThis & { phoneRemoteDatabase?: Pool };

/** The remote-access service on the shared connection pool (one pool per server instance). */
export async function remoteAccessService(): Promise<RemoteAccess> {
  const connectionString = process.env.REMOTE_DATABASE_URL;
  if (!connectionString && process.env.NODE_ENV === 'development' &&
      !process.env.REMOTE_APP_ORIGIN && process.env.VERCEL !== '1') {
    const { remoteDevDatabase } = await import('@/lib/remote-access/dev-database');
    return new RemoteAccess(await remoteDevDatabase());
  }
  if (!connectionString) throw new RemoteError(503, 'Chưa kết nối database tài khoản.');
  cache.phoneRemoteDatabase ??= new Pool({
    // One instance serves many concurrent requests; 3 connections queued receiver polls for
    // 10-30 s with 100 devices online. 5 stays well under Neon's direct-connection cap even
    // with several instances, since it is unknown whether REMOTE_DATABASE_URL uses the pooler.
    connectionString, max: 5, connectionTimeoutMillis: 12000, idleTimeoutMillis: 5000, statement_timeout: 6000,
  });
  return new RemoteAccess(cache.phoneRemoteDatabase);
}

/** The console sign-in token from the site-wide account cookie, if it is well formed. */
export function accountToken(cookies: { get(name: string): { value: string } | undefined }): string | undefined {
  const value = cookies.get('pc_remote_account')?.value;
  return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
}
