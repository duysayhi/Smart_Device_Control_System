import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { z } from 'zod';
import { AndroidPackageSchema, type Action, type CommandRunner, type Device, type DeviceResult, type PlatformDriver } from './types.ts';
import type { LlmClient } from './voice-intent-parser.ts';

const execFileAsync = promisify(execFile);

export interface ObservedNode {
  index: number;
  text: string;
  desc: string;
  cls: string;
  cx: number;
  cy: number;
  clickable: boolean;
  editable: boolean;
  focused: boolean;
  scrollable: boolean;
}

export interface ScreenObservation {
  foregroundApp: string;
  screenWidth: number;
  screenHeight: number;
  nodes: ObservedNode[];
  screenshot?: { mimeType: string; data: string };
  signature: string;
}

const decodeXml = (value: string) =>
  value.replace(/&(quot|apos|lt|gt|amp|#10|#13);/g, (_, e: string) =>
    ({ quot: '"', apos: "'", lt: '<', gt: '>', amp: '&', '#10': ' ', '#13': ' ' })[e] ?? ' ');

export function parseInteractiveNodes(xml: string, limit = 65): ObservedNode[] {
  const nodes: ObservedNode[] = [];
  const seen = new Set<string>();
  for (const match of xml.matchAll(/<node\b[^>]*>/g)) {
    const attrs = match[0];
    if (/\benabled="false"/.test(attrs)) continue;
    const b = /\bbounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(attrs);
    if (!b) continue;
    const l = +b[1], t = +b[2], r = +b[3], bt = +b[4];
    if (l >= r || t >= bt) continue;
    const text = decodeXml(/\btext="([^"]*)"/.exec(attrs)?.[1] ?? '').trim().slice(0, 90);
    const desc = decodeXml(/\bcontent-desc="([^"]*)"/.exec(attrs)?.[1] ?? '').trim().slice(0, 90);
    const fullCls = /\bclass="([^"]*)"/.exec(attrs)?.[1] ?? '';
    const cls = fullCls.split('.').pop() || fullCls;
    const clickable = /\bclickable="true"/.test(attrs);
    const focused = /\bfocused="true"/.test(attrs);
    const scrollable = /\bscrollable="true"/.test(attrs);
    const editable = /EditText|AutoComplete/i.test(cls);

    if (!text && !desc && !editable && !clickable) continue;
    const cx = Math.round((l + r) / 2);
    const cy = Math.round((t + bt) / 2);
    const dedupKey = `${text}|${desc}|${Math.round(cx / 12)}|${Math.round(cy / 12)}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    nodes.push({ index: nodes.length, text, desc, cls, cx, cy, clickable, editable, focused, scrollable });
    if (nodes.length >= limit) break;
  }
  return nodes;
}

async function runAdbShell(
  runner: CommandRunner,
  adbPath: string,
  serial: string,
  cmd: string,
  timeoutMs: number,
  signal: AbortSignal,
) {
  const r = await runner.run(adbPath, ['-s', serial, 'shell', cmd], { timeoutMs, signal });
  if (r.code !== 0) throw new Error((r.stderr || r.stdout || `adb exited ${r.code}`).trim());
  return r.stdout;
}

async function captureScreenJpeg(
  adbPath: string,
  serial: string,
  signal: AbortSignal,
): Promise<{ mimeType: string; data: string; width: number; height: number } | undefined> {
  try {
    const { stdout } = await execFileAsync(adbPath, ['-s', serial, 'exec-out', 'screencap', '-p'], {
      encoding: 'buffer',
      maxBuffer: 25 * 1024 * 1024,
      timeout: 8000,
      signal,
    });
    if (!stdout || stdout.length < 1000) return undefined;
    const meta = await sharp(stdout).metadata();
    const width = meta.width ?? 1080;
    const height = meta.height ?? 2340;
    const jpeg = await sharp(stdout)
      .resize({ width: 540, withoutEnlargement: true })
      .jpeg({ quality: 72 })
      .toBuffer();
    return { mimeType: 'image/jpeg', data: jpeg.toString('base64'), width, height };
  } catch {
    return undefined;
  }
}

export async function observeAndroidScreen(
  runner: CommandRunner,
  adbPath: string,
  serial: string,
  signal: AbortSignal,
): Promise<ScreenObservation> {
  // 1. Ensure screen is awake & unlocked (handles OFF, Samsung AOD DOZE, and swipe lockscreen).
  try {
    const pwr = await runAdbShell(runner, adbPath, serial, 'dumpsys power | grep -E "Display Power|mWakefulness="', 2500, signal);
    if (/state=(OFF|DOZE)|mWakefulness=(Asleep|Dozing)/i.test(pwr)) {
      await runAdbShell(runner, adbPath, serial, 'input keyevent KEYCODE_WAKEUP', 2500, signal);
      await new Promise((r) => setTimeout(r, 400));
    }
    const kg = await runAdbShell(runner, adbPath, serial, 'dumpsys window | grep -E "mDreamingLockscreen|isStatusBarKeyguard|mShowingLockscreen"', 2500, signal);
    if (/=true/i.test(kg)) {
      await runAdbShell(runner, adbPath, serial, 'wm dismiss-keyguard', 2500, signal).catch(() => undefined);
      await runAdbShell(runner, adbPath, serial, 'input swipe 540 1900 540 500 250', 2500, signal).catch(() => undefined);
      await new Promise((r) => setTimeout(r, 450));
    }
  } catch {
    // Non-fatal
  }

  // 2. Try 1 fast uiautomator dump (don't waste 15s retrying if UiTestAutomationBridge is returning null root node).
  let xml = '';
  try {
    const dump = `/data/local/tmp/pc-obs-${randomUUID()}.xml`;
    xml = await runAdbShell(
      runner,
      adbPath,
      serial,
      `trap 'rm -f ${dump}' EXIT; uiautomator dump ${dump} >/dev/null && cat ${dump}`,
      5500,
      signal,
    );
  } catch {
    xml = '';
  }

  // 3. Read foreground app & screen size.
  let foregroundApp = 'unknown';
  let screenWidth = 1080;
  let screenHeight = 2340;
  try {
    const win = await runAdbShell(runner, adbPath, serial, 'dumpsys window | grep -E "mCurrentFocus|mFocusedApp"', 3000, signal);
    const m = /([a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+)\//.exec(win);
    if (m) foregroundApp = m[1];
  } catch {
    // Non-fatal
  }
  try {
    const sz = await runAdbShell(runner, adbPath, serial, 'wm size', 2500, signal);
    const m = [...sz.matchAll(/(\d+)x(\d+)/g)].pop();
    if (m) {
      screenWidth = Number(m[1]);
      screenHeight = Number(m[2]);
    }
  } catch {
    // Keep defaults
  }

  const nodes = parseInteractiveNodes(xml);

  // 4. VISION FALLBACK: Whenever uiautomator fails or returns < 3 elements, capture a real JPEG screenshot for Gemini Vision!
  let screenshot: { mimeType: string; data: string } | undefined;
  if (nodes.length < 3) {
    const shot = await captureScreenJpeg(adbPath, serial, signal);
    if (shot) {
      screenshot = { mimeType: shot.mimeType, data: shot.data };
      screenWidth = shot.width;
      screenHeight = shot.height;
    }
  }

  const signature = screenshot
    ? `${foregroundApp}:VISION:${screenshot.data.slice(0, 64)}:${screenshot.data.slice(-64)}`
    : `${foregroundApp}:${nodes.slice(0, 12).map((n) => `${n.text}|${n.desc}`).join(';')}`;

  return { foregroundApp, screenWidth, screenHeight, nodes, screenshot, signature };
}

const recoveryDecisionSchema = z.object({
  thought: z.string().trim().min(1).max(260),
  action: z.enum(['TAP_ELEMENT', 'TAP_POINT', 'INPUT_TEXT', 'SWIPE', 'SYSTEM_NAV', 'OPEN_APP', 'WAIT', 'DONE', 'GIVE_UP']),
  element_index: z.number().int().min(0).max(200).optional(),
  x_pct: z.number().min(0.01).max(0.99).optional(),
  y_pct: z.number().min(0.01).max(0.99).optional(),
  text: z.string().max(1200).optional(),
  press_enter: z.boolean().optional(),
  direction: z.enum(['UP', 'DOWN', 'LEFT', 'RIGHT']).optional(),
  nav: z.enum(['BACK', 'HOME', 'APP_SWITCHER', 'UNLOCK', 'VOLUME_UP', 'VOLUME_DOWN']).optional(),
  android_package: z.string().max(160).optional(),
  wait_ms: z.number().int().min(300).max(2500).optional(),
  summary: z.string().max(260).optional(),
  learned_tip: z.string().max(240).optional(),
});

const { $schema: _dialect, ...recoveryResponseSchema } = z.toJSONSchema(recoveryDecisionSchema, { io: 'input' });

const RECOVERY_INSTRUCTIONS = `You are an autonomous Android agent with REAL EYES on the phone screen.
A previous blind action plan failed or landed on the wrong screen. Inspect the live screen (either screen_elements XML list OR the attached phone screenshot image!) and figure out step-by-step how to complete the user's goal like a human!
Return JSON only matching the schema.

Rules:
- If an image screenshot is attached (Vision Mode, when screen_elements is empty):
  * LOOK CAREFULLY at the attached phone screenshot!
  * Use action="TAP_POINT" with x_pct (0.0 left edge -> 1.0 right edge) and y_pct (0.0 top edge -> 1.0 bottom edge) to tap the EXACT center of the button, icon, contact row, back arrow, or text box you see!
- If screen_elements is non-empty:
  * Prefer action="TAP_ELEMENT" with element_index from screen_elements.
- Think like a real human using the phone across MULTIPLE steps:
  * If the screen looks black, Always-On Display (clock/battery on black), or locked, IMMEDIATELY use action="SYSTEM_NAV" with nav="UNLOCK" (never waste turns on WAIT!).
  * If you are on the wrong sub-screen (e.g. thread settings, profile, popup, ad), press SYSTEM_NAV BACK or tap the back arrow!
  * If a contact/item is not visible, SWIPE UP to scroll down, or tap the Search bar ("Hỏi Meta AI hoặc tìm kiếm" / magnifying glass) and search for it!
  * For messaging (Messenger/Zalo/SMS): open the contact chat -> tap the message input box ("Nhắn tin" / "Aa") -> INPUT_TEXT (keep message verbatim) -> tap the Send button (paper plane / "Gửi").
  * For video/music apps (YouTube/TikTok): on search results, tap a real video (NEVER tap "Được tài trợ"/"Sponsored" ads!). If a video is playing a pre-roll ad: if you see "Bỏ qua" / "Bỏ qua quảng cáo" / "Skip" / "Skip Ad", TAP it immediately; if an ad countdown (e.g. "5", "Quảng cáo") is still counting down, WAIT 2000ms and then tap "Bỏ qua" when it appears!
  * If the goal is visibly completed on the current screen, return action="DONE" with a clear Vietnamese summary AND include "learned_tip": a concise 1-sentence reusable Vietnamese tip about this app's UI labels/flow (e.g. "Thanh tìm kiếm là 'Tìm trên Google hoặc nhập URL', cần bấm vào trước khi gõ") so next time you succeed immediately!
  * CRITICAL: Read history carefully before acting! NEVER undo or repeat a step you already completed (for example, do NOT press BACK and re-open the same chat/page in a loop). Once the final destination or action requested by goal is done on the current screen, immediately return action="DONE".
  * Only return action="GIVE_UP" if truly impossible (requires password/PIN/OTP, no internet, or app not installed).
- Always write "thought" in concise Vietnamese describing what you ACTUALLY SEE on screen and what you are doing next.`;

export interface AdaptiveRecoveryOptions {
  llm: LlmClient;
  driver: PlatformDriver;
  runner: CommandRunner;
  adbPath: string;
  device: Device;
  goal: string;
  initialActions: readonly Action[];
  initialResult: DeviceResult;
  installedApps: readonly { packageName: string; label?: string }[];
  signal: AbortSignal;
  maxTurns?: number;
  budgetMs?: number;
  onProgress?: (message: string) => void;
  onLearnedTip?: (packageName: string, tip: string) => void | Promise<void>;
}

export async function recoverAndroidDevice(opts: AdaptiveRecoveryOptions): Promise<DeviceResult> {
  const {
    llm,
    driver,
    runner,
    adbPath,
    device,
    goal,
    initialActions,
    initialResult,
    installedApps,
    signal,
    maxTurns = 14,
    budgetMs = 120_000,
    onProgress,
    onLearnedTip,
  } = opts;

  const startedAt = Date.now();
  const logs = [...initialResult.executed_commands];
  const emitLog = (line: string) => {
    logs.push(line);
    onProgress?.(line);
  };
  const history: string[] = [
    `Kế hoạch ban đầu (${initialActions.map((a) => a.action_type).join(' -> ')}) bị lỗi: ${initialResult.error ?? 'unknown'}`,
  ];
  const installedSet = new Set(installedApps.map((a) => a.packageName));
  let prevSignature = '';
  let stuckCount = 0;

  for (let turn = 1; turn <= maxTurns; turn++) {
    if (signal.aborted) {
      return {
        ...initialResult,
        status: 'FAILED',
        error: 'Đã dừng bởi người dùng trong quá trình AI tự xử lý.',
        latency_ms: initialResult.latency_ms + (Date.now() - startedAt),
        executed_commands: logs,
      };
    }
    if (Date.now() - startedAt > budgetMs) {
      logs.push('[AI TỰ SỬA] Hết thời gian tối đa cho vòng tự khắc phục.');
      break;
    }

    let obs: ScreenObservation;
    try {
      obs = await observeAndroidScreen(runner, adbPath, device.serial, signal);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logs.push(`[AI TỰ SỬA #${turn}] Chưa đọc được màn hình (${msg}), chờ 1s thử lại...`);
      history.push(`Turn ${turn}: không đọc được màn hình (${msg})`);
      await new Promise((r) => setTimeout(r, 1000));
      continue;
    }

    if (obs.signature === prevSignature) {
      stuckCount++;
      if (stuckCount >= 2) {
        history.push('CẢNH BÁO: Màn hình không thay đổi sau bước trước — hãy thử hướng khác (bấm tọa độ khác, bấm BACK, cuộn SWIPE UP, hoặc mở lại app)!');
      }
    } else {
      stuckCount = 0;
      prevSignature = obs.signature;
    }

    const compactElements = obs.nodes.map((n) => [
      n.index,
      n.text,
      n.desc,
      n.cls,
      `${n.clickable ? 'C' : ''}${n.editable ? 'E' : ''}${n.focused ? 'F' : ''}${n.scrollable ? 'S' : ''}`,
    ]);

    const payload = {
      goal,
      turn,
      max_turns: maxTurns,
      vision_mode: Boolean(obs.screenshot),
      foreground_app: obs.foregroundApp,
      screen_size: [obs.screenWidth, obs.screenHeight],
      history: history.slice(-8),
      screen_elements: compactElements,
      installed_apps_sample: installedApps.slice(0, 35).map((a) => [a.packageName, a.label ?? '']),
    };

    const modelSupportsVision = (llm as { supportsVision?: boolean }).supportsVision !== false;
    if (!modelSupportsVision && compactElements.length === 0 && obs.screenshot) {
      onProgress?.('Mô hình AI hiện tại chỉ hỗ trợ văn bản (không hỗ trợ Vision) và màn hình không có cây XML.');
      return {
        ...initialResult,
        status: 'FAILED',
        error: 'Mô hình AI đang chọn chỉ hỗ trợ văn bản (không hỗ trợ Vision) nên không thể quan sát màn hình không có XML. Hãy chọn model có Vision (Gemini, GPT-4o, Claude Sonnet, Llama 4 Scout).',
      };
    }

    let decision: z.infer<typeof recoveryDecisionSchema>;
    try {
      const rawText = await llm.complete(RECOVERY_INSTRUCTIONS, JSON.stringify(payload), {
        numPredict: 1024,
        schema: recoveryResponseSchema,
        image: modelSupportsVision ? obs.screenshot : undefined,
        signal,
      });
      decision = recoveryDecisionSchema.parse(JSON.parse(rawText));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logs.push(`[AI TỰ SỬA #${turn}] Gemini phản hồi lỗi: ${msg}`);
      history.push(`Turn ${turn}: lỗi gọi AI (${msg})`);
      continue;
    }

    if (decision.action === 'DONE') {
      emitLog(`[AI TỰ SỬA #${turn}] ✓ ${decision.summary || decision.thought}`);
      const tip = decision.learned_tip?.trim();
      const targetPkg =
        obs.foregroundApp && obs.foregroundApp !== 'unknown'
          ? obs.foregroundApp
          : initialActions.find((a) => a.action_type === 'OPEN_APP')?.params.android_package;
      if (tip && targetPkg && onLearnedTip) {
        try {
          await onLearnedTip(targetPkg, tip);
          emitLog(`[AI ĐÃ HỌC] Lưu mẹo (${targetPkg}): ${tip}`);
        } catch {
          // Non-fatal
        }
      }
      return {
        ...initialResult,
        status: 'SUCCESS',
        error: undefined,
        latency_ms: initialResult.latency_ms + (Date.now() - startedAt),
        executed_commands: logs,
      };
    }

    if (decision.action === 'GIVE_UP') {
      const reason = decision.summary || decision.thought;
      emitLog(`[AI TỰ SỬA #${turn}] ✗ ${reason}`);
      return {
        ...initialResult,
        status: 'FAILED',
        error: reason,
        latency_ms: initialResult.latency_ms + (Date.now() - startedAt),
        executed_commands: logs,
      };
    }

    const driverCtx = {
      signal,
      timeoutMs: 12000,
      log: (c: string) => logs.push(c),
    };

    try {
      if (decision.action === 'TAP_ELEMENT') {
        const idx = decision.element_index;
        const target = idx !== undefined ? obs.nodes[idx] : undefined;
        if (!target) {
          history.push(`Turn ${turn}: element_index=${idx} không hợp lệ (chỉ có 0..${obs.nodes.length - 1})`);
          continue;
        }
        const label = target.text || target.desc || target.cls;
        emitLog(`[AI TỰ SỬA #${turn}] ${decision.thought} → Bấm "${label}" (${target.cx},${target.cy})`);
        await runAdbShell(runner, adbPath, device.serial, `input tap ${target.cx} ${target.cy}`, 8000, signal);
        history.push(`Turn ${turn}: TAP "${label}" (${target.cx},${target.cy}) OK`);
      } else if (decision.action === 'TAP_POINT') {
        const xp = decision.x_pct ?? 0.5;
        const yp = decision.y_pct ?? 0.5;
        const tx = Math.round(xp * obs.screenWidth);
        const ty = Math.round(yp * obs.screenHeight);
        emitLog(`[AI TỰ SỬA #${turn}] [VISION] ${decision.thought} → Bấm (${Math.round(xp * 100)}%, ${Math.round(yp * 100)}%)`);
        await runAdbShell(runner, adbPath, device.serial, `input tap ${tx} ${ty}`, 8000, signal);
        history.push(`Turn ${turn}: TAP_POINT (${tx},${ty}) OK`);
      } else if (decision.action === 'INPUT_TEXT') {
        const text = decision.text ?? '';
        emitLog(`[AI TỰ SỬA #${turn}] ${decision.thought} → Nhập "${text}"`);
        await driver.run(
          device,
          { step: turn, action_type: 'INPUT_TEXT', params: { text, press_enter: decision.press_enter ?? false } },
          driverCtx,
        );
        history.push(`Turn ${turn}: INPUT_TEXT "${text}" OK`);
      } else if (decision.action === 'SWIPE') {
        const direction = decision.direction ?? 'UP';
        emitLog(`[AI TỰ SỬA #${turn}] ${decision.thought} → Vuốt ${direction}`);
        await driver.run(device, { step: turn, action_type: 'SWIPE', params: { direction } }, driverCtx);
        history.push(`Turn ${turn}: SWIPE ${direction} OK`);
      } else if (decision.action === 'SYSTEM_NAV') {
        const nav = decision.nav ?? 'BACK';
        emitLog(`[AI TỰ SỬA #${turn}] ${decision.thought} → Điều hướng ${nav}`);
        await driver.run(device, { step: turn, action_type: 'SYSTEM_NAV', params: { nav } }, driverCtx);
        history.push(`Turn ${turn}: SYSTEM_NAV ${nav} OK`);
      } else if (decision.action === 'OPEN_APP') {
        const pkg = decision.android_package ?? '';
        if (!AndroidPackageSchema.safeParse(pkg).success || (installedSet.size > 0 && !installedSet.has(pkg))) {
          history.push(`Turn ${turn}: gói "${pkg}" không có trên máy`);
          continue;
        }
        emitLog(`[AI TỰ SỬA #${turn}] ${decision.thought} → Mở ${pkg}`);
        await driver.run(
          device,
          { step: turn, action_type: 'OPEN_APP', params: { app_name: pkg, android_package: pkg } },
          driverCtx,
        );
        history.push(`Turn ${turn}: OPEN_APP ${pkg} OK`);
      } else if (decision.action === 'WAIT') {
        const ms = Math.min(Math.max(decision.wait_ms ?? 1000, 300), 2500);
        emitLog(`[AI TỰ SỬA #${turn}] ${decision.thought} → Chờ ${ms}ms`);
        await new Promise((r) => setTimeout(r, ms));
        history.push(`Turn ${turn}: WAIT ${ms}ms`);
      }

      if (decision.action !== 'WAIT') {
        await new Promise((r) => setTimeout(r, 750));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logs.push(`[AI TỰ SỬA #${turn}] Bước thử lỗi: ${msg}`);
      history.push(`Turn ${turn}: lỗi khi thực thi (${msg})`);
    }
  }

  return {
    ...initialResult,
    status: 'FAILED',
    error: `AI đã thử tự khắc phục qua ${maxTurns} bước nhưng chưa hoàn tất được mục tiêu (lỗi gốc: ${initialResult.error ?? 'không rõ'}).`,
    latency_ms: initialResult.latency_ms + (Date.now() - startedAt),
    executed_commands: logs,
  };
}

/**
 * Lightweight post-play check for YouTube / video apps: if a skippable ad
 * ("Bỏ qua", "Bỏ qua quảng cáo", "Skip", "Skip Ad") appears, automatically tap it.
 */
export async function trySkipVideoAd(
  runner: CommandRunner,
  adbPath: string,
  serial: string,
  signal: AbortSignal,
): Promise<string | undefined> {
  const skipPattern = /^(bỏ qua(\s+quảng cáo)?|skip(\s+ads?)?)$/i;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (signal.aborted) return undefined;
    await new Promise((r) => setTimeout(r, attempt === 0 ? 2500 : 3200));
    try {
      const dump = `/data/local/tmp/pc-ad-${randomUUID()}.xml`;
      const xml = await runAdbShell(
        runner,
        adbPath,
        serial,
        `trap 'rm -f ${dump}' EXIT; uiautomator dump ${dump} >/dev/null && cat ${dump}`,
        5000,
        signal,
      );
      const nodes = parseInteractiveNodes(xml, 80);
      const skipNode = nodes.find((n) => skipPattern.test(n.text) || skipPattern.test(n.desc));
      if (skipNode) {
        await runAdbShell(runner, adbPath, serial, `input tap ${skipNode.cx} ${skipNode.cy}`, 5000, signal);
        return `[AI TỰ SỬA] Đã tự động bấm "${skipNode.text || skipNode.desc}" để bỏ qua quảng cáo (${skipNode.cx},${skipNode.cy})`;
      }
      // If no ad text is even on screen, stop waiting immediately!
      const hasAd = nodes.some((n) => /quảng cáo|sponsored|ad\s*·|bỏ qua sau/i.test(`${n.text} ${n.desc}`));
      if (!hasAd) return undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}
