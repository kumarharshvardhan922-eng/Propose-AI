import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
import { requireAuth } from '@/lib/auth/session';
import { getSafeUserProfileById } from '@/lib/auth/user-service';

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const profile = await getSafeUserProfileById(auth.session.userId);
  if (!profile) {
    return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  }

  return NextResponse.json({ user: profile });
}
