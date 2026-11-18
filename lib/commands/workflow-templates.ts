import { z } from 'zod';

// Source generation only: V2 owns capability validation, planning and execution.
export const workflowTemplates = [
  { id: 'youtube-open', label: 'Mở YouTube', command: 'Mở YouTube' },
  { id: 'chrome-open', label: 'Mở Chrome', command: 'Mở Chrome' },
  { id: 'settings-open', label: 'Mở Cài đặt', command: 'Mở Cài đặt' },
  { id: 'battery', label: 'Đọc mức pin', command: 'Đọc pin' },
  { id: 'youtube-search', label: 'Tìm trong YouTube', app: 'YouTube' },
  { id: 'drive-search', label: 'Tìm trong Drive', app: 'Drive' },
] as const;

export const CommandWorkflowSchema = z.object({
  version: z.literal(1),
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(100),
  sourceTemplate: z.string().trim().min(1).max(2000),
}).strict();
export type CommandWorkflow = z.infer<typeof CommandWorkflowSchema>;
export const SavedCommandWorkflowsSchema = z.array(CommandWorkflowSchema).max(30);

export function workflowUsesQuery(source: string): boolean { return source.includes('{{query}}'); }

export function workflowParameterNames(source: string): string[] {
  const slots = [...source.matchAll(/"\{\{([a-z][a-z0-9_]{0,31})\}\}"/g)];
  const remainder = source.replace(/"\{\{([a-z][a-z0-9_]{0,31})\}\}"/g, '');
  if (/\{\{|\}\}/u.test(remainder)) throw Error('Mỗi biến phải đứng riêng trong ngoặc kép, ví dụ "{{query}}".');
  const names = [...new Set(slots.map(slot => slot[1]))];
  if (names.length > 8 || names.some(name => ['constructor', 'prototype', '__proto__'].includes(name))) throw Error('Workflow hỗ trợ tối đa 8 tên biến an toàn.');
  return names;
}

function queryValue(value: unknown): string {
  const result = z.string().min(1).max(500).parse(value).normalize('NFC');
  if (!result.trim() || /["“”\\\u0000-\u001f\u007f]/u.test(result)) throw Error('Từ khóa cần có nội dung, không chứa ngoặc kép, gạch chéo ngược hoặc xuống dòng.');
  return result;
}

/** Compiles a reusable source workflow, never an authorization or device selector. */
export function compileSavedWorkflow(input: unknown, parameters: unknown = {}): string {
  const workflow = CommandWorkflowSchema.parse(input);
  const values = z.record(z.string().regex(/^[a-z][a-z0-9_]{0,31}$/), z.string()).parse(parameters);
  let source = workflow.sourceTemplate.normalize('NFC');
  if (/[\u0000-\u001f\u007f]/u.test(source)) throw Error('Workflow cần nằm trên một dòng.');
  const names = workflowParameterNames(source);
  if (Object.keys(values).some(name => !names.includes(name))) throw Error('Workflow nhận biến không được khai báo trong câu lệnh mẫu.');
  const checked = new Map(names.map(name => {
    if (!Object.hasOwn(values, name)) throw Error(`Thiếu giá trị biến: ${name}`);
    return [name, queryValue(values[name])] as const;
  }));
  // One replacement pass prevents values containing template syntax from being
  // expanded a second time. Parameters remain data in one quoted source slot.
  source = source.replace(/"\{\{([a-z][a-z0-9_]{0,31})\}\}"/g, (_, name: string) => `"${checked.get(name)!}"`);
  if (source.length > 2000) throw Error('Câu lệnh sau biên dịch vượt quá 2000 ký tự.');
  return source;
}

const inputSchema = z.object({
  templateId: z.string().min(1).max(80),
  parameters: z.object({ query: z.string().optional() }).strict().default({}),
}).strict();

export function compileCommandWorkflow(input: unknown): string {
  const { templateId, parameters } = inputSchema.parse(input);
  const template = workflowTemplates.find(row => row.id === templateId);
  if (!template) throw Error('Không tìm thấy workflow.');
  if ('command' in template) {
    if (parameters.query !== undefined) throw Error('Lệnh này không nhận từ khóa.');
    return template.command;
  }
  const query = queryValue(parameters.query);
  // Preserve the value literally and keep it within one quoted source slot.
  // Reject quoting/control syntax instead of allowing it to become instructions.
  if (/["“”\\\u0000-\u001f\u007f]/u.test(query)) throw Error('Từ khóa không được chứa dấu ngoặc kép, dấu gạch chéo ngược hoặc xuống dòng.');
  return `Mở ${template.app} và tìm "${query}"`;
}
