import type { UserPlan } from '@/lib/security/quotas';

export const FREE_TIER_LIMITS = {
  monthlyGenerations: 3,
  maxCaseStudies: 2,
  maxServiceBlocks: 5,
} as const;

export interface PlanDefinition {
  id: UserPlan;
  name: string;
  monthlyPriceUsd: number;
  monthlyGenerations: number;
  features: string[];
}

export const PLANS: PlanDefinition[] = [
  {
    id: 'free',
    name: 'Starter Free',
    monthlyPriceUsd: 0,
    monthlyGenerations: 3,
    features: [
      '3 AI Proposals per month',
      'Up to 2 Agency Case Studies & 5 Service Blocks',
      'Interactive /p/[slug] Client Proposals',
      'Puppeteer A4 PDF Exports',
    ],
  },
  {
    id: 'starter',
    name: 'Pro Maker',
    monthlyPriceUsd: 19,
    monthlyGenerations: 20,
    features: [
      '20 AI Proposals per month',
      'All 5 Executive Themes',
      'Full Agency Brain & Service Library (Multi-seat teams coming soon)',
      '1-Click Client Approval + Deposit Redirect',
    ],
  },
  {
    id: 'agency',
    name: 'Agency Growth',
    monthlyPriceUsd: 49,
    monthlyGenerations: 75,
    features: [
      '75 AI Proposals per month',
      'Full Agency Brain & Service Library (Multi-seat teams coming soon)',
      'Live Section View Tracking & Follow-Up Nudges',
      'Priority OpenAI & Serverless PDF Rendering',
    ],
  },
];
