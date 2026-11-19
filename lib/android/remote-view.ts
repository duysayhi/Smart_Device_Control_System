import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';

export async function startRemoteView(serial: string) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(serial)) throw new Error('Serial không hợp lệ.');
  const executable = process.env.SCRCPY_PATH;
  if (!executable || !isAbsolute(executable)) throw new Error('Cần cấu hình SCRCPY_PATH tới scrcpy.exe trên máy chủ.');
  await access(executable);
  return new Promise<{ launched: true }>((resolve, reject) => {
    const child = spawn(process.execPath, [join(process.cwd(), 'scripts', 'remote-view.cjs'), serial], {
      cwd: process.cwd(), env: process.env, detached: true, windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
    const timer = setTimeout(() => {
      if (child.connected) child.send({ cancel: true });
      child.unref(); child.channel?.unref();
      reject(new Error('Không thể mở cửa sổ điều khiển đúng hạn. Kiểm tra thiết bị và scrcpy.'));
    }, 60000);
    child.once('error', () => { clearTimeout(timer); reject(new Error('Không thể khởi động scrcpy.')); });
    child.once('exit', () => { clearTimeout(timer); reject(new Error('Cửa sổ điều khiển chưa khởi động.')); });
    child.once('message', (message: unknown) => {
      clearTimeout(timer);
      if (message && typeof message === 'object' && 'launched' in message && message.launched === true) {
        child.disconnect(); child.unref(); resolve({ launched: true });
      } else {
        child.unref(); child.channel?.unref();
        reject(new Error('Không mở được điều khiển. Thiết bị có thể đang được Agent sử dụng hoặc bị khóa.'));
      }
    });
  });
}
