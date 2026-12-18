'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileText,
  Search,
  Download,
  Trash2,
  PlusCircle,
  TrendingUp,
  DollarSign,
  RefreshCw,
  Eye,
  Copy,
  Check,
  BellRing,
  MessageCircle,
  LayoutGrid,
  Columns3,
  X,
  Trophy,
  CopyPlus,
  Lock,
} from 'lucide-react';
import { ProposalData } from '@/lib/schema/proposal';
import type {
  LostReason,
  ProposalStatus,
  SectionEngagement,
} from '@/lib/db/models/Proposal';
import {
  buildWhatsAppFollowUpText,
  computePipelineMetrics,
  getTopSectionName,
  identifyFollowUpNudges,
} from '@/lib/proposals/pipeline';

interface StoredProposal {
  _id: string;
  slug?: string;
  status?: ProposalStatus;
  isPublished?: boolean;
  viewsCount?: number;
  lastViewedAt?: string | null;
  nudgeDismissedAt?: string | null;
  sectionEngagement?: SectionEngagement;
  lostReason?: LostReason | null;
  lostNotes?: string | null;
  clientName: string;
  proposalTitle: string;
  projectScope?: string;
  generatedJSON: ProposalData;
  theme?: string;
  createdAt: string;
  updatedAt: string;
}

const STATUS_COLUMNS: Array<{ key: ProposalStatus; label: string }> = [
  { key: 'draft', label: 'Draft' },
  { key: 'sent', label: 'Sent' },
  { key: 'viewed', label: 'Viewed' },
  { key: 'approved', label: 'Approved' },
  { key: 'lost', label: 'Lost' },
];

const STATUS_BADGE_STYLES: Record<ProposalStatus, string> = {
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  sent: 'bg-blue-50 text-blue-700 border-blue-200',
  viewed: 'bg-amber-50 text-amber-800 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  lost: 'bg-red-50 text-red-700 border-red-200',
};

function formatCurrencyTotals(byCurrency: Record<string, number>): string {
  const entries = Object.entries(byCurrency).filter(([, val]) => val > 0);
  if (entries.length === 0) return '$0';
  return entries
    .map(([curr, val]) => {
      const sym = curr === 'USD' ? '$' : curr === 'INR' ? '₹' : `${curr} `;
      return `${sym}${val.toLocaleString()}`;
    })
    .join(' + ');
}

function formatRelativeTime(iso?: string | null): string {
  if (!iso) return 'Never viewed';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${Math.floor(diffHours / 24)}d ago`;
}

function formatTopSection(engagement?: SectionEngagement): string | null {
  if (!engagement) return null;
  const entries: Array<[string, number]> = [
    ['Summary', engagement.executiveSummary || 0],
    ['Scope', engagement.scope || 0],
    ['Timeline', engagement.timeline || 0],
    ['Pricing', engagement.pricing || 0],
    ['Terms', engagement.terms || 0],
  ];
  entries.sort((a, b) => b[1] - a[1]);
  const [label, secs] = entries[0];
  if (!secs || secs <= 0) return null;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return mins > 0 ? `${label} • ${mins}m ${rem}s` : `${label} • ${rem}s`;
}

export default function DashboardPage() {
  const [proposals, setProposals] = useState<StoredProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [copiedNudgeId, setCopiedNudgeId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  const handleDuplicate = async (id: string) => {
    try {
      setDuplicatingId(id);
      const res = await fetch(`/api/proposals/${id}/duplicate`, { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.proposal) {
        setProposals((prev) => [data.proposal, ...prev]);
      }
    } finally {
      setDuplicatingId(null);
    }
  };

  // Lost modal state
  const [lostModalProposal, setLostModalProposal] = useState<StoredProposal | null>(null);
  const [lostReason, setLostReason] = useState<LostReason>('price');
  const [lostNotes, setLostNotes] = useState('');

  const fetchProposals = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/proposals', { cache: 'no-store' });
      const data = await res.json();
      setProposals(data.proposals || []);
    } catch (err) {
      console.error('Failed to load proposals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchProposals();
  }, []);

  const handleCopyLiveLink = (slug: string) => {
    const url = `${window.location.origin}/p/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 1500);
  };

  const handleStatusChange = async (proposal: StoredProposal, nextStatus: ProposalStatus) => {
    if (nextStatus === 'lost') {
      setLostModalProposal(proposal);
      setLostReason(proposal.lostReason || 'price');
      setLostNotes(proposal.lostNotes || '');
      return;
    }

    const res = await fetch(`/api/proposals/${proposal._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setProposals((prev) =>
        prev.map((p) => (p._id === proposal._id ? { ...p, status: nextStatus } : p))
      );
    }
  };

  const handleConfirmLost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lostModalProposal) return;

    const res = await fetch(`/api/proposals/${lostModalProposal._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'lost',
        lostReason,
        lostNotes: lostNotes.trim() || null,
      }),
    });

    if (res.ok) {
      setProposals((prev) =>
        prev.map((p) =>
          p._id === lostModalProposal._id
            ? { ...p, status: 'lost', lostReason, lostNotes: lostNotes.trim() || null }
            : p
        )
      );
      setLostModalProposal(null);
    }
  };

  const handleDismissNudge = async (id: string) => {
    const dismissedAt = new Date().toISOString();
    const res = await fetch(`/api/proposals/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nudgeDismissedAt: dismissedAt }),
    });
    if (res.ok) {
      setProposals((prev) =>
        prev.map((p) => (p._id === id ? { ...p, nudgeDismissedAt: dismissedAt } : p))
      );
    }
  };

  const handleDownloadPDF = async (proposal: StoredProposal) => {
    try {
      setExportingId(proposal._id);
      const res = await fetch('/api/proposals/export-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proposal: proposal.generatedJSON,
          theme: proposal.theme || 'slate',
        }),
      });

      if (!res.ok) throw new Error('PDF export failed');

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
      setExportingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this proposal?')) return;
    try {
      setDeletingId(id);
      const res = await fetch(`/api/proposals/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setProposals((prev) => prev.filter((p) => p._id !== id));
      }
    } catch (err) {
      console.error('Failed to delete proposal:', err);
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = proposals.filter(
    (p) =>
      p.clientName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.proposalTitle?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const metrics = computePipelineMetrics(proposals);
  const nudges = identifyFollowUpNudges(proposals);
  const primaryCurrencySymbol =
    metrics.primaryCurrency === 'USD' ? '$' : `${metrics.primaryCurrency} `;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Deal <span className="gradient-text">Pipeline</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Track live client views, follow-up nudges, and win/loss revenue.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
            <button
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'board'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span>Board</span>
            </button>
          </div>

          <button
            onClick={() => void fetchProposals()}
            className="p-2 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 rounded-xl border border-slate-200 shadow-xs transition"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <Link
            href="/studio"
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>New Proposal</span>
          </Link>
        </div>
      </div>

      {/* Pipeline KPI Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Open Pipeline Value</span>
            <DollarSign className="w-4 h-4 text-blue-600" />
          </div>
          <div className="font-display text-xl sm:text-2xl font-black text-slate-900">
            {formatCurrencyTotals(metrics.openPipelineValueByCurrency)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {metrics.activeCount} active proposals
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Approved Revenue</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-display text-xl sm:text-2xl font-black text-emerald-700">
            {formatCurrencyTotals(metrics.wonRevenueByCurrency)}
          </div>
          <div className="text-[11px] text-emerald-700 mt-1 font-medium">
            {metrics.approvedCount} deals won
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Win Rate</span>
            <Trophy className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-display text-2xl font-black text-slate-900">
            {metrics.winRatePercent}%
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {metrics.approvedCount} won / {metrics.lostCount} lost
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Needs Follow-Up</span>
            <BellRing className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-display text-2xl font-black text-slate-900">
            {metrics.needsFollowUpCount}
          </div>
          <div className="text-[11px] text-amber-700 mt-1 font-medium">
            Viewed 2+ times &amp; &gt;48h idle
          </div>
        </div>
      </div>

      {/* Needs Follow-Up Alert Strip */}
      {nudges.length > 0 && (
        <div className="mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
            <BellRing className="w-4 h-4 text-amber-600" />
            <span>Warm Deals Needing Follow-Up ({nudges.length})</span>
          </div>
          <div className="space-y-2">
            {nudges.map((item) => {
              const topSection = getTopSectionName(item.sectionEngagement);
              const followUpText = buildWhatsAppFollowUpText({
                clientName: item.clientName,
                proposalTitle: item.proposalTitle,
                topSection,
              });
              return (
                <div
                  key={item._id}
                  className="bg-white border border-amber-200/80 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      {item.clientName} — {item.proposalTitle}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {item.viewsCount} views • Last viewed {formatRelativeTime(item.lastViewedAt)} • Top section: {topSection}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(followUpText);
                        setCopiedNudgeId(item._id);
                        setTimeout(() => setCopiedNudgeId(null), 1500);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold"
                    >
                      {copiedNudgeId === item._id ? 'Copied!' : 'Copy Follow-Up'}
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(followUpText)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                    <button
                      onClick={() => void handleDismissNudge(item._id)}
                      className="px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative mb-6">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search proposals by client name or project title..."
          className="w-full bg-white border border-slate-300 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-xs transition"
        />
      </div>

      {/* Proposals Content */}
      {loading ? (
        <div className="p-12 text-center text-slate-500 text-xs">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <span>Loading proposals...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-slate-300 bg-white rounded-2xl p-12 text-center text-slate-500 shadow-xs">
          <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-display text-base font-bold text-slate-700">
            {searchQuery ? 'No proposals match your search' : 'No proposals saved yet'}
          </h3>
          <p className="text-xs max-w-sm mx-auto mt-1 text-slate-500 mb-4">
            {searchQuery
              ? 'Try searching for a different keyword or client name.'
              : 'Generate your first proposal in Studio and save it to your pipeline.'}
          </p>
          <Link
            href="/studio"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Generate First Proposal</span>
          </Link>
        </div>
      ) : viewMode === 'board' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 items-start">
          {STATUS_COLUMNS.map((col) => {
            const colItems = filtered.filter((p) => (p.status || 'draft') === col.key);
            return (
              <div
                key={col.key}
                className="bg-slate-100/70 border border-slate-200 rounded-2xl p-3 space-y-3 min-h-[300px]"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-slate-800">{col.label}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-slate-200 text-slate-600">
                    {colItems.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colItems.map((item) => {
                    const cost = item.generatedJSON?.pricingSummary?.totalCost || 0;
                    const curr =
                      item.generatedJSON?.pricingSummary?.currency === 'USD'
                        ? '$'
                        : `${item.generatedJSON?.pricingSummary?.currency || '$'} `;
                    return (
                      <div
                        key={item._id}
                        className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs space-y-2"
                      >
                        <div className="text-[10.5px] font-bold text-blue-700 truncate">
                          {item.clientName}
                        </div>
                        <div className="text-xs font-bold text-slate-900 line-clamp-2">
                          {item.proposalTitle}
                        </div>
                        <div className="text-xs font-black text-emerald-700">
                          {curr}
                          {cost.toLocaleString()}
                        </div>
                        {item.isPublished && (
                          <div className="text-[10.5px] text-slate-500 flex items-center justify-between">
                            <span>{item.viewsCount || 0} views</span>
                            <span>{formatRelativeTime(item.lastViewedAt)}</span>
                          </div>
                        )}
                        {item.status === 'approved' ? (
                          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10.5px] font-bold">
                            <Lock className="w-3 h-3" />
                            <span>Locked</span>
                          </div>
                        ) : (
                          <select
                            value={item.status || 'draft'}
                            onChange={(e) =>
                              void handleStatusChange(item, e.target.value as ProposalStatus)
                            }
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-700"
                          >
                            {STATUS_COLUMNS.map((opt) => (
                              <option key={opt.key} value={opt.key}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const data = item.generatedJSON || ({} as ProposalData);
            const cost = data.pricingSummary?.totalCost || 0;
            const currency =
              data.pricingSummary?.currency === 'USD'
                ? '$'
                : `${data.pricingSummary?.currency || '$'} `;
            const dateFormatted = new Date(item.createdAt || Date.now()).toLocaleDateString(
              'en-US',
              {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              }
            );

            return (
              <div
                key={item._id}
                className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-5 shadow-xs hover:shadow-md flex flex-col justify-between transition group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        {item.clientName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                          STATUS_BADGE_STYLES[item.status || 'draft']
                        }`}
                      >
                        {item.status || 'draft'}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">{dateFormatted}</span>
                  </div>

                  <h3 className="font-display font-bold text-base text-slate-900 group-hover:text-blue-600 transition leading-snug mb-2 line-clamp-2">
                    {item.proposalTitle}
                  </h3>

                  <p className="text-xs text-slate-600 line-clamp-2 mb-3">
                    {item.projectScope || data.executiveSummary}
                  </p>

                  {item.isPublished && (
                    <div className="mb-3 p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-[11px] text-slate-600 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          <Eye className="w-3.5 h-3.5 text-blue-600" />
                          <span>{item.viewsCount || 0} views</span>
                        </span>
                        <span className="text-slate-400">
                          {formatRelativeTime(item.lastViewedAt)}
                        </span>
                      </div>
                      {formatTopSection(item.sectionEngagement) && (
                        <div className="text-[10.5px] text-slate-500">
                          Top Section: <strong>{formatTopSection(item.sectionEngagement)}</strong>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">Budget</span>
                      <strong className="text-emerald-700 text-sm font-black">
                        {currency}
                        {cost.toLocaleString()}
                      </strong>
                    </div>

                    {item.status === 'approved' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                        <Lock className="w-3 h-3" />
                        <span>Approved &amp; Locked</span>
                      </span>
                    ) : (
                      <select
                        value={item.status || 'draft'}
                        onChange={(e) =>
                          void handleStatusChange(item, e.target.value as ProposalStatus)
                        }
                        className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-700"
                      >
                        {STATUS_COLUMNS.map((opt) => (
                          <option key={opt.key} value={opt.key}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {item.isPublished && item.slug && (
                      <button
                        onClick={() => handleCopyLiveLink(item.slug!)}
                        className="flex items-center justify-center gap-1 py-2 px-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs font-semibold border border-emerald-200 transition"
                        title="Copy live /p/[slug] link"
                      >
                        {copiedSlug === item.slug ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedSlug === item.slug ? 'Copied' : 'Link'}</span>
                      </button>
                    )}

                    <button
                      onClick={() => void handleDuplicate(item._id)}
                      disabled={duplicatingId === item._id}
                      className="flex items-center justify-center gap-1 py-2 px-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-semibold border border-blue-200 transition"
                      title="Duplicate as Revision"
                    >
                      <CopyPlus className="w-3.5 h-3.5" />
                      <span>{duplicatingId === item._id ? '...' : 'Revise'}</span>
                    </button>

                    <button
                      onClick={() => void handleDownloadPDF(item)}
                      disabled={exportingId === item._id}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold border border-slate-200 transition"
                    >
                      {exportingId === item._id ? (
                        <div className="w-3.5 h-3.5 border-2 border-slate-500 border-t-slate-800 rounded-full animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5 text-blue-600" />
                      )}
                      <span>{exportingId === item._id ? 'Exporting...' : 'PDF'}</span>
                    </button>

                    <button
                      onClick={() => void handleDelete(item._id)}
                      disabled={deletingId === item._id}
                      className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl border border-slate-200 hover:border-red-200 transition"
                      title="Delete proposal"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mark as Lost Modal */}
      {lostModalProposal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-slate-900">
                Mark Deal as Lost
              </h3>
              <button
                onClick={() => setLostModalProposal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Capture why <strong>{lostModalProposal.clientName}</strong> did not move forward to improve future pricing &amp; win rates.
            </p>
            <form onSubmit={handleConfirmLost} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Primary Lost Reason
                </label>
                <select
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value as LostReason)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
                >
                  <option value="price">Price / Budget Mismatch</option>
                  <option value="timing">Timing / Project Delayed</option>
                  <option value="competitor">Selected Competitor</option>
                  <option value="ghosted">No Response / Ghosted</option>
                  <option value="scope">Scope Mismatch</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  value={lostNotes}
                  onChange={(e) => setLostNotes(e.target.value)}
                  placeholder="Any helpful context..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs text-slate-900"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition"
              >
                Confirm Lost Status
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
