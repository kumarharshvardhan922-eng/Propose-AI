import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import {
  computeVersionHash,
  connectToDatabase,
  generateProposalSlug,
  localStore,
} from '@/lib/db/connect';
import { Proposal } from '@/lib/db/models/Proposal';
import { ProposalSchema } from '@/lib/schema/proposal';

const CreateProposalSchema = z.object({
  clientName: z.string().trim().min(1).max(200),
  proposalTitle: z.string().trim().min(1).max(300),
  projectScope: z.string().optional(),
  generatedJSON: ProposalSchema.or(z.record(z.unknown())),
  pdfUrl: z.string().url().optional(),
  theme: z.enum(['slate', 'indigo', 'emerald', 'onyx', 'crimson']).default('slate'),
  status: z.enum(['draft', 'sent', 'viewed', 'approved', 'lost']).default('draft'),
  isPublished: z.boolean().optional(),
  paymentLinkUrl: z
    .string()
    .trim()
    .url()
    .refine((u) => u.startsWith('https://'), 'Payment link must use https://')
    .nullable()
    .optional(),
});

function sanitizeProposalForOwner<T extends Record<string, any>>(doc: T): Omit<T, 'accessPinHash'> & { hasPin: boolean } {
  const { accessPinHash, ...rest } = doc;
  return {
    ...rest,
    hasPin: Boolean(accessPinHash),
  };
}

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const dbStatus = await connectToDatabase();

    if (dbStatus.isConnected) {
      const proposals = await Proposal.find({ userId: auth.session.userId })
        .sort({ createdAt: -1 })
        .lean();
      return NextResponse.json({
        proposals: proposals.map(sanitizeProposalForOwner),
        source: 'mongodb',
      });
    }

    const proposals = localStore.getAll(auth.session.userId).map(sanitizeProposalForOwner);
    return NextResponse.json({ proposals, source: 'local_storage' });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to fetch proposals.';
    console.error('Error fetching proposals:', safeMessage);
    const proposals = localStore.getAll(auth.session.userId).map(sanitizeProposalForOwner);
    return NextResponse.json({ proposals, source: 'local_storage' });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = CreateProposalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid proposal payload.' },
        { status: 400 }
      );
    }

    const {
      clientName,
      proposalTitle,
      projectScope,
      generatedJSON,
      pdfUrl,
      theme,
      status,
      isPublished,
      paymentLinkUrl,
    } = parsed.data;
    const resolvedScope =
      projectScope ||
      (typeof (generatedJSON as any)?.projectScope?.overview === 'string'
        ? (generatedJSON as any).projectScope.overview
        : '');
    const slug = generateProposalSlug();
    const versionHash = computeVersionHash(generatedJSON, theme);

    const dbStatus = await connectToDatabase();

    if (dbStatus.isConnected) {
      const created = await Proposal.create({
        userId: auth.session.userId,
        slug,
        status,
        versionHash,
        clientName,
        proposalTitle,
        projectScope: resolvedScope,
        generatedJSON,
        pdfUrl,
        theme,
        isPublished: Boolean(isPublished),
        publishedAt: isPublished ? new Date() : null,
        paymentLinkUrl: paymentLinkUrl ?? null,
      });
      return NextResponse.json({
        success: true,
        proposal: sanitizeProposalForOwner(created.toObject()),
        source: 'mongodb',
      });
    }

    const saved = localStore.save({
      userId: auth.session.userId,
      slug,
      status,
      versionHash,
      clientName,
      proposalTitle,
      projectScope: resolvedScope,
      generatedJSON,
      pdfUrl,
      theme,
      isPublished: Boolean(isPublished),
      publishedAt: isPublished ? new Date().toISOString() : null,
      paymentLinkUrl: paymentLinkUrl ?? null,
    });
    return NextResponse.json({
      success: true,
      proposal: sanitizeProposalForOwner(saved),
      source: 'local_storage',
    });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to save proposal.';
    console.error('Error saving proposal:', safeMessage);
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
