import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 60;
import { z } from 'zod';
import { autofillAgencyFromWebsite } from '@/lib/agency/autofill';
import { requireAuth } from '@/lib/auth/session';
import { checkRateLimit } from '@/lib/security/rate-limit';

const AutofillSchema = z.object({
  websiteUrl: z.string().trim().min(4, 'Please provide a website URL.').max(300),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const rateLimit = await checkRateLimit({
    key: `agency:autofill:${auth.session.userId}`,
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many auto-fill requests. Please wait a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json();
    const parsed = AutofillSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid URL.' },
        { status: 400 }
      );
    }

    const extracted = await autofillAgencyFromWebsite(parsed.data.websiteUrl);
    return NextResponse.json({ success: true, data: extracted });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Unable to fetch website metadata.';
    return NextResponse.json({ error: safeMessage }, { status: 400 });
  }
}
