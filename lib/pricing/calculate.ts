import type { ProposalData } from '@/lib/schema/proposal';

export interface PricingLineItemInput {
  id?: string;
  title: string;
  description?: string;
  quantity: number;
  unitPrice: number;
  optional?: boolean;
  selected?: boolean;
}

export interface PricingLineItemOutput {
  id?: string;
  title: string;
  description?: string;
  quantity: number;
  unitPrice: number;
  optional?: boolean;
  selected?: boolean;
  included: boolean;
  lineTotal: number;
}

export interface PaymentScheduleInput {
  label: string;
  percentage: number;
  dueTrigger: string;
}

export interface PaymentScheduleOutput {
  label: string;
  percentage: number;
  dueTrigger: string;
  amount: number;
}

export interface RecalculatePricingInput {
  lineItems: PricingLineItemInput[];
  taxRatePercent?: number;
  discountAmount?: number;
  paymentSchedule?: PaymentScheduleInput[];
}

export interface RecalculatePricingOutput {
  lineItems: PricingLineItemOutput[];
  subtotal: number;
  discountAmount: number;
  taxRatePercent: number;
  taxAmount: number;
  totalCost: number;
  paymentSchedule: PaymentScheduleOutput[];
}

/**
 * Rounds a number deterministically to 2 decimal places.
 */
export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function clampNonNegative(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, value);
}

/**
 * Pure, deterministic pricing engine for proposals.
 * - Excludes optional items unless `selected === true`.
 * - Clamps negative quantities, rates, discounts, and tax rates safely.
 * - Normalizes payment schedule percentages to sum to exactly 100% and
 *   adjusts the final milestone amount so milestone amounts sum to `totalCost`.
 */
export function recalculateProposalPricing(
  input: RecalculatePricingInput
): RecalculatePricingOutput {
  const rawItems = Array.isArray(input.lineItems) ? input.lineItems : [];

  let subtotal = 0;
  const lineItems: PricingLineItemOutput[] = rawItems.map((item) => {
    const quantity = clampNonNegative(item.quantity);
    const unitPrice = clampNonNegative(item.unitPrice);
    const included = item.optional !== true || item.selected === true;
    const lineTotal = round2(quantity * unitPrice);

    if (included) {
      subtotal = round2(subtotal + lineTotal);
    }

    return {
      ...item,
      quantity,
      unitPrice,
      included,
      lineTotal,
    };
  });

  const requestedDiscount = clampNonNegative(input.discountAmount);
  const discountAmount = round2(Math.min(requestedDiscount, subtotal));
  const taxableBase = round2(Math.max(0, subtotal - discountAmount));

  const taxRatePercent = clampNonNegative(input.taxRatePercent);
  const taxAmount = round2(taxableBase * (taxRatePercent / 100));
  const totalCost = round2(taxableBase + taxAmount);

  const rawSchedule = Array.isArray(input.paymentSchedule) ? input.paymentSchedule : [];
  const paymentSchedule = normalizePaymentSchedule(rawSchedule, totalCost);

  return {
    lineItems,
    subtotal,
    discountAmount,
    taxRatePercent,
    taxAmount,
    totalCost,
    paymentSchedule,
  };
}

function normalizePaymentSchedule(
  schedule: PaymentScheduleInput[],
  totalCost: number
): PaymentScheduleOutput[] {
  if (schedule.length === 0) return [];

  const clampedPercentages = schedule.map((s) => clampNonNegative(s.percentage));
  const rawSum = clampedPercentages.reduce((acc, p) => acc + p, 0);

  const normalizedPercentages: number[] = [];
  let runningPct = 0;

  for (let i = 0; i < schedule.length; i++) {
    if (i === schedule.length - 1) {
      normalizedPercentages.push(round2(Math.max(0, 100 - runningPct)));
    } else {
      const pct =
        rawSum > 0
          ? round2((clampedPercentages[i] / rawSum) * 100)
          : round2(100 / schedule.length);
      normalizedPercentages.push(pct);
      runningPct = round2(runningPct + pct);
    }
  }

  const result: PaymentScheduleOutput[] = [];
  let runningAmount = 0;

  for (let i = 0; i < schedule.length; i++) {
    const pct = normalizedPercentages[i];
    let amount: number;
    if (i === schedule.length - 1) {
      amount = round2(Math.max(0, totalCost - runningAmount));
    } else {
      amount = round2(totalCost * (pct / 100));
      runningAmount = round2(runningAmount + amount);
    }

    result.push({
      label: schedule[i].label,
      percentage: pct,
      dueTrigger: schedule[i].dueTrigger,
      amount,
    });
  }

  return result;
}

/**
 * Adapter that applies `recalculateProposalPricing` to a full `ProposalData`
 * object, keeping `tax`, `taxAmount`, `taxRatePercent`, `discount`, `subtotal`,
 * `totalCost`, line item totals, and `paymentSchedule` deterministically in sync.
 */
export function recalculateProposalData(proposal: ProposalData): ProposalData {
  const summary = proposal.pricingSummary;
  const taxRatePercent =
    typeof summary.taxRatePercent === 'number'
      ? summary.taxRatePercent
      : summary.subtotal > 0 && summary.tax > 0
      ? round2((summary.tax / Math.max(1, summary.subtotal - (summary.discount || 0))) * 100)
      : 0;

  const calculated = recalculateProposalPricing({
    lineItems: (proposal.lineItems || []).map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitRate,
      optional: item.optional,
      selected: item.selected,
    })),
    taxRatePercent,
    discountAmount: summary.discount || 0,
    paymentSchedule: (summary.paymentSchedule || []).map((ps) => ({
      label: ps.milestone,
      percentage: ps.percentage,
      dueTrigger: ps.dueUpon,
    })),
  });

  return {
    ...proposal,
    lineItems: proposal.lineItems.map((item, idx) => {
      const calcItem = calculated.lineItems[idx];
      return {
        ...item,
        quantity: calcItem.quantity,
        unitRate: calcItem.unitPrice,
        total: calcItem.lineTotal,
      };
    }),
    pricingSummary: {
      ...summary,
      subtotal: calculated.subtotal,
      discount: calculated.discountAmount,
      tax: calculated.taxAmount,
      taxRatePercent: calculated.taxRatePercent,
      taxLabel: summary.taxLabel || (calculated.taxRatePercent === 18 ? 'GST' : 'Tax'),
      taxAmount: calculated.taxAmount,
      totalCost: calculated.totalCost,
      paymentSchedule: calculated.paymentSchedule.map((ps) => ({
        milestone: ps.label,
        percentage: ps.percentage,
        amount: ps.amount,
        dueUpon: ps.dueTrigger,
      })),
    },
  };
}
