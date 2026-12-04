import { createHash } from 'node:crypto';
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve('lib/devices/control-schema.ts');
const map = await import(pathToFileURL(source));
const viewportProfiles = [
  { name: 'portrait-square', box: [420, 400], image: [1080, 1920] },
  { name: 'portrait-wide', box: [960, 420], image: [1080, 1920] },
  { name: 'landscape-tall', box: [480, 640], image: [1920, 1080] },
  { name: 'landscape-wide', box: [960, 400], image: [2560, 1440] },
  { name: 'matched', box: [640, 480], image: [1280, 960] },
  { name: 'small-panel', box: [220, 360], image: [1080, 2340] },
];
const trials = [0.025, 0.08, 0.19, 0.33, 0.5, 0.66, 0.81, 0.92, 0.975];
const result = [];
for (const {name, box, image} of viewportProfiles) {
  const rect = {left: 19, top: 23, width: box[0], height: box[1]};
  const scale = Math.min(rect.width / image[0], rect.height / image[1]);
  const size = image.map(x => x * scale);
  const xr = rect.left + (rect.width - size[0]) / 2;
  const yr = rect.top + (rect.height - size[1]) / 2;
  let matched = 0;
  let expectedNull = 0;
  for (const x of trials) for (const y of trials) {
    const cx = rect.left + x * rect.width;
    const cy = rect.top + y * rect.height;
    const p = [(cx-xr)/size[0], (cy-yr)/size[1]];
    const want = p.some(x => x < 0 || x > 1) ? null : p;
    expectedNull += +(want === null);
    const got = map.computeContainedImageCoords(cx, cy, rect, ...image);
    if (want === null ? got === null : got && Math.abs(got.xPct-want[0]) < 1e-9 && Math.abs(got.yPct-want[1]) < 1e-9) matched += 1;
  }
  result.push({name, box, image, attempts: trials.length**2, matched, expectedNull, contentSize: size});
}
const bins = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
const dimensions = [240,320,420,540,960,1080,1920,2340];
const pixel = dimensions.map(dimension => ({
  dimension,
  attempts: bins.length,
  matched: bins.filter(x => map.mapAxisCoord(x, undefined, dimension) === Math.round(x*(dimension-1))).length,
}));
const report = {
  source: 'lib/devices/control-schema.ts',
  fingerprint: createHash('sha256').update(readFileSync(source)).digest('hex'),
  runtime: process.version,
  contract: 'synthetic numerical inputs; code helper actually executed; no phone driver involved',
  result,
  pixel,
};
const target = process.argv[2];
if (!target) throw new Error('Specify geometry experiment output file');
writeFileSync(target, JSON.stringify(report, null, 2) + '\n');
console.log(result.reduce((n, row) => n + row.matched, 0), '/', result.reduce((n, row) => n + row.attempts, 0),
            'contain checks; pixel', pixel.reduce((n, row) => n + row.matched, 0), '/', pixel.reduce((n, row) => n + row.attempts, 0));
