'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  ArrowRight,
  Zap,
  FileCheck,
  Download,
  CheckCircle2,
  TrendingUp,
  Shield,
  Layers,
  FileText,
  DollarSign,
  Clock,
  ChevronRight,
  Code,
  Check,
  Star,
} from 'lucide-react';
import { SAMPLE_PROMPTS } from '@/lib/schema/proposal';
import LemonSqueezyModal from '@/components/LemonSqueezyModal';

export default function HomePage() {
  const [activeSampleIndex, setActiveSampleIndex] = useState(0);
  const [isLemonOpen, setIsLemonOpen] = useState(false);
  const sample = SAMPLE_PROMPTS[activeSampleIndex];

  return (
    <div className="flex flex-col items-center">
      
      {/* Hero Section */}
      <section className="relative w-full pt-16 pb-20 md:pt-24 md:pb-32 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center overflow-hidden">
        
        {/* Subtle glow backdrop lights */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-blue-500/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-1/3 left-1/3 w-[300px] h-[300px] bg-purple-500/10 rounded-full blur-[100px] pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center">
          
          {/* Tag Pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold mb-6 shadow-xs">
            <span className="flex h-2 w-2 rounded-full bg-blue-600 animate-ping" />
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>OpenAI Structured Outputs + Puppeteer PDF Engine</span>
          </div>

          {/* Main Headline */}
          <h1 className="font-display text-4xl sm:text-6xl md:text-7xl font-black tracking-tight text-slate-900 max-w-4xl leading-[1.1] mb-6">
            Turn Messy Client Notes Into{' '}
            <span className="gradient-text">
              $5,000+ Winning Proposals
            </span>{' '}
            in 10 Seconds.
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-xl text-slate-600 max-w-2xl font-normal leading-relaxed mb-8">
            Paste unformatted meeting transcripts, client emails, or rough scopes. Our deterministic AI generates structured milestones, line items, and executive PDFs that close deals.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-4 mb-14 w-full sm:w-auto">
            <Link
              href="/studio"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-display font-bold text-base rounded-2xl shadow-xl shadow-blue-600/25 transition transform hover:-translate-y-0.5 active:scale-95"
            >
              <span>Launch Proposal Studio</span>
              <ArrowRight className="w-5 h-5" />
            </Link>

            <button
              onClick={() => setIsLemonOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-4 bg-white hover:bg-slate-50 text-slate-800 font-display font-semibold text-base rounded-2xl border border-slate-300 shadow-sm transition"
            >
              <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
              <span>Get Pro ($19/mo)</span>
            </button>
          </div>

          {/* Trust badges */}
          <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-xs text-slate-600 border-t border-slate-200 pt-6">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Zero-hallucination Zod schemas</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Pixel-perfect A4 Vector PDFs</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Built-in offline fallback mode</span>
            </div>
          </div>

        </div>
      </section>

      {/* Interactive Live Teaser / Demo Sandbox */}
      <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mb-24">
        <div className="relative rounded-3xl p-1 bg-gradient-to-b from-blue-500/20 via-purple-500/10 to-transparent">
          <div className="bg-white rounded-[22px] p-6 sm:p-8 border border-slate-200 shadow-xl">
            
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Interactive Preview</span>
                <h3 className="font-display text-xl font-bold text-slate-900 mt-0.5">
                  See how unstructured raw notes become structured proposals
                </h3>
              </div>

              {/* Sample Preset Chips */}
              <div className="flex flex-wrap items-center gap-2">
                {SAMPLE_PROMPTS.map((p, i) => (
                  <button
                    key={p.id}
                    onClick={() => setActiveSampleIndex(i)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                      activeSampleIndex === i
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                    }`}
                  >
                    {p.title.split(' ')[0]} {p.clientName}
                  </button>
                ))}
              </div>
            </div>

            {/* Split Comparison View */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              
              {/* Left: Raw Messy Input */}
              <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-2">
                    <span className="flex items-center gap-1.5 text-amber-700 font-medium">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      Raw Unstructured Input (Meeting Notes)
                    </span>
                  </div>
                  <div className="font-mono text-xs text-slate-800 bg-white p-3.5 rounded-xl border border-slate-200 leading-relaxed whitespace-pre-line h-52 overflow-y-auto shadow-inner">
                    {sample.prompt}
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                  <span>Detected budget: <strong className="text-slate-900">{sample.budget}</strong></span>
                  <span>Timeline: <strong className="text-slate-900">{sample.timeline}</strong></span>
                </div>
              </div>

              {/* Middle Arrow / Transform Icon */}
              <div className="hidden lg:flex lg:col-span-1 items-center justify-center">
                <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shadow-xs">
                  <ArrowRight className="w-5 h-5" />
                </div>
              </div>

              {/* Right: Structured Output Card */}
              <div className="lg:col-span-6 bg-slate-50 border border-blue-200 rounded-2xl p-5 flex flex-col justify-between shadow-sm">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-2">
                    <span className="flex items-center gap-1.5 text-emerald-700 font-medium">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Zod-Structured Output & PDF Snapshot
                    </span>
                    <span className="text-[11px] text-blue-600 font-mono font-semibold">100% Deterministic</span>
                  </div>

                  <div className="bg-white rounded-xl p-4 text-slate-900 shadow-xs border border-slate-200 h-52 overflow-y-auto text-xs space-y-2.5">
                    <div className="border-b border-slate-100 pb-2">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Proposal Document</div>
                      <div className="font-extrabold text-sm text-slate-900">{sample.clientName} Project Scope</div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <div><strong className="text-slate-700">Investment:</strong> {sample.budget}</div>
                      <div><strong className="text-slate-700">Timeline:</strong> {sample.timeline}</div>
                    </div>
                    <div className="text-[11px] text-slate-600 leading-snug">
                      Includes Discovery, UI/UX architecture, production engineering, milestone payment escrow, and 30-day warranty.
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-xs text-slate-500">Instant PDF download available</span>
                  <Link
                    href={`/studio?preset=${sample.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs"
                  >
                    <span>Open in Studio</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

            </div>

          </div>
        </div>
      </section>

      {/* 3-Step Technical Architecture */}
      <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mb-28">
        <div className="text-center mb-12">
          <h2 className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-2">Technical Blueprint</h2>
          <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900">
            The 3-Step High-Performance Pipeline
          </h3>
          <p className="text-sm text-slate-600 mt-2 max-w-xl mx-auto">
            Engineered from the ground up to guarantee deterministic outputs and eliminate LLM hallucination.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Step 1 */}
          <div className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-6 transition group shadow-sm hover:shadow-md">
            <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 font-display font-extrabold text-lg mb-4 group-hover:scale-105 transition">
              01
            </div>
            <h4 className="font-display font-bold text-lg text-slate-900 mb-2">AI Extraction & Zod Schema</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              Messy notes pass to <code className="text-blue-700 bg-blue-50 px-1 py-0.5 rounded">gpt-4o-mini</code> with OpenAI Structured Outputs. Zod enforces exact pricing, milestone durations, and deliverables.
            </p>
          </div>

          {/* Step 2 */}
          <div className="bg-white border border-slate-200 hover:border-purple-300 rounded-2xl p-6 transition group shadow-sm hover:shadow-md">
            <div className="w-12 h-12 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600 font-display font-extrabold text-lg mb-4 group-hover:scale-105 transition">
              02
            </div>
            <h4 className="font-display font-bold text-lg text-slate-900 mb-2">Puppeteer Headless PDF</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              Server-side Puppeteer compiles the structured JSON into an A4 print template with custom CSS variables, vector typography, and branding themes.
            </p>
          </div>

          {/* Step 3 */}
          <div className="bg-white border border-slate-200 hover:border-emerald-300 rounded-2xl p-6 transition group shadow-sm hover:shadow-md">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 font-display font-extrabold text-lg mb-4 group-hover:scale-105 transition">
              03
            </div>
            <h4 className="font-display font-bold text-lg text-slate-900 mb-2">MongoDB & SaaS Billing</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              Saved to normalized MongoDB Mongoose collections with Lemon Squeezy subscription validation ($19/mo Pro Maker pass).
            </p>
          </div>

        </div>
      </section>

      {/* Feature Value Grid */}
      <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mb-28">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          
          <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
            <DollarSign className="w-6 h-6 text-emerald-600 mb-3" />
            <h5 className="font-bold text-sm text-slate-900 mb-1">Payment Escrow Schedule</h5>
            <p className="text-xs text-slate-600">Generates 50% deposit, milestone checkpoints, and sign-off terms that protect cashflow.</p>
          </div>

          <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
            <Layers className="w-6 h-6 text-blue-600 mb-3" />
            <h5 className="font-bold text-sm text-slate-900 mb-1">5 Executive Themes</h5>
            <p className="text-xs text-slate-600">Switch instantly between Slate, Modern Indigo, Growth Emerald, Midnight Tech & Crimson.</p>
          </div>

          <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
            <FileCheck className="w-6 h-6 text-purple-600 mb-3" />
            <h5 className="font-bold text-sm text-slate-900 mb-1">Scope Creep Shield</h5>
            <p className="text-xs text-slate-600">Automatically creates explicit out-of-scope exclusions to prevent unpaid client requests.</p>
          </div>

          <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
            <TrendingUp className="w-6 h-6 text-amber-600 mb-3" />
            <h5 className="font-bold text-sm text-slate-900 mb-1">Strategic ROI Framing</h5>
            <p className="text-xs text-slate-600">Every proposal includes an executive ROI statement justifying why your fee pays for itself.</p>
          </div>

        </div>
      </section>

      {/* Final CTA Card */}
      <section className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mb-20">
        <div className="relative rounded-3xl p-8 sm:p-12 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-center overflow-hidden shadow-xl text-white">
          <div className="relative z-10 max-w-2xl mx-auto">
            <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-white mb-4">
              Ready to generate your next proposal in seconds?
            </h3>
            <p className="text-sm sm:text-base text-blue-100 mb-8">
              Stop spending 4 hours in Google Docs. Generate deterministic, branded, client-ready proposals today.
            </p>
            <Link
              href="/studio"
              className="inline-flex items-center gap-2 px-8 py-4 bg-white text-blue-700 font-display font-bold text-sm sm:text-base rounded-2xl shadow-xl hover:bg-blue-50 transition transform active:scale-95"
            >
              <span>Get Started in Proposal Studio</span>
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>

      <LemonSqueezyModal
        isOpen={isLemonOpen}
        onClose={() => setIsLemonOpen(false)}
      />

    </div>
  );
}
