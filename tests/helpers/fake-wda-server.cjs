'use strict';
// A real HTTP server on 127.0.0.1:<port> that implements the WebDriverAgent endpoints the driver uses.
// Unknown endpoints answer 404 (like WDA), so a wrong URL/verb fails the test.
const http = require('node:http');

class FakeWdaServer {
  /** @param {{ port: number, name?: string, latencyMs?: number }} o */
  constructor(o) {
    this.port = o.port; this.name = o.name ?? `iPhone:${o.port}`; this.latencyMs = o.latencyMs ?? 0;
    this.requests = [];            // { method, path, body, at }
    this.sessionId = `SID-${o.port}`;
    this.hang = false;             // when true, requests never get a response (simulates a dead tunnel)
    this.failWith = null;          // e.g. 500 -> answer with that status
    this.sockets = new Set();
    this.server = http.createServer((req, res) => this.onRequest(req, res));
    this.server.on('connection', s => { this.sockets.add(s); s.on('close', () => this.sockets.delete(s)); });
  }
  listen() { return new Promise((res, rej) => { this.server.once('error', rej); this.server.listen(this.port, '127.0.0.1', res); }); }
  close() { for (const s of this.sockets) s.destroy(); return new Promise(res => this.server.close(res)); }
  paths() { return this.requests.map(r => `${r.method} ${r.path}`); }
  find(re) { return this.requests.filter(r => re.test(`${r.method} ${r.path}`)); }

  onRequest(req, res) {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', async () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      let body; try { body = raw ? JSON.parse(raw) : undefined; } catch { body = { __invalid_json: raw }; }
      const path = req.url.split('?')[0];
      this.requests.push({ method: req.method, path, body, at: Date.now() });
      if (this.hang) return; // never answer
      if (this.latencyMs) await new Promise(r => setTimeout(r, this.latencyMs));
      const send = (status, json) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(json)); };
      if (this.failWith) return send(this.failWith, { value: { error: 'unknown error', message: 'simulated WDA failure' } });
      const sid = this.sessionId, s = `/session/${sid}`;
      const key = `${req.method} ${path}`;
      if (key === 'GET /status') return send(200, { value: { ready: true, message: 'WebDriverAgent is ready to accept commands', os: { name: 'iOS', version: '17.4' }, device: 'iphone' }, sessionId: null });
      if (key === 'POST /session') return send(200, { value: { sessionId: sid, capabilities: { device: 'iphone' } }, sessionId: sid });
      if (key === `GET ${s}/window/size`) return send(200, { value: { width: 390, height: 844 }, sessionId: sid });
      if (key === `POST ${s}/element`) return send(200, { value: { ELEMENT: 'E1', 'element-6066-11e4-a52e-4f735466cecf': 'E1' }, sessionId: sid });
      if (key === `POST ${s}/element/E1/click`) return send(200, { value: null, sessionId: sid });
      if (key === `POST ${s}/wda/apps/launch` || key === `POST ${s}/wda/tap/0` || key === `POST ${s}/wda/dragfromtoforduration`
        || key === `POST ${s}/wda/keys` || key === `POST ${s}/wda/pressButton`
        || key === 'POST /wda/homescreen' || key === 'POST /wda/lock' || key === 'POST /wda/unlock') return send(200, { value: null, sessionId: sid });
      return send(404, { value: { error: 'unknown command', message: `Unhandled endpoint: ${key}` } });
    });
  }
}
module.exports = { FakeWdaServer };
