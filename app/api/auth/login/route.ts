import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
import { z } from 'zod';
import { attachSessionCookie, signSessionToken } from '@/lib/auth/session';
import {
  findUserByEmail,
  getSafeUserProfileById,
  verifyUserPassword,
} from '@/lib/auth/user-service';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

const LoginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rateLimit = await checkRateLimit({
      key: `auth:login:${ip}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid credentials.' },
        { status: 400 }
      );
    }

    const user = await findUserByEmail(parsed.data.email);
    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const isValid = await verifyUserPassword(parsed.data.password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const profile = await getSafeUserProfileById(user.id);
    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      plan: user.plan,
    });

    const res = NextResponse.json({ success: true, user: profile });
    attachSessionCookie(res, token);
    return res;
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Login failed.';
    console.error('Login error:', safeMessage);
    return NextResponse.json({ error: 'Unable to sign in.' }, { status: 500 });
  }
}
