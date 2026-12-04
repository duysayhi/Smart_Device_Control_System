import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { load } from './helpers/react-skill-console.mjs';

const { encodeMonoWav } = load(resolve('lib/voice-controller/wav.ts'));
const { POST } = load(resolve('app/api/voice/transcribe/route.ts'));
const origin = 'http://127.0.0.1:3002';

function tone() {
  return Float32Array.from({ length: 6400 }, (_, index) => Math.sin(index * 0.25) * 0.2);
}

test('voice recording encodes mono PCM WAV at 16 kHz and rejects silence', () => {
  const wav = Buffer.from(encodeMonoWav([tone()], 6400));
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.equal(wav.readUInt16LE(22), 1);
  assert.equal(wav.readUInt32LE(24), 16000);
  assert.equal(wav.readUInt16LE(34), 16);
  assert.equal(wav.readUInt32LE(40), 12800);
  assert.throws(() => encodeMonoWav([new Float32Array(6400)], 6400), /micro/);
});

test('Gemini returns a Vietnamese draft with app names and numerals for explicit review', async t => {
  const oldFetch = global.fetch;
  const oldKey = process.env.GEMINI_API_KEY;
  const oldModel = process.env.GEMINI_TRANSCRIBE_MODEL;
  const oldDir = process.env.LLM_CONFIG_DIR;
  process.env.GEMINI_API_KEY = 'unit-test-gemini-key';
  process.env.GEMINI_TRANSCRIBE_MODEL = 'gemini-3.5-flash-lite';
  process.env.LLM_CONFIG_DIR = resolve('output', 'nonexistent-voice-test-provider');
  t.after(() => {
    global.fetch = oldFetch;
    for (const [name, value] of [['GEMINI_API_KEY', oldKey], ['GEMINI_TRANSCRIBE_MODEL', oldModel], ['LLM_CONFIG_DIR', oldDir]]) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  const words = 'Mở Facebook rồi vuốt lên 3 lần.';
  let upstreamCalls = 0;
  global.fetch = async (url, request) => {
    upstreamCalls++;
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
    assert.equal(request.headers['x-goog-api-key'], 'unit-test-gemini-key');
    const payload = JSON.parse(request.body);
    const { inlineData } = payload.contents[0].parts[1];
    assert.equal(inlineData.mimeType, 'audio/wav');
    assert.equal(Buffer.from(inlineData.data, 'base64').toString('ascii', 8, 12), 'WAVE');
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ text: words }) }] } }] });
  };
  const wav = encodeMonoWav([tone()], 6400);
  const post = (audio, from = origin, type = 'audio/wav') => {
    const form = new FormData();
    form.set('audio', new Blob([audio], { type }), 'command.wav');
    return POST(new Request(origin + '/api/voice/transcribe', { method: 'POST', headers: { origin: from }, body: form }));
  };
  assert.equal((await post(wav, 'https://other.example')).status, 403);
  assert.equal((await post(wav, origin, 'audio/webm')).status, 415);
  assert.equal((await post(new Uint8Array(64))).status, 400);
  assert.equal(upstreamCalls, 0);
  const response = await post(wav);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { text: words, model: 'gemini-3.5-flash-lite', requiresReview: true });
  assert.equal(upstreamCalls, 1);
});
