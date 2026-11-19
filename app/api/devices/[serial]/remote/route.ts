import { isLocalSameOrigin } from '@/lib/android/agent/request-origin';
import { isValidAndroidSerial, listAndroidDevices } from '@/lib/android/adb';
import { startRemoteView } from '@/lib/android/remote-view';

export async function POST(request: Request, context: { params: Promise<{ serial: string }> }) {
  if (!isLocalSameOrigin(request)) return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  const { serial } = await context.params;
  if (!isValidAndroidSerial(serial)) return Response.json({ error: 'Serial không hợp lệ.' }, { status: 400 });
  try {
    if (!(await listAndroidDevices()).some(device => device.serial === serial && device.status === 'device')) return Response.json({ error: 'Thiết bị Android chưa được kết nối/cấp quyền.' }, { status: 409 });
    const result = await startRemoteView(serial);
    return Response.json({ ...result, message: 'Đã khởi chạy cửa sổ scrcpy trên máy chủ. Đóng cửa sổ để trả thiết bị cho Agent.' });
  } catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Không thể mở điều khiển.' }, { status: 409 }); }
}
