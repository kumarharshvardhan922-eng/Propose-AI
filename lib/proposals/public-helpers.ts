import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import type { ProposalData } from '@/lib/schema/proposal';
import type { ProposalStatus } from '@/lib/db/models/Proposal';
import { recalculateProposalData } from '@/lib/pricing/calculate';

export const PIN_COOKIE_PREFIX = 'propose_ai_pin_';

function getPinSecretKey(): Uint8Array {
  const configured = process.env.AUTH_SECRET?.trim();
  const base =
    configured && configured.length >= 16
      ? configured
      : 'propose-ai-local-dev-secret-key-2026';
  return new TextEncoder().encode(`pin-gate:${base}`);
}

export function getPinCookieName(slug: string): string {
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, '');
  return `${PIN_COOKIE_PREFIX}${safeSlug}`;
}

export async function signPinUnlockToken(slug: string): Promise<string> {
  return new SignJWT({ slug })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(getPinSecretKey());
}

export async function verifyPinUnlockToken(token: string, slug: string): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, getPinSecretKey(), {
      algorithms: ['HS256'],
    });
    return payload.slug === slug;
  } catch {
    return false;
  }
}

export async function hashAccessPin(pin: string): Promise<string> {
  return bcrypt.hash(pin, 10);
}

export async function verifyAccessPin(pin: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pin, hash);
}

/**
 * Transitions proposal status when a client opens the proposal.
 * Only transitions `draft` or `sent` -> `viewed`; never downgrades `approved` or `lost`.
 */
export function resolveNextViewStatus(currentStatus: ProposalStatus): ProposalStatus {
  if (currentStatus === 'draft' || currentStatus === 'sent') {
    return 'viewed';
  }
  return currentStatus;
}

/**
 * Applies `selectedOptionalIds` to optional line items and recalculates
 * all proposal totals and payment milestones deterministically server-side.
 */
export function computeServerApprovedProposal(
  proposalData: ProposalData,
  selectedOptionalIds: string[]
): {
  recalculatedProposal: ProposalData;
  lockedSubtotal: number;
  lockedTaxAmount: number;
  lockedTotalCost: number;
  lockedCurrency: string;
  lockedSnapshotHash: string;
} {
  const selectedSet = new Set(selectedOptionalIds);

  const updatedLineItems = (proposalData.lineItems || []).map((item, idx) => {
    const itemId = item.id || `item-${idx + 1}`;
    if (item.optional === true) {
      return {
        ...item,
        id: itemId,
        selected: selectedSet.has(itemId),
      };
    }
    return {
      ...item,
      id: itemId,
    };
  });

  const recalculatedProposal = recalculateProposalData({
    ...proposalData,
    lineItems: updatedLineItems,
  });

  const summary = recalculatedProposal.pricingSummary;
  const lockedSubtotal = summary.subtotal;
  const lockedTaxAmount = summary.taxAmount ?? summary.tax ?? 0;
  const lockedTotalCost = summary.totalCost;
  const lockedCurrency = summary.currency || 'USD';

  const lockedSnapshotHash = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        lineItems: recalculatedProposal.lineItems,
        pricingSummary: recalculatedProposal.pricingSummary,
        termsAndConditions: recalculatedProposal.termsAndConditions,
      })
    )
    .digest('hex');

  return {
    recalculatedProposal,
    lockedSubtotal,
    lockedTaxAmount,
    lockedTotalCost,
    lockedCurrency,
    lockedSnapshotHash,
  };
}

export function detectDeviceType(userAgent: string): 'mobile' | 'desktop' | 'tablet' {
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    return 'tablet';
  }
  if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

const SAFE_APPROVED_PATCH_KEYS = new Set(['nudgeDismissedAt', 'lastNudgeSentAt']);

/**
 * Returns true if a PATCH payload attempts to mutate contract-bearing fields
 * on an already-approved proposal (which must be rejected with 409 Conflict).
 */
export function hasDisallowedApprovedMutation(
  existingStatus: ProposalStatus | string,
  patchBody: Record<string, unknown>
): boolean {
  if (existingStatus !== 'approved') return false;
  for (const [key, value] of Object.entries(patchBody)) {
    if (value === undefined) continue;
    if (!SAFE_APPROVED_PATCH_KEYS.has(key)) {
      return true;
    }
  }
  return false;
}
