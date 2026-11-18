import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { assertUnifiedSource } from '../android/unified-agent/capability-router';
import { requireDemoCapabilities } from '../android/unified-agent/demo-catalog';
import { compileOutcomes } from '../android/agent/goal-compiler';
import { OutcomeKind } from '../android/agent/outcome-spec';
import { canonicalReadWorkflow, naturalSearchCandidate, type SourceInterpretation } from '../android/agent/source-recovery';
import { commandContract, commandDiagnostic, validateAllowedCommandContract } from './command-contract';

export const AiCommandRequestSchema = z.object({
  source: z.string().trim().min(1).max(2000).transform(value => value.normalize('NFC')),
  allowedCapabilities: z.array(z.enum([...OutcomeKind.options, 'VERIFY_PLAYBACK'])).min(1).max(24),
}).strict();
export interface CommandInterpreterDependencies {
  // Injected structured reasoning; no ADB, Appium, queue or database dependency.
  interpretSource?(source: string, signal?: AbortSignal): Promise<SourceInterpretation>;
}
/** Independent interpreter handoff, deliberately without a device authorization. */
export async function interpretAiCommand(input: unknown, dependencies: CommandInterpreterDependencies = {}, signal?: AbortSignal) {
  const request = AiCommandRequestSchema.parse(input);
  signal?.throwIfAborted();
  let source = request.source;
  let interpretation: SourceInterpretation | undefined;
  try {
    assertUnifiedSource(source);
    let needsInterpretation = Boolean(naturalSearchCandidate(source));
    try { requireDemoCapabilities(source); }
    catch (error) {
      if (error instanceof Error && /CAPABILITY_DISABLED/.test(error.message)) throw error;
      needsInterpretation = true;
    }
    if (needsInterpretation && dependencies.interpretSource) {
      interpretation = await dependencies.interpretSource(source, signal);
      const expected = naturalSearchCandidate(source)?.canonical ?? canonicalReadWorkflow(source, interpretation.decomposition);
      if (interpretation.original !== source || interpretation.source !== expected) throw Error('INTERPRETATION_BINDING_CHANGED');
      source = expected;
    }
    signal?.throwIfAborted();
    const capabilities = requireDemoCapabilities(source);
    const graph = compileOutcomes(source, 'INTERPRETER_ONLY', randomUUID());
    if (graph.coverage !== 'COMPLETE') throw Error(graph.coverage);
    const contract = validateAllowedCommandContract(commandContract(graph), request.allowedCapabilities);
    return { status: 'READY_FOR_DEVICE_PREPARATION' as const, original: request.source, source, contract,
      warnings: capabilities.filter(row => row.status === 'EXPERIMENTAL').map(row => row.message),
      confirmationRequired: Boolean(interpretation) || contract.goals.some(goal => goal.confirmationRequired),
      metrics: interpretation?.metrics, executionAuthorized: false as const };
  } catch (error) {
    signal?.throwIfAborted();
    const reason = error instanceof Error ? error.message : 'Command cannot be interpreted.';
    const code = /HARD_DENY|DENY|phá hủy/.test(reason) ? 'HARD_DENY' : /CAPABILITY_DISABLED/.test(reason) ? 'CAPABILITY_DISABLED' : /CLARIFICATION/.test(reason) ? 'NEEDS_CLARIFICATION' : 'UNSUPPORTED_OUTCOME';
    return { status: 'BLOCKED' as const, diagnostic: commandDiagnostic(request.source, code), reason, executionAuthorized: false as const };
  }
}
