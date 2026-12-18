import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
import { clearSessionCookie } from '@/lib/auth/session';

export async function POST() {
  const res = NextResponse.json({ success: true });
  clearSessionCookie(res);
  return res;
}
