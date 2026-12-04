'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { desktopAccountPath, desktopAgentBackPath, desktopServerSnapshot, isDesktopWindow, isLocalDesktopWindow, subscribeDesktopWindow } from '@/lib/desktop-navigation';
import { planIds, remotePlans } from '@/lib/remote-access/plans';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export default function PricingPage() {
  const desktop = useSyncExternalStore(subscribeDesktopWindow, isDesktopWindow, desktopServerSnapshot);
  const localDesktop = useSyncExternalStore(subscribeDesktopWindow, isLocalDesktopWindow, desktopServerSnapshot);

  return <main className="min-h-dvh bg-[#eef2f7] text-slate-950">
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
      {desktop ? <a href={localDesktop ? '/' : desktopAgentBackPath} className="inline-flex items-center gap-2 text-sm font-semibold"><ArrowLeft size={16} /> Về Agent</a>
        : <Link href="/gioi-thieu" className="inline-flex items-center gap-2 text-sm font-semibold"><ArrowLeft size={16} /> Trang giới thiệu</Link>}
      <header className="max-w-2xl py-12">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Gói sử dụng Phone Commander</h1>
        <p className="mt-4 text-base text-slate-600">Chọn theo số lượt bạn cần Agent phân tích màn hình Android trong các phiên hỗ trợ từ xa. Giá tham khảo cho bản thử nghiệm.</p>
      </header>
      <div className="grid gap-4 md:grid-cols-3">
        {planIds.map(id => {
          const plan = remotePlans[id];
          return <article key={id} className={'flex flex-col rounded-3xl border p-6 ' + (id === 'pro' ? 'border-slate-950 bg-slate-950 text-white' : 'border-slate-200 bg-white')}>
            <h2 className="text-xl font-semibold">{plan.name}</h2>
            <p className={'mt-2 text-sm ' + (id === 'pro' ? 'text-slate-300' : 'text-slate-600')}>{plan.audience}</p>
            <p className="mt-7 text-3xl font-bold">{money.format(plan.price)} <span className="text-sm font-normal">/ tháng</span></p>
            <ul className="mt-6 space-y-3 text-sm">
              <li className="flex items-start gap-2"><Check size={17} /> {plan.dailyAgentRequests} lượt phân tích Agent từ xa / ngày</li>
              <li className="flex items-start gap-2"><Check size={17} /> Ghép máy và yêu cầu xác nhận từng phiên</li>
              <li className="flex items-start gap-2"><Check size={17} /> Chạm, vuốt thủ công trên Android Companion</li>
            </ul>
          </article>;
        })}
      </div>
      <p className="mt-6 text-sm text-slate-600">Tài khoản mới dùng Free. Quản trị viên có thể đổi gói trong bảng Người dùng. Hạn mức được làm mới lúc 07:00 giờ Việt Nam. Bản thử nghiệm chưa thu phí.</p>
      <a href={localDesktop ? desktopAccountPath : '/quan-tri'}
        className="mt-5 inline-flex rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white">Mở bảng tài khoản</a>
    </div>
  </main>;
}
