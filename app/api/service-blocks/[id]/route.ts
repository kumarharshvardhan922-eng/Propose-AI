import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { connectToDatabase, localServiceBlockStore } from '@/lib/db/connect';
import { ServiceBlock } from '@/lib/db/models/ServiceBlock';

const UpdateServiceBlockSchema = z.object({
  title: z.string().trim().min(1).max(150).optional(),
  category: z
    .enum(['Development', 'Design', 'Marketing', 'AI & Automation', 'Retainer', 'Other'])
    .optional(),
  description: z.string().trim().max(1000).optional(),
  defaultQuantity: z.number().min(0).max(1000).optional(),
  unitPrice: z.number().min(0).max(10_000_000).optional(),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional(),
  optional: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = UpdateServiceBlockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update payload.' },
        { status: 400 }
      );
    }

    const dbStatus = await connectToDatabase();
    if (dbStatus.isConnected) {
      const updated = await ServiceBlock.findOneAndUpdate(
        { _id: id, userId: auth.session.userId },
        parsed.data,
        { new: true }
      ).lean();
      if (!updated) {
        return NextResponse.json({ error: 'Service block not found.' }, { status: 404 });
      }
      return NextResponse.json({ success: true, block: updated });
    }

    const updatedLocal = localServiceBlockStore.updateById(
      id,
      auth.session.userId,
      parsed.data
    );
    if (!updatedLocal) {
      return NextResponse.json({ error: 'Service block not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, block: updatedLocal });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to update service block.';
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
      const deleted = await ServiceBlock.findOneAndDelete({
        _id: id,
        userId: auth.session.userId,
      });
      if (!deleted) {
        return NextResponse.json({ error: 'Service block not found.' }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    }

    const deletedLocal = localServiceBlockStore.deleteById(id, auth.session.userId);
    if (!deletedLocal) {
      return NextResponse.json({ error: 'Service block not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to delete service block.';
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
