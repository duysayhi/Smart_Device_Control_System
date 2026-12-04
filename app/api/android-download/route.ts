import { NextResponse } from 'next/server';
import { androidCompanionRelease } from '@/lib/remote-access/android-release';

export function GET(request: Request) {
  const release = androidCompanionRelease();
  return NextResponse.redirect(new URL(release?.url.href ?? '/remote/phone', request.url), {
    status: 302,
    headers: { 'Cache-Control': 'no-store' },
  });
}
