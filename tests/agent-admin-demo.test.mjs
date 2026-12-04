import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { load } from './helpers/react-skill-console.mjs';

test('Agent uses its existing account store and the demo dispatches isolated virtual devices', async t => {
  const names = ['PHONE_COMMANDER_DESKTOP_SESSION', 'VERCEL'];
  const previous = names.map(name => [name, process.env[name]]);
  const previousDatabase = globalThis.__phoneCommanderAppDb;
  const db = new PGlite();
  t.after(async () => {
    globalThis.__phoneCommanderAppDb = previousDatabase;
    for (const [name, value] of previous) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    await db.close();
  });
  process.env.PHONE_COMMANDER_DESKTOP_SESSION = '1';
  delete process.env.VERCEL;
  const schema = await readFile('db/app/001_workspace_schema.sql', 'utf8');
  await db.exec(schema);
  await db.exec(schema);
  const appDb = { engine: 'pglite', query: db.query.bind(db), exec: db.exec.bind(db) };
  globalThis.__phoneCommanderAppDb = Promise.resolve(appDb);
  const { registerEmailUser, createSession, loginEmailUser } = load(resolve('lib/app-db/auth.ts'));
  const admin = load(resolve('app/api/agent-admin/route.ts'));
  const demo = load(resolve('app/api/agent-demo/route.ts'));
  const { NextRequest } = load('next/server');
  const origin = 'http://127.0.0.1:31918';
  const password = 'only-for-local-regression';
  async function create(email) {
    const user = await registerEmailUser(appDb, email, password);
    return { user, token: await createSession(appDb, user.id) };
  }
  const owner = await create('agent-admin@example.test');
  const member = await create('agent-member@example.test');
  const request = (path, token, body, caller = origin) => new NextRequest(origin + '/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Host: new URL(origin).host,
      ...(token ? { Cookie: 'pc_session=' + token } : {}),
      ...(body ? { 'Content-Type': 'application/json', Origin: caller } : {}),
    },
    body: body && JSON.stringify(body),
  });
  assert.equal((await admin.GET(request('agent-admin'))).status, 401);
  assert.equal((await admin.GET(request('agent-admin', member.token))).status, 403);
  const listed = await admin.GET(request('agent-admin?q=member', owner.token));
  assert.equal(listed.status, 200);
  const directory = await listed.json();
  assert.equal(directory.counts.total, 2);
  assert.deepEqual(directory.users.map(user => user.id), [member.user.id]);
  const locked = { userId: member.user.id, disabled: true };
  assert.equal((await admin.POST(request('agent-admin', owner.token, locked, 'http://127.0.0.1:31919'))).status, 403);
  assert.equal((await admin.POST(request('agent-admin', owner.token, { ...locked, userId: owner.user.id }))).status, 403);
  assert.equal((await admin.POST(request('agent-admin', owner.token, locked))).status, 200);
  assert.equal((await demo.POST(request('agent-demo', member.token, { type: 'start' }))).status, 401);
  await assert.rejects(loginEmailUser(appDb, member.user.email, password));
  assert.equal((await admin.POST(request('agent-admin', owner.token, { ...locked, disabled: false }))).status, 200);
  assert.equal((await demo.POST(request('agent-demo', member.token, { type: 'start' }))).status, 401);
  assert.equal((await loginEmailUser(appDb, member.user.email, password)).id, member.user.id);
  const memberSession = await createSession(appDb, member.user.id);
  const start = await demo.POST(request('agent-demo', owner.token, { type: 'start' }));
  assert.equal(start.status, 200);
  const { runId } = await start.json();
  const command = (action, targets, token = owner.token) => demo.POST(request('agent-demo', token, { type: 'command', runId, action, targets }));
  assert.equal((await command('settings', [0])).status, 400);
  assert.equal((await command('settings', [1], memberSession)).status, 409);
  const targets = Array.from({ length: 99 }, (_, index) => index + 1);
  const batch = await (await command('settings', targets)).json();
  assert.equal(batch.steps.length, 99);
  assert.ok(batch.steps.every(step => step.screen === 'settings' && step.changed));
  assert.ok(batch.backendRssMiB > 0 && batch.elapsedMs >= 0);
  assert.equal((await (await command('home', [60])).json()).steps.length, 1);
  const scroll = await (await command('scroll', targets)).json();
  assert.equal(scroll.steps.filter(step => step.accepted && step.scrolled).length, 98);
});
