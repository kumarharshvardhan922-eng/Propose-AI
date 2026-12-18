import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 60;
import { generateProposalPDF } from '@/lib/pdf/puppeteer';
import { findPublishedProposalBySlug, hasValidPinAccess } from '@/lib/proposals/public-repo';
import type { ThemeType } from '@/lib/schema/proposal';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const ip = getClientIp(req);

  const rateLimit = await checkRateLimit({
    key: `public:pdf:${slug}:${ip}`,
    limit: 5,
    windowMs: 60 * 1000,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many PDF download requests. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } }
    );
  }

  try {
    const found = await findPublishedProposalBySlug(slug);
    if (!found) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }

    const { record } = found;
    const unlocked = await hasValidPinAccess(slug, record.accessPinHash);
    if (!unlocked) {
      return NextResponse.json({ error: 'PIN required.' }, { status: 401 });
    }

    const pdfBuffer = await generateProposalPDF(
      record.generatedJSON,
      (record.theme as ThemeType) || 'slate'
    );

    const cleanName = record.clientName.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
    const filename = `Proposal_${cleanName}_${record.slug}.pdf`;

    return new NextResponse(pdfBuffer as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': pdfBuffer.length.toString(),
      },
    });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to generate PDF.';
    console.error('Public PDF error:', safeMessage);
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
