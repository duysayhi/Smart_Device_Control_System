import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { RemoteAccess } from '../lib/remote-access/service.ts';

const migrations = ['001_foundation.sql', '002_web_pairing.sql', '003_screen_signaling.sql', '004_android_control.sql', '005_account_plans.sql'];

test('admin view is limited to configured emails, masks other accounts and counts sessions', async () => {
  const db = new PGlite();
  try {
    for (const file of migrations) await db.exec(await readFile(new URL('../db/remote-access/' + file, import.meta.url), 'utf8'));
    const service = new RemoteAccess(db);
    const signIn = async email => {
      const result = await service.mutate({ type: 'register', email, password: 'a-long-test-password' }, { network: 'fixture' });
      return { account: result.accountCookie, network: 'fixture' };
    };
    const admin = await signIn('Boss@Example.com');
    const tech = await signIn('tech@example.com');
    const { code } = (await service.mutate({ type: 'pair-code' }, tech)).data;
    const paired = await service.mutate({ type: 'pair', code, name: 'Máy khách', platform: 'ANDROID' }, { network: 'fixture' });
    const phone = { device: paired.deviceCookie, network: 'fixture' };
    const deviceId = (await service.ownerView(tech)).devices[0].id;
    const { sessionId } = (await service.mutate({ type: 'request', deviceId }, tech)).data;
    await service.mutate({ type: 'respond', sessionId, decision: 'ACCEPTED' }, phone);

    const admins = new Set(['boss@example.com']);
    assert.equal((await service.ownerView(admin, admins)).account.admin, true);
    assert.equal((await service.ownerView(tech, admins)).account.admin, false);
    await assert.rejects(service.adminView(tech, admins), { status: 403 });
    await assert.rejects(service.adminView({ network: 'fixture' }, admins), { status: 401 });

    const view = await service.adminView(admin, admins);
    assert.equal(view.totals.accounts, 2);
    assert.equal(view.totals.devices, 1);
    assert.equal(view.totals.open_sessions, 1);
    assert.equal(view.totals.accepted_day, 1);
    assert.equal(view.daily.length, 7);
    assert.equal(view.daily.at(-1).sessions, 1);
    assert.equal(view.recent[0].state, 'ACCEPTED');
    assert.equal(view.recent[0].technician, 't***@example.com');
    assert.ok(view.technicians.every(row => !row.technician.includes('tech@')));
    assert.deepEqual(view.fleet.map(n => n.active), [true]);

    const notSignedIn = { network: 'fixture' };
    await assert.rejects(service.adminUsers(notSignedIn, admins, '', null), { status: 401 });
    await assert.rejects(service.adminUsers(tech, admins, '', null), { status: 403 });
    await assert.rejects(service.mutate({
      type: 'register', email: 'new-admin@example.com', password: 'a-long-test-password',
    }, notSignedIn, undefined, new Set(['new-admin@example.com'])), { status: 409 });
    const accounts = await service.adminUsers(admin, admins, 'TECH', null);
    assert.equal(accounts.users.length, 1);
    const userId = accounts.users[0].id;
    assert.equal(accounts.users[0].plan, 'free');
    const upgrade = { type: 'admin-set-plan', userId, plan: 'team' };
    await assert.rejects(service.mutate(upgrade, tech, undefined, admins), { status: 403 });
    await service.mutate(upgrade, admin, undefined, admins);
    assert.equal((await service.accountView(tech, admins)).account.plan, 'team');
    const lock = { type: 'admin-set-disabled', userId, disabled: true };
    await assert.rejects(service.mutate(lock, tech, undefined, admins), { status: 403 });
    await service.mutate(lock, admin, undefined, admins);
    assert.equal((await service.accountView(tech, admins)).account, null);
    assert.equal((await service.deviceView(phone)).device, null);
    assert.equal((await db.query('SELECT state FROM remote_access.support_sessions WHERE id = $1', [sessionId])).rows[0].state, 'ENDED');
    await service.mutate({ ...lock, disabled: false }, admin, undefined, admins);
    assert.equal((await service.accountView(tech, admins)).account, null, 'unlock does not restore revoked cookies');
    const adminId = (await service.accountView(admin, admins)).account.id;
    await assert.rejects(service.mutate({ ...lock, userId: adminId }, admin, undefined, admins), { status: 403 });
  } finally { await db.close(); }
});

test('admin release panel verifies the signed Windows channel with the key bundled in the Agent', async () => {
  const { createRequire } = await import('node:module');
  const bundledKey = createRequire(import.meta.url)('../desktop/update-key.cjs');
  const { load } = await import('./helpers/react-skill-console.mjs');
  const { resolve } = await import('node:path');
  const { releaseInfo, updatePublicKey } = load(resolve('lib/remote-access/release-info.ts'));
  assert.equal(updatePublicKey, bundledKey);
  const { windows } = releaseInfo();
  assert.ok(windows?.signed, 'public/agent-update.json must carry a valid signature');
  assert.match(windows.url, new RegExp(`/v${windows.version.replace(/\./g, '\.')}/Phone-Commander-${windows.version.replace(/\./g, '\.')}-Setup\.exe$`));
});
