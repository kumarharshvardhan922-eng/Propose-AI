'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FileText,
  Sparkles,
  Key,
  CreditCard,
  PlusCircle,
  LayoutDashboard,
  Crown,
  Menu,
  X,
} from 'lucide-react';
import ApiKeyModal from './ApiKeyModal';
import LemonSqueezyModal from './LemonSqueezyModal';

export default function Navbar() {
  const pathname = usePathname();
  const [isApiKeyOpen, setIsApiKeyOpen] = useState(false);
  const [isLemonOpen, setIsLemonOpen] = useState(false);
  const [userTier, setUserTier] = useState<'free' | 'pro'>('free');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const tier = (localStorage.getItem('user_tier') as 'free' | 'pro') || 'free';
    setUserTier(tier);

    const handleStorage = () => {
      const updated = (localStorage.getItem('user_tier') as 'free' | 'pro') || 'free';
      setUserTier(updated);
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const toggleTier = () => {
    const newTier = userTier === 'free' ? 'pro' : 'free';
    setUserTier(newTier);
    localStorage.setItem('user_tier', newTier);
  };

  const navLinks = [
    { name: 'Studio', href: '/studio', icon: Sparkles },
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Pricing', href: '/pricing', icon: CreditCard },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/80 backdrop-blur-md shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo */}
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center shadow-md shadow-blue-500/20 group-hover:scale-105 transition">
                <FileText className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="font-display font-black text-xl tracking-tight text-slate-900 flex items-center gap-1.5">
                  Propose<span className="gradient-text">AI</span>
                </span>
              </div>
            </Link>

            {/* Desktop Navigation Links */}
            <nav className="hidden md:flex items-center gap-1 pl-4 border-l border-slate-200">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.name}
                    href={link.href}
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                      isActive
                        ? 'bg-blue-50 text-blue-700 border border-blue-200/80 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{link.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right actions */}
          <div className="hidden sm:flex items-center gap-3">
            {/* Status / Plan Badge */}
            <button
              onClick={toggleTier}
              title="Click to toggle between Free and Pro test state"
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition border ${
                userTier === 'pro'
                  ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                  : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
              }`}
            >
              <Crown className={`w-3.5 h-3.5 ${userTier === 'pro' ? 'text-amber-500 fill-amber-500' : 'text-slate-500'}`} />
              <span className="capitalize">{userTier} Tier</span>
            </button>

            {/* API Key Modal Button */}
            <button
              onClick={() => setIsApiKeyOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 shadow-xs transition"
              title="Configure OpenAI API Key"
            >
              <Key className="w-3.5 h-3.5 text-blue-600" />
              <span>API Key</span>
            </button>

            {/* Pro Upgrade / Checkout Button */}
            {userTier === 'free' ? (
              <button
                onClick={() => setIsLemonOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md shadow-blue-500/20 transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Upgrade $19/mo</span>
              </button>
            ) : (
              <Link
                href="/studio"
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/20 transition"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>New Proposal</span>
              </Link>
            )}
          </div>

          {/* Mobile menu toggle */}
          <div className="flex items-center gap-2 sm:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

        </div>

        {/* Mobile menu dropdown */}
        {mobileMenuOpen && (
          <div className="sm:hidden border-t border-slate-200 bg-white p-4 space-y-3 shadow-lg">
            <div className="flex flex-col gap-1">
              {navLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.name}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-slate-100"
                  >
                    <Icon className="w-4 h-4 text-blue-600" />
                    <span>{link.name}</span>
                  </Link>
                );
              })}
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
              <button
                onClick={() => {
                  setIsApiKeyOpen(true);
                  setMobileMenuOpen(false);
                }}
                className="text-xs text-slate-700 flex items-center gap-1.5"
              >
                <Key className="w-3.5 h-3.5 text-blue-600" />
                <span>Configure OpenAI Key</span>
              </button>
              <button
                onClick={() => {
                  setIsLemonOpen(true);
                  setMobileMenuOpen(false);
                }}
                className="text-xs font-bold text-blue-600"
              >
                Upgrade to Pro
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Modals */}
      <ApiKeyModal isOpen={isApiKeyOpen} onClose={() => setIsApiKeyOpen(false)} />
      <LemonSqueezyModal
        isOpen={isLemonOpen}
        onClose={() => setIsLemonOpen(false)}
        onSuccess={() => setUserTier('pro')}
      />
    </>
  );
}
