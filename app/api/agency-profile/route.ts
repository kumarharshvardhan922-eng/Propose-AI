import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { findUserById } from '@/lib/auth/user-service';
import { FREE_TIER_LIMITS } from '@/lib/billing/plans';
import {
  getAgencyProfileForUser,
  upsertAgencyProfileForUser,
} from '@/lib/agency/profile-service';

const CaseStudySchema = z.object({
  id: z.string().min(1),
  clientName: z.string().trim().min(1).max(120),
  industry: z.string().trim().max(120).default(''),
  challenge: z.string().trim().max(500).default(''),
  outcomeMetric: z.string().trim().max(300).default(''),
});

const AgencyProfilePutSchema = z.object({
  agencyName: z.string().trim().min(1, 'Agency name is required.').max(150),
  websiteUrl: z.string().trim().max(300).default(''),
  logoUrl: z.string().trim().max(500).default(''),
  brandColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-f]{3,8}$/i, 'Brand color must be a valid hex code.')
    .default('#1e293b'),
  positioningSummary: z.string().trim().max(1500).default(''),
  contactName: z.string().trim().max(120).default(''),
  contactEmail: z.string().trim().max(150).default(''),
  contactPhone: z.string().trim().max(60).default(''),
  defaultTheme: z.enum(['slate', 'indigo', 'emerald', 'onyx', 'crimson']).default('slate'),
  defaultCurrency: z.enum(['INR', 'USD', 'EUR', 'GBP']).default('USD'),
  defaultTaxRate: z.number().min(0).max(100).default(0),
  defaultTaxLabel: z.string().trim().min(1).max(30).default('Tax'),
  defaultPaymentLink: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || val.startsWith('https://'),
      'Default payment link must start with https://'
    )
    .default(''),
  caseStudies: z.array(CaseStudySchema).max(5).default([]),
  defaultTerms: z.array(z.string().trim().min(1).max(500)).max(20).default([]),
  defaultExclusions: z.array(z.string().trim().min(1).max(500)).max(20).default([]),
});

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const profile = await getAgencyProfileForUser(auth.session.userId);
  return NextResponse.json({ profile });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = AgencyProfilePutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid agency profile payload.' },
        { status: 400 }
      );
    }

    const user = await findUserById(auth.session.userId);
    const plan = user?.plan || auth.session.plan || 'free';
    if (plan === 'free' && parsed.data.caseStudies.length > FREE_TIER_LIMITS.maxCaseStudies) {
      return NextResponse.json(
        {
          error: 'PLAN_LIMIT_REACHED',
          message: `Free plan supports up to ${FREE_TIER_LIMITS.maxCaseStudies} case studies. Upgrade to add more.`,
        },
        { status: 402 }
      );
    }

    const profile = await upsertAgencyProfileForUser(auth.session.userId, parsed.data);
    return NextResponse.json({ success: true, profile });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : 'Failed to save agency profile.';
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
