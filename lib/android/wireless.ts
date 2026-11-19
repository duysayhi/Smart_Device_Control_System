import { z } from 'zod';

export function isPrivateIpv4(value: string): boolean {
  const parts = value.split('.');
  if (parts.length !== 4 || parts.some(part => !/^(0|[1-9]\d{0,2})$/.test(part) || Number(part) > 255)) return false;
  const [a, b] = parts.map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}
export const WirelessRequest = z.discriminatedUnion('operation', [
  z.object({ operation: z.literal('pair'), host: z.string().refine(isPrivateIpv4), port: z.number().int().min(1).max(65535), code: z.string().regex(/^\d{6}$/) }).strict(),
  z.object({ operation: z.enum(['connect', 'disconnect']), host: z.string().refine(isPrivateIpv4), port: z.number().int().min(1).max(65535) }).strict(),
]);
type Runner = (args: string[], timeoutMs?: number) => Promise<{ stdout: string; stderr: string }>;

export async function wirelessOperation(input: z.infer<typeof WirelessRequest>, run: Runner) {
  const checked = WirelessRequest.parse(input);
  const endpoint = `${checked.host}:${checked.port}`;
  const args = checked.operation === 'pair' ? ['pair', endpoint, checked.code] : [checked.operation, endpoint];
  let output: string;
  try { output = (await run(args, 20000)).stdout.trim(); }
  catch { throw new Error('Không thể kết nối ADB. Kiểm tra cùng mạng, địa chỉ/cổng và mã ghép đôi trên điện thoại.'); }
  // adb connect can exit 0 even when connection fails. Never report that as success.
  const success = checked.operation === 'pair' ? /successfully paired/i.test(output) :
    checked.operation === 'connect' ? /^(already )?connected to /i.test(output) : /^disconnected /i.test(output);
  if (!success) throw new Error('ADB chưa xác nhận kết nối. Kiểm tra cổng ghép đôi và cổng kết nối là hai cổng khác nhau.');
  return { success: true, operation: checked.operation, endpoint };
}
