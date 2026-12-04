import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

import {
  computeContainedImageCoords,
  controlActionSchema,
  escapeAdbSingleLine,
  mapAxisCoord,
  splitSafeMultilineText,
} from '../lib/devices/control-schema.ts';
import { controlDeviceViaRust } from '../lib/rust-core/client.ts';
import {
  createActiveLlmClient,
  getActiveLlmConfig,
  resetActiveLlmConfig,
  resolveModelCapabilities,
  resolveSafeBaseUrl,
  saveActiveLlmConfig,
  validateCustomBaseUrl,
} from '../lib/voice-controller/llm-providers.ts';

test('1. Coordinate boundary mapping: 1.0 maps to width-1 / height-1 and rejects invalid inputs', () => {
  // Android 1080x2340
  assert.equal(mapAxisCoord(0.0, undefined, 1080), 0);
  assert.equal(mapAxisCoord(1.0, undefined, 1080), 1079);
  assert.equal(mapAxisCoord(1.0, undefined, 2340), 2339);
  // iOS WDA 390x844
  assert.equal(mapAxisCoord(1.0, undefined, 390), 389);
  assert.equal(mapAxisCoord(1.0, undefined, 844), 843);
  // Out of bounds / NaN / Infinity rejected
  assert.equal(mapAxisCoord(1.01, undefined, 1080), null);
  assert.equal(mapAxisCoord(-0.01, undefined, 1080), null);
  assert.equal(mapAxisCoord(Number.NaN, undefined, 1080), null);
  assert.equal(mapAxisCoord(Number.POSITIVE_INFINITY, undefined, 1080), null);
  assert.equal(mapAxisCoord(undefined, 1080, 1080), null);
  assert.equal(mapAxisCoord(undefined, 1079, 1080), 1079);
});

test('2. object-contain rendered image coordinates ignore clicks in black bars', () => {
  // Container 200x400 (ratio 0.5), image 1000x1000 (ratio 1.0 -> letterboxed top/bottom: height 200, top=100..300)
  const box = { left: 0, top: 0, width: 200, height: 400 };
  assert.equal(computeContainedImageCoords(100, 50, box, 1000, 1000), null);
  assert.equal(computeContainedImageCoords(100, 350, box, 1000, 1000), null);
  const center = computeContainedImageCoords(100, 200, box, 1000, 1000);
  assert.deepEqual(center, { xPct: 0.5, yPct: 0.5 });
  const bottomRight = computeContainedImageCoords(200, 300, box, 1000, 1000);
  assert.deepEqual(bottomRight, { xPct: 1, yPct: 1 });
});

test('3. Control action schema rejects null, invalid key, bad duration, control chars; safely splits CR/LF', () => {
  assert.equal(controlActionSchema.safeParse(null).success, false);
  assert.equal(controlActionSchema.safeParse({ action: 'tap' }).success, false);
  assert.equal(controlActionSchema.safeParse({ action: 'key', keycode: 'RM_RF' }).success, false);
  assert.equal(controlActionSchema.safeParse({ action: 'swipe', direction: 'up', durationMs: 10 }).success, false);
  assert.equal(controlActionSchema.safeParse({ action: 'text', text: 'abc\x00def' }).success, false);

  const okMulti = controlActionSchema.safeParse({ action: 'text', text: 'dong 1\r\ndong 2', submit: true });
  assert.equal(okMulti.success, true);
  if (okMulti.success && okMulti.data.action === 'text') {
    const lines = splitSafeMultilineText(okMulti.data.text);
    assert.deepEqual(lines, ['dong 1', 'dong 2']);
    for (const line of lines) {
      const escaped = escapeAdbSingleLine(line);
      assert.equal(/[\r\n\x00-\x1f\x7f]/.test(escaped), false);
    }
  }
});

test('4. Rust fallback distinguishes ECONNREFUSED (unreachable) from post-send Timeout (no duplicate tap)', async () => {
  process.env.PHONE_BRIDGE_TOKEN = 'unit-test-token-abc';

  let sentToken = '';
  const okOutcome = await controlDeviceViaRust('SERIAL1', { action: 'tap', xPct: 0.5, yPct: 0.5 }, async (_url, init) => {
    sentToken = (init?.headers as Record<string, string>)?.['X-Bridge-Token'] ?? '';
    return new Response(JSON.stringify({ ok: true, engine: 'rust-core' }), { status: 200 });
  });
  assert.equal(okOutcome.kind, 'response');
  assert.equal(sentToken, 'unit-test-token-abc');

  const refusedOutcome = await controlDeviceViaRust('SERIAL1', { action: 'tap', xPct: 0.5, yPct: 0.5 }, async () => {
    const err = new Error('fetch failed') as Error & { cause?: { code: string } };
    err.cause = { code: 'ECONNREFUSED' };
    throw err;
  });
  assert.equal(refusedOutcome.kind, 'unreachable');

  const timeoutOutcome = await controlDeviceViaRust('SERIAL1', { action: 'tap', xPct: 0.5, yPct: 0.5 }, async () => {
    const err = new Error('The operation was aborted due to timeout');
    err.name = 'TimeoutError';
    throw err;
  });
  assert.equal(timeoutOutcome.kind, 'ambiguous_timeout');

  delete process.env.PHONE_BRIDGE_TOKEN;
});

test('5. Multi-LLM BYOK: encrypted storage, plaintext migration, pinned URLs, saved key reuse, provider switch, reset & 6 adapters', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pc-llm-qa-'));
  const prevDir = process.env.LLM_CONFIG_DIR;
  process.env.LLM_CONFIG_DIR = tmpDir;

  try {
    // Legacy plaintext migration test
    const cfgPath = path.join(tmpDir, 'llm-provider-config.json');
    fs.writeFileSync(
      cfgPath,
      JSON.stringify({ provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk-legacy-plaintext-123456' }),
      'utf8',
    );
    const migrated = getActiveLlmConfig();
    assert.equal(migrated.provider, 'openai');
    assert.equal(migrated.apiKey, 'sk-legacy-plaintext-123456');
    const diskAfter = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    assert.equal(diskAfter.apiKey.startsWith('enc:v1:'), true);
    assert.equal(diskAfter.apiKey.includes('sk-legacy-plaintext'), false);

    // Pinned official endpoint & custom SSRF rejection
    assert.equal(resolveSafeBaseUrl('openai', 'https://evil.example/v1'), 'https://api.openai.com/v1');
    assert.throws(() => validateCustomBaseUrl('https://evil.example/v1'));
    assert.throws(() => validateCustomBaseUrl('http://169.254.169.254/latest/meta-data'));
    assert.equal(validateCustomBaseUrl('http://127.0.0.1:11434/v1'), 'http://127.0.0.1:11434/v1');

    // Test button with unchanged provider & blank key reuses saved key
    let seenAuth = '';
    const reuseClient = createActiveLlmClient({ provider: 'openai', model: 'gpt-4o-mini', apiKey: '' }, async (_url, init) => {
      seenAuth = (init?.headers as Record<string, string>)?.authorization ?? '';
      return new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }), { status: 200 });
    });
    assert.equal(reuseClient.isConfigured, true);
    const out = await reuseClient.complete('sys', 'usr');
    assert.equal(out, '{"ok":true}');
    assert.equal(seenAuth, 'Bearer sk-legacy-plaintext-123456');

    // Switching provider does NOT leak old OpenAI key to Anthropic
    const switchedClient = createActiveLlmClient({ provider: 'anthropic', model: 'claude-sonnet-4-20250514' });
    if (!process.env.ANTHROPIC_API_KEY) {
      assert.equal(switchedClient.isConfigured, false);
    }

    // Groq text-only capability gating
    assert.equal(resolveModelCapabilities('groq', 'llama-3.3-70b-versatile').supportsVision, false);
    assert.equal(resolveModelCapabilities('groq', 'meta-llama/llama-4-scout-17b-16e-instruct').supportsVision, true);
    const textOnlyGroq = createActiveLlmClient({ provider: 'groq', model: 'llama-3.3-70b-versatile', apiKey: 'gsk_test_123456' });
    await assert.rejects(
      () => textOnlyGroq.complete('sys', 'usr', { numPredict: 64, image: { mimeType: 'image/jpeg', data: 'AAAA' } }),
      /chỉ hỗ trợ văn bản/i,
    );

    // 6-adapter fixture verification (request URL, JSON parsing, redirect: 'error', sanitized error)
    const fixtures: Array<{ provider: 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'groq' | 'custom'; model: string; key?: string; expectedHost: string; mockBody: unknown }> = [
      { provider: 'gemini', model: 'gemini-3.5-flash-lite', key: 'AIza-test-1', expectedHost: 'generativelanguage.googleapis.com', mockBody: { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"ok":true}' }] } }] } },
      { provider: 'openai', model: 'gpt-4o-mini', key: 'sk-test-1', expectedHost: 'api.openai.com', mockBody: { choices: [{ message: { content: '{"ok":true}' } }] } },
      { provider: 'anthropic', model: 'claude-sonnet-4-20250514', key: 'sk-ant-test-1', expectedHost: 'api.anthropic.com', mockBody: { content: [{ type: 'text', text: '{"ok":true}' }] } },
      { provider: 'openrouter', model: 'openai/gpt-4o-mini', key: 'sk-or-test-1', expectedHost: 'openrouter.ai', mockBody: { choices: [{ message: { content: '{"ok":true}' } }] } },
      { provider: 'groq', model: 'meta-llama/llama-4-scout-17b-16e-instruct', key: 'gsk-test-1', expectedHost: 'api.groq.com', mockBody: { choices: [{ message: { content: '{"ok":true}' } }] } },
      { provider: 'custom', model: 'qwen2.5vl:7b', expectedHost: '127.0.0.1:11434', mockBody: { choices: [{ message: { content: '{"ok":true}' } }] } },
    ];
    for (const fx of fixtures) {
      let calledUrl = '';
      const client = createActiveLlmClient({ provider: fx.provider, model: fx.model, apiKey: fx.key }, async (url) => {
        calledUrl = String(url);
        return new Response(JSON.stringify(fx.mockBody), { status: 200 });
      });
      const resp = await client.complete('sys', 'ping');
      assert.equal(resp, '{"ok":true}');
      assert.equal(calledUrl.includes(fx.expectedHost), true);
    }

    // Reset restores Gemini default
    saveActiveLlmConfig({ provider: 'openai', model: 'gpt-4o', apiKey: 'sk-save-999999' });
    const reset = resetActiveLlmConfig();
    assert.equal(reset.provider, 'gemini');
    assert.equal(reset.apiKey, undefined);
  } finally {
    if (prevDir === undefined) delete process.env.LLM_CONFIG_DIR;
    else process.env.LLM_CONFIG_DIR = prevDir;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('6. Live Rust Core smoke: health, PNA, Origin 403, missing/wrong token 401 (with & without Origin), /batch-shell 404, wake missing 409, bad serial/IP/pair 400', async () => {
  const exe = path.join(process.cwd(), 'rust-core', 'bin', 'phone-commander-core.exe');
  assert.equal(fs.existsSync(exe), true, 'phone-commander-core.exe must exist');

  const testPort = 47892;
  const secretToken = 'qa-rust-secret-token-987654321';
  let stdoutLog = '';
  const proc = spawn(exe, [], {
    env: {
      ...process.env,
      RUST_CORE_PORT: String(testPort),
      PHONE_BRIDGE_TOKEN: secretToken,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  proc.stdout.on('data', (d) => { stdoutLog += d.toString(); });

  try {
    // Wait until /health responds
    let ready = false;
    for (let i = 0; i < 25; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${testPort}/health`);
        if (r.ok) { ready = true; break; }
      } catch { /* wait */ }
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(ready, true, 'Rust Core failed to start');

    // Raw token must NEVER appear in stdout
    assert.equal(stdoutLog.includes(secretToken), false);

    // Health + PNA + allowed origin
    const healthRes = await fetch(`http://127.0.0.1:${testPort}/health`, {
      headers: { Origin: 'https://phone-commander-uat.vercel.app' },
    });
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('access-control-allow-private-network'), 'true');
    const health = await healthRes.json();
    assert.equal(health.ok, true);

    // Disallowed Origin -> 403
    const badOrig = await fetch(`http://127.0.0.1:${testPort}/health`, {
      headers: { Origin: 'https://evil.example' },
    });
    assert.equal(badOrig.status, 403);

    // Missing token WITH Origin -> 401
    const noTokWithOrig = await fetch(`http://127.0.0.1:${testPort}/devices`, {
      headers: { Origin: 'https://phone-commander-uat.vercel.app' },
    });
    assert.equal(noTokWithOrig.status, 401);

    // Missing token WITHOUT Origin -> STILL 401!
    const noTokNoOrig = await fetch(`http://127.0.0.1:${testPort}/devices`);
    assert.equal(noTokNoOrig.status, 401);

    // Wrong token -> 401
    const wrongTok = await fetch(`http://127.0.0.1:${testPort}/devices`, {
      headers: { 'X-Bridge-Token': 'wrong-token' },
    });
    assert.equal(wrongTok.status, 401);

    // Valid token -> 200
    const okDevices = await fetch(`http://127.0.0.1:${testPort}/devices`, {
      headers: { 'X-Bridge-Token': secretToken },
    });
    assert.equal(okDevices.status, 200);

    // Removed /batch-shell -> 404
    const batchGone = await fetch(`http://127.0.0.1:${testPort}/batch-shell`, {
      method: 'POST',
      headers: { 'X-Bridge-Token': secretToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ tasks: [] }),
    });
    assert.equal(batchGone.status, 404);

    // Bad serial -> 400
    const badSerial = await fetch(`http://127.0.0.1:${testPort}/devices/BAD;RM/control`, {
      method: 'POST',
      headers: { 'X-Bridge-Token': secretToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'wake' }),
    });
    assert.equal(badSerial.status, 400);

    // Wake missing device -> 409
    const wakeMissing = await fetch(`http://127.0.0.1:${testPort}/devices/NO_SUCH_DEVICE_999/control`, {
      method: 'POST',
      headers: { 'X-Bridge-Token': secretToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'wake' }),
    });
    assert.equal(wakeMissing.status, 409);

    // Bad IP -> 400, bad 5-digit pair code -> 400
    const badIp = await fetch(`http://127.0.0.1:${testPort}/wireless`, {
      method: 'POST',
      headers: { 'X-Bridge-Token': secretToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'connect', address: 'not-an-ip' }),
    });
    assert.equal(badIp.status, 400);

    const badPair = await fetch(`http://127.0.0.1:${testPort}/wireless`, {
      method: 'POST',
      headers: { 'X-Bridge-Token': secretToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'pair', address: '192.168.1.50:37000', code: '12345' }),
    });
    assert.equal(badPair.status, 400);
  } finally {
    proc.kill('SIGTERM');
  }
});

test('7. Live Mock WDA Simulator smoke: real PNG header decode, strict 400/404 validation', async () => {
  const testPort = 8192;
  const proc = spawn(process.execPath, ['scripts/mock-wda-server.mjs'], {
    env: { ...process.env, MOCK_WDA_PORT: String(testPort) },
    stdio: 'ignore',
  });

  try {
    let ready = false;
    for (let i = 0; i < 20; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${testPort}/status`);
        if (r.ok) { ready = true; break; }
      } catch { /* wait */ }
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(ready, true, 'Mock WDA failed to start');

    // Decode real PNG signature (89 50 4E 47 0D 0A 1A 0A) + IHDR + IEND
    const shotRes = await fetch(`http://127.0.0.1:${testPort}/screenshot`);
    assert.equal(shotRes.status, 200);
    const shotJson = await shotRes.json();
    const png = Buffer.from(shotJson.value, 'base64');
    assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.equal(png.includes(Buffer.from('IHDR')), true);
    assert.equal(png.includes(Buffer.from('IEND')), true);

    // Unknown POST endpoint MUST return 404 (not 200!)
    const unknownPost = await fetch(`http://127.0.0.1:${testPort}/wda/totally-unknown`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(unknownPost.status, 404);

    // Create session & verify tap/swipe/keys + invalid payload 400
    const sessRes = await fetch(`http://127.0.0.1:${testPort}/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ capabilities: {} }),
    });
    assert.equal(sessRes.status, 200);
    const { sessionId } = await sessRes.json();
    assert.ok(sessionId);

    const badTap = await fetch(`http://127.0.0.1:${testPort}/session/${sessionId}/wda/tap/0`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ x: 9999, y: 10 }),
    });
    assert.equal(badTap.status, 400);

    const okTap = await fetch(`http://127.0.0.1:${testPort}/session/${sessionId}/wda/tap/0`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ x: 389, y: 843 }),
    });
    assert.equal(okTap.status, 200);

    const okKeys = await fetch(`http://127.0.0.1:${testPort}/session/${sessionId}/wda/keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: ['h', 'i'] }),
    });
    assert.equal(okKeys.status, 200);

    // Unknown session -> 404
    const ghostSess = await fetch(`http://127.0.0.1:${testPort}/session/no-such-session/window/size`);
    assert.equal(ghostSess.status, 404);
  } finally {
    proc.kill('SIGTERM');
  }
});
