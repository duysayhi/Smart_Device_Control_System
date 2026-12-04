'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const DEVICE_LABELS = [
  'Samsung Galaxy',
  'Google Pixel · Wi-Fi',
  'Thiết bị Khách · WebRTC',
  'iPhone · WDA Bridge',
  'Android · Cáp USB',
  'Phiên hỗ trợ trực tuyến',
];

export function OrbDeviceGallery() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedDevice, setSelectedDevice] = useState<string | null>(null);
  const [hoverTip, setHoverTip] = useState<{ label: string; x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tiles = Array.from({ length: 52 }, (_, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 52);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      return {
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.cos(phi),
        z: Math.sin(phi) * Math.sin(theta),
        light: i % 3 === 0,
        name: DEVICE_LABELS[i % DEVICE_LABELS.length],
      };
    });

    let width = 0;
    let height = 0;
    let rotY = 0;
    let rotX = 0.18;
    let velY = 0.0024;
    let velX = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let mx = -999;
    let my = -999;
    let hoveredName: string | null = null;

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

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
      if (dragging) {
        velY = (e.clientX - lastX) * 0.008;
        velX = (e.clientY - lastY) * 0.007;
        rotY += velY;
        rotX = Math.max(-1, Math.min(1, rotX + velX));
        lastX = e.clientX;
        lastY = e.clientY;
      }
    };
    const onUp = () => {
      dragging = false;
    };
    const onLeave = () => {
      mx = -999;
      my = -999;
      setHoverTip(null);
    };
    const onClick = () => {
      if (hoveredName) setSelectedDevice(hoveredName);
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('click', onClick);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('resize', resize);

    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      if (!dragging) {
        rotY += velY;
        rotX += velX;
        velY += (0.0022 - velY) * 0.03;
        velX *= 0.94;
      }

      const cx = width * 0.5;
      const cy = height * 0.5;
      const R = Math.min(width, height) * 0.38;

      const atm = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.15);
      atm.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
      atm.addColorStop(1, 'rgba(7, 10, 17, 0)');
      ctx.fillStyle = atm;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.15, 0, Math.PI * 2);
      ctx.fill();

      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const projected = tiles
        .map((t) => {
          const x1 = t.x * cosY - t.z * sinY;
          const z1 = t.x * sinY + t.z * cosY;
          const y2 = t.y * cosX - z1 * sinX;
          const z2 = t.y * sinX + z1 * cosX;
          const sc = 680 / (680 + z2 * R + 210);
          return { ...t, px: cx + x1 * R * sc, py: cy + y2 * R * sc, z2, sc };
        })
        .sort((a, b) => b.z2 - a.z2);

      let found: { label: string; x: number; y: number } | null = null;
      projected.forEach((p) => {
        const tw = 66 * p.sc;
        const th = 46 * p.sc;
        const rx = p.px - tw / 2;
        const ry = p.py - th / 2;
        const hit = p.z2 < 0.15 && mx >= rx && mx <= rx + tw && my >= ry && my <= ry + th;
        if (hit) found = { label: p.name, x: p.px + 14, y: p.py - 24 };

        ctx.save();
        ctx.globalAlpha = hit ? 1 : Math.max(0.12, 0.62 - p.z2 * 0.68);
        ctx.fillStyle = p.light ? '#eceff4' : '#121722';
        ctx.strokeStyle = hit ? '#ffffff' : p.light ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.14)';
        ctx.lineWidth = hit ? 1.8 : 0.9;
        ctx.beginPath();
        ctx.roundRect(rx, ry, tw, th, 6 * p.sc);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = p.light ? '#1e293b' : '#e2e8f0';
        ctx.fillRect(rx + 6 * p.sc, ry + 7 * p.sc, tw * 0.4, 3.5 * p.sc);
        ctx.fillStyle = p.light ? '#94a3b8' : '#334155';
        ctx.fillRect(rx + 6 * p.sc, ry + 15 * p.sc, tw * 0.72, 18 * p.sc);
        ctx.restore();
      });

      const nextName = found ? (found as { label: string }).label : null;
      if (hoveredName !== nextName) {
        hoveredName = nextName;
        setHoverTip(found);
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <section id="sec-orb" className="relative max-w-7xl mx-auto px-4 sm:px-6 py-20">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <div className="text-xs font-medium text-[#647084] uppercase tracking-widest">Khả năng tương thích</div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#f5f7fa] mt-1.5">
            Quản lý đồng bộ mọi thiết bị di động
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-[#9aa3b2] max-w-sm">
          Chọn bất kỳ thiết bị nào để xem trạng thái kết nối, thông tin hệ thống và mở nhanh không gian điều khiển.
        </p>
      </div>

      <div className="relative rounded-[28px] border border-white/[0.08] bg-[#070a11] h-[520px] overflow-hidden">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

        {hoverTip && (
          <div
            style={{ left: hoverTip.x, top: hoverTip.y }}
            className="pointer-events-none absolute z-20 bg-[#f5f7fa] text-[#06080d] px-3 py-1.5 rounded-lg shadow-xl text-xs font-semibold"
          >
            {hoverTip.label}
          </div>
        )}

        {selectedDevice && (
          <div className="absolute right-5 top-5 bottom-5 w-80 max-w-[calc(100%-2.5rem)] z-30 rounded-2xl bg-[#0a0e18]/94 border border-white/14 backdrop-blur-xl p-5 flex flex-col justify-between shadow-2xl">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] text-[#647084]">Thiết bị đang trực tuyến</div>
                  <div className="text-base font-bold text-[#f5f7fa] mt-0.5">{selectedDevice}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDevice(null)}
                  className="text-[#9aa3b2] hover:text-white text-xs px-2 py-1"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.07]">
                  <div className="text-[11px] text-[#647084]">Kết nối</div>
                  <div className="text-sm font-semibold text-[#f5f7fa] mt-0.5">USB &amp; WebRTC</div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.07]">
                  <div className="text-[11px] text-[#647084]">Điều khiển</div>
                  <div className="text-sm font-semibold text-[#f5f7fa] mt-0.5">Đầy đủ thao tác</div>
                </div>
              </div>
              <p className="text-xs text-[#9aa3b2] leading-relaxed">
                Sẵn sàng thực thi lệnh tự động từ Trợ lý AI hoặc mở phiên hỗ trợ từ xa khi chủ thiết bị bấm xác nhận.
              </p>
            </div>
            <Link
              href="/"
              className="block text-center bg-[#f5f7fa] text-[#06080d] font-semibold w-full py-2.5 rounded-xl text-xs hover:bg-white transition"
            >
              Mở thiết bị này trong App →
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
