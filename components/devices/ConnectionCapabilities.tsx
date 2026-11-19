'use client';
import { useEffect, useState } from 'react';
type Status = { provider: string; cloudModel: string; localModel: string; cloudConfigured: boolean; ios: { message: string } };
export function ConnectionCapabilities() {
  const [status, setStatus] = useState<Status>();
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/ai/status', { signal: controller.signal }).then(response => response.ok ? response.json() : undefined).then(data => { if (!controller.signal.aborted) setStatus(data); }).catch(() => {});
    return () => controller.abort();
  }, []);
  if (!status) return null;
  return <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 mb-4 text-xs space-y-2">
    <p><strong>AI: {status.provider}</strong> · Local: {status.localModel} · Cloud: {status.cloudModel}</p>
    {status.provider === 'local' && <p className="text-emerald-700">Chế độ miễn phí: phân tích lệnh bằng Ollama trên máy, không gọi API AI trả phí. Mở/đóng ứng dụng, phím điều hướng, âm lượng và vuốt cơ bản được phân tích ngay bằng bộ quy tắc.</p>}
    {!status.cloudConfigured && <p className="text-amber-700">Nhận dạng giọng nói hiện dùng cloud và chưa bật. Bạn vẫn có thể nhập lệnh bằng bàn phím; chế độ local không cần API key.</p>}
    {status.cloudConfigured && status.provider !== 'local' && <p className="text-slate-500">Lệnh phức tạp và thông tin giao diện liên quan được gửi tới cloud để phân tích. Hành động vẫn được kiểm tra tại máy chủ trước khi thực thi.</p>}
    <p className="text-slate-600"><strong>iPhone:</strong> {status.ios.message}</p>
    <p className="text-slate-500">Mục tiêu chất lượng 95% chưa được chứng nhận; cần kết quả kiểm thử trên điện thoại thật.</p>
  </div>;
}
