import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase, localStore } from '@/lib/db/connect';
import { Proposal } from '@/lib/db/models/Proposal';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const dbStatus = await connectToDatabase();

    if (dbStatus.isConnected) {
      const proposal = await Proposal.findById(id).lean();
      if (proposal) return NextResponse.json({ proposal });
    }

    const localProposal = localStore.getById(id);
    if (localProposal) {
      return NextResponse.json({ proposal: localProposal });
    }

    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const dbStatus = await connectToDatabase();

    if (dbStatus.isConnected) {
      await Proposal.findByIdAndDelete(id);
    }
    localStore.delete(id);

    return NextResponse.json({ success: true, message: 'Proposal deleted' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
