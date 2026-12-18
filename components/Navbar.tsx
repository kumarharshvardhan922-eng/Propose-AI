'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  FileText,
  Sparkles,
  Key,
  CreditCard,
  LayoutDashboard,
  Crown,
  Menu,
  X,
  LogOut,
  LogIn,
  UserPlus,
  Building2,
} from 'lucide-react';
import ApiKeyModal from './ApiKeyModal';
import LemonSqueezyModal from './LemonSqueezyModal';

interface AuthUser {
  id: string;
  email: string;
  name: string;
  plan: 'free' | 'starter' | 'agency' | 'scale';
  quota?: {
    remaining: number;
    limit: number;
  };
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isApiKeyOpen, setIsApiKeyOpen] = useState(false);
  const [isLemonOpen, setIsLemonOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (!res.ok) {
        setUser(null);
        return;
      }
      const data = await res.json();
      setUser(data.user || null);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    void loadSession();
    const onAuthChanged = () => void loadSession();
    window.addEventListener('auth-changed', onAuthChanged);
    return () => window.removeEventListener('auth-changed', onAuthChanged);
  }, [loadSession, pathname]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    window.dispatchEvent(new Event('auth-changed'));
    router.push('/');
    router.refresh();
  };

  const navLinks = [
    { name: 'Studio', href: '/studio', icon: Sparkles },
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Agency Brain', href: '/agency', icon: Building2 },
    { name: 'Pricing', href: '/pricing', icon: CreditCard },
  ];

  const userPlan = user?.plan || 'free';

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
          <div className="hidden sm:flex items-center gap-2.5">
            {user ? (
              <>
                <span
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                    userPlan !== 'free'
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-slate-100 text-slate-700 border-slate-300'
                  }`}
                  title={
                    user.quota
                      ? `${user.quota.remaining} of ${user.quota.limit} monthly generations left`
                      : undefined
                  }
                >
                  <Crown
                    className={`w-3.5 h-3.5 ${
                      userPlan !== 'free' ? 'text-amber-500 fill-amber-500' : 'text-slate-500'
                    }`}
                  />
                  <span className="capitalize">{userPlan}</span>
                </span>

                <button
                  onClick={() => setIsApiKeyOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 shadow-xs transition"
                  title="Configure OpenAI API Key"
                >
                  <Key className="w-3.5 h-3.5 text-blue-600" />
                  <span>API Key</span>
                </button>

                {userPlan === 'free' && (
                  <button
                    onClick={() => setIsLemonOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md shadow-blue-500/20 transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Upgrade</span>
                  </button>
                )}

                <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                  <span className="text-xs font-semibold text-slate-700 max-w-[120px] truncate">
                    {user.name}
                  </span>
                  <button
                    onClick={handleLogout}
                    title="Sign out"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 transition"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </Link>
                <Link
                  href="/signup"
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md shadow-blue-500/20 transition"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Start Free</span>
                </Link>
              </>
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
              {user ? (
                <>
                  <button
                    onClick={() => {
                      setIsApiKeyOpen(true);
                      setMobileMenuOpen(false);
                    }}
                    className="text-xs text-slate-700 flex items-center gap-1.5"
                  >
                    <Key className="w-3.5 h-3.5 text-blue-600" />
                    <span>API Key</span>
                  </button>
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void handleLogout();
                    }}
                    className="text-xs font-bold text-red-600"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs font-semibold text-slate-700"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs font-bold text-blue-600"
                  >
                    Start Free
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Modals */}
      <ApiKeyModal isOpen={isApiKeyOpen} onClose={() => setIsApiKeyOpen(false)} />
      <LemonSqueezyModal
        isOpen={isLemonOpen}
        onClose={() => setIsLemonOpen(false)}
        onSuccess={() => void loadSession()}
      />
    </>
  );
}
