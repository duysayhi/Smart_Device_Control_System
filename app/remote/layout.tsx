import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './remote.css';

export const metadata: Metadata = {
  title: 'Hỗ trợ thiết bị | Phone Commander',
  appleWebApp: { capable: true, title: 'PC Hỗ trợ', statusBarStyle: 'black-translucent' },
  manifest: '/remote-manifest',
  icons: { apple: '/remote/app-icon?size=192' },
};

export const viewport: Viewport = { themeColor: '#090d16', viewportFit: 'cover' };

export default function RemoteLayout({ children }: { children: ReactNode }) {
  return children;
}
