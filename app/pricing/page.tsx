'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Zap,
  Sparkles,
  Shield,
  HelpCircle,
  ArrowRight,
  Crown,
  FileCheck,
  CreditCard,
} from 'lucide-react';
import LemonSqueezyModal from '@/components/LemonSqueezyModal';

export default function PricingPage() {
  const [isLemonOpen, setIsLemonOpen] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');

  const faqs = [
    {
      q: 'How does OpenAI Structured Outputs work in this app?',
      a: 'We use OpenAI’s gpt-4o-mini with Zod schema parsing. This forces the language model to return strictly structured JSON with exact line items, milestone durations, and payment schedules without missing data or hallucinating syntax.',
    },
    {
      q: 'Why Puppeteer over standard PDF generators?',
      a: 'Puppeteer renders genuine headless Chromium HTML/CSS into A4 vector PDFs. This means full support for modern CSS fonts, print page breaks, vector lines, and crisp branding without rendering glitches.',
    },
    {
      q: 'Can I test without an OpenAI API key?',
      a: 'Yes! The app includes a smart deterministic fallback generator that extracts budgets, timelines, deliverables, and financial schedules offline without requiring an API key.',
    },
    {
      q: 'How does the $19/month Lemon Squeezy subscription work?',
      a: 'Lemon Squeezy handles the merchant of record billing. When a customer upgrades, a webhook triggers `/api/billing/webhook` to update their MongoDB user subscription tier to Pro.',
    },
  ];

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto mb-12">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 border border-blue-200 rounded-full text-xs font-semibold text-blue-700 mb-3 shadow-xs">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span>Simple, High-ROI SaaS Pricing</span>
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-black text-slate-900 tracking-tight">
          One proposal closed pays for <span className="gradient-text">20 years</span> of Pro.
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-3">
          Choose the plan that matches your client pipeline. Upgrade or cancel anytime.
        </p>

        {/* Toggle */}
        <div className="inline-flex items-center gap-2 p-1 bg-slate-100 border border-slate-200 rounded-xl mt-6">
          <button
            onClick={() => setBillingCycle('monthly')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              billingCycle === 'monthly'
                ? 'bg-white text-slate-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Monthly
          </button>
          <button
            onClick={() => setBillingCycle('yearly')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
              billingCycle === 'yearly'
                ? 'bg-white text-slate-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Annual (Save 20%)</span>
          </button>
        </div>
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto mb-20">
        
        {/* Free Plan */}
        <div className="bg-white border border-slate-200 rounded-3xl p-8 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-display font-bold text-xl text-slate-900">Starter Free</h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                Free Forever
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-6">
              Ideal for students and indie makers starting out.
            </p>

            <div className="flex items-baseline gap-1 mb-6">
              <span className="text-4xl font-extrabold text-slate-900">$0</span>
              <span className="text-xs text-slate-500">/ month</span>
            </div>

            <div className="space-y-3 text-xs text-slate-700 pt-6 border-t border-slate-100">
              <div className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>3 AI Proposals per month</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Up to 2 Case Studies &amp; 5 Service Blocks</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Executive Slate Theme</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Puppeteer A4 PDF Exports</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-400">
                <span>Standard generation queue</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100">
            <Link
              href="/studio"
              className="w-full inline-flex items-center justify-center py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold border border-slate-200 transition"
            >
              Start Generating Free
            </Link>
          </div>
        </div>

        {/* Pro Plan ($19/mo) */}
        <div className="relative bg-white border-2 border-blue-500 rounded-3xl p-8 flex flex-col justify-between shadow-xl shadow-blue-500/10">
          
          {/* Highlight badge */}
          <div className="absolute -top-3.5 right-8 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full shadow-md">
            Most Popular SaaS Plan
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2">
                <span>Pro Maker</span>
                <Crown className="w-4 h-4 text-amber-500 fill-amber-500" />
              </h3>
            </div>
            <p className="text-xs text-slate-500 mb-6">
              For freelancers, consultants, and agencies closing client deals.
            </p>

            <div className="flex items-baseline gap-1 mb-6">
              <span className="text-4xl font-extrabold text-slate-900">
                {billingCycle === 'monthly' ? '$19' : '$15'}
              </span>
              <span className="text-xs text-slate-500">/ month</span>
            </div>

            <div className="space-y-3 text-xs text-slate-700 pt-6 border-t border-slate-100">
              <div className="flex items-center gap-2.5 font-medium">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span><strong>20 AI Proposal Generations</strong> / month</span>
              </div>
              <div className="flex items-center gap-2.5 font-medium">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span><strong>All 5 Executive Themes</strong> (Indigo, Onyx, Emerald, Crimson, Slate)</span>
              </div>
              <div className="flex items-center gap-2.5 font-medium">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span><strong>Full Agency Brain &amp; Service Library</strong> (Multi-seat teams coming soon)</span>
              </div>
              <div className="flex items-center gap-2.5 font-medium">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span><strong>1-Click Client Approval</strong> + Deposit Redirect</span>
              </div>
              <div className="flex items-center gap-2.5 font-medium">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span><strong>Live View Tracking</strong> &amp; Follow-Up Nudges</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100">
            <button
              onClick={() => setIsLemonOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-xl text-xs font-extrabold shadow-md shadow-blue-500/25 transition transform active:scale-95"
            >
              <CreditCard className="w-4 h-4" />
              <span>Upgrade to Pro ($19/mo)</span>
            </button>
          </div>
        </div>

      </div>

      {/* FAQ Section */}
      <div className="max-w-3xl mx-auto pt-10 border-t border-slate-200">
        <h3 className="font-display text-2xl font-bold text-slate-900 text-center mb-8">
          Frequently Asked Questions
        </h3>

        <div className="space-y-4">
          {faqs.map((faq, i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
              <h4 className="font-bold text-sm text-slate-900 mb-2 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{faq.q}</span>
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed pl-6">
                {faq.a}
              </p>
            </div>
          ))}
        </div>
      </div>

      <LemonSqueezyModal
        isOpen={isLemonOpen}
        onClose={() => setIsLemonOpen(false)}
      />

    </div>
  );
}
