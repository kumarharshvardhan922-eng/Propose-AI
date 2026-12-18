import { describe, it, expect } from 'vitest';
import {
  computePipelineMetrics,
  identifyFollowUpNudges,
  type PipelineProposalItem,
} from './pipeline';

describe('identifyFollowUpNudges', () => {
  const now = new Date('2026-12-19T12:00:00Z');
  const fiftyHoursAgo = new Date('2026-12-17T10:00:00Z').toISOString();
  const tenHoursAgo = new Date('2026-12-19T02:00:00Z').toISOString();

  it('flags viewed proposals with >=2 views and >48h idle, excluding others', () => {
    const items: PipelineProposalItem[] = [
      {
        _id: 'eligible',
        clientName: 'Eligible Co',
        proposalTitle: 'Redesign',
        status: 'viewed',
        viewsCount: 3,
        lastViewedAt: fiftyHoursAgo,
        nudgeDismissedAt: null,
      },
      {
        _id: 'too-few-views',
        clientName: 'Low Views',
        proposalTitle: 'App',
        status: 'viewed',
        viewsCount: 1,
        lastViewedAt: fiftyHoursAgo,
      },
      {
        _id: 'too-recent',
        clientName: 'Recent',
        proposalTitle: 'SEO',
        status: 'viewed',
        viewsCount: 4,
        lastViewedAt: tenHoursAgo,
      },
      {
        _id: 'already-approved',
        clientName: 'Won',
        proposalTitle: 'MVP',
        status: 'approved',
        viewsCount: 5,
        lastViewedAt: fiftyHoursAgo,
      },
      {
        _id: 'dismissed',
        clientName: 'Dismissed',
        proposalTitle: 'Audit',
        status: 'viewed',
        viewsCount: 3,
        lastViewedAt: fiftyHoursAgo,
        nudgeDismissedAt: tenHoursAgo,
      },
    ];

    const nudges = identifyFollowUpNudges(items, now);
    expect(nudges.map((n) => n._id)).toEqual(['eligible']);
  });
});

describe('computePipelineMetrics', () => {
  it('computes open pipeline, won revenue, win rate, and handles 0 closed deals safely', () => {
    const emptyMetrics = computePipelineMetrics([
      {
        _id: '1',
        clientName: 'Draft Co',
        proposalTitle: 'Draft',
        status: 'draft',
        generatedJSON: { pricingSummary: { totalCost: 2000, currency: 'USD' } },
      },
    ]);
    expect(emptyMetrics.openPipelineValue).toBe(2000);
    expect(emptyMetrics.wonRevenue).toBe(0);
    expect(emptyMetrics.winRatePercent).toBe(0);

    const mixedMetrics = computePipelineMetrics([
      {
        _id: '1',
        clientName: 'A',
        proposalTitle: 'P1',
        status: 'sent',
        generatedJSON: { pricingSummary: { totalCost: 3000, currency: 'USD' } },
      },
      {
        _id: '2',
        clientName: 'B',
        proposalTitle: 'P2',
        status: 'approved',
        generatedJSON: { pricingSummary: { totalCost: 5000, currency: 'USD' } },
      },
      {
        _id: '3',
        clientName: 'C',
        proposalTitle: 'P3',
        status: 'lost',
        generatedJSON: { pricingSummary: { totalCost: 4000, currency: 'USD' } },
      },
    ]);

    expect(mixedMetrics.openPipelineValue).toBe(3000);
    expect(mixedMetrics.wonRevenue).toBe(5000);
    expect(mixedMetrics.approvedCount).toBe(1);
    expect(mixedMetrics.lostCount).toBe(1);
    expect(mixedMetrics.winRatePercent).toBe(50);
  });
});
