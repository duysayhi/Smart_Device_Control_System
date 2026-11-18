import { z } from 'zod';
import { assertCommandQuotes, commandMask, foldIntent } from './outcome-spec';
import { assertSafeSource } from '../safety-envelope';
import { createStructuredReasoner } from './reasoning-provider';
import { AgentBudget } from './budget';
import { requireDemoCapabilities } from '../unified-agent/demo-catalog';
import { demoCatalog } from '../unified-agent/demo-catalog';
import { proposePrimitiveDecomposition, validatePrimitiveDecomposition, type PrimitiveDecompositionSchema } from './primitive-decomposition';
import { commandPrompts } from '../../commands/ai-prompts';

/** A bounded cross-clause search reference, not a general rewrite permission. */
export function naturalSearchCandidate(source: string): { app: string; query: string; canonical: string } | undefined {
  const input = source.normalize('NFC').trim();
  assertCommandQuotes(input);
  const folded = foldIntent(input);
  const match = /^(?:toi|minh|em) (?:muon|can) (?:nghe |xem |tim |tim kiem )?(.+?)\s+(?:tren|trong|bang)\s+(youtube|drive|google drive|files|my files)\s*[,;]\s*(?:hay |ban )?(?:tim|tim kiem|tra cuu)(?:\s+(?:giup toi|giup minh|giup em|ho toi|ho minh|nhe|voi|nha))*[.!?]*$/.exec(folded);
  if (!match) return;
  const queryStart = folded.indexOf(match[1]);
  let query = input.slice(queryStart, queryStart + match[1].length).trim();
  if (query.startsWith('"') && query.endsWith('"') || query.startsWith('“') && query.endsWith('”')) query = query.slice(1, -1);
  if (!query || query.length > 500 || /["“”\\\u0000-\u001f\u007f]/u.test(query)) return;
  // Reject extra instructions instead of swallowing them as a query. Quoted
  // data stays data; unquoted compound/effect/negation words require clarification.
  const mask = commandMask(input.slice(queryStart, queryStart + match[1].length));
  if (/[,;]|\b(?:va|roi|sau do|nhung|khong|dung|mo|ghe|vao|chup|tao|luu|bat|tat|gui|xoa|dang|chia se|thanh toan|phat|play|send|delete|create|set)\b/.test(mask)) return;
  const app = ({ youtube: 'YouTube', drive: 'Drive', 'google drive': 'Drive', files: 'Files', 'my files': 'My Files' } as Record<string, string>)[match[2]];
  const canonical = `Mở ${app} và tìm "${query}"`;
  requireDemoCapabilities(canonical);
  return { app, query, canonical };
}

export interface SourceInterpretation {
  source: string; original: string;
  metrics: ReturnType<AgentBudget['summary']>;
  decomposition?: z.infer<typeof PrimitiveDecompositionSchema>;
}

export function canonicalReadWorkflow(original: string, decomposition: unknown): string {
  assertSafeSource(original); assertCommandQuotes(original);
  const proposal = validatePrimitiveDecomposition(original, decomposition);
  let application: string | undefined;
  const literal = (value: string) => {
    let text = value.trim();
    if (/^"[\s\S]*"$|^“[\s\S]*”$|^'[\s\S]*'$/.test(text)) text = text.slice(1, -1);
    if (!text || /["“”\\\u0000-\u001f\u007f]/u.test(text)) throw Error('NEEDS_CLARIFICATION: unsupported quoted value.');
    return text;
  };
  const clauses = proposal.steps.map((step, index) => {
    if (step.negated) throw Error('NEEDS_CLARIFICATION: negated goal.');
    const outcome = proposal.spec.outcomes[index];
    if (step.primitive === 'OPEN_APP') {
      application = literal(outcome.value);
      return `Mở ${application}`;
    }
    if (step.primitive !== 'SEARCH') throw Error('NEEDS_CLARIFICATION: source recovery cannot introduce a write or an unsupported primitive.');
    const explicitApp = step.target ? original.slice(step.target.start, step.target.end).trim() : undefined;
    if (explicitApp) application = literal(explicitApp);
    if (!application) throw Error('NEEDS_CLARIFICATION: specify the application for search.');
    const query = literal(outcome.value);
    return explicitApp ? `Tìm "${query}" trong ${application}` : `Tìm "${query}"`;
  });
  const canonical = clauses.join(' rồi ');
  requireDemoCapabilities(canonical);
  return canonical;
}

/** Broader source-slot planner: values/apps must be slices of the original. */
export async function interpretCommandSource(source: string, signal?: AbortSignal): Promise<SourceInterpretation> {
  if (naturalSearchCandidate(source)) return interpretNaturalSearch(source, signal);
  assertSafeSource(source); assertCommandQuotes(source);
  const original = source.normalize('NFC').trim();
  const budget = new AgentBudget({ reasoning: 8 });
  const proposal = await proposePrimitiveDecomposition(original, createStructuredReasoner({ timeoutMs: 60000, numPredict: 96 }), budget, signal,
    { apps: demoCatalog.OPEN_APP.applications.map(label => ({ label, packageName: label })), forceModel: false });
  const decomposition = { steps: proposal.steps };
  return { original, source: canonicalReadWorkflow(original, decomposition), decomposition, metrics: budget.summary() };
}

export async function interpretNaturalSearch(source: string, signal?: AbortSignal): Promise<SourceInterpretation> {
  assertSafeSource(source);
  const candidate = naturalSearchCandidate(source);
  if (!candidate) throw Error('NEEDS_CLARIFICATION: Hãy nêu rõ ứng dụng và từ khóa cần tìm; không có diễn giải tìm kiếm an toàn.');
  const budget = new AgentBudget();
  const choice = await createStructuredReasoner({ timeoutMs: 180000, numPredict: 32 }).generate(z.object({ choice: z.enum(['SEARCH', 'ABSTAIN']) }).strict(),
    commandPrompts.searchInterpretation,
    { request: source, app: candidate.app, query: candidate.query }, budget, signal);
  if (choice.choice !== 'SEARCH') throw Error('NEEDS_CLARIFICATION: Qwen chưa xác định chắc yêu cầu. Hãy nhập rõ “Mở ứng dụng và tìm từ khóa”.');
  return { source: candidate.canonical, original: source, metrics: budget.summary() };
}
