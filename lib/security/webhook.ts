import crypto from 'crypto';
import type { UserPlan } from './quotas';

/**
 * Verifies a Lemon Squeezy webhook HMAC-SHA256 signature using constant-time comparison.
 */
export function verifyLemonSqueezySignature(
  rawBody: string,
  signature: string | null,
  secret: string
): boolean {
  if (!secret || !signature) return false;

  const expectedHex = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const signatureBuf = Buffer.from(signature.trim(), 'utf8');

  if (expectedBuf.length !== signatureBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, signatureBuf);
}

/**
 * Maps a Lemon Squeezy variant/product name or custom plan hint to an internal plan.
 */
export function mapLemonSqueezyVariantToPlan(
  variantName?: string | null,
  customPlan?: string | null
): Exclude<UserPlan, 'free'> {
  const hint = `${customPlan || ''} ${variantName || ''}`.toLowerCase();
  if (hint.includes('scale') || hint.includes('enterprise')) return 'scale';
  if (hint.includes('agency') || hint.includes('team')) return 'agency';
  return 'starter';
}
