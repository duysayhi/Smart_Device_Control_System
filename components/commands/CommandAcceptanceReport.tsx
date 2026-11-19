'use client';
import { useState } from 'react';
import type { ExecutionView } from '@/lib/android/unified-agent/contracts';

/** Manual acceptance only; this component never starts a device operation. */
export function CommandAcceptanceReport({ executions }: { executions: ExecutionView[] }) {
  const [verdicts, setVerdicts] = useState<Record<string, 'PASS' | 'FAIL'>>({});
  const assessed = executions.filter(e => verdicts[e.id]), passed = assessed.filter(e => verdicts[e.id] === 'PASS').length;
  function download() {
    const rows = executions.map(e => {
      const progress = e.task?.latest, analysis = e.plan.analysisMetrics, interpretation = e.plan.interpretationMetrics;
      return { id: e.id, original: e.plan.clarifiedFrom ?? e.plan.source, canonical: e.plan.source,
        contract: e.plan.commandContract, plannerMode: e.plan.plannerMode ?? 'AUTO',
        interpreterVerdict: verdicts[e.id] ?? 'NOT_ASSESSED', executionStatus: e.status, reason: e.reason,
        completion: progress?.v2?.completion, finishedAt: e.finishedAt,
        modelCalls: { interpretation: interpretation?.counters.reasoning ?? 0, preparation: analysis?.counters.reasoning ?? 0, execution: progress?.counters?.reasoning ?? 0 },
        modelMeasurements: [...(interpretation?.reasoningMeasurements ?? []), ...(analysis?.reasoningMeasurements ?? []), ...(progress?.reasoningMeasurements ?? [])],
        uiDecisions: progress?.adaptiveDecisions ?? [], assistanceEvents: progress?.assistanceEvents ?? [], counters: progress?.counters, timings: progress?.timings,
      };
    });
    const content = { version: 1, exportedAt: new Date().toISOString(),
      interpretation: { assessed: assessed.length, passed, accuracy: assessed.length ? passed / assessed.length : null },
      android: { finished: executions.filter(e => e.finishedAt).length, completed: executions.filter(e => e.status === 'COMPLETED').length }, rows };
    const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = `hduy-acceptance-${Date.now()}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <details className="rounded-lg border p-3 space-y-2"><summary className="cursor-pointer">Ghi nhận nghiệm thu / xuất báo cáo</summary>
    <p>Đánh giá xem kế hoạch có hiểu đúng và đủ câu gốc. Kết quả chạy trên điện thoại được thống kê riêng.</p>
    {executions.map(e => <label className="block" key={e.id}>{e.plan.clarifiedFrom ?? e.plan.source}
      <select className="ml-2 rounded border p-1" value={verdicts[e.id] ?? ''} onChange={event => {
        const value = event.target.value;
        setVerdicts(old => { const next = { ...old }; if (value === 'PASS' || value === 'FAIL') next[e.id] = value; else delete next[e.id]; return next; });
      }}><option value="">Chưa đánh giá</option><option value="PASS">Hiểu đúng và đủ</option><option value="FAIL">Hiểu sai hoặc thiếu</option></select>
    </label>)}
    <p>Diễn giải: {passed}/{assessed.length} đã đánh giá{assessed.length ? ` (${Math.round(passed / assessed.length * 100)}%)` : ''}. Không tự coi tác vụ COMPLETED là model hiểu đúng.</p>
    <button type="button" disabled={!executions.length} onClick={download} className="rounded border px-3 py-2">Xuất JSON kết quả trong phiên này</button>
  </details>;
}
