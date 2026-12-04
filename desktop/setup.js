const desktop = window.desktopSettings;
const key = document.querySelector('#key');
const adb = document.querySelector('#adb');
const error = document.querySelector('#error');
const save = document.querySelector('#save');
const reportError = issue => { error.textContent = issue.message; };

desktop.get().then(data => {
  adb.value = data.adbPath;
  document.querySelector('#android-status').textContent = data.androidBundled
    ? 'Công cụ kết nối và điều khiển Android có sẵn trong ứng dụng.'
    : 'Chọn ADB trong Tùy chọn nâng cao để kết nối Android.';
  document.querySelector('#key-status').textContent = data.configured ? 'Đã lưu khóa. Bỏ trống để tiếp tục dùng khóa này.' : 'Khóa được mã hóa trong tài khoản Windows của bạn.';
}).catch(reportError);

document.querySelector('#choose').addEventListener('click', async () => {
  try { const path = await desktop.selectAdb(); if (path) adb.value = path; }
  catch (issue) { reportError(issue); }
});
document.querySelector('#google').addEventListener('click', () => void desktop.openGoogle().catch(reportError));
document.querySelector('#android').addEventListener('click', () => void desktop.openAndroid().catch(reportError));
document.querySelector('#reset-adb').addEventListener('click', () => { adb.value = ''; });
document.querySelector('#later').addEventListener('click', () => window.close());
document.querySelector('#connection-form').addEventListener('submit', async event => {
  event.preventDefault();
  error.textContent = '';
  save.disabled = true;
  try { await desktop.save(key.value.trim(), adb.value); }
  catch (issue) { reportError(issue); save.disabled = false; }
});
