import { CommandWorkflowSchema, SavedCommandWorkflowsSchema, compileSavedWorkflow, workflowParameterNames, type CommandWorkflow } from './workflow-templates';
import { z } from 'zod';

/** Persistence port for the orchestrator. No driver, queue or database imports. */
export interface CommandWorkflowRepository {
  list(): Promise<CommandWorkflow[]>;
  get(id: string): Promise<CommandWorkflow | undefined>;
  save(workflow: CommandWorkflow): Promise<void>;
  remove(id: string): Promise<boolean>;
}
export function validatedWorkflow(input: unknown): CommandWorkflow {
  const workflow = CommandWorkflowSchema.parse(input);
  compileSavedWorkflow(workflow, Object.fromEntries(workflowParameterNames(workflow.sourceTemplate).map(name => [name, 'validation'])));
  return workflow;
}
/** Independent mock implementation required by the assignment. */
export class MemoryCommandWorkflowRepository implements CommandWorkflowRepository {
  private rows = new Map<string, CommandWorkflow>();
  constructor(seed: unknown = []) { for (const row of SavedCommandWorkflowsSchema.parse(seed)) { if (this.rows.has(row.id)) throw Error('Duplicate workflow ID.'); this.rows.set(row.id, validatedWorkflow(row)); } }
  async list() { return structuredClone([...this.rows.values()]); }
  async get(id: string) { const row = this.rows.get(id); return row ? structuredClone(row) : undefined; }
  async save(input: CommandWorkflow) { const row = validatedWorkflow(input); if (!this.rows.has(row.id) && this.rows.size >= 30) throw Error('Workflow repository limit reached.'); this.rows.set(row.id, structuredClone(row)); }
  async remove(id: string) { return this.rows.delete(id); }
}
export async function compileRepositoryWorkflow(repository: CommandWorkflowRepository, id: string, parameters: unknown) {
  const row = await repository.get(id);
  if (!row) throw Error('Workflow not found.');
  return { workflowId: row.id, source: compileSavedWorkflow(row, parameters) };
}

export const WorkflowDispatchRequestSchema = z.object({
  workflowId: z.string().uuid(), parameters: z.record(z.string().max(32), z.string().max(500)),
  target: z.discriminatedUnion('kind', [z.object({ kind: z.literal('ALL') }).strict(),
    z.object({ kind: z.literal('GROUP'), groupId: z.string().min(1).max(128) }).strict(),
    z.object({ kind: z.literal('DEVICES'), deviceIds: z.array(z.string().min(1).max(128)).min(1).max(100) }).strict()]),
  scheduleRef: z.string().min(1).max(128).optional(),
}).strict();
/** Backend resolves groups/schedules and independently prepares each device. */
export async function compileWorkflowDispatch(repository: CommandWorkflowRepository, input: unknown) {
  const request = WorkflowDispatchRequestSchema.parse(input);
  if (request.target.kind === 'DEVICES' && new Set(request.target.deviceIds).size !== request.target.deviceIds.length) throw Error('Duplicate target device.');
  return { ...await compileRepositoryWorkflow(repository, request.workflowId, request.parameters), target: request.target, scheduleRef: request.scheduleRef, requiresPerDevicePreparation: true as const };
}
