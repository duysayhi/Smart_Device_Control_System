import type { Action, VoiceIntent } from './types.ts';
import { VoiceIntentSchema, VoiceParseError } from './types.ts';

export const SYSTEM_PROMPT = `Bạn là Bộ Điều Phối Thiết Bị Đa Nền Tảng (Android + iOS qua USB). Nhận câu lệnh giọng nói tiếng Việt (ASR có thể sai chính tả, thiếu dấu) và CHỈ trả về một JSON hợp lệ, không giải thích.

Chuẩn hóa ASR: "ai phôn/iphone/táo"->IOS, "an đờ roi/samsung/xiaomi"->ANDROID, "cả dàn/tất cả"->ALL, "tíc tóc"->TikTok, "lướt lên"->SWIPE UP, "về màn hình chính"->HOME.
Trường JSON:
- intent_summary: tóm tắt tiếng Việt.
- target_platform: "ALL"|"ANDROID"|"IOS" (không nói rõ = "ALL").
- target_scope: "ALL"|"SUBSET" (SUBSET khi chỉ định số máy). target_ids: ["ios_1","android_2"] (iPhone 1 = "ios_1", Android 2 = "android_2").
- execution_mode: "PARALLEL".
- actions: danh sách bước cho TẤT CẢ máy mục tiêu, step đánh số từ 1. action_type chỉ gồm:
  OPEN_APP {app_name, android_package, ios_bundle_id} | TAP {label} hoặc {x_pct,y_pct} | SWIPE {direction: UP|DOWN|LEFT|RIGHT, duration_ms} | INPUT_TEXT {text, press_enter} | SYSTEM_NAV {nav: HOME|BACK|APP_SWITCHER|LOCK|UNLOCK|VOLUME_UP|VOLUME_DOWN} | CUSTOM_CMD {android_adb_shell, ios_wda_endpoint} | STOP_ALL {}.
- device_overrides: chỉ dùng khi có "riêng máy X thì ...": [{"target_ids":["ios_1"],"actions":[...bước thêm chỉ cho máy đó...]}]. Nếu không có thì [].
- need_confirmation: true nếu nguy hiểm (xóa dữ liệu, tắt nguồn, reset), ngược lại false.
Giữ nguyên chữ có dấu trong label và text. TikTok: android_package "com.zhiliaoapp.musically", ios_bundle_id "com.zhiliaoapp.musically".

Ví dụ: "mở tíc tóc trên cả dàn rồi lướt lên, riêng ai phôn 1 thì bấm đăng nhập và gõ xin chào"
{"intent_summary":"Mở TikTok và lướt lên trên tất cả; riêng iPhone 1 bấm Đăng nhập và gõ chữ","target_platform":"ALL","target_scope":"ALL","target_ids":[],"execution_mode":"PARALLEL","actions":[{"step":1,"action_type":"OPEN_APP","params":{"app_name":"TikTok","android_package":"com.zhiliaoapp.musically","ios_bundle_id":"com.zhiliaoapp.musically"}},{"step":2,"action_type":"SWIPE","params":{"direction":"UP","duration_ms":300}}],"device_overrides":[{"target_ids":["ios_1"],"actions":[{"step":1,"action_type":"TAP","params":{"label":"đăng nhập"}},{"step":2,"action_type":"INPUT_TEXT","params":{"text":"xin chào","press_enter":false}}]}],"need_confirmation":false}`;

export interface LlmOptions {
  numPredict: number;
  signal?: AbortSignal;
  schema?: Record<string, unknown>;
  image?: { mimeType: string; data: string };
  audio?: { mimeType: 'audio/wav'; data: string };
}
export interface LlmClient { complete(system: string, user: string, options?: LlmOptions): Promise<string> }

export class OllamaClient implements LlmClient {
  readonly baseUrl: string; readonly model: string; readonly timeoutMs: number;
  constructor(o: { baseUrl?: string; model?: string; timeoutMs?: number } = {}) {
    this.baseUrl = o.baseUrl ?? process.env.OLLAMA_BASE_URL ?? 'http://127.0.0.1:11434';
    this.model = o.model ?? process.env.VOICE_OLLAMA_MODEL ?? 'phone-commander-voice';
    this.timeoutMs = o.timeoutMs ?? Number(process.env.OLLAMA_TIMEOUT_MS ?? 180000);
  }
  async isAvailable() {
    // true only when the server answers AND the configured model is actually pulled
    try {
      const res = await fetch(`${this.baseUrl}/api/tags`, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return false;
      const names = (((await res.json()) as any).models ?? []).map((m: any) => String(m.name));
      return names.some((n: string) => n === this.model || n.split(':')[0] === this.model);
    } catch { return false; }
  }
  async complete(system: string, user: string, options?: LlmOptions) {
    const timeout = AbortSignal.timeout(this.timeoutMs);
    const signal = options?.signal ? AbortSignal.any([timeout, options.signal]) : timeout;
    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST', signal, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: this.model, stream: false, format: 'json', options: { temperature: 0, ...(options && { num_predict: options.numPredict }) },
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    });
    if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
    return String(((await res.json()) as any).message?.content ?? '');
  }
}

// ---------- text helpers ----------
// 1:1 character mapping (keeps string length) so indexes found on the normalized text slice the original.
const fold = (s: string) => [...s.normalize('NFC')].map(c => (c === 'đ' || c === 'Đ' ? 'd' : (c.normalize('NFD')[0] ?? c).toLowerCase()[0])).join('');

const APPS: { key: string; name: string; re: RegExp; android: string; ios: string }[] = [
  { key: 'tiktok', name: 'TikTok', re: /\b(tic\s?toc|tik\s?tok|tit\s?tok|tiktok)\b/, android: 'com.zhiliaoapp.musically', ios: 'com.zhiliaoapp.musically' },
  { key: 'facebook', name: 'Facebook', re: /\b(face\s?book|phay\s?boc|phet\s?buc|feisbuc|fb)\b/, android: 'com.facebook.katana', ios: 'com.facebook.Facebook' },
  { key: 'messenger', name: 'Messenger', re: /\b(messenger|mesenger|mess)\b/, android: 'com.facebook.orca', ios: 'com.facebook.Messenger' },
  { key: 'youtube', name: 'YouTube', re: /\b(you\s?tube|du\s?tup|diu\s?tup)\b/, android: 'com.google.android.youtube', ios: 'com.google.ios.youtube' },
  { key: 'zalo', name: 'Zalo', re: /\b(zalo|da\s?lo)\b/, android: 'com.zing.zalo', ios: 'com.vng.zalo' },
  { key: 'instagram', name: 'Instagram', re: /\b(insta(gram)?|in\s?xta\s?gram|ig)\b/, android: 'com.instagram.android', ios: 'com.burbn.instagram' },
  { key: 'chrome', name: 'Chrome', re: /\b(chrome|crom|trinh duyet)\b/, android: 'com.android.chrome', ios: 'com.google.chrome.ios' },
  { key: 'settings', name: 'Cài đặt', re: /\b(cai dat|settings?)\b/, android: 'com.android.settings', ios: 'com.apple.Preferences' },
  { key: 'shopee', name: 'Shopee', re: /\b(shopee|shop\s?pi)\b/, android: 'com.shopee.vn', ios: 'com.beeasy.shopee.vn' },
  { key: 'telegram', name: 'Telegram', re: /\b(telegram|te le gram)\b/, android: 'org.telegram.messenger', ios: 'ph.telegra.Telegraph' },
  { key: 'whatsapp', name: 'WhatsApp', re: /\b(whatsapp|watsap|what sap)\b/, android: 'com.whatsapp', ios: 'net.whatsapp.WhatsApp' },
  { key: 'gmail', name: 'Gmail', re: /\b(gmail|g mail)\b/, android: 'com.google.android.gm', ios: 'com.google.Gmail' },
  { key: 'maps', name: 'Google Maps', re: /\b(ban do|google maps|maps)\b/, android: 'com.google.android.apps.maps', ios: 'com.google.Maps' },
  { key: 'camera', name: 'Camera', re: /\b(camera|may anh|chup hinh)\b/, android: 'com.android.camera', ios: 'com.apple.camera' },
];
const findApp = (s: string) => APPS.find(a => a.re.test(s));
export const voiceAppDirectory = APPS.map(({ name, android, ios }) => ({ name, android, ios }));

const IOS_RE = /\b(?:ai\s?(?:phone|phon|fone|fon)|iphone|ipad|ios|tao)\b/;
const AND_RE = /\b(?:an\s?do\s?roi|an\s?droi|an\s?dro\s?id|android|androi|samsung|xiaomi|oppo|redmi|pixel|ando)\b/;
const NUMS = '(\\d+(?:\\s*(?:,|va|voi|and)\\s*\\d+)*)';
const PLATFORM_IDS_RE = new RegExp(`(${IOS_RE.source}|${AND_RE.source})\\s*${NUMS}`, 'g');
const GENERIC_IDS_RE = /\bmay\s*(?:so\s*)?(\d+(?:\s*(?:,|va|voi)\s*\d+)*)/g;
const ALL_RE = /\b(?:tren\s+)?(?:tat ca|ca dan|ca bon|het|toan bo)(?:\s+(?:cac\s+)?(?:may|thiet bi|dien thoai))?\b/g;

const DANGER_RE = /\b(xoa|reset|khoi phuc cai dat|tat nguon|khoi dong lai|reboot|restart|format|wipe|factory|shutdown|power off|go cai dat|uninstall)\b/;
const DANGER_CMD_RE = /\b(pm\s+(clear|uninstall)|reboot|wipe|rm\s+-rf|master_clear|factory_reset|shutdown|recovery)\b/i;

export function isDangerous(text: string, actions: Action[] = []) {
  if (DANGER_RE.test(fold(text))) return true;
  return actions.some(a => a.action_type === 'CUSTOM_CMD' && (DANGER_CMD_RE.test(a.params.android_adb_shell ?? '') || /UNSUPPORTED|apps\/(remove|uninstall)/i.test(a.params.ios_wda_endpoint ?? '')));
}

function mask(m: string, re: RegExp, ranges: [number, number][]) {
  for (const x of m.matchAll(re)) ranges.push([x.index!, x.index! + x[0].length]);
}

/** "…cả dàn rồi lướt lên, riêng ai phôn 1 thì bấm đăng nhập" -> base actions + a per-device override. */
export function parseWithRules(original: string): VoiceIntent {
  const O = original.normalize('NFC');
  const k = /rieng/.exec(fold(O));
  if (!k) return parseCore(O);
  const base = parseCore(O.slice(0, k.index).replace(/[\s,;.]+$/, ''));
  const ov = parseCore(O.slice(k.index + k[0].length));
  base.device_overrides.push({ target_platform: ov.target_platform, target_ids: ov.target_ids, actions: ov.actions });
  base.need_confirmation = base.need_confirmation || ov.need_confirmation;
  base.intent_summary += `; riêng ${ov.target_ids.length ? ov.target_ids.join(', ') : ov.target_platform}: ${ov.intent_summary.replace(/ trên .*$/, '')}`;
  return finalize(base);
}

function parseCore(original: string): VoiceIntent {
  const O = original.normalize('NFC');
  const S = fold(O);
  const ranges: [number, number][] = [];

  const hasIos = IOS_RE.test(S), hasAnd = AND_RE.test(S);
  const platform = hasIos && hasAnd ? 'ALL' : hasIos ? 'IOS' : hasAnd ? 'ANDROID' : 'ALL';

  const ids: string[] = [];
  for (const m of S.matchAll(PLATFORM_IDS_RE)) {
    const prefix = new RegExp(`^${IOS_RE.source}$`).test(m[1].trim()) ? 'ios' : 'android';
    for (const n of m[2].match(/\d+/g) ?? []) ids.push(`${prefix}_${Number(n)}`);
    ranges.push([m.index!, m.index! + m[0].length]);
  }
  for (const m of S.matchAll(GENERIC_IDS_RE)) {
    for (const n of m[1].match(/\d+/g) ?? [])
      for (const p of platform === 'IOS' ? ['ios'] : platform === 'ANDROID' ? ['android'] : ['android', 'ios']) ids.push(`${p}_${Number(n)}`);
    ranges.push([m.index!, m.index! + m[0].length]);
  }
  mask(S, new RegExp(IOS_RE.source, 'g'), ranges);
  mask(S, new RegExp(AND_RE.source, 'g'), ranges);
  mask(S, ALL_RE, ranges);
  // Platform words/ids blanked out so they never leak into app names, labels or typed text.
  let M = S;
  for (const [a, b] of ranges) M = M.slice(0, a) + ' '.repeat(b - a) + M.slice(b);
  const uniqueIds = [...new Set(ids)];

  // ---- split into clauses ----
  const VERBS = 'mo|bam|nhan|cham|chon|click|go|nhap|dien|viet|luot|vuot|cuon|keo|ve|quay|khoa|dung|tang|giam|tat|xoa|khoi|bat|chay|enter';
  const SPLIT = new RegExp(`\\b(?:roi|sau do|sau khi do|xong|tiep theo|then)\\b|[,;.]|\\bva\\s+(?=(?:${VERBS})\\b)`, 'g');
  const bounds: [number, number][] = [];
  let last = 0;
  for (const m of M.matchAll(SPLIT)) { bounds.push([last, m.index!]); last = m.index! + m[0].length; }
  bounds.push([last, M.length]);

  const actions: Action[] = [];
  const add = (action_type: Action['action_type'], params: any) => { actions.push({ step: actions.length + 1, action_type, params } as Action); };
  const danger = DANGER_RE.test(S);

  for (let [a, b] of bounds) {
    const lead = /^\s*(?:(?:hay|xin|vui long|giup toi|lam on|cho toi|thi|la)\s+)*/.exec(M.slice(a, b))![0].length;
    a += lead;
    const seg = M.slice(a, b);
    if (!seg.trim()) continue;
    const after = (m: RegExpExecArray) => O.slice(a + m.index + m[0].length - (m[m.length - 1]?.length ?? 0), b).trim();
    let m: RegExpExecArray | null;

    if (/\b(dung lai|dung het|dung khan cap|stop|huy lenh|ngung)\b/.test(seg)) add('STOP_ALL', {});
    else if (/^\s*(?:nhan\s+|bam\s+)?(?:phim\s+)?enter\s*$/.test(seg)) {
      const prev = actions[actions.length - 1];
      if (prev?.action_type === 'INPUT_TEXT') prev.params.press_enter = true; else add('INPUT_TEXT', { text: '', press_enter: true });
    }
    else if (/\b(tat nguon|shutdown|power off)\b/.test(seg)) add('CUSTOM_CMD', { android_adb_shell: 'reboot -p', ios_wda_endpoint: 'UNSUPPORTED power_off' });
    else if (/\b(khoi dong lai|reboot|restart)\b/.test(seg)) add('CUSTOM_CMD', { android_adb_shell: 'reboot', ios_wda_endpoint: 'UNSUPPORTED reboot' });
    else if (/\b(reset|factory|format|khoi phuc cai dat)\b/.test(seg)) add('CUSTOM_CMD', { android_adb_shell: 'am broadcast -a android.intent.action.MASTER_CLEAR', ios_wda_endpoint: 'UNSUPPORTED factory_reset' });
    else if (/\bxoa\b/.test(seg) && /\b(du lieu|data|bo nho dem|cache)\b/.test(seg)) {
      const app = findApp(seg);
      if (!app) throw new VoiceParseError('Thiếu tên ứng dụng cần xóa dữ liệu');
      add('CUSTOM_CMD', { android_adb_shell: `pm clear ${app.android}`, ios_wda_endpoint: 'UNSUPPORTED clear_app_data' });
    }
    else if (/\b(mo khoa|unlock)\b/.test(seg)) add('SYSTEM_NAV', { nav: 'UNLOCK' });
    else if (/\b(khoa (man hinh|may|dien thoai)|tat man hinh|lock)\b/.test(seg)) add('SYSTEM_NAV', { nav: 'LOCK' });
    else if (/\b(man hinh chinh|home|trang chu)\b/.test(seg)) add('SYSTEM_NAV', { nav: 'HOME' });
    else if (/\b(quay lai|tro lai|lui lai|back)\b/.test(seg)) add('SYSTEM_NAV', { nav: 'BACK' });
    else if (/\b(da nhiem|app gan day|ung dung gan day|chuyen (app|ung dung)|recent|app switcher)\b/.test(seg)) add('SYSTEM_NAV', { nav: 'APP_SWITCHER' });
    else if (/\b(tang|to)\s+(am luong|tieng|volume)\b|\bam luong\s+(len|to)\b|\bvolume up\b/.test(seg)) add('SYSTEM_NAV', { nav: 'VOLUME_UP' });
    else if (/\b(giam|nho)\s+(am luong|tieng|volume)\b|\bam luong\s+(xuong|nho)\b|\bvolume down\b/.test(seg)) add('SYSTEM_NAV', { nav: 'VOLUME_DOWN' });
    else if ((m = /^\s*(?:luot|vuot|cuon|keo)\s+(?:man hinh\s+)?(len|xuong|trai|phai)\b/.exec(seg))) {
      add('SWIPE', { direction: { len: 'UP', xuong: 'DOWN', trai: 'LEFT', phai: 'RIGHT' }[m[1]], duration_ms: 300 });
    }
    else if (/^\s*(?:mo|bat|chay|open|khoi dong(?!\s+lai))\s+/.test(seg)) {
      const app = findApp(seg);
      if (app) add('OPEN_APP', { app_name: app.name, android_package: app.android, ios_bundle_id: app.ios });
      else {
        const name = O.slice(a, b).replace(/^\s*\S+\s+(?:ung dung\s+|app\s+)?/i, '').trim();
        add('OPEN_APP', { app_name: name });
      }
    }
    else if ((m = /^\s*(?:go|nhap|dien|viet|type)\s+(?:vao\s+)?(?:chu\s+|van ban\s+|noi dung\s+)?(.+)$/.exec(seg))) {
      let text = after(m);
      const enter = /\s+(?:va\s+)?(?:nhan\s+)?enter$/i.test(text);
      if (enter) text = text.replace(/\s+(?:va\s+)?(?:nhan\s+)?enter$/i, '');
      add('INPUT_TEXT', { text, press_enter: enter });
    }
    else if (/^\s*(?:bam|nhan|cham|click|chon|tap)\s+(?:vao\s+)?giua\b/.test(seg)) add('TAP', { x_pct: 0.5, y_pct: 0.5 });
    else if ((m = /^\s*(?:bam|nhan|cham|click|chon|tap)\s+(?:vao\s+)?(?:nut\s+|phim\s+|muc\s+|chu\s+)?(.+)$/.exec(seg))) {
      add('TAP', { label: after(m).replace(/\s+(tren|o|cho|voi)$/i, '').trim() });
    }
  }
  if (!actions.length) throw new VoiceParseError(`Không hiểu lệnh: "${original}"`);

  return finalize({
    intent_summary: summarize(actions, platform, uniqueIds),
    target_platform: platform,
    target_scope: uniqueIds.length ? 'SUBSET' : 'ALL',
    target_ids: uniqueIds,
    execution_mode: 'PARALLEL',
    actions,
    need_confirmation: danger || isDangerous('', actions),
    device_overrides: [],
  });
}

function finalize(raw: unknown): VoiceIntent {
  const intent = VoiceIntentSchema.parse(raw);
  intent.target_ids = intent.target_ids.map(i => i.toLowerCase());
  if (intent.target_scope === 'SUBSET' && !intent.target_ids.length) intent.target_scope = 'ALL';
  const all = [intent.actions, ...intent.device_overrides.map(o => o.actions)];
  for (const list of all) list.forEach((a, i) => {
    a.step = i + 1;
    if (a.action_type === 'OPEN_APP') {   // small models often omit the package ids: fill from the app dictionary
      const known = findApp(fold(a.params.app_name));
      if (known) { a.params.android_package ??= known.android; a.params.ios_bundle_id ??= known.ios; }
    }
  });
  for (const o of intent.device_overrides) o.target_ids = o.target_ids.map(i => i.toLowerCase());
  return intent;
}

function summarize(actions: Action[], platform: string, ids: string[]) {
  const who = ids.length ? `máy ${ids.join(', ')}` : platform === 'ALL' ? 'tất cả thiết bị' : platform === 'IOS' ? 'tất cả iPhone' : 'tất cả Android';
  const what = actions.map(a => {
    switch (a.action_type) {
      case 'OPEN_APP': return `mở ${a.params.app_name}`;
      case 'TAP': return a.params.label ? `bấm "${a.params.label}"` : 'chạm giữa màn hình';
      case 'SWIPE': return `vuốt ${{ UP: 'lên', DOWN: 'xuống', LEFT: 'trái', RIGHT: 'phải' }[a.params.direction]}`;
      case 'INPUT_TEXT': return `gõ "${a.params.text}"${a.params.press_enter ? ' + Enter' : ''}`;
      case 'SYSTEM_NAV': return `điều hướng ${a.params.nav}`;
      case 'CUSTOM_CMD': return `lệnh đặc thù (${a.params.android_adb_shell ?? a.params.ios_wda_endpoint})`;
      case 'STOP_ALL': return 'dừng khẩn cấp';
    }
  });
  return `${what.join(', rồi ')} trên ${who}`;
}

function extractJson(text: string) {
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new VoiceParseError('LLM không trả về JSON');
  return JSON.parse(text.slice(start, end + 1));
}

export interface ParserOptions { llm?: LlmClient; /** 'llm' = never fall back to rules */ mode?: 'auto' | 'llm' | 'rules' }

export class VoiceIntentParser {
  private readonly llm?: LlmClient; private readonly mode: 'auto' | 'llm' | 'rules';
  lastSource: 'llm' | 'rules' = 'rules';
  constructor(o: ParserOptions = {}) { this.llm = o.llm; this.mode = o.mode ?? (o.llm ? 'auto' : 'rules'); }

  async parse(text: string): Promise<VoiceIntent> {
    if (!text.trim()) throw new VoiceParseError('Câu lệnh rỗng');
    if (this.llm && this.mode !== 'rules') {
      try {
        const intent = finalize(extractJson(await this.llm.complete(SYSTEM_PROMPT, text)));
        // Safety net: never trust the model to flag dangerous commands.
        if (!intent.need_confirmation && isDangerous(text, intent.actions)) intent.need_confirmation = true;
        this.lastSource = 'llm';
        return intent;
      } catch (e) {
        if (this.mode === 'llm') throw e;
      }
    }
    this.lastSource = 'rules';
    return parseWithRules(text);
  }
}
