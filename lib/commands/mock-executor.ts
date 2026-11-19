import { CommandContractSchema } from './command-contract';

export interface CommandMockFixture { failGoalId?: string; delayMs?: number }
/** Offline handoff fixture; explicitly simulated and never registered as runtime evidence. */
export async function executeCommandMock(input: unknown, fixture: CommandMockFixture = {}, signal?: AbortSignal) {
  const plan = CommandContractSchema.parse(input);
  if (fixture.delayMs !== undefined && (!Number.isInteger(fixture.delayMs) || fixture.delayMs < 0 || fixture.delayMs > 1000)) throw Error('Invalid fixture delay.');
  if (fixture.failGoalId && !plan.goals.some(goal => goal.id === fixture.failGoalId)) throw Error('Fixture refers to a missing goal.');
  const results: { goalId: string; status: 'SIMULATED_SUCCESS' | 'SIMULATED_FAILURE'; verified: false }[] = [];
  for (const goal of plan.goals) {
    signal?.throwIfAborted();
    if (fixture.delayMs) await new Promise<void>((resolve, reject) => {
      const abort = () => { clearTimeout(timer); reject(signal?.reason ?? Error('Aborted')); };
      const timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve(); }, fixture.delayMs);
      signal?.addEventListener('abort', abort, { once: true });
      if (signal?.aborted) { signal.removeEventListener('abort', abort); abort(); }
    });
    signal?.throwIfAborted();
    results.push({ goalId: goal.id, status: goal.id === fixture.failGoalId ? 'SIMULATED_FAILURE' : 'SIMULATED_SUCCESS', verified: false });
    if (goal.id === fixture.failGoalId) break;
  }
  return { simulated: true as const, deviceEffects: false as const, results };
}
