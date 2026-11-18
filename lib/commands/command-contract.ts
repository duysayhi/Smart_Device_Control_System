import { z } from 'zod';
import { OutcomeKind, understandOutcomes, type OutcomeSpecV2 } from '../android/agent/outcome-spec';
import type { GoalGraphV2 } from '../android/agent/goal-graph';
import { capabilityRegistry } from '../android/agent/capability-registry';

// Semantic handoff used by the active V2 route. It is a preview/DTO, not an
// execution grant; only the retained Worker plan can authorize dispatch.
export const CommandContractSchema = z.object({
  version: z.literal(2), source: z.string().min(1).max(2000),
  goals: z.array(z.object({ id: z.string().min(1).max(100), kind: z.enum([...OutcomeKind.options, 'VERIFY_PLAYBACK']), source: z.string().min(1).max(2000), app: z.string().max(150).optional(), value: z.string().max(1000),
    dependencies: z.array(z.string()).max(24), effect: z.enum(['READ', 'LOCAL_WRITE', 'SENSITIVE', 'UNKNOWN']),
    confirmationRequired: z.boolean(), requiredEvidence: z.array(z.string()),
    timeoutMs: z.number().int().positive().max(300000), retryPolicy: z.literal('REGROUND_ONLY_IF_NOT_SENT'),
  }).strict()).min(1).max(24),
}).strict().superRefine((plan, context) => {
  const preceding = new Set<string>();
  for (const goal of plan.goals) {
    if (preceding.has(goal.id) || new Set(goal.dependencies).size !== goal.dependencies.length || goal.dependencies.some(id => !preceding.has(id))) context.addIssue({ code: 'custom', message: 'Goal IDs and dependencies must form a unique ordered graph.' });
    if (goal.effect !== 'READ' && !goal.confirmationRequired) context.addIssue({ code: 'custom', message: 'Mutation/unknown goals require confirmation metadata.' });
    preceding.add(goal.id);
  }
});
export type CommandContract = z.infer<typeof CommandContractSchema>;
export function validateAllowedCommandContract(input: unknown, allowedCapabilities: readonly string[]): CommandContract {
  const result = CommandContractSchema.parse(input), allowed = new Set(allowedCapabilities);
  if (result.goals.some(goal => !allowed.has(goal.kind) || goal.kind === 'UNKNOWN' || !goal.requiredEvidence.length)) throw Error('UNSUPPORTED_CAPABILITY_OR_VERIFIER');
  return result;
}
export function commandContract(graph: GoalGraphV2): CommandContract {
  return validateAllowedCommandContract({ version: 2, source: graph.original.request, goals: graph.nodes.map(n => ({
    id: n.id, kind: n.capability, source: n.outcome.span.text, app: n.app, value: n.outcome.value, dependencies: n.dependencies,
    effect: n.outcome.effect, confirmationRequired: n.outcome.effect !== 'READ', requiredEvidence: n.predicates,
    timeoutMs: n.capability === 'SEARCH' ? 120000 : 60000, retryPolicy: 'REGROUND_ONLY_IF_NOT_SENT',
  })) }, [...Object.entries(capabilityRegistry).filter(([, capability]) => capability.executable).map(([name]) => name), 'VERIFY_PLAYBACK']);
}

export interface CommandDiagnostic {
  source: string; understood: boolean; executable: false; code: string;
  goals: { kind: string; source: string; value: string }[];
  missing: string[]; question?: string;
}
export function commandDiagnostic(source: string, code: string): CommandDiagnostic {
  let spec: OutcomeSpecV2 | undefined;
  try { spec = understandOutcomes(source); } catch { /* A malformed source must never yield executable steps. */ }
  const goals = spec?.outcomes.map(o => ({ kind: o.kind, source: o.span.text, value: o.value })) ?? [];
  const record = goals.some(o => o.kind === 'CREATE_RECORD');
  return { source, code, executable: false, understood: Boolean(goals.length && spec!.outcomes.every(o => o.kind !== 'UNKNOWN' && !o.ambiguity.length)), goals,
    missing: code === 'HARD_DENY' ? ['Yêu cầu nằm ngoài phạm vi an toàn; không lập kế hoạch hoặc gửi thao tác.'] : record ? ['CREATE_RECORD đang bị tắt trong catalog runtime.', 'Cần adapter form và verifier lưu/đọc lại của ứng dụng Ghi chú trên thiết bị; model không thay thế được các thành phần này.'] : ['Chưa có đầy đủ capability được cho phép hoặc thông tin để lập kế hoạch thực thi.'],
    ...(/CLARIFICATION/.test(code) ? { question: 'Hãy nêu rõ ứng dụng, từng hành động và đặt nội dung cần nhập/tìm trong dấu ngoặc kép.' } : {}),
  };
}
