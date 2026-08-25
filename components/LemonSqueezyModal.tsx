'use client';

import React, { useState } from 'react';
import { Sparkles, Check, Zap, X, ShieldCheck, CreditCard, Lock } from 'lucide-react';

interface LemonSqueezyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function LemonSqueezyModal({ isOpen, onClose, onSuccess }: LemonSqueezyModalProps) {
  const [loading, setLoading] = useState(false);
  const [activePlan, setActivePlan] = useState<'monthly' | 'yearly'>('monthly');

  if (!isOpen) return null;

  const handleSimulateCheckout = async () => {
    setLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 1200));
    
    // Save Pro status locally
    localStorage.setItem('user_tier', 'pro');
    setLoading(false);
    if (onSuccess) onSuccess();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 sm:p-8 overflow-hidden">
        
        {/* Subtle decorative glow */}
        <div className="absolute -top-24 -right-24 w-60 h-60 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-60 h-60 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 border border-blue-200 rounded-full text-xs font-semibold text-blue-700 mb-3 shadow-xs">
            <Zap className="w-3.5 h-3.5 text-blue-600 fill-blue-600" />
            <span>Lemon Squeezy SaaS Checkout</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Upgrade to <span className="gradient-text">Pro Tier</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
            Close 3x more deals with unlimited AI proposal generation and custom branded PDF exports.
          </p>
        </div>

        {/* Billing selector */}
        <div className="flex items-center justify-center gap-2 mb-6">
          <div className="p-1 bg-slate-100 border border-slate-200 rounded-xl flex items-center text-xs font-medium">
            <button
              onClick={() => setActivePlan('monthly')}
              className={`px-3.5 py-1.5 rounded-lg transition ${
                activePlan === 'monthly'
                  ? 'bg-white text-slate-900 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly Billing
            </button>
            <button
              onClick={() => setActivePlan('yearly')}
              className={`px-3.5 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                activePlan === 'yearly'
                  ? 'bg-white text-slate-900 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Annual Billing</span>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-bold">20% OFF</span>
            </button>
          </div>
        </div>

        {/* Price Card */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 mb-6">
          <div className="flex items-baseline justify-between mb-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Pro Maker Pass</div>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-3xl font-extrabold text-slate-900">
                  {activePlan === 'monthly' ? '$19' : '$15'}
                </span>
                <span className="text-xs text-slate-500">/ month</span>
              </div>
            </div>
            <div className="text-right">
              <span className="inline-block px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-lg border border-blue-200">
                Cancel Anytime
              </span>
            </div>
          </div>

          <div className="space-y-2.5 text-xs text-slate-700 pt-3 border-t border-slate-200">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span><strong>Unlimited</strong> AI Proposal Generations (OpenAI gpt-4o-mini)</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span><strong>White-Label PDFs:</strong> Custom agency logos & colors</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span><strong>All 5 Executive Themes</strong> (Slate, Indigo, Emerald, Onyx, Crimson)</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span><strong>Server-Side Puppeteer</strong> high-res vector PDF engine</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span><strong>Cloud Sync & Proposal History</strong></span>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="space-y-3">
          <button
            onClick={handleSimulateCheckout}
            disabled={loading}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-display font-bold text-sm rounded-xl shadow-md shadow-blue-500/25 flex items-center justify-center gap-2 transition transform active:scale-[0.99]"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Activating Pro via Lemon Squeezy...</span>
              </>
            ) : (
              <>
                <CreditCard className="w-4 h-4" />
                <span>Simulate $19/mo Checkout</span>
              </>
            )}
          </button>

          <div className="flex items-center justify-center gap-4 text-[11px] text-slate-500">
            <span className="flex items-center gap-1">
              <Lock className="w-3 h-3 text-emerald-600" /> 256-bit SSL Encryption
            </span>
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-blue-600" /> 14-day Money-back Guarantee
            </span>
          </div>
        </div>

      </div>
    </div>
  );
}
