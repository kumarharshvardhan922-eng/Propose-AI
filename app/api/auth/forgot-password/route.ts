import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { signPasswordResetToken } from '@/lib/auth/reset-token';
import { findUserByEmail } from '@/lib/auth/user-service';
import { sendPasswordResetEmail } from '@/lib/notifications/alerts';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

const ForgotPasswordSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.'),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rateLimit = await checkRateLimit({
    key: `auth:forgot-password:${ip}`,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many password reset requests. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json();
    const parsed = ForgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid email.' },
        { status: 400 }
      );
    }

    const user = await findUserByEmail(parsed.data.email);
    if (user) {
      const token = await signPasswordResetToken({
        userId: user.id,
        passwordHash: user.passwordHash,
      });
      const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
      const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(token)}`;
      await sendPasswordResetEmail({ email: user.email, resetUrl });
    }

    // Always return success to prevent account enumeration
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: true });
  }
}
