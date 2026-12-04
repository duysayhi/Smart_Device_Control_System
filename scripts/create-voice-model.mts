// Generates ollama/Modelfile.voice from the parser's SYSTEM_PROMPT (single source of truth) and runs
// `ollama create phone-commander-voice`. The existing ollama/Modelfile (Phone Commander planner) is untouched.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { SYSTEM_PROMPT } from '../lib/voice-controller/voice-intent-parser.ts';

const base = process.env.VOICE_BASE_MODEL ?? 'qwen2.5:1.5b-instruct';
const name = process.env.VOICE_OLLAMA_MODEL ?? 'phone-commander-voice';
const modelfile = path.join(process.cwd(), 'ollama', 'Modelfile.voice');

// Output format is forced to JSON by the API (`format: "json"`, set in OllamaClient); a Modelfile cannot set it.
fs.writeFileSync(modelfile, `FROM ${base}

PARAMETER temperature 0.1
PARAMETER num_ctx 4096
PARAMETER num_predict 700

SYSTEM """
${SYSTEM_PROMPT}
"""
`, 'utf8');

const candidates = [process.env.OLLAMA_EXE, path.resolve(process.cwd(), '..', '.tools', 'ollama', 'ollama.exe'), 'ollama'].filter(Boolean) as string[];
const exe = candidates.find(c => c === 'ollama' || fs.existsSync(c))!;
console.log(`${exe} create ${name} -f ${modelfile}`);
execFileSync(exe, ['create', name, '-f', modelfile], { stdio: 'inherit' });
