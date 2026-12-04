import type { Metadata } from 'next';
import { AgentAdminPortal } from '@/components/admin/AgentAdminPortal';
import AccountDirectory from './AccountDirectory';
import '../quan-tri/admin.css';

export const metadata: Metadata = { title: 'Quản trị tài khoản Agent | Phone Commander' };

export default function AgentAdminPage() {
  const hosted = process.env.PHONE_COMMANDER_DESKTOP_BUILD !== '1' &&
    (process.env.VERCEL === '1' || Boolean(process.env.REMOTE_APP_ORIGIN));
  return hosted
    ? <AgentAdminPortal />
    : <AccountDirectory />;
}
