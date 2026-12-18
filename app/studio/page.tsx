'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Sparkles,
  Wand2,
  FileText,
  Building2,
  User,
  Sliders,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Eye,
  FileDown,
  Layers,
  ChevronDown,
  X,
} from 'lucide-react';
import { ProposalData, SAMPLE_PROMPTS, type ThemeType } from '@/lib/schema/proposal';
import { lintProposal } from '@/lib/ai/linter';
import { recalculateProposalData } from '@/lib/pricing/calculate';
import ProposalPreview from '@/components/ProposalPreview';
import LemonSqueezyModal from '@/components/LemonSqueezyModal';
import ServiceLibraryDrawer, { type ServiceBlockDTO } from '@/components/ServiceLibraryDrawer';

function StudioContent() {
  const searchParams = useSearchParams();
  const presetParam = searchParams.get('preset');

  // Input states
  const [prompt, setPrompt] = useState(SAMPLE_PROMPTS[0].prompt);
  const [clientName, setClientName] = useState(SAMPLE_PROMPTS[0].clientName);
  const [contractorName, setContractorName] = useState('Studio Horizon Solutions');
  const [contractorContact, setContractorContact] = useState('hello@studiohorizon.dev');
  const [tone, setTone] = useState<'consultative' | 'executive' | 'direct' | 'high-stakes'>('executive');
  
  // Generation states
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [generatedProposal, setGeneratedProposal] = useState<ProposalData | null>(null);
  const [generationSource, setGenerationSource] = useState<'openai' | 'fallback' | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [isQuotaModalOpen, setIsQuotaModalOpen] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [agencyConfigured, setAgencyConfigured] = useState(true);
  const [showAgencyBanner, setShowAgencyBanner] = useState(false);
  const [defaultTheme, setDefaultTheme] = useState<ThemeType>('slate');
  const [defaultPaymentLink, setDefaultPaymentLink] = useState('');

  // Load Agency Brain defaults
  useEffect(() => {
    const loadAgency = async () => {
      try {
        const res = await fetch('/api/agency-profile', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const profile = data.profile;
        if (profile) {
          setAgencyConfigured(Boolean(profile.isConfigured));
          setShowAgencyBanner(!profile.isConfigured);
          if (profile.isConfigured) {
            if (profile.agencyName) setContractorName(profile.agencyName);
            if (profile.contactEmail) setContractorContact(profile.contactEmail);
            if (profile.defaultTheme) setDefaultTheme(profile.defaultTheme);
            if (profile.defaultPaymentLink) setDefaultPaymentLink(profile.defaultPaymentLink);
          }
        }
      } catch {
        // Ignore if unauthenticated
      }
    };
    void loadAgency();
  }, []);

  // Prefill from preset URL param if present
  useEffect(() => {
    if (presetParam) {
      const match = SAMPLE_PROMPTS.find((p) => p.id === presetParam);
      if (match) {
        setPrompt(match.prompt);
        setClientName(match.clientName);
      }
    }
  }, [presetParam]);

  // Load an initial demo proposal on mount for instant visual delight
  useEffect(() => {
    handleGenerate(SAMPLE_PROMPTS[0].prompt, SAMPLE_PROMPTS[0].clientName);
  }, []);

  const handleSelectPreset = (preset: (typeof SAMPLE_PROMPTS)[0]) => {
    setPrompt(preset.prompt);
    setClientName(preset.clientName);
  };

  const handleGenerate = async (
    customPrompt?: string,
    customClient?: string
  ) => {
    const textToSubmit = customPrompt || prompt;
    if (!textToSubmit || textToSubmit.trim().length < 5) {
      setError('Please enter some project notes (minimum 5 characters).');
      return;
    }

    setError(null);
    setLoading(true);
    setLoadingStep(1);

    // Multi-step progress animation
    const stepTimer1 = setTimeout(() => setLoadingStep(2), 600);
    const stepTimer2 = setTimeout(() => setLoadingStep(3), 1200);

    try {
      const customApiKey = localStorage.getItem('openai_custom_key') || undefined;

      const res = await fetch('/api/proposals/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: textToSubmit,
          clientName: customClient || clientName,
          contractorName,
          contractorContact,
          tone,
          customApiKey,
        }),
      });

      const data = await res.json();
      if (res.status === 402 && data.error === 'QUOTA_EXCEEDED') {
        setIsQuotaModalOpen(true);
        throw new Error(
          `Monthly generation limit reached (${data.used}/${data.limit} on ${data.plan} plan). Upgrade to continue.`
        );
      }
      if (!res.ok) {
        throw new Error(data.error || 'Generation failed');
      }

      setGeneratedProposal(data.proposal);
      setGenerationSource(data.source);
      setWarnings(Array.isArray(data.warnings) ? data.warnings : []);
      if (data.agencyDefaults) {
        if (data.agencyDefaults.defaultTheme) setDefaultTheme(data.agencyDefaults.defaultTheme);
        if (data.agencyDefaults.defaultPaymentLink) setDefaultPaymentLink(data.agencyDefaults.defaultPaymentLink);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error communicating with AI engine.');
    } finally {
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      setLoading(false);
      setLoadingStep(0);
    }
  };

  const handleInsertServiceBlock = (block: ServiceBlockDTO) => {
    if (!generatedProposal) return;
    const cloned: ProposalData = JSON.parse(JSON.stringify(generatedProposal));
    cloned.lineItems.push({
      id: `blk-${block._id}-${Date.now()}`,
      title: block.title,
      description: block.description,
      quantity: block.defaultQuantity,
      unitRate: block.unitPrice,
      total: block.defaultQuantity * block.unitPrice,
      optional: block.optional,
      selected: !block.optional,
    });
    const updated = recalculateProposalData(cloned);
    setGeneratedProposal(updated);
    setWarnings(lintProposal(updated).warnings);
  };

  const handleSaveLineItemToLibrary = async (item: ProposalData['lineItems'][number]) => {
    const currency = (generatedProposal?.pricingSummary.currency || 'USD') as
      | 'INR'
      | 'USD'
      | 'EUR'
      | 'GBP';
    await fetch('/api/service-blocks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: item.title,
        category: 'Other',
        description: item.description,
        defaultQuantity: item.quantity || 1,
        unitPrice: item.unitRate || 0,
        currency: ['INR', 'USD', 'EUR', 'GBP'].includes(currency) ? currency : 'USD',
        optional: Boolean(item.optional),
      }),
    });
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {showAgencyBanner && !agencyConfigured && (
        <div className="mb-6 bg-blue-50 border border-blue-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-blue-900">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              <strong>Set up your Agency Brain</strong> to auto-inject your brand, case studies, tax defaults, and legal clauses into every proposal.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/agency"
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold transition"
            >
              Configure
            </Link>
            <button
              onClick={() => setShowAgencyBanner(false)}
              className="p-1 text-blue-500 hover:text-blue-800"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
      
      {/* Studio Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-8">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              Proposal <span className="gradient-text">Studio</span>
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
              AI Generation & Live PDF Studio
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Transform raw project requirements into structured milestones, line items, and executive PDFs.
          </p>
        </div>

        {generationSource && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">Engine Source:</span>
            <span
              className={`px-2.5 py-1 rounded-lg font-bold border ${
                generationSource === 'openai'
                  ? 'bg-purple-50 text-purple-700 border-purple-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              {generationSource === 'openai' ? '✨ OpenAI Structured Outputs' : '⚡ Smart Offline Fallback'}
            </span>
          </div>
        )}
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column: Generator Inputs */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Presets Row */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Quick Preset Samples
            </label>
            <div className="grid grid-cols-2 gap-2">
              {SAMPLE_PROMPTS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleSelectPreset(p)}
                  className="text-left p-2.5 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl transition group shadow-xs"
                >
                  <div className="font-bold text-xs text-slate-900 group-hover:text-blue-600 transition truncate">
                    {p.title}
                  </div>
                  <div className="text-[10.5px] text-slate-500 mt-0.5 truncate">
                    {p.budget} • {p.timeline}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Raw Prompt Input Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  <span>Messy Project Notes / Client Email</span>
                </label>
                <span className="text-[11px] text-slate-400">{prompt.length} chars</span>
              </div>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Paste client email, meeting notes, rough scope, budget, and deliverables here..."
                rows={6}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white leading-relaxed transition"
              />
            </div>

            {/* Client & Contractor Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Client / Company Name
                </label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g. Golden Crust Bakery"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Strategy / Tone
                </label>
                <div className="relative">
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white"
                  >
                    <option value="executive">Executive (ROI-driven)</option>
                    <option value="consultative">Consultative (Collaborative)</option>
                    <option value="direct">Direct & Action-focused</option>
                    <option value="high-stakes">High-Stakes Enterprise</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-3 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Contractor / Sender details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Your Agency / Name
                </label>
                <input
                  type="text"
                  value={contractorName}
                  onChange={(e) => setContractorName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Contact Email
                </label>
                <input
                  type="text"
                  value={contractorContact}
                  onChange={(e) => setContractorContact(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white"
                />
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Generate CTA Button */}
            <button
              onClick={() => handleGenerate()}
              disabled={loading}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-display font-bold text-sm rounded-xl shadow-md shadow-blue-600/20 flex items-center justify-center gap-2.5 transition transform active:scale-[0.99] disabled:opacity-75"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>
                    {loadingStep === 1 && '1/3 Parsing messy requirements...'}
                    {loadingStep === 2 && '2/3 Extracting Zod Structured Schema...'}
                    {loadingStep === 3 && '3/3 Calculating financials & PDF snapshot...'}
                  </span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>Generate Proposal with AI</span>
                </>
              )}
            </button>

          </div>

          {/* Quick tips card */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-600 space-y-2">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Pro Tip for Best AI Results</span>
            </div>
            <p className="leading-relaxed">
              Include specific deliverables, deadlines (e.g. 3 weeks), and total budget figures if known. The AI will automatically structure line items, milestones, and payment schedule to match.
            </p>
          </div>

        </div>

        {/* Right Column: Live Proposal Preview */}
        <div className="lg:col-span-7 space-y-4">
          {warnings.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-xs text-amber-900 flex items-start gap-2.5 shadow-xs">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="font-bold text-amber-900 mb-1">
                  Review placeholders before sending ({warnings.length})
                </div>
                <ul className="list-disc list-inside space-y-0.5 text-amber-800">
                  {warnings.map((warning, idx) => (
                    <li key={idx}>{warning}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {generatedProposal ? (
            <ProposalPreview
              proposal={generatedProposal}
              defaultTheme={defaultTheme}
              defaultPaymentLink={defaultPaymentLink}
              onOpenServiceLibrary={() => setIsLibraryOpen(true)}
              onSaveLineItemToLibrary={(item) => void handleSaveLineItemToLibrary(item)}
              onUpdateProposal={(updated) => {
                setGeneratedProposal(updated);
                setWarnings(lintProposal(updated).warnings);
              }}
            />
          ) : (
            <div className="w-full min-h-[600px] border border-dashed border-slate-300 bg-white rounded-2xl flex flex-col items-center justify-center p-8 text-center text-slate-500 shadow-xs">
              <FileText className="w-12 h-12 text-slate-300 mb-3" />
              <h3 className="font-display text-base font-bold text-slate-700">No Proposal Generated Yet</h3>
              <p className="text-xs max-w-sm mt-1 text-slate-500">
                Click &quot;Generate Proposal with AI&quot; on the left or choose one of the sample presets above to generate a client proposal.
              </p>
            </div>
          )}
        </div>

      </div>

      <LemonSqueezyModal
        isOpen={isQuotaModalOpen}
        onClose={() => setIsQuotaModalOpen(false)}
        onSuccess={() => {
          setIsQuotaModalOpen(false);
          window.dispatchEvent(new Event('auth-changed'));
        }}
      />

      <ServiceLibraryDrawer
        isOpen={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
        onInsertBlock={handleInsertServiceBlock}
      />
    </div>
  );
}

export default function StudioPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-slate-400">Loading Studio...</div>}>
      <StudioContent />
    </Suspense>
  );
}
