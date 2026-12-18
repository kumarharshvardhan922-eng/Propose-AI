'use client';

import React, { useState } from 'react';
import {
  Download,
  Check,
  Save,
  Copy,
  Sparkles,
  Edit3,
  Calendar,
  DollarSign,
  Layers,
  FileCheck,
  Building2,
  User,
  ShieldAlert,
  Printer,
  Share2,
  ExternalLink,
  Lock,
  CreditCard,
  X,
  MessageCircle,
  BookmarkPlus,
  Library,
  CopyPlus,
} from 'lucide-react';
import { ProposalData, THEMES, ThemeType } from '@/lib/schema/proposal';
import { recalculateProposalData } from '@/lib/pricing/calculate';

interface ProposalPreviewProps {
  proposal: ProposalData;
  onUpdateProposal?: (updated: ProposalData) => void;
  onSaved?: () => void;
  defaultTheme?: ThemeType;
  defaultPaymentLink?: string;
  onOpenServiceLibrary?: () => void;
  onSaveLineItemToLibrary?: (item: ProposalData['lineItems'][number]) => void;
  isApprovedLocked?: boolean;
  onDuplicateRevision?: () => void;
}

export default function ProposalPreview({
  proposal,
  onUpdateProposal,
  onSaved,
  defaultTheme = 'slate',
  defaultPaymentLink = '',
  onOpenServiceLibrary,
  onSaveLineItemToLibrary,
  isApprovedLocked = false,
  onDuplicateRevision,
}: ProposalPreviewProps) {
  const [currentTheme, setCurrentTheme] = useState<ThemeType>(defaultTheme);
  const [isExporting, setIsExporting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [savedProposalId, setSavedProposalId] = useState<string | null>(null);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [paymentLinkUrl, setPaymentLinkUrl] = useState(defaultPaymentLink);
  const [accessPin, setAccessPin] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [savedBlockIdx, setSavedBlockIdx] = useState<number | null>(null);

  React.useEffect(() => {
    setCurrentTheme(defaultTheme);
  }, [defaultTheme]);

  React.useEffect(() => {
    if (defaultPaymentLink && !paymentLinkUrl) {
      setPaymentLinkUrl(defaultPaymentLink);
    }
  }, [defaultPaymentLink, paymentLinkUrl]);

  const theme = THEMES[currentTheme] || THEMES.slate;
  const currencySymbol = proposal.pricingSummary.currency === 'USD' ? '$' : `${proposal.pricingSummary.currency} `;

  // One-click PDF Export via Puppeteer Endpoint
  const handleDownloadPDF = async () => {
    try {
      setIsExporting(true);
      const res = await fetch('/api/proposals/export-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proposal,
          theme: currentTheme,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'PDF generation failed');
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const cleanName = proposal.clientName.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
      a.download = `Proposal_${cleanName}_${Date.now()}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      alert(`Export error: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  // Save Proposal to Database / Local Archive
  const handleSaveToDashboard = async () => {
    try {
      setIsSaving(true);
      const res = await fetch('/api/proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: proposal.clientName,
          proposalTitle: proposal.proposalTitle,
          projectScope: proposal.projectScope.overview,
          generatedJSON: proposal,
          theme: currentTheme,
        }),
      });

      if (res.ok) {
        const saved = await res.json();
        if (saved?.proposal?._id) setSavedProposalId(saved.proposal._id);
        if (saved?.proposal?.slug) setPublishedSlug(saved.proposal.slug);
        setSaveSuccess(true);
        if (onSaved) onSaved();
        setTimeout(() => setSaveSuccess(false), 2000);
      }
    } catch (err) {
      console.error('Failed to save proposal:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublishAndShare = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishError(null);
    setIsPublishing(true);

    try {
      const cleanPaymentUrl = paymentLinkUrl.trim() || null;
      const cleanPin = accessPin.trim() || null;

      let targetId = savedProposalId;
      let targetSlug = publishedSlug;

      if (!targetId) {
        const createRes = await fetch('/api/proposals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientName: proposal.clientName,
            proposalTitle: proposal.proposalTitle,
            projectScope: proposal.projectScope.overview,
            generatedJSON: proposal,
            theme: currentTheme,
            isPublished: true,
            status: 'sent',
            paymentLinkUrl: cleanPaymentUrl,
          }),
        });
        const createData = await createRes.json();
        if (!createRes.ok) {
          throw new Error(createData.error || 'Failed to save proposal for publishing.');
        }
        targetId = createData.proposal._id;
        targetSlug = createData.proposal.slug;
        setSavedProposalId(targetId);
        setPublishedSlug(targetSlug);
      }

      const patchRes = await fetch(`/api/proposals/${targetId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          generatedJSON: proposal,
          theme: currentTheme,
          isPublished: true,
          status: 'sent',
          paymentLinkUrl: cleanPaymentUrl,
          ...(cleanPin ? { accessPin: cleanPin } : {}),
        }),
      });
      const patchData = await patchRes.json();
      if (!patchRes.ok) {
        throw new Error(patchData.error || 'Failed to publish proposal.');
      }
      if (patchData?.proposal?.slug) {
        setPublishedSlug(patchData.proposal.slug);
      }
      if (onSaved) onSaved();
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Unable to publish proposal.');
    } finally {
      setIsPublishing(false);
    }
  };

  const liveShareUrl =
    typeof window !== 'undefined' && publishedSlug
      ? `${window.location.origin}/p/${publishedSlug}`
      : publishedSlug
      ? `/p/${publishedSlug}`
      : '';

  const handleCopyShareUrl = () => {
    if (!liveShareUrl) return;
    navigator.clipboard.writeText(liveShareUrl);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 1800);
  };

  // Copy raw JSON
  const handleCopyJSON = () => {
    navigator.clipboard.writeText(JSON.stringify(proposal, null, 2));
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 1500);
  };

  // Inline field updater
  const updateField = (path: string, value: any) => {
    if (!onUpdateProposal) return;
    let cloned: ProposalData = JSON.parse(JSON.stringify(proposal));
    const parts = path.split('.');
    let target: any = cloned;
    for (let i = 0; i < parts.length - 1; i++) {
      target = target[parts[i]];
    }
    target[parts[parts.length - 1]] = value;

    // Recalculate financials deterministically whenever line items or pricing summary change
    if (path.startsWith('lineItems') || path.startsWith('pricingSummary')) {
      cloned = recalculateProposalData(cloned);
    }

    onUpdateProposal(cloned);
  };

  const handleTaxRateToggle = (ratePercent: number, label: string) => {
    if (!onUpdateProposal) return;
    const cloned: ProposalData = JSON.parse(JSON.stringify(proposal));
    cloned.pricingSummary.taxRatePercent = ratePercent;
    cloned.pricingSummary.taxLabel = label;
    onUpdateProposal(recalculateProposalData(cloned));
  };

  const handleToggleOptionalSelected = (idx: number) => {
    if (!onUpdateProposal) return;
    const cloned: ProposalData = JSON.parse(JSON.stringify(proposal));
    const item = cloned.lineItems[idx];
    if (!item) return;
    item.selected = !(item.selected === true);
    onUpdateProposal(recalculateProposalData(cloned));
  };

  const currentDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="w-full flex flex-col items-center">
      {isApprovedLocked && (
        <div className="w-full mb-4 bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-emerald-900">
          <div className="flex items-center gap-2 font-semibold">
            <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              This proposal is <strong>Approved &amp; Locked</strong>. Duplicate it as a revision to make edits.
            </span>
          </div>
          {onDuplicateRevision && (
            <button
              type="button"
              onClick={onDuplicateRevision}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0 transition"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              <span>Duplicate as Revision</span>
            </button>
          )}
        </div>
      )}
      
      {/* Top Action Toolbar */}
      <div className="w-full flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 p-3 rounded-2xl mb-4 shadow-sm">
        
        {/* Theme Picker */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Theme:</span>
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {(Object.keys(THEMES) as ThemeType[]).map((key) => {
              const t = THEMES[key];
              const isSelected = currentTheme === key;
              return (
                <button
                  key={key}
                  onClick={() => setCurrentTheme(key)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-xs ring-1 ring-blue-500/40 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                  title={t.name}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shadow-xs"
                    style={{ backgroundColor: t.primaryColor }}
                  />
                  <span className="capitalize">{t.name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => !isApprovedLocked && setIsEditing(!isEditing)}
            disabled={isApprovedLocked}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition disabled:opacity-50 ${
              isEditing
                ? 'bg-blue-50 text-blue-700 border-blue-300 font-semibold'
                : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200 shadow-xs'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{isEditing ? 'Editing Mode' : 'Edit Live'}</span>
          </button>

          <button
            onClick={handleCopyJSON}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-medium border border-slate-200 shadow-xs transition"
            title="Copy structured OpenAI Zod JSON"
          >
            {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{isCopied ? 'Copied' : 'JSON'}</span>
          </button>

          <button
            onClick={handleSaveToDashboard}
            disabled={isSaving}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-medium border border-slate-200 shadow-xs transition"
          >
            {saveSuccess ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Saved!</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>Save</span>
              </>
            )}
          </button>

          <button
            onClick={() => setIsPublishOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Publish &amp; Share</span>
          </button>

          <button
            onClick={handleDownloadPDF}
            disabled={isExporting}
            className="flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition transform active:scale-95"
          >
            {isExporting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Rendering PDF...</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </>
            )}
          </button>
        </div>

      </div>

      {/* Visual Live A4 Document Container */}
      <div
        className="w-full a4-document-preview rounded-xl p-8 sm:p-12 transition-all duration-300"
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

        {/* Top Proposal Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pb-6 border-b-2 border-[var(--primary)] mb-8">
          <div className="flex-1">
            <div className="inline-flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-[var(--primary)] mb-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)]" />
              {isEditing ? (
                <input
                  type="text"
                  value={proposal.contractorName}
                  onChange={(e) => updateField('contractorName', e.target.value)}
                  className="border border-slate-300 rounded px-1.5 py-0.5 text-xs text-slate-800"
                />
              ) : (
                <span>{proposal.contractorName}</span>
              )}
            </div>

            {isEditing ? (
              <textarea
                value={proposal.proposalTitle}
                onChange={(e) => updateField('proposalTitle', e.target.value)}
                rows={2}
                className="w-full font-display text-2xl sm:text-3xl font-extrabold text-slate-900 border border-slate-300 rounded p-1.5"
              />
            ) : (
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
                {proposal.proposalTitle}
              </h1>
            )}
          </div>

          <div className="text-right text-xs text-slate-500 space-y-1">
            <span className="inline-block bg-[var(--badge-bg)] text-[var(--badge-text)] font-bold px-2.5 py-0.5 rounded-full text-[11px] mb-1">
              CONFIDENTIAL PROPOSAL
            </span>
            <div><strong>Date:</strong> {currentDate}</div>
            <div><strong>Estimated Schedule:</strong> {proposal.timelineWeeks} Weeks</div>
            <div><strong>Valid For:</strong> 30 Days</div>
          </div>
        </div>

        {/* Stakeholder Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
          <div className="bg-[var(--accent-bg)] border border-[var(--border)] rounded-xl p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--secondary)] mb-1">Prepared For</div>
            {isEditing ? (
              <div className="space-y-1">
                <input
                  type="text"
                  value={proposal.clientName}
                  onChange={(e) => updateField('clientName', e.target.value)}
                  className="w-full font-bold text-sm text-slate-900 border border-slate-300 rounded px-2 py-0.5"
                />
                <input
                  type="text"
                  value={proposal.clientContactPerson || ''}
                  placeholder="Contact Person"
                  onChange={(e) => updateField('clientContactPerson', e.target.value)}
                  className="w-full text-xs text-slate-700 border border-slate-300 rounded px-2 py-0.5"
                />
              </div>
            ) : (
              <>
                <div className="font-bold text-base text-slate-900">{proposal.clientName}</div>
                <div className="text-xs text-slate-600">{proposal.clientContactPerson || 'Primary Stakeholder'}</div>
                {proposal.clientIndustry && (
                  <div className="text-xs text-slate-500 mt-0.5">Industry: {proposal.clientIndustry}</div>
                )}
              </>
            )}
          </div>

          <div className="bg-[var(--accent-bg)] border border-[var(--border)] rounded-xl p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--secondary)] mb-1">Prepared By</div>
            <div className="font-bold text-base text-slate-900">{proposal.contractorName}</div>
            {isEditing ? (
              <input
                type="text"
                value={proposal.contractorContact}
                onChange={(e) => updateField('contractorContact', e.target.value)}
                className="w-full text-xs text-slate-700 border border-slate-300 rounded px-2 py-0.5 mt-1"
              />
            ) : (
              <div className="text-xs text-slate-600">{proposal.contractorContact}</div>
            )}
            <div className="text-xs text-slate-500">Solutions Engineering & Advisory</div>
          </div>
        </div>

        {/* 1. Executive Summary */}
        <div className="mb-8">
          <h2 className="font-display text-base font-bold text-[var(--primary)] flex items-center gap-2 pb-1.5 border-b border-slate-200 mb-3">
            <span className="w-1.5 h-4 bg-[var(--primary)] rounded-full" />
            1. Executive Summary
          </h2>
          {isEditing ? (
            <textarea
              value={proposal.executiveSummary}
              onChange={(e) => updateField('executiveSummary', e.target.value)}
              rows={5}
              className="w-full text-xs text-slate-700 leading-relaxed border border-slate-300 rounded p-2"
            />
          ) : (
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line text-justify">
              {proposal.executiveSummary}
            </p>
          )}
        </div>

        {/* 2. Scope & Deliverables */}
        <div className="mb-8">
          <h2 className="font-display text-base font-bold text-[var(--primary)] flex items-center gap-2 pb-1.5 border-b border-slate-200 mb-3">
            <span className="w-1.5 h-4 bg-[var(--primary)] rounded-full" />
            2. Scope of Work & Deliverables
          </h2>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed mb-3">
            {proposal.projectScope.overview}
          </p>

          <div className="font-bold text-xs text-slate-900 mt-3 mb-2">Key Deliverables Included:</div>
          <div className="grid grid-cols-1 gap-2">
            {proposal.projectScope.deliverables.map((del, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 text-xs text-slate-800 bg-slate-50 border-l-2 border-[var(--secondary)] p-2.5 rounded-r-lg"
              >
                <Check className="w-4 h-4 text-[var(--secondary)] shrink-0 mt-0.5" />
                <span>{del}</span>
              </div>
            ))}
          </div>

          {proposal.projectScope.exclusions && proposal.projectScope.exclusions.length > 0 && (
            <div className="mt-3.5 p-3 bg-amber-50/80 border border-amber-200/80 rounded-lg text-xs text-amber-900">
              <strong className="block mb-1">Explicit Exclusions (Out of Scope):</strong>
              <ul className="list-disc list-inside space-y-0.5 text-amber-800">
                {proposal.projectScope.exclusions.map((ex, idx) => (
                  <li key={idx}>{ex}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* 3. Milestones Roadmap */}
        <div className="mb-8">
          <h2 className="font-display text-base font-bold text-[var(--primary)] flex items-center gap-2 pb-1.5 border-b border-slate-200 mb-3">
            <span className="w-1.5 h-4 bg-[var(--primary)] rounded-full" />
            3. Project Schedule & Milestones ({proposal.timelineWeeks} Weeks Total)
          </h2>
          <div className="space-y-2.5">
            {proposal.milestones.map((m, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm"
              >
                <div className="flex-1">
                  <div className="font-bold text-xs text-slate-900">{m.phase}</div>
                  <ul className="mt-1 list-square list-inside text-[11.5px] text-slate-500 space-y-0.5">
                    {m.deliverables.map((d, dIdx) => (
                      <li key={dIdx}>{d}</li>
                    ))}
                  </ul>
                </div>
                <span className="bg-[var(--badge-bg)] text-[var(--badge-text)] text-[11px] font-bold px-2 py-0.5 rounded ml-3 shrink-0">
                  {m.duration}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Financial Investment & Pricing Table */}
        <div className="mb-8">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200 mb-3">
            <h2 className="font-display text-base font-bold text-[var(--primary)] flex items-center gap-2">
              <span className="w-1.5 h-4 bg-[var(--primary)] rounded-full" />
              4. Investment &amp; Pricing Breakdown
            </h2>
            {onOpenServiceLibrary && (
              <button
                type="button"
                onClick={onOpenServiceLibrary}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition"
              >
                <Library className="w-3.5 h-3.5" />
                <span>Insert from Library</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl mb-4">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--primary)] text-white uppercase text-[10.5px] tracking-wider">
                <tr>
                  <th className="py-2.5 px-3">Service / Component</th>
                  <th className="py-2.5 px-3 text-center">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Rate</th>
                  <th className="py-2.5 px-3 text-right">Total ({currencySymbol.trim()})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {proposal.lineItems.map((item, idx) => {
                  const isExcludedOptional = item.optional === true && item.selected !== true;
                  return (
                  <tr
                    key={idx}
                    className={`${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'} ${
                      isExcludedOptional ? 'opacity-55' : ''
                    }`}
                  >
                    <td className="py-3 px-3">
                      <div className="flex items-start gap-2">
                        {(item.optional === true || isEditing) && onUpdateProposal && (
                          <input
                            type="checkbox"
                            checked={item.optional !== true || item.selected === true}
                            onChange={() => {
                              if (item.optional !== true) {
                                updateField(`lineItems.${idx}.optional`, true);
                                updateField(`lineItems.${idx}.selected`, false);
                              } else {
                                handleToggleOptionalSelected(idx);
                              }
                            }}
                            title={item.optional ? 'Toggle optional add-on' : 'Mark as optional add-on'}
                            className="mt-1 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                        )}
                        <div className="flex-1">
                          {isEditing ? (
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) => updateField(`lineItems.${idx}.title`, e.target.value)}
                              className="w-full font-bold text-xs text-slate-900 border border-slate-300 rounded px-1.5 py-0.5 mb-1"
                            />
                          ) : (
                            <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                              <span>{item.title}</span>
                              {item.optional === true && (
                                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-100 text-slate-600 border border-slate-200">
                                  {item.selected ? 'Optional (Included)' : 'Optional Add-on'}
                                </span>
                              )}
                            </div>
                          )}
                          <div className="text-[11px] text-slate-500">{item.description}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center text-slate-600">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          value={item.quantity}
                          onChange={(e) => updateField(`lineItems.${idx}.quantity`, Math.max(0, parseFloat(e.target.value) || 0))}
                          className="w-14 text-center border border-slate-300 rounded px-1 py-0.5 text-xs"
                        />
                      ) : (
                        item.quantity
                      )}
                    </td>
                    <td className="py-3 px-3 text-right text-slate-600">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          value={item.unitRate}
                          onChange={(e) => updateField(`lineItems.${idx}.unitRate`, Math.max(0, parseFloat(e.target.value) || 0))}
                          className="w-20 text-right border border-slate-300 rounded px-1 py-0.5 text-xs"
                        />
                      ) : (
                        `${currencySymbol}${item.unitRate.toLocaleString()}`
                      )}
                    </td>
                    <td className={`py-3 px-3 text-right font-bold ${isExcludedOptional ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                      <div className="inline-flex items-center justify-end gap-2">
                        <span>{currencySymbol}{item.total.toLocaleString()}</span>
                        {onSaveLineItemToLibrary && (
                          <button
                            type="button"
                            onClick={() => {
                              onSaveLineItemToLibrary(item);
                              setSavedBlockIdx(idx);
                              setTimeout(() => setSavedBlockIdx(null), 1500);
                            }}
                            title="Save to Service Library"
                            className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-blue-600 transition"
                          >
                            {savedBlockIdx === idx ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <BookmarkPlus className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Subtotal & Total Box */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            {onUpdateProposal && (
              <div className="flex items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-slate-500 mr-1">Tax Mode:</span>
                <button
                  type="button"
                  onClick={() => handleTaxRateToggle(0, 'Tax')}
                  className={`px-2.5 py-1 rounded-lg border font-medium transition ${
                    (proposal.pricingSummary.taxRatePercent ?? 0) === 0
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  0% (No Tax)
                </button>
                <button
                  type="button"
                  onClick={() => handleTaxRateToggle(18, 'GST')}
                  className={`px-2.5 py-1 rounded-lg border font-medium transition ${
                    proposal.pricingSummary.taxRatePercent === 18
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  18% GST
                </button>
              </div>
            )}
            <div className="w-72 bg-[var(--accent-bg)] border border-[var(--border)] rounded-xl p-3.5 space-y-1.5">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Subtotal:</span>
                <span>{currencySymbol}{proposal.pricingSummary.subtotal.toLocaleString()}</span>
              </div>
              {proposal.pricingSummary.discount > 0 && (
                <div className="flex justify-between text-xs text-emerald-600 font-medium">
                  <span>Discount:</span>
                  <span>-{currencySymbol}{proposal.pricingSummary.discount.toLocaleString()}</span>
                </div>
              )}
              {(proposal.pricingSummary.taxAmount ?? proposal.pricingSummary.tax) > 0 && (
                <div className="flex justify-between text-xs text-slate-600">
                  <span>
                    {proposal.pricingSummary.taxLabel || 'Tax'}
                    {proposal.pricingSummary.taxRatePercent ? ` (${proposal.pricingSummary.taxRatePercent}%)` : ''}:
                  </span>
                  <span>
                    {currencySymbol}
                    {(proposal.pricingSummary.taxAmount ?? proposal.pricingSummary.tax).toLocaleString()}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-base font-extrabold text-[var(--primary)] pt-2 border-t-2 border-[var(--border)]">
                <span>Total Investment:</span>
                <span>{currencySymbol}{proposal.pricingSummary.totalCost.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 5. Payment Schedule */}
        {proposal.pricingSummary.paymentSchedule && proposal.pricingSummary.paymentSchedule.length > 0 && (
          <div className="mb-8">
            <h2 className="font-display text-base font-bold text-[var(--primary)] flex items-center gap-2 pb-1.5 border-b border-slate-200 mb-3">
              <span className="w-1.5 h-4 bg-[var(--primary)] rounded-full" />
              5. Payment Schedule
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {proposal.pricingSummary.paymentSchedule.map((ps, idx) => (
                <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <div className="font-bold text-xs text-slate-900">{ps.milestone} ({ps.percentage}%)</div>
                  <div className="text-base font-extrabold text-[var(--primary)] my-0.5">
                    {currencySymbol}{ps.amount.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500">{ps.dueUpon}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ROI Pitch */}
        {proposal.roiPitch && (
          <div className="mb-8 p-4 bg-gradient-to-r from-[var(--accent-bg)] to-white border border-[var(--border)] rounded-xl">
            <div className="font-bold text-xs text-[var(--primary)] flex items-center gap-1.5 mb-1">
              <Sparkles className="w-4 h-4 text-[var(--secondary)]" />
              <span>Expected Business Return on Investment (ROI)</span>
            </div>
            {isEditing ? (
              <textarea
                value={proposal.roiPitch}
                onChange={(e) => updateField('roiPitch', e.target.value)}
                rows={3}
                className="w-full text-xs text-slate-700 leading-relaxed border border-slate-300 rounded p-2"
              />
            ) : (
              <p className="text-xs text-slate-700 leading-relaxed">
                {proposal.roiPitch}
              </p>
            )}
          </div>
        )}

        {/* 6. Terms & Agreement */}
        <div className="mb-8">
          <h2 className="font-display text-base font-bold text-[var(--primary)] flex items-center gap-2 pb-1.5 border-b border-slate-200 mb-3">
            <span className="w-1.5 h-4 bg-[var(--primary)] rounded-full" />
            6. Terms & Commercial Agreement
          </h2>
          <ul className="list-disc list-inside space-y-1 text-[11.5px] text-slate-600">
            {proposal.termsAndConditions.map((term, idx) => (
              <li key={idx}>{term}</li>
            ))}
          </ul>
        </div>

        {/* 7. Sign-off */}
        <div className="pt-4 border-t border-slate-200">
          <h2 className="font-display text-base font-bold text-[var(--primary)] flex items-center gap-2 pb-1.5 mb-2">
            <span className="w-1.5 h-4 bg-[var(--primary)] rounded-full" />
            7. Acceptance & Authorization
          </h2>
          <p className="text-xs text-slate-600 mb-4">{proposal.callToAction}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-4">
            <div className="border border-dashed border-slate-300 rounded-xl p-4 bg-slate-50/50">
              <div className="text-xs font-bold text-slate-800 mb-6">Client Acceptance ({proposal.clientName})</div>
              <div className="border-b border-slate-400 pb-1 text-[11px] text-slate-500 mb-2">
                Authorized Signature:
              </div>
              <div className="border-b border-slate-400 pb-1 text-[11px] text-slate-500 mb-2">
                Printed Name:
              </div>
              <div className="flex justify-between text-[10.5px] text-slate-500">
                <span>Title:</span>
                <span>Date: ____ / ____ / 2026</span>
              </div>
            </div>

            <div className="border border-dashed border-slate-300 rounded-xl p-4 bg-slate-50/50">
              <div className="text-xs font-bold text-slate-800 mb-6">Contractor Acceptance ({proposal.contractorName})</div>
              <div className="border-b border-slate-400 pb-1 text-[11px] text-slate-800 font-semibold mb-2">
                Authorized Signature: <span className="font-serif italic text-blue-900">{proposal.contractorName}</span>
              </div>
              <div className="border-b border-slate-400 pb-1 text-[11px] text-slate-500 mb-2">
                Printed Name: Lead Representative
              </div>
              <div className="flex justify-between text-[10.5px] text-slate-500">
                <span>Status: Approved</span>
                <span>Date: {currentDate}</span>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Publish & Share Drawer Modal */}
      {isPublishOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                Publish &amp; Share Proposal
              </h3>
              <button
                onClick={() => setIsPublishOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {publishError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                {publishError}
              </div>
            )}

            <form onSubmit={handlePublishAndShare} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Advance Payment Link (Optional, https://)</span>
                </label>
                <input
                  type="url"
                  value={paymentLinkUrl}
                  onChange={(e) => setPaymentLinkUrl(e.target.value)}
                  placeholder="https://rzp.io/l/... or https://buy.stripe.com/..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                  <span>Client Access PIN (Optional, 4–6 digits)</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{4,6}"
                  maxLength={6}
                  value={accessPin}
                  onChange={(e) => setAccessPin(e.target.value)}
                  placeholder="Leave blank for open link"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <button
                type="submit"
                disabled={isPublishing}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition disabled:opacity-70"
              >
                {isPublishing
                  ? 'Publishing...'
                  : publishedSlug
                  ? 'Update Published Link'
                  : 'Publish & Generate Live Link'}
              </button>
            </form>

            {publishedSlug && (
              <div className="pt-3 border-t border-slate-200 space-y-2.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  Live Client Link:
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={liveShareUrl}
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={handleCopyShareUrl}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 border border-slate-200"
                  >
                    {linkCopied ? 'Copied!' : 'Copy'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`/p/${publishedSlug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Preview</span>
                  </a>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Hi ${proposal.clientName}, here is your interactive proposal "${proposal.proposalTitle}": ${liveShareUrl}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Share on WhatsApp</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
