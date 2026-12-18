import { describe, it, expect } from 'vitest';
import {
  computeServerApprovedProposal,
  hashAccessPin,
  resolveNextViewStatus,
  verifyAccessPin,
} from './public-helpers';
import { shouldSendViewAlert } from '@/lib/notifications/alerts';
import type { ProposalData } from '@/lib/schema/proposal';

const BASE_PROPOSAL: ProposalData = {
  proposalTitle: 'Interactive Web Redesign',
  clientName: 'Acme Corp',
  contractorName: 'Studio Horizon',
  contractorContact: 'hello@studiohorizon.dev',
  executiveSummary: 'Executive summary text.',
  projectScope: {
    overview: 'Full redesign',
    deliverables: ['UI Kit', 'Next.js App'],
    exclusions: ['Copywriting'],
  },
  timelineWeeks: 4,
  milestones: [
    { phase: 'Phase 1', duration: 'Week 1-4', deliverables: ['Launch'] },
  ],
  lineItems: [
    {
      id: 'core-1',
      title: 'Core Build',
      description: 'Core engineering',
      quantity: 1,
      unitRate: 2000,
      total: 2000,
      optional: false,
      selected: true,
    },
    {
      id: 'addon-seo',
      title: 'SEO Pack',
      description: 'Technical SEO',
      quantity: 1,
      unitRate: 500,
      total: 500,
      optional: true,
      selected: false,
    },
  ],
  pricingSummary: {
    subtotal: 99999, // intentionally tampered
    discount: 0,
    tax: 0,
    taxRatePercent: 18,
    taxLabel: 'GST',
    taxAmount: 0,
    totalCost: 99999, // intentionally tampered
    currency: 'USD',
    paymentSchedule: [
      { milestone: 'Deposit', percentage: 50, amount: 1, dueUpon: 'Signing' },
      { milestone: 'Final', percentage: 50, amount: 1, dueUpon: 'Launch' },
    ],
  },
  termsAndConditions: ['Net 7 payment terms'],
  roiPitch: 'Strong ROI',
  callToAction: 'Approve below',
};

describe('computeServerApprovedProposal', () => {
  it('recalculates server-side totals from selected optional items and ignores tampered totals', () => {
    const withoutAddon = computeServerApprovedProposal(BASE_PROPOSAL, []);
    expect(withoutAddon.lockedSubtotal).toBe(2000);
    expect(withoutAddon.lockedTaxAmount).toBe(360); // 18% of 2000
    expect(withoutAddon.lockedTotalCost).toBe(2360);
    expect(withoutAddon.recalculatedProposal.pricingSummary.paymentSchedule[0].amount).toBe(1180);

    const withAddon = computeServerApprovedProposal(BASE_PROPOSAL, ['addon-seo']);
    expect(withAddon.lockedSubtotal).toBe(2500);
    expect(withAddon.lockedTaxAmount).toBe(450); // 18% of 2500
    expect(withAddon.lockedTotalCost).toBe(2950);
    expect(withAddon.lockedSnapshotHash).not.toBe(withoutAddon.lockedSnapshotHash);
  });
});

describe('resolveNextViewStatus', () => {
  it('transitions draft and sent to viewed, but never downgrades approved or lost', () => {
    expect(resolveNextViewStatus('draft')).toBe('viewed');
    expect(resolveNextViewStatus('sent')).toBe('viewed');
    expect(resolveNextViewStatus('viewed')).toBe('viewed');
    expect(resolveNextViewStatus('approved')).toBe('approved');
    expect(resolveNextViewStatus('lost')).toBe('lost');
  });
});

describe('shouldSendViewAlert', () => {
  it('returns true on first open and after 30 minutes, false within 30 minutes', () => {
    const now = new Date('2026-12-19T10:00:00Z');
    expect(shouldSendViewAlert(null, now)).toBe(true);

    const tenMinsAgo = new Date('2026-12-19T09:50:00Z');
    expect(shouldSendViewAlert(tenMinsAgo, now)).toBe(false);

    const thirtyOneMinsAgo = new Date('2026-12-19T09:29:00Z');
    expect(shouldSendViewAlert(thirtyOneMinsAgo, now)).toBe(true);
  });
});

describe('PIN hashing & verification', () => {
  it('accepts valid PIN and rejects wrong PIN', async () => {
    const hash = await hashAccessPin('4829');
    expect(await verifyAccessPin('4829', hash)).toBe(true);
    expect(await verifyAccessPin('0000', hash)).toBe(false);
  });
});
