import { NextRequest, NextResponse } from 'next/server';
import { generateProposalWithAI } from '@/lib/ai/generator';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { prompt, clientName, contractorName, contractorContact, tone, customApiKey } = body;

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 5) {
      return NextResponse.json(
        { error: 'Please provide detailed project notes or client requirements (at least 5 characters).' },
        { status: 400 }
      );
    }

    const { data, source } = await generateProposalWithAI({
      prompt: prompt.trim(),
      clientName: clientName?.trim(),
      contractorName: contractorName?.trim(),
      contractorContact: contractorContact?.trim(),
      tone,
      customApiKey,
    });

    return NextResponse.json({
      success: true,
      proposal: data,
      source,
    });
  } catch (error: any) {
    console.error('Error generating proposal:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate proposal.' },
      { status: 500 }
    );
  }
}
