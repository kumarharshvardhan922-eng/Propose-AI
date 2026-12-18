import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { attachSessionCookie, signSessionToken } from '@/lib/auth/session';
import { createUserAccount, findUserByEmail } from '@/lib/auth/user-service';
import { isDisposableEmail } from '@/lib/security/disposable-email';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

const RegisterSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters long.'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters long.').max(80),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rateLimit = await checkRateLimit({
      key: `auth:register:${ip}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registration input.' },
        { status: 400 }
      );
    }

    if (isDisposableEmail(parsed.data.email)) {
      return NextResponse.json(
        { error: 'Please use a permanent work or personal email address (disposable emails are not allowed).' },
        { status: 400 }
      );
    }

    const existing = await findUserByEmail(parsed.data.email);
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    const user = await createUserAccount(parsed.data);
    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      plan: user.plan,
    });

    const res = NextResponse.json({ success: true, user }, { status: 201 });
    attachSessionCookie(res, token);
    return res;
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Registration failed.';
    console.error('Register error:', safeMessage);
    return NextResponse.json({ error: 'Unable to create account.' }, { status: 500 });
  }
}
