import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { getOrCreateBillingUser } from '@/lib/auth/user-service';

export const runtime = 'nodejs';

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const profile = await getOrCreateBillingUser(
    auth.session.userId,
    auth.session.email,
    auth.session.name
  );

  return NextResponse.json({ user: profile });
}
