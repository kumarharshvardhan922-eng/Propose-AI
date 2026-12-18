import type { ProposalStatus, SectionEngagement } from '@/lib/db/models/Proposal';

export interface PipelineProposalItem {
  _id: string;
  slug?: string;
  clientName: string;
  proposalTitle: string;
  status?: ProposalStatus;
  viewsCount?: number;
  lastViewedAt?: string | Date | null;
  nudgeDismissedAt?: string | Date | null;
  lastNudgeSentAt?: string | Date | null;
  sectionEngagement?: SectionEngagement;
  generatedJSON?: {
    pricingSummary?: {
      totalCost?: number;
      currency?: string;
    };
  };
}

export interface PipelineMetrics {
  openPipelineValueByCurrency: Record<string, number>;
  wonRevenueByCurrency: Record<string, number>;
  openPipelineValue: number;
  wonRevenue: number;
  winRatePercent: number;
  activeCount: number;
  approvedCount: number;
  lostCount: number;
  needsFollowUpCount: number;
  primaryCurrency: string;
  hasMixedCurrencies: boolean;
}

const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

export function getTopSectionName(engagement?: SectionEngagement): string {
  if (!engagement) return 'Pricing';
  const pairs: Array<[string, number]> = [
    ['Executive Summary', engagement.executiveSummary || 0],
    ['Scope & Deliverables', engagement.scope || 0],
    ['Timeline & Milestones', engagement.timeline || 0],
    ['Pricing', engagement.pricing || 0],
    ['Terms', engagement.terms || 0],
  ];
  pairs.sort((a, b) => b[1] - a[1]);
  return pairs[0][1] > 0 ? pairs[0][0] : 'Pricing';
}

export function identifyFollowUpNudges<T extends PipelineProposalItem>(
  proposals: T[],
  now: Date = new Date()
): T[] {
  const nowMs = now.getTime();
  return proposals.filter((p) => {
    if (p.status !== 'viewed') return false;
    if ((p.viewsCount || 0) < 2) return false;
    if (!p.lastViewedAt) return false;

    const lastViewedMs = new Date(p.lastViewedAt).getTime();
    if (Number.isNaN(lastViewedMs)) return false;
    if (nowMs - lastViewedMs < FORTY_EIGHT_HOURS_MS) return false;

    if (p.nudgeDismissedAt) {
      const dismissedMs = new Date(p.nudgeDismissedAt).getTime();
      if (!Number.isNaN(dismissedMs) && dismissedMs >= lastViewedMs) {
        return false;
      }
    }

    return true;
  });
}

export function computePipelineMetrics(
  proposals: PipelineProposalItem[],
  now: Date = new Date()
): PipelineMetrics {
  const openPipelineValueByCurrency: Record<string, number> = {};
  const wonRevenueByCurrency: Record<string, number> = {};
  let activeCount = 0;
  let approvedCount = 0;
  let lostCount = 0;
  const currencyCounts = new Map<string, number>();

  for (const p of proposals) {
    const status = p.status || 'draft';
    const total = Number(p.generatedJSON?.pricingSummary?.totalCost) || 0;
    const currency = p.generatedJSON?.pricingSummary?.currency || 'USD';
    currencyCounts.set(currency, (currencyCounts.get(currency) || 0) + 1);

    if (status === 'approved') {
      wonRevenueByCurrency[currency] =
        Math.round(((wonRevenueByCurrency[currency] || 0) + total) * 100) / 100;
      approvedCount += 1;
    } else if (status === 'lost') {
      lostCount += 1;
    } else {
      openPipelineValueByCurrency[currency] =
        Math.round(((openPipelineValueByCurrency[currency] || 0) + total) * 100) / 100;
      activeCount += 1;
    }
  }

  const closedCount = approvedCount + lostCount;
  const winRatePercent =
    closedCount > 0 ? Math.round((approvedCount / closedCount) * 100) : 0;
  const needsFollowUpCount = identifyFollowUpNudges(proposals, now).length;

  let primaryCurrency = 'USD';
  let maxCount = 0;
  for (const [curr, count] of currencyCounts.entries()) {
    if (count > maxCount) {
      maxCount = count;
      primaryCurrency = curr;
    }
  }

  return {
    openPipelineValueByCurrency,
    wonRevenueByCurrency,
    openPipelineValue: openPipelineValueByCurrency[primaryCurrency] || 0,
    wonRevenue: wonRevenueByCurrency[primaryCurrency] || 0,
    winRatePercent,
    activeCount,
    approvedCount,
    lostCount,
    needsFollowUpCount,
    primaryCurrency,
    hasMixedCurrencies: currencyCounts.size > 1,
  };
}

export function buildWhatsAppFollowUpText(input: {
  clientName: string;
  proposalTitle: string;
  topSection: string;
}): string {
  return `Hi ${input.clientName}, checking in on the "${input.proposalTitle}" proposal I shared. Happy to walk through any questions on ${input.topSection} or adjust the scope/timeline if helpful.`;
}
