import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import {
  computeVersionHash,
  connectToDatabase,
  localStore,
} from '@/lib/db/connect';
import { Proposal } from '@/lib/db/models/Proposal';
import {
  hashAccessPin,
  hasDisallowedApprovedMutation,
} from '@/lib/proposals/public-helpers';
import { ProposalSchema } from '@/lib/schema/proposal';

const UpdateProposalSchema = z.object({
  clientName: z.string().trim().min(1).max(200).optional(),
  proposalTitle: z.string().trim().min(1).max(300).optional(),
  projectScope: z.string().optional(),
  generatedJSON: ProposalSchema.or(z.record(z.unknown())).optional(),
  theme: z.enum(['slate', 'indigo', 'emerald', 'onyx', 'crimson']).optional(),
  status: z.enum(['draft', 'sent', 'viewed', 'approved', 'lost']).optional(),
  isPublished: z.boolean().optional(),
  paymentLinkUrl: z
    .string()
    .trim()
    .url('Payment link must be a valid URL.')
    .refine((u) => u.startsWith('https://'), 'Payment link must start with https://')
    .nullable()
    .optional(),
  accessPin: z
    .string()
    .trim()
    .regex(/^\d{4,6}$/, 'PIN must be 4 to 6 digits.')
    .nullable()
    .optional(),
  lostReason: z
    .enum(['price', 'timing', 'competitor', 'ghosted', 'scope', 'other'])
    .nullable()
    .optional(),
  lostNotes: z.string().trim().max(500).nullable().optional(),
  nudgeDismissedAt: z.string().datetime().nullable().optional(),
});

function sanitizeProposalForOwner<T extends Record<string, any>>(
  doc: T
): Omit<T, 'accessPinHash'> & { hasPin: boolean } {
  const { accessPinHash, ...rest } = doc;
  return {
    ...rest,
    hasPin: Boolean(accessPinHash),
  };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const dbStatus = await connectToDatabase();

    if (dbStatus.isConnected) {
      const proposal = await Proposal.findOne({
        _id: id,
        userId: auth.session.userId,
      }).lean();
      if (!proposal) {
        return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
      }
      return NextResponse.json({ proposal: sanitizeProposalForOwner(proposal) });
    }

    const localProposal = localStore.getById(id, auth.session.userId);
    if (!localProposal) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }
    return NextResponse.json({ proposal: sanitizeProposalForOwner(localProposal) });
  } catch {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = UpdateProposalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update payload.' },
        { status: 400 }
      );
    }

    const { accessPin, ...restUpdates } = parsed.data;
    let nextPinHash: string | null | undefined = undefined;
    if (accessPin === null) {
      nextPinHash = null;
    } else if (typeof accessPin === 'string') {
      nextPinHash = await hashAccessPin(accessPin);
    }

    const dbStatus = await connectToDatabase();

    if (dbStatus.isConnected) {
      const existing = await Proposal.findOne({
        _id: id,
        userId: auth.session.userId,
      });
      if (!existing) {
        return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
      }

      if (hasDisallowedApprovedMutation(existing.status, parsed.data)) {
        return NextResponse.json(
          { error: 'APPROVED_PROPOSAL_IMMUTABLE' },
          { status: 409 }
        );
      }

      const nextJSON = restUpdates.generatedJSON ?? existing.generatedJSON;
      const nextTheme = restUpdates.theme ?? existing.theme ?? 'slate';
      const versionHash = computeVersionHash(nextJSON, nextTheme);

      const updatePayload: Record<string, unknown> = {
        ...restUpdates,
        versionHash,
      };
      if (restUpdates.isPublished === true && !existing.publishedAt) {
        updatePayload.publishedAt = new Date();
      }
      if (nextPinHash !== undefined) {
        updatePayload.accessPinHash = nextPinHash;
      }

      const updated = await Proposal.findOneAndUpdate(
        { _id: id, userId: auth.session.userId },
        updatePayload,
        { new: true }
      ).lean();

      return NextResponse.json({
        success: true,
        proposal: updated ? sanitizeProposalForOwner(updated) : null,
      });
    }

    const existingLocal = localStore.getById(id, auth.session.userId);
    if (!existingLocal) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }

    if (hasDisallowedApprovedMutation(existingLocal.status, parsed.data)) {
      return NextResponse.json(
        { error: 'APPROVED_PROPOSAL_IMMUTABLE' },
        { status: 409 }
      );
    }

    const nextJSON = restUpdates.generatedJSON ?? existingLocal.generatedJSON;
    const nextTheme = restUpdates.theme ?? existingLocal.theme ?? 'slate';
    const updatedLocal = localStore.save({
      ...existingLocal,
      ...restUpdates,
      _id: existingLocal._id,
      userId: auth.session.userId,
      versionHash: computeVersionHash(nextJSON, nextTheme),
      publishedAt:
        restUpdates.isPublished === true && !existingLocal.publishedAt
          ? new Date().toISOString()
          : existingLocal.publishedAt,
      ...(nextPinHash !== undefined ? { accessPinHash: nextPinHash } : {}),
    });

    return NextResponse.json({
      success: true,
      proposal: sanitizeProposalForOwner(updatedLocal),
    });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to update proposal.';
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const dbStatus = await connectToDatabase();

    if (dbStatus.isConnected) {
      const deleted = await Proposal.findOneAndDelete({
        _id: id,
        userId: auth.session.userId,
      });
      if (!deleted) {
        return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
      }
      return NextResponse.json({ success: true, message: 'Proposal deleted' });
    }

    const deletedLocal = localStore.delete(id, auth.session.userId);
    if (!deletedLocal) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Proposal deleted' });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to delete proposal.';
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
