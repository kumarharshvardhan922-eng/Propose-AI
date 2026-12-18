'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  Lock,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  X,
  AlertCircle,
} from 'lucide-react';
import { recalculateProposalData } from '@/lib/pricing/calculate';
import { ProposalData, THEMES, ThemeType } from '@/lib/schema/proposal';
import type { ProposalApproval, ProposalStatus } from '@/lib/db/models/Proposal';
import { useProposalTracking } from '@/lib/hooks/useProposalTracking';

export interface PublicProposalPayload {
  slug: string;
  status: ProposalStatus;
  clientName: string;
  proposalTitle: string;
  generatedJSON: ProposalData;
  theme: string;
  publishedAt: string | null;
  paymentLinkUrl: string | null;
  approval: ProposalApproval | null;
}

interface PublicProposalViewerProps {
  slug: string;
  initialLocked: boolean;
  isOwnerPreview?: boolean;
  lockedMeta?: {
    proposalTitle: string;
    contractorName: string;
    theme: string;
  };
  initialProposal?: PublicProposalPayload;
}

export default function PublicProposalViewer({
  slug,
  initialLocked,
  isOwnerPreview = false,
  lockedMeta,
  initialProposal,
}: PublicProposalViewerProps) {
  const [isLocked, setIsLocked] = useState(initialLocked);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [verifyingPin, setVerifyingPin] = useState(false);

  const [record, setRecord] = useState<PublicProposalPayload | undefined>(initialProposal);
  const [proposal, setProposal] = useState<ProposalData | undefined>(
    initialProposal ? recalculateProposalData(initialProposal.generatedJSON) : undefined
  );
  const [approval, setApproval] = useState<ProposalApproval | null>(
    initialProposal?.approval ?? null
  );

  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [signerName, setSignerName] = useState('');
  const [signerEmail, setSignerEmail] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [approving, setApproving] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);

  const executiveSummaryRef = useRef<HTMLElement | null>(null);
  const scopeRef = useRef<HTMLElement | null>(null);
  const timelineRef = useRef<HTMLElement | null>(null);
  const pricingRef = useRef<HTMLElement | null>(null);
  const termsRef = useRef<HTMLElement | null>(null);

  const sectionRefs = useMemo(
    () => ({
      executiveSummary: executiveSummaryRef,
      scope: scopeRef,
      timeline: timelineRef,
      pricing: pricingRef,
      terms: termsRef,
    }),
    []
  );

  useProposalTracking(slug, !isLocked && Boolean(proposal), sectionRefs);

  const themeKey = ((record?.theme || lockedMeta?.theme || 'slate') as ThemeType);
  const theme = THEMES[themeKey] || THEMES.slate;

  const handleUnlockPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setVerifyingPin(true);

    try {
      const res = await fetch(`/api/proposals/public/${encodeURIComponent(slug)}/verify-pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Incorrect PIN.');
      }

      const fetchRes = await fetch(`/api/proposals/public/${encodeURIComponent(slug)}`, {
        cache: 'no-store',
      });
      const fetchData = await fetchRes.json();
      if (!fetchRes.ok || !fetchData.proposal) {
        throw new Error('Failed to load proposal after unlocking.');
      }

      setRecord(fetchData.proposal);
      setProposal(recalculateProposalData(fetchData.proposal.generatedJSON));
      setApproval(fetchData.proposal.approval ?? null);
      setIsLocked(false);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Unable to verify PIN.');
    } finally {
      setVerifyingPin(false);
    }
  };

  const handleToggleOptionalItem = (idx: number) => {
    if (!proposal || isApproved) return;
    const cloned: ProposalData = JSON.parse(JSON.stringify(proposal));
    const item = cloned.lineItems[idx];
    if (!item || item.optional !== true) return;
    item.selected = !(item.selected === true);
    setProposal(recalculateProposalData(cloned));
  };

  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposal) return;
    setApproveError(null);
    setApproving(true);

    try {
      const selectedOptionalIds = (proposal.lineItems || [])
        .map((item, idx) => ({ item, id: item.id || `item-${idx + 1}` }))
        .filter(({ item }) => item.optional === true && item.selected === true)
        .map(({ id }) => id);

      const res = await fetch(`/api/proposals/public/${encodeURIComponent(slug)}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signerName,
          signerEmail,
          agreedToTerms,
          selectedOptionalIds,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to approve proposal.');
      }

      setApproval(data.approval);
      if (data.proposal) {
        setProposal(recalculateProposalData(data.proposal));
      }
      if (record) {
        setRecord({ ...record, status: 'approved', approval: data.approval });
      }
      setIsApproveModalOpen(false);
    } catch (err) {
      setApproveError(err instanceof Error ? err.message : 'Approval failed.');
    } finally {
      setApproving(false);
    }
  };

  if (isLocked) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 shadow-sm text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center mx-auto mb-4">
            <Lock className="w-5 h-5" />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
            {lockedMeta?.contractorName || 'Private Proposal'}
          </div>
          <h1 className="font-display text-xl font-extrabold text-slate-900 mb-2">
            {lockedMeta?.proposalTitle || 'Protected Client Proposal'}
          </h1>
          <p className="text-xs text-slate-500 mb-6">
            Enter the 4–6 digit access PIN shared with you to view and approve this proposal.
          </p>

          {pinError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2 text-left">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{pinError}</span>
            </div>
          )}

          <form onSubmit={handleUnlockPin} className="space-y-3">
            <input
              type="password"
              inputMode="numeric"
              pattern="\d{4,6}"
              maxLength={6}
              required
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter PIN"
              className="w-full text-center tracking-[0.4em] text-lg font-bold bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={verifyingPin}
              className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm rounded-xl transition disabled:opacity-70"
            >
              {verifyingPin ? 'Verifying...' : 'Unlock Proposal'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!proposal || !record) {
    return null;
  }

  const isApproved = record.status === 'approved' || Boolean(approval);
  const currencySymbol =
    proposal.pricingSummary.currency === 'USD' ? '$' : `${proposal.pricingSummary.currency} `;
  const initialDeposit = proposal.pricingSummary.paymentSchedule?.[0];
  const pdfUrl = `/api/proposals/public/${encodeURIComponent(slug)}/pdf`;

  return (
    <div
      className="min-h-screen bg-slate-50 pb-28"
      style={
        {
          '--primary': theme.primaryColor,
          '--secondary': theme.secondaryColor,
          '--accent-bg': theme.accentBg,
          '--badge-bg': theme.badgeBg,
          '--badge-text': theme.badgeText,
          '--border': theme.borderColor,
        } as React.CSSProperties
      }
    >
      {/* Top Bar */}
      {isOwnerPreview && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-semibold text-amber-900">
          Owner Preview — your views &amp; alerts are paused
        </div>
      )}
      <div className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--primary)] truncate">
              {proposal.contractorName}
            </div>
            <div className="text-xs font-semibold text-slate-600 truncate">
              Prepared for {proposal.clientName}
            </div>
          </div>

          <a
            href={pdfUrl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </a>
        </div>
      </div>

      {/* Main Document */}
      <div className="max-w-4xl mx-auto px-4 pt-6 sm:pt-10 space-y-6">
        {isApproved && approval && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-display font-bold text-sm text-emerald-900">
                  Approved by {approval.signerName} on{' '}
                  {new Date(approval.approvedAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </div>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Locked Total: {currencySymbol}
                  {approval.lockedTotalCost.toLocaleString()} • Snapshot Hash:{' '}
                  <code className="text-[11px]">{approval.lockedSnapshotHash.slice(0, 12)}...</code>
                </p>
              </div>
            </div>

            {record.paymentLinkUrl && (
              <a
                href={record.paymentLinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition shrink-0"
              >
                <span>Pay Advance Deposit Now</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 shadow-sm space-y-8">
          {/* Header */}
          <div className="pb-6 border-b-2 border-[var(--primary)]">
            <span className="inline-block bg-[var(--badge-bg)] text-[var(--badge-text)] font-bold px-2.5 py-0.5 rounded-full text-[11px] mb-3">
              CLIENT PROPOSAL • {proposal.timelineWeeks} WEEKS
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
              {proposal.proposalTitle}
            </h1>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-[var(--accent-bg)] border border-[var(--border)] rounded-xl p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--secondary)]">
                  Prepared For
                </div>
                <div className="font-bold text-slate-900 text-sm mt-0.5">{proposal.clientName}</div>
                {proposal.clientContactPerson && (
                  <div className="text-slate-600">{proposal.clientContactPerson}</div>
                )}
              </div>
              <div className="bg-[var(--accent-bg)] border border-[var(--border)] rounded-xl p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--secondary)]">
                  Prepared By
                </div>
                <div className="font-bold text-slate-900 text-sm mt-0.5">
                  {proposal.contractorName}
                </div>
                <div className="text-slate-600">{proposal.contractorContact}</div>
              </div>
            </div>
          </div>

          {/* 1. Executive Summary */}
          <section ref={executiveSummaryRef} data-section="executiveSummary">
            <h2 className="font-display text-base font-bold text-[var(--primary)] pb-1.5 border-b border-slate-200 mb-3">
              1. Executive Summary
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {proposal.executiveSummary}
            </p>
          </section>

          {/* 2. Scope & Exclusions */}
          <section ref={scopeRef} data-section="scope">
            <h2 className="font-display text-base font-bold text-[var(--primary)] pb-1.5 border-b border-slate-200 mb-3">
              2. Scope of Work & Deliverables
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed mb-4">
              {proposal.projectScope.overview}
            </p>

            <div className="grid grid-cols-1 gap-2 mb-4">
              {proposal.projectScope.deliverables.map((del, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-800 bg-slate-50 border-l-2 border-[var(--secondary)] p-3 rounded-r-xl"
                >
                  <Check className="w-4 h-4 text-[var(--secondary)] shrink-0 mt-0.5" />
                  <span>{del}</span>
                </div>
              ))}
            </div>

            {proposal.projectScope.exclusions?.length > 0 && (
              <div className="p-4 bg-amber-50/80 border border-amber-200 rounded-xl text-xs text-amber-900">
                <strong className="block mb-1.5">Explicit Exclusions (Out of Scope):</strong>
                <ul className="list-disc list-inside space-y-1 text-amber-800">
                  {proposal.projectScope.exclusions.map((ex, idx) => (
                    <li key={idx}>{ex}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 3. Timeline & Milestones */}
          <section ref={timelineRef} data-section="timeline">
            <h2 className="font-display text-base font-bold text-[var(--primary)] pb-1.5 border-b border-slate-200 mb-3">
              3. Project Schedule & Milestones ({proposal.timelineWeeks} Weeks)
            </h2>
            <div className="space-y-3">
              {proposal.milestones.map((m, idx) => (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 bg-white border border-slate-200 rounded-xl p-4"
                >
                  <div>
                    <div className="font-bold text-xs sm:text-sm text-slate-900">{m.phase}</div>
                    <ul className="mt-1.5 list-disc list-inside text-xs text-slate-600 space-y-0.5">
                      {m.deliverables.map((d, dIdx) => (
                        <li key={dIdx}>{d}</li>
                      ))}
                    </ul>
                  </div>
                  <span className="self-start bg-[var(--badge-bg)] text-[var(--badge-text)] text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0">
                    {m.duration}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Interactive Pricing */}
          <section ref={pricingRef} data-section="pricing">
            <h2 className="font-display text-base font-bold text-[var(--primary)] pb-1.5 border-b border-slate-200 mb-3">
              4. Investment & Interactive Options
            </h2>

            <div className="space-y-2.5 mb-5">
              {proposal.lineItems.map((item, idx) => {
                const isOptional = item.optional === true;
                const isIncluded = !isOptional || item.selected === true;

                return (
                  <div
                    key={item.id || idx}
                    onClick={() => {
                      if (isOptional && !isApproved) handleToggleOptionalItem(idx);
                    }}
                    className={`border rounded-xl p-4 transition ${
                      isOptional && !isApproved ? 'cursor-pointer hover:border-[var(--primary)]' : ''
                    } ${
                      isIncluded
                        ? 'bg-white border-slate-200'
                        : 'bg-slate-50 border-slate-200/80 opacity-65'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {isOptional ? (
                          <input
                            type="checkbox"
                            checked={item.selected === true}
                            disabled={isApproved}
                            onChange={() => handleToggleOptionalItem(idx)}
                            onClick={(e) => e.stopPropagation()}
                            className="mt-1 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                        ) : (
                          <span className="mt-1 w-2 h-2 rounded-full bg-[var(--primary)] shrink-0" />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-xs sm:text-sm text-slate-900">
                              {item.title}
                            </span>
                            {isOptional ? (
                              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                                Optional Add-on
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-slate-100 text-slate-600">
                                Core Scope
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-1">{item.description}</p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`font-bold text-sm ${
                            isIncluded ? 'text-slate-900' : 'line-through text-slate-400'
                          }`}
                        >
                          {currencySymbol}
                          {item.total.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {item.quantity} × {currencySymbol}
                          {item.unitRate.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Totals Box */}
            <div className="flex justify-end mb-6">
              <div className="w-full sm:w-80 bg-[var(--accent-bg)] border border-[var(--border)] rounded-xl p-4 space-y-1.5">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Subtotal:</span>
                  <span>
                    {currencySymbol}
                    {proposal.pricingSummary.subtotal.toLocaleString()}
                  </span>
                </div>
                {proposal.pricingSummary.discount > 0 && (
                  <div className="flex justify-between text-xs text-emerald-600 font-medium">
                    <span>Discount:</span>
                    <span>
                      -{currencySymbol}
                      {proposal.pricingSummary.discount.toLocaleString()}
                    </span>
                  </div>
                )}
                {(proposal.pricingSummary.taxAmount ?? proposal.pricingSummary.tax) > 0 && (
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>
                      {proposal.pricingSummary.taxLabel || 'Tax'}
                      {proposal.pricingSummary.taxRatePercent
                        ? ` (${proposal.pricingSummary.taxRatePercent}%)`
                        : ''}
                      :
                    </span>
                    <span>
                      {currencySymbol}
                      {(proposal.pricingSummary.taxAmount ?? proposal.pricingSummary.tax).toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-base font-extrabold text-[var(--primary)] pt-2 border-t-2 border-[var(--border)]">
                  <span>Total Investment:</span>
                  <span>
                    {currencySymbol}
                    {proposal.pricingSummary.totalCost.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Payment Schedule */}
            {proposal.pricingSummary.paymentSchedule?.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {proposal.pricingSummary.paymentSchedule.map((ps, idx) => (
                  <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                    <div className="font-bold text-xs text-slate-900">
                      {ps.milestone} ({ps.percentage}%)
                    </div>
                    <div className="text-base font-extrabold text-[var(--primary)] my-0.5">
                      {currencySymbol}
                      {ps.amount.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-500">{ps.dueUpon}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* ROI Pitch */}
          {proposal.roiPitch && (
            <div className="p-4 bg-gradient-to-r from-[var(--accent-bg)] to-white border border-[var(--border)] rounded-xl">
              <div className="font-bold text-xs text-[var(--primary)] flex items-center gap-1.5 mb-1">
                <Sparkles className="w-4 h-4 text-[var(--secondary)]" />
                <span>Expected Return on Investment</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{proposal.roiPitch}</p>
            </div>
          )}

          {/* 5. Terms & Conditions */}
          <section ref={termsRef} data-section="terms">
            <h2 className="font-display text-base font-bold text-[var(--primary)] pb-1.5 border-b border-slate-200 mb-3">
              5. Terms & Commercial Agreement
            </h2>
            <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-600">
              {proposal.termsAndConditions.map((term, idx) => (
                <li key={idx}>{term}</li>
              ))}
            </ul>
          </section>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <p className="text-xs text-slate-500">{proposal.callToAction}</p>
            <a
              href={pdfUrl}
              className="text-xs font-semibold text-[var(--primary)] hover:underline shrink-0 ml-4"
            >
              Download PDF
            </a>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-lg">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div>
            <div className="text-[11px] text-slate-500 font-medium">
              {isApproved ? 'Approved Total' : 'Live Total'}
            </div>
            <div className="font-display text-lg sm:text-xl font-black text-slate-900">
              {currencySymbol}
              {proposal.pricingSummary.totalCost.toLocaleString()}
            </div>
          </div>

          {isApproved && approval ? (
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                <CheckCircle2 className="w-4 h-4" />
                <span>Approved by {approval.signerName}</span>
              </span>
              {record.paymentLinkUrl && (
                <a
                  href={record.paymentLinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition"
                >
                  <span>Pay Deposit</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          ) : (
            <button
              onClick={() => setIsApproveModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm font-bold text-white shadow-md transition"
              style={{ backgroundColor: theme.primaryColor }}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Approve Proposal</span>
            </button>
          )}
        </div>
      </div>

      {/* 1-Click Commercial Approval Modal */}
      {isApproveModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                Approve Commercial Proposal
              </h3>
              <button
                onClick={() => setIsApproveModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Final Deterministic Total:</span>
                <strong className="text-slate-900">
                  {currencySymbol}
                  {proposal.pricingSummary.totalCost.toLocaleString()}
                </strong>
              </div>
              {initialDeposit && (
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    Initial Deposit ({initialDeposit.percentage}%):
                  </span>
                  <strong className="text-slate-900">
                    {currencySymbol}
                    {initialDeposit.amount.toLocaleString()}
                  </strong>
                </div>
              )}
            </div>

            {approveError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                <span>{approveError}</span>
              </div>
            )}

            <form onSubmit={handleApproveSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Signer Full Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Work Email
                </label>
                <input
                  type="email"
                  required
                  value={signerEmail}
                  onChange={(e) => setSignerEmail(e.target.value)}
                  placeholder="jane@company.com"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-600"
                />
                <span>
                  I authorize and approve this commercial proposal and its terms.
                </span>
              </label>

              <p className="text-[11px] text-slate-400">
                Commercial Proposal Approval with Audit Trail (IP address, timestamp &amp; locked
                snapshot hash).
              </p>

              <button
                type="submit"
                disabled={approving}
                className="w-full py-3 px-4 rounded-xl text-sm font-bold text-white shadow-md transition disabled:opacity-70"
                style={{ backgroundColor: theme.primaryColor }}
              >
                {approving ? 'Locking Approval...' : 'Confirm & Approve Proposal'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
