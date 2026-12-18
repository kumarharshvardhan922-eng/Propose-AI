import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { connectToDatabase, localServiceBlockStore } from '@/lib/db/connect';
import { ServiceBlock } from '@/lib/db/models/ServiceBlock';

const CreateServiceBlockSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(150),
  category: z
    .enum(['Development', 'Design', 'Marketing', 'AI & Automation', 'Retainer', 'Other'])
    .default('Other'),
  description: z.string().trim().max(1000).default(''),
  defaultQuantity: z.number().min(0).max(1000).default(1),
  unitPrice: z.number().min(0).max(10_000_000),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).default('USD'),
  optional: z.boolean().default(false),
});

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const dbStatus = await connectToDatabase();
  if (dbStatus.isConnected) {
    const blocks = await ServiceBlock.find({ userId: auth.session.userId })
      .sort({ createdAt: -1 })
      .lean();
    return NextResponse.json({ blocks });
  }

  const blocks = localServiceBlockStore.listByUserId(auth.session.userId);
  return NextResponse.json({ blocks });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = CreateServiceBlockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid service block payload.' },
        { status: 400 }
      );
    }

    const dbStatus = await connectToDatabase();
    if (dbStatus.isConnected) {
      const created = await ServiceBlock.create({
        userId: auth.session.userId,
        ...parsed.data,
      });
      return NextResponse.json({ success: true, block: created }, { status: 201 });
    }

    const saved = localServiceBlockStore.create(auth.session.userId, parsed.data);
    return NextResponse.json({ success: true, block: saved }, { status: 201 });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to create service block.';
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
