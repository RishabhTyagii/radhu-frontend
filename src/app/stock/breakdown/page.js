'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { apiGet } from '@/lib/api';

export default function AutoTyreBreakdownDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState('2026-10');
  const [costPerKg, setCostPerKg] = useState(135);
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'TL', 'TT'
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchReport(selectedMonth, costPerKg);
  }, [selectedMonth]);

  const handleCostBlur = () => {
    fetchReport(selectedMonth, costPerKg);
  };

  async function fetchReport(monthVal, costVal) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet(`/stock/category-report/?month=${monthVal}&cost_per_kg=${costVal}`);
      if (res && res.status === 'success') {
        setData(res);
      } else {
        setError('Failed to fetch category report from server');
      }
    } catch (err) {
      setError(err?.message || 'Network communication error');
    } finally {
      setLoading(false);
    }
  }

  const grand = data?.grand_totals || {};
  const categories = data?.categories || {};

  // Formatter helpers (Indian numbering system)
  const fNum = (n) => (n ?? 0).toLocaleString('en-IN');
  const fCurr = (n) => '₹' + (n ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fRate = (n) => '₹' + (n ?? 0).toFixed(2);
  const fPct = (n) => (n ?? 0).toFixed(1) + '%';

  const catKeys = ['TL', 'TT'];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans antialiased selection:bg-blue-500/20 selection:text-blue-900">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Header & Controls Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Auto Tyre Category &amp; Profitability Breakdown
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Tubeless (TL) vs Tube Type (TT) &bull; Dynamic Cost of Production &bull; Tally Commercial Sync
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Dynamic Cost per Kg Input */}
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Mfg Cost / Kg:</span>
              <span className="text-xs font-bold text-emerald-600 font-mono">₹</span>
              <input
                type="number"
                value={costPerKg}
                onChange={(e) => setCostPerKg(e.target.value)}
                onBlur={handleCostBlur}
                onKeyDown={(e) => e.key === 'Enter' && handleCostBlur()}
                className="w-16 font-mono font-bold text-sm text-slate-900 bg-transparent border-none outline-none focus:ring-0"
              />
            </div>

            {/* Reporting Period Selector */}
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-xs sm:text-sm text-slate-800 shadow-xs outline-none cursor-pointer focus:border-blue-500"
            >
              {(data?.available_months || [{ value: '2026-10', label: 'October 2026' }]).map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>

            <button
              onClick={() => fetchReport(selectedMonth, costPerKg)}
              disabled={loading}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs sm:text-sm shadow-xs transition-all disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </header>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 animate-pulse">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-sm flex items-center justify-between">
            <div>
              <strong className="font-semibold">Query Error:</strong> {error}
            </div>
            <button
              onClick={() => fetchReport(selectedMonth, costPerKg)}
              className="text-xs font-bold text-rose-700 underline hover:text-rose-900 cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* Executive KPI Grid (6 Cards) */}
            <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
              <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Output</div>
                <div className="text-2xl font-mono font-bold text-slate-900 mt-1.5 tabular-nums">
                  {fNum(grand.production)} <span className="text-xs font-normal text-slate-500">pcs</span>
                </div>
                <div className="text-xs text-emerald-600 font-medium mt-1">
                  {fNum(grand.first_grade)} (1st) &bull; {fNum(grand.second_grade)} (2nd)
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Dispatches</div>
                <div className="text-2xl font-mono font-bold text-slate-900 mt-1.5 tabular-nums">
                  {fNum(grand.sales_pcs)} <span className="text-xs font-normal text-slate-500">pcs</span>
                </div>
                <div className="text-xs text-slate-500 font-medium mt-1 font-mono tabular-nums">
                  Weight: {fNum(grand.sales_wt)} kg
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Invoiced Revenue</div>
                <div className="text-2xl font-mono font-bold text-emerald-600 mt-1.5 tabular-nums">
                  {fCurr(grand.sales_amount)}
                </div>
                <div className="text-xs text-slate-500 font-medium mt-1 font-mono tabular-nums">
                  Avg {fRate(grand.avg_rate)}/pc
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Estimated EBITDA</div>
                <div className="text-2xl font-mono font-bold text-purple-700 mt-1.5 tabular-nums">
                  {fCurr(grand.ebitda)}
                </div>
                <div className="text-xs font-semibold text-purple-700 mt-1 font-mono tabular-nums">
                  Margin: {fPct(grand.ebitda_pct)}
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Actual Parchi Wt</div>
                <div className="text-2xl font-mono font-bold text-amber-700 mt-1.5 tabular-nums">
                  {fNum(data?.factory_actual_parchi_kg)} <span className="text-xs font-normal text-slate-500">kg</span>
                </div>
                <div className="text-xs text-slate-500 font-medium mt-1 font-mono tabular-nums">
                  Theo: {fNum(grand.theo_wt)} kg
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Catalog SKUs</div>
                <div className="text-2xl font-mono font-bold text-slate-900 mt-1.5 tabular-nums">
                  {grand.active_skus} <span className="text-xs font-normal text-slate-500">items</span>
                </div>
                <div className="text-xs text-slate-500 font-medium mt-1">
                  TL: {categories?.TL?.totals?.active_skus || 0} &bull; TT: {categories?.TT?.totals?.active_skus || 0}
                </div>
              </div>
            </section>

            {/* Segment Breakdown Summary Table (TL vs TT) */}
            <section className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                  <h2 className="text-sm font-semibold text-slate-900 tracking-tight">
                    Executive Segment Profitability Matrix &mdash; Tubeless (TL) vs Tube Type (TT)
                  </h2>
                </div>
                <span className="text-xs font-mono font-medium text-slate-500 bg-white px-2.5 py-1 rounded-md border border-slate-200">
                  Sensitivity Calibrated @ ₹{costPerKg}/kg Mfg Cost
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-semibold text-xs uppercase tracking-wider">
                      <th className="py-3 px-4">Category Segment</th>
                      <th className="py-3 px-3 text-center">Active SKUs</th>
                      <th className="py-3 px-3 text-right">Production (pcs)</th>
                      <th className="py-3 px-3 text-right">Theo Wt (kg)</th>
                      <th className="py-3 px-3 text-right">Est Parchi (kg)</th>
                      <th className="py-3 px-3 text-right">Sales (pcs)</th>
                      <th className="py-3 px-4 text-right">Gross Revenue</th>
                      <th className="py-3 px-3 text-right">Avg Rate (₹/pc)</th>
                      <th className="py-3 px-3 text-right">Realization (₹/kg)</th>
                      <th className="py-3 px-4 text-right">EBITDA</th>
                      <th className="py-3 px-4 text-right">Margin %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-sans">
                    {catKeys.map((k) => {
                      const cat = categories[k] || {};
                      const t = cat.totals || {};
                      return (
                        <tr key={k} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4 font-semibold text-slate-900 flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${k === 'TL' ? 'bg-teal-600' : 'bg-amber-600'}`}></span>
                            {cat.title}
                          </td>
                          <td className="py-3.5 px-3 text-center font-mono text-slate-700 tabular-nums">{t.active_skus}</td>
                          <td className="py-3.5 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">{fNum(t.prod_total)}</td>
                          <td className="py-3.5 px-3 text-right font-mono text-slate-600 tabular-nums">{fNum(t.theo_wt)}</td>
                          <td className="py-3.5 px-3 text-right font-mono text-slate-600 tabular-nums">{fNum(t.est_parchi_wt)}</td>
                          <td className="py-3.5 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">{fNum(t.sales_pcs)}</td>
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-600 tabular-nums">{fCurr(t.sales_amount)}</td>
                          <td className="py-3.5 px-3 text-right font-mono text-slate-700 tabular-nums">{fRate(t.avg_rate)}</td>
                          <td className="py-3.5 px-3 text-right font-mono text-slate-700 tabular-nums">{fRate(t.realization_per_kg)}</td>
                          <td className={`py-3.5 px-4 text-right font-mono font-bold tabular-nums ${t.ebitda >= 0 ? 'text-purple-700' : 'text-rose-600'}`}>
                            {fCurr(t.ebitda)}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${
                              t.ebitda_pct >= 25
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : t.ebitda_pct >= 0
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}>
                              {fPct(t.ebitda_pct)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50/90 border-t-2 border-slate-300 font-bold text-slate-900">
                      <td className="py-3.5 px-4 uppercase tracking-wide">Grand Total</td>
                      <td className="py-3.5 px-3 text-center font-mono tabular-nums">{grand.active_skus}</td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">{fNum(grand.production)}</td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">{fNum(grand.theo_wt)}</td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">{fNum(grand.est_parchi_wt)}</td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">{fNum(grand.sales_pcs)}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-emerald-700 tabular-nums">{fCurr(grand.sales_amount)}</td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">{fRate(grand.avg_rate)}</td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">{fRate(grand.realization_per_kg)}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-purple-800 tabular-nums">{fCurr(grand.ebitda)}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">{fPct(grand.ebitda_pct)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {/* Segment Filter Toolbar & Search */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'all'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  All Segments ({grand.active_skus} Active)
                </button>

                {catKeys.map((k) => {
                  const cat = categories[k] || {};
                  const isSel = activeTab === k;
                  return (
                    <button
                      key={k}
                      onClick={() => setActiveTab(k)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        isSel
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      {cat.title} ({cat.totals?.active_skus || 0})
                    </button>
                  );
                })}
              </div>

              <div className="relative">
                <input
                  type="text"
                  placeholder="Filter tyre size or pattern..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-3 pr-8 py-1.5 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 shadow-xs outline-none focus:border-blue-500 w-64"
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                  >
                    &times;
                  </button>
                )}
              </div>
            </div>

            {/* SKU Level Detail Tables */}
            {catKeys
              .filter((k) => activeTab === 'all' || activeTab === k)
              .map((catKey) => {
                const cat = categories[catKey];
                if (!cat) return null;
                const t = cat.totals || {};

                const filteredItems = (cat.items || []).filter((it) => {
                  if (!search) return true;
                  const s = search.toLowerCase();
                  return (
                    (it.sku && it.sku.toLowerCase().includes(s)) ||
                    (it.tyre && it.tyre.toLowerCase().includes(s)) ||
                    (it.pattern && it.pattern.toLowerCase().includes(s))
                  );
                });

                return (
                  <section key={catKey} className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
                    <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-2 h-2 rounded-full ${catKey === 'TL' ? 'bg-teal-600' : 'bg-amber-600'}`}></span>
                        <h3 className="text-sm font-semibold text-slate-900 tracking-tight">
                          {cat.title} SKU Register
                        </h3>
                        <span className="text-xs font-mono font-medium text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                          {t.active_skus} Active / {t.sku_count} Total SKUs
                        </span>
                      </div>

                      <div className="flex items-center gap-4 text-xs font-mono text-slate-600 flex-wrap">
                        <span>Prod: <strong className="text-slate-900">{fNum(t.prod_total)}</strong> pcs</span>
                        <span>Sales: <strong className="text-slate-900">{fNum(t.sales_pcs)}</strong> pcs</span>
                        <span>Rev: <strong className="text-emerald-600">{fCurr(t.sales_amount)}</strong></span>
                        <span>EBITDA: <strong className="text-purple-700">{fCurr(t.ebitda)} ({fPct(t.ebitda_pct)})</strong></span>
                      </div>
                    </div>

                    <div className="overflow-x-auto max-h-[600px] no-scrollbar">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 bg-slate-100 z-10 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
                          <tr>
                            <th className="py-2.5 px-3">#</th>
                            <th className="py-2.5 px-3">SKU</th>
                            <th className="py-2.5 px-3">Tyre Size</th>
                            <th className="py-2.5 px-3">Pattern</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3 text-right">Std Wt (kg)</th>
                            <th className="py-2.5 px-3 text-right">Prod Total</th>
                            <th className="py-2.5 px-3 text-right">1st Grade</th>
                            <th className="py-2.5 px-3 text-right">2nd Grade</th>
                            <th className="py-2.5 px-3 text-right">3rd Grade</th>
                            <th className="py-2.5 px-3 text-right">Theo Wt</th>
                            <th className="py-2.5 px-3 text-right">Sales Pcs</th>
                            <th className="py-2.5 px-3 text-right">Sales Rev (₹)</th>
                            <th className="py-2.5 px-3 text-right">Avg Rate</th>
                            <th className="py-2.5 px-3 text-right">Realiz/kg</th>
                            <th className="py-2.5 px-3 text-right">EBITDA (₹)</th>
                            <th className="py-2.5 px-3 text-right">Margin %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredItems.map((it, iIdx) => {
                            const isZero = (it.prod_total === 0 && it.sales_pcs === 0);
                            return (
                              <tr
                                key={it.id}
                                className={`transition-colors ${
                                  isZero
                                    ? 'bg-slate-50/40 text-slate-400'
                                    : it.prod_total > 0
                                    ? 'bg-white hover:bg-slate-50 text-slate-800'
                                    : 'bg-slate-50/20 hover:bg-slate-50 text-slate-700'
                                }`}
                              >
                                <td className="py-2.5 px-3 font-mono text-slate-400">{iIdx + 1}</td>
                                <td className="py-2.5 px-3 font-mono font-medium">{it.sku || '—'}</td>
                                <td className="py-2.5 px-3 font-semibold text-slate-900">{it.tyre}</td>
                                <td className="py-2.5 px-3 text-slate-600">{it.pattern}</td>
                                <td className="py-2.5 px-3 font-medium text-slate-600">{it.type}</td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">{it.unit_wt.toFixed(2)}</td>
                                <td className={`py-2.5 px-3 text-right font-mono tabular-nums ${it.prod_total > 0 ? 'font-bold text-slate-900' : ''}`}>
                                  {fNum(it.prod_total)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{fNum(it.first_grade)}</td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{fNum(it.second_grade)}</td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{fNum(it.third_grade)}</td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{fNum(it.theo_wt)}</td>
                                <td className={`py-2.5 px-3 text-right font-mono tabular-nums ${it.sales_pcs > 0 ? 'font-bold text-slate-900' : ''}`}>
                                  {fNum(it.sales_pcs)}
                                </td>
                                <td className={`py-2.5 px-3 text-right font-mono tabular-nums ${it.sales_amount > 0 ? 'font-bold text-emerald-600' : ''}`}>
                                  {fCurr(it.sales_amount)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">{fRate(it.avg_rate)}</td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">{fRate(it.realization_per_kg)}</td>
                                <td className={`py-2.5 px-3 text-right font-mono font-bold tabular-nums ${it.ebitda >= 0 ? 'text-purple-700' : 'text-rose-600'}`}>
                                  {fCurr(it.ebitda)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                                  {it.sales_amount > 0 ? (
                                    <span className={it.ebitda_pct >= 25 ? 'text-emerald-600' : it.ebitda_pct >= 0 ? 'text-amber-600' : 'text-rose-600'}>
                                      {fPct(it.ebitda_pct)}
                                    </span>
                                  ) : '—'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot className="sticky bottom-0 bg-slate-100 z-10 border-t-2 border-slate-300 font-bold text-slate-900">
                          <tr>
                            <td colSpan={6} className="py-2.5 px-3 uppercase tracking-wide">Total {cat.title}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-700">{fNum(t.prod_total)}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fNum(t.first_grade)}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fNum(t.second_grade)}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fNum(t.third_grade)}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fNum(t.theo_wt)}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fNum(t.sales_pcs)}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">{fCurr(t.sales_amount)}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fRate(t.avg_rate)}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fRate(t.realization_per_kg)}</td>
                            <td className={`py-2.5 px-3 text-right font-mono tabular-nums ${t.ebitda >= 0 ? 'text-purple-800' : 'text-rose-700'}`}>{fCurr(t.ebitda)}</td>
                            <td className={`py-2.5 px-3 text-right font-mono tabular-nums ${t.ebitda_pct >= 25 ? 'text-emerald-700' : 'text-amber-700'}`}>{fPct(t.ebitda_pct)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </section>
                );
              })}
          </>
        )}
      </main>
    </div>
  );
}
