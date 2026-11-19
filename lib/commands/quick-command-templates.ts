import type { ActionPlan } from '@/lib/validators/action-plan.schema';

type QuickCommand = Readonly<{
  phrases: readonly string[];
  plan: ActionPlan;
}>;

function normalizedCommand(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[.!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const openApp = (app: 'youtube' | 'chrome' | 'settings', intent: string): ActionPlan => ({
  intent,
  isSensitive: false,
  actions: [{ type: 'OPEN_APP', app }],
});

const pressKey = (key: 'HOME' | 'BACK' | 'VOLUME_UP' | 'VOLUME_DOWN', intent: string): ActionPlan => ({
  intent,
  isSensitive: false,
  actions: [{ type: 'PRESS_KEY', key }],
});

const commands: readonly QuickCommand[] = [
  { phrases: ['mo youtube', 'mo ung dung youtube'], plan: openApp('youtube', 'open_youtube') },
  { phrases: ['mo chrome', 'mo ung dung chrome'], plan: openApp('chrome', 'open_chrome') },
  { phrases: ['mo cai dat', 'mo settings', 'mo ung dung cai dat'], plan: openApp('settings', 'open_settings') },
  { phrases: ['ve man hinh chinh', 'tro ve man hinh chinh', 'home'], plan: pressKey('HOME', 'go_home') },
  { phrases: ['quay lai', 'tro lai', 'back'], plan: pressKey('BACK', 'go_back') },
  { phrases: ['tang am luong'], plan: pressKey('VOLUME_UP', 'increase_volume') },
  { phrases: ['giam am luong'], plan: pressKey('VOLUME_DOWN', 'decrease_volume') },
];

/**
 * Converts exact, low-risk Vietnamese commands into a deterministic plan.
 * Complex or parameterized commands intentionally return undefined so the
 * structured interpreter can handle them instead of guessing.
 */
export function planQuickCommand(prompt: string): ActionPlan | undefined {
  const phrase = normalizedCommand(prompt);
  const command = commands.find((item) => item.phrases.includes(phrase));
  return command?.plan;
}
