import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../figures/', import.meta.url));
const figures = JSON.parse(fs.readFileSync(new URL('figure-data.json', import.meta.url), 'utf8'));
fs.mkdirSync(root, { recursive: true });
const escapeXml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const tag = (x, y, value, attrs = '') => '<text x="' + x + '" y="' + y + '" ' + attrs + '>' + escapeXml(value) + '</text>';

for (const [index, [name, title, note, labels, edges]] of figures.entries()) {
  const isChart = edges === undefined;
  const number = String(index + 1).padStart(2, '0');
  const prefix = number + '-' + name;
  const height = isChart ? 164 + labels.length * 41 : 120 + labels.length * 66;
  const header = tag(35, 35, title, 'font-size="28" font-weight="700"') + tag(35, 67, note, 'font-size="18"');
  let contents;
  let mermaid;
  if (isChart) {
    const maxValue = Math.max(...labels.map(([, value]) => value)) > 100 ? 2500 : 100;
    const axisY = height - 38;
    const grid = Array.from({ length: 6 }, (_, i) => {
      const x = 385 + i * 94;
      return '<path d="M' + x + ' 92 V' + axisY + '" stroke="#bbb"/>' + tag(x, axisY + 23, i * maxValue / 5, 'text-anchor="middle" font-size="14"');
    }).join('');
    const bars = labels.map(([label, value], i) => {
      const y = 103 + i * 41;
      const length = 470 * value / maxValue;
      return tag(35, y + 18, label, 'font-size="17"') +
        '<rect x="385" y="' + y + '" width="' + length + '" height="23" fill="#161616"/>' +
        tag(393 + length, y + 17, value, 'font-weight="700" font-size="14"');
    }).join('');
    contents = grid + bars;
    mermaid = 'xychart-beta\n  title "' + title + '"\n  x-axis [' + labels.map(([label]) => '"' + label + '"').join(', ') + ']\n  y-axis 0 --> ' + maxValue + '\n  bar [' + labels.map(([, value]) => value).join(', ') + ']';
  } else {
    const rows = labels.map((label, i) => {
      const y = 90 + i * 66;
      return '<rect x="246" y="' + y + '" width="455" height="44" rx="4" fill="#f8f8f8" stroke="#171717" stroke-width="2"/>' +
        tag(473, y + 28, label, 'text-anchor="middle" font-size="20" font-weight="600"');
    }).join('');
    const paths = edges.map(([a, b], i) => {
      const begin = 112 + a * 66;
      const end = 112 + b * 66;
      const side = a < b ? 701 : 246;
      const lane = a < b ? 745 + i * 17 : 186 - i * 17;
      const d = b === a + 1 ? 'M473 ' + (begin + 22) + ' V' + (end - 23) : 'M' + side + ' ' + begin + ' H' + lane + ' V' + end + ' H' + side;
      return '<path d="' + d + '" fill="none" stroke="#333" stroke-width="2" marker-end="url(#arrow-' + number + ')"/>';
    }).join('');
    contents = paths + rows;
    mermaid = 'flowchart TD\n' + labels.map((label, i) => '  N' + i + '["' + label + '"]').join('\n') + '\n' +
      edges.map(([a, b]) => '  N' + a + ' --> N' + b).join('\n');
  }
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + escapeXml(title) + '" viewBox="0 0 960 ' + height + '" font-family="Segoe UI, Arial, sans-serif"><title>' + escapeXml(title) + '</title><defs><marker id="arrow-' + number + '" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="#333"/></marker></defs><rect x="1" y="1" width="958" height="' + (height - 2) + '" fill="white" stroke="#aaa"/>' + header + contents + '</svg>\n';
  fs.writeFileSync(path.join(root, prefix + '.svg'), svg);
  fs.writeFileSync(path.join(root, prefix + '.mmd'), mermaid + '\n');
}

await import('./diagram-details.mjs');
