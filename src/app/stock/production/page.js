'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Navbar from '@/components/Navbar';
import { apiGet, apiPost } from '@/lib/api';

const EMPTY_FORM = {
  all_curing: '',
  production_tyre: '0',
  second_grade: '0',
  third_grade: '0',
  total_packing: '0',
  lose_tyre: '0',
  actual_weight: '',
  remark: '',
};

const GRADE_FIELDS = [
  { name: 'production_tyre', label: 'A (1st Grade)', unit: 'pcs', ring: 'focus-within:border-blue-600 focus-within:ring-blue-600/15' },
  { name: 'second_grade', label: 'B (2nd Grade)', unit: 'pcs', ring: 'focus-within:border-amber-500 focus-within:ring-amber-500/15' },
  { name: 'third_grade', label: 'C (3rd Grade)', unit: 'pcs', ring: 'focus-within:border-rose-500 focus-within:ring-rose-500/15' },
  { name: 'total_packing', label: 'Total Packing *', unit: 'pcs', required: true, highlight: true, ring: 'focus-within:border-emerald-600 focus-within:ring-emerald-600/15' },
  { name: 'lose_tyre', label: 'Loose', unit: 'pcs', ring: 'focus-within:border-rose-500 focus-within:ring-rose-500/15' },
  { name: 'actual_weight', label: 'Weight', unit: 'kg', type: 'text', placeholder: '0.0', ring: 'focus-within:border-blue-600 focus-within:ring-blue-600/15' },
];

const fNum = (n) => Number(n || 0).toLocaleString('en-IN');

export default function AutoTyreProduction() {
  const today = new Date().toISOString().split('T')[0];

  const [tyres, setTyres] = useState([]);
  const [recent, setRecent] = useState([]);
  const [msg, setMsg] = useState(null);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({ tyre_item: '', date: today, ...EMPTY_FORM });
  const [tyreQuery, setTyreQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [recentQuery, setRecentQuery] = useState('');
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  async function fetchTyres() {
    const data = await apiGet('/stock/tyres/');
    if (data) {
      setTyres(data);
      if (data.length > 0 && !form.tyre_item) {
        setForm((prev) => ({ ...prev, tyre_item: data[0].id }));
      }
    }
  }

  async function fetchRecent() {
    const data = await apiGet('/stock/production/recent/');
    if (data) setRecent(data);
  }

  useEffect(() => {
    fetchTyres();
    fetchRecent();
  }, []);

  const filteredTyres = useMemo(() => {
    const q = tyreQuery.trim().toLowerCase();
    if (!q) return tyres;
    return tyres.filter((t) =>
      `${t.sku || ''} ${t.tyre || ''} ${t.pattern || ''} ${t.type || ''}`.toLowerCase().includes(q)
    );
  }, [tyres, tyreQuery]);

  const selectedTyre = useMemo(
    () => tyres.find((t) => String(t.id) === String(form.tyre_item)),
    [tyres, form.tyre_item]
  );

  const filteredRecent = useMemo(() => {
    const q = recentQuery.trim().toLowerCase();
    if (!q) return recent;
    return recent.filter((item) => {
      const label = item.tyre_item
        ? `${item.tyre_item.sku || ''} ${item.tyre_item.tyre} ${item.tyre_item.pattern} ${item.tyre_item.type}`
        : '';
      return `${label} ${item.date}`.toLowerCase().includes(q);
    });
  }, [recent, recentQuery]);

  const recentTotals = useMemo(() => {
    return recent.reduce(
      (acc, r) => {
        acc.curing += Number(r.all_curing || 0);
        acc.packing += Number(r.quantity || 0);
        acc.loose += Number(r.lose_tyre || 0);
        return acc;
      },
      { curing: 0, packing: 0, loose: 0 }
    );
  }, [recent]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.tyre_item) {
      setMsg({ type: 'error', text: 'Please select an Auto Tyre first.' });
      return;
    }
    setMsg(null);
    setLoading(true);
    const res = await apiPost('/stock/production/', form);
    setLoading(false);

    if (res?.ok) {
      setMsg({ type: 'success', text: 'Production entry saved successfully.' });
      setForm((prev) => ({ ...prev, ...EMPTY_FORM, date: prev.date }));
      fetchTyres();
      fetchRecent();
    } else {
      const errText =
        res?.data?.error ||
        (typeof res?.data === 'object' ? JSON.stringify(res.data) : 'Failed to save production entry.');
      setMsg({ type: 'error', text: errText });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900">
      <Navbar />

      <main className="flex-1 w-full max-w-screen-2xl mx-auto px-6 py-6 space-y-6">
        {/* ── HEADER ──────────────────────────────────────────────────────── */}
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Auto Tyre Production
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Daily manual log for curing, grade classification, packing, and loose units
            </p>
          </div>
          <div className="text-xs font-medium text-slate-500 bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-2xs tabular-nums">
            {tyres.length} Active SKUs
          </div>
        </div>

        {/* ── SUMMARY STRIP ───────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Active Tyre SKUs', value: fNum(tyres.length), unit: 'items', tone: 'text-slate-900' },
            { label: 'Recent Curing', value: fNum(recentTotals.curing), unit: 'pcs', tone: 'text-blue-700' },
            { label: 'Recent Packing', value: fNum(recentTotals.packing), unit: 'pcs', tone: 'text-emerald-700' },
            { label: 'Recent Loose', value: fNum(recentTotals.loose), unit: 'pcs', tone: 'text-rose-600' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white border border-slate-200/90 rounded-xl px-5 py-4 shadow-2xs"
            >
              <div className="text-xs font-medium text-slate-500">{stat.label}</div>
              <div className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums ${stat.tone}`}>
                {stat.value}
                <span className="ml-1.5 text-xs font-normal text-slate-400">{stat.unit}</span>
              </div>
            </div>
          ))}
        </div>

        {/* ── STATUS MESSAGE ──────────────────────────────────────────────── */}
        {msg && (
          <div
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-sm font-medium border ${
              msg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <span>{msg.text}</span>
            <button
              type="button"
              onClick={() => setMsg(null)}
              className="text-xs font-semibold underline underline-offset-2 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ── MAIN WORKSPACE: ENTRY FORM + RECENT LOG ─────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Entry Form */}
          <section className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-6 shadow-2xs">
            <div className="pb-4 mb-5 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">Record Production</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Enter exact curing, A/B/C grades, total packing, and loose quantity
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Tyre Selector */}
              <div className="relative" ref={dropdownRef}>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Auto Tyre *
                </label>
                <button
                  type="button"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border bg-slate-50/60 hover:bg-white flex items-center justify-between transition-colors cursor-pointer ${
                    dropdownOpen
                      ? 'border-blue-600 bg-white ring-2 ring-blue-600/15'
                      : 'border-slate-200'
                  }`}
                >
                  {selectedTyre ? (
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-slate-900 truncate flex items-center gap-2">
                        {selectedTyre.sku && (
                          <span className="shrink-0 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200/70 font-mono text-[11px] font-bold">
                            {selectedTyre.sku}
                          </span>
                        )}
                        <span className="truncate">
                          {selectedTyre.tyre}{' '}
                          <span className="text-blue-600">{selectedTyre.pattern}</span>
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                        <span className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700 font-medium">
                          {selectedTyre.type}
                        </span>
                        <span className="tabular-nums">
                          Stock: <strong className="text-emerald-700">{fNum(selectedTyre.stock)} pcs</strong>
                        </span>
                      </div>
                    </div>
                  ) : (
                    <span className="text-sm text-slate-400">Select tyre...</span>
                  )}
                  <span className="ml-3 shrink-0 text-xs font-medium text-blue-600">
                    {dropdownOpen ? 'Close' : 'Change'}
                  </span>
                </button>

                {dropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
                    <div className="p-2 border-b border-slate-100 bg-slate-50">
                      <input
                        type="text"
                        placeholder="Search by code, size or pattern..."
                        value={tyreQuery}
                        onChange={(e) => setTyreQuery(e.target.value)}
                        autoFocus
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm outline-none focus:border-blue-600"
                      />
                    </div>
                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                      {filteredTyres.map((t) => {
                        const active = String(form.tyre_item) === String(t.id);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setForm({ ...form, tyre_item: t.id });
                              setDropdownOpen(false);
                              setTyreQuery('');
                            }}
                            className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 cursor-pointer ${
                              active ? 'bg-blue-50/70' : ''
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-slate-900 flex items-center gap-2">
                                {t.sku && (
                                  <span className="shrink-0 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] font-semibold">
                                    {t.sku}
                                  </span>
                                )}
                                <span className="truncate">
                                  {t.tyre} <span className="text-blue-600">{t.pattern}</span>
                                </span>
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">{t.type}</div>
                            </div>
                            <span className="shrink-0 text-xs font-medium px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 tabular-nums">
                              {fNum(t.stock)} pcs
                            </span>
                          </button>
                        );
                      })}
                      {!filteredTyres.length && (
                        <div className="p-4 text-center text-sm text-slate-400">
                          No matching tyres.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Date & Total Curing */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Date *
                  </label>
                  <input
                    type="date"
                    name="date"
                    value={form.date}
                    onChange={handleChange}
                    required
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-blue-700 mb-1.5">
                    Total Curing *
                  </label>
                  <div className="flex items-center h-10 rounded-lg border border-blue-200 bg-blue-50/30 focus-within:bg-white focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15 px-3">
                    <input
                      type="number"
                      min="0"
                      name="all_curing"
                      value={form.all_curing}
                      onChange={handleChange}
                      onFocus={(e) => e.target.select()}
                      required
                      placeholder="0"
                      className="w-full min-w-0 bg-transparent text-sm font-semibold tabular-nums text-slate-900 outline-none"
                    />
                    <span className="text-xs text-slate-400 ml-2">pcs</span>
                  </div>
                </div>
              </div>

              {/* Grades, Packing & Loose */}
              <div>
                <div className="text-xs font-medium text-slate-500 mb-2.5">
                  Grades &amp; Packing
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                  {GRADE_FIELDS.map((f) => (
                    <div key={f.name}>
                      <label
                        className={`block text-xs font-medium mb-1.5 ${
                          f.highlight ? 'text-emerald-700 font-semibold' : 'text-slate-600'
                        }`}
                      >
                        {f.label}
                      </label>
                      <div
                        className={`flex items-center h-10 rounded-lg border px-3 transition-colors focus-within:ring-2 ${
                          f.highlight
                            ? 'border-emerald-300 bg-emerald-50/30 focus-within:bg-white'
                            : 'border-slate-200 bg-slate-50/50 focus-within:bg-white'
                        } ${f.ring}`}
                      >
                        <input
                          type={f.type || 'number'}
                          min={f.type === 'text' ? undefined : '0'}
                          inputMode={f.type === 'text' ? 'decimal' : 'numeric'}
                          name={f.name}
                          value={form[f.name]}
                          onChange={handleChange}
                          onFocus={(e) => e.target.select()}
                          required={f.required}
                          placeholder={f.placeholder || '0'}
                          className={`w-full min-w-0 bg-transparent text-sm tabular-nums outline-none ${
                            f.highlight ? 'font-bold text-emerald-800' : 'text-slate-900'
                          }`}
                        />
                        <span className="text-xs text-slate-400 ml-1.5">{f.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Remark */}
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Remark / Notes
                </label>
                <input
                  type="text"
                  name="remark"
                  placeholder="Optional shift or batch note..."
                  value={form.remark}
                  onChange={handleChange}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                {loading ? 'Saving Entry...' : 'Save Production Entry'}
              </button>
            </form>
          </section>

          {/* Recent Entries Table */}
          <section className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Recent Entries</h2>
                <p className="mt-0.5 text-xs text-slate-500">Latest recorded production batches</p>
              </div>
              <input
                type="text"
                placeholder="Filter by tyre or date..."
                value={recentQuery}
                onChange={(e) => setRecentQuery(e.target.value)}
                className="w-56 h-9 px-3 rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 text-xs font-semibold text-slate-500 border-b border-slate-200/80">
                    <th className="bg-transparent px-5 py-3 text-left">Date</th>
                    <th className="bg-transparent px-4 py-3 text-left">Tyre</th>
                    <th className="bg-transparent px-4 py-3 text-right tabular-nums">Curing</th>
                    <th className="bg-transparent px-4 py-3 text-right tabular-nums">A / B / C</th>
                    <th className="bg-transparent px-4 py-3 text-right tabular-nums">Packing</th>
                    <th className="bg-transparent px-5 py-3 text-right tabular-nums">Loose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecent.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap">
                        {item.date}
                      </td>
                      <td className="px-4 py-3.5">
                        {item.tyre_item ? (
                          <div className="flex items-center gap-2 flex-wrap">
                            {item.tyre_item.sku && (
                              <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200/70">
                                {item.tyre_item.sku}
                              </span>
                            )}
                            <span className="font-medium text-slate-900">
                              {item.tyre_item.tyre}{' '}
                              <span className="text-blue-600">{item.tyre_item.pattern}</span>
                            </span>
                            <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              {item.tyre_item.type}
                            </span>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums font-medium text-slate-700">
                        {fNum(item.all_curing)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-xs text-slate-500">
                        <span className="font-semibold text-slate-800">{fNum(item.production_tyre)}</span>
                        {' / '}
                        <span className="text-amber-700">{fNum(item.second_grade)}</span>
                        {' / '}
                        <span className="text-rose-600">{fNum(item.third_grade)}</span>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold text-xs">
                          +{fNum(item.quantity)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums font-medium text-rose-600">
                        {fNum(item.lose_tyre)}
                      </td>
                    </tr>
                  ))}
                  {!filteredRecent.length && (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-400">
                        {recentQuery ? 'No entries matched your filter.' : 'No production entries recorded yet.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
