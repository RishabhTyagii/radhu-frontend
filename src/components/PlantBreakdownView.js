'use client';

import { useState, useMemo } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { exportStyledExcel } from '@/lib/exportExcel';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

const DIV_META = {
  cycle_tyre: {
    key: 'cycle_tyre',
    title: 'Division 01 — Cycle Tyre Breakdown',
    badge: 'CYCLE TYRE',
    accent: '#2563eb',
    bgTint: '#eff6ff',
    columns: [
      { key: 'curing', label: 'Curing Pcs', type: 'int', bold: true, color: '#1e40af' },
      { key: 'packing', label: 'Packing Pcs', type: 'int' },
      { key: 'first_grade', label: '1st Grade', type: 'int', color: '#047857' },
      { key: 'second_grade', label: '2nd Grade', type: 'int', color: '#b45309' },
      { key: 'rejected', label: 'Rejected', type: 'int', color: '#b91c1c' },
      { key: 'first_grade_pct', label: '1st Grade %', type: 'pct', bold: true, color: '#059669' },
      { key: 'mix_kg', label: 'Mix Comp (Kg)', type: 'kg', bold: true, color: '#0369a1' },
      { key: 'theo_comp', label: 'Theo Comp (Kg)', type: 'kg' },
      { key: 'wt_actual', label: 'Actual Wt (Kg)', type: 'kg', bold: true, color: '#6d28d9' },
      { key: 'wt_theo', label: 'Theo Wt (Kg)', type: 'kg' },
      { key: 'wt_diff', label: 'Wt Diff (Kg)', type: 'diff' },
      { key: 'wastage_kg', label: 'Waste (Kg)', type: 'kg', color: '#b91c1c' },
      { key: 'wastage_pct', label: 'Waste %', type: 'pct', bold: true, color: '#b91c1c' },
    ],
  },
  auto_tyre: {
    key: 'auto_tyre',
    title: 'Division 02 — Auto Tyre Breakdown',
    badge: 'AUTO TYRE',
    accent: '#ea580c',
    bgTint: '#fff7ed',
    columns: [
      { key: 'curing', label: 'Curing Pcs', type: 'int', bold: true, color: '#c2410c' },
      { key: 'first_grade', label: '1st Grade', type: 'int', color: '#047857' },
      { key: 'second_grade', label: '2nd Grade', type: 'int', color: '#b45309' },
      { key: 'third_grade', label: '3rd Grade', type: 'int', color: '#b91c1c' },
      { key: 'lose', label: 'Lose', type: 'int', color: '#64748b' },
      { key: 'first_grade_pct', label: '1st Grade %', type: 'pct', bold: true, color: '#059669' },
      { key: 'mix_kg', label: 'Mix Comp (Kg)', type: 'kg', bold: true, color: '#0369a1' },
      { key: 'theo_comp', label: 'Theo Comp (Kg)', type: 'kg' },
      { key: 'wt_actual', label: 'Actual Wt (Kg)', type: 'kg', bold: true, color: '#6d28d9' },
      { key: 'wt_theo', label: 'Theo Wt (Kg)', type: 'kg' },
      { key: 'wt_diff', label: 'Wt Diff (Kg)', type: 'diff' },
      { key: 'wastage_kg', label: 'Waste (Kg)', type: 'kg', color: '#b91c1c' },
      { key: 'wastage_pct', label: 'Waste %', type: 'pct', bold: true, color: '#b91c1c' },
    ],
  },
  cycle_tube: {
    key: 'cycle_tube',
    title: 'Division 03 — Cycle Tube Breakdown',
    badge: 'CYCLE TUBE',
    accent: '#059669',
    bgTint: '#ecfdf5',
    columns: [
      { key: 'curing', label: 'Curing Pcs', type: 'int', bold: true, color: '#047857' },
      { key: 'first_grade', label: '1st (JT/MLD)', type: 'int', bold: true, color: '#047857' },
      { key: 'second_grade', label: '2nd (FT)', type: 'int', color: '#b45309' },
      { key: 'third_grade', label: '3rd (CROWN)', type: 'int', color: '#b91c1c' },
      { key: 'first_grade_pct', label: '1st Grade %', type: 'pct', bold: true, color: '#059669' },
      { key: 'mix_kg', label: 'Mix Comp (Kg)', type: 'kg', bold: true, color: '#0369a1' },
      { key: 'theo_comp', label: 'Theo Comp (Kg)', type: 'kg' },
      { key: 'wt_actual', label: 'Actual Wt (Kg)', type: 'kg', bold: true, color: '#6d28d9' },
      { key: 'wt_theo', label: 'Theo Wt (Kg)', type: 'kg' },
      { key: 'wt_diff', label: 'Wt Diff (Kg)', type: 'diff' },
      { key: 'wastage_kg', label: 'Waste (Kg)', type: 'kg', color: '#b91c1c' },
      { key: 'wastage_pct', label: 'Waste %', type: 'pct', bold: true, color: '#b91c1c' },
    ],
  },
};

function fmtVal(val, type) {
  const n = Number(val || 0);
  if (type === 'int') return n.toLocaleString();
  if (type === 'pct') return `${n.toFixed(2)}%`;
  if (type === 'diff') return `${n >= 0 ? '+' : ''}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function PeriodLabelCell({ row, granularity, selectedMonth, onSelectMonth }) {
  if (granularity === 'daily') {
    const isSun = row.day === 'Sun';
    return (
      <td style={{ padding: '8px 12px', fontWeight: 700, color: isSun ? '#dc2626' : '#0f172a', whiteSpace: 'nowrap' }}>
        {row.date} <span style={{ color: isSun ? '#dc2626' : '#64748b', fontSize: '0.72rem' }}>({row.day})</span>
      </td>
    );
  }
  if (granularity === 'weekly') {
    return (
      <td style={{ padding: '8px 12px', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
        <div>{row.label}</div>
        <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 600 }}>
          {row.active_days}/{row.days_count} active days
        </div>
      </td>
    );
  }
  const isCurrent = row.month === selectedMonth;
  return (
    <td style={{ padding: '8px 12px', fontWeight: 800, color: isCurrent ? '#1d4ed8' : '#0f172a', whiteSpace: 'nowrap' }}>
      <button
        type="button"
        onClick={() => onSelectMonth && onSelectMonth(row.month)}
        title="Click to inspect Daily & Weekly breakdown for this month"
        style={{
          background: isCurrent ? '#eff6ff' : 'transparent',
          border: isCurrent ? '1px solid #bfdbfe' : '1px solid transparent',
          borderRadius: '4px',
          padding: '2px 7px',
          cursor: onSelectMonth ? 'pointer' : 'default',
          color: isCurrent ? '#1d4ed8' : '#0f172a',
          fontWeight: 800,
          fontSize: '0.78rem',
        }}
      >
        {row.label} {isCurrent ? '• ACTIVE' : ''}
      </button>
      <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 600, paddingLeft: '7px' }}>
        {row.active_days} op days
      </div>
    </td>
  );
}

function DivisionBreakdownTable({ divKey, rows, totals, granularity, selectedMonth, onSelectMonth }) {
  const meta = DIV_META[divKey];
  return (
    <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)', overflow: 'hidden', marginBottom: '20px' }}>
      <div style={{ padding: '13px 18px', borderBottom: '1px solid #f1f5f9', background: '#fafafa', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', borderLeft: `4px solid ${meta.accent}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: meta.accent, background: meta.bgTint, padding: '2px 8px', borderRadius: '4px' }}>
            {meta.badge}
          </span>
          <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>{meta.title}</h4>
        </div>
        <div style={{ display: 'flex', gap: '14px', fontSize: '0.75rem', color: '#475569', flexWrap: 'wrap' }}>
          <span>Total Curing: <strong style={{ color: meta.accent }}>{fmtVal(totals?.[divKey]?.curing, 'int')} pcs</strong></span>
          <span>1st Grade: <strong style={{ color: '#059669' }}>{fmtVal(totals?.[divKey]?.first_grade_pct, 'pct')}</strong></span>
          <span>Mix: <strong style={{ color: '#0369a1' }}>{fmtVal(totals?.[divKey]?.mix_kg, 'kg')} kg</strong></span>
          <span>Actual Wt: <strong style={{ color: '#6d28d9' }}>{fmtVal(totals?.[divKey]?.wt_actual, 'kg')} kg</strong></span>
          <span>Waste: <strong style={{ color: '#b91c1c' }}>{fmtVal(totals?.[divKey]?.wastage_pct, 'pct')}</strong></span>
        </div>
      </div>

      <div style={{ overflowX: 'auto', maxHeight: granularity === 'daily' ? '380px' : 'none' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
          <thead style={{ position: 'sticky', top: 0, background: '#f8fafc', zIndex: 4 }}>
            <tr style={{ borderBottom: '2px solid #cbd5e1', color: '#475569', fontSize: '0.69rem', letterSpacing: '0.03em' }}>
              <th style={{ padding: '9px 12px', textAlign: 'left', fontWeight: 800 }}>
                {granularity === 'daily' ? 'DATE' : granularity === 'weekly' ? 'WEEK' : 'MONTH'}
              </th>
              {meta.columns.map((c) => (
                <th key={c.key} style={{ padding: '9px 10px', textAlign: 'right', fontWeight: 800, color: c.color || '#475569' }}>
                  {c.label.toUpperCase()}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => {
              const d = r[divKey] || {};
              return (
                <tr key={r.date || r.month || r.week_no} style={{ borderBottom: '1px solid #f1f5f9', background: idx % 2 === 0 ? '#ffffff' : '#fafafa' }}>
                  <PeriodLabelCell row={r} granularity={granularity} selectedMonth={selectedMonth} onSelectMonth={onSelectMonth} />
                  {meta.columns.map((c) => {
                    const raw = d[c.key] || 0;
                    const diffColor = c.type === 'diff' ? (Number(raw) >= 0 ? '#059669' : '#dc2626') : c.color;
                    return (
                      <td
                        key={c.key}
                        style={{
                          padding: '8px 10px',
                          textAlign: 'right',
                          fontWeight: c.bold ? 800 : 600,
                          color: raw === 0 && c.type !== 'diff' ? '#94a3b8' : (diffColor || '#1e293b'),
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {fmtVal(raw, c.type)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={meta.columns.length + 1} style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontWeight: 600 }}>
                  No production records in this period.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr style={{ background: '#0f172a', color: '#ffffff', fontWeight: 800 }}>
              <td style={{ padding: '10px 12px', color: '#38bdf8' }}>TOTAL / AVG</td>
              {meta.columns.map((c) => {
                const raw = totals?.[divKey]?.[c.key] || 0;
                let tc = '#ffffff';
                if (c.key === 'first_grade_pct' || c.key === 'first_grade') tc = '#34d399';
                else if (c.key === 'mix_kg') tc = '#38bdf8';
                else if (c.key === 'wt_actual') tc = '#c4b5fd';
                else if (c.key === 'wastage_kg' || c.key === 'wastage_pct') tc = '#fca5a5';
                else if (c.type === 'diff') tc = Number(raw) >= 0 ? '#34d399' : '#fca5a5';
                return (
                  <td key={c.key} style={{ padding: '10px 10px', textAlign: 'right', color: tc, fontVariantNumeric: 'tabular-nums' }}>
                    {fmtVal(raw, c.type)}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

export default function PlantBreakdownView({ breakdownData, loading, month, onMonthChange }) {
  const [granularity, setGranularity] = useState('weekly'); // 'daily' | 'weekly' | 'monthly'
  const [itemScope, setItemScope] = useState('all_and_each'); // 'all_and_each' | 'all_only' | 'cycle_tyre' | 'auto_tyre' | 'cycle_tube'
  const [activeDaysOnly, setActiveDaysOnly] = useState(true);

  const selectedSummary = breakdownData?.selected_summary || {};

  const { activeRows, activeTotals } = useMemo(() => {
    if (!breakdownData) return { activeRows: [], activeTotals: {} };
    if (granularity === 'daily') {
      const base = breakdownData.daily || [];
      return {
        activeRows: activeDaysOnly ? base.filter((d) => d.is_active) : base,
        activeTotals: breakdownData.daily_totals || {},
      };
    }
    if (granularity === 'weekly') {
      return {
        activeRows: breakdownData.weekly || [],
        activeTotals: breakdownData.weekly_totals || {},
      };
    }
    return {
      activeRows: breakdownData.monthly || [],
      activeTotals: breakdownData.monthly_totals || {},
    };
  }, [breakdownData, granularity, activeDaysOnly]);

  const chartData = useMemo(() => {
    if (!activeRows.length) return null;
    const labels = activeRows.map((r) =>
      granularity === 'daily' ? r.date.slice(8, 10) : granularity === 'weekly' ? `W${r.week_no}` : r.label
    );
    const datasets = [];
    if (itemScope === 'all_and_each' || itemScope === 'all_only' || itemScope === 'cycle_tyre') {
      datasets.push({
        label: 'Cycle Tyre (Pcs)',
        data: activeRows.map((r) => r.cycle_tyre?.curing || 0),
        backgroundColor: '#2563eb',
        borderRadius: 4,
      });
    }
    if (itemScope === 'all_and_each' || itemScope === 'all_only' || itemScope === 'auto_tyre') {
      datasets.push({
        label: 'Auto Tyre (Pcs)',
        data: activeRows.map((r) => r.auto_tyre?.curing || 0),
        backgroundColor: '#ea580c',
        borderRadius: 4,
      });
    }
    if (itemScope === 'all_and_each' || itemScope === 'all_only' || itemScope === 'cycle_tube') {
      datasets.push({
        label: 'Cycle Tube (Pcs)',
        data: activeRows.map((r) => r.cycle_tube?.curing || 0),
        backgroundColor: '#059669',
        borderRadius: 4,
      });
    }
    return { labels, datasets };
  }, [activeRows, granularity, itemScope]);

  const handleExportExcel = async () => {
    if (!activeRows.length) return;
    const scopeKey = itemScope === 'cycle_tyre' || itemScope === 'auto_tyre' || itemScope === 'cycle_tube' ? itemScope : 'factory_all';
    const periodHdr = granularity === 'daily' ? 'Date' : granularity === 'weekly' ? 'Week' : 'Month';

    let columns;
    let dataRows;
    let totalsObj;

    if (scopeKey === 'factory_all') {
      columns = [
        { header: periodHdr, key: 'period', align: 'left', width: 22 },
        { header: 'CT Curing', key: 'ct_cur', isInt: true, align: 'right', width: 13 },
        { header: 'CT 1st %', key: 'ct_1st_pct', isFloat: true, align: 'right', width: 11 },
        { header: 'AT Curing', key: 'at_cur', isInt: true, align: 'right', width: 13 },
        { header: 'AT 1st %', key: 'at_1st_pct', isFloat: true, align: 'right', width: 11 },
        { header: 'Tube Curing', key: 'tb_cur', isInt: true, align: 'right', width: 13 },
        { header: 'Tube 1st %', key: 'tb_1st_pct', isFloat: true, align: 'right', width: 11 },
        { header: 'All Curing', key: 'all_cur', isInt: true, align: 'right', width: 14 },
        { header: 'All 1st Grd', key: 'all_1st', isInt: true, align: 'right', width: 14 },
        { header: 'All 1st %', key: 'all_1st_pct', isFloat: true, align: 'right', width: 12 },
        { header: 'Mix CT (Kg)', key: 'mix_ct', isFloat: true, align: 'right', width: 14 },
        { header: 'Mix AT (Kg)', key: 'mix_at', isFloat: true, align: 'right', width: 14 },
        { header: 'Mix Tube (Kg)', key: 'mix_tb', isFloat: true, align: 'right', width: 14 },
        { header: 'Mix Total (Kg)', key: 'mix_all', isFloat: true, align: 'right', width: 15 },
        { header: 'Theo Comp (Kg)', key: 'theo_comp', isFloat: true, align: 'right', width: 15 },
        { header: 'Actual Wt (Kg)', key: 'wt_act', isFloat: true, align: 'right', width: 15 },
        { header: 'Theo Wt (Kg)', key: 'wt_theo', isFloat: true, align: 'right', width: 15 },
        { header: 'Waste (Kg)', key: 'waste_kg', isFloat: true, align: 'right', width: 13 },
        { header: 'Waste %', key: 'waste_pct', isFloat: true, align: 'right', width: 11 },
      ];
      const mapRow = (src, label) => ({
        period: label,
        ct_cur: src.cycle_tyre?.curing || 0,
        ct_1st_pct: src.cycle_tyre?.first_grade_pct || 0,
        at_cur: src.auto_tyre?.curing || 0,
        at_1st_pct: src.auto_tyre?.first_grade_pct || 0,
        tb_cur: src.cycle_tube?.curing || 0,
        tb_1st_pct: src.cycle_tube?.first_grade_pct || 0,
        all_cur: src.factory_all?.curing || 0,
        all_1st: src.factory_all?.first_grade || 0,
        all_1st_pct: src.factory_all?.first_grade_pct || 0,
        mix_ct: src.cycle_tyre?.mix_kg || 0,
        mix_at: src.auto_tyre?.mix_kg || 0,
        mix_tb: src.cycle_tube?.mix_kg || 0,
        mix_all: src.factory_all?.mix_kg || 0,
        theo_comp: src.factory_all?.theo_comp || 0,
        wt_act: src.factory_all?.wt_actual || 0,
        wt_theo: src.factory_all?.wt_theo || 0,
        waste_kg: src.factory_all?.wastage_kg || 0,
        waste_pct: src.factory_all?.wastage_pct || 0,
      });
      dataRows = activeRows.map((r) => mapRow(r, r.date || r.label));
      totalsObj = mapRow(activeTotals, 'TOTALS');
    } else {
      const meta = DIV_META[scopeKey];
      columns = [
        { header: periodHdr, key: 'period', align: 'left', width: 22 },
        ...meta.columns.map((c) => ({
          header: c.label,
          key: c.key,
          isInt: c.type === 'int',
          isFloat: c.type !== 'int',
          align: 'right',
          width: 14,
        })),
      ];
      dataRows = activeRows.map((r) => ({ period: r.date || r.label, ...(r[scopeKey] || {}) }));
      totalsObj = { period: 'TOTALS', ...(activeTotals[scopeKey] || {}) };
    }

    await exportStyledExcel({
      title: `Radhu ERP - Plant ${granularity.toUpperCase()} Breakdown (${scopeKey.replace('_', ' ').toUpperCase()})`,
      subtitle: `Reference Month: ${breakdownData?.month_name} ${breakdownData?.year} | Exported: ${new Date().toLocaleString('en-IN')}`,
      sheetName: `${granularity} Breakdown`,
      filename: `Plant_${granularity}_Breakdown_${scopeKey}_${month}.xlsx`,
      columns,
      data: dataRows,
      totals: totalsObj,
    });
  };

  if (loading || !breakdownData) {
    return (
      <div style={{ background: '#fff', borderRadius: '8px', padding: '80px 20px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
        <div style={{ fontSize: '1rem', fontWeight: 700, color: '#334155' }}>Loading Daily · Weekly · Monthly Breakdown...</div>
        <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '6px' }}>Aggregating Cycle Tyre, Auto Tyre &amp; Cycle Tube telemetry</div>
      </div>
    );
  }

  const selCt = selectedSummary?.cycle_tyre || {};
  const selAt = selectedSummary?.auto_tyre || {};
  const selTb = selectedSummary?.cycle_tube || {};
  const selAll = selectedSummary?.factory_all || {};

  return (
    <div>
      {/* 1. ALL-IN-ONE SUMMARY SNAPSHOT CARDS (Selected Month + Daily Avg + Weekly Avg + FY Multi-Month) */}
      <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)', marginBottom: '18px', overflow: 'hidden' }}>
        <div style={{ padding: '12px 18px', borderBottom: '1px solid #f1f5f9', background: '#fafafa', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#0f172a', background: '#e2e8f0', padding: '2px 7px', borderRadius: '4px' }}>
              UNIFIED ALL-SUMMARY
            </span>
            <h3 style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              All 3 Divisions &amp; Combined Factory Overview — {breakdownData.month_name} {breakdownData.year} ({selectedSummary.active_days || 0} Operating Days)
            </h3>
          </div>
          <div style={{ fontSize: '0.74rem', color: '#475569' }}>
            FY Multi-Month Total ({(breakdownData.monthly || []).length} mos):{' '}
            <strong style={{ color: '#0f172a' }}>
              {Number(breakdownData.monthly_totals?.factory_all?.curing || 0).toLocaleString()} pcs
            </strong>{' '}
            ({Number(breakdownData.monthly_totals?.factory_all?.first_grade_pct || 0).toFixed(2)}% 1st Grd)
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))' }}>
          {[
            {
              title: 'FACTORY COMBINED (ALL 3)',
              border: '#0f172a',
              accent: '#0f172a',
              data: selAll,
              sub: `Waste ${Number(selAll.wastage_pct || 0).toFixed(2)}% (${Number(selAll.wastage_kg || 0).toFixed(1)} kg)`,
            },
            {
              title: 'CYCLE TYRE (DIV 01)',
              border: '#2563eb',
              accent: '#2563eb',
              data: selCt,
              sub: `2nd: ${(selCt.second_grade || 0).toLocaleString()} • Rej: ${(selCt.rejected || 0).toLocaleString()}`,
            },
            {
              title: 'AUTO TYRE (DIV 02)',
              border: '#ea580c',
              accent: '#ea580c',
              data: selAt,
              sub: `2nd: ${(selAt.second_grade || 0).toLocaleString()} • 3rd: ${(selAt.third_grade || 0).toLocaleString()} • Lose: ${(selAt.lose || 0).toLocaleString()}`,
            },
            {
              title: 'CYCLE TUBE (DIV 03)',
              border: '#059669',
              accent: '#059669',
              data: selTb,
              sub: `1st JT/MLD: ${(selTb.first_grade || 0).toLocaleString()} • 2nd FT: ${(selTb.second_grade || 0).toLocaleString()} • 3rd CROWN: ${(selTb.third_grade || 0).toLocaleString()}`,
            },
          ].map((card, i) => (
            <div key={card.title} style={{ padding: '14px 18px', borderTop: `3px solid ${card.border}`, borderRight: i < 3 ? '1px solid #f1f5f9' : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontSize: '0.67rem', fontWeight: 800, color: '#64748b', letterSpacing: '0.05em' }}>{card.title}</span>
                <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#059669', background: '#ecfdf5', padding: '1px 6px', borderRadius: '4px', fontVariantNumeric: 'tabular-nums' }}>
                  {Number(card.data.first_grade_pct || 0).toFixed(2)}% 1st
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                <span style={{ fontSize: '1.55rem', fontWeight: 900, color: '#0f172a', fontVariantNumeric: 'tabular-nums', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                  {Number(card.data.curing || 0).toLocaleString()}
                </span>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>pcs</span>
                <span style={{ marginLeft: 'auto', fontSize: '0.72rem', fontWeight: 700, color: card.accent, fontVariantNumeric: 'tabular-nums' }}>
                  {Number(card.data.avg_per_op_day || 0).toLocaleString()}/day
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #f8fafc', fontSize: '0.72rem', color: '#475569' }}>
                <span>Mix: <strong style={{ color: '#0369a1' }}>{Number(card.data.mix_kg || 0).toLocaleString()} kg</strong></span>
                <span>Act Wt: <strong style={{ color: '#6d28d9' }}>{Number(card.data.wt_actual || 0).toLocaleString()} kg</strong></span>
              </div>
              <div style={{ marginTop: '4px', fontSize: '0.7rem', color: '#64748b' }}>{card.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. GRANULARITY & ITEM SCOPE TOOLBAR */}
      <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', padding: '12px 16px', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Time Granularity Pills */}
          <div style={{ display: 'flex', background: '#f1f5f9', padding: '3px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            {[
              { id: 'daily', label: 'Daily Breakdown' },
              { id: 'weekly', label: 'Weekly Breakdown' },
              { id: 'monthly', label: 'Monthly Breakdown' },
            ].map((g) => (
              <button
                key={g.id}
                onClick={() => setGranularity(g.id)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '4px',
                  border: 'none',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  background: granularity === g.id ? '#0f172a' : 'transparent',
                  color: granularity === g.id ? '#ffffff' : '#475569',
                }}
              >
                {g.label}
              </button>
            ))}
          </div>

          {granularity === 'daily' && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: 700, color: '#334155', cursor: 'pointer', background: '#f8fafc', padding: '5px 10px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
              <input type="checkbox" checked={activeDaysOnly} onChange={(e) => setActiveDaysOnly(e.target.checked)} />
              Active Days Only ({(breakdownData.daily || []).filter((d) => d.is_active).length}/{(breakdownData.daily || []).length})
            </label>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Division Scope Selector */}
          <div style={{ display: 'flex', background: '#f1f5f9', padding: '3px', borderRadius: '6px', border: '1px solid #e2e8f0', flexWrap: 'wrap' }}>
            {[
              { id: 'all_and_each', label: 'All Summary + 3 Items' },
              { id: 'all_only', label: 'All Summary Only' },
              { id: 'cycle_tyre', label: 'Cycle Tyre' },
              { id: 'auto_tyre', label: 'Auto Tyre' },
              { id: 'cycle_tube', label: 'Cycle Tube' },
            ].map((sc) => (
              <button
                key={sc.id}
                onClick={() => setItemScope(sc.id)}
                style={{
                  padding: '5px 11px',
                  borderRadius: '4px',
                  border: 'none',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: itemScope === sc.id ? '#2563eb' : 'transparent',
                  color: itemScope === sc.id ? '#ffffff' : '#475569',
                }}
              >
                {sc.label}
              </button>
            ))}
          </div>

          <button
            onClick={handleExportExcel}
            disabled={!activeRows.length}
            style={{
              background: '#047857',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              padding: '7px 14px',
              fontSize: '0.76rem',
              fontWeight: 800,
              cursor: activeRows.length ? 'pointer' : 'not-allowed',
              opacity: activeRows.length ? 1 : 0.6,
            }}
          >
            Export Excel
          </button>
        </div>
      </div>

      {/* 3. VISUAL COMPARISON BAR CHART */}
      {chartData && (
        <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', padding: '16px 20px', marginBottom: '20px', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
              {granularity === 'daily' ? `Daily Production Comparison — ${breakdownData.month_name} ${breakdownData.year}` :
               granularity === 'weekly' ? `Weekly Production Comparison — ${breakdownData.month_name} ${breakdownData.year}` :
               'Monthly Production Comparison (All Active Months)'}
            </h4>
            <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
              {granularity === 'monthly' ? 'Tip: Click any Month in the tables below to view its Daily & Weekly breakdown' : `${activeRows.length} ${granularity === 'daily' ? 'days' : 'weeks'} shown`}
            </span>
          </div>
          <div style={{ height: '240px', width: '100%' }}>
            <Bar
              data={chartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11, weight: '600' }, color: '#334155' } },
                },
                scales: {
                  x: { grid: { display: false }, ticks: { color: '#64748b', font: { size: 10, weight: '600' } } },
                  y: { grid: { color: '#f1f5f9' }, ticks: { color: '#64748b', font: { size: 10, weight: '600' } } },
                },
              }}
            />
          </div>
        </div>
      )}

      {/* 4. COMBINED ALL-SUMMARY PERIOD TABLE (Cycle Tyre + Auto Tyre + Cycle Tube + Factory Combined) */}
      {(itemScope === 'all_and_each' || itemScope === 'all_only') && (
        <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)', overflow: 'hidden', marginBottom: '22px' }}>
          <div style={{ padding: '13px 18px', borderBottom: '1px solid #f1f5f9', background: '#fafafa', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', borderLeft: '4px solid #0f172a' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#fff', background: '#0f172a', padding: '2px 8px', borderRadius: '4px' }}>
                ALL SUMMARY
              </span>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Combined Factory {granularity.charAt(0).toUpperCase() + granularity.slice(1)} Summary (Cycle Tyre + Auto Tyre + Cycle Tube)
              </h4>
            </div>
            <span style={{ fontSize: '0.73rem', color: '#475569' }}>
              Combined 1st Grade: <strong style={{ color: '#059669' }}>{Number(activeTotals?.factory_all?.first_grade_pct || 0).toFixed(2)}%</strong> •{' '}
              Waste: <strong style={{ color: '#b91c1c' }}>{Number(activeTotals?.factory_all?.wastage_pct || 0).toFixed(2)}%</strong>
            </span>
          </div>

          <div style={{ overflowX: 'auto', maxHeight: granularity === 'daily' ? '400px' : 'none' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.77rem', whiteSpace: 'nowrap' }}>
              <thead style={{ position: 'sticky', top: 0, background: '#f8fafc', zIndex: 4 }}>
                <tr style={{ borderBottom: '2px solid #cbd5e1', color: '#475569', fontSize: '0.68rem' }}>
                  <th style={{ padding: '9px 12px', textAlign: 'left', fontWeight: 800 }}>
                    {granularity === 'daily' ? 'DATE' : granularity === 'weekly' ? 'WEEK' : 'MONTH'}
                  </th>
                  <th style={{ padding: '9px 9px', textAlign: 'right', fontWeight: 800, color: '#2563eb' }}>CT CUR</th>
                  <th style={{ padding: '9px 9px', textAlign: 'right', fontWeight: 800, color: '#2563eb' }}>CT 1ST %</th>
                  <th style={{ padding: '9px 9px', textAlign: 'right', fontWeight: 800, color: '#ea580c' }}>AT CUR</th>
                  <th style={{ padding: '9px 9px', textAlign: 'right', fontWeight: 800, color: '#ea580c' }}>AT 1ST %</th>
                  <th style={{ padding: '9px 9px', textAlign: 'right', fontWeight: 800, color: '#059669' }}>TUBE CUR</th>
                  <th style={{ padding: '9px 9px', textAlign: 'right', fontWeight: 800, color: '#059669' }}>TUBE 1ST %</th>
                  <th style={{ padding: '9px 9px', textAlign: 'right', fontWeight: 900, color: '#0f172a' }}>ALL CUR</th>
                  <th style={{ padding: '9px 9px', textAlign: 'right', fontWeight: 900, color: '#059669' }}>ALL 1ST %</th>
                  <th style={{ padding: '9px 9px', textAlign: 'right', fontWeight: 800, color: '#0369a1' }}>MIX CT / AT / TB</th>
                  <th style={{ padding: '9px 9px', textAlign: 'right', fontWeight: 900, color: '#0369a1' }}>MIX TOT (KG)</th>
                  <th style={{ padding: '9px 9px', textAlign: 'right', fontWeight: 800, color: '#6d28d9' }}>WT ACT / THEO (KG)</th>
                  <th style={{ padding: '9px 10px', textAlign: 'right', fontWeight: 800, color: '#b91c1c' }}>WASTE (KG)</th>
                  <th style={{ padding: '9px 12px', textAlign: 'right', fontWeight: 900, color: '#b91c1c' }}>WASTE %</th>
                </tr>
              </thead>
              <tbody>
                {activeRows.map((r, idx) => {
                  const fa = r.factory_all || {};
                  const ct = r.cycle_tyre || {};
                  const at = r.auto_tyre || {};
                  const tb = r.cycle_tube || {};
                  return (
                    <tr key={r.date || r.month || r.week_no} style={{ borderBottom: '1px solid #f1f5f9', background: idx % 2 === 0 ? '#ffffff' : '#fafafa' }}>
                      <PeriodLabelCell row={r} granularity={granularity} selectedMonth={month} onSelectMonth={onMonthChange} />
                      <td style={{ padding: '8px 9px', textAlign: 'right', fontWeight: 700, color: '#1e40af', fontVariantNumeric: 'tabular-nums' }}>{(ct.curing || 0).toLocaleString()}</td>
                      <td style={{ padding: '8px 9px', textAlign: 'right', fontWeight: 700, color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{ct.curing > 0 ? `${Number(ct.first_grade_pct || 0).toFixed(2)}%` : '—'}</td>
                      <td style={{ padding: '8px 9px', textAlign: 'right', fontWeight: 700, color: '#c2410c', fontVariantNumeric: 'tabular-nums' }}>{(at.curing || 0).toLocaleString()}</td>
                      <td style={{ padding: '8px 9px', textAlign: 'right', fontWeight: 700, color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{at.curing > 0 ? `${Number(at.first_grade_pct || 0).toFixed(2)}%` : '—'}</td>
                      <td style={{ padding: '8px 9px', textAlign: 'right', fontWeight: 700, color: '#047857', fontVariantNumeric: 'tabular-nums' }}>{(tb.curing || 0).toLocaleString()}</td>
                      <td style={{ padding: '8px 9px', textAlign: 'right', fontWeight: 700, color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{tb.curing > 0 ? `${Number(tb.first_grade_pct || 0).toFixed(2)}%` : '—'}</td>
                      <td style={{ padding: '8px 9px', textAlign: 'right', fontWeight: 900, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{(fa.curing || 0).toLocaleString()}</td>
                      <td style={{ padding: '8px 9px', textAlign: 'right', fontWeight: 900, color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{fa.curing > 0 ? `${Number(fa.first_grade_pct || 0).toFixed(2)}%` : '—'}</td>
                      <td style={{ padding: '8px 9px', textAlign: 'right', color: '#475569', fontVariantNumeric: 'tabular-nums' }}>
                        {Number(ct.mix_kg || 0).toFixed(0)} / {Number(at.mix_kg || 0).toFixed(0)} / {Number(tb.mix_kg || 0).toFixed(0)}
                      </td>
                      <td style={{ padding: '8px 9px', textAlign: 'right', fontWeight: 800, color: '#0369a1', fontVariantNumeric: 'tabular-nums' }}>{fmtVal(fa.mix_kg, 'kg')}</td>
                      <td style={{ padding: '8px 9px', textAlign: 'right', color: '#6d28d9', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                        {Number(fa.wt_actual || 0).toFixed(1)} / <span style={{ color: '#64748b', fontWeight: 600 }}>{Number(fa.wt_theo || 0).toFixed(1)}</span>
                      </td>
                      <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700, color: '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>{fmtVal(fa.wastage_kg, 'kg')}</td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 800, color: '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>{fa.mix_kg > 0 ? `${Number(fa.wastage_pct || 0).toFixed(2)}%` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ background: '#0f172a', color: '#ffffff', fontWeight: 800 }}>
                  <td style={{ padding: '10px 12px', color: '#38bdf8' }}>TOTALS</td>
                  <td style={{ padding: '10px 9px', textAlign: 'right', color: '#93c5fd', fontVariantNumeric: 'tabular-nums' }}>{(activeTotals?.cycle_tyre?.curing || 0).toLocaleString()}</td>
                  <td style={{ padding: '10px 9px', textAlign: 'right', color: '#34d399', fontVariantNumeric: 'tabular-nums' }}>{fmtVal(activeTotals?.cycle_tyre?.first_grade_pct, 'pct')}</td>
                  <td style={{ padding: '10px 9px', textAlign: 'right', color: '#fdba74', fontVariantNumeric: 'tabular-nums' }}>{(activeTotals?.auto_tyre?.curing || 0).toLocaleString()}</td>
                  <td style={{ padding: '10px 9px', textAlign: 'right', color: '#34d399', fontVariantNumeric: 'tabular-nums' }}>{fmtVal(activeTotals?.auto_tyre?.first_grade_pct, 'pct')}</td>
                  <td style={{ padding: '10px 9px', textAlign: 'right', color: '#6ee7b7', fontVariantNumeric: 'tabular-nums' }}>{(activeTotals?.cycle_tube?.curing || 0).toLocaleString()}</td>
                  <td style={{ padding: '10px 9px', textAlign: 'right', color: '#34d399', fontVariantNumeric: 'tabular-nums' }}>{fmtVal(activeTotals?.cycle_tube?.first_grade_pct, 'pct')}</td>
                  <td style={{ padding: '10px 9px', textAlign: 'right', color: '#ffffff', fontVariantNumeric: 'tabular-nums' }}>{(activeTotals?.factory_all?.curing || 0).toLocaleString()}</td>
                  <td style={{ padding: '10px 9px', textAlign: 'right', color: '#34d399', fontVariantNumeric: 'tabular-nums' }}>{fmtVal(activeTotals?.factory_all?.first_grade_pct, 'pct')}</td>
                  <td style={{ padding: '10px 9px', textAlign: 'right', color: '#cbd5e1', fontVariantNumeric: 'tabular-nums' }}>
                    {Number(activeTotals?.cycle_tyre?.mix_kg || 0).toFixed(0)} / {Number(activeTotals?.auto_tyre?.mix_kg || 0).toFixed(0)} / {Number(activeTotals?.cycle_tube?.mix_kg || 0).toFixed(0)}
                  </td>
                  <td style={{ padding: '10px 9px', textAlign: 'right', color: '#38bdf8', fontVariantNumeric: 'tabular-nums' }}>{fmtVal(activeTotals?.factory_all?.mix_kg, 'kg')}</td>
                  <td style={{ padding: '10px 9px', textAlign: 'right', color: '#c4b5fd', fontVariantNumeric: 'tabular-nums' }}>
                    {Number(activeTotals?.factory_all?.wt_actual || 0).toFixed(1)} / {Number(activeTotals?.factory_all?.wt_theo || 0).toFixed(1)}
                  </td>
                  <td style={{ padding: '10px 10px', textAlign: 'right', color: '#fca5a5', fontVariantNumeric: 'tabular-nums' }}>{fmtVal(activeTotals?.factory_all?.wastage_kg, 'kg')}</td>
                  <td style={{ padding: '10px 12px', textAlign: 'right', color: '#fca5a5', fontVariantNumeric: 'tabular-nums' }}>{fmtVal(activeTotals?.factory_all?.wastage_pct, 'pct')}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* 5. SEPARATE DIVISION BREAKDOWN TABLES (CYCLE TYRE, AUTO TYRE, CYCLE TUBE) */}
      {(itemScope === 'all_and_each' || itemScope === 'cycle_tyre') && (
        <DivisionBreakdownTable
          divKey="cycle_tyre"
          rows={activeRows}
          totals={activeTotals}
          granularity={granularity}
          selectedMonth={month}
          onSelectMonth={onMonthChange}
        />
      )}
      {(itemScope === 'all_and_each' || itemScope === 'auto_tyre') && (
        <DivisionBreakdownTable
          divKey="auto_tyre"
          rows={activeRows}
          totals={activeTotals}
          granularity={granularity}
          selectedMonth={month}
          onSelectMonth={onMonthChange}
        />
      )}
      {(itemScope === 'all_and_each' || itemScope === 'cycle_tube') && (
        <DivisionBreakdownTable
          divKey="cycle_tube"
          rows={activeRows}
          totals={activeTotals}
          granularity={granularity}
          selectedMonth={month}
          onSelectMonth={onMonthChange}
        />
      )}
    </div>
  );
}
