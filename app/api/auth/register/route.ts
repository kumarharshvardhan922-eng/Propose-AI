import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthConfigError, mapRegisterError } from '@/lib/auth/register-error';
import { attachSessionCookie, signSessionToken } from '@/lib/auth/session';
import { createUserAccount, findUserByEmail } from '@/lib/auth/user-service';
import { isDisposableEmail } from '@/lib/security/disposable-email';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

export const runtime = 'nodejs';

const RegisterSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters long.'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters long.').max(80),
});

export async function POST(req: NextRequest) {
  try {
    if (process.env.VERCEL && !process.env.AUTH_SECRET?.trim()) {
      throw new AuthConfigError();
    }

    const ip = getClientIp(req);
    const rateLimit = await checkRateLimit({
      key: `auth:register:${ip}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Please try again later.', code: 'RATE_LIMITED' },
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
        {
          error: parsed.error.issues[0]?.message || 'Invalid registration input.',
          code: 'VALIDATION_ERROR',
        },
        { status: 400 }
      );
    }

    if (isDisposableEmail(parsed.data.email)) {
      return NextResponse.json(
        {
          error:
            'Please use a permanent work or personal email address (disposable emails are not allowed).',
          code: 'DISPOSABLE_EMAIL',
        },
        { status: 400 }
      );
    }

    const existing = await findUserByEmail(parsed.data.email);
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists.', code: 'EMAIL_EXISTS' },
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
    const errObj = error as { name?: string; code?: string | number; message?: string };
    console.error('[AUTH_REGISTER_ERROR]', {
      name: errObj?.name,
      code: errObj?.code,
      message: errObj?.message,
    });

    const mapped = mapRegisterError(error);
    return NextResponse.json(
      { error: mapped.error, code: mapped.code },
      { status: mapped.status }
    );
  }
}
