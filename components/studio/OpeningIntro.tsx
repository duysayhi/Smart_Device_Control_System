'use client';

import React, { useEffect, useState } from 'react';

export function OpeningIntro() {
  const [phase, setPhase] = useState<'play' | 'lift' | 'done'>('play');

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setPhase('done');
      return;
    }
    const liftTimer = window.setTimeout(() => setPhase('lift'), 1650);
    const doneTimer = window.setTimeout(() => setPhase('done'), 2450);
    return () => {
      window.clearTimeout(liftTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      className={`fixed inset-0 z-[100] bg-[#05070b] flex flex-col items-center justify-center px-6 select-none transition-transform duration-700 ease-[cubic-bezier(0.76,0,0.24,1)] ${
        phase === 'lift' ? '-translate-y-full pointer-events-none' : 'translate-y-0'
      }`}
    >
      <div className="flex flex-col items-center space-y-6 pc-intro-play">
        <div className="relative w-16 h-24 flex items-center justify-center">
          <svg width="46" height="74" viewBox="0 0 46 74" fill="none" aria-hidden="true">
            <rect
              className="pc-intro-phone-path"
              x="3"
              y="3"
              width="40"
              height="68"
              rx="10"
              stroke="#f5f7fa"
              strokeWidth="1.6"
            />
            <line
              x1="17"
              y1="10"
              x2="29"
              y2="10"
              stroke="#f5f7fa"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.45"
            />
            <line
              x1="16"
              y1="64"
              x2="30"
              y2="64"
              stroke="#f5f7fa"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.45"
            />
          </svg>
          <span className="pc-intro-tap-dot absolute w-3.5 h-3.5 rounded-full border border-white/80 opacity-0" />
          <span className="absolute w-1.5 h-1.5 rounded-full bg-white/90" />
        </div>

        <div className="pc-intro-wordmark text-center space-y-1.5 opacity-0">
          <div className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f5f7fa]">
            Phone Commander
          </div>
          <div className="text-xs text-[#9aa3b2]">
            Điều khiển &amp; Hỗ trợ thiết bị từ xa
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setPhase('done')}
        className="absolute bottom-7 text-[11px] text-[#647084] hover:text-white transition"
      >
        Bỏ qua
      </button>
    </div>
  );
}
