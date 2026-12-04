'use client';

import React, { useEffect, useRef, useState } from 'react';

interface LightningIntroProps {
  replayKey?: number;
  onComplete?: () => void;
}

interface BoltSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

function buildSharpBolt(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  displace: number,
  width: number,
  depth = 0,
  out: BoltSegment[] = [],
): BoltSegment[] {
  if (displace < 9 || depth > 5) {
    out.push({ x1, y1, x2, y2, width });
    return out;
  }
  const midX = (x1 + x2) / 2 + (Math.random() - 0.5) * displace;
  const midY = (y1 + y2) / 2 + (Math.random() - 0.5) * displace;
  buildSharpBolt(x1, y1, midX, midY, displace / 1.8, width, depth + 1, out);
  buildSharpBolt(midX, midY, x2, y2, displace / 1.8, width, depth + 1, out);

  if (depth < 3 && Math.random() < 0.48) {
    const angle = Math.atan2(y2 - y1, x2 - x1) + (Math.random() - 0.5) * 1.25;
    const len = Math.hypot(x2 - x1, y2 - y1) * (0.28 + Math.random() * 0.38);
    buildSharpBolt(
      midX,
      midY,
      midX + Math.cos(angle) * len,
      midY + Math.sin(angle) * len,
      displace / 2.2,
      Math.max(0.8, width * 0.52),
      depth + 2,
      out,
    );
  }
  return out;
}

const BOOT_STEPS = [
  { threshold: 18, code: 'SYS-01', label: 'KHỞI TẠO LÕI HOLOGRAM 3D' },
  { threshold: 52, code: 'NET-02', label: 'ĐỒNG BỘ CỔNG ANDROID & IOS' },
  { threshold: 84, code: 'AI-03', label: 'KÍCH HOẠT GEMINI TACTICAL CORE' },
];

export function LightningIntro({ replayKey = 0, onComplete }: LightningIntroProps) {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [charge, setCharge] = useState(0);
  const [jolt, setJolt] = useState(false);
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement>(null);
  const lastReplay = useRef(0);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced && replayKey === 0) return;

    const alreadyPlayed = typeof window !== 'undefined' && sessionStorage.getItem('pc_lightning_intro_seen') === '1';
    if (alreadyPlayed && replayKey === lastReplay.current) return;
    lastReplay.current = replayKey;

    if (typeof window !== 'undefined') sessionStorage.setItem('pc_lightning_intro_seen', '1');
    setExiting(false);
    setCharge(0);
    setVisible(true);

    const start = performance.now();
    const duration = 2600;
    const chargeTimer = window.setInterval(() => {
      const pct = Math.min(100, Math.round(((performance.now() - start) / duration) * 100));
      setCharge(pct);
      if (pct >= 100) window.clearInterval(chargeTimer);
    }, 30);

    const fadeTimer = window.setTimeout(() => setExiting(true), 3150);
    const hideTimer = window.setTimeout(() => {
      setVisible(false);
      onComplete?.();
    }, 3700);

    return () => {
      window.clearInterval(chargeTimer);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [replayKey, onComplete]);

  useEffect(() => {
    if (!visible) return;
    const bgCanvas = bgCanvasRef.current;
    const fgCanvas = fgCanvasRef.current;
    if (!bgCanvas || !fgCanvas) return;
    const bgCtx = bgCanvas.getContext('2d');
    const fgCtx = fgCanvas.getContext('2d');
    if (!bgCtx || !fgCtx) return;

    let rafId = 0;
    let width = (bgCanvas.width = fgCanvas.width = window.innerWidth);
    let height = (bgCanvas.height = fgCanvas.height = window.innerHeight);

    const onResize = () => {
      width = bgCanvas.width = fgCanvas.width = window.innerWidth;
      height = bgCanvas.height = fgCanvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const bgBolts: { segments: BoltSegment[]; life: number; color: string }[] = [];
    const fgBolts: { segments: BoltSegment[]; life: number; color: string }[] = [];
    const sparks: Spark[] = [];
    let flash = 0.5;
    let ringR = 40;
    let ringAlpha = 0.9;
    let frame = 0;
    let joltTimeout = 0;

    const triggerJolt = () => {
      setJolt(true);
      window.clearTimeout(joltTimeout);
      joltTimeout = window.setTimeout(() => setJolt(false), 95);
    };

    const spawnStrike = () => {
      const cx = width / 2;
      const cy = height / 2;
      const halfW = Math.min(width * 0.44, 310);
      const halfH = Math.min(height * 0.34, 215);

      const origins: [number, number][] = [
        [width * 0.06, 0],
        [width * 0.94, 0],
        [0, height * 0.35],
        [width, height * 0.35],
        [width * 0.12, height],
        [width * 0.88, height],
      ];
      const [sx, sy] = origins[Math.floor(Math.random() * origins.length)];
      const isGold = Math.random() < 0.3;
      const color = isGold ? '#ffb703' : '#00e5ff';

      // Main heavy strike into the reactor crest
      bgBolts.push({
        segments: buildSharpBolt(sx, sy, cx, cy - halfH * 0.55, Math.min(width, height) * 0.16, 3.4),
        life: 1,
        color,
      });

      // Foreground crackling arc racing along the chamfered armor border
      const edgePick = Math.floor(Math.random() * 4);
      if (edgePick === 0) {
        fgBolts.push({ segments: buildSharpBolt(cx - halfW, cy - halfH, cx + halfW, cy - halfH, 32, 2.2), life: 1, color: '#00e5ff' });
      } else if (edgePick === 1) {
        fgBolts.push({ segments: buildSharpBolt(cx + halfW, cy - halfH, cx + halfW, cy + halfH, 32, 2.2), life: 1, color: '#ffb703' });
      } else if (edgePick === 2) {
        fgBolts.push({ segments: buildSharpBolt(cx - halfW, cy + halfH, cx + halfW, cy + halfH, 32, 2.2), life: 1, color: '#00e5ff' });
      } else {
        fgBolts.push({ segments: buildSharpBolt(cx - halfW, cy - halfH, cx - halfW, cy + halfH, 32, 2.2), life: 1, color: '#00e5ff' });
      }

      flash = Math.min(0.55, flash + 0.28);
      ringR = 46;
      ringAlpha = 0.85;
      triggerJolt();

      for (let i = 0; i < 20; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 3 + Math.random() * 7;
        sparks.push({
          x: cx + (Math.random() - 0.5) * halfW * 1.4,
          y: cy + (Math.random() - 0.5) * halfH * 1.2,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: 1,
          color,
          size: 1.5 + Math.random() * 2.2,
        });
      }
    };

    const drawBolts = (ctx: CanvasRenderingContext2D, list: { segments: BoltSegment[]; life: number; color: string }[]) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        ctx.save();
        ctx.lineCap = 'square';
        ctx.lineJoin = 'miter';
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 20;
        for (const s of b.segments) {
          ctx.beginPath();
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
          ctx.strokeStyle = b.color;
          ctx.globalAlpha = b.life * 0.92;
          ctx.lineWidth = s.width * 2.1;
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = b.life;
          ctx.lineWidth = Math.max(0.8, s.width * 0.65);
          ctx.stroke();
        }
        ctx.restore();
        b.life -= 0.065;
        if (b.life <= 0) list.splice(i, 1);
      }
    };

    spawnStrike();
    spawnStrike();

    const draw = () => {
      frame++;
      bgCtx.clearRect(0, 0, width, height);
      fgCtx.clearRect(0, 0, width, height);

      // Luminous petrol-teal tactical backdrop (NOT pure black)
      const bg = bgCtx.createRadialGradient(width / 2, height / 2, 40, width / 2, height / 2, Math.max(width, height) * 0.78);
      bg.addColorStop(0, '#163b57');
      bg.addColorStop(0.45, '#0f283e');
      bg.addColorStop(1, '#091827');
      bgCtx.fillStyle = bg;
      bgCtx.fillRect(0, 0, width, height);

      // Tactical perspective grid + subtle diagonal energy beams
      bgCtx.strokeStyle = 'rgba(0, 229, 255, 0.08)';
      bgCtx.lineWidth = 1;
      const step = 48;
      for (let x = 0; x < width; x += step) {
        bgCtx.beginPath(); bgCtx.moveTo(x, 0); bgCtx.lineTo(x, height); bgCtx.stroke();
      }
      for (let y = 0; y < height; y += step) {
        bgCtx.beginPath(); bgCtx.moveTo(0, y); bgCtx.lineTo(width, y); bgCtx.stroke();
      }

      // Expanding square shockwave diamond
      if (ringAlpha > 0.02) {
        bgCtx.save();
        bgCtx.translate(width / 2, height / 2);
        bgCtx.strokeStyle = `rgba(0, 229, 255, ${ringAlpha})`;
        bgCtx.lineWidth = 2;
        bgCtx.shadowColor = '#00e5ff';
        bgCtx.shadowBlur = 18;
        bgCtx.strokeRect(-ringR, -ringR * 0.65, ringR * 2, ringR * 1.3);
        bgCtx.restore();
        ringR += 15;
        ringAlpha *= 0.91;
      }

      if (frame % 13 === 0 && frame < 155) spawnStrike();

      if (flash > 0.01) {
        bgCtx.fillStyle = `rgba(0, 229, 255, ${flash * 0.25})`;
        bgCtx.fillRect(0, 0, width, height);
        flash *= 0.84;
      }

      drawBolts(bgCtx, bgBolts);
      drawBolts(fgCtx, fgBolts);

      // High-energy square sparks flying off the frame
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        fgCtx.save();
        fgCtx.globalAlpha = sp.life;
        fgCtx.fillStyle = sp.color;
        fgCtx.shadowColor = sp.color;
        fgCtx.shadowBlur = 10;
        fgCtx.fillRect(sp.x - sp.size / 2, sp.y - sp.size / 2, sp.size, sp.size);
        fgCtx.restore();
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.95;
        sp.vy *= 0.95;
        sp.life -= 0.032;
        if (sp.life <= 0) sparks.splice(i, 1);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(joltTimeout);
      window.removeEventListener('resize', onResize);
    };
  }, [visible]);

  if (!visible) return null;

  const activeCells = Math.round((charge / 100) * 16);

  return (
    <div
      role="dialog"
      aria-label="Phone Commander Intro"
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden transition-all duration-500 ${
        exiting ? 'pointer-events-none opacity-0 scale-105' : 'opacity-100 scale-100'
      }`}
    >
      {/* Background Lightning Canvas */}
      <canvas ref={bgCanvasRef} className="absolute inset-0 h-full w-full" />

      {/* Top & Bottom Armored HUD Shutter Bars */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-10 border-b border-[#00e5ff]/30 bg-[#071522]/90 flex items-center justify-between px-5 font-mono text-[10px] font-bold tracking-[0.22em] text-[#00e5ff]/85 transition-transform duration-500 ${
          exiting ? '-translate-y-full' : 'translate-y-0'
        }`}
      >
        <span>SECTOR 01 // HIGH-VOLTAGE COMMAND</span>
        <span className="text-[#ffb703]">VOLT: {Math.round(12 + charge * 4.88)} KV</span>
      </div>
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-10 border-t border-[#00e5ff]/30 bg-[#071522]/90 flex items-center justify-between px-5 font-mono text-[10px] font-bold tracking-[0.22em] text-slate-400 transition-transform duration-500 ${
          exiting ? 'translate-y-full' : 'translate-y-0'
        }`}
      >
        <span>PROTOCOL: ADB / WDA / GEMINI</span>
        <span className="text-emerald-400">STATUS: {charge >= 100 ? 'READY' : 'CHARGING'}</span>
      </div>

      {/* Central Armored Tactical Frame */}
      <div
        className={`tac-panel tac-cut relative z-10 w-[min(92vw,620px)] px-6 py-7 sm:px-10 sm:py-9 text-center transition-transform duration-75 ${
          jolt ? 'translate-x-[1.5px] -translate-y-[1px]' : ''
        }`}
      >
        {/* Inner Corner Reticles */}
        <div aria-hidden="true" className="pointer-events-none absolute top-3 right-4 font-mono text-[10px] font-bold tracking-widest text-[#00e5ff]/70">
          [ ID // PC-3D ]
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute top-3 left-4 font-mono text-[10px] font-bold tracking-widest text-[#ffb703]/80">
          ● LIVE ARC
        </div>

        {/* Custom Angular High-Voltage Reactor Crest (replaces basic icon) */}
        <div className="relative mx-auto mb-5 mt-2 flex h-24 w-24 items-center justify-center">
          <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full drop-shadow-[0_0_18px_rgba(0,229,255,0.65)]">
            {/* Outer chamfered octagon */}
            <polygon
              points="34,6 86,6 114,34 114,86 86,114 34,114 6,86 6,34"
              fill="rgba(7, 25, 41, 0.92)"
              stroke="#00e5ff"
              strokeWidth="2.5"
            />
            {/* Inner angular gold accent bracket */}
            <polygon
              points="40,16 80,16 104,40 104,80 80,104 40,104 16,80 16,40"
              fill="none"
              stroke="#ffb703"
              strokeWidth="1.2"
              strokeDasharray="12 6"
              className="origin-center animate-[spin_14s_linear_infinite]"
            />
            {/* Corner crosshair ticks */}
            <path d="M60 0 V14 M60 106 V120 M0 60 H14 M106 60 H120" stroke="#00e5ff" strokeWidth="2" />
            {/* Sharp geometric lightning bolt */}
            <polygon
              points="66,24 38,65 57,65 50,96 84,53 63,53"
              fill="#00e5ff"
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeLinejoin="miter"
            />
          </svg>
        </div>

        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.3em] text-[#ffb703]">
          SYSTEM BOOT // HIGH-VOLTAGE LINK
        </p>

        <h1
          className={`font-display mt-2 text-4xl font-bold uppercase tracking-[0.07em] text-white sm:text-6xl leading-[0.98] ${
            jolt ? 'drop-shadow-[2px_0_0_#00e5ff]' : 'drop-shadow-[0_0_24px_rgba(0,229,255,0.35)]'
          }`}
        >
          PHONE <span className="block sm:inline text-[#00e5ff]">COMMANDER</span>
        </h1>

        <p className="mt-3 font-display text-xs sm:text-sm font-semibold uppercase tracking-[0.14em] text-slate-300">
          PHÒNG ĐIỀU PHỐI ĐA THIẾT BỊ 3D · ANDROID &amp; IOS
        </p>

        {/* Live Boot Telemetry Checklist */}
        <div className="mt-5 grid gap-1.5 border-y border-[#00e5ff]/20 bg-[#071624]/75 px-3.5 py-3 text-left font-mono text-[11px]">
          {BOOT_STEPS.map((step) => {
            const done = charge >= step.threshold;
            return (
              <div key={step.code} className="flex items-center justify-between gap-2">
                <span className={done ? 'text-slate-100' : 'text-slate-500'}>
                  <span className={done ? 'text-[#00e5ff] font-bold' : 'text-slate-600'}>[{step.code}]</span>{' '}
                  {step.label}
                </span>
                <span className={done ? 'text-emerald-400 font-bold' : 'text-[#ffb703]/70'}>
                  {done ? 'ONLINE' : 'SYNC...'}
                </span>
              </div>
            );
          })}
        </div>

        {/* Segmented 16-Cell High-Voltage Power Bar */}
        <div className="mt-5 space-y-2 text-left">
          <div className="flex items-center justify-between font-mono text-[11px] font-bold">
            <span className="tracking-widest text-[#00e5ff]">NẠP XUNG KẾT NỐI</span>
            <span className="tabular-nums text-[#ffb703]">{charge}%</span>
          </div>
          <div className="grid grid-cols-16 gap-1 border border-[#00e5ff]/35 bg-[#06131f] p-1">
            {Array.from({ length: 16 }, (_, idx) => {
              const lit = idx < activeCells;
              const isHigh = idx >= 12;
              return (
                <div
                  key={idx}
                  className={`h-2.5 transition-all duration-75 ${
                    lit
                      ? isHigh
                        ? 'bg-[#ffb703] shadow-[0_0_10px_#ffb703]'
                        : 'bg-[#00e5ff] shadow-[0_0_10px_#00e5ff]'
                      : 'bg-slate-800/80'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Sharp Chamfered Primary Action Button */}
        <button
          type="button"
          onClick={() => {
            setExiting(true);
            window.setTimeout(() => {
              setVisible(false);
              onComplete?.();
            }, 220);
          }}
          className="tac-btn tac-cut mt-6 inline-flex items-center gap-2.5 border border-[#00e5ff] bg-gradient-to-r from-[#00e5ff]/25 via-[#00e5ff]/15 to-[#ffb703]/20 px-7 py-3 text-xs font-bold tracking-[0.14em] text-white shadow-[0_0_24px_-6px_rgba(0,229,255,0.65)] hover:bg-[#00e5ff] hover:text-[#06131f]"
        >
          VÀO PHÒNG ĐIỀU KHIỂN →
        </button>
      </div>

      {/* Foreground Crackling Arcs & Sparks Canvas (renders ON TOP of frame edges!) */}
      <canvas ref={fgCanvasRef} className="pointer-events-none absolute inset-0 z-20 h-full w-full" />
    </div>
  );
}
