'use client';

import React, { useEffect, useState } from 'react';
import { Layers, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import type { ServiceBlockCategory } from '@/lib/db/models/ServiceBlock';
import type { SupportedCurrency } from '@/lib/db/models/AgencyProfile';

export interface ServiceBlockDTO {
  _id: string;
  title: string;
  category: ServiceBlockCategory;
  description: string;
  defaultQuantity: number;
  unitPrice: number;
  currency: SupportedCurrency;
  optional: boolean;
}

interface ServiceLibraryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertBlock: (block: ServiceBlockDTO) => void;
}

const CATEGORIES: Array<'All' | ServiceBlockCategory> = [
  'All',
  'Development',
  'Design',
  'Marketing',
  'AI & Automation',
  'Retainer',
  'Other',
];

export default function ServiceLibraryDrawer({
  isOpen,
  onClose,
  onInsertBlock,
}: ServiceLibraryDrawerProps) {
  const [blocks, setBlocks] = useState<ServiceBlockDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | ServiceBlockCategory>('All');

  const fetchBlocks = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/service-blocks', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setBlocks(data.blocks || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      void fetchBlocks();
    }
  }, [isOpen]);

  const handleLoadStarters = async () => {
    try {
      setSeeding(true);
      const res = await fetch('/api/service-blocks/seed', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setBlocks(data.blocks || []);
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleDeleteBlock = async (id: string) => {
    const res = await fetch(`/api/service-blocks/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setBlocks((prev) => prev.filter((b) => b._id !== id));
    }
  };

  if (!isOpen) return null;

  const filtered = blocks.filter((b) => {
    const matchesCategory = category === 'All' || b.category === category;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      b.title.toLowerCase().includes(q) ||
      b.description.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-600" />
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Service &amp; Pricing Library
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-100 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reusable blocks..."
              className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                  category === cat
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="text-center py-10 text-xs text-slate-500">Loading blocks...</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 px-4 border border-dashed border-slate-300 rounded-2xl bg-slate-50 space-y-3">
              <Sparkles className="w-8 h-8 text-blue-500 mx-auto" />
              <div className="text-xs font-bold text-slate-800">
                No service blocks found
              </div>
              <p className="text-[11px] text-slate-500">
                Load 4 ready-to-use agency blocks or save any line item from the Studio editor.
              </p>
              <button
                onClick={handleLoadStarters}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition disabled:opacity-70"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{seeding ? 'Loading...' : 'Load Starter Blocks'}</span>
              </button>
            </div>
          ) : (
            filtered.map((block) => {
              const currencySymbol = block.currency === 'USD' ? '$' : `${block.currency} `;
              return (
                <div
                  key={block._id}
                  className="border border-slate-200 rounded-xl p-3.5 bg-white hover:border-blue-300 transition space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-xs text-slate-900">{block.title}</span>
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-100 text-slate-600">
                          {block.category}
                        </span>
                        {block.optional && (
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-blue-50 text-blue-700">
                            Optional
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">{block.description}</p>
                    </div>
                    <button
                      onClick={() => void handleDeleteBlock(block._id)}
                      className="p-1 text-slate-400 hover:text-red-600 rounded"
                      title="Delete block"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-xs font-extrabold text-slate-900">
                      {currencySymbol}
                      {block.unitPrice.toLocaleString()} × {block.defaultQuantity}
                    </span>
                    <button
                      onClick={() => {
                        onInsertBlock(block);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Insert</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {blocks.length > 0 && (
          <div className="p-3 border-t border-slate-200 bg-slate-50 flex justify-between items-center">
            <span className="text-[11px] text-slate-500">{blocks.length} saved blocks</span>
            <button
              onClick={handleLoadStarters}
              disabled={seeding}
              className="text-[11px] font-semibold text-blue-600 hover:underline disabled:opacity-60"
            >
              {seeding ? 'Loading...' : '+ Load Starter Blocks'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
