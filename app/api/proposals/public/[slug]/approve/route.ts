import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { findUserById } from '@/lib/auth/user-service';
import { computeVersionHash, localStore } from '@/lib/db/connect';
import { Proposal } from '@/lib/db/models/Proposal';
import { sendProposalApprovedAlert } from '@/lib/notifications/alerts';
import { computeServerApprovedProposal } from '@/lib/proposals/public-helpers';
import { findPublishedProposalBySlug, hasValidPinAccess } from '@/lib/proposals/public-repo';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

const ApproveProposalSchema = z.object({
  signerName: z.string().trim().min(2, 'Please enter your full name.').max(150),
  signerEmail: z.string().trim().email('Please enter a valid work email.'),
  agreedToTerms: z.literal(true, {
    errorMap: () => ({ message: 'You must confirm agreement to the proposal terms.' }),
  }),
  selectedOptionalIds: z.array(z.string()).default([]),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const ip = getClientIp(req);

  const rateLimit = await checkRateLimit({
    key: `public:approve:${slug}:${ip}`,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many approval attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json();
    const parsed = ApproveProposalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid approval payload.' },
        { status: 400 }
      );
    }

    const found = await findPublishedProposalBySlug(slug);
    if (!found) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }

    const { record, isMongo } = found;
    const unlocked = await hasValidPinAccess(slug, record.accessPinHash);
    if (!unlocked) {
      return NextResponse.json({ error: 'PIN required.' }, { status: 401 });
    }

    if (record.status === 'approved' || record.approval) {
      return NextResponse.json(
        { error: 'ALREADY_APPROVED', message: 'This proposal has already been approved.' },
        { status: 409 }
      );
    }

    const {
      recalculatedProposal,
      lockedSubtotal,
      lockedTaxAmount,
      lockedTotalCost,
      lockedCurrency,
      lockedSnapshotHash,
    } = computeServerApprovedProposal(record.generatedJSON, parsed.data.selectedOptionalIds);

    const now = new Date();
    const approval = {
      signerName: parsed.data.signerName,
      signerEmail: parsed.data.signerEmail,
      approvedAt: now.toISOString(),
      ipAddress: ip,
      userAgent: (req.headers.get('user-agent') || '').slice(0, 240),
      selectedOptionalIds: parsed.data.selectedOptionalIds,
      lockedSubtotal,
      lockedTaxAmount,
      lockedTotalCost,
      lockedCurrency,
      lockedSnapshotHash,
    };

    const nextVersionHash = computeVersionHash(recalculatedProposal, record.theme);

    if (isMongo) {
      await Proposal.findByIdAndUpdate(record._id, {
        status: 'approved',
        generatedJSON: recalculatedProposal,
        versionHash: nextVersionHash,
        approval: {
          ...approval,
          approvedAt: now,
        },
      });
    } else {
      const existingLocal = localStore.getById(record._id);
      if (existingLocal) {
        localStore.save({
          ...existingLocal,
          status: 'approved',
          generatedJSON: recalculatedProposal,
          versionHash: nextVersionHash,
          approval,
        });
      }
    }

    const owner = await findUserById(record.userId);
    const currencyPrefix = lockedCurrency === 'USD' ? '$' : `${lockedCurrency} `;
    void sendProposalApprovedAlert({
      ownerEmail: owner?.email,
      clientName: record.clientName,
      signerName: approval.signerName,
      signerEmail: approval.signerEmail,
      proposalTitle: record.proposalTitle,
      slug: record.slug,
      totalFormatted: `${currencyPrefix}${lockedTotalCost.toLocaleString()}`,
    });

    return NextResponse.json({
      success: true,
      approval,
      proposal: recalculatedProposal,
      paymentLinkUrl: record.paymentLinkUrl,
    });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to approve proposal.';
    console.error('Approval error:', safeMessage);
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
