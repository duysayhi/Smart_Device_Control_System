const { app, BrowserWindow, Menu, dialog, ipcMain, safeStorage, shell } = require('electron');
const { spawn } = require('node:child_process');
const { createServer } = require('node:net');
const { createHash } = require('node:crypto');
const { existsSync, mkdirSync } = require('node:fs');
const { cp, mkdir, mkdtemp, readFile, writeFile, rename, rm } = require('node:fs/promises');
const { basename, join } = require('node:path');
const { tmpdir } = require('node:os');
const { setTimeout: delay } = require('node:timers/promises');
const { isAdminLaunch, localAdminUrl } = require('./agent-web-admin.cjs');
const { updateNow, showUpdateResult } = require('./windows-update.cjs');

const smokeReport = process.env.PHONE_COMMANDER_DESKTOP_SMOKE;
if (smokeReport) {
  const profile = join(tmpdir(), `phone-commander-smoke-${process.pid}`);
  mkdirSync(profile, { recursive: true });
  app.setPath('userData', profile);
  app.disableHardwareAcceleration();
}
app.setAppUserModelId('PhoneCommander.Desktop');
const packagedServerRoot = join(process.resourcesPath, 'phone-commander-server');
let serverRoot = packagedServerRoot;
const androidTools = join(process.resourcesPath, 'android-tools');
const bundledAdb = join(androidTools, 'adb.exe');
const bundledScrcpy = join(androidTools, 'scrcpy.exe');
const preferencesFile = join(app.getPath('userData'), 'connections.json');
const keyPattern = /^[A-Za-z0-9._-]{20,512}$/;
const setupPage = join(__dirname, 'setup.html');
const webPreferences = { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false };
const supportOrigin = 'https://phone-commander-uat.vercel.app';
const supportPage = new URL('/remote#thiet-bi', supportOrigin).href;
const returnToAgent = new URL('/_desktop/agent', supportOrigin).href;
const customerPage = new URL('/remote/phone', supportOrigin).href;
const supportPartition = 'persist:phone-commander-support';
let dashboard;
let settings;
let supportWindow;
let backend;
let preferences = {};
let stopping = false;
let stopped = false;
let openAdminPending = isAdminLaunch(process.argv);
let openWebAdmin;

async function prepareStoreRuntime() {
  const marker = join(__dirname, 'msix-runtime.json');
  if (!existsSync(marker)) return;
  const { id } = JSON.parse(await readFile(marker, 'utf8'));
  if (!/^[a-f0-9]{16}$/.test(id)) throw Error('Gói Microsoft Store có cấu hình runtime không hợp lệ.');
  const directory = join(app.getPath('userData'), 'store-runtime');
  const destination = join(directory, id);
  if (!existsSync(join(destination, '.ready'))) {
    await mkdir(directory, { recursive: true });
    const pending = await mkdtemp(join(directory, '.pending-'));
    try {
      // The Store package is read-only. Next and the Android worker need a writable runtime.
      await cp(packagedServerRoot, pending, { recursive: true });
      await writeFile(join(pending, '.ready'), id, { flag: 'wx' });
      await rename(pending, destination);
    } catch (error) {
      await rm(pending, { recursive: true, force: true });
      throw error;
    }
  }
  serverRoot = destination;
}

async function readPreferences() {
  try { return JSON.parse(await readFile(preferencesFile, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return {}; throw Error('Không đọc được cài đặt kết nối đã lưu.'); }
}

async function readGeminiKey() {
  if (smokeReport || !preferences.geminiKey) return '';
  try {
    const { result } = await safeStorage.decryptStringAsync(Buffer.from(preferences.geminiKey, 'base64'));
    return result;
  } catch { return ''; }
}

function selectPort() {
  return new Promise((resolve, reject) => {
    const probe = createServer().once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(error => error ? reject(error) : resolve(port));
    });
  });
}

async function startBackend(key) {
  const port = await selectPort();
  const origin = `http://127.0.0.1:${port}`;
  const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1', NODE_ENV: 'production', HOSTNAME: '127.0.0.1', PORT: String(port),
    AI_PROVIDER: 'gemini', GEMINI_API_KEY: key, GOOGLE_API_KEY: '', NEXT_TELEMETRY_DISABLED: '1', VERCEL: '', REMOTE_APP_ORIGIN: '',
    PHONE_COMMANDER_DESKTOP_SESSION: '1', DATABASE_URL: '', REMOTE_DATABASE_URL: '' };
  if (preferences.adbPath && existsSync(preferences.adbPath)) env.ADB_PATH = preferences.adbPath;
  else if (existsSync(bundledAdb)) env.ADB_PATH = bundledAdb;
  if (existsSync(bundledScrcpy)) env.SCRCPY_PATH = bundledScrcpy;
  backend = spawn(process.execPath, [join(serverRoot, 'server.js')], { cwd: serverRoot, env, windowsHide: true, stdio: smokeReport ? 'inherit' : 'ignore' });
  let startError;
  backend.once('error', error => { startError = error; });
  const until = Date.now() + 90000;
  while (Date.now() < until) {
    if (startError || backend.exitCode !== null) throw Error('Máy chủ đi kèm không khởi động được.');
    let response;
    try {
      response = await fetch(`${origin}/api/ai/status`, { signal: AbortSignal.timeout(5000) });
      if (response.ok) {
        const health = await response.json();
        if (health?.application === 'phone-commander' && health.provider === 'gemini') return { origin, health };
      }
    } catch { /* The backend can still be starting. */ }
    if (response?.status >= 500) throw Error(`Máy chủ đi kèm gặp lỗi khi khởi động (HTTP ${response.status}).`);
    await delay(300);
  }
  throw Error('Máy chủ đi kèm khởi động quá thời gian.');
}

async function stopPackagedWorker() {
  const id = createHash('sha256').update(serverRoot.toLowerCase()).digest('hex').slice(0, 20);
  const addressFile = join(tmpdir(), `phone-commander-runtime-${id}`, 'address.json');
  // A detached worker can still be starting, and its previous address can be stale.
  const deadline = Date.now() + 7500;
  while (Date.now() < deadline) {
    try {
      const { port, token, protocol } = JSON.parse(await readFile(addressFile, 'utf8'));
      if (protocol === 1 && Number.isInteger(port) && port >= 1024 && port <= 65535 && /^[a-f0-9]{64}$/.test(token)) {
        const response = await fetch(`http://127.0.0.1:${port}/shutdown`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ cancelActive: true }), signal: AbortSignal.timeout(1000) });
        await response.arrayBuffer();
        if (response.ok || response.status === 409) return;
      }
    } catch { /* Wait for a newly started worker to publish a reachable address. */ }
    await delay(200);
  }
}

async function stopDesktopServices() {
  // Stop dashboard requests before the worker shuts down, otherwise polling can start it again.
  if (supportWindow && !supportWindow.isDestroyed()) supportWindow.destroy();
  if (dashboard && !dashboard.isDestroyed()) dashboard.destroy();
  if (backend) {
    backend.kill();
    await stopPackagedWorker();
  }
}

function openSettings() {
  if (settings && !settings.isDestroyed()) return settings.focus();
  settings = new BrowserWindow({ title: 'Cài đặt Phone Commander', parent: dashboard, modal: true,
    width: 560, height: 550, autoHideMenuBar: true, show: false, resizable: false,
    webPreferences: { ...webPreferences, preload: join(__dirname, 'settings-preload.cjs') } });
  settings.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  settings.webContents.on('will-navigate', event => event.preventDefault());
  settings.once('ready-to-show', () => settings?.show());
  settings.on('closed', () => { settings = undefined; });
  void settings.loadFile(setupPage);
}

function openRemoteSupport(page = supportPage) {
  if (supportWindow && !supportWindow.isDestroyed()) {
    supportWindow.show();
    supportWindow.focus();
    if (supportWindow.webContents.getURL() !== page) void supportWindow.loadURL(page).catch(() => undefined);
    return;
  }
  const window = new BrowserWindow({
    title: 'Phone Commander · Hỗ trợ từ xa',
    width: 1160, height: 820, minWidth: 760, minHeight: 580,
    parent: dashboard, autoHideMenuBar: true, show: !smokeReport,
    webPreferences: { ...webPreferences, partition: supportPartition },
  });
  supportWindow = window;
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  const sameSupportOrigin = url => Boolean(url) && URL.canParse(url) && new URL(url).origin === supportOrigin;
  const restrictNavigation = event => {
    if (event.url === returnToAgent && event.isMainFrame !== false) {
      event.preventDefault();
      window.close();
      dashboard?.show();
      dashboard?.focus();
      return;
    }
    if (!sameSupportOrigin(event.url)) event.preventDefault();
  };
  window.webContents.on('will-frame-navigate', restrictNavigation);
  window.webContents.on('will-redirect', restrictNavigation);
  const supportSession = window.webContents.session;
  supportSession.setPermissionCheckHandler((contents, permission, requestingOrigin) =>
    contents === window.webContents && permission === 'clipboard-sanitized-write' && sameSupportOrigin(requestingOrigin));
  supportSession.setPermissionRequestHandler((contents, permission, respond, details) =>
    respond(contents === window.webContents && permission === 'clipboard-sanitized-write' && sameSupportOrigin(details.requestingUrl)));
  window.once('closed', () => { supportWindow = undefined; });
  void window.loadURL(page).catch(error => {
    if (window.isDestroyed()) return;
    if (!smokeReport) dialog.showErrorBox('Hỗ trợ từ xa', 'Không mở được dịch vụ hỗ trợ. Kiểm tra Internet rồi thử lại.');
    else console.error('Support window load failed:', error.code ?? 'UNKNOWN');
    window.destroy();
  });
}

async function checkPackagedEndpoint(origin, path, { readJson = false, ...options } = {}) {
  try {
    const response = await fetch(`${origin}${path}`, { ...options, signal: AbortSignal.timeout(75000) });
    return { ok: response.ok, status: response.status, data: readJson && response.ok ? await response.json() : undefined };
  } catch (error) {
    throw new Error(`Kiểm tra ${path}: ${error.message}`, { cause: error });
  }
}

function handleSettings(name, callback) {
  ipcMain.handle(name, (event, value) => {
    if (!settings || event.sender !== settings.webContents || event.senderFrame !== settings.webContents.mainFrame) {
      throw Error('Cửa sổ cài đặt không hợp lệ.');
    }
    return callback(value);
  });
}

handleSettings('settings:get', () => ({ configured: Boolean(preferences.geminiKey),
  adbPath: preferences.adbPath && existsSync(preferences.adbPath) ? preferences.adbPath : '',
  androidBundled: existsSync(bundledAdb) && existsSync(bundledScrcpy),
}));
handleSettings('settings:adb', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(settings, { title: 'Chọn adb.exe từ Android SDK Platform-Tools',
    filters: [{ name: 'ADB', extensions: ['exe'] }], properties: ['openFile'] });
  if (canceled) return '';
  if (basename(filePaths[0]).toLowerCase() !== 'adb.exe') throw Error('Vui lòng chọn đúng tệp adb.exe.');
  return filePaths[0];
});
handleSettings('settings:save', async ({ key, adbPath }) => {
  if (typeof key !== 'string' || typeof adbPath !== 'string') throw Error('Dữ liệu cài đặt không hợp lệ.');
  if (adbPath && (basename(adbPath).toLowerCase() !== 'adb.exe' || !existsSync(adbPath))) throw Error('Không tìm thấy tệp adb.exe.');
  const next = { ...preferences, adbPath };
  if (key) {
    if (!keyPattern.test(key)) throw Error('Định dạng khóa Gemini không hợp lệ.');
    if (!await safeStorage.isAsyncEncryptionAvailable()) throw Error('Windows chưa cho phép lưu khóa đã mã hóa.');
    next.geminiKey = (await safeStorage.encryptStringAsync(key)).toString('base64');
  }
  const pendingFile = preferencesFile + '.tmp';
  await writeFile(pendingFile, JSON.stringify(next));
  await rename(pendingFile, preferencesFile);
  app.relaunch();
  app.quit();
});
handleSettings('settings:google', () => shell.openExternal('https://aistudio.google.com/app/apikey'));
handleSettings('settings:android', () => shell.openExternal('https://developer.android.com/tools/releases/platform-tools'));

async function start() {
  preferences = smokeReport ? {} : await readPreferences();
  const key = await readGeminiKey();
  dashboard = new BrowserWindow({ title: 'Phone Commander', width: 1440, height: 960, minWidth: 780, minHeight: 570,
    show: false, webPreferences: smokeReport ? { ...webPreferences, backgroundThrottling: false } : webPreferences });
  if (!smokeReport) {
    await dashboard.loadFile(join(__dirname, 'startup.html'));
    dashboard.show();
  }
  await prepareStoreRuntime();
  const { origin, health } = await startBackend(key);
  openWebAdmin = () => void shell.openExternal(localAdminUrl(origin)).catch(() => {
    dialog.showErrorBox('Quản trị tài khoản Agent', 'Không mở được trình duyệt mặc định.');
  });
  if (openAdminPending && !smokeReport) {
    openAdminPending = false;
    openWebAdmin();
  }
  const dashboardStyle = await readFile(join(__dirname, 'dashboard.css'), 'utf8');
  let dashboardStyleReady;
  dashboard.webContents.on('dom-ready', () => {
    if (new URL(dashboard.webContents.getURL()).origin === origin) {
      dashboardStyleReady = dashboard.webContents.insertCSS(dashboardStyle).catch(() => undefined);
    }
  });
  const restrictNavigation = event => {
    if (new URL(event.url).origin !== origin) event.preventDefault();
  };
  dashboard.webContents.on('will-frame-navigate', restrictNavigation);
  dashboard.webContents.on('will-redirect', restrictNavigation);
  const supportAction = new URL('/_desktop/remote-support', origin).href;
  const customerAction = new URL('/_desktop/remote-customer', origin).href;
  const accountAction = new URL('/_desktop/account', origin).href;
  dashboard.webContents.setWindowOpenHandler(({ url }) => {
    if (new URL(dashboard.webContents.getURL()).origin === origin) {
      if (url === supportAction) openRemoteSupport();
      if (url === accountAction) openWebAdmin();
      if (url === customerAction) {
        void shell.openExternal(customerPage).catch(() => {
          dialog.showErrorBox('App Khách hàng', 'Không mở được trang tải app khách.');
        });
      }
    }
    return { action: 'deny' };
  });
  dashboard.webContents.session.setPermissionRequestHandler((contents, permission, respond, details) => {
    respond(contents === dashboard.webContents && details.requestingUrl?.startsWith(`${origin}/`) &&
      permission === 'media' && details.mediaTypes?.every(type => type === 'audio') === true);
  });
  const demoUrl = new URL('/fleet-demo.html?embedded=1&usb=1', origin).href;
  const openDashboardPage = url => {
    void dashboard.loadURL(url).catch(() => dialog.showErrorBox('Phone Commander', 'Không mở được trang này.'));
  };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Phone Commander', submenu: [
      { label: 'Cài đặt kết nối', click: openSettings },
      { label: 'Hỗ trợ từ xa', click: () => openRemoteSupport() },
      { label: 'Quản trị tài khoản Agent trên web', click: openWebAdmin },
      { label: 'Cập nhật ngay', click: () => void updateNow(dashboard) },
      { label: 'Bảng giá', click: () => openDashboardPage(new URL('/bang-gia', origin).href) },
      { role: 'quit', label: 'Thoát' },
    ] },
    { label: 'Giao diện', submenu: [{ role: 'reload', label: 'Tải lại' }, { role: 'togglefullscreen', label: 'Toàn màn hình' }] },
    { label: 'Demo 100 máy', submenu: [
      { label: 'Mở demo mô phỏng', click: () => openDashboardPage(demoUrl) },
      { label: 'Về bảng điều khiển Agent', click: () => openDashboardPage(origin) },
    ] },
  ]));
  const workspace = smokeReport ? await checkPackagedEndpoint(origin, '/api/auth', { readJson: true }) : undefined;
  await dashboard.loadURL(origin);
  if (!smokeReport) void showUpdateResult(dashboard).catch(() => undefined);
  if (smokeReport) {
    await dashboardStyleReady;
    const welcomeDesignReady = await dashboard.webContents.executeJavaScript(`(async () => {
      const until = Date.now() + 15000;
      while (Date.now() < until) {
        const welcome = document.querySelector('main.pc-studio-shell > section.pc-studio-card');
        if (welcome && getComputedStyle(welcome.parentElement).getPropertyValue('--pc-welcome-design').trim() === '1' &&
            getComputedStyle(welcome).borderTopWidth === '0px' && getComputedStyle(welcome).backgroundColor === 'rgba(0, 0, 0, 0)') return true;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      return false;
    })()`);
    const sessionProtected = (await checkPackagedEndpoint(origin, '/api/workspace')).status === 401;
    const smokeEmail = `desktop-smoke-${process.pid}@example.test`;
    const login = await fetch(`${origin}/api/auth`, {
      method: 'POST', headers: { origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'REGISTER', email: smokeEmail, password: 'desktop-only-test-password' }),
      signal: AbortSignal.timeout(20000),
    });
    if (!login.ok || !sessionProtected) throw Error('Không tạo được tài khoản QA desktop hoặc API chưa yêu cầu đăng nhập.');
    await dashboard.loadURL(new URL('/login', origin).href);
    await dashboardStyleReady;
    const loginDesignReady = await dashboard.webContents.executeJavaScript(
      "getComputedStyle(document.querySelector('.pc-login-form-glass')).getPropertyValue('--pc-login-design').trim() === '1'",
    );
    await dashboard.webContents.executeJavaScript(`(async () => {
      const until = Date.now() + 15000;
      while (Date.now() < until) {
        if ([...document.querySelectorAll('a[href="/"]')].some(link => link.textContent.trim() === 'Về Agent')) break;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      for (const [type, value] of [['email', ${JSON.stringify(smokeEmail)}], ['password', 'desktop-only-test-password']]) {
        const input = document.querySelector('form input[type="' + type + '"]');
        setter.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      document.querySelector('form button[type="submit"]').click();
    })()`);
    const authenticatedDashboard = await dashboard.webContents.executeJavaScript(`(async () => {
      const until = Date.now() + 15000;
      while (Date.now() < until) {
        if (document.querySelector('header button[aria-label="Đăng xuất"]')) return true;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      return false;
    })()`);
    if (!authenticatedDashboard) throw Error('Dashboard không mở sau khi đăng nhập.');
    const [browserSession] = await dashboard.webContents.session.cookies.get({ url: origin, name: 'pc_session' });
    if (!browserSession?.httpOnly) throw Error('Phiên Electron chưa lưu cookie HttpOnly.');
    const authenticatedHeaders = { cookie: 'pc_session=' + browserSession.value };
    const admin = await checkPackagedEndpoint(origin, '/api/agent-admin', { headers: authenticatedHeaders, readJson: true });
    const agentAdminReady = admin.ok && admin.data.users.some(user => user.email === smokeEmail && user.admin === true);
    const body = await dashboard.webContents.executeJavaScript('document.body.innerText');
    const currentDashboard = await dashboard.webContents.executeJavaScript('Boolean(document.querySelector(".pc-studio-shell"))');
    const voiceEntryReady = await dashboard.webContents.executeJavaScript(`
      [...document.querySelectorAll('form button')].some(button => button.textContent.trim() === 'Nói lệnh')
    `);
    const roundedDashboard = await dashboard.webContents.executeJavaScript(`
      getComputedStyle(document.querySelector('.pc-studio-card')).borderTopLeftRadius === '20px'
    `);
    // Finish the first ADB scan before the other checks start using the daemon.
    const readDevices = () => checkPackagedEndpoint(origin, '/api/devices', {
      readJson: true, headers: authenticatedHeaders,
    });
    let devices = await readDevices();
    if (devices.status === 503) {
      await delay(1000);
      devices = await readDevices();
    }
    const [agent, disconnected, fleet] = await Promise.all([
      checkPackagedEndpoint(origin, '/api/unified-agent', { headers: authenticatedHeaders }),
      checkPackagedEndpoint(origin, '/api/devices/pc-package-probe-not-connected/remote', {
        method: 'POST', headers: { ...authenticatedHeaders, origin },
      }),
      checkPackagedEndpoint(origin, '/api/fleet', { headers: { ...authenticatedHeaders, origin }, readJson: true }),
    ]);
    const androidReady = devices.ok && devices.data?.success === true && disconnected.status === 409;
    const androidProbe = { devicesStatus: devices.status, disconnectedStatus: disconnected.status };
    const marker = 'Phone Commander secure storage check';
    const encryptionReady = await safeStorage.isAsyncEncryptionAvailable() &&
      (await safeStorage.decryptStringAsync(await safeStorage.encryptStringAsync(marker))).result === marker;
    const fleetReady = fleet.ok && fleet.data.success === true;
    const workspaceReady = workspace?.ok && workspace.data.dbEngine === 'pglite';
    await dashboard.loadURL(new URL('/?tab=remote', origin).href);
    const supportReady = await dashboard.webContents.executeJavaScript(`(async () => {
      const until = Date.now() + 15000;
      while (Date.now() < until) {
        if (document.querySelector('a[href="/_desktop/remote-support"]')?.target === '_blank' &&
            document.querySelector('a[href="/_desktop/remote-customer"]')?.target === '_blank') return true;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      return false;
    })()`);
    let supportLiveReady;
    if (supportReady && process.env.PHONE_COMMANDER_DESKTOP_SUPPORT_SMOKE_LIVE === '1') {
      await dashboard.webContents.executeJavaScript('document.querySelector(\'a[href="/_desktop/remote-support"]\').click()', true);
      const until = Date.now() + 30000;
      while (Date.now() < until && !supportLiveReady) {
        if (supportWindow && !supportWindow.isDestroyed() && supportWindow.webContents.getURL().startsWith(supportOrigin + '/')) {
          supportLiveReady = await supportWindow.webContents.executeJavaScript(
            'Boolean(document.querySelector(\'form input[type="password"]\'))',
          ).catch(() => false);
        }
        if (!supportLiveReady) await delay(200);
      }
      supportLiveReady = Boolean(supportLiveReady);
      supportWindow?.destroy();
    }
    await dashboard.loadURL(demoUrl);
    const demoReady = await dashboard.webContents.executeJavaScript(`(async () => {
      if (document.querySelectorAll('.tile.android').length !== 60 ||
          document.querySelectorAll('.tile.ios').length !== 40) return false;
      const connect = document.querySelector('#connect');
      const originalFetch = window.fetch;
      let reads = 0;
      let screenshots = 0;
      const commands = [];
      const canvas = document.createElement('canvas');
      canvas.width = 210;
      canvas.height = 460;
      const context = canvas.getContext('2d');
      context.fillStyle = '#146a55';
      context.fillRect(0, 0, canvas.width, canvas.height);
      const image = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg'));
      let devices = [
        { serial: '192.0.2.1:5555', connectionType: 'Wi-Fi', status: 'device' },
        { serial: 'emulator-5554', connectionType: 'USB', status: 'device' },
        { serial: 'usb-fixture', connectionType: 'USB', status: 'unauthorized' },
      ];
      window.fetch = (url, options) => {
        if (url === '/api/devices/usb-fixture/screenshot?width=720') {
          screenshots += 1;
          return Promise.resolve(new Response(image));
        }
        if (url === '/api/devices/usb-fixture/control' && options?.method === 'POST') {
          commands.push(JSON.parse(options.body));
          return Promise.resolve(Response.json({ ok: true }));
        }
        if (url.startsWith('/api/devices/')) {
          return Promise.reject(new Error('Unexpected device endpoint during demo smoke test'));
        }
        if (url !== '/api/devices') return originalFetch(url, options);
        reads += 1;
        return Promise.resolve(new Response(JSON.stringify({ devices })));
      };
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      const waitFor = async (check, timeout = 10000) => {
        const until = performance.now() + timeout;
        while (!check() && performance.now() < until) await new Promise(resolve => setTimeout(resolve, 50));
        return Boolean(check());
      };
      window.__demoSmokePhase = 'waiting-usb';
      if (!await waitFor(() => reads > 0 && connect.disabled && document.querySelectorAll('.tile.offline').length === 100)) return false;
      const firstIos = document.querySelector('.tile.ios');
      const firstAndroid = document.querySelector('.tile.android');
      const detail = document.querySelector('#detail');
      const preview = document.querySelector('#preview');
      firstIos.click();
      window.__demoSmokePhase = 'offline-preview';
      if (!detail.open || !preview.classList.contains('home')) return false;
      preview.querySelector('[data-screen="settings"]').click();
      await frame();
      if (!preview.textContent.includes('Wi-Fi')) return false;
      document.querySelector('#detail-scroll').click();
      await frame();
      if (!preview.textContent.includes('Trợ năng') || !connect.disabled || !document.querySelector('#counts').textContent.startsWith('0/100')) return false;
      detail.close();
      firstAndroid.click();
      if (!preview.classList.contains('android') || !preview.classList.contains('home')) return false;
      detail.close();
      firstIos.click();
      if (!preview.textContent.includes('Trợ năng')) return false;
      document.querySelector('#detail-home').click();
      await frame();
      if (!preview.classList.contains('home')) return false;
      detail.close();
      devices = [{ serial: 'usb-fixture', model: 'Android USB QA', connectionType: 'USB', status: 'device' }];
      window.__demoSmokePhase = 'usb-connect';
      if (!await waitFor(() => document.querySelector('#counts').textContent.startsWith('100/100')) ||
          document.querySelectorAll('.tile.live').length !== 1 || !firstAndroid.textContent.includes('USB · Máy thật') ||
          !document.querySelector('#counts').textContent.includes('1 máy thật · 99 mô phỏng')) return false;
      if (!await waitFor(() => !document.querySelector('[data-action=settings]').disabled)) return false;
      window.__demoSmokePhase = 'group-settings';
      document.querySelector('[data-action=settings]').click();
      if (!await waitFor(() => document.querySelectorAll('.tile.settings').length === 99)) return false;
      document.querySelector('[data-action=scroll]').click();
      window.__demoSmokePhase = 'group-scroll';
      if (!await waitFor(() => document.querySelectorAll('.tile.scrolled').length === 99) || screenshots || commands.length) return false;
      document.querySelector('.tile.ios').click();
      window.__demoSmokePhase = 'individual-device';
      document.querySelector('#detail-home').click();
      if (!await waitFor(() => document.querySelector('.tile.ios.home')) || document.querySelectorAll('.tile.home').length !== 1) return false;
      document.querySelector('#preview [data-screen="settings"]').click();
      if (!await waitFor(() => document.querySelector('.tile.ios.settings:not(.scrolled)') &&
          document.querySelectorAll('.tile.scrolled').length === 98)) return false;
      document.querySelector('#detail-scroll').click();
      if (!await waitFor(() => document.querySelectorAll('.tile.scrolled').length === 99) || commands.length) return false;
      document.querySelector('#detail').close();
      document.querySelector('#stress').click();
      window.__demoSmokePhase = 'stress';
      if (!await waitFor(() => document.querySelector('#stress-status').textContent.includes('Hoàn thành 15 lượt'), 65000) ||
          !document.querySelector('#metric-ram').textContent.endsWith('MiB')) return false;
      firstAndroid.click();
      window.__demoSmokePhase = 'usb-fixture-preview';
      if (!await waitFor(() => preview.querySelector('img')?.naturalWidth === 210) ||
          getComputedStyle(detail).borderTopLeftRadius !== '24px') return false;
      const rect = preview.querySelector('img').getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const pointer = (type, clientY) => preview.dispatchEvent(new PointerEvent(type, {
        isPrimary: true, pointerId: 1, button: 0, clientX: x, clientY, pointerType: 'mouse',
      }));
      pointer('pointerdown', y);
      pointer('pointerup', y);
      const home = document.querySelector('#detail-home');
      if (!await waitFor(() => screenshots > 1 && !home.disabled) || commands.length !== 1 ||
          commands[0].action !== 'tap' || Math.abs(commands[0].xPct - 0.5) > 0.01 ||
          Math.abs(commands[0].yPct - 0.5) > 0.01) return false;
      pointer('pointerdown', y + 50);
      pointer('pointerup', y - 50);
      if (!await waitFor(() => commands.length === 2 && !home.disabled) || commands[1].action !== 'swipe' ||
          commands[1].y1Pct <= commands[1].y2Pct) return false;
      home.click();
      if (!await waitFor(() => commands.length === 3 && !home.disabled) || commands[2].keycode !== 'HOME') return false;
      connect.click();
      window.__demoSmokePhase = 'usb-disconnect';
      if (detail.open) return false;
      const previousReads = reads;
      if (!await waitFor(() => reads > previousReads) || document.querySelectorAll('.tile.offline').length !== 100) return false;
      connect.click();
      firstAndroid.click();
      devices = [];
      return await waitFor(() => connect.disabled && !detail.open && document.querySelectorAll('.tile.offline').length === 100) &&
        commands.length === 3 &&
        document.querySelector('#exit').getAttribute('href') === '/';
    })()`);
    const demoProbe = await dashboard.webContents.executeJavaScript(`({
      phase: window.__demoSmokePhase,
      state: document.querySelector('#status')?.textContent,
      workload: document.querySelector('#stress-status')?.textContent,
      commands: document.querySelector('#metric-commands')?.textContent,
    })`);
    const status = { opened: /Phone Commander|Điều phối AI/.test(body), currentDashboard, roundedDashboard, fleetReady, workspaceReady, sessionProtected, authenticatedDashboard, welcomeDesignReady, loginDesignReady, supportReady, supportLiveReady, model: health.cloudModel, demoReady, agentAdminReady,
      demoProbe,
      voiceEntryReady,
      storeRuntimeStaged: serverRoot !== packagedServerRoot,
      provider: health.provider, keyConfigured: health.cloudConfigured, workerReady: agent.ok, androidReady, androidProbe, encryptionReady };
    if (process.env.PHONE_COMMANDER_DESKTOP_BENCHMARK === '1' && currentDashboard && fleetReady && workspaceReady && demoReady) {
      status.benchmark = await require('./fleet-benchmark.cjs').benchmarkFleet(dashboard, origin, smokeReport);
    }
    await dashboard.loadURL(new URL('/login', origin).href);
    status.agentReturnReady = await dashboard.webContents.executeJavaScript(`(async () => {
      const until = Date.now() + 10000;
      while (Date.now() < until) {
        const back = [...document.querySelectorAll('a[href="/"]')].find(link => link.textContent.trim() === 'Về Agent');
        if (back) { back.click(); break; }
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      while (Date.now() < until) {
        if (location.pathname === '/' && document.querySelector('header button[aria-label="Đăng xuất"]')) return true;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      return false;
    })()`);
    await dashboard.webContents.executeJavaScript(`document.querySelector('header button[aria-label="Đăng xuất"]').click()`);
    const logoutDeadline = Date.now() + 15000;
    while (new URL(dashboard.webContents.getURL()).pathname !== '/login' && Date.now() < logoutDeadline) await delay(100);
    status.logoutReady = new URL(dashboard.webContents.getURL()).pathname === '/login' &&
      (await checkPackagedEndpoint(origin, '/api/fleet', { headers: authenticatedHeaders })).status === 401;
    await dashboard.loadURL(new URL('/bang-gia', origin).href);
    status.pricingReady = await dashboard.webContents.executeJavaScript(
      "['Free', 'Pro', 'Team', '149.000', '499.000'].every(label => document.body.innerText.includes(label))",
    );
    await writeFile(smokeReport, JSON.stringify(status), { flag: 'wx' });
    stopping = true;
    await stopDesktopServices();
    stopped = true;
    app.exit(status.opened && status.welcomeDesignReady && status.loginDesignReady && status.roundedDashboard && status.workerReady && status.androidReady && status.encryptionReady && status.demoReady && status.agentAdminReady && status.voiceEntryReady && status.supportReady && status.agentReturnReady && status.pricingReady && status.logoutReady && status.supportLiveReady !== false && !status.keyConfigured ? 0 : 1);
    return;
  }
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_event, args) => {
    if (isAdminLaunch(args)) {
      if (openWebAdmin) openWebAdmin();
      else openAdminPending = true;
      return;
    }
    if (dashboard?.isMinimized()) dashboard.restore();
    dashboard?.show();
    dashboard?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', event => {
    if (stopped || !backend) return;
    event.preventDefault();
    if (stopping) return;
    stopping = true;
    void stopDesktopServices().finally(() => { stopped = true; app.quit(); });
  });
  app.on('will-quit', () => backend?.kill());
  void app.whenReady().then(start).catch(async error => {
    stopping = true;
    await stopDesktopServices();
    if (smokeReport) {
      await writeFile(smokeReport, JSON.stringify({ opened: false, error: error.message }), { flag: 'wx' }).catch(() => {});
    } else dialog.showErrorBox('Không mở được Phone Commander', error.message);
    app.exit(1);
  });
}
