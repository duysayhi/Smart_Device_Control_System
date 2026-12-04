import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { RemoteAccess } from '../lib/remote-access/service.ts';
import { GeminiClient } from '../lib/voice-controller/cloud.ts';
import { load } from './helpers/react-skill-console.mjs';
import { resolve } from 'node:path';

const migrations = ['001_foundation.sql', '002_web_pairing.sql', '003_screen_signaling.sql', '004_android_control.sql', '005_account_plans.sql'];

async function migrateFixture(db, files = migrations) {
  for (const file of files) {
    await db.exec(await readFile(new URL('../db/remote-access/' + file, import.meta.url), 'utf8'));
  }
}

test('Android download opens the browser receiver until a supported release is configured', t => {
  const name = 'ANDROID_COMPANION_RELEASE_URL';
  const previous = process.env[name];
  t.after(() => {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  });
  const { GET } = load(resolve('app/api/android-download/route.ts'));
  const endpoint = 'https://phone-commander-uat.vercel.app/api/android-download';
  const fallback = 'https://phone-commander-uat.vercel.app/remote/phone';
  const play = 'https://play.google.com/store/apps/details?id=app.phonecommander.companion';
  const blob = 'https://gogujignnfempl3f.public.blob.vercel-storage.com/releases/';
  for (const [configured, expected] of [
    [undefined, fallback], ['http://untrusted.example/app.apk', fallback], [blob + 'Phone-Commander-Android.apk', fallback],
    [play + '.qa', fallback], [play, play],
    [blob + 'Phone-Commander-Android-1.1.0-Full.apk', blob + 'Phone-Commander-Android-1.1.0-Full.apk'],
  ]) {
    if (configured === undefined) delete process.env[name];
    else process.env[name] = configured;
    const response = GET(new Request(endpoint));
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), expected);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('Windows download selects the Store, configured installer, or public release for UAT', async t => {
  const settings = ['WINDOWS_STORE_PRODUCT_ID', 'DESKTOP_INSTALLER_URL', 'VERCEL', 'REMOTE_APP_ORIGIN'];
  const previous = settings.map(name => [name, process.env[name]]);
  t.after(() => {
    for (const [name, value] of previous) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  delete process.env.VERCEL;
  process.env.DESKTOP_INSTALLER_URL = 'https://example.test/phone-commander.exe';
  const { GET } = load(resolve('app/api/desktop-download/route.ts'));
  for (const [configured, expected] of [
    [undefined, process.env.DESKTOP_INSTALLER_URL],
    ['https://example.test/', process.env.DESKTOP_INSTALLER_URL],
    [' 9wzdncrfhvjl ', 'https://apps.microsoft.com/detail/9WZDNCRFHVJL'],
  ]) {
    if (configured === undefined) delete process.env.WINDOWS_STORE_PRODUCT_ID;
    else process.env.WINDOWS_STORE_PRODUCT_ID = configured;
    const response = await GET();
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), expected);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }

  delete process.env.WINDOWS_STORE_PRODUCT_ID;
  process.env.VERCEL = '1';
  process.env.REMOTE_APP_ORIGIN = 'https://phone-commander-uat.vercel.app';
  const response = await GET();
  assert.equal(response.status, 302);
  // The download must be the release the signed update channel announces, never a separately typed
  // version: a hard-coded "0.1.13" here pointed customers at an unpublished GitHub release.
  const manifest = JSON.parse(await readFile(new URL('../public/agent-update.json', import.meta.url), 'utf8'));
  const { version } = JSON.parse(Buffer.from(manifest.payload, 'base64url').toString('utf8'));
  assert.equal(response.headers.get('location'),
    `https://github.com/thanhhandsome-max/phone-commander-downloads/releases/download/v${version}/Phone-Commander-${version}-Setup.exe`);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('the limited-distribution notice applies to a Companion APK but not a Play listing', () => {
  const { androidCompanionRelease } = load(resolve('lib/remote-access/android-release.ts'));
  const apk = 'https://gogujignnfempl3f.public.blob.vercel-storage.com/releases/Phone-Commander-Android-1.1.0-Full.apk';
  const play = 'https://play.google.com/store/apps/details?id=app.phonecommander.companion';
  assert.equal(androidCompanionRelease(apk, true).platform, 'limited');
  assert.equal(androidCompanionRelease(apk, false).platform, 'apk');
  assert.equal(androidCompanionRelease(play, true).platform, 'play');
});

test('browser pairing, reconnection and consent work on the schema before Android Companion', async () => {
  const db = new PGlite();
  try {
    await migrateFixture(db, migrations.slice(0, 3));
    const owner = new RemoteAccess(db);
    const phone = new RemoteAccess(db);
    const anonymous = { network: 'fixture' };
    const password = 'a-long-test-password';
    const first = await owner.mutate({ type: 'register', email: 'one@example.com', password }, anonymous);
    const second = await owner.mutate({ type: 'register', email: 'two@example.com', password }, anonymous);
    const a = { ...anonymous, account: first.accountCookie };
    const b = { ...anonymous, account: second.accountCookie };
    const { data: { code } } = await owner.mutate({ type: 'pair-code' }, a);
    const pairing = { type: 'pair', code, name: 'Máy Android của lớp', platform: 'ANDROID' };
    const [initial, replay] = await Promise.allSettled([phone.mutate(pairing, anonymous), phone.mutate(pairing, anonymous)]);
    const successes = [initial, replay].filter(result => result.status === 'fulfilled');
    assert.equal(successes.length, 1);
    const device = { ...anonymous, device: successes[0].value.deviceCookie };
    const list = await owner.ownerView(a);
    const id = list.devices[0].id;
    assert.equal(list.devices[0].online, true);
    assert.deepEqual((await owner.ownerView(b)).devices, []);
    await assert.rejects(owner.mutate({ type: 'request', deviceId: id }, b), { status: 409 });
    await assert.rejects(owner.mutate({ type: 'forget', deviceId: id }, b), { status: 404 });

    const { data: { sessionId } } = await owner.mutate({ type: 'request', deviceId: id }, a);
    await assert.rejects(owner.mutate({ type: 'request', deviceId: id }, a), { status: 409 });
    assert.equal((await phone.deviceView(device)).session.state, 'REQUESTED');
    const accept = { type: 'respond', sessionId, decision: 'ACCEPTED' };
    const offer = { type: 'screen-offer', sessionId, description: 'v=0\r\n' };
    await assert.rejects(owner.mutate(accept, a), { status: 401 });
    await assert.rejects(phone.mutate(offer, device), { status: 409 });
    await phone.mutate(accept, device);
    assert.equal((await owner.ownerView(a)).sessions[0].state, 'ACCEPTED');
    await phone.mutate(offer, device);
    await assert.rejects(phone.mutate(offer, device), { status: 409 });
    const readSignal = { type: 'screen-state', side: 'owner', sessionId };
    await assert.rejects(owner.mutate(readSignal, b), { status: 409 });
    assert.equal((await owner.mutate(readSignal, a)).data.description, offer.description);
    const answer = { type: 'screen-answer', sessionId, description: 'v=0\r\ns=answer\r\n' };
    await owner.mutate(answer, a);
    assert.equal((await phone.mutate({ ...readSignal, side: 'device' }, device)).data.description, answer.description);
    await phone.mutate({ type: 'end', side: 'device', sessionId }, device);
    await assert.rejects(owner.mutate(readSignal, a), { status: 409 });
    assert.deepEqual((await db.query('SELECT screen_offer, screen_answer FROM remote_access.support_sessions WHERE id = $1', [sessionId])).rows,
      [{ screen_offer: null, screen_answer: null }]);
    assert.equal((await owner.ownerView(a)).sessions[0].state, 'ENDED');
    assert.equal((await phone.deviceView(device)).session, null);

    await owner.mutate({ type: 'logout' }, a);
    assert.equal((await owner.ownerView(a)).account, null);
    await assert.rejects(owner.mutate({ type: 'login', email: 'one@example.com', password: 'wrong-long-password' }, anonymous), { status: 401 });
    const signedIn = await owner.mutate({ type: 'login', email: 'ONE@example.com', password }, anonymous);
    const newSession = { ...anonymous, account: signedIn.accountCookie };
    assert.equal((await owner.ownerView(newSession)).devices[0].id, id);
    const { data: { sessionId: later } } = await owner.mutate({ type: 'request', deviceId: id }, newSession);
    await phone.mutate({ type: 'respond', sessionId: later, decision: 'REJECTED' }, device);
    assert.equal((await owner.ownerView(newSession)).sessions[0].state, 'REJECTED');

    const { data: { sessionId: expired } } = await owner.mutate({ type: 'request', deviceId: id }, newSession);
    await db.query("UPDATE remote_access.support_sessions SET created_at = now() - interval '3 minutes', expires_at = now() - interval '1 minute' WHERE id = $1", [expired]);
    await assert.rejects(phone.mutate({ ...accept, sessionId: expired }, device), { status: 409 });
    await owner.mutate({ type: 'request', deviceId: id }, newSession);
    await owner.mutate({ type: 'forget', deviceId: id }, newSession);
    assert.equal((await phone.deviceView(device)).device, null);
    assert.deepEqual((await owner.ownerView(newSession)).devices, []);
  } finally {
    await db.close();
  }
});

test('Next route issues HttpOnly cookies, rejects cross-origin requests and restores the account', async t => {
  const db = new PGlite();
  t.after(async () => { delete globalThis.phoneRemoteDevDatabase; await db.close(); });
  const names = ['NODE_ENV', 'REMOTE_DEV_DATABASE', 'REMOTE_APP_ORIGIN', 'REMOTE_DATABASE_URL', 'VERCEL'];
  const previous = names.map(name => [name, process.env[name]]);
  t.after(() => { for (const [name, value] of previous) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  } });
  process.env.NODE_ENV = 'development';
  process.env.REMOTE_DEV_DATABASE = '1';
  for (const name of names.slice(2)) delete process.env[name];
  await migrateFixture(db);
  globalThis.phoneRemoteDevDatabase = Promise.resolve(db);
  const { NextRequest } = load('next/server');
  const { GET, POST } = load(resolve('app/api/remote-access/route.ts'));
  const site = 'http://127.0.0.1:3004';
  const endpoint = site + '/api/remote-access';
  const data = JSON.stringify({ type: 'register', email: 'fixture@example.com', password: 'fixture-password-123' });
  const send = origin => POST(new NextRequest(endpoint, { method: 'POST', body: data, headers: {
    host: new URL(site).host, origin, 'Content-Type': 'application/json',
  } }));
  assert.equal((await send('https://invalid.example')).status, 403);
  const response = await send(site);
  assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Strict/i);
  const owner = await GET(new NextRequest(endpoint, { headers: { cookie: cookie.split(';')[0] } }));
  assert.equal((await owner.json()).account.email, 'fixture@example.com');
});

test('native Android control is scoped to consent, current frame and one claim per gesture', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await migrateFixture(db);
  const calls = [];
  let modelAnswer = { action: 'tap', reason: 'Bấm Máy tính.', xPct: 0.5, yPct: 0.4 };
  const agent = new GeminiClient({ apiKey: 'fixture-key', fetcher: async (_url, request) => {
    calls.push(JSON.parse(request.body));
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(modelAnswer) }] } }] });
  } });
  const service = new RemoteAccess(db, agent);
  const network = 'android-qa';
  const password = 'a-long-test-password';
  const owner = { network, account: (await service.mutate({
    type: 'register', email: 'android-owner@example.com', password,
  }, { network })).accountCookie };
  const otherOwner = { network, account: (await service.mutate({
    type: 'register', email: 'android-other@example.com', password,
  }, { network })).accountCookie };
  const { data: { code } } = await service.mutate({ type: 'pair-code' }, owner);
  const pairing = { type: 'pair', code, name: 'Android QA', platform: 'ANDROID', androidControl: true };
  await assert.rejects(service.mutate(pairing, { network }), { status: 403 });
  const { deviceCookie } = await service.mutate(pairing, { network, native: true });
  const phone = { network, device: deviceCookie, native: true };
  const device = (await service.ownerView(owner)).devices[0];
  assert.equal(device.android_control, true);
  const { data: { sessionId } } = await service.mutate({ type: 'request', deviceId: device.id }, owner);
  const snapshot = { type: 'android-command', sessionId, gesture: { action: 'snapshot' } };
  const poll = { type: 'android-poll', sessionId };
  await assert.rejects(service.mutate(snapshot, owner), { status: 409 });
  await assert.rejects(service.mutate(poll, phone), { status: 409 });
  await service.mutate({ type: 'respond', sessionId, decision: 'ACCEPTED' }, phone);
  await assert.rejects(service.mutate(snapshot, otherOwner), { status: 409 });
  await assert.rejects(service.mutate(poll, { ...phone, native: false }), { status: 403 });
  await assert.rejects(service.mutate(poll, { network, native: true }), { status: 401 });
  const { data: { commandId: frameId } } = await service.mutate(snapshot, owner);
  await assert.rejects(service.mutate(snapshot, owner), { status: 409 });
  const finish = { type: 'android-finish', sessionId, commandId: frameId, performed: true, jpeg: '/9j/AA==' };
  await assert.rejects(service.mutate(finish, phone), { status: 409 });
  const claims = await Promise.all([service.mutate(poll, phone), service.mutate(poll, phone)]);
  assert.deepEqual(claims.map(item => item.data.command).filter(Boolean), [{ action: 'snapshot', commandId: frameId }]);
  await service.mutate(finish, phone);
  const result = { type: 'android-result', sessionId, commandId: frameId };
  await assert.rejects(service.mutate(result, otherOwner), { status: 409 });
  assert.equal((await service.mutate(result, owner)).data.result.jpeg, finish.jpeg);
  const suggest = { type: 'android-agent', sessionId, frameId, goal: 'Mở Máy tính' };
  await assert.rejects(service.mutate(suggest, owner), { status: 409 });
  assert.equal(calls.length, 0);
  const tap = { type: 'android-command', sessionId, gesture: { action: 'tap', frameId, xPct: 0.3, yPct: 0.5 } };
  await assert.rejects(service.mutate({ ...tap, gesture: { ...tap.gesture, xPct: -0.1 } }, owner), { status: 400 });
  await assert.rejects(service.mutate({ ...tap, gesture: { ...tap.gesture, frameId: sessionId } }, owner), { status: 409 });
  const { data: { commandId } } = await service.mutate(tap, owner);
  assert.deepEqual((await service.mutate(poll, phone)).data.command, { ...tap.gesture, commandId });
  const swipe = { type: 'android-command', sessionId, gesture: {
    action: 'swipe', frameId: commandId, x1Pct: 0.5, y1Pct: 0.8, x2Pct: 0.5, y2Pct: 0.2,
  } };
  await service.mutate({ ...finish, commandId }, phone);
  const { data: { commandId: swipeId } } = await service.mutate(swipe, owner);
  assert.deepEqual((await service.mutate(poll, phone)).data.command, { ...swipe.gesture, commandId: swipeId });
  await service.mutate({ type: 'end', sessionId, side: 'device' }, phone);
  await assert.rejects(service.mutate({ ...finish, commandId: swipeId }, phone), { status: 409 });
  await assert.rejects(service.mutate(poll, phone), { status: 409 });
  await assert.rejects(service.mutate(snapshot, owner), { status: 409 });
  assert.deepEqual((await db.query('SELECT android_command, android_result FROM remote_access.support_sessions WHERE id = $1', [sessionId])).rows,
    [{ android_command: null, android_result: null }]);

  const { data: { sessionId: optedIn } } = await service.mutate({ type: 'request', deviceId: device.id }, owner);
  const consent = { type: 'respond', sessionId: optedIn, decision: 'ACCEPTED', androidAgent: true };
  await assert.rejects(service.mutate(consent, { ...phone, native: false }), { status: 403 });
  await service.mutate(consent, phone);
  const { data: { commandId: newFrame } } = await service.mutate({ ...snapshot, sessionId: optedIn }, owner);
  const nextPoll = { ...poll, sessionId: optedIn };
  await service.mutate(nextPoll, phone);
  await service.mutate({ ...finish, sessionId: optedIn, commandId: newFrame }, phone);
  const request = { ...suggest, sessionId: optedIn, frameId: newFrame };
  await assert.rejects(service.mutate(request, otherOwner), { status: 409 });
  assert.equal(calls.length, 0);
  assert.deepEqual((await service.mutate(request, owner)).data.suggestion, { ...modelAnswer, frameId: newFrame });
  assert.equal(calls[0].contents[0].parts[1].inlineData.data, finish.jpeg);
  assert.equal((await service.mutate(nextPoll, phone)).data.command, null);
  modelAnswer = { ...modelAnswer, xPct: 1.1 };
  await assert.rejects(service.mutate(request, owner), { status: 502 });
  const accountId = (await service.signedIn(owner)).id;
  await db.query('UPDATE remote_access.agent_daily_usage SET attempts = 9 WHERE user_id = $1', [accountId]);
  modelAnswer = { ...modelAnswer, xPct: 0.5 };
  const simultaneous = await Promise.allSettled([service.mutate(request, owner), service.mutate(request, owner)]);
  assert.equal(simultaneous.filter(result => result.status === 'fulfilled').length, 1);
  assert.match(simultaneous.find(result => result.status === 'rejected').reason.message, /Gói Free/);
  assert.equal(calls.length, 3, 'over-quota requests do not call Gemini');
  await db.query("UPDATE remote_access.users SET plan = 'pro' WHERE id = $1", [accountId]);
  assert.deepEqual((await service.mutate(request, owner)).data.suggestion, { ...modelAnswer, frameId: newFrame });
  await service.mutate({ type: 'end', sessionId: optedIn, side: 'device' }, phone);
  await assert.rejects(service.mutate(request, owner), { status: 409 });
});
