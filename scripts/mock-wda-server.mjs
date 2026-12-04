import { createServer } from 'node:http';

const port = Number(process.env.MOCK_WDA_PORT ?? 8100);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('MOCK_WDA_PORT phải là cổng từ 1024 đến 65535.');
}

// Valid 1x1 dark PNG (verified by PNG signature 89 50 4E 47 + IHDR + IDAT + IEND)
const VALID_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

let nextSession = 1;
const sessions = new Set();

const json = (response, status, value) => {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(value));
};

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    request.on('data', (chunk) => {
      total += chunk.length;
      if (total > 16384) {
        reject(new Error('Payload quá lớn'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new Error('JSON payload phải là object'));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new Error('JSON không hợp lệ'));
      }
    });
    request.on('error', reject);
  });
}

const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v);

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`);
  const pathname = url.pathname;
  const method = request.method ?? 'GET';

  try {
    if (method === 'GET' && pathname === '/status') {
      return json(response, 200, {
        value: {
          ready: true,
          message: 'Phone Commander WDA simulator',
          os: { name: 'iOS', version: '27.0-simulated' },
        },
      });
    }

    if (method === 'GET' && pathname === '/screenshot') {
      return json(response, 200, { value: VALID_PNG_BASE64 });
    }

    if (method === 'POST' && pathname === '/session') {
      await readJsonBody(request);
      const sessionId = `simulated-${nextSession++}`;
      sessions.add(sessionId);
      return json(response, 200, {
        sessionId,
        value: { sessionId, capabilities: { platformName: 'iOS' } },
      });
    }

    if (method === 'POST' && (pathname === '/wda/homescreen' || pathname === '/wda/lock' || pathname === '/wda/unlock')) {
      await readJsonBody(request);
      return json(response, 200, { value: null });
    }

    const sessionMatch = pathname.match(/^\/session\/([^/]+)(\/.*)?$/);
    if (sessionMatch) {
      const sid = decodeURIComponent(sessionMatch[1]);
      const sub = sessionMatch[2] || '';
      if (!sessions.has(sid)) {
        return json(response, 404, { value: { error: 'invalid session id', message: `Session '${sid}' không tồn tại.` } });
      }

      if (method === 'DELETE' && sub === '') {
        sessions.delete(sid);
        return json(response, 200, { value: null });
      }

      if (method === 'GET' && sub === '/window/size') {
        return json(response, 200, { value: { width: 390, height: 844 } });
      }

      if (method === 'POST' && sub === '/element') {
        const body = await readJsonBody(request);
        if (typeof body.using !== 'string' || typeof body.value !== 'string') {
          return json(response, 400, { value: { error: 'invalid argument', message: 'Thiếu using/value cho /element.' } });
        }
        return json(response, 200, { value: { 'element-6066-11e4-a52e-4f735466cecf': 'simulated-element' } });
      }

      if (method === 'POST' && sub === '/wda/tap/0') {
        const body = await readJsonBody(request);
        if (!isFiniteNumber(body.x) || !isFiniteNumber(body.y) || body.x < 0 || body.y < 0 || body.x >= 390 || body.y >= 844) {
          return json(response, 400, { value: { error: 'invalid argument', message: 'Tọa độ tap WDA không hợp lệ.' } });
        }
        return json(response, 200, { value: { x: body.x, y: body.y } });
      }

      if (method === 'POST' && sub === '/wda/dragfromtoforduration') {
        const body = await readJsonBody(request);
        const valid =
          isFiniteNumber(body.fromX) &&
          isFiniteNumber(body.fromY) &&
          isFiniteNumber(body.toX) &&
          isFiniteNumber(body.toY) &&
          isFiniteNumber(body.duration) &&
          body.fromX >= 0 && body.fromX < 390 &&
          body.toX >= 0 && body.toX < 390 &&
          body.fromY >= 0 && body.fromY < 844 &&
          body.toY >= 0 && body.toY < 844 &&
          body.duration > 0 && body.duration <= 5;
        if (!valid) {
          return json(response, 400, { value: { error: 'invalid argument', message: 'Tham số dragfromtoforduration không hợp lệ.' } });
        }
        return json(response, 200, { value: null });
      }

      if (method === 'POST' && sub === '/wda/keys') {
        const body = await readJsonBody(request);
        if (!Array.isArray(body.value) || body.value.length === 0 || !body.value.every((v) => typeof v === 'string')) {
          return json(response, 400, { value: { error: 'invalid argument', message: 'value phải là mảng chuỗi không rỗng.' } });
        }
        return json(response, 200, { value: null });
      }

      if (method === 'POST' && sub === '/wda/pressButton') {
        const body = await readJsonBody(request);
        if (!['home', 'volumeUp', 'volumeDown'].includes(String(body.name ?? ''))) {
          return json(response, 400, { value: { error: 'invalid argument', message: 'Tên phím WDA không hợp lệ.' } });
        }
        return json(response, 200, { value: null });
      }

      if (method === 'POST' && sub === '/wda/apps/launch') {
        const body = await readJsonBody(request);
        if (typeof body.bundleId !== 'string' || !body.bundleId.trim()) {
          return json(response, 400, { value: { error: 'invalid argument', message: 'Thiếu bundleId.' } });
        }
        return json(response, 200, { value: null });
      }

      return json(response, 404, { value: { error: 'unknown command', message: `Không hỗ trợ ${method} ${pathname}` } });
    }

    return json(response, 404, { value: { error: 'unknown command', message: `Không hỗ trợ ${method} ${pathname}` } });
  } catch (err) {
    return json(response, 400, {
      value: { error: 'invalid argument', message: err instanceof Error ? err.message : 'Payload không hợp lệ.' },
    });
  }
});

server.listen(port, '127.0.0.1', () => console.log(`WDA simulator đang chạy tại http://127.0.0.1:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
