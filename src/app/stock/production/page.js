'use client';

import { useState, useEffect, useMemo } from 'react';
import Navbar from '@/components/Navbar';
import { apiGet, apiPost, apiUpload } from '@/lib/api';

const EMPTY_ENTRY = {
  all_curing: '',
  production_tyre: '0',
  second_grade: '0',
  third_grade: '0',
  total_packing: '0',
  lose_tyre: '0',
  actual_weight: '',
  remark: '',
};

const SHEET_NUMERIC_FIELDS = [
  { key: 'all_curing', label: 'Total Curing *', placeholder: '0', kind: 'curing' },
  { key: 'production_tyre', label: 'A (1st)', placeholder: '0', kind: 'gradeA' },
  { key: 'second_grade', label: 'B (2nd)', placeholder: '0', kind: 'gradeB' },
  { key: 'third_grade', label: 'C (3rd)', placeholder: '0', kind: 'gradeC' },
  { key: 'total_packing', label: 'Total Packing *', placeholder: '0', kind: 'packing' },
  { key: 'lose_tyre', label: 'Loose', placeholder: '0', kind: 'loose' },
];

const SINGLE_NUMERIC_FIELDS = [
  { name: 'production_tyre', label: 'A Grade (1st)', dot: 'bg-blue-500', inputCls: 'border-slate-200 focus:border-blue-500 text-slate-900' },
  { name: 'second_grade', label: 'B Grade (2nd)', dot: 'bg-amber-500', inputCls: 'border-slate-200 focus:border-amber-500 text-amber-800 font-semibold' },
  { name: 'third_grade', label: 'C Grade (3rd)', dot: 'bg-rose-500', inputCls: 'border-slate-200 focus:border-rose-500 text-rose-700 font-semibold' },
  { name: 'total_packing', label: 'Total Packing *', dot: 'bg-emerald-500', required: true, inputCls: 'border-emerald-300 bg-emerald-50/40 focus:border-emerald-600 text-emerald-800 font-bold' },
  { name: 'lose_tyre', label: 'Loose', dot: 'bg-slate-400', inputCls: 'border-slate-200 focus:border-rose-500 text-rose-700 font-semibold' },
];

const fNum = (n) => Number(n || 0).toLocaleString('en-IN');

export default function AutoTyreProduction() {
  const today = new Date().toISOString().split('T')[0];

  const [tyres, setTyres] = useState([]);
  const [recent, setRecent] = useState([]);
  const [msg, setMsg] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeViewMode, setActiveViewMode] = useState('single'); // 'single' | 'sheet' | 'excel'

  // Single Entry State
  const [form, setForm] = useState({ tyre_item: '', date: today, ...EMPTY_ENTRY });
  const [tyreSearchQuery, setTyreSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Sheet Entry State
  const [sheetDate, setSheetDate] = useState(today);
  const [sheetSearchQuery, setSheetSearchQuery] = useState('');
  const [sheetEntries, setSheetEntries] = useState({});
  const [savingSheet, setSavingSheet] = useState(false);

  // Excel Import State
  const [excelFile, setExcelFile] = useState(null);
  const [clearExisting, setClearExisting] = useState(true);
  const [importDate, setImportDate] = useState('');
  const [uploading, setUploading] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const buildBlankSheet = (list) => {
    const map = {};
    list.forEach((t) => {
      map[t.id] = { ...EMPTY_ENTRY };
    });
    return map;
  };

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

  useEffect(() => {
    if (tyres.length > 0 && Object.keys(sheetEntries).length === 0) {
      setSheetEntries(buildBlankSheet(tyres));
    }
  }, [tyres]);

  const filteredTyresForDropdown = useMemo(() => {
    const q = tyreSearchQuery.trim().toLowerCase();
    if (!q) return tyres;
    return tyres.filter((t) =>
      `${t.tyre || ''} ${t.pattern || ''} ${t.type || ''}`.toLowerCase().includes(q)
    );
  }, [tyres, tyreSearchQuery]);

  const selectedTyreObject = useMemo(
    () => tyres.find((t) => String(t.id) === String(form.tyre_item)),
    [tyres, form.tyre_item]
  );

  const filteredTyresForSheet = useMemo(() => {
    const q = sheetSearchQuery.trim().toLowerCase();
    if (!q) return tyres;
    return tyres.filter((t) =>
      `${t.tyre || ''} ${t.pattern || ''} ${t.type || ''}`.toLowerCase().includes(q)
    );
  }, [tyres, sheetSearchQuery]);

  const sheetStats = useMemo(() => {
    const stats = {
      totalCuring: 0,
      totalA: 0,
      totalB: 0,
      totalC: 0,
      totalLoose: 0,
      totalPacking: 0,
      filledCount: 0,
    };

    Object.values(sheetEntries).forEach((row) => {
      const curing = parseInt(row.all_curing || 0, 10);
      const packing = parseInt(row.total_packing || 0, 10);
      if (curing > 0 || packing > 0) {
        stats.filledCount += 1;
        stats.totalCuring += curing;
        stats.totalA += parseInt(row.production_tyre || 0, 10);
        stats.totalB += parseInt(row.second_grade || 0, 10);
        stats.totalC += parseInt(row.third_grade || 0, 10);
        stats.totalLoose += parseInt(row.lose_tyre || 0, 10);
        stats.totalPacking += packing;
      }
    });

    return stats;
  }, [sheetEntries]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSheetFieldChange = (tyreId, field, value) => {
    setSheetEntries((prev) => ({
      ...prev,
      [tyreId]: { ...(prev[tyreId] || EMPTY_ENTRY), [field]: value },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.tyre_item) {
      setMsg({ type: 'error', text: 'Please select a tyre first.' });
      return;
    }
    setMsg(null);
    setLoading(true);
    const res = await apiPost('/stock/production/', form);
    setLoading(false);

    if (res?.ok) {
      setMsg({ type: 'success', text: 'Auto Tyre production entry saved successfully.' });
      setForm((prev) => ({ ...prev, ...EMPTY_ENTRY, date: prev.date }));
      fetchTyres();
      fetchRecent();
    } else {
      const errText =
        res?.data?.error ||
        (typeof res?.data === 'object' ? JSON.stringify(res.data) : 'Failed to save entry.');
      setMsg({ type: 'error', text: errText });
    }
  };

  const handleSaveSheet = async () => {
    const entriesToSave = [];
    Object.entries(sheetEntries).forEach(([tyreId, row]) => {
      const curing = parseInt(row.all_curing || 0, 10);
      const packing = parseInt(row.total_packing || 0, 10);
      if (curing > 0 || packing > 0) {
        entriesToSave.push({
          tyre_item: Number(tyreId),
          date: sheetDate,
          all_curing: curing,
          production_tyre: parseInt(row.production_tyre || 0, 10),
          second_grade: parseInt(row.second_grade || 0, 10),
          third_grade: parseInt(row.third_grade || 0, 10),
          total_packing: packing,
          lose_tyre: parseInt(row.lose_tyre || 0, 10),
          actual_weight: row.actual_weight || null,
          remark: row.remark || '',
        });
      }
    });

    if (entriesToSave.length === 0) {
      setMsg({ type: 'error', text: 'Enter Total Curing or Total Packing (> 0) for at least one tyre.' });
      return;
    }

    setSavingSheet(true);
    setMsg(null);
    const res = await apiPost('/stock/production/bulk-sheet/', {
      date: sheetDate,
      entries: entriesToSave,
    });
    setSavingSheet(false);

    if (res?.ok) {
      setMsg({
        type: 'success',
        text: `${res.data.message} — Total Curing: ${fNum(res.data.total_curing)} pcs, Total Packing: +${fNum(res.data.total_packing)} pcs.`,
      });
      setSheetEntries(buildBlankSheet(tyres));
      fetchTyres();
      fetchRecent();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const errText =
        res?.data?.error ||
        (res?.data ? JSON.stringify(res.data) : 'Failed to save production sheet.');
      setMsg({ type: 'error', text: errText });
    }
  };

  const handleExcelImport = async (e) => {
    e.preventDefault();
    if (!excelFile) {
      setMsg({ type: 'error', text: 'Please select an Excel file first.' });
      return;
    }

    setUploading(true);
    setMsg(null);
    setImportResult(null);

    try {
      const body = new FormData();
      body.append('file', excelFile);
      body.append('clear_existing', clearExisting ? 'true' : 'false');
      if (importDate) body.append('import_date', importDate);

      const res = await apiUpload('/stock/import-excel/', body);
      setUploading(false);

      if (res?.ok) {
        setMsg({ type: 'success', text: res.data.message || 'Excel imported successfully.' });
        setImportResult(res.data);
        setExcelFile(null);
        const fileInput = document.getElementById('autoTyreExcelInput');
        if (fileInput) fileInput.value = '';
        fetchTyres();
        fetchRecent();
      } else {
        setMsg({
          type: 'error',
          text: res?.data?.error || res?.data?.detail || 'Failed to import Excel file.',
        });
      }
    } catch {
      setUploading(false);
      setMsg({ type: 'error', text: 'Network error while uploading file.' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/80 flex flex-col font-sans text-slate-900">
      <Navbar />

      <main className={activeViewMode === 'sheet' ? 'flex-1 w-full px-6 py-5' : 'flex-1 w-full max-w-screen-2xl mx-auto px-6 py-6'}>
        {/* ── HEADER & SEGMENTED MODE SWITCHER ──────────────────────────────── */}
        <div className="flex items-center justify-between gap-4 flex-wrap mb-6">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                Auto Tyre Production
              </h1>
              <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80">
                Manual Entry
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Record Total Curing, Grades A/B/C, Total Packing, and Loose counts
            </p>
          </div>

          <div className="inline-flex items-center bg-slate-200/70 p-1 rounded-xl border border-slate-200">
            {[
              { id: 'single', label: 'Single Entry' },
              { id: 'sheet', label: 'Sheet Entry' },
              { id: 'excel', label: 'Excel Import' },
            ].map((tab) => {
              const active = activeViewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveViewMode(tab.id)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── ALERT BANNER ───────────────────────────────────────────────────── */}
        {msg && (
          <div
            className={`mb-5 flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-sm font-medium border ${
              msg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  msg.type === 'success' ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              <span>{msg.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setMsg(null)}
              className="text-xs font-semibold opacity-75 hover:opacity-100 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ── VIEW 1: BULK SHEET ENTRY ───────────────────────────────────────── */}
        {activeViewMode === 'sheet' && (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
            {/* Sheet Controls & Live Totals */}
            <div className="px-6 py-5 border-b border-slate-200 bg-white">
              <div className="flex items-end justify-between gap-4 flex-wrap mb-5">
                <div className="flex items-end gap-4 flex-wrap">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                      Production Date
                    </label>
                    <input
                      type="date"
                      value={sheetDate}
                      onChange={(e) => setSheetDate(e.target.value)}
                      className="bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                      Filter Tyres
                    </label>
                    <input
                      type="text"
                      placeholder="Search size or pattern..."
                      value={sheetSearchQuery}
                      onChange={(e) => setSheetSearchQuery(e.target.value)}
                      className="w-64 bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSaveSheet}
                  disabled={savingSheet}
                  className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  {savingSheet ? 'Saving Sheet...' : `Save Sheet (${sheetStats.filledCount} Rows)`}
                </button>
              </div>

              {/* 5-card KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Total Curing', val: `${fNum(sheetStats.totalCuring)} pcs`, cls: 'text-blue-700', border: 'border-l-blue-500' },
                  { label: 'A Grade (1st)', val: `${fNum(sheetStats.totalA)} pcs`, cls: 'text-slate-800', border: 'border-l-slate-400' },
                  { label: 'Total Packing', val: `+${fNum(sheetStats.totalPacking)} pcs`, cls: 'text-emerald-700', border: 'border-l-emerald-500' },
                  { label: 'B / C / Loose', val: `${fNum(sheetStats.totalB)} / ${fNum(sheetStats.totalC)} / ${fNum(sheetStats.totalLoose)}`, cls: 'text-amber-700', border: 'border-l-amber-500' },
                  { label: 'Active Rows', val: `${sheetStats.filledCount} / ${tyres.length}`, cls: 'text-slate-800', border: 'border-l-violet-500' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className={`bg-slate-50/70 border border-slate-200/80 border-l-4 ${stat.border} rounded-xl px-4 py-3`}
                  >
                    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{stat.label}</div>
                    <div className={`mt-1 text-lg font-bold tabular-nums ${stat.cls}`}>{stat.val}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Spreadsheet Table */}
            <div className="overflow-x-auto max-h-[calc(100vh-340px)]">
              <table className="w-full text-sm border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 text-slate-600 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide">
                  <tr>
                    <th className="px-4 py-3 text-left w-10">#</th>
                    <th className="px-4 py-3 text-left min-w-52">Auto Tyre Item</th>
                    {SHEET_NUMERIC_FIELDS.map((col) => (
                      <th
                        key={col.key}
                        className={`px-2.5 py-3 text-center w-28 ${
                          col.kind === 'curing'
                            ? 'bg-blue-50/80 text-blue-800'
                            : col.kind === 'packing'
                            ? 'bg-emerald-50/80 text-emerald-800'
                            : ''
                        }`}
                      >
                        {col.label}
                      </th>
                    ))}
                    <th className="px-2.5 py-3 text-center w-24">Weight (kg)</th>
                    <th className="px-4 py-3 text-left min-w-40">Remark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTyresForSheet.map((t, idx) => {
                    const row = sheetEntries[t.id] || EMPTY_ENTRY;
                    const isFilled =
                      parseInt(row.all_curing || 0, 10) > 0 ||
                      parseInt(row.total_packing || 0, 10) > 0;

                    return (
                      <tr
                        key={t.id}
                        className={`transition-colors ${
                          isFilled ? 'bg-blue-50/30' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="px-4 py-2.5 text-xs text-slate-400 tabular-nums">{idx + 1}</td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">
                            {t.tyre} <span className="text-blue-600">{t.pattern}</span>
                          </div>
                          <span
                            className={`inline-block mt-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                              t.type === 'TL'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200/60'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                            }`}
                          >
                            {t.type}
                          </span>
                        </td>

                        {SHEET_NUMERIC_FIELDS.map((col) => {
                          const val = row[col.key] ?? '';
                          const isPacking = col.kind === 'packing';
                          const isCuring = col.kind === 'curing';
                          return (
                            <td key={col.key} className="px-2 py-2">
                              <input
                                type="number"
                                placeholder={col.placeholder}
                                value={val}
                                onChange={(e) => handleSheetFieldChange(t.id, col.key, e.target.value)}
                                className={`w-full px-2.5 py-1.5 rounded-lg text-center tabular-nums text-sm outline-none bg-white border transition-colors ${
                                  isCuring
                                    ? isFilled
                                      ? 'border-blue-500 font-bold text-blue-900 ring-2 ring-blue-500/10'
                                      : 'border-blue-200 focus:border-blue-500 text-slate-900 font-semibold'
                                    : isPacking
                                    ? parseInt(val || 0, 10) > 0
                                      ? 'border-emerald-500 bg-emerald-50/40 font-bold text-emerald-800'
                                      : 'border-emerald-200 focus:border-emerald-500 text-emerald-700 font-semibold'
                                    : col.kind === 'gradeB'
                                    ? 'border-slate-200 focus:border-amber-500 text-amber-700 font-semibold'
                                    : col.kind === 'gradeC' || col.kind === 'loose'
                                    ? 'border-slate-200 focus:border-rose-500 text-rose-700 font-semibold'
                                    : 'border-slate-200 focus:border-blue-500 text-slate-900'
                                }`}
                              />
                            </td>
                          );
                        })}

                        <td className="px-2 py-2">
                          <input
                            type="text"
                            placeholder="kg"
                            value={row.actual_weight || ''}
                            onChange={(e) => handleSheetFieldChange(t.id, 'actual_weight', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg text-center tabular-nums text-sm bg-white border border-slate-200 outline-none focus:border-blue-500"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            placeholder="Notes..."
                            value={row.remark || ''}
                            onChange={(e) => handleSheetFieldChange(t.id, 'remark', e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg text-sm bg-white border border-slate-200 outline-none focus:border-blue-500"
                          />
                        </td>
                      </tr>
                    );
                  })}

                  {!filteredTyresForSheet.length && (
                    <tr>
                      <td colSpan={10} className="px-6 py-10 text-center text-sm text-slate-500">
                        No tyres matched &ldquo;{sheetSearchQuery}&rdquo;.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Action Bar */}
            <div className="bg-slate-50/80 border-t border-slate-200 px-6 py-3.5 flex items-center justify-between gap-4 flex-wrap">
              <div className="text-sm text-slate-600 tabular-nums">
                Showing <span className="font-semibold text-slate-900">{filteredTyresForSheet.length}</span> tyres · Filled:{' '}
                <span className="font-semibold text-blue-700">{sheetStats.filledCount}</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (confirm('Clear all entered rows in the sheet?')) {
                      setSheetEntries(buildBlankSheet(tyres));
                    }
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Clear Sheet
                </button>
                <button
                  type="button"
                  onClick={handleSaveSheet}
                  disabled={savingSheet}
                  className="px-6 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold shadow-xs cursor-pointer"
                >
                  {savingSheet ? 'Saving...' : `Save Sheet (${sheetStats.filledCount})`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── VIEW 2: EXCEL IMPORT ───────────────────────────────────────────── */}
        {activeViewMode === 'excel' && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs max-w-2xl">
            <h2 className="text-base font-bold text-slate-900">Bulk Excel Import</h2>
            <p className="mt-1 text-sm text-slate-500 mb-5">
              Upload Auto Production Excel file (.xlsx or .xls) to import entries in bulk.
            </p>

            <form onSubmit={handleExcelImport} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
                  Spreadsheet File *
                </label>
                <label className="flex flex-col items-center justify-center w-full px-4 py-6 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/70 hover:bg-slate-50 cursor-pointer transition-colors">
                  <span className="text-sm font-semibold text-slate-700">
                    {excelFile ? excelFile.name : 'Click to choose .xlsx or .xls file'}
                  </span>
                  <span className="mt-1 text-xs text-slate-400">
                    {excelFile ? `${(excelFile.size / 1024).toFixed(1)} KB` : 'Standard Radhu Auto Tyre production format'}
                  </span>
                  <input
                    id="autoTyreExcelInput"
                    type="file"
                    accept=".xlsx, .xls"
                    onChange={(e) => setExcelFile(e.target.files[0])}
                    required
                    className="hidden"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
                    Entry Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={importDate}
                    onChange={(e) => setImportDate(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-lg bg-white text-sm text-slate-900 outline-none focus:border-blue-500"
                  />
                </div>
                <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer pb-2">
                  <input
                    type="checkbox"
                    checked={clearExisting}
                    onChange={(e) => setClearExisting(e.target.checked)}
                    className="w-4 h-4 accent-blue-600 rounded"
                  />
                  Reset old production entries
                </label>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={uploading || !excelFile}
                  className="px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold shadow-xs cursor-pointer"
                >
                  {uploading ? 'Importing...' : 'Import Data'}
                </button>
              </div>
            </form>

            {importResult && (
              <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-3 gap-4">
                {[
                  { label: 'Entries Imported', val: fNum(importResult.created_entries), cls: 'text-slate-900' },
                  { label: 'Total Curing', val: fNum(importResult.total_curing), cls: 'text-blue-700' },
                  { label: 'Total Packing', val: fNum(importResult.total_packing), cls: 'text-emerald-700' },
                ].map((r) => (
                  <div key={r.label} className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-center">
                    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{r.label}</div>
                    <div className={`mt-1 text-xl font-bold tabular-nums ${r.cls}`}>{r.val}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── VIEW 3: SINGLE ENTRY + RECENT LOG ──────────────────────────────── */}
        {activeViewMode === 'single' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Form Card */}
            <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs">
              <div className="flex items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-slate-900">New Production Entry</h2>
                  <p className="text-xs text-slate-500 mt-0.5">All 6 fields are entered manually</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveViewMode('sheet')}
                  className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200/80 px-3 py-1.5 rounded-lg hover:bg-blue-100/70 transition-colors cursor-pointer"
                >
                  Switch to Sheet
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Searchable Tyre Combobox */}
                <div className="relative">
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
                    Auto Tyre *
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border bg-slate-50/50 hover:bg-white flex items-center justify-between transition-colors cursor-pointer ${
                      isDropdownOpen ? 'border-blue-500 bg-white ring-2 ring-blue-500/10' : 'border-slate-200'
                    }`}
                  >
                    {selectedTyreObject ? (
                      <div>
                        <div className="font-semibold text-sm text-slate-900">
                          {selectedTyreObject.tyre}{' '}
                          <span className="text-blue-600">{selectedTyreObject.pattern}</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                          <span className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700 font-medium">
                            {selectedTyreObject.type}
                          </span>
                          <span>
                            Stock:{' '}
                            <span className="font-semibold text-emerald-700 tabular-nums">
                              {fNum(selectedTyreObject.stock)} pcs
                            </span>
                          </span>
                        </div>
                      </div>
                    ) : (
                      <span className="text-sm text-slate-400">Select tyre...</span>
                    )}
                    <span className="text-xs font-semibold text-blue-600">{isDropdownOpen ? 'Close' : 'Select'}</span>
                  </button>

                  {isDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
                      <div className="p-2.5 border-b border-slate-100 bg-slate-50">
                        <input
                          type="text"
                          placeholder="Search size, pattern..."
                          value={tyreSearchQuery}
                          onChange={(e) => setTyreSearchQuery(e.target.value)}
                          autoFocus
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm outline-none focus:border-blue-500"
                        />
                      </div>
                      <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                        {filteredTyresForDropdown.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setForm({ ...form, tyre_item: t.id });
                              setIsDropdownOpen(false);
                              setTyreSearchQuery('');
                            }}
                            className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between hover:bg-slate-50 cursor-pointer ${
                              String(form.tyre_item) === String(t.id) ? 'bg-blue-50/70' : ''
                            }`}
                          >
                            <div>
                              <div className="text-sm font-semibold text-slate-900">
                                {t.tyre} <span className="text-blue-600">{t.pattern}</span>
                              </div>
                              <div className="text-xs text-slate-500">{t.type}</div>
                            </div>
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 tabular-nums">
                              {fNum(t.stock)} pcs
                            </span>
                          </button>
                        ))}
                        {!filteredTyresForDropdown.length && (
                          <div className="p-4 text-center text-sm text-slate-500">
                            No matching tyres.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Date & Total Curing */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
                      Date *
                    </label>
                    <input
                      type="date"
                      name="date"
                      value={form.date}
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-blue-700 uppercase tracking-wide mb-1.5">
                      Total Curing *
                    </label>
                    <input
                      type="number"
                      name="all_curing"
                      value={form.all_curing}
                      onChange={handleChange}
                      required
                      placeholder="0"
                      className="w-full px-3 py-2 border border-blue-200 bg-blue-50/30 rounded-lg text-sm font-bold tabular-nums text-blue-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                    />
                  </div>
                </div>

                {/* Grades, Total Packing, Loose & Weight */}
                <div className="pt-1">
                  <div className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2.5">
                    Grading &amp; Packing Breakdown
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {SINGLE_NUMERIC_FIELDS.map((f) => (
                      <div key={f.name}>
                        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${f.dot}`} />
                          <span>{f.label}</span>
                        </label>
                        <input
                          type="number"
                          name={f.name}
                          value={form[f.name]}
                          onChange={handleChange}
                          required={f.required}
                          className={`w-full px-3 py-2 rounded-lg text-sm tabular-nums border outline-none transition-colors ${f.inputCls}`}
                        />
                      </div>
                    ))}
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Weight (kg)
                      </label>
                      <input
                        type="text"
                        name="actual_weight"
                        placeholder="e.g. 7.5"
                        value={form.actual_weight}
                        onChange={handleChange}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm tabular-nums text-slate-900 outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Remark / Notes
                  </label>
                  <input
                    type="text"
                    name="remark"
                    placeholder="Shift or batch notes..."
                    value={form.remark}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-900 outline-none focus:border-blue-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  {loading ? 'Saving Entry...' : 'Save Production Entry'}
                </button>
              </form>
            </div>

            {/* Recent Entries Table */}
            <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Recent Production Entries</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Latest recorded Auto Tyre batches</p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                  {recent.length} entries
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 text-xs font-semibold text-slate-500 uppercase tracking-wide border-b border-slate-200/80">
                      <th className="px-5 py-3 text-left">Date</th>
                      <th className="px-4 py-3 text-left">Tyre</th>
                      <th className="px-4 py-3 text-right tabular-nums">Curing</th>
                      <th className="px-4 py-3 text-right tabular-nums">A / B / C</th>
                      <th className="px-4 py-3 text-right tabular-nums">Packing</th>
                      <th className="px-5 py-3 text-right tabular-nums">Loose</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recent.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3 text-slate-500 tabular-nums whitespace-nowrap text-xs font-medium">
                          {item.date}
                        </td>
                        <td className="px-4 py-3">
                          {item.tyre_item ? (
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900">
                                {item.tyre_item.tyre}{' '}
                                <span className="text-blue-600">{item.tyre_item.pattern}</span>
                              </span>
                              <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                {item.tyre_item.type}
                              </span>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-700">
                          {fNum(item.all_curing)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">{fNum(item.production_tyre)}</span>
                          {' / '}
                          <span className="text-amber-700">{fNum(item.second_grade)}</span>
                          {' / '}
                          <span className="text-rose-600">{fNum(item.third_grade)}</span>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold text-xs">
                            +{fNum(item.quantity)}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums font-medium text-rose-600">
                          {fNum(item.lose_tyre)}
                        </td>
                      </tr>
                    ))}
                    {!recent.length && (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-400">
                          No recent production entries found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
