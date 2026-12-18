'use client';

import React, { useEffect, useState } from 'react';
import {
  Building2,
  Globe,
  Sparkles,
  Save,
  Check,
  Plus,
  Trash2,
  AlertCircle,
  ShieldCheck,
  CreditCard,
} from 'lucide-react';
import type { AgencyCaseStudy, SupportedCurrency } from '@/lib/db/models/AgencyProfile';
import { THEMES, type ThemeType } from '@/lib/schema/proposal';

interface AgencyProfileForm {
  agencyName: string;
  websiteUrl: string;
  logoUrl: string;
  brandColor: string;
  positioningSummary: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  defaultTheme: ThemeType;
  defaultCurrency: SupportedCurrency;
  defaultTaxRate: number;
  defaultTaxLabel: string;
  defaultPaymentLink: string;
  caseStudies: AgencyCaseStudy[];
  defaultTerms: string[];
  defaultExclusions: string[];
}

const INITIAL_FORM: AgencyProfileForm = {
  agencyName: '',
  websiteUrl: '',
  logoUrl: '',
  brandColor: '#1e293b',
  positioningSummary: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  defaultTheme: 'slate',
  defaultCurrency: 'USD',
  defaultTaxRate: 0,
  defaultTaxLabel: 'Tax',
  defaultPaymentLink: '',
  caseStudies: [],
  defaultTerms: [],
  defaultExclusions: [],
};

export default function AgencyBrainPage() {
  const [form, setForm] = useState<AgencyProfileForm>(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [autofilling, setAutofilling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [termsText, setTermsText] = useState('');
  const [exclusionsText, setExclusionsText] = useState('');

  useEffect(() => {
    const loadProfile = async () => {
      try {
        setLoading(true);
        const res = await fetch('/api/agency-profile', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (data.profile) {
          setForm(data.profile);
          setTermsText((data.profile.defaultTerms || []).join('\n'));
          setExclusionsText((data.profile.defaultExclusions || []).join('\n'));
        }
      } finally {
        setLoading(false);
      }
    };
    void loadProfile();
  }, []);

  const handleAutofill = async () => {
    if (!form.websiteUrl.trim()) {
      setError('Enter your agency website URL first.');
      return;
    }
    setError(null);
    setAutofilling(true);

    try {
      const res = await fetch('/api/agency-profile/autofill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ websiteUrl: form.websiteUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to extract website details.');
      }

      setForm((prev) => ({
        ...prev,
        agencyName: data.data.agencyName || prev.agencyName,
        positioningSummary: data.data.positioningSummary || prev.positioningSummary,
        logoUrl: data.data.logoUrl || prev.logoUrl,
        brandColor: data.data.brandColor || prev.brandColor,
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-fill failed.');
    } finally {
      setAutofilling(false);
    }
  };

  const handleAddCaseStudy = () => {
    if (form.caseStudies.length >= 5) return;
    setForm((prev) => ({
      ...prev,
      caseStudies: [
        ...prev.caseStudies,
        {
          id: `cs_${Date.now()}`,
          clientName: '',
          industry: '',
          challenge: '',
          outcomeMetric: '',
        },
      ],
    }));
  };

  const handleUpdateCaseStudy = (
    idx: number,
    field: keyof AgencyCaseStudy,
    value: string
  ) => {
    setForm((prev) => {
      const next = [...prev.caseStudies];
      next[idx] = { ...next[idx], [field]: value };
      return { ...prev, caseStudies: next };
    });
  };

  const handleRemoveCaseStudy = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      caseStudies: prev.caseStudies.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const payload = {
        ...form,
        defaultTerms: termsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        defaultExclusions: exclusionsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        caseStudies: form.caseStudies.filter((c) => c.clientName.trim().length > 0),
      };

      const res = await fetch('/api/agency-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save Agency Brain.');
      }

      setForm(data.profile);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center text-xs text-slate-500">
        Loading Agency Brain...
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <Building2 className="w-7 h-7 text-blue-600" />
            <span>
              Agency <span className="gradient-text">Brain</span>
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Configure your brand, proof points, billing defaults, and legal clauses once — every AI proposal inherits them automatically.
          </p>
        </div>
      </div>

      {/* Fast Website Auto-Fill Bar */}
      <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-white border border-blue-200 rounded-2xl p-5 flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
        <div className="flex-1">
          <label className="block text-xs font-bold text-blue-950 mb-1 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-blue-600" />
            <span>Auto-Fill Brand from Website</span>
          </label>
          <input
            type="url"
            value={form.websiteUrl}
            onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
            placeholder="https://youragency.com"
            className="w-full bg-white border border-blue-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
        <button
          type="button"
          onClick={handleAutofill}
          disabled={autofilling}
          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 transition disabled:opacity-70 shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{autofilling ? 'Extracting...' : 'Auto-Fill Brand'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Brand Identity & Contact */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            1. Brand Identity &amp; Contact
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Agency / Studio Name *
              </label>
              <input
                type="text"
                required
                value={form.agencyName}
                onChange={(e) => setForm({ ...form, agencyName: e.target.value })}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Logo URL
                </label>
                <input
                  type="text"
                  value={form.logoUrl}
                  onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                  placeholder="https://.../logo.png"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
                />
              </div>
              {form.logoUrl && (
                <img
                  src={form.logoUrl}
                  alt="Logo preview"
                  className="w-9 h-9 rounded-lg object-contain border border-slate-200 bg-white p-1"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Brand Accent Color (Hex)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.brandColor || '#1e293b'}
                  onChange={(e) => setForm({ ...form, brandColor: e.target.value })}
                  className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={form.brandColor}
                  onChange={(e) => setForm({ ...form, brandColor: e.target.value })}
                  className="flex-1 bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Email
              </label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                placeholder="hello@youragency.com"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Primary Contact Name
              </label>
              <input
                type="text"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                placeholder="Harshvardhan"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone / WhatsApp
              </label>
              <input
                type="text"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                placeholder="+91 98..."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Positioning Summary
            </label>
            <textarea
              rows={3}
              value={form.positioningSummary}
              onChange={(e) => setForm({ ...form, positioningSummary: e.target.value })}
              placeholder="We build conversion-focused B2B SaaS & e-commerce products for growth-stage teams..."
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs text-slate-900"
            />
          </div>
        </div>

        {/* Billing & Theme Defaults */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-emerald-600" />
            <span>2. Billing, Tax &amp; Theme Defaults</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Currency
              </label>
              <select
                value={form.defaultCurrency}
                onChange={(e) =>
                  setForm({ ...form, defaultCurrency: e.target.value as SupportedCurrency })
                }
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
              >
                <option value="USD">USD ($)</option>
                <option value="INR">INR (₹)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Tax Rate (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={form.defaultTaxRate}
                onChange={(e) =>
                  setForm({ ...form, defaultTaxRate: Math.max(0, parseFloat(e.target.value) || 0) })
                }
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tax Label
              </label>
              <input
                type="text"
                value={form.defaultTaxLabel}
                onChange={(e) => setForm({ ...form, defaultTaxLabel: e.target.value })}
                placeholder="GST / VAT / Tax"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Proposal Theme
              </label>
              <select
                value={form.defaultTheme}
                onChange={(e) =>
                  setForm({ ...form, defaultTheme: e.target.value as ThemeType })
                }
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
              >
                {(Object.keys(THEMES) as ThemeType[]).map((key) => (
                  <option key={key} value={key}>
                    {THEMES[key].name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Default Advance Deposit Link (Razorpay / UPI / Stripe, https://)
            </label>
            <input
              type="url"
              value={form.defaultPaymentLink}
              onChange={(e) => setForm({ ...form, defaultPaymentLink: e.target.value })}
              placeholder="https://rzp.io/l/your-deposit-link"
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
            />
          </div>
        </div>

        {/* Case Studies */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                3. Verified Case Studies ({form.caseStudies.length}/5)
              </h2>
              <p className="text-[11px] text-slate-500">
                Real proof points injected into AI proposals so the model never invents fake metrics.
              </p>
            </div>
            {form.caseStudies.length < 5 && (
              <button
                type="button"
                onClick={handleAddCaseStudy}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Case Study</span>
              </button>
            )}
          </div>

          {form.caseStudies.length === 0 ? (
            <div className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-300 rounded-xl p-4 text-center">
              No case studies added yet. Add up to 5 real client outcomes.
            </div>
          ) : (
            <div className="space-y-3">
              {form.caseStudies.map((cs, idx) => (
                <div
                  key={cs.id}
                  className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-500">
                      Case Study #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveCaseStudy(idx)}
                      className="text-slate-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      placeholder="Client Name"
                      value={cs.clientName}
                      onChange={(e) => handleUpdateCaseStudy(idx, 'clientName', e.target.value)}
                      className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Industry (e.g. FinTech)"
                      value={cs.industry}
                      onChange={(e) => handleUpdateCaseStudy(idx, 'industry', e.target.value)}
                      className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Outcome Metric (e.g. +38% checkout conversion)"
                      value={cs.outcomeMetric}
                      onChange={(e) => handleUpdateCaseStudy(idx, 'outcomeMetric', e.target.value)}
                      className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Challenge & solution summary"
                    value={cs.challenge}
                    onChange={(e) => handleUpdateCaseStudy(idx, 'challenge', e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Locked Legal Terms & Exclusions */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            <span>4. Locked Terms &amp; Out-of-Scope Protections</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Terms &amp; Conditions (one per line)
              </label>
              <textarea
                rows={5}
                value={termsText}
                onChange={(e) => setTermsText(e.target.value)}
                placeholder="IP transfers upon full payment.&#10;Includes 2 rounds of consolidated revisions."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Out-of-Scope Exclusions (one per line)
              </label>
              <textarea
                rows={5}
                value={exclusionsText}
                onChange={(e) => setExclusionsText(e.target.value)}
                placeholder="Third-party cloud & API subscription fees.&#10;Copywriting or stock photography licensing."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs text-slate-900"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          {savedToast && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
              <Check className="w-4 h-4" />
              <span>Agency Brain Saved</span>
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-sm font-bold shadow-md shadow-blue-500/20 transition disabled:opacity-70"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Agency Brain'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
