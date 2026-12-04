'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Zap } from 'lucide-react';

interface LightningConnectionOverlayProps {
  /** Increment this number to fire a lightning connection surge. */
  pulseKey: number;
  label?: string;
}

function drawArc(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  displace: number,
  color: string,
  alpha: number,
) {
  const points: [number, number][] = [[x1, y1], [x2, y2]];
  let d = displace;
  for (let step = 0; step < 5; step++) {
    const next: [number, number][] = [points[0]];
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[i + 1];
      next.push([(ax + bx) / 2 + (Math.random() - 0.5) * d, (ay + by) / 2 + (Math.random() - 0.5) * d]);
      next.push([bx, by]);
    }
    points.splice(0, points.length, ...next);
    d *= 0.56;
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha * 0.85;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

export function LightningConnectionOverlay({ pulseKey, label }: LightningConnectionOverlayProps) {
  const [active, setActive] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (pulseKey <= 0) return;
    setActive(true);
    const timer = window.setTimeout(() => setActive(false), 1150);
    return () => window.clearTimeout(timer);
  }, [pulseKey]);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const parent = canvas.parentElement;
    const width = (canvas.width = parent?.clientWidth || 800);
    const height = (canvas.height = parent?.clientHeight || 360);
    let rafId = 0;
    let frame = 0;

    const render = () => {
      frame++;
      ctx.clearRect(0, 0, width, height);
      const life = Math.max(0, 1 - frame / 62);
      if (life <= 0) return;

      // Soft electric aurora flash
      const glow = ctx.createRadialGradient(width / 2, height / 2, 10, width / 2, height / 2, width * 0.65);
      glow.addColorStop(0, `rgba(56, 189, 248, ${life * 0.3})`);
      glow.addColorStop(0.6, `rgba(139, 92, 246, ${life * 0.16})`);
      glow.addColorStop(1, 'rgba(30, 41, 105, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      if (frame % 3 === 1) {
        drawArc(ctx, 0, height * 0.25, width, height * 0.72, 62, '#22d3ee', life);
        drawArc(ctx, width * 0.12, height, width * 0.88, 0, 56, '#a78bfa', life * 0.9);
        drawArc(ctx, width * 0.5, 0, width * 0.5, height, 48, '#38bdf8', life * 0.85);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [active, pulseKey]);

  if (!active) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-[inherit]">
      <canvas ref={canvasRef} className="h-full w-full" />
      {label && (
        <div className="absolute left-1/2 top-4 -translate-x-1/2 flex items-center gap-2 rounded-full border border-cyan-300/60 bg-indigo-950/75 px-4 py-1.5 text-xs font-bold text-cyan-100 shadow-[0_0_24px_rgba(34,211,238,0.6)] backdrop-blur-md">
          <Zap className="h-3.5 w-3.5 text-cyan-300 animate-pulse" />
          <span>{label}</span>
        </div>
      )}
    </div>
  );
}
