'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { apiGet, apiFetch } from '@/lib/api';

const fNum = (n) => Number(n || 0).toLocaleString('en-IN');

export default function ProductionSheet() {
  const [viewMode, setViewMode] = useState('date'); // 'date' | 'month'
  const today = new Date().toISOString().split('T')[0];
  const currentMonth = today.slice(0, 7);

  const getPrevMonth = (mStr) => {
    const d = new Date(`${mStr}-01`);
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().slice(0, 7);
  };
  const prevMonth = getPrevMonth(currentMonth);

  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(currentMonth);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [hasAutoSwitched, setHasAutoSwitched] = useState(false);

  useEffect(() => {
    fetchData();
  }, [viewMode, date, month, page]);

  async function fetchData() {
    setLoading(true);
    let url = `/stock/production-sheet/?page=${page}`;
    url += viewMode === 'date' ? `&date=${date}` : `&month=${month}`;
    const result = await apiGet(url);
    if (result?.data?.length > 0) {
      setData(result);
    } else if (
      !hasAutoSwitched &&
      ((viewMode === 'month' && month === currentMonth) || (viewMode === 'date' && date === today))
    ) {
      setHasAutoSwitched(true);
      setViewMode('month');
      setMonth(prevMonth);
      return;
    } else {
      setData(result);
    }
    setLoading(false);
  }

  const handleExport = async () => {
    setExporting(true);
    const exportParam = viewMode === 'date' ? `date=${date}` : `month=${month}`;
    const filenameMonth = viewMode === 'date' ? date.slice(0, 7) : month;
    try {
      const res = await apiFetch(`/stock/export-production-sheet/?${exportParam}`);
      if (!res || !res.ok) {
        alert('Export error or no data available.');
        setExporting(false);
        return;
      }
      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `AUTO_TYRE_PRODUCTION_${filenameMonth}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error('Export error:', err);
      alert('Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const changeDate = (days) => {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    setDate(d.toISOString().split('T')[0]);
    setPage(1);
  };

  const changeMonth = (months) => {
    const d = new Date(`${month}-01`);
    d.setMonth(d.getMonth() + months);
    setMonth(d.toISOString().slice(0, 7));
  };

  const items = data?.data || data?.results || [];
  const totals = data?.totals || {};

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900">
      <Navbar />

      <main className="flex-1 w-full max-w-screen-2xl mx-auto px-6 py-6 space-y-6">
        {/* ── HEADER & CONTROLS ───────────────────────────────────────────── */}
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Auto Tyre Production Sheet
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Date-wise and monthly matrix for Total Curing, A, B, C, Total Packing, and Loose
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* View Mode Switcher */}
            <div className="inline-flex bg-slate-200/70 p-1 rounded-xl border border-slate-200">
              {[
                { id: 'date', label: 'Daily' },
                { id: 'month', label: 'Monthly' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setViewMode(m.id);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    viewMode === m.id
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Date or Month Picker */}
            <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => (viewMode === 'date' ? changeDate(-1) : changeMonth(-1))}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                aria-label="Previous"
              >
                Prev
              </button>
              {viewMode === 'date' ? (
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="px-2 py-1 text-sm font-medium text-slate-900 outline-none"
                />
              ) : (
                <input
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="px-2 py-1 text-sm font-medium text-slate-900 outline-none"
                />
              )}
              <button
                type="button"
                onClick={() => (viewMode === 'date' ? changeDate(1) : changeMonth(1))}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                aria-label="Next"
              >
                Next
              </button>
            </div>

            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              {exporting ? 'Exporting...' : 'Export Excel'}
            </button>
          </div>
        </div>

        {/* ── SUMMARY STRIP ───────────────────────────────────────────────── */}
        {!loading && data?.totals && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Total Curing', val: fNum(totals.all_curing), cls: 'text-blue-700' },
              { label: 'A (1st Grade)', val: fNum(totals.production_tyre), cls: 'text-slate-900' },
              { label: 'B (2nd Grade)', val: fNum(totals.second_grade), cls: 'text-amber-700' },
              { label: 'C (3rd Grade)', val: fNum(totals.third_grade), cls: 'text-rose-600' },
              { label: 'Total Packing', val: fNum(totals.packing), cls: 'text-emerald-700' },
              { label: 'Loose', val: fNum(totals.lose_tyre), cls: 'text-rose-600' },
            ].map((s) => (
              <div key={s.label} className="bg-white border border-slate-200/90 rounded-xl px-4 py-3.5 shadow-2xs">
                <div className="text-xs font-medium text-slate-500">{s.label}</div>
                <div className={`mt-1 text-xl font-bold tabular-nums ${s.cls}`}>
                  {s.val}
                  <span className="ml-1 text-xs font-normal text-slate-400">pcs</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── SHEET TABLE ─────────────────────────────────────────────────── */}
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
          {loading ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              Loading production sheet...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 text-xs font-semibold text-slate-500 uppercase tracking-wide border-b border-slate-200">
                    {viewMode === 'date' && <th className="px-5 py-3 text-left">Date</th>}
                    <th className="px-4 py-3 text-left">Code</th>
                    <th className="px-4 py-3 text-left">Tyre Item</th>
                    <th className="px-4 py-3 text-right tabular-nums text-blue-700">Total Curing</th>
                    <th className="px-4 py-3 text-right tabular-nums">A (1st)</th>
                    <th className="px-4 py-3 text-right tabular-nums">B (2nd)</th>
                    <th className="px-4 py-3 text-right tabular-nums">C (3rd)</th>
                    <th className="px-4 py-3 text-right tabular-nums text-emerald-700">Total Packing</th>
                    <th className="px-5 py-3 text-right tabular-nums">Loose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                      {viewMode === 'date' && (
                        <td className="px-5 py-3 text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap">
                          {date}
                        </td>
                      )}
                      <td className="px-4 py-3">
                        {item.sku ? (
                          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/70 tabular-nums">
                            {item.sku}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{item.tyre_name}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-blue-700">
                        {fNum(item.all_curing)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-800">
                        {fNum(item.production_tyre)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-amber-700">
                        {fNum(item.second_grade)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-rose-600">
                        {fNum(item.third_grade)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-bold text-emerald-700">
                        {fNum(item.packing)}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums text-rose-600">
                        {fNum(item.lose_tyre)}
                      </td>
                    </tr>
                  ))}
                  {!items.length && (
                    <tr>
                      <td
                        colSpan={viewMode === 'date' ? 9 : 8}
                        className="px-6 py-12 text-center text-sm text-slate-400"
                      >
                        No production entries found for this period.
                      </td>
                    </tr>
                  )}
                </tbody>
                {data?.totals && (
                  <tfoot>
                    <tr className="bg-slate-50/90 border-t-2 border-slate-200 font-bold text-slate-900">
                      <td colSpan={viewMode === 'date' ? 3 : 2} className="px-5 py-3 text-xs uppercase tracking-wide text-slate-600">
                        Totals
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-blue-700">
                        {fNum(totals.all_curing)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {fNum(totals.production_tyre)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-amber-700">
                        {fNum(totals.second_grade)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-rose-600">
                        {fNum(totals.third_grade)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                        {fNum(totals.packing)}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums text-rose-600">
                        {fNum(totals.lose_tyre)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
