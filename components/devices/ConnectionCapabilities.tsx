'use client';
import { useEffect, useState } from 'react';
type Status = { provider: string; cloudModel: string; localModel: string; cloudConfigured: boolean; speechConfigured: boolean; localServiceReady: boolean; localModelReady: boolean; ios: { message: string } };
export function ConnectionCapabilities() {
  const [status, setStatus] = useState<Status>();
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/ai/status', { signal: controller.signal }).then(response => response.ok ? response.json() : undefined).then(data => { if (!controller.signal.aborted) setStatus(data); }).catch(() => {});
    return () => controller.abort();
  }, []);
  if (!status) return null;
  return <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 mb-4 text-xs space-y-2">
    <p><strong>AI {status.provider === 'gemini' ? 'Gemini' : status.provider}</strong> · {status.provider === 'local' ? status.localModel : status.cloudModel}</p>
    {status.provider === 'local' && status.localModelReady && <p className="text-emerald-700">AI local sẵn sàng: Ollama đã có model {status.localModel}; lệnh cơ bản dùng bộ quy tắc, lệnh cần suy luận được chuyển tới model này.</p>}
    {status.provider === 'local' && !status.localModelReady && <p role="status" className="text-rose-700">{!status.localServiceReady ? 'Ollama chưa phản hồi.' : `Ollama chưa có model ${status.localModel}.`}</p>}
    {status.provider === 'gemini' && !status.cloudConfigured && <p role="status" className="text-rose-700">Thêm GEMINI_API_KEY vào cấu hình máy chủ để dùng Gemini.</p>}
    {!status.speechConfigured && <p className="text-amber-700">Nhận dạng giọng nói chưa được cấu hình. Cậu vẫn có thể nhập lệnh bằng bàn phím.</p>}
    {status.cloudConfigured && status.provider !== 'local' && <p className="text-slate-500">Lệnh phức tạp và thông tin giao diện liên quan được gửi tới cloud để phân tích. Hành động vẫn được kiểm tra tại máy chủ trước khi thực thi.</p>}
    <p className="text-slate-600"><strong>iPhone:</strong> {status.ios.message}</p>
    <p className="text-slate-500">Mục tiêu chất lượng 95% chưa được chứng nhận; cần kết quả kiểm thử trên điện thoại thật.</p>
  </div>;
}
