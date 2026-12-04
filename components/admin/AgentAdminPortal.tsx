import Link from 'next/link';
import { ArrowUpRight, Download, ShieldCheck } from 'lucide-react';

export function AgentAdminPortal() {
  return <main className="pc-admin-gate">
    <section className="pc-admin-signin" aria-labelledby="agent-admin-title">
      <div className="pc-admin-brand">
        <span><ShieldCheck size={22} aria-hidden="true" /></span>
        <div><strong>Phone Commander</strong><small>Quản trị Agent</small></div>
      </div>
      <h1 id="agent-admin-title">Quản trị tài khoản Agent</h1>
      <p>Mở bảng tài khoản bằng trình duyệt trên máy Windows đã cài Agent. Đăng nhập tài khoản quản trị có sẵn trên máy đó để xem, khóa và mở khóa tài khoản.</p>
      <a className="pc-admin-primary" href="phone-commander://quan-tri-agent">
        Mở Quản trị Agent <ArrowUpRight size={16} aria-hidden="true" />
      </a>
      <div className="pc-admin-gate-links">
        <Link href="/api/desktop-download"><Download size={16} aria-hidden="true" /> Tải hoặc cập nhật Agent</Link>
      </div>
    </section>
  </main>;
}
