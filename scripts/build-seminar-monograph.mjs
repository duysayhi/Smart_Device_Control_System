import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'docs', 'seminar-monograph');
const output = join(root, 'output', 'pdf');
const technical = process.argv.includes('--technical');
const compact = process.argv.includes('--seminar-300');
const seminar = compact || process.argv.includes('--seminar-450');
const modelSheets = process.argv.find(arg => arg.startsWith('--model-sheets='))?.split('=')[1] ??
  (compact ? '23' : '37');
if (!/^\d+$/.test(modelSheets) || Number(modelSheets) > 45) {
  throw new Error('Số trang mô hình phải từ 0 đến 45.');
}
const title = technical
  ? 'Phone-Commander-Seminar-Research-Monograph-Evidence'
  : compact ? 'Phone-Commander-Seminar-Chuyen-Khao-300'
    : seminar ? 'Phone-Commander-Seminar-Chuyen-Khao-450'
    : 'Phone-Commander-Seminar-Research-Monograph-Revised';
const through = process.argv.find(arg => arg.startsWith('--through='))?.split('=')[1];
if (through && (!/^\d+$/.test(through) || +through < 1 || +through > 15)) {
  throw new Error('Giá trị --through phải từ 1 đến 15.');
}
const temporary = mkdtempSync(join(tmpdir(), 'pc-monograph-'));
const destination = through ? temporary : output;
mkdirSync(destination, { recursive: true });
const html = join(destination, `${title}.html`);
const pdf = join(destination, `${title}.pdf`);
const python = process.env.MONOGRAPH_PYTHON || (process.platform === 'win32' ? 'python.exe' : 'python3');

function run(exe, args) {
  const processResult = spawnSync(exe, args, { cwd: root, stdio: 'inherit', windowsHide: true });
  if (processResult.error) throw processResult.error;
  if (processResult.status !== 0) throw new Error(`${exe} kết thúc với mã ${processResult.status}.`);
}

run(python, [join(source, 'tools', 'render.py'), source, html, through || 'all',
  technical ? 'technical' : compact ? 'seminar-compact' : seminar ? 'seminar' : 'report', modelSheets]);
if (!process.argv.includes('--html-only')) {
  const browser = [
    process.env.MONOGRAPH_CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium',
  ].find(path => path && existsSync(path));
  if (!browser) throw new Error('Đặt MONOGRAPH_CHROME tới Chromium hoặc Chrome để xuất PDF.');
  const printed = join(temporary, 'printed.pdf');
  function printPdf() {
    run(browser, ['--headless', '--disable-gpu', '--disable-background-networking', '--disable-default-apps', '--no-first-run',
      `--user-data-dir=${join(temporary, 'print-profile')}`, '--no-pdf-header-footer', '--generate-pdf-document-outline',
      `--print-to-pdf=${printed}`, pathToFileURL(html).href]);
    if (!existsSync(printed) || readFileSync(printed).subarray(0, 5).toString() !== '%PDF-') {
      throw new Error('Chromium chưa xuất được PDF hợp lệ.');
    }
  }
  printPdf();
  if (seminar) {
    const contents = ['-X', 'utf8', join(source, 'tools', 'toc-pages.py'), html, printed];
    run(python, contents);
    printPdf();
    run(python, [...contents, '--verify']);
  }
  copyFileSync(printed, pdf);
  run(python, ['-X', 'utf8', join(source, 'tools', 'page-audit.py'), pdf]);
  console.log(`PDF ${pdf} (${statSync(pdf).size} byte)`);
}
console.log(`HTML ${html}`);
