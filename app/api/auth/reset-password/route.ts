import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyPasswordResetToken } from '@/lib/auth/reset-token';
import { clearSessionCookie } from '@/lib/auth/session';
import { findUserById, updateUserPassword } from '@/lib/auth/user-service';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

const ResetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Invalid reset token.'),
  password: z.string().min(8, 'Password must be at least 8 characters long.'),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rateLimit = await checkRateLimit({
    key: `auth:reset-password:${ip}`,
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many password reset attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json();
    const parsed = ResetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid reset request.' },
        { status: 400 }
      );
    }

    const tokenPayload = await verifyPasswordResetToken(parsed.data.token);
    if (!tokenPayload) {
      return NextResponse.json(
        { error: 'Reset link is invalid or has expired.' },
        { status: 400 }
      );
    }

    const user = await findUserById(tokenPayload.userId);
    if (!user || user.passwordHash.slice(0, 12) !== tokenPayload.pwdPrefix) {
      return NextResponse.json(
        { error: 'Reset link is invalid or has already been used.' },
        { status: 400 }
      );
    }

    await updateUserPassword(user.id, parsed.data.password);

    const res = NextResponse.json({ success: true });
    clearSessionCookie(res);
    return res;
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Unable to reset password.';
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
