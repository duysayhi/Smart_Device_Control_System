import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import type { Action, Device, DeviceObservation, DriverContext, ObservationKind, PlatformDriver } from './types.ts';

const xmlEntities: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };
function attributes(node: string) {
  return Object.fromEntries(Array.from(node.matchAll(/([\w-]+)="([^"]*)"/g), ([, name, value]) =>
    [name, value.replace(/&(amp|quot|apos|lt|gt);/g, (_, entity) => xmlEntities[entity])]));
}

export function readScreenTree(xml: string, platform: Device['platform']): DeviceObservation {
  const ios = platform === 'IOS';
  const nodes: string[] = [];
  const labels = new Set<string>();
  const fields: { text: string; field: string }[] = [];
  let keyboard = false;
  for (const [node, tag] of xml.matchAll(/<(node|XCUIElementType\w+)\b[^>]*>/g)) {
    const a = attributes(node);
    if (a.visible === 'false' || (!ios && a.package === 'com.android.systemui') || tag === 'XCUIElementTypeStatusBar') continue;
    if (a.package === 'com.android.adbkeyboard' || /inputmethod|keyboard|gboard/.test(a.package ?? '') || tag === 'XCUIElementTypeKeyboard') keyboard = true;
    const role = ios ? tag : a.class;
    const editable = /EditText|TextField|TextView$|SecureTextField|SearchField/.test(role ?? '') &&
      (ios || /EditText/.test(role ?? ''));
    const secure = a.password === 'true' || tag === 'XCUIElementTypeSecureTextField';
    const label = (ios ? a.label || a.name : a['content-desc'] || a.text)?.trim() ?? '';
    const actionable = ios ? /Button|Switch|Tab|Link|Cell/.test(tag) : a.clickable === 'true' || a.checkable === 'true';
    if (actionable && !editable && !secure && label && a.enabled !== 'false') labels.add(label.slice(0, 80));
    const position = ios ? [a.x, a.y, a.width, a.height].join(',') : a.bounds;
    const id = ios ? a.name : a['resource-id'];
    if (a.focused === 'true' && editable && !secure) {
      fields.push({ text: ios ? a.value ?? '' : a.text ?? '', field: [role, id || position].join('|') });
    }
    // Match interactive structure and state. Leave clocks, mutable field values and passive text out.
    if (actionable || editable || a.scrollable === 'true' || /ScrollView|CollectionView|Table/.test(tag)) {
      nodes.push(JSON.stringify([role, editable ? '' : id, actionable && !editable && !secure ? label : '',
        position, a.enabled, a.checked, a.selected, tag === 'XCUIElementTypeSwitch' ? a.value : '', editable ? a.focused : '']));
    }
  }
  if (!nodes.length) return { labels: [] };
  const focused = fields.length === 1 ? fields[0] : undefined;
  return {
    screen: createHash('sha256').update(JSON.stringify([keyboard, nodes])).digest('hex'),
    labels: [...labels].slice(0, 18),
    ...(focused ? { focusedText: focused.text, focusedField: focused.field } : {}),
  };
}

export function foregroundAndroid(output: string) {
  const entries = output.split(/\r?\n/);
  const focused = entries.find(line => /mCurrentFocus\b/.test(line)) ?? entries.find(line => /mFocusedApp\b/.test(line));
  return focused ? /([\w.]+)\/[\w.$]+/.exec(focused)?.[1] : undefined;
}

function textWasInserted(before: string, after: string, text: string) {
  if (!text || after.length !== before.length + text.length) return false;
  for (let start = after.indexOf(text); start !== -1; start = after.indexOf(text, start + 1)) {
    if (after.slice(0, start) + after.slice(start + text.length) === before) return true;
  }
  return false;
}

export async function runVerifiedStep(driver: PlatformDriver, device: Device, action: Action, ctx: DriverContext) {
  const observe = driver.observe?.bind(driver, device);
  if (!observe) throw new Error('Thiết bị chưa hỗ trợ đọc trạng thái.');
  const quiet = { ...ctx, log: () => {} };
  const read = async (kind: ObservationKind) => {
    ctx.signal.throwIfAborted();
    return observe(kind, quiet);
  };
  const confirm = async (kind: ObservationKind, matches: (state: DeviceObservation) => boolean, message: string) => {
    for (const pause of [200, 400, 700]) {
      await delay(pause, undefined, { signal: ctx.signal });
      try {
        if (matches(await read(kind))) return;
      } catch {
        ctx.signal.throwIfAborted();
      }
    }
    throw new Error(message);
  };

  if (action.action_type === 'CUSTOM_CMD' || action.action_type === 'STOP_ALL') {
    throw new Error('Bước này chưa có cách xác minh an toàn.');
  }
  if (action.action_type === 'OPEN_APP') {
    const expected = device.platform === 'IOS' ? action.params.ios_bundle_id : action.params.android_package;
    if (!expected) throw new Error('Kế hoạch thiếu mã ứng dụng.');
    if ((await read('app')).app !== expected) {
      await driver.run(device, action, quiet);
      await confirm('app', state => state.app === expected, 'Ứng dụng yêu cầu chưa xuất hiện ở tiền cảnh.');
    }
    return 'Ứng dụng yêu cầu đang ở tiền cảnh.';
  }
  if (action.action_type === 'SYSTEM_NAV') {
    const nav = action.params.nav;
    if (nav === 'VOLUME_UP' || nav === 'VOLUME_DOWN') throw new Error('Agent chưa đọc được mức âm lượng để xác minh bước này.');
    if (nav === 'HOME' || nav === 'LOCK' || nav === 'UNLOCK') {
      const kind = nav === 'HOME' ? 'home' : 'lock';
      const matches = (state: DeviceObservation) => nav === 'HOME' ? state.home === true : state.locked === (nav === 'LOCK');
      const before = await read(kind);
      if (kind === 'home' ? before.home === undefined : before.locked === undefined) {
        throw new Error('Thiết bị chưa cung cấp trạng thái màn hình chính hoặc khóa.');
      }
      if (!matches(before)) {
        await driver.run(device, action, quiet);
        await confirm(kind, matches, 'Thiết bị chưa đạt trạng thái yêu cầu.');
      }
      return nav === 'HOME' ? 'Đã thấy màn hình chính.' : 'Thiết bị báo đúng trạng thái khóa yêu cầu.';
    }
  }

  const before = await read('screen');
  if (!before.screen) throw new Error('Chưa đọc được bố cục màn hình trước thao tác.');
  const changed = (start: DeviceObservation) => (state: DeviceObservation) =>
    !!(state.screen && start.screen && state.screen !== start.screen) || !!(state.app && start.app && state.app !== start.app);
  if (action.action_type === 'INPUT_TEXT') {
    if (before.focusedText === undefined || !before.focusedField) throw new Error('Chưa xác định được ô nhập liệu đang có con trỏ.');
    let typed: DeviceObservation = before;
    if (action.params.text) {
      await driver.run(device, { ...action, params: { ...action.params, press_enter: false } }, quiet);
      await confirm('screen', state => {
        typed = state;
        return state.focusedField === before.focusedField && state.focusedText !== undefined &&
          textWasInserted(before.focusedText!, state.focusedText, action.params.text);
      }, 'Không đọc lại được đúng nội dung trong ô nhập liệu.');
    }
    if (action.params.press_enter) {
      await driver.run(device, { ...action, params: { text: '', press_enter: true } }, quiet);
      await confirm('screen', changed(typed), 'Đã gửi phím Enter nhưng chưa quan sát được phản hồi màn hình.');
      return 'Đã đọc lại nội dung trong ô nhập và quan sát phản hồi sau Enter.';
    }
    return 'Đã đọc lại nội dung trong ô nhập.';
  }

  await driver.run(device, action, quiet);
  await confirm('screen', changed(before), 'Chưa quan sát được thay đổi sau thao tác. Kiểm tra màn hình máy trước khi gửi lại.');
  return 'Đã quan sát thay đổi ứng dụng hoặc bố cục màn hình.';
}
