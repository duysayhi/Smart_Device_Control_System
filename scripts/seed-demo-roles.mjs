// Seeds the three demo roles on a test deployment and writes their sign-in details to a local,
// git-ignored file (never printed). Safe to re-run: existing accounts are kept, not reset.
//
//   node scripts/seed-demo-roles.mjs https://phone-commander-uat.vercel.app
//
// Roles
//   1. Quản trị viên      — admin page (/quan-tri); remote-access account listed in REMOTE_ADMIN_EMAILS
//   2. Kỹ thuật viên      — helper page (/remote), remote-access account with sample customers
//   3. Khách hàng         — receiver page (/remote/phone); no password by design: the phone is
//                           paired by opening the invite link the script prints to the file.
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, writeFileSync } from 'node:fs';

const origin = new URL(process.argv[2] ?? '').origin;
const out = process.argv[3] ?? '.demo-accounts.local.md';
if (!/^https:\/\//.test(origin) && !/^http:\/\/(127\.0\.0\.1|localhost)/.test(origin)) throw new Error('Pass the test site origin.');

const password = () => randomBytes(12).toString('base64url');
const jar = () => {
  const cookies = new Map();
  return async (path, body) => {
    const response = await fetch(origin + path, {
      method: body ? 'POST' : 'GET', redirect: 'manual',
      headers: { origin, 'content-type': 'application/json', ...(cookies.size ? { cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    for (const c of response.headers.getSetCookie()) { const [pair] = c.split(';'); const i = pair.indexOf('='); cookies.set(pair.slice(0, i), pair.slice(i + 1)); }
    return { status: response.status, data: await response.json().catch(() => ({})) };
  };
};

const lines = [`\n## ${new Date().toISOString()} · ${origin}\n`];
const note = text => { lines.push(text); console.log(text.replace(/Mật khẩu: `[^`]+`/, 'Mật khẩu: (đã ghi vào file)')); };

// 1. Admin: same sign-in as technicians; /quan-tri opens only for emails in REMOTE_ADMIN_EMAILS.
const adminEmail = 'demo-admin@phonecommander.test', adminPass = password();
const admin = await jar()('/api/remote-access', { type: 'register', email: adminEmail, password: adminPass });
note(admin.status === 200
  ? `### 1. Quản trị viên — ${origin}/remote (đăng nhập) → ${origin}/quan-tri
- Email: \`${adminEmail}\`
- Mật khẩu: \`${adminPass}\`
- Cần có trong REMOTE_ADMIN_EMAILS trên máy chủ.
- Demo: toàn cảnh tài khoản, thiết bị, phiên hỗ trợ.`
  : `### 1. Quản trị viên — đã có hoặc lỗi (HTTP ${admin.status}: ${admin.data.error ?? ''}). Giữ mật khẩu cũ trong file.`);

// 2. Technician on the helper page, with sample customers.
const techEmail = 'demo-hotro@phonecommander.test', techPass = password();
const tech = jar();
let r = await tech('/api/remote-access', { type: 'register', email: techEmail, password: techPass });
const created = r.status === 200;
note(created
  ? `### 2. Kỹ thuật viên hỗ trợ — ${origin}/remote\n- Email: \`${techEmail}\`\n- Mật khẩu: \`${techPass}\`\n- Demo: danh sách khách, gửi yêu cầu, xem màn hình, điều khiển USB.`
  : `### 2. Kỹ thuật viên hỗ trợ — đã có hoặc lỗi (HTTP ${r.status}: ${r.data.error ?? ''}). Giữ mật khẩu cũ trong file.`);

if (created) {
  for (const [name, platform] of [['Khách – Chị Lan', 'ANDROID'], ['Khách – Anh Minh', 'IOS'], ['Khách – Quầy lễ tân', 'ANDROID']]) {
    const code = (await tech('/api/remote-access', { type: 'pair-code' })).data.code;
    const p = await jar()('/api/remote-access', { type: 'pair', code, name, platform });
    note(`- Khách mẫu “${name}”: ${p.status === 200 ? 'đã ghép (ngoại tuyến)' : 'lỗi HTTP ' + p.status}`);
  }
  // 3. Customer: a fresh one-time invite for the real phone (valid 5 minutes).
  const invite = await tech('/api/remote-access', { type: 'pair-code' });
  note(`### 3. Khách hàng — ${origin}/remote/phone\n- Không cần mật khẩu. Mở liên kết mời trên điện thoại khách (hết hạn sau 5 phút, tạo lại bằng nút “Tạo mã ghép” của kỹ thuật viên):\n- ${origin}/remote/phone#invite=${invite.data.code}`);
}

if (!existsSync(out)) writeFileSync(out, '# Tài khoản demo Phone Commander (không commit, không chia sẻ công khai)\n');
appendFileSync(out, lines.join('\n') + '\n');
console.log('Đã ghi chi tiết đăng nhập vào', out);
