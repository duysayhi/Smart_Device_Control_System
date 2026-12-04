'use client';

import React, { useEffect, useRef } from 'react';

const MINERAL_TONES = [
  '#c56746', '#2e5d52', '#dcd6ca', '#3c4a63', '#c89b4b', '#262b35',
  '#7f5b43', '#49736a', '#4e5b73', '#b86c52', '#e5e0d6', '#333b48',
];

export function SlowOrbitHeading() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const line1Ref = useRef<HTMLDivElement>(null);
  const line2Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (line1Ref.current) line1Ref.current.style.transform = `translate3d(${(y - 600) * -0.12}px, 0, 0)`;
      if (line2Ref.current) line2Ref.current.style.transform = `translate3d(${(y - 600) * 0.12}px, 0, 0)`;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const canvas = canvasRef.current;
    if (!canvas) return () => window.removeEventListener('scroll', onScroll);
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => window.removeEventListener('scroll', onScroll);

    let width = 0;
    let height = 0;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const r = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio, 2);
      width = r.width;
      height = r.height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      const cx = width * 0.5;
      const cy = height * 0.5;
      const rad = Math.min(width * 0.28, 165);

      const cards = MINERAL_TONES.map((col, i) => {
        const a = (i / 12) * Math.PI * 2 + t * 0.00046;
        const x0 = Math.cos(a) * rad;
        const z0 = Math.sin(a) * rad;
        const y1 = -z0 * 0.46;
        const z1 = z0 * 0.88;
        const x2 = x0 * 0.94 - y1 * -0.32;
        const y2 = x0 * -0.32 + y1 * 0.94;
        const sc = 540 / (540 + z1 + 110);
        return { x: cx + x2 * sc, y: cy + y2 * sc, z: z1, sc, col };
      });

      const paintCard = (c: (typeof cards)[number]) => {
        ctx.save();
        ctx.globalAlpha = c.z > 0 ? 0.5 : 0.96;
        ctx.fillStyle = c.col;
        const cw = 60 * c.sc;
        const ch = 40 * c.sc;
        ctx.beginPath();
        ctx.roundRect(c.x - cw / 2, c.y - ch / 2, cw, ch, 8 * c.sc);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
      };

      cards.filter((c) => c.z >= 0).sort((a, b) => b.z - a.z).forEach(paintCard);

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fs = Math.min(44, Math.max(22, width * 0.052));
      ctx.font = `700 ${fs}px var(--font-sans-vi), "Be Vietnam Pro", "Segoe UI", sans-serif`;
      ctx.fillStyle = '#647084';
      ctx.fillText('MỘT TÀI KHOẢN', cx, cy - fs * 0.54);
      ctx.fillStyle = '#f5f7fa';
      ctx.fillText('MỌI THIẾT BỊ KẾT NỐI', cx, cy + fs * 0.54);
      ctx.restore();

      cards.filter((c) => c.z < 0).sort((a, b) => b.z - a.z).forEach(paintCard);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <section className="relative py-20 border-y border-white/[0.06] overflow-hidden bg-[#04060a]">
      <div className="max-w-7xl mx-auto px-4 space-y-2 text-center select-none pointer-events-none">
        <div
          ref={line1Ref}
          className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight uppercase text-[#f5f7fa] whitespace-nowrap will-change-transform"
        >
          ĐIỀU KHIỂN ĐA MÁY · CHUẨN XÁC TỪNG CHẠM · AI TỰ ĐỘNG
        </div>
        <div
          ref={line2Ref}
          className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight uppercase text-white/25 whitespace-nowrap will-change-transform"
        >
          HỖ TRỢ TỪ XA TRONG APP · MỘT ĐĂNG NHẬP DUY NHẤT · AN TOÀN
        </div>
      </div>

      <div className="relative max-w-4xl mx-auto h-[280px] mt-6">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      </div>
    </section>
  );
}
