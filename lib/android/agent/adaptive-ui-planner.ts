import { z } from 'zod';
import type { AgentBudget } from './budget';
import type { JsonReasoner } from './ollama';
import { isGroundedCandidate, type GroundedCandidateV2 } from './grounded-candidates-v2';
import { commandPrompts } from '../../commands/ai-prompts';
import { searchCandidateAllowed } from './generic-search';
import type { GoalNodeV2 } from './goal-graph';

export interface AdaptiveUiDecision {
  choice: string;
  outcome: 'MODEL_SELECTED' | 'MODEL_ABSTAIN' | 'MODEL_ERROR' | 'BUDGET_EXHAUSTED';
  diagnostic?: string;
}

export function scopedSearchFallback(candidates: GroundedCandidateV2[], node: GoalNodeV2): GroundedCandidateV2 | undefined {
  const candidate = candidates[0];
  if (candidates.length !== 1 || !candidate || !isGroundedCandidate(candidate) || candidate.effect !== 'READ' ||
    !candidate.search || !['OPEN', 'FOCUS', 'CLEAR', 'ENTER', 'SUBMIT'].includes(candidate.search.phase) ||
    candidate.target.sensitive || candidate.target.destructive || candidate.target.enabled === false || !searchCandidateAllowed(candidate, node)) return;
  // Advisory model refusal cannot create ambiguity in an already proven unique
  // search step. Dispatch must still freshly reground it and issue a new grant.
  return candidate;
}

// A model proposal is an index into a backend-issued manifest, never an action
// or selector. Small aliases keep local model prompts below the context limit.
export async function chooseAdaptiveUi(goal: string, candidates: GroundedCandidateV2[], reasoner: JsonReasoner, budget: AgentBudget, signal?: AbortSignal): Promise<string> {
  return (await decideAdaptiveUi(goal, candidates, reasoner, budget, signal)).choice;
}

export async function decideAdaptiveUi(goal: string, candidates: GroundedCandidateV2[], reasoner: JsonReasoner, budget: AgentBudget, signal?: AbortSignal): Promise<AdaptiveUiDecision> {
  signal?.throwIfAborted(); budget.check();
  const first = candidates[0];
  if (!first || candidates.length > 8 || candidates.some(c => !isGroundedCandidate(c) || c.deviceId !== first.deviceId || c.executionId !== first.executionId || c.sessionId !== first.sessionId || c.nodeId !== first.nodeId || c.snapshotId !== first.snapshotId)) throw Error('ADAPTIVE_MANIFEST_INVALID');
  const aliases = candidates.map((_, index) => `C${index + 1}`) as [string, ...string[]];
  const schema = z.object({ choice: z.enum([...aliases, 'ABSTAIN']) }).strict();
  if (budget.counters.reasoning >= budget.limits.reasoning) return { choice: 'ABSTAIN', outcome: 'BUDGET_EXHAUSTED', diagnostic: 'REASONING_LIMIT' };
  const commonSearch = first.search && candidates.every(c => c.search?.scopeId === first.search!.scopeId && c.search?.phase === first.search!.phase && c.search?.query === first.search!.query);
  const measurementIndex = budget.reasoningMeasurements.length;
  try {
    const decision = await reasoner.generate(schema,
      commandPrompts.nextUiAction,
      { ...(commonSearch ? { goal: 'SEARCH', query: first.search!.query, packageName: first.target.packageName } : { goal }), phase: first.search?.phase ?? 'NEXT',
        options: candidates.map((c, index) => ({ id: aliases[index], action: c.action, label: c.target.label,
          ...(c.search ? { role: 'SEARCH_CONTROL', focused: c.target.focused, editable: c.target.roles.includes('editable'),
            ...(c.value !== undefined ? { input: c.search.phase === 'CLEAR' ? 'EMPTY_QUERY' : c.value === c.search.query ? 'EXACT_REQUESTED_QUERY' : 'OTHER' } : {}) } :
            c.value !== undefined ? { value: c.value } : {}) })),
        history: budget.adaptiveDecisions.slice(-2).map(c => ({ action: c.action, phase: c.phase, status: c.status })) }, budget, signal);
    signal?.throwIfAborted(); budget.check();
    const index = aliases.indexOf(schema.parse(decision).choice);
    return index < 0 ? { choice: 'ABSTAIN', outcome: 'MODEL_ABSTAIN', diagnostic: 'MODEL_DECLINED_CHOICE' } : { choice: candidates[index].id, outcome: 'MODEL_SELECTED' };
  } catch {
    signal?.throwIfAborted(); budget.check();
    return { choice: 'ABSTAIN', outcome: 'MODEL_ERROR', diagnostic: budget.reasoningMeasurements.slice(measurementIndex).at(-1)?.status ?? 'PROVIDER_ERROR' };
  }
}
