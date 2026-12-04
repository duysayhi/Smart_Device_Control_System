import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GeminiClient } from '../../lib/voice-controller/cloud.ts';
import { reasoningFetch } from '../../lib/ai/provider.ts';

test('Gemini key stays in the header and the planner reads only the final candidate', async () => {
  const client = new GeminiClient({ apiKey: 'test-key', model: 'gemini-3.5-flash-lite', fetcher: async (request, init) => {
    const url = new URL(String(request));
    assert.equal(url.origin, 'https://generativelanguage.googleapis.com');
    assert.equal(url.search, '');
    assert.equal(url.pathname, '/v1beta/models/gemini-3.5-flash-lite:generateContent');
    assert.equal(new Headers(init?.headers).get('x-goog-api-key'), 'test-key');
    const body = JSON.parse(String(init?.body));
    assert.equal(body.generationConfig.thinkingConfig.thinkingLevel, 'minimal');
    assert.equal(body.generationConfig.maxOutputTokens, 700);
    assert.equal(body.contents[0].parts[0].text, 'Mở YouTube');
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ thought: true, text: 'internal' }, { text: '{"ok":true}' }] } }] });
  } });
  assert.equal(await client.complete('Lập kế hoạch', 'Mở YouTube', { numPredict: 700 }), '{"ok":true}');
});

test('missing key avoids network and HTTP errors omit upstream bodies', async () => {
  const noKey = new GeminiClient({ apiKey: '', fetcher: async () => { throw new Error('unexpected network call'); } });
  await assert.rejects(noKey.complete('plan', 'goal'), /GEMINI_API_KEY/);
  const client = new GeminiClient({ apiKey: 'test-key', fetcher: async () => new Response('sensitive details', { status: 429 }) });
  await assert.rejects(client.complete('plan', 'goal'), error => error instanceof Error && /giới hạn/.test(error.message) && !error.message.includes('sensitive details'));
});

test('Android reasoning uses the Gemini endpoint and passes the decision schema', async t => {
  const config = { AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.5-flash-lite' };
  const before = Object.fromEntries(Object.keys(config).map(name => [name, process.env[name]]));
  Object.assign(process.env, config);
  t.after(() => { for (const [name, previous] of Object.entries(before)) if (previous === undefined) delete process.env[name]; else process.env[name] = previous; });
  const schema = { type: 'object', properties: { choice: { type: 'string', enum: ['C1', 'ABSTAIN'] } }, required: ['choice'] };
  const response = await reasoningFetch({ model: 'legacy-local-name', stream: false, format: { $schema: 'urn:example', ...schema },
    messages: [{ role: 'system', content: 'Choose one observed action' }, { role: 'user', content: '{"options":["C1"]}' }] }, undefined, async (request, init) => {
    assert.equal(new URL(String(request)).hostname, 'generativelanguage.googleapis.com');
    assert.deepEqual(JSON.parse(String(init?.body)).generationConfig.responseJsonSchema, schema);
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"choice":"C1"}' }] } }] });
  });
  assert.deepEqual(await response.json(), { message: { content: '{"choice":"C1"}' }, provider: 'gemini', model: 'gemini-3.5-flash-lite' });
});
