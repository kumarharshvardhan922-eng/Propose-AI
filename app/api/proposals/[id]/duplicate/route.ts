import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import {
  computeVersionHash,
  connectToDatabase,
  generateProposalSlug,
  localStore,
} from '@/lib/db/connect';
import { Proposal } from '@/lib/db/models/Proposal';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const dbStatus = await connectToDatabase();

    if (dbStatus.isConnected) {
      const existing = await Proposal.findOne({
        _id: id,
        userId: auth.session.userId,
      }).lean();

      if (!existing) {
        return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
      }

      const nextTitle = existing.proposalTitle.endsWith(' (Revision)')
        ? existing.proposalTitle
        : `${existing.proposalTitle} (Revision)`;

      const clonedJSON = JSON.parse(JSON.stringify(existing.generatedJSON || {}));
      if (clonedJSON.proposalTitle) {
        clonedJSON.proposalTitle = nextTitle;
      }

      const created = await Proposal.create({
        userId: auth.session.userId,
        slug: generateProposalSlug(),
        status: 'draft',
        versionHash: computeVersionHash(clonedJSON, existing.theme || 'slate'),
        clientName: existing.clientName,
        proposalTitle: nextTitle,
        projectScope: existing.projectScope,
        generatedJSON: clonedJSON,
        theme: existing.theme || 'slate',
        isPublished: false,
        publishedAt: null,
        paymentLinkUrl: existing.paymentLinkUrl ?? null,
        accessPinHash: null,
        viewsCount: 0,
        lastViewedAt: null,
        lastAlertSentAt: null,
        sectionEngagement: {
          executiveSummary: 0,
          scope: 0,
          timeline: 0,
          pricing: 0,
          terms: 0,
        },
        viewEvents: [],
        approval: null,
      });

      const obj = created.toObject();
      const { accessPinHash: _pin, ...safe } = obj;
      return NextResponse.json({
        success: true,
        proposal: { ...safe, hasPin: false },
      }, { status: 201 });
    }

    const existingLocal = localStore.getById(id, auth.session.userId);
    if (!existingLocal) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }

    const nextTitle = existingLocal.proposalTitle.endsWith(' (Revision)')
      ? existingLocal.proposalTitle
      : `${existingLocal.proposalTitle} (Revision)`;

    const clonedJSON = JSON.parse(JSON.stringify(existingLocal.generatedJSON || {}));
    if (clonedJSON.proposalTitle) {
      clonedJSON.proposalTitle = nextTitle;
    }

    const duplicated = localStore.save({
      userId: auth.session.userId,
      slug: generateProposalSlug(),
      status: 'draft',
      versionHash: computeVersionHash(clonedJSON, existingLocal.theme || 'slate'),
      clientName: existingLocal.clientName,
      proposalTitle: nextTitle,
      projectScope: existingLocal.projectScope,
      generatedJSON: clonedJSON,
      theme: existingLocal.theme || 'slate',
      isPublished: false,
      publishedAt: null,
      paymentLinkUrl: existingLocal.paymentLinkUrl ?? null,
      accessPinHash: null,
      viewsCount: 0,
      lastViewedAt: null,
      lastAlertSentAt: null,
      sectionEngagement: {
        executiveSummary: 0,
        scope: 0,
        timeline: 0,
        pricing: 0,
        terms: 0,
      },
      viewEvents: [],
      approval: null,
      lostReason: null,
      lostNotes: null,
      nudgeDismissedAt: null,
      lastNudgeSentAt: null,
    });

    const { accessPinHash: _pin, ...safeLocal } = duplicated;
    return NextResponse.json(
      { success: true, proposal: { ...safeLocal, hasPin: false } },
      { status: 201 }
    );
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to duplicate proposal.';
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
