import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

// Exercise the running HTTP server with separate cookie jars. This creates QA
// accounts. Use a dedicated test database, not the real customer database.
const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3004');
const local = ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname);
if ((!local && base.protocol !== 'https:') || base.username || base.password) throw new Error('Use the test site origin over HTTPS or localhost.');
const origin = base.origin;
const resource = origin + '/api/remote-access';
const bypass = process.env.REMOTE_SMOKE_VERCEL_BYPASS?.trim();
if (bypass && !base.hostname.endsWith('.vercel.app')) throw new Error('Automation Bypass requires the Vercel preview hostname.');
const access = bypass ? { 'x-vercel-protection-bypass': bypass } : {};

if (!local) {
  // The Fleet API stays closed to anonymous visitors: 404 when the site has no Agent gateway,
  // 401 when /api/agent-gateway is configured and asks for the console sign-in first.
  for (const [path, expected] of [['/remote', [200]], ['/remote/phone', [200]], ['/api/fleet', [401, 404]]]) {
    const page = await fetch(origin + path, { headers: access, redirect: 'manual', signal: AbortSignal.timeout(40000) });
    await page.body?.cancel();
    assert.ok(expected.includes(page.status), `${path} status ${page.status}, expected ${expected.join(' or ')}`);
  }
  console.log('PASS: public web pages load and local Fleet API stays closed');
}

function client() {
  const cookies = new Map();
  return async function request({ body, expected = 200, suffix = '', requestOrigin = origin } = {}) {
    const headers = { ...access };
    if (cookies.size) headers.cookie = [...cookies].map(([key, value]) => key + '=' + value).join('; ');
    if (body) Object.assign(headers, { origin: requestOrigin, 'content-type': 'application/json' });
    const response = await fetch(resource + suffix, {
      headers, signal: AbortSignal.timeout(40000), redirect: 'manual',
      ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
    assert.equal(response.status, expected, (body?.type ?? 'GET ' + suffix) + ' status');
    for (const cookie of response.headers.getSetCookie()) {
      assert.match(cookie, /HttpOnly/i);
      assert.match(cookie, /SameSite=Strict/i);
      if (base.protocol === 'https:') assert.match(cookie, /; Secure/i);
      const item = cookie.split(';', 1)[0];
      const equals = item.indexOf('=');
      const key = item.slice(0, equals), value = item.slice(equals + 1);
      if (value) cookies.set(key, value);
      else cookies.delete(key);
    }
    return response.json();
  };
}

const owner = client(), other = client(), receiver = client(), visitor = client();
const marker = randomUUID(), password = randomUUID(), email = 'qa-' + marker + '@example.invalid';
const post = (request, type, args = {}, expected = 200) => request({ body: { type, ...args }, expected });
let deviceId;
try {
  await post(visitor, 'pair-code', {}, 401);
  await visitor({ body: { type: 'register', email, password }, requestOrigin: 'https://cross-origin.example.invalid', expected: 403 });
  await post(owner, 'register', { email, password });
  await post(visitor, 'register', { email, password }, 409);
  await post(other, 'register', { email: 'other-' + marker + '@example.invalid', password });
  assert.equal((await owner()).account.email, email);
  console.log('PASS: registration, duplicate email, secure cookies and origin guard');

  const { code } = await post(owner, 'pair-code');
  const form = { code, name: 'QA receiver browser', platform: 'ANDROID' };
  await post(receiver, 'pair', form);
  await post(visitor, 'pair', form, 409);
  deviceId = (await owner()).devices[0].id;
  assert.equal((await other()).devices.length, 0);
  await post(other, 'request', { deviceId }, 409);
  console.log('PASS: one-use invite and separate account device lists');

  let { sessionId } = await post(owner, 'request', { deviceId });
  await post(owner, 'request', { deviceId }, 409);
  await post(owner, 'respond', { sessionId, decision: 'ACCEPTED' }, 401);
  await post(owner, 'screen-state', { sessionId, side: 'owner' }, 409);
  assert.equal((await receiver({ suffix: '?view=device' })).session.state, 'REQUESTED');
  await post(receiver, 'respond', { sessionId, decision: 'REJECTED' });
  assert.equal((await owner()).sessions[0].state, 'REJECTED');
  console.log('PASS: request delivery, consent isolation and rejection');

  ({ sessionId } = await post(owner, 'request', { deviceId }));
  await post(receiver, 'respond', { sessionId, decision: 'ACCEPTED' });
  await post(other, 'screen-state', { sessionId, side: 'owner' }, 409);
  await post(owner, 'screen-state', { sessionId, side: 'owner' });
  assert.equal((await owner()).sessions[0].state, 'ACCEPTED');
  await post(receiver, 'end', { sessionId, side: 'device' });
  assert.equal((await owner()).sessions[0].state, 'ENDED');
  await post(receiver, 'screen-state', { sessionId, side: 'device' }, 409);
  console.log('PASS: acceptance, authorized signaling access and stop propagation');

  await post(owner, 'logout');
  assert.equal((await owner()).account, null);
  await post(owner, 'login', { email, password: 'invalid-test-password' }, 401);
  await post(owner, 'login', { email, password });
  assert.equal((await owner()).devices[0].id, deviceId);
  await post(owner, 'forget', { deviceId });
  deviceId = undefined;
  assert.equal((await receiver({ suffix: '?view=device' })).device, null);
  console.log('PASS: device saved across sign-in and access revoked after unpairing');
} finally {
  if (deviceId) await post(owner, 'forget', { deviceId }).catch(() => undefined);
  await post(owner, 'logout').catch(() => undefined);
  await post(other, 'logout').catch(() => undefined);
}

console.log('HTTP acceptance passed. Physical device control and video transport were not exercised.');
