import { z } from 'zod';

export const ControlRun = z.object({
  caseId: z.string().min(1), platform: z.enum(['android', 'ios']), device: z.string().min(1), osVersion: z.string().min(1),
  provenance: z.enum(['device-run', 'simulation']), audioEvidenceId: z.string().min(1), resultEvidenceId: z.string().min(1),
  transcriptCorrect: z.boolean(), planCorrect: z.boolean(), outcomeVerified: z.boolean(), manualAssistance: z.boolean(), latencyMs: z.number().nonnegative(),
}).strict();
export function qualityReport(input: unknown[]) {
  const runs = input.map(value => ControlRun.parse(value));
  const keys = runs.map(run => `${run.platform}:${run.caseId}`);
  if (new Set(keys).size !== keys.length) throw new Error('Duplicate cases cannot inflate quality results.');
  return (['android', 'ios'] as const).map(platform => {
    const rows = runs.filter(run => run.platform === platform), n = rows.length;
    const successes = rows.filter(run => run.transcriptCorrect && run.planCorrect && run.outcomeVerified && !run.manualAssistance).length;
    const rate = n ? successes / n : null;
    const z95 = 1.96, z2 = z95 * z95;
    const lower = n && rate !== null ? (rate + z2 / (2 * n) - z95 * Math.sqrt((rate * (1 - rate) + z2 / (4 * n)) / n)) / (1 + z2 / n) : null;
    return { platform, cases: n, successes, rate, wilson95LowerBound: lower,
      status: !n ? 'NO_EVIDENCE' : rows.some(run => run.provenance !== 'device-run') ? 'SIMULATION_ONLY' : n < 200 ? 'INSUFFICIENT_SAMPLE' :
        lower !== null && lower >= 0.95 ? 'PASS' : 'BELOW_TARGET' };
  });
}
