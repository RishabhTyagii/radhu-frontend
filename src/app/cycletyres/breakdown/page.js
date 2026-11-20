'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { apiGet } from '@/lib/api';

// ─── Formatters ────────────────────────────────────────────────────────────────
const fNum  = (n) => (n ?? 0).toLocaleString('en-IN');
const fCurr = (n) => '₹' + (n ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fRate = (n) => '₹' + (n ?? 0).toFixed(2);
const fPct  = (n) => (n ?? 0).toFixed(1) + '%';

// ─── Segment config ─────────────────────────────────────────────────────────────
const CAT_KEYS = ['rickshaw_nylon', 'rickshaw_ctc', 'cycle_nylon', 'cycle_ctc'];

const CAT_META = {
  rickshaw_nylon: { accent: 'bg-blue-600',   ring: 'ring-blue-200',   pill: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200',   bar: 'bg-blue-500' },
  rickshaw_ctc:   { accent: 'bg-emerald-600', ring: 'ring-emerald-200', pill: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200', bar: 'bg-emerald-500' },
  cycle_nylon:    { accent: 'bg-violet-600',  ring: 'ring-violet-200',  pill: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200',   bar: 'bg-violet-500' },
  cycle_ctc:      { accent: 'bg-amber-500',   ring: 'ring-amber-200',   pill: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',      bar: 'bg-amber-400' },
};

// Margin band coloring
const marginColor = (pct) => {
  if (pct >= 25) return 'text-emerald-600';
  if (pct >= 15) return 'text-amber-600';
  return 'text-red-600';
};

export default function CycleTyreCategoryDashboard() {
  const [data, setData]               = useState(null);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);
  const [selectedMonth, setSelectedMonth] = useState('2026-10');
  const [costPerKg, setCostPerKg]     = useState(135);
  const [activeTab, setActiveTab]     = useState('all');
  const [search, setSearch]           = useState('');

  useEffect(() => { fetchReport(selectedMonth, costPerKg); }, [selectedMonth]);

  const handleCostBlur = () => fetchReport(selectedMonth, costPerKg);

  async function fetchReport(monthVal, costVal) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet(`/cycletyres/category-report/?month=${monthVal}&cost_per_kg=${costVal}`);
      if (res?.status === 'success') setData(res);
      else setError('Failed to fetch data from backend');
    } catch (err) {
      setError(err?.message || 'Network error');
    } finally {
      setLoading(false);
    }
  }

  const grand      = data?.grand_totals || {};
  const categories = data?.categories   || {};

  // ── KPI card definitions ──────────────────────────────────────────────────────
  const kpiCards = [
    {
      label: 'Total Production',
      value: fNum(grand.production),
      unit:  'pcs',
      sub:   `${fNum(grand.first_grade)} 1st · ${fNum(grand.second_grade)} 2nd`,
      valueClass: 'text-blue-700',
    },
    {
      label: 'Dispatches / Sales',
      value: fNum(grand.sales_pcs),
      unit:  'pcs',
      sub:   `Sales wt: ${fNum(grand.sales_wt)} kg`,
      valueClass: 'text-slate-800',
    },
    {
      label: 'Gross Revenue',
      value: fCurr(grand.sales_amount),
      unit:  '',
      sub:   `${fRate(grand.avg_rate)}/pc · ${fRate(grand.realization_per_kg)}/kg`,
      valueClass: 'text-emerald-700',
    },
    {
      label: 'Est. EBITDA',
      value: fCurr(grand.ebitda),
      unit:  '',
      sub:   `Margin: ${fPct(grand.ebitda_pct)}`,
      valueClass: 'text-violet-700',
    },
    {
      label: 'Factory Parchi Wt',
      value: fNum(data?.factory_actual_parchi_kg),
      unit:  'kg',
      sub:   `Theo: ${fNum(grand.theo_wt)} kg`,
      valueClass: 'text-amber-700',
    },
    {
      label: 'Active SKUs',
      value: grand.active_skus ?? '—',
      unit:  'items',
      sub:   '4 segments',
      valueClass: 'text-slate-800',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900">
      <Navbar />

      <main className="flex-1 px-6 py-6 max-w-screen-2xl mx-auto w-full">

        {/* ── PAGE HEADER ──────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 leading-tight">
              Cycle &amp; Rickshaw Tyre — Category Performance
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              4 strategic segments · Django Admin managed · no hardcoding
            </p>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Cost sensitivity */}
            <label className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-xs text-sm">
              <span className="text-slate-500 font-medium whitespace-nowrap">Cost / kg</span>
              <span className="font-semibold text-slate-700">₹</span>
              <input
                type="number"
                value={costPerKg}
                onChange={(e) => setCostPerKg(e.target.value)}
                onBlur={handleCostBlur}
                onKeyDown={(e) => e.key === 'Enter' && handleCostBlur()}
                className="w-14 bg-transparent border-none outline-none font-semibold text-slate-900 tabular-nums"
              />
            </label>

            {/* Month selector */}
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900 shadow-xs outline-none cursor-pointer"
            >
              {(data?.available_months || [{ value: '2026-10', label: 'October 2026' }]).map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* ── LOADING SKELETON ─────────────────────────────────────────────── */}
        {loading && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6 animate-pulse">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-24 bg-slate-200 rounded-xl" />
            ))}
          </div>
        )}

        {/* ── ERROR ────────────────────────────────────────────────────────── */}
        {error && (
          <div className="mb-6 flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
            <span className="font-semibold">Error:</span>
            <span>{error}</span>
            <button
              onClick={() => fetchReport(selectedMonth, costPerKg)}
              className="ml-auto font-semibold underline underline-offset-2 hover:no-underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* ── CONTENT ──────────────────────────────────────────────────────── */}
        {!loading && !error && data && (
          <>
            {/* KPI STRIP */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
              {kpiCards.map((card) => (
                <div
                  key={card.label}
                  className="bg-white border border-slate-200/90 rounded-xl px-5 py-4 shadow-xs"
                >
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">
                    {card.label}
                  </div>
                  <div className={`text-2xl font-bold tabular-nums leading-none ${card.valueClass}`}>
                    {card.value}
                    {card.unit && (
                      <span className="ml-1 text-sm font-normal text-slate-400">{card.unit}</span>
                    )}
                  </div>
                  <div className="mt-1.5 text-xs text-slate-500 tabular-nums">{card.sub}</div>
                </div>
              ))}
            </div>

            {/* CATEGORY SUMMARY TABLE */}
            <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs mb-6 overflow-hidden">
              <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
                <h2 className="text-sm font-semibold text-slate-800">
                  Strategic Category Summary
                </h2>
                <span className="text-xs text-slate-400">Select a tab below to inspect SKU details</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="text-xs font-semibold text-slate-500 uppercase tracking-wide border-b border-slate-100">
                      <th className="px-5 py-2.5 text-left">Category</th>
                      <th className="px-4 py-2.5 text-center">SKUs</th>
                      <th className="px-4 py-2.5 text-right tabular-nums">Production (pcs)</th>
                      <th className="px-4 py-2.5 text-right tabular-nums">Theo Wt (kg)</th>
                      <th className="px-4 py-2.5 text-right tabular-nums">Est Parchi (kg)</th>
                      <th className="px-4 py-2.5 text-right tabular-nums">Sales (pcs)</th>
                      <th className="px-4 py-2.5 text-right tabular-nums">Revenue (₹)</th>
                      <th className="px-4 py-2.5 text-right tabular-nums">Avg Rate</th>
                      <th className="px-4 py-2.5 text-right tabular-nums">Realiz/kg</th>
                      <th className="px-4 py-2.5 text-right tabular-nums">EBITDA (₹)</th>
                      <th className="px-5 py-2.5 text-right tabular-nums">Margin %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {CAT_KEYS.map((k) => {
                      const cat  = categories[k] || {};
                      const t    = cat.totals || {};
                      const meta = CAT_META[k];
                      return (
                        <tr key={k} className="hover:bg-slate-50/60 transition-colors">
                          <td className="px-5 py-3 font-semibold text-slate-800">
                            <div className="flex items-center gap-2.5">
                              <span className={`inline-block w-2 h-2 rounded-full ${meta.accent}`} />
                              {cat.title}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center tabular-nums text-slate-600">{t.active_skus}</td>
                          <td className="px-4 py-3 text-right tabular-nums font-semibold">{fNum(t.prod_total)}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-600">{fNum(t.theo_wt)}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-600">{fNum(t.est_packing_wt)}</td>
                          <td className="px-4 py-3 text-right tabular-nums font-semibold">{fNum(t.sales_pcs)}</td>
                          <td className="px-4 py-3 text-right tabular-nums font-semibold text-emerald-700">{fCurr(t.sales_amount)}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-600">{fRate(t.avg_rate)}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-600">{fRate(t.realization_per_kg)}</td>
                          <td className="px-4 py-3 text-right tabular-nums font-semibold text-violet-700">{fCurr(t.ebitda)}</td>
                          <td className={`px-5 py-3 text-right tabular-nums font-bold ${marginColor(t.ebitda_pct)}`}>
                            {fPct(t.ebitda_pct)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50/80 font-bold text-slate-900">
                      <td className="px-5 py-3 text-sm">Grand Total</td>
                      <td className="px-4 py-3 text-center tabular-nums">{grand.active_skus}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{fNum(grand.production)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{fNum(grand.theo_wt)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{fNum(grand.est_packing_wt)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{fNum(grand.sales_pcs)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-emerald-700">{fCurr(grand.sales_amount)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{fRate(grand.avg_rate)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{fRate(grand.realization_per_kg)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-violet-700">{fCurr(grand.ebitda)}</td>
                      <td className={`px-5 py-3 text-right tabular-nums ${marginColor(grand.ebitda_pct)}`}>
                        {fPct(grand.ebitda_pct)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* SEGMENT TABS + SEARCH */}
            <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                    activeTab === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  All 4 Segments
                </button>

                {CAT_KEYS.map((k) => {
                  const cat  = categories[k] || {};
                  const meta = CAT_META[k];
                  const sel  = activeTab === k;
                  return (
                    <button
                      key={k}
                      onClick={() => setActiveTab(k)}
                      className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors flex items-center gap-1.5 ${
                        sel
                          ? `${meta.pill}`
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${meta.accent}`} />
                      {cat.title}
                      <span className="text-xs opacity-70">({cat.totals?.active_skus ?? 0})</span>
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                placeholder="Search SKU / size / brand…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none shadow-xs w-56"
              />
            </div>

            {/* PER-CATEGORY SKU TABLES */}
            {CAT_KEYS
              .filter((k) => activeTab === 'all' || activeTab === k)
              .map((catKey) => {
                const cat  = categories[catKey];
                if (!cat) return null;
                const meta = CAT_META[catKey];
                const t    = cat.totals || {};

                const filteredItems = (cat.items || []).filter((it) => {
                  if (!search) return true;
                  const s = search.toLowerCase();
                  return (
                    it.sku?.toLowerCase().includes(s) ||
                    it.size?.toLowerCase().includes(s) ||
                    it.brand?.toLowerCase().includes(s) ||
                    it.box_type?.toLowerCase().includes(s)
                  );
                });

                return (
                  <div
                    key={catKey}
                    className="bg-white border border-slate-200/90 rounded-xl shadow-xs mb-5 overflow-hidden"
                  >
                    {/* Category panel header */}
                    <div className="flex items-center justify-between gap-4 flex-wrap px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
                      <div className="flex items-center gap-3">
                        <span className={`w-2.5 h-2.5 rounded-full ${meta.accent}`} />
                        <span className="font-semibold text-slate-800 text-sm">{cat.title}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${meta.pill}`}>
                          {t.active_skus} active / {t.sku_count} total SKUs
                        </span>
                      </div>
                      <div className="flex items-center gap-5 text-xs text-slate-500 tabular-nums font-medium">
                        <span>Prod <span className="font-semibold text-slate-700">{fNum(t.prod_total)}</span> pcs</span>
                        <span>Sales <span className="font-semibold text-slate-700">{fNum(t.sales_pcs)}</span> pcs</span>
                        <span>Revenue <span className="font-semibold text-emerald-700">{fCurr(t.sales_amount)}</span></span>
                        <span>EBITDA <span className={`font-semibold ${marginColor(t.ebitda_pct)}`}>{fPct(t.ebitda_pct)}</span></span>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-sm border-collapse">
                        <thead>
                          <tr className="text-xs font-semibold text-slate-500 uppercase tracking-wide border-b border-slate-100">
                            <th className="px-5 py-2.5 text-left w-8">#</th>
                            <th className="px-4 py-2.5 text-left">SKU</th>
                            <th className="px-4 py-2.5 text-left">Size</th>
                            <th className="px-4 py-2.5 text-left">Box/Ply</th>
                            <th className="px-4 py-2.5 text-left">Brand</th>
                            <th className="px-4 py-2.5 text-right tabular-nums">Std Wt</th>
                            <th className="px-4 py-2.5 text-right tabular-nums">Prod</th>
                            <th className="px-4 py-2.5 text-right tabular-nums">1st</th>
                            <th className="px-4 py-2.5 text-right tabular-nums">2nd</th>
                            <th className="px-4 py-2.5 text-right tabular-nums">Rej</th>
                            <th className="px-4 py-2.5 text-right tabular-nums">Theo Wt</th>
                            <th className="px-4 py-2.5 text-right tabular-nums">Sales Pcs</th>
                            <th className="px-4 py-2.5 text-right tabular-nums">Revenue (₹)</th>
                            <th className="px-4 py-2.5 text-right tabular-nums">Avg Rate</th>
                            <th className="px-4 py-2.5 text-right tabular-nums">Realiz/kg</th>
                            <th className="px-4 py-2.5 text-right tabular-nums">EBITDA (₹)</th>
                            <th className="px-5 py-2.5 text-right tabular-nums">Margin %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredItems.map((it, iIdx) => {
                            const inactive = it.prod_total === 0 && it.sales_pcs === 0;
                            return (
                              <tr
                                key={it.id}
                                className={`transition-colors ${
                                  inactive
                                    ? 'text-slate-400 bg-slate-50/40'
                                    : it.prod_total > 0
                                    ? 'hover:bg-blue-50/30'
                                    : 'hover:bg-slate-50/60'
                                }`}
                              >
                                <td className="px-5 py-2.5 text-slate-400 tabular-nums text-xs">{iIdx + 1}</td>
                                <td className="px-4 py-2.5 font-semibold text-slate-700">{it.sku || '—'}</td>
                                <td className="px-4 py-2.5 font-medium text-slate-800">{it.size}</td>
                                <td className="px-4 py-2.5 text-slate-500">{it.box_type}</td>
                                <td className="px-4 py-2.5 text-slate-500">{it.brand}</td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-slate-500">{it.unit_wt?.toFixed(2)}</td>
                                <td className={`px-4 py-2.5 text-right tabular-nums font-semibold ${it.prod_total > 0 ? 'text-blue-700' : 'text-slate-400'}`}>
                                  {fNum(it.prod_total)}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">{fNum(it.first_grade)}</td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-slate-500">{fNum(it.second_grade)}</td>
                                <td className={`px-4 py-2.5 text-right tabular-nums font-medium ${it.rejected_grade > 0 ? 'text-red-600' : 'text-slate-400'}`}>
                                  {fNum(it.rejected_grade)}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-slate-500">{fNum(it.theo_wt)}</td>
                                <td className={`px-4 py-2.5 text-right tabular-nums font-semibold ${it.sales_pcs > 0 ? 'text-slate-800' : 'text-slate-400'}`}>
                                  {fNum(it.sales_pcs)}
                                </td>
                                <td className={`px-4 py-2.5 text-right tabular-nums font-semibold ${it.sales_amount > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                                  {fCurr(it.sales_amount)}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-slate-500">{fRate(it.avg_rate)}</td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-slate-500">{fRate(it.realization_per_kg)}</td>
                                <td className={`px-4 py-2.5 text-right tabular-nums font-semibold ${it.ebitda > 0 ? 'text-violet-700' : it.ebitda < 0 ? 'text-red-600' : 'text-slate-400'}`}>
                                  {fCurr(it.ebitda)}
                                </td>
                                <td className={`px-5 py-2.5 text-right tabular-nums font-bold ${it.sales_amount > 0 ? marginColor(it.ebitda_pct) : 'text-slate-300'}`}>
                                  {it.sales_amount > 0 ? fPct(it.ebitda_pct) : '—'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr className="border-t-2 border-slate-200 bg-slate-50/80 text-sm font-bold text-slate-900">
                            <td colSpan={6} className="px-5 py-3 tabular-nums">Total — {cat.title}</td>
                            <td className="px-4 py-3 text-right tabular-nums text-blue-700">{fNum(t.prod_total)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{fNum(t.first_grade)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{fNum(t.second_grade)}</td>
                            <td className="px-4 py-3 text-right tabular-nums text-red-600">{fNum(t.rejected_grade)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{fNum(t.theo_wt)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{fNum(t.sales_pcs)}</td>
                            <td className="px-4 py-3 text-right tabular-nums text-emerald-700">{fCurr(t.sales_amount)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{fRate(t.avg_rate)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{fRate(t.realization_per_kg)}</td>
                            <td className="px-4 py-3 text-right tabular-nums text-violet-700">{fCurr(t.ebitda)}</td>
                            <td className={`px-5 py-3 text-right tabular-nums ${marginColor(t.ebitda_pct)}`}>
                              {fPct(t.ebitda_pct)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                );
              })}
          </>
        )}
      </main>
    </div>
  );
}
