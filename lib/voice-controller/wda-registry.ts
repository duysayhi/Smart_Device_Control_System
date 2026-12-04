import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const registryPath = join(process.cwd(), 'data', 'ios-wda-endpoints.json');
const MIN_PORT = 1024;
const MAX_PORT = 65535;

export function isValidWdaPort(value: number) {
  return Number.isInteger(value) && value >= MIN_PORT && value <= MAX_PORT;
}

export async function listWdaPorts(): Promise<number[]> {
  try {
    const raw: unknown = JSON.parse(await readFile(registryPath, 'utf8'));
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw.filter((value): value is number => typeof value === 'number' && isValidWdaPort(value)))].sort((a, b) => a - b);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    return [];
  }
}

async function save(ports: number[]) {
  await mkdir(join(process.cwd(), 'data'), { recursive: true });
  const tempPath = `${registryPath}.${process.pid}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(ports, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  await rename(tempPath, registryPath);
}

export async function addWdaPort(port: number) {
  const ports = await listWdaPorts();
  if (!ports.includes(port)) await save([...ports, port].sort((a, b) => a - b));
  return listWdaPorts();
}

export async function removeWdaPort(port: number) {
  const ports = (await listWdaPorts()).filter(existing => existing !== port);
  await save(ports);
  return ports;
}
