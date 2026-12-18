import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db/connect';
import { checkUpstashRateLimit } from '@/lib/security/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const hasClerkPublishableKey = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim()
  );
  const hasClerkSecretKey = Boolean(process.env.CLERK_SECRET_KEY?.trim());
  const hasMongoUri = Boolean(process.env.MONGODB_URI?.trim());
  const hasUpstash = Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  );

  const dbStatus = await connectToDatabase();
  const mongoStatus = !hasMongoUri
    ? 'not_configured'
    : dbStatus.isConnected
    ? 'connected'
    : 'error';

  let upstashStatus: 'ok' | 'fallback' | 'not_configured' = 'not_configured';
  if (hasUpstash) {
    const probe = await checkUpstashRateLimit({
      key: 'health:probe',
      limit: 1000,
      windowMs: 60_000,
    });
    upstashStatus = probe ? 'ok' : 'fallback';
  }

  return NextResponse.json({
    ok: true,
    hasClerkPublishableKey,
    hasClerkSecretKey,
    hasMongoUri,
    mongoStatus,
    mongoErrorCode: dbStatus.errorCode,
    hasUpstash,
    upstashStatus,
  });
}
