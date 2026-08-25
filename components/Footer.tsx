import React from 'react';
import Link from 'next/link';
import { FileText, Github, Sparkles, Terminal, Code2, Server } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="w-full border-t border-slate-200 bg-white text-slate-600 text-xs py-10 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          
          {/* Brand Col */}
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white">
                <FileText className="w-4 h-4" />
              </div>
              <span className="font-display font-bold text-base text-slate-900">
                Propose<span className="gradient-text">AI</span>
              </span>
            </div>
            <p className="text-slate-500 text-xs leading-relaxed">
              B2B SaaS blueprint transforming unstructured messy meeting notes into structured, pixel-perfect executive proposals.
            </p>
            <div className="flex items-center gap-2 text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full w-fit">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>OpenAI Structured Outputs + Puppeteer Engine</span>
            </div>
          </div>

          {/* Product Links */}
          <div className="space-y-2.5">
            <div className="font-semibold text-slate-900 uppercase text-[11px] tracking-wider">Product</div>
            <ul className="space-y-2">
              <li><Link href="/studio" className="hover:text-blue-600 transition">Proposal Studio</Link></li>
              <li><Link href="/dashboard" className="hover:text-blue-600 transition">Proposal Archive</Link></li>
              <li><Link href="/pricing" className="hover:text-blue-600 transition">Pricing & Pro Tier ($19/mo)</Link></li>
            </ul>
          </div>

          {/* Architecture & Tech */}
          <div className="space-y-2.5">
            <div className="font-semibold text-slate-900 uppercase text-[11px] tracking-wider">Architecture</div>
            <ul className="space-y-2">
              <li className="flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-purple-600" /> OpenAI Structured Outputs (Zod)</li>
              <li className="flex items-center gap-1.5"><Server className="w-3.5 h-3.5 text-blue-600" /> Puppeteer Headless PDF Engine</li>
              <li className="flex items-center gap-1.5"><Code2 className="w-3.5 h-3.5 text-emerald-600" /> Next.js App Router + TypeScript</li>
              <li className="flex items-center gap-1.5"><Terminal className="w-3.5 h-3.5 text-amber-600" /> MongoDB / Mongoose Data Layer</li>
            </ul>
          </div>

          {/* Legal & SaaS */}
          <div className="space-y-2.5">
            <div className="font-semibold text-slate-900 uppercase text-[11px] tracking-wider">SaaS Economics</div>
            <p className="text-slate-500 text-xs">
              Designed as a 2-weekend B2B micro-SaaS with $19/month subscription model via Lemon Squeezy.
            </p>
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-700">
              ⚡ <strong>Target Audience:</strong> Freelancers, Web Agencies, Indie Devs, B2B Consultants.
            </div>
          </div>

        </div>

        <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-400 text-[11px]">
          <div>
            © {new Date().getFullYear()} ProposeAI Engine. Built with Next.js, OpenAI, Puppeteer & MongoDB.
          </div>
          <div className="flex items-center gap-4">
            <span>Deterministic Zod Validation</span>
            <span>•</span>
            <span>A4 Vector PDF Export</span>
          </div>
        </div>

      </div>
    </footer>
  );
}
