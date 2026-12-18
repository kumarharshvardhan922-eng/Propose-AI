import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getPinCookieName,
  signPinUnlockToken,
  verifyAccessPin,
} from '@/lib/proposals/public-helpers';
import { findPublishedProposalBySlug } from '@/lib/proposals/public-repo';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

const VerifyPinSchema = z.object({
  pin: z.string().trim().min(4).max(6),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const ip = getClientIp(req);

  const rateLimit = await checkRateLimit({
    key: `public:pin:${slug}:${ip}`,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many PIN attempts. Please try again later.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  try {
    const body = await req.json();
    const parsed = VerifyPinSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid PIN format.' }, { status: 400 });
    }

    const found = await findPublishedProposalBySlug(slug);
    if (!found) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }

    const { record } = found;
    if (!record.accessPinHash) {
      return NextResponse.json({ success: true });
    }

    const valid = await verifyAccessPin(parsed.data.pin, record.accessPinHash);
    if (!valid) {
      return NextResponse.json({ error: 'Incorrect PIN.' }, { status: 401 });
    }

    const token = await signPinUnlockToken(slug);
    const res = NextResponse.json({ success: true });
    res.cookies.set(getPinCookieName(slug), token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24,
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'Failed to verify PIN.' }, { status: 500 });
  }
}
