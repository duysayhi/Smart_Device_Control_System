// Usage:
//   npm run voice -- "ai phôn 1 và 3 mở tíc tóc" [--confirm] [--llm=ollama|gemini]
//   npm run voice -- --audio ghi-am.wav [--llm=gemini]      (Groq whisper-large-v3-turbo -> text)
//   MOCK_MODE=true npm run voice -- "mở tíc tóc trên cả dàn"
// Keys (GEMINI_API_KEY, GROQ_API_KEY) are read from the environment or .env.local.
import fs from 'node:fs';
import { GeminiClient, GroqWhisperClient, OllamaClient, createRealVoiceController, createVoiceController } from '../lib/voice-controller/index.ts';

const args = process.argv.slice(2);
const flag = (n: string) => args.find(a => a === `--${n}` || a.startsWith(`--${n}=`));
const value = (n: string) => { const f = flag(n); if (!f) return undefined; return f.includes('=') ? f.split('=')[1] : args[args.indexOf(f) + 1]; };
const positional = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] === '--audio'));

let text = positional.join(' ');
if (flag('audio')) {
  const whisper = new GroqWhisperClient();
  if (!whisper.isConfigured) { console.error('Thiếu GROQ_API_KEY (đặt trong .env.local).'); process.exit(2); }
  const file = value('audio')!;
  const t0 = performance.now();
  text = await whisper.transcribe(fs.readFileSync(file), file.split(/[\\/]/).pop());
  console.log(`Whisper (${whisper.model}) ${Math.round(performance.now() - t0)}ms: "${text}"`);
}
if (!text) { console.error('Thiếu câu lệnh. Ví dụ: npm run voice -- "mở tíc tóc trên cả dàn"'); process.exit(2); }

const which = value('llm') ?? (flag('llm') ? 'ollama' : undefined);
let llm;
if (which === 'gemini') { const g = new GeminiClient(); if (g.isConfigured) llm = g; else console.error('[warn] Thiếu GEMINI_API_KEY, dùng bộ luật offline.'); }
else if (which) { const o = new OllamaClient(); if (await o.isAvailable()) llm = o; else console.error('[warn] Ollama/model chưa sẵn sàng, dùng bộ luật offline.'); }

const mock = process.env.MOCK_MODE === 'true';
const vc = mock ? createVoiceController({ mock: true, llm }) : createRealVoiceController({ llm });
const devices = await vc.deviceManager.scan();
console.log(`Mode: ${mock ? 'MOCK' : 'REAL'} | thiết bị: ${devices.map(d => `${d.id}(${d.state})`).join(', ') || '(không có)'}`);
vc.deviceManager.warnings.forEach(w => console.log(`[warn] ${w}`));

const intent = await vc.parser.parse(text);
console.log(`Parser: ${vc.parser.lastSource}`);
console.log(JSON.stringify(intent, null, 2));
const report = await vc.executor.execute(intent, { confirmed: !!flag('confirm') });
console.log(JSON.stringify(report, null, 2));
if (report.status === 'NEEDS_CONFIRMATION') console.log('Lệnh nguy hiểm: chạy lại với --confirm để xác nhận.');
vc.deviceManager.dispose();
