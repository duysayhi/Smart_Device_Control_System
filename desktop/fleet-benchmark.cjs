const { writeFile } = require('node:fs/promises');

async function prepareFleetBenchmark() {
  const tiles = [...document.querySelectorAll('.tile')];
  if (tiles.length !== 100) throw new Error('Expected 100 simulated device tiles');
  document.querySelector('#connect').click();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const frames = {};
  for (const width of [180, 360, 720]) {
    canvas.width = width;
    canvas.height = Math.round(width * 19.5 / 9);
    frames[width] = [];
    for (let variant = 0; variant < 6; variant++) {
      const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      gradient.addColorStop(0, `hsl(${205 + variant * 17}, 65%, 42%)`);
      gradient.addColorStop(1, '#111827');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.font = `${Math.floor(width / 11)}px sans-serif`;
      ctx.fillText(`09:4${variant} · Cài đặt`, width * 0.09, width * 0.14);
      for (let row = 0; row < 12; row++) {
        const top = width * (0.24 + row * 0.145);
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(width * 0.08, top, width * 0.84, width * 0.12);
        ctx.fillStyle = `hsl(${(variant * 35 + row * 19) % 360}, 68%, 48%)`;
        ctx.fillRect(width * 0.12, top + width * 0.025, width * 0.065, width * 0.07);
        ctx.fillStyle = '#334155';
        ctx.fillRect(width * 0.23, top + width * 0.045, width * (0.2 + (row % 5) * 0.075), width * 0.02);
      }
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.75));
      if (!blob) throw new Error('Could not encode fixture JPEG');
      frames[width].push(blob);
    }
  }

  const images = tiles.map(tile => {
    tile.style.position = 'relative';
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.style.cssText = 'position:absolute;left:4px;top:4px;width:20px;height:24px;object-fit:cover;border-radius:4px;pointer-events:none';
    tile.append(image);
    return image;
  });
  window.__phoneCommanderBenchmark = { images, frames };
}

async function measureFleetPhase({ name, durationMs }) {
  const { images, frames } = window.__phoneCommanderBenchmark;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const start = performance.now();
  const decodeTimes = [];
  const commands = [];
  let errors = 0;
  let bytes = 0;
  const loadPreview = async (image, index) => {
    const selected = name === 'selected';
    const wifi = index >= 60;
    const width = selected ? (index === 0 ? 720 : 360) : 180;
    const interval = selected ? (wifi ? 6000 : 4000) : (wifi ? 30000 : 20000);
    for (let tick = start, frame = index; tick < start + durationMs; tick += interval, frame++) {
      await wait(Math.max(0, tick - performance.now()));
      const fixture = frames[width][frame % frames[width].length];
      const url = URL.createObjectURL(fixture);
      const issuedAt = performance.now();
      image.src = url;
      bytes += fixture.size;
      try { await image.decode(); decodeTimes.push(performance.now() - issuedAt); }
      catch { errors++; }
      finally { URL.revokeObjectURL(url); }
    }
  };

  const runCommands = async () => {
    for (const [offset, action] of [[5000, 'settings'], [13000, 'scroll'], [21000, 'home']]) {
      await wait(Math.max(0, start + offset - performance.now()));
      const issuedAt = performance.now();
      // Eight workers matches the default Fleet API concurrency. Device delay is a fixture.
      await Promise.all(Array.from({ length: 8 }, async (_, worker) => {
        for (let device = worker; device < images.length; device += 8) await wait(80 + (device % 5) * 20);
      }));
      const displayedAt = performance.now();
      document.querySelector(`[data-action="${action}"]`).click();
      await new Promise(resolve => requestAnimationFrame(resolve));
      commands.push({ action, queueMs: Math.round(displayedAt - issuedAt), uiMs: Math.round(performance.now() - displayedAt),
        devices: Number(document.querySelector('#status').textContent.match(/(\d+)\/100 máy nhận lệnh/)?.[1] ?? 0) });
    }
  };

  await Promise.all([
    wait(durationMs),
    ...(name === 'idle' ? [] : images.map(loadPreview)),
    ...(name === 'selected' ? [runCommands()] : []),
  ]);
  decodeTimes.sort((a, b) => a - b);
  const p95 = decodeTimes[Math.ceil(decodeTimes.length * 0.95) - 1];
  return { durationMs: Math.round(performance.now() - start), frames: decodeTimes.length, errors, bytes,
    decodeP95Ms: typeof p95 === 'number' ? Math.round(p95) : null, commands };
}

async function benchmarkFleet(dashboard, origin, reportPath) {
  await dashboard.loadURL(new URL('/fleet-demo.html?embedded=1', origin).href);
  await dashboard.webContents.executeJavaScript(`(${prepareFleetBenchmark.toString()})()`);
  const result = {};
  for (const phase of [{ name: 'idle', durationMs: 5000 }, { name: 'passive', durationMs: 30000 }, { name: 'selected', durationMs: 30000 }]) {
    await writeFile(`${reportPath}.phase`, phase.name);
    result[phase.name] = await dashboard.webContents.executeJavaScript(`(${measureFleetPhase.toString()})(${JSON.stringify(phase)})`);
  }
  await writeFile(`${reportPath}.phase`, 'done');
  return result;
}

module.exports = { benchmarkFleet };
