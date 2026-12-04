'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Download, ArrowRight, X } from 'lucide-react';
import { OpeningIntro } from './OpeningIntro';
import { OrreryScene } from './OrreryScene';
import { SlowOrbitHeading } from './SlowOrbitHeading';
import { OrbDeviceGallery } from './OrbDeviceGallery';
import { ExplodedArchitecture } from './ExplodedArchitecture';

// publicSite: on the deployed web, "/" (the Agent dashboard) only exists inside the installed
// Windows app, so links that point there would bounce a new visitor back to this page.
export function FlagshipLanding({ windowsStoreAvailable = false, publicSite = false }: { windowsStoreAvailable?: boolean; publicSite?: boolean }) {
  // Public site: the two main pages are this one (downloads) and /quan-tri (admin).
  const webApp = publicSite ? '/quan-tri' : '/';
  const remoteHref = publicSite ? '#tai-ve' : '/?tab=remote';
  const signInHref = publicSite ? '/quan-tri' : '/login';
  const openDownload = publicSite ? (event: React.MouseEvent) => { event.preventDefault(); setDownloadOpen(true); } : undefined;
  const [mood, setMood] = useState(0);
  const [scrollP, setScrollP] = useState(0);
  const [lens, setLens] = useState({ x: 50, y: 50, active: false });
  const [downloadOpen, setDownloadOpen] = useState(false);
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setScrollP(Math.min(1, window.scrollY / 420));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleHeroMove = (e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setLens({
      x: e.clientX - r.left,
      y: e.clientY - r.top,
      active: true,
    });
  };

  const basePhotoOpacity =
    mood === 1 ? 0.82 : mood === 2 ? 0.12 : mood === 3 ? 0.68 : 0.14 + scrollP * 0.62;
  const altPhotoOpacity = mood === 2 ? 0.84 : mood === 3 ? 0.35 : 0;
  const washOpacity = mood !== 0 ? 1 : lens.active ? 0.85 : scrollP * 0.85;
  const washBg =
    mood === 1
      ? 'radial-gradient(800px circle at 70% 42%, rgba(229,193,88,0.28), rgba(15,23,42,0.12) 52%, transparent 78%)'
      : mood === 2
        ? 'radial-gradient(800px circle at 50% 45%, rgba(59,130,246,0.26), rgba(229,193,88,0.16) 52%, transparent 78%)'
        : mood === 3
          ? 'radial-gradient(820px circle at 35% 55%, rgba(16,185,129,0.22), rgba(59,130,246,0.18) 50%, transparent 78%)'
          : `radial-gradient(520px circle at ${lens.x}px ${lens.y}px, rgba(229,193,88,0.2), rgba(59,130,246,0.12) 48%, transparent 75%)`;

  return (
    <div className="min-h-screen bg-[#05070b] text-[#f5f7fa] overflow-x-hidden">
      <OpeningIntro />

      {/* 1. GLOBAL STICKY SPATIAL GLASS HEADER */}
      <header className="sticky top-0 z-40 px-4 sm:px-6 pt-4">
        <div className="max-w-7xl mx-auto rounded-full px-4 sm:px-6 h-14 flex items-center justify-between gap-4 bg-[#080b11]/80 border border-white/[0.08] backdrop-blur-xl shadow-2xl">
          <Link href={publicSite ? '/' : '/gioi-thieu'} aria-label="Phone Commander" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full border border-white/20 bg-white/[0.04] flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f5f7fa" strokeWidth="1.8">
                <circle cx="12" cy="12" r="9" opacity="0.4" />
                <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-24 12 12)" />
                <circle cx="12" cy="12" r="2.2" fill="#f5f7fa" stroke="none" />
              </svg>
            </div>
            <span className="hidden sm:inline text-sm font-semibold tracking-tight text-[#f5f7fa]">Phone Commander</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1 text-xs text-[#9aa3b2]">
            <a href="#sec-orrery" className="px-3.5 py-1.5 rounded-full hover:bg-white/[0.06] hover:text-white transition">
              Tổng quan
            </a>
            <a href="#sec-orb" className="px-3.5 py-1.5 rounded-full hover:bg-white/[0.06] hover:text-white transition">
              Hệ sinh thái thiết bị
            </a>
            <a href="#sec-perspective" className="px-3.5 py-1.5 rounded-full hover:bg-white/[0.06] hover:text-white transition">
              Cấu trúc ứng dụng
            </a>
            <Link href="/remote/phone" className="px-3.5 py-1.5 rounded-full hover:bg-white/[0.06] hover:text-white transition">
              Nhận hỗ trợ
            </Link>
            {publicSite && <Link href="/quan-tri" className="px-3.5 py-1.5 rounded-full hover:bg-white/[0.06] hover:text-white transition">
              Quản trị
            </Link>}
          </nav>

          <div className="flex items-center gap-2">
            <a
              href="/fleet-demo.html"
              className="whitespace-nowrap rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-[#f5f7fa] transition hover:bg-white/10"
            >
              Demo 100 máy
            </a>
            <button
              type="button"
              onClick={() => setDownloadOpen(true)}
              className="whitespace-nowrap px-3 sm:px-4 py-1.5 rounded-full bg-[#f5f7fa] text-[#06080d] font-semibold text-xs hover:bg-white transition"
            >
              Tải ứng dụng
            </button>
          </div>
        </div>
      </header>

      {/* 2. EDITORIAL FULL-BLEED HERO WITH HOVER-LENS & SCROLL PHOTO REVEAL */}
      <section
        id="sec-orrery"
        ref={heroRef}
        onMouseMove={handleHeroMove}
        onMouseLeave={() => setLens((prev) => ({ ...prev, active: false }))}
        className="relative w-full min-h-[88vh] -mt-18 pt-24 pb-12 overflow-hidden flex flex-col justify-between bg-[#05070b] border-b border-white/[0.07]"
      >
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center transition-all duration-500"
          style={{
            backgroundImage: "url('/images/hero-studio.jpg')",
            opacity: basePhotoOpacity,
            transform: `scale(${mood === 1 ? 1 : 1.05 - scrollP * 0.05})`,
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center transition-all duration-500"
          style={{
            backgroundImage: "url('/images/login-bg.jpg')",
            opacity: altPhotoOpacity,
            transform: `scale(${mood === 2 ? 1 : 1.05})`,
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center transition-opacity duration-300"
          style={{
            backgroundImage: "url('/images/hero-studio.jpg')",
            opacity: lens.active ? 0.92 : 0,
            WebkitMaskImage: `radial-gradient(340px circle at ${lens.x}px ${lens.y}px, black 0%, rgba(0,0,0,0.45) 45%, transparent 74%)`,
            maskImage: `radial-gradient(340px circle at ${lens.x}px ${lens.y}px, black 0%, rgba(0,0,0,0.45) 45%, transparent 74%)`,
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{ background: washBg, opacity: washOpacity }}
        />

        {/* Real Three.js Interactive Orrery */}
        <OrreryScene />

        {/* Architectural 4-Column Hairline Grid */}
        <div className="pointer-events-none absolute inset-0 max-w-7xl mx-auto px-6 grid grid-cols-4">
          <div className="border-l border-white/[0.045] h-full" />
          <div className="border-l border-white/[0.045] h-full" />
          <div className="border-l border-white/[0.045] h-full" />
          <div className="border-l border-r border-white/[0.045] h-full" />
        </div>

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05070b] via-[#05070b]/25 to-[#05070b]/70" />

        {/* Top Editorial Meta Row */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-6 pt-6 flex flex-wrap items-start justify-between gap-6 pointer-events-none">
          <div className="space-y-1.5 max-w-xs">
            <div className="font-mono text-[11px] tracking-[0.2em] uppercase text-[#647084]">
              Phone Commander · 2.0
            </div>
            <p className="text-xs text-[#9aa3b2] leading-relaxed">
              Hợp nhất Trợ lý AI điều phối đa thiết bị và Hỗ trợ khách hàng từ xa trong một ứng dụng Desktop duy nhất.
            </p>
          </div>

          <div className="hidden sm:flex items-center gap-8 text-xs">
            <div>
              <div className="text-[#f5f7fa] font-semibold">Android &amp; iOS</div>
              <div className="text-[#647084] text-[11px]">Kết nối USB &amp; Không dây</div>
            </div>
            <div>
              <div className="text-[#f5f7fa] font-semibold">Chủ động bảo mật</div>
              <div className="text-[#647084] text-[11px]">Xác nhận từng phiên hỗ trợ</div>
            </div>
          </div>
        </div>

        {/* Bottom-Anchored Editorial Title & 3 Interactive Chapters */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-6 pt-28 space-y-8">
          <div className="grid lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-8 pointer-events-none">
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-[1.06] text-[#f5f7fa]">
                Điều phối mọi thiết bị
                <br />
                trong một không gian duy nhất.
              </h1>
            </div>

            <div className="lg:col-span-4 flex flex-wrap lg:justify-end items-center gap-3">
              <button
                type="button"
                onClick={() => setDownloadOpen(true)}
                className="px-5 py-3 rounded-full bg-[#f5f7fa] text-[#06080d] font-semibold text-xs sm:text-sm hover:bg-white transition flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Tải cho Windows</span>
              </button>
              <Link
                href={webApp}
                className="px-5 py-3 rounded-full border border-white/15 bg-white/[0.04] hover:border-white/35 text-xs sm:text-sm font-medium text-[#f5f7fa] transition flex items-center gap-1.5"
              >
                <span>{publicSite ? 'Trang quản trị' : 'Mở Web App'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-5 pt-2">
            <Link
              href={publicSite ? '#tai-ve' : '/'}
              onClick={openDownload}
              onMouseEnter={() => setMood(1)}
              onMouseLeave={() => setMood(0)}
              className="border-t border-white/15 hover:border-white pt-3.5 transition group"
            >
              <div className="flex items-center justify-between text-xs text-[#647084] group-hover:text-white transition">
                <span className="font-mono">01</span>
                <span>→</span>
              </div>
              <div className="text-sm font-semibold text-[#f5f7fa] mt-1.5">AI Agent điều phối đa máy</div>
              <div className="text-xs text-[#9aa3b2] mt-0.5">Ra lệnh tiếng Việt tự nhiên cho Android &amp; iOS.</div>
            </Link>

            <Link
              href={remoteHref}
              onClick={openDownload}
              onMouseEnter={() => setMood(2)}
              onMouseLeave={() => setMood(0)}
              className="border-t border-white/15 hover:border-white pt-3.5 transition group"
            >
              <div className="flex items-center justify-between text-xs text-[#647084] group-hover:text-white transition">
                <span className="font-mono">02</span>
                <span>→</span>
              </div>
              <div className="text-sm font-semibold text-[#f5f7fa] mt-1.5">Hỗ trợ từ xa nằm trong App</div>
              <div className="text-xs text-[#9aa3b2] mt-0.5">Mã ghép 5 phút, khách đồng ý từng phiên.</div>
            </Link>

            <Link
              href={signInHref}
              onMouseEnter={() => setMood(3)}
              onMouseLeave={() => setMood(0)}
              className="border-t border-white/15 hover:border-white pt-3.5 transition group"
            >
              <div className="flex items-center justify-between text-xs text-[#647084] group-hover:text-white transition">
                <span className="font-mono">03</span>
                <span>→</span>
              </div>
              <div className="text-sm font-semibold text-[#f5f7fa] mt-1.5">Một luồng đăng nhập duy nhất</div>
              <div className="text-xs text-[#9aa3b2] mt-0.5">Passkey / Windows Hello dùng chung toàn hệ thống.</div>
            </Link>
          </div>
        </div>
      </section>

      {/* 3. KINETIC HEADING + 12-TILE SLOW ORBIT */}
      <SlowOrbitHeading />

      {/* 4. 3D FIBONACCI ORB GALLERY */}
      <OrbDeviceGallery />

      {/* 5. HOVER-EXPLODED 3D ARCHITECTURE */}
      <ExplodedArchitecture />

      {/* 6. DOWNLOAD & HANDOFF SECTION */}
      <section id="sec-handoff" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="rounded-[32px] border border-white/10 bg-[#0a0e16] p-8 md:p-12 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="text-xs font-medium text-[#647084] uppercase tracking-widest">Cài đặt nhanh</div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#f5f7fa]">
              Sẵn sàng trên Windows và điện thoại khách hàng
            </h2>
            <p className="text-sm text-[#9aa3b2] leading-relaxed max-w-xl">
              Kỹ thuật viên cài ứng dụng Desktop để dùng trọn bộ AI Agent, Hỗ trợ từ xa và Cầu nối USB. Khách hàng chỉ cần mở đường dẫn trên điện thoại và nhập mã ghép 1 lần.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDownloadOpen(true)}
                className="px-5 py-3 rounded-xl bg-[#f5f7fa] text-[#06080d] font-semibold text-xs hover:bg-white transition"
              >
                {windowsStoreAvailable ? 'Cài từ Microsoft Store' : 'Tải bản cài Windows (.exe)'}
              </button>
              <Link
                href="/remote/phone"
                className="px-5 py-3 rounded-xl border border-white/15 bg-white/[0.04] hover:border-white/35 text-xs font-medium text-[#f5f7fa] transition"
              >
                Mở app nhận hỗ trợ →
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid sm:grid-cols-2 gap-4 text-xs">
            <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
              <div className="font-semibold text-[#f5f7fa]">Desktop App</div>
              <p className="text-[#9aa3b2]">Tích hợp sẵn AI Agent, Hỗ trợ từ xa WebRTC và USB Bridge.</p>
            </div>
            <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
              <div className="font-semibold text-[#f5f7fa]">Khách hàng</div>
              <p className="text-[#9aa3b2]">Không cần đăng nhập. Nhập mã 1 lần và chủ động dừng phiên bất cứ lúc nào.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. COMPREHENSIVE FLAGSHIP FOOTER */}
      <footer className="mt-10 border-t border-white/[0.08] bg-[#04060a] pt-14 pb-12 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-2 md:grid-cols-4 gap-8 text-xs">
          <div className="col-span-2 md:col-span-1 space-y-3">
            <div className="text-sm font-semibold text-[#f5f7fa]">Phone Commander</div>
            <p className="text-[#9aa3b2] leading-relaxed">
              Nền tảng điều phối thiết bị thông minh bằng Trợ lý AI và hỗ trợ khách hàng từ xa an toàn, mượt mà.
            </p>
            <div className="flex flex-wrap gap-1.5 font-mono text-[10px] text-[#9aa3b2]">
              <span className="px-2 py-0.5 rounded border border-white/12">PASSKEY FIDO2</span>
              <span className="px-2 py-0.5 rounded border border-white/12">WEBRTC E2E</span>
            </div>
          </div>

          <div className="space-y-2.5 text-[#9aa3b2]">
            <div className="text-[#f5f7fa] font-semibold text-[11px] uppercase tracking-wider">Hệ sinh thái</div>
            <div>{publicSite ? <button type="button" onClick={() => setDownloadOpen(true)} className="hover:text-white">Ứng dụng AI Agent (Windows)</button> : <Link href="/" className="hover:text-white">Ứng dụng AI Agent</Link>}</div>
            <div><a href="#sec-orb" className="hover:text-white">Quản lý đa thiết bị</a></div>
            <div>{publicSite ? <button type="button" onClick={() => setDownloadOpen(true)} className="hover:text-white">Hỗ trợ từ xa tích hợp</button> : <Link href={remoteHref} className="hover:text-white">Hỗ trợ từ xa tích hợp</Link>}</div>
            <div><Link href="/remote/phone" className="hover:text-white">Ứng dụng Khách hàng</Link></div>
          </div>

          <div className="space-y-2.5 text-[#9aa3b2]">
            <div className="text-[#f5f7fa] font-semibold text-[11px] uppercase tracking-wider">Kỹ thuật &amp; Quản trị</div>
            <div><Link href="/quan-tri" className="hover:text-white">Bảng tổng quan quản trị</Link></div>
            {!publicSite && <div><Link href="/bang-gia" className="hover:text-white">Bảng giá</Link></div>}
            <div>Cầu nối USB Bridge</div>
            <div>Mô hình Hybrid Ollama AI</div>
            <div>Kiến trúc bảo mật 1 luồng</div>
          </div>

          <div className="space-y-2.5 text-[#9aa3b2]">
            <div className="text-[#f5f7fa] font-semibold text-[11px] uppercase tracking-wider">Tải về &amp; Bảo mật</div>
            <div>
              <button type="button" onClick={() => setDownloadOpen(true)} className="hover:text-white">
                {windowsStoreAvailable ? 'Ứng dụng trên Microsoft Store' : 'Bộ cài Windows (.exe)'}
              </button>
            </div>
            <div>Quyền đồng ý từng phiên</div>
            <div>Bảo mật dữ liệu thiết bị</div>
            <div>Giới hạn thao tác an toàn</div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 mt-14 pt-6 border-t border-white/[0.05]">
          <div className="text-[11vw] sm:text-[8.5vw] font-bold tracking-tighter leading-none text-white/[0.04] select-none text-center whitespace-nowrap">
            PHONE COMMANDER
          </div>
        </div>
      </footer>

      {/* DOWNLOAD MODAL */}
      {downloadOpen && (
        <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl bg-[#0c1018] border border-white/14 p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-lg font-bold text-[#f5f7fa] mt-0.5">Tải Phone Commander</div>
              </div>
              <button type="button" aria-label="Đóng hộp tải ứng dụng" onClick={() => setDownloadOpen(false)} className="text-[#9aa3b2] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <a
                href="/api/desktop-download"
                className="block text-center w-full py-3 rounded-xl bg-[#f5f7fa] text-[#06080d] font-semibold text-sm hover:bg-white transition"
              >
                {windowsStoreAvailable ? 'Mở trên Microsoft Store' : 'Tải bộ cài Windows 10/11 (x64)'}
              </a>
              <Link
                href="/remote/phone"
                className="block text-center w-full py-3 rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-[#f5f7fa] font-semibold text-sm transition"
              >
                Mở app nhận hỗ trợ trên điện thoại
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
