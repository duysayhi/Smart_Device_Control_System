import type { Metadata } from 'next';
import { Administration } from '@/components/admin/Administration';
import { releaseInfo } from '@/lib/remote-access/release-info';
import '../remote/remote.css';
import './admin.css';

export const metadata: Metadata = { title: 'Bảng quản trị | Phone Commander' };

export default function AdminPage() {
  return <Administration release={releaseInfo()} />;
}
