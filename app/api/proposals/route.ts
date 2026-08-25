import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase, localStore } from '@/lib/db/connect';
import { Proposal } from '@/lib/db/models/Proposal';

export async function GET() {
  try {
    const dbStatus = await connectToDatabase();
    
    if (dbStatus.isConnected) {
      const proposals = await Proposal.find().sort({ createdAt: -1 }).lean();
      return NextResponse.json({ proposals, source: 'mongodb' });
    } else {
      const proposals = localStore.getAll();
      return NextResponse.json({ proposals, source: 'local_storage' });
    }
  } catch (error: any) {
    console.error('Error fetching proposals:', error);
    const proposals = localStore.getAll();
    return NextResponse.json({ proposals, source: 'local_storage' });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { clientName, proposalTitle, projectScope, generatedJSON, pdfUrl, theme } = body;

    if (!clientName || !proposalTitle || !generatedJSON) {
      return NextResponse.json(
        { error: 'Missing required proposal fields (clientName, proposalTitle, generatedJSON).' },
        { status: 400 }
      );
    }

    const dbStatus = await connectToDatabase();

    if (dbStatus.isConnected) {
      const created = await Proposal.create({
        clientName,
        proposalTitle,
        projectScope: projectScope || generatedJSON.projectScope?.overview || '',
        generatedJSON,
        pdfUrl,
        theme: theme || 'slate',
      });
      return NextResponse.json({ success: true, proposal: created, source: 'mongodb' });
    } else {
      const saved = localStore.save({
        clientName,
        proposalTitle,
        projectScope: projectScope || generatedJSON.projectScope?.overview || '',
        generatedJSON,
        pdfUrl,
        theme: theme || 'slate',
      });
      return NextResponse.json({ success: true, proposal: saved, source: 'local_storage' });
    }
  } catch (error: any) {
    console.error('Error saving proposal:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to save proposal.' },
      { status: 500 }
    );
  }
}
