'use client';
import { useEffect, useState } from 'react';
import { compileCommandWorkflow, compileSavedWorkflow, workflowTemplates, workflowParameterNames, SavedCommandWorkflowsSchema, CommandWorkflowSchema, type CommandWorkflow } from '@/lib/commands/workflow-templates';
import { validatedWorkflow } from '@/lib/commands/workflow-repository';

const storageKey = 'phone-commander.command-workflows.v1';

export function WorkflowCommandPicker({ disabled, onApply }: { disabled: boolean; onApply(source: string): void }) {
  const [templateId, setTemplateId] = useState<string>(workflowTemplates[0].id);
  const [query, setQuery] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<CommandWorkflow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState('');
  const [sourceTemplate, setSourceTemplate] = useState('Mở YouTube và tìm "{{query}}"');
  useEffect(() => {
    let active = true;
    // Read browser persistence after hydration without changing the SSR markup.
    void Promise.resolve().then(() => {
    if (!active) return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const value = SavedCommandWorkflowsSchema.parse(JSON.parse(raw)).map(validatedWorkflow);
        if (new Set(value.map(row => row.id)).size !== value.length) throw Error('Duplicate workflow');
        setSaved(value);
      }
      setLoaded(true);
    } catch { setError('Không đọc được thư viện workflow trên trình duyệt. Dữ liệu cũ được giữ nguyên.'); }
    });
    return () => { active = false; };
  }, []);
  const template = workflowTemplates.find(row => row.id === templateId);
  const custom = saved.find(row => row.id === templateId);
  const needsQuery = Boolean(template && 'app' in template);
  let parameterNames: string[] = [];
  try { if (custom) parameterNames = workflowParameterNames(custom.sourceTemplate); } catch { /* Invalid stored syntax is reported on compilation. */ }
  function persist(next: CommandWorkflow[]) {
    if (!loaded) throw Error('Thư viện chưa sẵn sàng để lưu.');
    const valid = SavedCommandWorkflowsSchema.parse(next).map(validatedWorkflow);
    localStorage.setItem(storageKey, JSON.stringify(valid));
    setSaved(valid);
  }
  return <fieldset disabled={disabled} className="space-y-2 rounded-lg border border-slate-200 p-3">
    <legend className="px-1 font-semibold">Lệnh nhanh / Workflow</legend>
    <label className="block">Chọn lệnh
      <select value={templateId} onChange={event => {
        setTemplateId(event.target.value); setError(''); setValues({});
        const item = saved.find(row => row.id === event.target.value);
        if (item) { setName(item.name); setSourceTemplate(item.sourceTemplate); }
        else { setName(''); setSourceTemplate('Mở YouTube và tìm "{{query}}"'); }
      }} className="mt-1 w-full rounded border p-2">
        {workflowTemplates.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
        {saved.map(row => <option key={row.id} value={row.id}>{row.name} (đã lưu)</option>)}
      </select>
    </label>
    {needsQuery && <label className="block">Từ khóa
      <input value={query} maxLength={500} onChange={event => setQuery(event.target.value)} className="mt-1 w-full rounded border p-2" />
    </label>}
    {parameterNames.map(parameter => <label className="block" key={parameter}>Biến {parameter}
      <input value={values[parameter] ?? ''} maxLength={500} onChange={event => setValues(old => ({ ...old, [parameter]: event.target.value }))} className="mt-1 w-full rounded border p-2" />
    </label>)}
    <button type="button" className="rounded border px-3 py-2" onClick={() => {
      try {
        const parameters = needsQuery ? { query } : {};
        const source = custom ? compileSavedWorkflow(custom, Object.fromEntries(parameterNames.map(name => [name, values[name] ?? '']))) : compileCommandWorkflow({ templateId, parameters });
        setError(''); onApply(source);
      } catch (failure) { setError(failure instanceof Error ? failure.message : 'Workflow không hợp lệ.'); }
    }}>Đưa vào ô lệnh</button>
    <p className="text-slate-500">Kiểm tra câu lệnh bên dưới, bấm Phân tích rồi Thực thi.</p>
    <details className="space-y-2">
      <summary className="cursor-pointer">Tạo / sửa workflow</summary>
      <label className="block">Tên workflow<input value={name} maxLength={100} onChange={event => setName(event.target.value)} className="mt-1 w-full rounded border p-2" /></label>
      <label className="block">Câu lệnh mẫu<textarea rows={3} value={sourceTemplate} maxLength={2000} onChange={event => setSourceTemplate(event.target.value)} className="mt-1 w-full rounded border p-2" /></label>
      <p className="text-slate-500">Dùng biến trong ngoặc kép: &quot;{'{{query}}'}&quot;, &quot;{'{{title}}'}&quot;, &quot;{'{{body}}'}&quot;. Mỗi workflow có tối đa 8 biến, vẫn qua kiểm tra capability khi Phân tích. Lưu trên trình duyệt này.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!loaded} className="rounded border px-3 py-2" onClick={() => {
          try {
            const item = CommandWorkflowSchema.parse({ version: 1, id: custom?.id ?? crypto.randomUUID(), name, sourceTemplate });
            compileSavedWorkflow(item, Object.fromEntries(workflowParameterNames(item.sourceTemplate).map(name => [name, 'workflow preview'])));
            persist([...saved.filter(row => row.id !== item.id), item]); setTemplateId(item.id); setError('');
          } catch { setError('Không lưu được. Kiểm tra tên, biến đứng riêng trong ngoặc kép, giới hạn 30 workflow và dung lượng trình duyệt.'); }
        }}>{custom ? 'Cập nhật workflow đang chọn' : 'Lưu workflow mới'}</button>
        {custom && <>
          <button type="button" className="rounded border px-3 py-2" onClick={() => { setName(custom.name); setSourceTemplate(custom.sourceTemplate); }}>Nạp để sửa</button>
          <button type="button" className="rounded border px-3 py-2" onClick={() => {
            if (!window.confirm(`Xóa workflow "${custom.name}" trên trình duyệt này?`)) return;
            try { persist(saved.filter(row => row.id !== custom.id)); setTemplateId(workflowTemplates[0].id); setError(''); }
            catch { setError('Không xóa được workflow đã lưu.'); }
          }}>Xóa workflow</button>
        </>}
      </div>
    </details>
    {error && <p role="alert" className="text-rose-700">{error}</p>}
  </fieldset>;
}
