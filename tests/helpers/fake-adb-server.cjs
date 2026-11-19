'use strict';
// A TCP server that speaks the ADB *smart-socket* protocol, so the real adb.exe client can talk to it:
//   ANDROID_ADB_SERVER_PORT=5038 adb devices -l
//   ANDROID_ADB_SERVER_PORT=5038 adb -s <serial> shell <cmd>
// Framing: request = 4 hex digits (payload length) + payload. Reply = "OKAY" | "FAIL"+len+msg.
const net = require('node:net');

const hex4 = n => n.toString(16).padStart(4, '0');
const okay = data => Buffer.from('OKAY' + (data === undefined ? '' : hex4(Buffer.byteLength(data)) + data));
const fail = msg => Buffer.from('FAIL' + hex4(Buffer.byteLength(msg)) + msg);

const MOCK_UI_XML = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="0">
<node text="Đăng nhập" class="android.widget.Button" content-desc="" bounds="[100,1000][980,1160]" />
</hierarchy>`;

class FakeAdbServer {
  /** @param {{ port: number, devices: {serial:string, model?:string, state?:string}[], latencyMs?: number }} o */
  constructor(o) {
    this.port = o.port;
    this.devices = o.devices;
    this.latencyMs = o.latencyMs ?? 0;
    this.requests = [];        // every raw request payload ({ serial, payload, at })
    this.shellCommands = {};   // serial -> [shell command strings] (bytes received after "shell:")
    this.faults = {};          // serial -> { afterCalls, kind: 'hang' | 'drop' }
    this.counts = {};
    this.sockets = new Set();
    this.server = net.createServer(sock => this.onConnection(sock));
  }
  listen() { return new Promise((res, rej) => { this.server.once('error', rej); this.server.listen(this.port, '127.0.0.1', res); }); }
  close() { for (const s of this.sockets) s.destroy(); return new Promise(res => this.server.close(res)); }
  commandsFor(serial) { return this.shellCommands[serial] ?? []; }

  respondShell(cmd) {
    if (cmd.startsWith('wm size')) return 'Physical size: 1080x2400\n';
    if (cmd.startsWith('cat /sdcard/window_dump.xml')) return MOCK_UI_XML;
    if (cmd.startsWith('monkey')) return 'Events injected: 1\n## Network stats: elapsed time=5ms (0ms mobile, 0ms wifi, 5ms not connected)\n';
    if (cmd.startsWith('am broadcast -a ADB_INPUT_B64')) return 'Broadcast completed: result=-1\n';
    return '';
  }

  onConnection(sock) {
    this.sockets.add(sock); sock.on('close', () => this.sockets.delete(sock)); sock.on('error', () => {});
    let buf = Buffer.alloc(0), serial = null, busy = false;
    const pump = async () => {
      if (busy) return; busy = true;
      try {
        while (buf.length >= 4) {
          const len = parseInt(buf.subarray(0, 4).toString('ascii'), 16);
          if (Number.isNaN(len)) { sock.destroy(); return; }
          if (buf.length < 4 + len) break;
          const payload = buf.subarray(4, 4 + len).toString('utf8'); buf = buf.subarray(4 + len);
          this.requests.push({ serial, payload, at: Date.now() });
          if (await this.handle(sock, payload, s => { serial = s; }, () => serial)) return;
        }
      } finally { busy = false; }
    };
    sock.on('data', d => { buf = Buffer.concat([buf, d]); void pump(); });
  }

  /** @returns {Promise<boolean>} true when the connection has been closed */
  async handle(sock, payload, setSerial, getSerial) {
    const known = s => this.devices.find(d => d.serial === s);
    let m;
    if (payload === 'host:version') { sock.write(okay('0029')); sock.end(); return true; } // real server closes after host queries
    if (payload === 'host:devices' || payload === 'host:devices-l') {
      const long = payload.endsWith('-l');
      const text = this.devices.map((d, i) => long
        ? `${d.serial.padEnd(22)} ${d.state ?? 'device'} product:fake model:${d.model ?? 'Fake_Phone'} device:fake transport_id:${i + 1}\n`
        : `${d.serial}\t${d.state ?? 'device'}\n`).join('');
      sock.write(okay(text)); sock.end(); return true;
    }
    if (payload === 'host:features' || /^host-serial:[^:]+:features$/.test(payload)) { sock.write(okay('cmd,stat_v2,ls_v2,fixed_push_mkdir,apex,abb,fixed_push_symlink_timestamp,abb_exec,remount_shell,track_app,sendrecv_v2,sendrecv_v2_brotli,sendrecv_v2_lz4,sendrecv_v2_zstd,sendrecv_v2_dry_run_send,openscreen_mdns,delayed_ack')); sock.end(); return true; }
    if ((m = /^host:(?:tport|transport):(?:serial:)?(.+)$/.exec(payload))) {
      const dev = known(m[1]);
      if (!dev) { sock.write(fail(`device '${m[1]}' not found`)); sock.end(); return true; }
      setSerial(dev.serial);
      sock.write(payload.startsWith('host:tport') ? Buffer.concat([okay(), Buffer.from([1, 0, 0, 0, 0, 0, 0, 0])]) : okay());
      return false;
    }
    if ((m = /^shell:(.*)$/s.exec(payload))) {
      const serial = getSerial();
      (this.shellCommands[serial] ??= []).push(m[1]);
      const n = this.counts[serial] = (this.counts[serial] ?? 0) + 1;
      const fault = this.faults[serial];
      if (fault && n > fault.afterCalls) {
        if (fault.kind === 'drop') { sock.destroy(); return true; }
        return true; // 'hang': keep the socket open and never answer
      }
      if (this.latencyMs) await new Promise(r => setTimeout(r, this.latencyMs));
      sock.write(okay()); sock.write(Buffer.from(this.respondShell(m[1]), 'utf8')); sock.end(); return true;
    }
    sock.write(fail(`unsupported request: ${payload}`)); sock.end(); return true;
  }
}
module.exports = { FakeAdbServer };
