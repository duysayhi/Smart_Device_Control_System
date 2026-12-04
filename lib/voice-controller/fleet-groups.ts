// Group planning for large fleets.
//
// Devices that look the same to the planner — same platform and model, same foreground app and
// the same visible labels — would get the same plan, so the LLM plans once per group, for one
// representative, and the plan is applied to every member. Each member is then checked on its own
// (apps it is asked to open must be installed on it); a member that fails the check is split off
// and planned separately. At run time every step is still verified per device by the executor, so
// a device whose screen drifts mid-run stops on its own without holding up the rest.
//
// Plan cost: one LLM call for all groups (+ one more only if some members diverge), instead of
// prompting with every device's screen at once, which stops fitting the model's context and
// timeout beyond a few dozen phones.
import { actionsFor } from './executor.ts';
import { planFleetGoal, type AndroidInventories, type ConversationTurn, type ScreensByDevice } from './fleet-planner.ts';
import { VoiceParseError, type Device } from './types.ts';
import type { LlmClient } from './voice-intent-parser.ts';

type Target = Pick<Device, 'id' | 'platform'> & { name?: string };
type Intent = Awaited<ReturnType<typeof planFleetGoal>>;

export type FleetGroup = { key: string; representative: Target; members: Target[] };
export type GroupPlanStats = {
  devices: number;
  groups: number;
  /** Planner (LLM) calls actually made for this command. */
  llmCalls: number;
  /** Members whose group plan did not fit (e.g. app not installed) and were planned on their own. */
  divergent: string[];
  /** Diverged members that could not be planned either; the rest of the fleet still runs. */
  skipped: { ids: string[]; reason: string } | null;
  groupSizes: number[];
};

const labelSignature = (labels: readonly string[]) =>
  [...new Set(labels.map(label => label.trim().toLowerCase()).filter(Boolean))].sort().slice(0, 40).join('|');

/** Same key ⇒ the planner would see the same thing on both devices. Unreadable screens never group. */
export function deviceGroupKey(device: Target, screens: ScreensByDevice | undefined): string {
  const screen = screens?.[device.id];
  if (!screen) return `solo:${device.id}`;
  return [device.platform, (device.name ?? '').trim().toLowerCase(), screen.foreground_app, labelSignature(screen.visible_labels)].join('#');
}

export function groupDevices(targets: readonly Target[], screens: ScreensByDevice | undefined): FleetGroup[] {
  const groups = new Map<string, FleetGroup>();
  for (const device of targets) {
    const key = deviceGroupKey(device, screens);
    const group = groups.get(key);
    if (group) group.members.push(device);
    else groups.set(key, { key, representative: device, members: [device] });
  }
  return [...groups.values()];
}

const subset = <T>(record: Readonly<Record<string, T>> | undefined, ids: Set<string>) =>
  record && Object.fromEntries(Object.entries(record).filter(([id]) => ids.has(id)));

/** Opening an app that a member does not have is the divergence a shared plan cannot paper over. */
function fitsMember(steps: ReturnType<typeof actionsFor>, member: Target, inventories: AndroidInventories) {
  if (member.platform !== 'ANDROID') return true;
  const installed = new Set((inventories.get(member.id) ?? []).map(app => app.packageName));
  return steps.every(action =>
    action.action_type !== 'OPEN_APP' || !action.params.android_package || installed.has(action.params.android_package));
}

const planKey = (steps: ReturnType<typeof actionsFor>) => JSON.stringify(steps.map(({ step: _step, ...rest }) => rest));

/** Rewrites a plan as explicit per-device step lists, so plans for different groups can be merged. */
function explicitOverrides(intent: Intent, devices: readonly Target[]) {
  const byPlan = new Map<string, { ids: string[]; actions: ReturnType<typeof actionsFor> }>();
  for (const device of devices) {
    const actions = actionsFor(intent, device);
    const key = planKey(actions);
    const entry = byPlan.get(key) ?? { ids: [], actions };
    entry.ids.push(device.id);
    byPlan.set(key, entry);
  }
  return [...byPlan.values()].map(({ ids, actions }) => ({ target_ids: ids, actions }));
}

export async function planFleetGoalGrouped(
  model: LlmClient,
  goal: string,
  targets: readonly Target[],
  inventories: AndroidInventories,
  signal?: AbortSignal,
  history?: readonly ConversationTurn[],
  screens?: ScreensByDevice,
  appMemory?: Record<string, string>,
): Promise<{ intent: Intent; planning: GroupPlanStats }> {
  const groups = groupDevices(targets, screens);
  const stats: GroupPlanStats = { devices: targets.length, groups: groups.length, llmCalls: 0, divergent: [], skipped: null, groupSizes: groups.map(g => g.members.length) };

  // Nothing to share: plan exactly as before.
  if (groups.length === targets.length) {
    stats.llmCalls = 1;
    return { intent: await planFleetGoal(model, goal, targets, inventories, signal, history, screens, appMemory), planning: stats };
  }

  const representatives = groups.map(group => group.representative);
  const repIds = new Set(representatives.map(device => device.id));
  const repInventories = new Map([...inventories].filter(([id]) => repIds.has(id)));
  stats.llmCalls++;
  const repIntent = await planFleetGoal(model, goal, representatives, repInventories, signal, history, subset(screens, repIds), appMemory);
  const planned = new Set(repIntent.target_ids.map(id => id.toLowerCase()));

  // Members inherit their representative's steps; members the plan does not fit are re-planned.
  const byPlan = new Map<string, { target_ids: string[]; actions: ReturnType<typeof actionsFor> }>();
  const divergent: Target[] = [];
  for (const group of groups) {
    if (!planned.has(group.representative.id)) continue;
    const steps = actionsFor(repIntent, group.representative);
    for (const member of group.members) {
      if (member !== group.representative && !fitsMember(steps, member, inventories)) { divergent.push(member); continue; }
      const key = planKey(steps);
      const entry = byPlan.get(key) ?? { target_ids: [], actions: steps };
      entry.target_ids.push(member.id);
      byPlan.set(key, entry);
    }
  }
  const overrides = [...byPlan.values()];

  let needConfirmation = repIntent.need_confirmation;
  if (divergent.length) {
    stats.llmCalls++;
    stats.divergent = divergent.map(device => device.id);
    const ids = new Set(stats.divergent);
    try {
      const extra = await planFleetGoal(model, goal, divergent, new Map([...inventories].filter(([id]) => ids.has(id))),
        signal, history, subset(screens, ids), appMemory);
      overrides.push(...explicitOverrides(extra, divergent.filter(device => extra.target_ids.includes(device.id))));
      needConfirmation ||= extra.need_confirmation;
    } catch (error) {
      // One odd phone must not cancel the command for the whole fleet.
      if (!(error instanceof VoiceParseError) || !overrides.length) throw error;
      stats.skipped = { ids: stats.divergent, reason: error.message };
    }
  }

  const targetIds = overrides.flatMap(override => override.target_ids);
  const intent = { ...repIntent, actions: [], device_overrides: overrides, target_ids: targetIds, need_confirmation: needConfirmation } as Intent;
  return { intent, planning: stats };
}
