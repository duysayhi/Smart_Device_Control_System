import type { Metadata } from 'next';
import { FlagshipLanding } from '@/components/studio/FlagshipLanding';
import { windowsStoreProductUrl } from '@/lib/remote-access/windows-store';

export const metadata: Metadata = {
  title: 'Phone Commander — Điều phối & Hỗ trợ Thiết bị AI',
  description:
    'Hợp nhất Trợ lý AI điều phối thiết bị Android/iOS và Hỗ trợ khách hàng từ xa trong một ứng dụng Desktop duy nhất.',
};

export default function LandingPage() {
  const publicSite = process.env.VERCEL === '1' || Boolean(process.env.REMOTE_APP_ORIGIN);
  return <FlagshipLanding windowsStoreAvailable={Boolean(windowsStoreProductUrl())} publicSite={publicSite} />;
}
