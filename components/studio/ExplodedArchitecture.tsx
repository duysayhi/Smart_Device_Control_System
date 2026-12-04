'use client';

import React, { useState } from 'react';

export function ExplodedArchitecture() {
  const [spread, setSpread] = useState(18);
  const [tilt, setTilt] = useState({ rx: 12, ry: -14, rz: 2 });
  const [focusIdx, setFocusIdx] = useState(0);

  const focusLayer = (idx: number) => {
    setFocusIdx(idx);
    setSpread(88);
    setTilt({ rx: 22, ry: -24, rz: 4 });
  };

  const resetLayers = () => {
    setFocusIdx(0);
    setSpread(18);
    setTilt({ rx: 12, ry: -14, rz: 2 });
  };

  const handleStageMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    setFocusIdx(0);
    setSpread(92);
    setTilt({
      rx: 18 - ny * 18,
      ry: -18 + nx * 24,
      rz: 3 + nx * 4,
    });
  };

  return (
    <section id="sec-perspective" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 border-t border-white/[0.06]">
      <div className="grid lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-5 space-y-5">
          <div className="text-xs font-medium text-[#647084] uppercase tracking-widest">
            Cấu trúc ứng dụng hợp nhất
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#f5f7fa] leading-tight">
            Ba lớp vận hành liền mạch trong một cửa sổ.
          </h2>
          <p className="text-sm text-[#9aa3b2] leading-relaxed">
            Mọi tính năng điều phối AI, hỗ trợ khách hàng từ xa và cầu nối thiết bị đều nằm gọn trong một ứng dụng Desktop, không còn cảnh phải chuyển trang hay đăng nhập lại.
          </p>

          <div className="space-y-2.5 pt-1">
            {[
              {
                idx: 1,
                title: '01 · Điều phối AI & Kịch bản tự động',
                desc: 'Ra lệnh tiếng Việt tự nhiên, lập kế hoạch đa bước và theo dõi màn hình trực tiếp.',
              },
              {
                idx: 2,
                title: '02 · Hỗ trợ khách hàng từ xa tích hợp',
                desc: 'Tạo mã ghép 1 lần hết hạn sau 5 phút, xem WebRTC và điều khiển ngay trong App.',
              },
              {
                idx: 3,
                title: '03 · Cầu nối USB ADB & Xác thực một luồng',
                desc: 'Đăng nhập 1 lần với Passkey / Windows Hello, dùng chung phiên cho toàn hệ thống.',
              },
            ].map((item) => (
              <div
                key={item.idx}
                onMouseEnter={() => focusLayer(item.idx)}
                onMouseLeave={resetLayers}
                className={`rounded-2xl p-4 cursor-pointer border transition ${
                  focusIdx === item.idx
                    ? 'border-white/30 bg-white/[0.06]'
                    : 'border-white/[0.07] bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.05]'
                }`}
              >
                <div className="text-xs font-semibold text-[#f5f7fa]">{item.title}</div>
                <div className="text-xs text-[#9aa3b2] mt-1">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div
          onMouseMove={handleStageMove}
          onMouseLeave={resetLayers}
          className="lg:col-span-7 py-10 flex items-center justify-center min-h-[430px] cursor-pointer"
          style={{ perspective: '1600px' }}
        >
          <div
            className="relative w-full max-w-lg h-[310px] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{
              transformStyle: 'preserve-3d',
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) rotateZ(${tilt.rz}deg)`,
            }}
          >
            {/* Layer 3 */}
            <div
              className="absolute inset-0 rounded-2xl border bg-[#0c1018]/92 p-5 flex flex-col justify-between shadow-2xl transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{
                transform: `translateZ(${-spread}px)`,
                opacity: focusIdx === 0 || focusIdx === 3 ? 1 : 0.4,
                borderColor: focusIdx === 3 ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.15)',
              }}
            >
              <div className="flex justify-between text-[11px] font-mono text-[#9aa3b2]">
                <span>03 · CẦU NỐI USB ADB &amp; XÁC THỰC SSO</span>
                <span>Trực tiếp</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs text-[#f5f7fa]">
                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.06]">Passkey FIDO2</div>
                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.06]">USB ADB Token</div>
                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.06]">Đồng bộ CSDL</div>
              </div>
            </div>

            {/* Layer 2 */}
            <div
              className="absolute inset-0 rounded-2xl border bg-[#101520]/90 backdrop-blur-md p-5 flex flex-col justify-between shadow-2xl transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{
                transform: 'translateZ(0px)',
                opacity: focusIdx === 0 || focusIdx === 2 ? 1 : 0.4,
                borderColor: focusIdx === 2 ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.2)',
              }}
            >
              <div className="flex justify-between text-[11px] font-mono text-[#9aa3b2]">
                <span>02 · HỖ TRỢ TỪ XA TÍCH HỢP</span>
                <span>WebRTC · Mã 5 phút</span>
              </div>
              <div className="p-3.5 rounded-xl bg-black/35 border border-white/12 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-[#647084]">Mã ghép dùng một lần</div>
                  <div className="font-mono text-lg font-bold text-[#f5f7fa] mt-0.5">PC-8492-KX</div>
                </div>
                <span className="px-3 py-1 rounded-full bg-white/10 text-xs text-[#f5f7fa]">
                  Khách đã đồng ý
                </span>
              </div>
            </div>

            {/* Layer 1 */}
            <div
              className="absolute inset-0 rounded-2xl border bg-[#131926]/92 backdrop-blur-xl p-5 flex flex-col justify-between shadow-2xl transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{
                transform: `translateZ(${spread}px)`,
                opacity: focusIdx === 0 || focusIdx === 1 ? 1 : 0.4,
                borderColor: focusIdx === 1 ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.25)',
              }}
            >
              <div className="flex justify-between text-[11px] font-mono text-[#9aa3b2]">
                <span>01 · KHÔNG GIAN AI AGENT</span>
                <span>Hybrid AI</span>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-white/[0.06] text-[#f5f7fa]">
                  &ldquo;Mở YouTube trên thiết bị và kiểm tra âm lượng giúp khách&rdquo;
                </div>
                <div className="font-mono text-[11px] text-[#9aa3b2]">
                  OPEN_APP → TAP → VERIFY · Tự động xác minh kết quả
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
