import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 60;
import { z } from 'zod';
import { getAgencyProfileForUser } from '@/lib/agency/profile-service';
import { generateProposalWithAI } from '@/lib/ai/generator';
import { requireAuth } from '@/lib/auth/session';
import {
  findUserById,
  incrementUserGenerationUsage,
  recordAiUsageLog,
} from '@/lib/auth/user-service';
import { evaluateQuota } from '@/lib/security/quotas';
import { checkRateLimit } from '@/lib/security/rate-limit';

const GenerateRequestSchema = z.object({
  prompt: z.string().trim().min(5, 'Please provide detailed project notes (at least 5 characters).').max(15000),
  clientName: z.string().trim().max(200).optional(),
  contractorName: z.string().trim().max(200).optional(),
  contractorContact: z.string().trim().max(200).optional(),
  tone: z.enum(['consultative', 'executive', 'direct', 'high-stakes']).optional(),
  customApiKey: z.string().trim().max(300).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const rateLimit = await checkRateLimit({
      key: `proposals:generate:${auth.session.userId}`,
      limit: 5,
      windowMs: 60 * 1000,
    });

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please wait a moment before generating again.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const parsed = GenerateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid generation request.' },
        { status: 400 }
      );
    }

    const user = await findUserById(auth.session.userId);
    const plan = user?.plan || auth.session.plan || 'free';
    const quota = evaluateQuota({
      plan,
      monthlyGenerationsUsed: user?.monthlyGenerationsUsed ?? 0,
      quotaResetAt: user?.quotaResetAt ?? new Date(),
    });

    if (!quota.allowed) {
      return NextResponse.json(
        {
          error: 'QUOTA_EXCEEDED',
          limit: quota.limit,
          used: quota.effectiveUsed,
          plan,
        },
        { status: 402 }
      );
    }

    const agencyProfile = await getAgencyProfileForUser(auth.session.userId);

    const { data, source, warnings, telemetry } = await generateProposalWithAI({
      prompt: parsed.data.prompt,
      clientName: parsed.data.clientName || undefined,
      contractorName: parsed.data.contractorName || undefined,
      contractorContact: parsed.data.contractorContact || undefined,
      tone: parsed.data.tone,
      customApiKey: parsed.data.customApiKey,
      agencyProfile,
    });

    // Persist usage log & increment monthly quota on successful OpenAI generation
    await recordAiUsageLog({
      userId: auth.session.userId,
      modelName: telemetry.model,
      promptTokens: telemetry.promptTokens,
      completionTokens: telemetry.completionTokens,
      estimatedUsd: telemetry.estimatedUsd,
      latencyMs: telemetry.latencyMs,
      source: telemetry.source,
    });

    if (source === 'openai' && user) {
      await incrementUserGenerationUsage(auth.session.userId, quota);
    }

    return NextResponse.json({
      success: true,
      proposal: data,
      source,
      warnings,
      telemetry,
      agencyDefaults: {
        defaultTheme: agencyProfile.defaultTheme,
        defaultPaymentLink: agencyProfile.defaultPaymentLink,
        isConfigured: agencyProfile.isConfigured,
      },
    });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to generate proposal.';
    console.error('Error generating proposal:', safeMessage);
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
