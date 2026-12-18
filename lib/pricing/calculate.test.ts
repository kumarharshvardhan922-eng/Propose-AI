import { describe, it, expect } from 'vitest';
import { recalculateProposalPricing, round2 } from './calculate';

describe('recalculateProposalPricing', () => {
  it('calculates standard USD proposal with 50/50 payment schedule', () => {
    const result = recalculateProposalPricing({
      lineItems: [
        { id: '1', title: 'Discovery', quantity: 1, unitPrice: 1200 },
        { id: '2', title: 'Implementation', quantity: 2, unitPrice: 1500 },
      ],
      taxRatePercent: 0,
      discountAmount: 200,
      paymentSchedule: [
        { label: 'Deposit', percentage: 50, dueTrigger: 'Upon signing' },
        { label: 'Final', percentage: 50, dueTrigger: 'Upon launch' },
      ],
    });

    expect(result.subtotal).toBe(4200);
    expect(result.discountAmount).toBe(200);
    expect(result.taxAmount).toBe(0);
    expect(result.totalCost).toBe(4000);
    expect(result.paymentSchedule).toEqual([
      { label: 'Deposit', percentage: 50, dueTrigger: 'Upon signing', amount: 2000 },
      { label: 'Final', percentage: 50, dueTrigger: 'Upon launch', amount: 2000 },
    ]);
  });

  it('calculates INR proposal with 18% GST and 2-decimal rounding precision', () => {
    const result = recalculateProposalPricing({
      lineItems: [
        { id: '1', title: 'SaaS MVP Sprint', quantity: 3, unitPrice: 33333.33 },
        { id: '2', title: 'QA & DevOps', quantity: 1, unitPrice: 12500.55 },
      ],
      taxRatePercent: 18,
      discountAmount: 0,
      paymentSchedule: [
        { label: 'Kickoff', percentage: 40, dueTrigger: 'Day 1' },
        { label: 'Beta', percentage: 30, dueTrigger: 'Week 3' },
        { label: 'Handover', percentage: 30, dueTrigger: 'Launch' },
      ],
    });

    // 3 * 33333.33 = 99999.99; + 12500.55 = 112500.54
    expect(result.subtotal).toBe(112500.54);
    expect(result.taxRatePercent).toBe(18);
    // 112500.54 * 0.18 = 20250.0972 -> 20250.10
    expect(result.taxAmount).toBe(20250.1);
    expect(result.totalCost).toBe(132750.64);

    const scheduleSum = round2(
      result.paymentSchedule.reduce((sum, m) => sum + m.amount, 0)
    );
    expect(scheduleSum).toBe(result.totalCost);
  });

  it('excludes optional add-ons unless selected === true', () => {
    const baseItems = [
      { id: '1', title: 'Core Website', quantity: 1, unitPrice: 3000 },
      {
        id: '2',
        title: 'SEO Audit Add-on',
        quantity: 1,
        unitPrice: 750,
        optional: true,
        selected: false,
      },
      {
        id: '3',
        title: 'Analytics Setup Add-on',
        quantity: 2,
        unitPrice: 250,
        optional: true,
        selected: true,
      },
    ];

    const withUnselected = recalculateProposalPricing({
      lineItems: baseItems,
      taxRatePercent: 10,
      paymentSchedule: [{ label: 'Full', percentage: 100, dueTrigger: 'Kickoff' }],
    });

    expect(withUnselected.lineItems[1].included).toBe(false);
    expect(withUnselected.lineItems[2].included).toBe(true);
    expect(withUnselected.subtotal).toBe(3500);
    expect(withUnselected.taxAmount).toBe(350);
    expect(withUnselected.totalCost).toBe(3850);

    const withAllSelected = recalculateProposalPricing({
      lineItems: baseItems.map((item) =>
        item.optional ? { ...item, selected: true } : item
      ),
      taxRatePercent: 10,
      paymentSchedule: [{ label: 'Full', percentage: 100, dueTrigger: 'Kickoff' }],
    });

    expect(withAllSelected.subtotal).toBe(4250);
    expect(withAllSelected.taxAmount).toBe(425);
    expect(withAllSelected.totalCost).toBe(4675);
  });

  it('normalizes payment milestones summing to 95% or 110% to exactly 100% and totalCost', () => {
    const underResult = recalculateProposalPricing({
      lineItems: [{ id: '1', title: 'Build', quantity: 1, unitPrice: 1000 }],
      paymentSchedule: [
        { label: 'M1', percentage: 45, dueTrigger: 'Start' },
        { label: 'M2', percentage: 30, dueTrigger: 'Mid' },
        { label: 'M3', percentage: 20, dueTrigger: 'End' },
      ], // sums to 95%
    });

    const underPctSum = round2(
      underResult.paymentSchedule.reduce((acc, m) => acc + m.percentage, 0)
    );
    const underAmtSum = round2(
      underResult.paymentSchedule.reduce((acc, m) => acc + m.amount, 0)
    );
    expect(underPctSum).toBe(100);
    expect(underAmtSum).toBe(underResult.totalCost);

    const overResult = recalculateProposalPricing({
      lineItems: [{ id: '1', title: 'Build', quantity: 1, unitPrice: 999.99 }],
      paymentSchedule: [
        { label: 'M1', percentage: 50, dueTrigger: 'Start' },
        { label: 'M2', percentage: 35, dueTrigger: 'Mid' },
        { label: 'M3', percentage: 25, dueTrigger: 'End' },
      ], // sums to 110%
    });

    const overPctSum = round2(
      overResult.paymentSchedule.reduce((acc, m) => acc + m.percentage, 0)
    );
    const overAmtSum = round2(
      overResult.paymentSchedule.reduce((acc, m) => acc + m.amount, 0)
    );
    expect(overPctSum).toBe(100);
    expect(overAmtSum).toBe(overResult.totalCost);
  });

  it('handles edge cases: empty line items, zero quantities, and negative numbers clamped safely', () => {
    const emptyResult = recalculateProposalPricing({
      lineItems: [],
      taxRatePercent: 18,
      discountAmount: 500,
      paymentSchedule: [
        { label: 'Deposit', percentage: 50, dueTrigger: 'Now' },
        { label: 'Final', percentage: 50, dueTrigger: 'Later' },
      ],
    });

    expect(emptyResult.subtotal).toBe(0);
    expect(emptyResult.discountAmount).toBe(0);
    expect(emptyResult.taxAmount).toBe(0);
    expect(emptyResult.totalCost).toBe(0);
    expect(emptyResult.paymentSchedule.every((m) => m.amount === 0)).toBe(true);

    const negativeResult = recalculateProposalPricing({
      lineItems: [
        { id: '1', title: 'Zero Qty', quantity: 0, unitPrice: 500 },
        { id: '2', title: 'Neg Qty', quantity: -3, unitPrice: 200 },
        { id: '3', title: 'Neg Price', quantity: 2, unitPrice: -100 },
        { id: '4', title: 'Valid Item', quantity: 1, unitPrice: 300 },
      ],
      taxRatePercent: -18,
      discountAmount: 9999, // exceeds subtotal (300)
      paymentSchedule: [],
    });

    expect(negativeResult.lineItems[0].lineTotal).toBe(0);
    expect(negativeResult.lineItems[1].quantity).toBe(0);
    expect(negativeResult.lineItems[1].lineTotal).toBe(0);
    expect(negativeResult.lineItems[2].unitPrice).toBe(0);
    expect(negativeResult.lineItems[2].lineTotal).toBe(0);
    expect(negativeResult.subtotal).toBe(300);
    expect(negativeResult.discountAmount).toBe(300);
    expect(negativeResult.taxRatePercent).toBe(0);
    expect(negativeResult.taxAmount).toBe(0);
    expect(negativeResult.totalCost).toBe(0);
    expect(negativeResult.paymentSchedule).toEqual([]);
  });
});
