import { NextRequest, NextResponse } from 'next/server';
import { generateProposalPDF } from '@/lib/pdf/puppeteer';
import { ProposalData, ThemeType } from '@/lib/schema/proposal';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { proposal, theme } = body as { proposal: ProposalData; theme?: ThemeType };

    if (!proposal || !proposal.proposalTitle || !proposal.clientName) {
      return NextResponse.json(
        { error: 'Invalid proposal data provided for PDF export.' },
        { status: 400 }
      );
    }

    const pdfBuffer = await generateProposalPDF(proposal, theme || 'slate');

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
  } catch (error: any) {
    console.error('Error generating PDF with Puppeteer:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to render PDF document.' },
      { status: 500 }
    );
  }
}
