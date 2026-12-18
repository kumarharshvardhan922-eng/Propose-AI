import { NextRequest, NextResponse } from 'next/server';
import {
  findPublishedProposalBySlug,
  hasValidPinAccess,
  stripPrivateProposalFields,
} from '@/lib/proposals/public-repo';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const found = await findPublishedProposalBySlug(slug);

  if (!found) {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }

  const { record } = found;
  const unlocked = await hasValidPinAccess(slug, record.accessPinHash);

  if (!unlocked) {
    return NextResponse.json({
      locked: true,
      requiresPin: true,
      proposalTitle: record.proposalTitle,
      contractorName: record.generatedJSON?.contractorName || 'Agency',
      theme: record.theme,
    });
  }

  return NextResponse.json({
    locked: false,
    requiresPin: false,
    proposal: stripPrivateProposalFields(record),
  });
}
