import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const port = Number(process.env.PHONE_BRIDGE_PORT ?? 43123);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('PHONE_BRIDGE_PORT không hợp lệ (1024–65535).');
}

const DEFAULT_ORIGINS = [
  'https://phone-commander-uat.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

const allowedOrigins = new Set(
  (process.env.PHONE_BRIDGE_WEB_ORIGIN
    ? process.env.PHONE_BRIDGE_WEB_ORIGIN.split(',').map(s => s.trim()).filter(Boolean)
    : DEFAULT_ORIGINS
  ).map(raw => {
    const parsed = new URL(raw);
    const isLocal = parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname);
    if (parsed.origin !== raw || !(parsed.protocol === 'https:' || isLocal)) {
      throw new Error(`PHONE_BRIDGE_WEB_ORIGIN không hợp lệ: ${raw}`);
    }
    return parsed.origin;
  }),
);

function resolveAdbBinary() {
  if (process.env.ADB_PATH?.trim()) return process.env.ADB_PATH.trim();
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(scriptDir, '..', '..', '.tools', 'android-sdk', 'platform-tools', 'adb.exe'),
    path.resolve(scriptDir, '..', '..', '.tools', 'platform-tools', 'adb.exe'),
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk', 'platform-tools', 'adb.exe') : '',
    'C:\\platform-tools\\adb.exe',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return 'adb';
}

const bridgeToken = (process.env.PHONE_BRIDGE_TOKEN?.trim()) || randomBytes(18).toString('hex');
const adbBin = resolveAdbBinary();
const SERIAL_RE = /^[A-Za-z0-9._:-]{2,64}$/;
const IPV4_PORT_RE = /^(?:\d{1,3}\.){3}\d{1,3}:\d{1,5}$/;
const ALLOWED_KEYS = new Set([
  'HOME', 'BACK', 'APP_SWITCH', 'POWER', 'WAKEUP',
  'VOLUME_UP', 'VOLUME_DOWN', 'ENTER', 'DEL', 'MEDIA_PLAY_PAUSE',
]);

const screenSizeCache = new Map();

function runAdb(args, { binary = false, timeout = 12000 } = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      adbBin,
      args,
      {
        timeout,
        windowsHide: true,
        encoding: binary ? 'buffer' : 'utf8',
        maxBuffer: binary ? 16 * 1024 * 1024 : 2 * 1024 * 1024,
      },
      (error, stdout, stderr) => {
        if (error) {
          const msg = (typeof stderr === 'string' ? stderr : stderr?.toString('utf8'))?.trim() || error.message;
          reject(new Error(msg));
          return;
        }
        resolve(stdout);
      },
    );
  });
}

async function listDevices() {
  const out = await runAdb(['devices', '-l'], { timeout: 6000 });
  const lines = String(out).split(/\r?\n/).slice(1).map(l => l.trim()).filter(Boolean);
  return lines.map(line => {
    const parts = line.split(/\s+/);
    const serial = parts[0] ?? '';
    const status = parts[1] ?? 'unknown';
    const modelPart = parts.find(p => p.startsWith('model:'));
    const productPart = parts.find(p => p.startsWith('product:'));
    const model = modelPart ? modelPart.slice(6).replace(/_/g, ' ') : (productPart ? productPart.slice(8) : serial);
    const transport = serial.includes(':') ? 'wireless' : 'usb';
    return { serial, status, model, transport };
  }).filter(d => SERIAL_RE.test(d.serial));
}

async function getScreenSize(serial) {
  const cached = screenSizeCache.get(serial);
  if (cached && Date.now() - cached.at < 30000) return cached.size;
  const out = String(await runAdb(['-s', serial, 'shell', 'wm', 'size'], { timeout: 5000 }));
  const matches = [...out.matchAll(/(\d+)x(\d+)/g)];
  const last = matches.at(-1);
  const size = last ? { width: Number(last[1]), height: Number(last[2]) } : { width: 1080, height: 2340 };
  screenSizeCache.set(serial, { size, at: Date.now() });
  return size;
}

function escapeAdbText(input) {
  return String(input)
    .replace(/\\/g, '\\\\')
    .replace(/\s/g, '%s')
    .replace(/([&|;<>()$`"'*?[\]#~=%])/g, '\\$1');
}

function verifyToken(request) {
  const provided = String(request.headers['x-bridge-token'] ?? '');
  if (!provided || provided.length !== bridgeToken.length) return false;
  try {
    return timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(bridgeToken, 'utf8'));
  } catch {
    return false;
  }
}

function readJsonBody(request, maxBytes = 8192) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    request.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload quá lớn.'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('JSON không hợp lệ.'));
      }
    });
    request.on('error', reject);
  });
}

function sendJson(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(data));
}

const server = createServer(async (request, response) => {
  const origin = request.headers.origin;
  if (origin && !allowedOrigins.has(origin)) {
    response.writeHead(403).end(JSON.stringify({ error: 'Origin không được phép.' }));
    return;
  }

  if (origin) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
  }
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Bridge-Token');
  response.setHeader('Access-Control-Allow-Private-Network', 'true');
  response.setHeader('Cache-Control', 'no-store');

  if (request.method === 'OPTIONS') {
    response.writeHead(204).end();
    return;
  }

  const url = new URL(request.url || '/', `http://127.0.0.1:${port}`);
  const pathname = url.pathname;

  try {
    if (request.method === 'GET' && pathname === '/health') {
      try {
        await runAdb(['version'], { timeout: 5000 });
        const devices = await listDevices();
        sendJson(response, 200, {
          bridge: 'phone-commander',
          version: 2,
          adbAvailable: true,
          controlAvailable: true,
          requireToken: true,
          deviceCount: devices.filter(d => d.status === 'device').length,
        });
      } catch {
        sendJson(response, 200, {
          bridge: 'phone-commander',
          version: 2,
          adbAvailable: false,
          controlAvailable: false,
          requireToken: true,
          deviceCount: 0,
        });
      }
      return;
    }

    if (!verifyToken(request)) {
      sendJson(response, 401, { error: 'Thiếu hoặc sai X-Bridge-Token. Sao chép mã từ cửa sổ terminal bridge.' });
      return;
    }

    if (request.method === 'GET' && pathname === '/devices') {
      const devices = await listDevices();
      sendJson(response, 200, { devices });
      return;
    }

    if (request.method === 'POST' && pathname === '/wireless') {
      const body = await readJsonBody(request);
      const address = String(body.address ?? '').trim();
      if (!IPV4_PORT_RE.test(address)) {
        sendJson(response, 400, { error: 'Địa chỉ phải có dạng IP:Port (ví dụ 192.168.1.50:5555).' });
        return;
      }
      if (body.mode === 'pair') {
        const code = String(body.code ?? '').trim();
        if (!/^\d{6}$/.test(code)) {
          sendJson(response, 400, { error: 'Mã ghép đôi không dây phải gồm đúng 6 chữ số.' });
          return;
        }
        const out = String(await runAdb(['pair', address, code], { timeout: 15000 })).trim();
        sendJson(response, 200, { ok: true, output: out });
        return;
      }
      const out = String(await runAdb(['connect', address], { timeout: 12000 })).trim();
      sendJson(response, 200, { ok: true, output: out });
      return;
    }

    const deviceMatch = pathname.match(/^\/devices\/([^/]+)\/(screenshot|size|control)$/);
    if (!deviceMatch) {
      sendJson(response, 404, { error: 'Endpoint không tồn tại.' });
      return;
    }

    const serial = decodeURIComponent(deviceMatch[1]);
    const op = deviceMatch[2];
    if (!SERIAL_RE.test(serial)) {
      sendJson(response, 400, { error: 'Serial thiết bị không hợp lệ.' });
      return;
    }

    if (request.method === 'GET' && op === 'size') {
      const size = await getScreenSize(serial);
      sendJson(response, 200, size);
      return;
    }

    if (request.method === 'GET' && op === 'screenshot') {
      const png = await runAdb(['-s', serial, 'exec-out', 'screencap', '-p'], { binary: true, timeout: 12000 });
      response.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': png.length });
      response.end(png);
      return;
    }

    if (request.method === 'POST' && op === 'control') {
      const body = await readJsonBody(request);
      const action = String(body.action ?? '');

      if (action === 'tap') {
        const size = await getScreenSize(serial);
        const x = typeof body.xPct === 'number'
          ? Math.round(Math.max(0, Math.min(1, body.xPct)) * size.width)
          : Math.round(Number(body.x));
        const y = typeof body.yPct === 'number'
          ? Math.round(Math.max(0, Math.min(1, body.yPct)) * size.height)
          : Math.round(Number(body.y));
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
          sendJson(response, 400, { error: 'Tọa độ tap không hợp lệ.' });
          return;
        }
        await runAdb(['-s', serial, 'shell', 'input', 'tap', String(x), String(y)]);
        sendJson(response, 200, { ok: true, action: 'tap', x, y });
        return;
      }

      if (action === 'swipe') {
        const size = await getScreenSize(serial);
        const toCoord = (pct, px, max) => (typeof pct === 'number'
          ? Math.round(Math.max(0, Math.min(1, pct)) * max)
          : Math.round(Number(px)));
        const x1 = toCoord(body.x1Pct, body.x1, size.width);
        const y1 = toCoord(body.y1Pct, body.y1, size.height);
        const x2 = toCoord(body.x2Pct, body.x2, size.width);
        const y2 = toCoord(body.y2Pct, body.y2, size.height);
        const duration = Math.max(80, Math.min(2000, Math.round(Number(body.durationMs ?? 280))));
        if (![x1, y1, x2, y2].every(Number.isFinite)) {
          sendJson(response, 400, { error: 'Tọa độ swipe không hợp lệ.' });
          return;
        }
        await runAdb(['-s', serial, 'shell', 'input', 'swipe', String(x1), String(y1), String(x2), String(y2), String(duration)]);
        sendJson(response, 200, { ok: true, action: 'swipe', x1, y1, x2, y2, duration });
        return;
      }

      if (action === 'key') {
        const keycode = String(body.keycode ?? '').toUpperCase();
        if (!ALLOWED_KEYS.has(keycode)) {
          sendJson(response, 400, { error: `Phím không được hỗ trợ: ${keycode}` });
          return;
        }
        await runAdb(['-s', serial, 'shell', 'input', 'keyevent', `KEYCODE_${keycode}`]);
        sendJson(response, 200, { ok: true, action: 'key', keycode });
        return;
      }

      if (action === 'wake') {
        await runAdb(['-s', serial, 'shell', 'input', 'keyevent', 'KEYCODE_WAKEUP']);
        await runAdb(['-s', serial, 'shell', 'wm', 'dismiss-keyguard']).catch(() => {});
        sendJson(response, 200, { ok: true, action: 'wake' });
        return;
      }

      if (action === 'text') {
        const text = String(body.text ?? '').slice(0, 500);
        if (!text) {
          sendJson(response, 400, { error: 'Nội dung văn bản rỗng.' });
          return;
        }
        await runAdb(['-s', serial, 'shell', 'input', 'text', escapeAdbText(text)]);
        if (body.submit) {
          await runAdb(['-s', serial, 'shell', 'input', 'keyevent', 'KEYCODE_ENTER']);
        }
        sendJson(response, 200, { ok: true, action: 'text', length: text.length });
        return;
      }

      sendJson(response, 400, { error: `Hành động không hỗ trợ: ${action}` });
      return;
    }

    sendJson(response, 405, { error: 'Phương thức không hỗ trợ.' });
  } catch (error) {
    sendJson(response, 502, { error: error instanceof Error ? error.message : 'Lỗi thực thi ADB.' });
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log('');
  console.log('==============================================================');
  console.log('  PHONE COMMANDER — AUTHENTICATED ADB BRIDGE v2 (CONTROL ON)');
  console.log('==============================================================');
  console.log(`  Bridge URL     : http://127.0.0.1:${port}`);
  console.log(`  Bridge Token   : ${bridgeToken}`);
  console.log(`  Allowed Origins: ${[...allowedOrigins].join(', ')}`);
  console.log('--------------------------------------------------------------');
  console.log('  Huong dan:');
  console.log('  1. Mo https://phone-commander-uat.vercel.app/remote (hoac localhost:3000/remote)');
  console.log('  2. Dan Bridge Token vao muc "Dieu khien ADB truc tiep qua Bridge"');
  console.log('  3. Muon dieu khien tu xa qua Internet: chay them cloudflared/ngrok toi port', port);
  console.log('==============================================================');
  console.log('');
});
