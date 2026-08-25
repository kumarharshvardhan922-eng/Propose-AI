'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileText,
  Search,
  Download,
  Trash2,
  ExternalLink,
  PlusCircle,
  TrendingUp,
  DollarSign,
  Calendar,
  Layers,
  Sparkles,
  RefreshCw,
  CheckCircle,
} from 'lucide-react';
import { ProposalData } from '@/lib/schema/proposal';

interface StoredProposal {
  _id: string;
  clientName: string;
  proposalTitle: string;
  projectScope?: string;
  generatedJSON: ProposalData;
  theme?: string;
  createdAt: string;
  updatedAt: string;
}

export default function DashboardPage() {
  const [proposals, setProposals] = useState<StoredProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchProposals = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/proposals');
      const data = await res.json();
      setProposals(data.proposals || []);
    } catch (err) {
      console.error('Failed to load proposals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProposals();
  }, []);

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

  // Filtered proposals
  const filtered = proposals.filter(
    (p) =>
      p.clientName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.proposalTitle?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Metrics calculations
  const totalValue = proposals.reduce(
    (sum, p) => sum + (p.generatedJSON?.pricingSummary?.totalCost || 0),
    0
  );
  const avgValue = proposals.length > 0 ? Math.round(totalValue / proposals.length) : 0;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Proposal <span className="gradient-text">Dashboard</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage, re-export, and track your client proposals pipeline.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchProposals}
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

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Total Pipeline Value</span>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-display text-2xl font-black text-slate-900">
            ${totalValue.toLocaleString()}
          </div>
          <div className="text-[11px] text-emerald-700 mt-1 font-semibold flex items-center gap-1">
            <TrendingUp className="w-3 h-3" /> Active proposed pipeline
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Proposals Generated</span>
            <FileText className="w-4 h-4 text-blue-600" />
          </div>
          <div className="font-display text-2xl font-black text-slate-900">
            {proposals.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Saved in archive
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Average Deal Size</span>
            <Layers className="w-4 h-4 text-purple-600" />
          </div>
          <div className="font-display text-2xl font-black text-slate-900">
            ${avgValue.toLocaleString()}
          </div>
          <div className="text-[11px] text-purple-700 mt-1 font-medium">
            Per generated proposal
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Client Conversion Target</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-display text-2xl font-black text-slate-900">
            68%
          </div>
          <div className="text-[11px] text-amber-700 mt-1 font-medium">
            Standard B2B proposal win rate
          </div>
        </div>
      </div>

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

      {/* Proposals List / Grid */}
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
              : 'Generate your first proposal in Studio and save it to your dashboard.'}
          </p>
          <Link
            href="/studio"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Generate First Proposal</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const data = item.generatedJSON || ({} as ProposalData);
            const cost = data.pricingSummary?.totalCost || 0;
            const currency = data.pricingSummary?.currency === 'USD' ? '$' : `${data.pricingSummary?.currency || '$'} `;
            const dateFormatted = new Date(item.createdAt || Date.now()).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });

            return (
              <div
                key={item._id}
                className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-5 shadow-xs hover:shadow-md flex flex-col justify-between transition group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {item.clientName}
                    </span>
                    <span className="text-[11px] text-slate-400">{dateFormatted}</span>
                  </div>

                  <h3 className="font-display font-bold text-base text-slate-900 group-hover:text-blue-600 transition leading-snug mb-2 line-clamp-2">
                    {item.proposalTitle}
                  </h3>

                  <p className="text-xs text-slate-600 line-clamp-2 mb-4">
                    {item.projectScope || data.executiveSummary}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">Budget</span>
                      <strong className="text-emerald-700 text-sm font-black">
                        {currency}{cost.toLocaleString()}
                      </strong>
                    </div>

                    <div className="text-right">
                      <span className="text-slate-400 block text-[10px] uppercase">Timeline</span>
                      <strong className="text-slate-700 text-xs font-semibold">
                        {data.timelineWeeks || 4} Weeks
                      </strong>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      onClick={() => handleDownloadPDF(item)}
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
                      onClick={() => handleDelete(item._id)}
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

    </div>
  );
}
