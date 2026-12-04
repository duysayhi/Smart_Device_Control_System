import Link from 'next/link';
import type { ReactNode } from 'react';
import { LandingDate } from '@/components/landing/LandingDate';
import './site.css';

export type SitePage = 'intro' | 'admin' | 'helper' | 'receiver';
type Dashboard = { href: string; local: boolean };

const pages: { key: SitePage; href: string; label: string }[] = [
  { key: 'intro', href: '/gioi-thieu', label: 'Giới thiệu' },
  { key: 'admin', href: '/quan-tri', label: 'Bảng quản trị' },
  { key: 'receiver', href: '/remote/phone', label: 'App khách hàng' },
];

/**
 * One masthead for every public page. `large` is the front page; the app pages use the compact
 * row. `action` is the single sign-in / account slot on the right.
 */
export function SiteHeader({ current, large = false, action, dashboard }: { current: SitePage; large?: boolean; action?: ReactNode; dashboard?: Dashboard }) {
  return <header className={large ? 'site-mast site-mast-large' : 'site-mast'}>
    <div className="site-meta"><span>Phone Commander · Bản tin hỗ trợ thiết bị</span><LandingDate /></div>
    <div className="site-row">
      <Link href="/gioi-thieu" className="site-title">Phone Commander</Link>
      <nav className="site-nav" aria-label="Các trang Phone Commander">
        {pages.map(page => <Link key={page.key} href={page.href} aria-current={page.key === current ? 'page' : undefined}>{page.label}</Link>)}
        {dashboard?.local && <Link href="/">Bảng điều khiển</Link>}
      </nav>
      {action && <div className="site-action">{action}</div>}
    </div>
  </header>;
}

export function SiteFooter({ children }: { children?: ReactNode }) {
  return <footer className="site-foot">
    <span>Phone Commander · Đồ án Seminar 2026</span>
    {children && <span className="site-foot-note">{children}</span>}
  </footer>;
}
