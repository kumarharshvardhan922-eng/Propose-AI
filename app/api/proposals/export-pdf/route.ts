import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 60;
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { generateProposalPDF } from '@/lib/pdf/puppeteer';
import { ProposalSchema, type ThemeType } from '@/lib/schema/proposal';
import { checkRateLimit } from '@/lib/security/rate-limit';

const ExportPdfSchema = z.object({
  proposal: ProposalSchema,
  theme: z.enum(['slate', 'indigo', 'emerald', 'onyx', 'crimson']).default('slate'),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const rateLimit = await checkRateLimit({
      key: `proposals:export-pdf:${auth.session.userId}`,
      limit: 10,
      windowMs: 60 * 1000,
    });

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many PDF export requests. Please wait a moment.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const parsed = ExportPdfSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid proposal data provided for PDF export.' },
        { status: 400 }
      );
    }

    const { proposal, theme } = parsed.data;
    const pdfBuffer = await generateProposalPDF(proposal, theme as ThemeType);

    const cleanClientName = proposal.clientName.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
    const filename = `Proposal_${cleanClientName}_${Date.now()}.pdf`;

    return new NextResponse(pdfBuffer as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': pdfBuffer.length.toString(),
      },
    });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to render PDF document.';
    console.error('Error generating PDF with Puppeteer:', safeMessage);
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
