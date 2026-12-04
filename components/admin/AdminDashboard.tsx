'use client';

import { Activity, CircleCheck, Headset, Smartphone, Users } from 'lucide-react';
import { useEffect, useState } from 'react';

type Totals = { accounts: number; accounts_week: number; devices: number; online: number; ios: number; open_sessions: number; sessions_day: number; accepted_day: number; rejected_day: number };
export type Admin = {
  account: { email: string };
  totals: Totals;
  daily: { day: string; sessions: number; accepted: number }[];
  recent: { id: string; created_at: string; state: string; device: string; platform: string; technician: string }[];
  technicians: { technician: string; devices: number; online: number; sessions_week: number }[];
  fleet: { online: boolean; active: boolean }[];
};

const stateNames: Record<string, string> = { REQUESTED: 'Chờ đồng ý', ACCEPTED: 'Đang hỗ trợ', REJECTED: 'Bị từ chối', ENDED: 'Đã kết thúc', EXPIRED: 'Hết hạn' };
const time = (value: string) => new Date(value).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });

export function AdminBody({ data }: { data: Admin }) {
  const t = data.totals;
  const max = Math.max(1, ...data.daily.map(d => d.sessions));
  const acceptRate = t.sessions_day ? Math.round(t.accepted_day / t.sessions_day * 100) : null;
  const metrics = [
    { label: 'Tài khoản', value: t.accounts, description: `+${t.accounts_week} trong 7 ngày`, icon: Users },
    { label: 'Thiết bị', value: t.devices, description: `${t.devices - t.ios} Android · ${t.ios} iPhone`, icon: Smartphone },
    { label: 'Đang online', value: t.online, description: 'Báo trạng thái trong 20 giây qua', icon: Activity },
    { label: 'Phiên đang mở', value: t.open_sessions, description: `${t.sessions_day} phiên trong 24 giờ`, icon: Headset },
    { label: 'Tỉ lệ đồng ý', value: acceptRate === null ? '—' : acceptRate + '%', description: `${t.accepted_day} đồng ý · ${t.rejected_day} từ chối`, icon: CircleCheck },
  ];
  return <>
    <dl className="admin-totals">
      {metrics.map(({ label, value, description, icon: Icon }) => <div key={label}>
        <dt><Icon size={17} aria-hidden="true" /> {label}</dt><dd>{value}</dd>
        <dd className="admin-metric-detail">{description}</dd>
      </div>)}
    </dl>

    <div className="admin-grid">
      <section className="admin-block" aria-labelledby="admin-daily">
        <h2 id="admin-daily">Phiên hỗ trợ 7 ngày</h2>
        <div className="admin-bars" role="img" aria-label={data.daily.map(d => `${d.day}: ${d.sessions} phiên, ${d.accepted} được đồng ý`).join('; ')}>
          {data.daily.map(d => <div key={d.day} className="admin-bar">
            <span className="admin-bar-value">{d.sessions}</span>
            <div className="admin-bar-track"><i style={{ height: `${d.sessions / max * 100}%` }}><b style={{ height: d.sessions ? `${d.accepted / d.sessions * 100}%` : 0 }} /></i></div>
            <span className="admin-bar-day">{d.day}</span>
          </div>)}
        </div>
        <div className="admin-chart-key"><span>Tổng số phiên</span><span>Khách đồng ý</span></div>
      </section>

      <section className="admin-block" aria-labelledby="admin-techs">
        <h2 id="admin-techs">Kỹ thuật viên</h2>
        {!data.technicians.length ? <p className="remote-hint">Chưa có kỹ thuật viên.</p> :
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Tài khoản</th><th>Thiết bị</th><th>Online</th><th>Phiên 7 ngày</th></tr></thead>
          <tbody>{data.technicians.map((r, index) => <tr key={index}><td>{r.technician}</td><td>{r.devices}</td><td>{r.online}</td><td>{r.sessions_week}</td></tr>)}</tbody>
        </table></div>}
      </section>
    </div>

    <section className="admin-block" aria-labelledby="admin-recent">
      <h2 id="admin-recent">Phiên gần đây</h2>
      {!data.recent.length && <p className="remote-hint">Chưa có phiên hỗ trợ nào.</p>}
      {!!data.recent.length && <div className="admin-table-wrap"><table className="admin-table">
        <thead><tr><th>Thời gian</th><th>Thiết bị</th><th>Kỹ thuật viên</th><th>Trạng thái</th></tr></thead>
        <tbody>{data.recent.map(r => <tr key={r.id}>
          <td>{time(r.created_at)}</td><td>{r.device} <small>{r.platform === 'IOS' ? 'iPhone' : 'Android'}</small></td><td>{r.technician}</td>
          <td><span className="admin-state" data-state={r.state}>{stateNames[r.state] ?? r.state}</span></td>
        </tr>)}</tbody>
      </table></div>}
    </section>
  </>;
}

/** Overview tab of the console: polls the admin view every 10 s and renders the figures. */
export function AdminOverview() {
  const [data, setData] = useState<Admin>();
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try {
        const response = await fetch('/api/remote-access?view=admin', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
        const body = await response.json();
        if (!alive) return;
        if (response.ok) { setData(body); setError(''); } else setError(body.error ?? 'Không tải được số liệu.');
      } catch { if (alive) setError('Không kết nối được máy chủ.'); }
      if (alive) timer = setTimeout(refresh, 10000);
    };
    void refresh();
    return () => { alive = false; clearTimeout(timer); };
  }, []);
  if (error && !data) return <p role="alert" className="remote-alert">{error}</p>;
  if (!data) return <p role="status" className="remote-hint">Đang tải số liệu…</p>;
  return <div className="admin-overview">
    {error && <p role="alert" className="pc-admin-error">{error}</p>}
    <AdminBody data={data} />
  </div>;
}
