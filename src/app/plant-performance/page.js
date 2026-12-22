'use client';

import { useState, useEffect, useMemo } from 'react';
import Navbar from '@/components/Navbar';
import PlantBreakdownView from '@/components/PlantBreakdownView';
import { apiGet, apiPost } from '@/lib/api';

// Chart.js imports
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// Disciplined, executive industrial header color scheme (Anti-slop: No candy pastels)
const DEPT_SUPER_HEADERS = [
  { label: 'WORK SHOP', span: 3, bg: '#1e293b', accent: '#64748b', color: '#f8fafc' },
  { label: 'BOILER / OFFICE / SWEEPER', span: 3, bg: '#334155', accent: '#94a3b8', color: '#f8fafc' },
  { label: 'MIXING MILL', span: 9, bg: '#0f172a', accent: '#0284c7', color: '#ffffff' },
  { label: 'PATTI & DAGHA CALENDER', span: 6, bg: '#1e293b', accent: '#d97706', color: '#ffffff' },
  { label: 'CYCLE TYRE BUILDING', span: 5, bg: '#0f172a', accent: '#2563eb', color: '#ffffff' },
  { label: 'CYCLE TYRE CURING / PRESS', span: 16, bg: '#172554', accent: '#3b82f6', color: '#ffffff' },
  { label: 'CYCLE TYRE PACKING', span: 7, bg: '#0f172a', accent: '#6366f1', color: '#ffffff' },
  { label: 'AUTO TYRE BUILDING', span: 5, bg: '#1e1b4b', accent: '#ef4444', color: '#ffffff' },
  { label: 'AUTO TYRE CURING & PACKING', span: 16, bg: '#1c1917', accent: '#ea580c', color: '#ffffff' },
  { label: 'CYCLE TUBE CURING', span: 9, bg: '#064e3b', accent: '#10b981', color: '#ffffff' },
  { label: 'CYCLE TUBE PACKING', span: 10, bg: '#022c22', accent: '#14b8a6', color: '#ffffff' },
  { label: 'PLANT TOTALS', span: 7, bg: '#020617', accent: '#38bdf8', color: '#38bdf8' },
];

export default function PlantPerformancePage() {
  const [activeTab, setActiveTab] = useState('analytics'); // 'analytics' | 'breakdown' | 'daily' | 'monthly'
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [summaryData, setSummaryData] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [breakdownData, setBreakdownData] = useState(null);
  const [chartMetric, setChartMetric] = useState('all'); // 'all' | 'cycle_tyre' | 'auto_tyre' | 'tube' | 'mixing'
  
  // Manual edit modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editRow, setEditRow] = useState(null);
  const [savingManual, setSavingManual] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // Manual form fields
  const [manualForm, setManualForm] = useState({
    date: '',
    mixing_variation: '',
    calender_prod_kg: '',
    calender_fab_scrap: '',
    calender_com_scrap: '',
    auto_building_prod_num: '',
    auto_building_fab_scrap: '',
    notes: '',
  });

  useEffect(() => {
    fetchAllData();
  }, [month]);

  async function fetchAllData() {
    setLoading(true);
    try {
      const [resDaily, resSummary, resAnalytics, resBreakdown] = await Promise.all([
        apiGet(`/plant-performance/daily/?month=${month}`),
        apiGet(`/plant-performance/summary/?month=${month}`),
        apiGet(`/plant-performance/analytics/?month=${month}`),
        apiGet(`/plant-performance/breakdown/?month=${month}`),
      ]);
      if (resDaily && resDaily.rows) {
        setData(resDaily);
      }
      if (resSummary && resSummary.departments) {
        setSummaryData(resSummary);
      }
      if (resAnalytics && resAnalytics.status === 'success') {
        setAnalyticsData(resAnalytics);
      }
      if (resBreakdown && resBreakdown.status === 'success') {
        setBreakdownData(resBreakdown);
      }
    } catch (err) {
      console.error('Error fetching plant performance data:', err);
    } finally {
      setLoading(false);
    }
  }

  function handleOpenEdit(r) {
    setEditRow(r);
    setManualForm({
      date: r.date,
      mixing_variation: r.mix_variation || '',
      calender_prod_kg: r.cal_prod_kg || '',
      calender_fab_scrap: r.cal_fab_scrap || '',
      calender_com_scrap: r.cal_com_scrap || '',
      auto_building_prod_num: r.at_bld_prod_num || '',
      auto_building_fab_scrap: r.at_bld_fab_scrap || '',
      notes: '',
    });
    setSaveSuccessMsg('');
    setEditModalOpen(true);
  }

  async function handleSaveManual(e) {
    e.preventDefault();
    setSavingManual(true);
    setSaveSuccessMsg('');
    try {
      const res = await apiPost('/plant-performance/daily-log/', manualForm);
      if (res && res.id) {
        setSaveSuccessMsg('Log saved successfully!');
        setTimeout(() => {
          setEditModalOpen(false);
          fetchAllData();
        }, 500);
      } else {
        alert('Failed to save manual log.');
      }
    } catch (err) {
      alert('Error saving log: ' + err.message);
    } finally {
      setSavingManual(false);
    }
  }

  const rows = data?.rows || [];
  const totals = data?.totals || {};
  const mom = analyticsData?.mom_comparison || {};
  const plantSum = analyticsData?.plant_summaries || {};
  const divisionSummary = analyticsData?.division_summary || [];
  const factoryTotals = analyticsData?.factory_totals || {};
  const trends = analyticsData?.daily_trends || [];
  const anomalies = analyticsData?.anomalies || [];
  const bottlenecks = analyticsData?.bottlenecks || [];
  const recommendations = analyticsData?.recommendations || [];

  const liveStats = useMemo(() => {
    const activeDays = trends.filter((t) => (t.total_tyres || 0) > 0 || (t.tube || 0) > 0 || (t.mixing_kg || 0) > 0);
    const opDays = Math.max(1, activeDays.length);
    const tyreActiveDays = trends.filter((t) => (t.total_tyres || 0) > 0);
    const tyreVals = tyreActiveDays.map((t) => t.total_tyres || 0);
    const tyreMean = tyreVals.length ? Math.round(tyreVals.reduce((a, b) => a + b, 0) / tyreVals.length) : 0;
    const tyreSigma = tyreVals.length > 1
      ? Math.round(Math.sqrt(tyreVals.reduce((s, v) => s + Math.pow(v - tyreMean, 2), 0) / (tyreVals.length - 1)))
      : 0;
    const peak = trends.reduce((best, t) => ((t.total_tyres || 0) > (best?.total_tyres || 0) ? t : best), null);
    const totalTyres = (totals?.ct_cur_prod_num || 0) + (totals?.at_cur_prod_num || 0);
    return {
      opDays,
      tyreOpDays: tyreVals.length,
      tyreMean,
      tyreSigma,
      ucl2Sigma: Math.round(tyreMean + 2 * tyreSigma),
      peak,
      totalTyres,
    };
  }, [trends, totals]);

  // Chart Data Preparation
  const chartData = useMemo(() => {
    if (!trends.length) return null;
    const labels = trends.map((t) => t.date.slice(8, 10)); // Just day numbers for cleaner X axis

    if (chartMetric === 'first_grade_pct') {
      return {
        labels,
        datasets: [
          {
            label: 'Cycle Tyre 1st Grade %',
            data: trends.map((t) => (t.cycle_tyre > 0 ? t.ct_first_grade_pct : null)),
            borderColor: '#2563eb',
            backgroundColor: 'rgba(37, 99, 235, 0.08)',
            spanGaps: true,
            tension: 0.2,
            borderWidth: 2,
            pointRadius: 3,
          },
          {
            label: 'Auto Tyre 1st Grade %',
            data: trends.map((t) => (t.auto_tyre > 0 ? t.at_first_grade_pct : null)),
            borderColor: '#ea580c',
            backgroundColor: 'rgba(234, 88, 12, 0.08)',
            spanGaps: true,
            tension: 0.2,
            borderWidth: 2,
            pointRadius: 3,
          },
          {
            label: 'Cycle Tube 1st Grade % (JT/MLD)',
            data: trends.map((t) => (t.tube > 0 ? t.tb_first_grade_pct : null)),
            borderColor: '#0284c7',
            backgroundColor: 'rgba(2, 132, 199, 0.08)',
            spanGaps: true,
            tension: 0.2,
            borderWidth: 2,
            pointRadius: 3,
          },
          {
            label: 'Factory Combined 1st Grade %',
            data: trends.map((t) => ((t.total_units || t.total_tyres) > 0 ? t.factory_first_grade_pct : null)),
            borderColor: '#059669',
            borderDash: [4, 4],
            spanGaps: true,
            tension: 0.2,
            borderWidth: 2,
            pointRadius: 2,
          },
        ],
      };
    }

    if (chartMetric === 'compound_div') {
      return {
        labels,
        datasets: [
          {
            label: 'Cycle Tyre Compound (Kg)',
            data: trends.map((t) => t.mix_ct_kg || 0),
            borderColor: '#2563eb',
            backgroundColor: 'rgba(37, 99, 235, 0.1)',
            tension: 0.2,
            borderWidth: 2,
            pointRadius: 2,
          },
          {
            label: 'Auto Tyre Compound (Kg)',
            data: trends.map((t) => t.mix_at_kg || 0),
            borderColor: '#ea580c',
            backgroundColor: 'rgba(234, 88, 12, 0.1)',
            tension: 0.2,
            borderWidth: 2,
            pointRadius: 2,
          },
          {
            label: 'Cycle Tube Compound (Kg)',
            data: trends.map((t) => t.mix_tb_kg || 0),
            borderColor: '#059669',
            backgroundColor: 'rgba(5, 150, 105, 0.1)',
            tension: 0.2,
            borderWidth: 2,
            pointRadius: 2,
          },
        ],
      };
    }

    if (chartMetric === 'cycle_tyre') {
      return {
        labels,
        datasets: [
          {
            label: 'Cycle Tyre Curing (Pcs)',
            data: trends.map((t) => t.cycle_tyre),
            borderColor: '#2563eb',
            backgroundColor: 'rgba(37, 99, 235, 0.08)',
            fill: true,
            tension: 0.2,
            borderWidth: 2,
            pointRadius: 2,
          },
        ],
      };
    }

    if (chartMetric === 'auto_tyre') {
      return {
        labels,
        datasets: [
          {
            label: 'Auto Tyre Curing (Pcs)',
            data: trends.map((t) => t.auto_tyre),
            borderColor: '#ea580c',
            backgroundColor: 'rgba(234, 88, 12, 0.08)',
            fill: true,
            tension: 0.2,
            borderWidth: 2,
            pointRadius: 2,
          },
        ],
      };
    }

    if (chartMetric === 'tube') {
      return {
        labels,
        datasets: [
          {
            label: 'Cycle Tube Curing (Pcs)',
            data: trends.map((t) => t.tube),
            borderColor: '#16a34a',
            backgroundColor: 'rgba(22, 163, 74, 0.08)',
            fill: true,
            tension: 0.2,
            borderWidth: 2,
            pointRadius: 2,
          },
        ],
      };
    }

    if (chartMetric === 'mixing') {
      return {
        labels,
        datasets: [
          {
            label: 'Mixing Final Compound (Kg)',
            data: trends.map((t) => t.mixing_kg),
            borderColor: '#0284c7',
            backgroundColor: 'rgba(2, 132, 199, 0.08)',
            fill: true,
            tension: 0.2,
            borderWidth: 2,
            pointRadius: 2,
          },
        ],
      };
    }

    // Default 'all': Stacked/Multi-line
    return {
      labels,
      datasets: [
        {
          label: 'Cycle Tyre Curing',
          data: trends.map((t) => t.cycle_tyre),
          borderColor: '#2563eb',
          backgroundColor: '#2563eb',
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.2,
        },
        {
          label: 'Auto Tyre Curing',
          data: trends.map((t) => t.auto_tyre),
          borderColor: '#ea580c',
          backgroundColor: '#ea580c',
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.2,
        },
        {
          label: 'Cycle Tube Curing',
          data: trends.map((t) => t.tube),
          borderColor: '#16a34a',
          backgroundColor: '#16a34a',
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.2,
        },
        {
          label: '7-Day Rolling Avg (Total Tyres)',
          data: trends.map((t) => t.rolling_7d_avg),
          borderColor: '#0f172a',
          borderDash: [5, 5],
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.3,
        },
      ],
    };
  }, [trends, chartMetric]);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          boxWidth: 12,
          font: { family: "'Segoe UI', -apple-system, sans-serif", size: 11, weight: '600' },
          color: '#334155',
        },
      },
      tooltip: {
        backgroundColor: '#0f172a',
        titleFont: { size: 12, weight: '700' },
        bodyFont: { size: 11 },
        padding: 10,
        cornerRadius: 6,
      },
    },
    scales: {
      x: {
        grid: { color: '#f1f5f9' },
        ticks: { font: { size: 10, weight: '600' }, color: '#64748b' },
      },
      y: {
        grid: { color: '#f1f5f9' },
        ticks: { font: { size: 10, weight: '600' }, color: '#64748b' },
      },
    },
  };

  const thStyle = {
    padding: '7px 8px',
    borderRight: '1px solid #e2e8f0',
    textAlign: 'right',
    fontSize: '0.72rem',
    fontWeight: 700,
    color: '#475569',
    background: '#f8fafc',
    whiteSpace: 'nowrap',
  };

  return (
    <>
      <Navbar />
      <div style={{ background: '#f8fafc', minHeight: '100dvh', padding: '24px 32px', color: '#0f172a', fontFamily: "'Segoe UI', -apple-system, sans-serif" }}>
        
        {/* =========================================================================
            TOP CONTROL BAR & METADATA
            ========================================================================= */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '20px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ background: '#0f172a', color: '#f8fafc', padding: '4px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.05em' }}>
                PLANT MIS
              </span>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
                Manufacturing Intelligence System
              </h1>
            </div>
            <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.85rem' }}>
              Multi-plant production trajectory, material yield, manpower velocity, and bottleneck tracking
            </p>
          </div>

          {/* Month selector & Action tabs */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {/* Month Filter */}
            <div style={{ display: 'flex', alignItems: 'center', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '4px 10px' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#475569', marginRight: '8px' }}>MONTH:</span>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                style={{ border: 'none', outline: 'none', fontWeight: 700, fontSize: '0.88rem', color: '#0f172a', background: 'transparent' }}
              />
            </div>

            {/* Segment Tab Controls */}
            <div style={{ display: 'flex', background: '#e2e8f0', borderRadius: '6px', padding: '3px' }}>
              <button
                onClick={() => setActiveTab('analytics')}
                style={{
                  padding: '7px 14px',
                  borderRadius: '4px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: activeTab === 'analytics' ? '#fff' : 'transparent',
                  color: activeTab === 'analytics' ? '#0f172a' : '#475569',
                  boxShadow: activeTab === 'analytics' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                Executive Analytics
              </button>
              <button
                onClick={() => setActiveTab('breakdown')}
                style={{
                  padding: '7px 14px',
                  borderRadius: '4px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: activeTab === 'breakdown' ? '#fff' : 'transparent',
                  color: activeTab === 'breakdown' ? '#0f172a' : '#475569',
                  boxShadow: activeTab === 'breakdown' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                Daily · Weekly · Monthly Breakdown
              </button>
              <button
                onClick={() => setActiveTab('daily')}
                style={{
                  padding: '7px 14px',
                  borderRadius: '4px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: activeTab === 'daily' ? '#fff' : 'transparent',
                  color: activeTab === 'daily' ? '#0f172a' : '#475569',
                  boxShadow: activeTab === 'daily' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                Daily Master Sheet
              </button>
              <button
                onClick={() => setActiveTab('monthly')}
                style={{
                  padding: '7px 14px',
                  borderRadius: '4px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: activeTab === 'monthly' ? '#fff' : 'transparent',
                  color: activeTab === 'monthly' ? '#0f172a' : '#475569',
                  boxShadow: activeTab === 'monthly' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                Department Rollup
              </button>
            </div>

            {/* Refresh */}
            <button
              onClick={fetchAllData}
              style={{
                background: '#fff',
                border: '1px solid #cbd5e1',
                padding: '7px 14px',
                borderRadius: '6px',
                fontWeight: 700,
                fontSize: '0.82rem',
                color: '#334155',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span>↻</span> Refresh
            </button>
          </div>
        </div>

        {/* =========================================================================
            MAIN CONTENT AREA
            ========================================================================= */}
        {loading ? (
          <div style={{ background: '#fff', borderRadius: '8px', padding: '100px 20px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#334155' }}>Retrieving Live Plant Data...</div>
            <div style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '6px' }}>Calculating 78 manufacturing telemetry channels across Mixing, Tyre & Tube units</div>
          </div>
        ) : activeTab === 'analytics' ? (
          /* =========================================================================
             TAB 1: ADVANCED FACTORY ANALYTICS & EXECUTIVE INTELLIGENCE
             ========================================================================= */
          <div>
            {/* UNIFIED INDUSTRIAL TELEMETRY RIBBON (Linear / Bloomberg Terminal Architecture) */}
            <div style={{
              background: '#ffffff',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
              marginBottom: '20px',
              overflow: 'hidden',
            }}>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              }}>
                {/* Sector 1: Cycle Tyre */}
                <div style={{ padding: '18px 22px', borderRight: '1px solid #f1f5f9', borderTop: '3px solid #2563eb' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#64748b', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                      CYCLE TYRE CURING • DIV 01
                    </span>
                    {mom?.cycle_tyre_curing && (
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        padding: '2px 7px',
                        borderRadius: '4px',
                        background: mom.cycle_tyre_curing.diff >= 0 ? '#ecfdf5' : '#fef2f2',
                        color: mom.cycle_tyre_curing.diff >= 0 ? '#059669' : '#dc2626',
                        fontVariantNumeric: 'tabular-nums',
                      }}>
                        {mom.cycle_tyre_curing.diff >= 0 ? '▲ +' : '▼ -'}{Math.abs(mom.cycle_tyre_curing.pct)}% MoM
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                    <span style={{ fontSize: '1.85rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                      {(totals?.ct_cur_prod_num || 0).toLocaleString()}
                    </span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#64748b' }}>pcs</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #f8fafc', fontSize: '0.75rem', color: '#64748b' }}>
                    <span>1st Grade: <strong style={{ color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.ct_cur_first_grade_pct || 0).toFixed(2)}%</strong></span>
                    <span>Mix Comp: <strong style={{ color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.mix_ct_kg || 0).toLocaleString()} kg</strong></span>
                  </div>
                </div>

                {/* Sector 2: Auto Tyre */}
                <div style={{ padding: '18px 22px', borderRight: '1px solid #f1f5f9', borderTop: '3px solid #ea580c' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#64748b', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                      AUTO TYRE CURING • DIV 02
                    </span>
                    {mom?.auto_tyre_curing && (
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        padding: '2px 7px',
                        borderRadius: '4px',
                        background: mom.auto_tyre_curing.diff >= 0 ? '#ecfdf5' : '#fef2f2',
                        color: mom.auto_tyre_curing.diff >= 0 ? '#059669' : '#dc2626',
                        fontVariantNumeric: 'tabular-nums',
                      }}>
                        {mom.auto_tyre_curing.diff >= 0 ? '▲ +' : '▼ -'}{Math.abs(mom.auto_tyre_curing.pct)}% MoM
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                    <span style={{ fontSize: '1.85rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                      {(totals?.at_cur_prod_num || 0).toLocaleString()}
                    </span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#64748b' }}>pcs</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #f8fafc', fontSize: '0.75rem', color: '#64748b' }}>
                    <span>1st Grade: <strong style={{ color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.at_cur_first_grade_pct || 0).toFixed(2)}%</strong></span>
                    <span>Mix Comp: <strong style={{ color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.mix_at_kg || 0).toLocaleString()} kg</strong></span>
                  </div>
                </div>

                {/* Sector 3: Cycle Tube */}
                <div style={{ padding: '18px 22px', borderRight: '1px solid #f1f5f9', borderTop: '3px solid #059669' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#64748b', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                      CYCLE TUBE CURING • DIV 03
                    </span>
                    {mom?.tube_curing && (
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        padding: '2px 7px',
                        borderRadius: '4px',
                        background: mom.tube_curing.diff >= 0 ? '#ecfdf5' : '#fef2f2',
                        color: mom.tube_curing.diff >= 0 ? '#059669' : '#dc2626',
                        fontVariantNumeric: 'tabular-nums',
                      }}>
                        {mom.tube_curing.diff >= 0 ? '▲ +' : '▼ -'}{Math.abs(mom.tube_curing.pct)}% MoM
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                    <span style={{ fontSize: '1.85rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                      {(totals?.tb_cur_prod_num || 0).toLocaleString()}
                    </span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#64748b' }}>pcs</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #f8fafc', fontSize: '0.75rem', color: '#64748b' }}>
                    <span>1st Grd (JT/MLD): <strong style={{ color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.tb_cur_first_grade_pct || 0).toFixed(2)}%</strong></span>
                    <span>Waste: <strong style={{ color: '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.tb_wastage_pct || 0).toFixed(2)}%</strong> • Mix: <strong style={{ color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.mix_tb_kg || 0).toLocaleString()} kg</strong></span>
                  </div>
                </div>

                {/* Sector 4: Mixing Mill & Factory Wastage */}
                <div style={{ padding: '18px 22px', borderTop: '3px solid #0284c7' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#64748b', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                      FACTORY MIXING & WASTAGE • DIV 04
                    </span>
                    {mom?.mixing_output_kg && (
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        padding: '2px 7px',
                        borderRadius: '4px',
                        background: mom.mixing_output_kg.diff >= 0 ? '#ecfdf5' : '#fef2f2',
                        color: mom.mixing_output_kg.diff >= 0 ? '#059669' : '#dc2626',
                        fontVariantNumeric: 'tabular-nums',
                      }}>
                        {mom.mixing_output_kg.diff >= 0 ? '▲ +' : '▼ -'}{Math.abs(mom.mixing_output_kg.pct)}% MoM
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                    <span style={{ fontSize: '1.85rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                      {Math.round(totals?.mix_actual || 0).toLocaleString()}
                    </span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#64748b' }}>kg mixed</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #f8fafc', fontSize: '0.75rem', color: '#64748b' }}>
                    <span>Factory Waste: <strong style={{ color: '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.factory_wastage_pct || 0).toFixed(2)}% ({Number(totals?.factory_wastage_kg || 0).toFixed(1)} kg)</strong></span>
                    <span>Factory 1st Grd: <strong style={{ color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.factory_first_grade_pct || 0).toFixed(2)}%</strong></span>
                  </div>
                </div>
              </div>
            </div>

            {/* DIVISION & FACTORY MONTHLY KPIS (1st Grade %, Compound/Div, Weight/Div, Factory Wastage %) */}
            <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)', marginBottom: '20px', overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid #f1f5f9', background: '#fafafa', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#0f172a', background: '#e2e8f0', padding: '2px 7px', borderRadius: '4px' }}>
                    MONTHLY PLANT SUMMARY
                  </span>
                  <h3 style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                    Division & Factory Monthly — 1st Grade %, Compound, Weight & Wastage ({analyticsData?.month_name} {analyticsData?.year})
                  </h3>
                </div>
                <div style={{ fontSize: '0.72rem', color: '#475569' }}>
                  Process Wastage Formula: <strong style={{ color: '#0f172a' }}>Process Waste / Total Mixing Compound × 100</strong>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1', color: '#475569', fontSize: '0.7rem', letterSpacing: '0.04em' }}>
                      <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: 800 }}>DIVISION</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800 }}>CURING (PCS)</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800 }}>1ST GRADE (PCS)</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800, color: '#059669' }}>% 1ST GRADE</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800, color: '#0369a1' }}>MIX COMPOUND (KG)</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800 }}>THEO COMP (KG)</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800, color: '#6d28d9' }}>ACTUAL WT (KG)</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800 }}>THEO WT (KG)</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800 }}>WT DIFF (KG)</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800, color: '#b91c1c' }}>PROCESS WASTE (KG)</th>
                      <th style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800, color: '#b91c1c' }}>% WASTAGE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {divisionSummary.map((d) => (
                      <tr key={d.key} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px 14px', fontWeight: 800, color: '#0f172a' }}>{d.name}</td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{Number(d.curing_pcs || 0).toLocaleString()}</td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                          {d.first_grade_pcs !== null && d.first_grade_pcs !== undefined ? Number(d.first_grade_pcs).toLocaleString() : '—'}
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800, color: '#059669', fontVariantNumeric: 'tabular-nums' }}>
                          {d.first_grade_pct !== null && d.first_grade_pct !== undefined ? `${Number(d.first_grade_pct).toFixed(2)}%` : '—'}
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800, color: '#0369a1', fontVariantNumeric: 'tabular-nums' }}>{Number(d.compound_actual_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', color: '#475569', fontVariantNumeric: 'tabular-nums' }}>{Number(d.compound_theo_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800, color: '#6d28d9', fontVariantNumeric: 'tabular-nums' }}>{Number(d.weight_actual_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', color: '#475569', fontVariantNumeric: 'tabular-nums' }}>{Number(d.weight_theo_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: (d.weight_diff_kg || 0) >= 0 ? '#059669' : '#dc2626', fontVariantNumeric: 'tabular-nums' }}>
                          {(d.weight_diff_kg || 0) >= 0 ? '+' : ''}{Number(d.weight_diff_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>{Number(d.wastage_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800, color: '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>{Number(d.wastage_pct || 0).toFixed(2)}%</td>
                      </tr>
                    ))}
                    <tr style={{ background: '#0f172a', color: '#ffffff', fontWeight: 800 }}>
                      <td style={{ padding: '11px 14px', color: '#38bdf8' }}>FACTORY TOTAL MONTHLY</td>
                      <td style={{ padding: '11px 12px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{Number(factoryTotals.total_curing_units ?? factoryTotals.total_curing_tyres ?? 0).toLocaleString()}</td>
                      <td style={{ padding: '11px 12px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{Number(factoryTotals.total_first_grade_units ?? factoryTotals.total_first_grade_tyres ?? 0).toLocaleString()}</td>
                      <td style={{ padding: '11px 12px', textAlign: 'right', color: '#34d399', fontVariantNumeric: 'tabular-nums' }}>{Number(factoryTotals.first_grade_pct || 0).toFixed(2)}%</td>
                      <td style={{ padding: '11px 12px', textAlign: 'right', color: '#38bdf8', fontVariantNumeric: 'tabular-nums' }}>{Number(factoryTotals.total_compound_actual_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td style={{ padding: '11px 12px', textAlign: 'right', color: '#cbd5e1', fontVariantNumeric: 'tabular-nums' }}>{Number(factoryTotals.total_compound_theo_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td style={{ padding: '11px 12px', textAlign: 'right', color: '#c4b5fd', fontVariantNumeric: 'tabular-nums' }}>{Number(factoryTotals.total_weight_actual_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td style={{ padding: '11px 12px', textAlign: 'right', color: '#cbd5e1', fontVariantNumeric: 'tabular-nums' }}>{Number(factoryTotals.total_weight_theo_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td style={{ padding: '11px 12px', textAlign: 'right', color: (factoryTotals.weight_diff_kg || 0) >= 0 ? '#34d399' : '#fca5a5', fontVariantNumeric: 'tabular-nums' }}>
                        {(factoryTotals.weight_diff_kg || 0) >= 0 ? '+' : ''}{Number(factoryTotals.weight_diff_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: '11px 12px', textAlign: 'right', color: '#fca5a5', fontVariantNumeric: 'tabular-nums' }}>{Number(factoryTotals.process_wastage_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td style={{ padding: '11px 14px', textAlign: 'right', color: '#fca5a5', fontVariantNumeric: 'tabular-nums' }}>{Number(factoryTotals.process_wastage_pct || 0).toFixed(2)}%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div style={{ padding: '10px 16px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', fontSize: '0.75rem', color: '#475569' }}>
                <div>
                  Separate Building &amp; Calender Fabric/Compound Scrap:{' '}
                  <strong style={{ color: '#b45309' }}>
                    {Number(factoryTotals.fabric_cal_scrap_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg ({Number(factoryTotals.fabric_cal_scrap_pct || 0).toFixed(2)}% of Mixing)
                  </strong>
                </div>
                <div>
                  Combined All-In Wastage + Scrap:{' '}
                  <strong style={{ color: '#0f172a' }}>
                    {Number(factoryTotals.all_in_scrap_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg ({Number(factoryTotals.all_in_scrap_pct || 0).toFixed(2)}%)
                  </strong>
                </div>
              </div>
            </div>

            {/* PRODUCTION RUN-RATE & VOLUMETRIC TRAJECTORY CHART */}
            <div style={{ background: '#fff', padding: '22px 24px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '24px', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h3 style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.01em' }}>
                      Manufacturing Volumetric Run-Rate &amp; Quality Trajectory • {analyticsData?.month_name} {analyticsData?.year}
                    </h3>
                    <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#0369a1', background: '#e0f2fe', padding: '2px 8px', borderRadius: '4px' }}>
                      LIVE DAILY SERIES
                    </span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '3px' }}>
                    Daily output across {liveStats.opDays} active operating days ({data?.days_in_month || trends.length} calendar days)
                  </div>
                </div>

                {/* Inline Telemetry Badge & Filter Buttons */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: '6px', background: '#f1f5f9', padding: '3px', borderRadius: '6px', border: '1px solid #e2e8f0', flexWrap: 'wrap' }}>
                    {[
                      { id: 'all', label: 'All Divisions' },
                      { id: 'first_grade_pct', label: '1st Grade %' },
                      { id: 'compound_div', label: 'Compound / Div' },
                      { id: 'cycle_tyre', label: 'Cycle Tyre' },
                      { id: 'auto_tyre', label: 'Auto Tyre' },
                      { id: 'tube', label: 'Tube' },
                      { id: 'mixing', label: 'Mixing Total (Kg)' },
                    ].map((btn) => (
                      <button
                        key={btn.id}
                        onClick={() => setChartMetric(btn.id)}
                        style={{
                          padding: '5px 12px',
                          borderRadius: '4px',
                          border: 'none',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: chartMetric === btn.id ? '#0f172a' : 'transparent',
                          color: chartMetric === btn.id ? '#ffffff' : '#64748b',
                          boxShadow: chartMetric === btn.id ? '0 1px 2px rgba(0,0,0,0.1)' : 'none',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Auxiliary telemetry strip above chart */}
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', padding: '8px 12px', background: '#f8fafc', borderRadius: '6px', border: '1px solid #f1f5f9', marginBottom: '16px', fontSize: '0.75rem', color: '#475569' }}>
                <div>Peak Day: <strong style={{ color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{liveStats.peak ? `${liveStats.peak.date} (${(liveStats.peak.total_tyres || 0).toLocaleString()} tyres)` : '—'}</strong></div>
                <div>•</div>
                <div>Operating Run-Rate: <strong style={{ color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{liveStats.tyreMean.toLocaleString()} tyres/op day</strong></div>
                <div>•</div>
                <div>Total Factory Tyres: <strong style={{ color: '#2563eb', fontVariantNumeric: 'tabular-nums' }}>{liveStats.totalTyres.toLocaleString()} units ({Number(totals?.factory_tyre_first_grade_pct || 0).toFixed(2)}% 1st)</strong></div>
                <div>•</div>
                <div>Total Tubes: <strong style={{ color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{(totals?.tb_cur_prod_num || 0).toLocaleString()} units ({Number(totals?.tb_cur_first_grade_pct || 0).toFixed(2)}% 1st — JT/MLD)</strong></div>
              </div>

              <div style={{ height: '320px', width: '100%' }}>
                {chartData && <Line data={chartData} options={chartOptions} />}
              </div>
            </div>

            {/* DAILY % 1ST GRADE, COMPOUND & WEIGHT LEDGER (ACTIVE OPERATING DAYS) */}
            <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)', marginBottom: '24px', overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid #f1f5f9', background: '#fafafa', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#059669', background: '#ecfdf5', padding: '2px 7px', borderRadius: '4px' }}>
                    DAILY QUALITY &amp; MATERIAL
                  </span>
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                    Daily % 1st Grade, Division Compound &amp; Weight Breakdown
                  </h4>
                </div>
                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                  Showing {liveStats.opDays} days with production/mixing activity
                </span>
              </div>
              <div style={{ overflowX: 'auto', maxHeight: '340px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                  <thead style={{ position: 'sticky', top: 0, background: '#f8fafc', zIndex: 5 }}>
                    <tr style={{ borderBottom: '2px solid #cbd5e1', color: '#475569', fontSize: '0.69rem' }}>
                      <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 800 }}>DATE</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800 }}>CT CURING</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800 }}>CT 1ST GRD</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800, color: '#2563eb' }}>CT 1ST %</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800 }}>AT CURING</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800 }}>AT 1ST GRD</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800, color: '#ea580c' }}>AT 1ST %</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800 }}>TB CURING</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800 }}>TB 1ST (JT/MLD)</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800, color: '#0284c7' }}>TB 1ST %</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800, color: '#059669' }}>FACTORY 1ST %</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800 }}>MIX CT / AT / TB (KG)</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800 }}>WT ACTUAL / THEO (KG)</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 800, color: '#b91c1c' }}>WASTE %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trends.filter((t) => (t.total_tyres || 0) > 0 || (t.tube || 0) > 0 || (t.mixing_kg || 0) > 0).map((t, i) => (
                      <tr key={t.date} style={{ borderBottom: '1px solid #f1f5f9', background: i % 2 === 0 ? '#fff' : '#fafafa' }}>
                        <td style={{ padding: '7px 12px', fontWeight: 700, color: '#0f172a' }}>{t.date} ({t.day})</td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{(t.cycle_tyre || 0).toLocaleString()}</td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{(t.ct_first_grade || 0).toLocaleString()}</td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800, color: '#2563eb', fontVariantNumeric: 'tabular-nums' }}>{t.cycle_tyre > 0 ? `${Number(t.ct_first_grade_pct || 0).toFixed(2)}%` : '—'}</td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{(t.auto_tyre || 0).toLocaleString()}</td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{(t.at_first_grade || 0).toLocaleString()}</td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800, color: '#ea580c', fontVariantNumeric: 'tabular-nums' }}>{t.auto_tyre > 0 ? `${Number(t.at_first_grade_pct || 0).toFixed(2)}%` : '—'}</td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{(t.tube || 0).toLocaleString()}</td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{(t.tb_first_grade || 0).toLocaleString()}</td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800, color: '#0284c7', fontVariantNumeric: 'tabular-nums' }}>{t.tube > 0 ? `${Number(t.tb_first_grade_pct || 0).toFixed(2)}%` : '—'}</td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800, color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{(t.total_units || t.total_tyres) > 0 ? `${Number(t.factory_first_grade_pct || 0).toFixed(2)}%` : '—'}</td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: '#334155' }}>
                          {Number(t.mix_ct_kg || 0).toFixed(0)} / {Number(t.mix_at_kg || 0).toFixed(0)} / {Number(t.mix_tb_kg || 0).toFixed(0)}
                        </td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: '#334155' }}>
                          {Number(t.factory_wt_actual || 0).toFixed(1)} / {Number(t.factory_wt_theo || 0).toFixed(1)}
                        </td>
                        <td style={{ padding: '7px 12px', textAlign: 'right', fontWeight: 800, color: '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>
                          {(t.mixing_kg || 0) > 0 ? `${Number(t.factory_wastage_pct || 0).toFixed(2)}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* DUAL INDUSTRIAL OPERATIONAL PANELS (Linear / Bloomberg Terminal Architecture) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(440px, 1fr))', gap: '20px', marginBottom: '24px' }}>
              
              {/* Panel A: Physical Compound Mass Balance Sheet */}
              <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)', overflow: 'hidden' }}>
                <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', background: '#fafafa', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0369a1', background: '#e0f2fe', padding: '2px 7px', borderRadius: '4px' }}>
                      MASS BALANCE
                    </span>
                    <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      Physical Compound Ledger &amp; Process Wastage
                    </h4>
                  </div>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: (totals?.factory_wastage_pct || 0) <= 3.5 ? '#059669' : '#b45309', background: (totals?.factory_wastage_pct || 0) <= 3.5 ? '#ecfdf5' : '#fffbeb', padding: '2px 8px', borderRadius: '4px' }}>
                    WASTE: {Number(totals?.factory_wastage_pct || 0).toFixed(2)}% (TARGET &lt;3.5%)
                  </span>
                </div>

                <div style={{ padding: '16px 20px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                    <tbody>
                      <tr style={{ borderBottom: '1px solid #f8fafc' }}>
                        <td style={{ padding: '8px 0', color: '#475569' }}>Total Mixing Compound Output</td>
                        <td style={{ padding: '8px 0', textAlign: 'right', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                          {Number(plantSum?.mixing?.actual_mixed_kg ?? totals?.mix_actual ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg
                        </td>
                        <td style={{ padding: '8px 0 8px 12px', textAlign: 'right', color: '#64748b', fontSize: '0.72rem' }}>100.0%</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #f8fafc' }}>
                        <td style={{ padding: '8px 0', color: '#475569' }}>Theoretical Compound Consumption (CT + AT + Tube)</td>
                        <td style={{ padding: '8px 0', textAlign: 'right', fontWeight: 700, color: '#0284c7', fontVariantNumeric: 'tabular-nums', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                          {Number(plantSum?.mixing?.theoretical_demand_kg ?? totals?.factory_theo_comp ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg
                        </td>
                        <td style={{ padding: '8px 0 8px 12px', textAlign: 'right', color: '#64748b', fontSize: '0.72rem' }}>Theo</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #f8fafc' }}>
                        <td style={{ padding: '8px 0', color: '#475569' }}>Factory Process Wastage (CT + AT + Tube)</td>
                        <td style={{ padding: '8px 0', textAlign: 'right', fontWeight: 800, color: '#b91c1c', fontVariantNumeric: 'tabular-nums', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                          {Number(totals?.factory_wastage_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg
                        </td>
                        <td style={{ padding: '8px 0 8px 12px', textAlign: 'right', color: '#b91c1c', fontSize: '0.72rem', fontWeight: 700 }}>{Number(totals?.factory_wastage_pct || 0).toFixed(2)}%</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #f8fafc' }}>
                        <td style={{ padding: '8px 0', color: '#475569' }}>Fabric &amp; Calender Scrap (Separate Ledger)</td>
                        <td style={{ padding: '8px 0', textAlign: 'right', fontWeight: 700, color: '#d97706', fontVariantNumeric: 'tabular-nums', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                          {Number(totals?.fab_cal_scrap_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg
                        </td>
                        <td style={{ padding: '8px 0 8px 12px', textAlign: 'right', color: '#d97706', fontSize: '0.72rem', fontWeight: 700 }}>{Number(totals?.fab_cal_scrap_pct || 0).toFixed(2)}%</td>
                      </tr>
                      <tr style={{ borderTop: '2px solid #e2e8f0', background: '#f8fafc' }}>
                        <td style={{ padding: '10px 8px', fontWeight: 800, color: '#0f172a' }}>Mixing Balance vs Theoretical Demand</td>
                        <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 900, color: (plantSum?.mixing?.buffer_generated_kg || 0) >= 0 ? '#059669' : '#dc2626', fontVariantNumeric: 'tabular-nums', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                          {Number(plantSum?.mixing?.buffer_generated_kg || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg
                        </td>
                        <td style={{ padding: '10px 8px 10px 12px', textAlign: 'right', color: '#059669', fontSize: '0.72rem', fontWeight: 800 }}>Var</td>
                      </tr>
                    </tbody>
                  </table>

                  {/* Scrap Micro Ledger */}
                  <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', letterSpacing: '0.04em', textTransform: 'uppercase', marginBottom: '8px' }}>
                      DIVISION WASTAGE &amp; SCRAP SUB-LEDGER (KG)
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', textAlign: 'center' }}>
                      <div style={{ background: '#f8fafc', padding: '6px 8px', borderRadius: '4px', border: '1px solid #f1f5f9' }}>
                        <div style={{ fontSize: '0.65rem', color: '#64748b' }}>CT WASTE</div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.ct_wastage_kg || 0).toFixed(1)}</div>
                      </div>
                      <div style={{ background: '#f8fafc', padding: '6px 8px', borderRadius: '4px', border: '1px solid #f1f5f9' }}>
                        <div style={{ fontSize: '0.65rem', color: '#64748b' }}>AT WASTE</div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.at_wastage_kg || 0).toFixed(1)}</div>
                      </div>
                      <div style={{ background: '#f8fafc', padding: '6px 8px', borderRadius: '4px', border: '1px solid #f1f5f9' }}>
                        <div style={{ fontSize: '0.65rem', color: '#64748b' }}>TUBE WASTE</div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.tb_cur_wastage || 0).toFixed(1)}</div>
                      </div>
                      <div style={{ background: '#f8fafc', padding: '6px 8px', borderRadius: '4px', border: '1px solid #f1f5f9' }}>
                        <div style={{ fontSize: '0.65rem', color: '#64748b' }}>FAB / CAL SCRAP</div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#d97706', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.fab_cal_scrap_kg || 0).toFixed(1)}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Panel B: Plant Operations Yield & WIP Matrix */}
              <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)', overflow: 'hidden' }}>
                <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', background: '#fafafa', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#2563eb', background: '#eff6ff', padding: '2px 7px', borderRadius: '4px' }}>
                      YIELD MATRIX
                    </span>
                    <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      Plant Division Throughput &amp; WIP Buffer
                    </h4>
                  </div>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#2563eb', background: '#eff6ff', padding: '2px 8px', borderRadius: '4px' }}>
                    4 ACTIVE DIVISIONS
                  </span>
                </div>

                <div style={{ padding: '16px 20px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#64748b', fontSize: '0.7rem', letterSpacing: '0.04em' }}>
                        <th style={{ textAlign: 'left', paddingBottom: '8px', fontWeight: 800 }}>DIVISION</th>
                        <th style={{ textAlign: 'right', paddingBottom: '8px', fontWeight: 800 }}>CURING</th>
                        <th style={{ textAlign: 'right', paddingBottom: '8px', fontWeight: 800 }}>PACKED</th>
                        <th style={{ textAlign: 'right', paddingBottom: '8px', fontWeight: 800 }}>1ST GRADE %</th>
                        <th style={{ textAlign: 'right', paddingBottom: '8px', fontWeight: 800 }}>PACK YIELD / WIP</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr style={{ borderBottom: '1px solid #f8fafc' }}>
                        <td style={{ padding: '10px 0', fontWeight: 700, color: '#0f172a' }}>Cycle Tyre</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 800, color: '#2563eb', fontVariantNumeric: 'tabular-nums' }}>{(totals?.ct_cur_prod_num || 0).toLocaleString()}</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 700, color: '#334155', fontVariantNumeric: 'tabular-nums' }}>{(totals?.ct_cur_pack_num || 0).toLocaleString()}</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 800, color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.ct_cur_first_grade_pct || 0).toFixed(2)}%</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 700, color: '#d97706', fontVariantNumeric: 'tabular-nums' }}>
                          {Number(plantSum?.cycle_tyre?.packing_efficiency_pct || 0).toFixed(1)}% ({((totals?.ct_cur_prod_num || 0) - (totals?.ct_cur_pack_num || 0)) >= 0 ? '+' : ''}{((totals?.ct_cur_prod_num || 0) - (totals?.ct_cur_pack_num || 0)).toLocaleString()})
                        </td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #f8fafc' }}>
                        <td style={{ padding: '10px 0', fontWeight: 700, color: '#0f172a' }}>Auto Tyre</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 800, color: '#ea580c', fontVariantNumeric: 'tabular-nums' }}>{(totals?.at_cur_prod_num || 0).toLocaleString()}</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 700, color: '#334155', fontVariantNumeric: 'tabular-nums' }}>{(totals?.at_cur_pack_num || 0).toLocaleString()}</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 800, color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.at_cur_first_grade_pct || 0).toFixed(2)}%</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', color: (mom?.auto_tyre_curing?.pct || 0) >= 0 ? '#059669' : '#dc2626', fontWeight: 700 }}>
                          MoM {mom?.auto_tyre_curing ? `${mom.auto_tyre_curing.pct >= 0 ? '+' : ''}${mom.auto_tyre_curing.pct}%` : '—'}
                        </td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #f8fafc' }}>
                        <td style={{ padding: '10px 0', fontWeight: 700, color: '#0f172a' }}>Cycle Tube</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 800, color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{(totals?.tb_cur_prod_num || 0).toLocaleString()}</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 700, color: '#334155', fontVariantNumeric: 'tabular-nums' }}>{(totals?.tb_pck_pack_prod || 0).toLocaleString()}</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 800, color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{Number(totals?.tb_cur_first_grade_pct || 0).toFixed(2)}%</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', color: '#059669', fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>100.0%</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #f8fafc' }}>
                        <td style={{ padding: '10px 0', fontWeight: 700, color: '#0f172a' }}>Mixing Compound</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 800, color: '#0284c7', fontVariantNumeric: 'tabular-nums' }}>{Math.round(totals?.mix_actual || 0).toLocaleString()} kg</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 700, color: '#334155', fontVariantNumeric: 'tabular-nums' }}>{Math.round(totals?.factory_theo_comp || 0).toLocaleString()} kg theo</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', color: '#b91c1c', fontWeight: 700 }}>{Number(totals?.factory_wastage_pct || 0).toFixed(2)}% waste</td>
                        <td style={{ padding: '10px 0', textAlign: 'right', color: '#0369a1', fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>{Number(totals?.factory_wastage_kg || 0).toFixed(1)} kg</td>
                      </tr>
                    </tbody>
                  </table>

                  <div style={{ marginTop: '12px', padding: '8px 10px', background: '#f8fafc', borderRadius: '4px', border: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: '#64748b' }}>
                    <span>Total Factory Tyre Output: <strong style={{ color: '#0f172a' }}>{liveStats.totalTyres.toLocaleString()} pcs</strong></span>
                    <span>Factory Actual Weight: <strong style={{ color: '#6d28d9' }}>{Number(totals?.factory_wt_actual || 0).toLocaleString()} kg (Theo: {Number(totals?.factory_wt_theo || 0).toLocaleString()} kg)</strong></span>
                  </div>
                </div>
              </div>

            </div>

            {/* DUAL STATISTICAL QUALITY GATE & EXECUTIVE DIRECTIVES */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(440px, 1fr))', gap: '20px', marginBottom: '32px' }}>
              
              {/* Box 1: Statistical 2-Sigma Anomaly Radar */}
              <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)', padding: '20px 22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px', marginBottom: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', background: '#f1f5f9', padding: '2px 7px', borderRadius: '4px' }}>
                      QUALITY GATE
                    </span>
                    <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      Statistical Anomaly Radar (2-Sigma Quality Filter)
                    </h4>
                  </div>
                  <span style={{
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    color: anomalies.length === 0 ? '#059669' : '#b45309',
                    background: anomalies.length === 0 ? '#ecfdf5' : '#fffbeb',
                    padding: '2px 8px',
                    borderRadius: '4px',
                  }}>
                    {anomalies.length === 0 ? `${liveStats.opDays}/${liveStats.opDays} OP DAYS STABLE` : `${anomalies.length} ALERTS FLAGGED`}
                  </span>
                </div>

                {anomalies.length === 0 ? (
                  <div style={{ padding: '14px 16px', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#059669', fontWeight: 800, fontSize: '0.82rem' }}>
                      <span>✓</span> All Manufacturing Channels Operating Within Normal Control Limits
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '6px', lineHeight: 1.5 }}>
                      Zero 2.0-sigma volume drops or scrap anomalies detected across {liveStats.opDays} active operating days (Mean: {liveStats.tyreMean.toLocaleString()} tyres/day, σ = {liveStats.tyreSigma.toLocaleString()}, UCL: {liveStats.ucl2Sigma.toLocaleString()} units).
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '150px', overflowY: 'auto' }}>
                    {anomalies.map((an, idx) => (
                      <div key={idx} style={{ padding: '10px 12px', background: '#fffbeb', borderRadius: '6px', border: '1px solid #fde68a' }}>
                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#92400e' }}>{an.title}</div>
                        <div style={{ fontSize: '0.72rem', color: '#78350f', marginTop: '2px' }}>{an.detail}</div>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '12px', textAlign: 'center', fontSize: '0.72rem' }}>
                  <div style={{ background: '#f8fafc', padding: '6px', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                    <div style={{ color: '#64748b' }}>MEAN RUN-RATE</div>
                    <div style={{ fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{liveStats.tyreMean.toLocaleString()} /day</div>
                  </div>
                  <div style={{ background: '#f8fafc', padding: '6px', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                    <div style={{ color: '#64748b' }}>SIGMA (σ)</div>
                    <div style={{ fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{liveStats.tyreSigma.toLocaleString()} units</div>
                  </div>
                  <div style={{ background: '#f8fafc', padding: '6px', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                    <div style={{ color: '#64748b' }}>UPPER LIMIT</div>
                    <div style={{ fontWeight: 800, color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{liveStats.ucl2Sigma.toLocaleString()} units</div>
                  </div>
                </div>
              </div>

              {/* Box 2: Executive Management Directives */}
              <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)', padding: '20px 22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px', marginBottom: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0f172a', background: '#e2e8f0', padding: '2px 7px', borderRadius: '4px' }}>
                      DIRECTIVES
                    </span>
                    <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      Executive Operations Directives
                    </h4>
                  </div>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b' }}>
                    DATA GROUNDED
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {recommendations.slice(0, 3).map((rec, i) => (
                    <div key={i} style={{ padding: '10px 12px', borderRadius: '6px', background: '#f8fafc', border: '1px solid #f1f5f9' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>
                          {rec.category}
                        </span>
                        <span style={{
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          padding: '1px 6px',
                          borderRadius: '4px',
                          background: rec.badge_color === 'emerald' ? '#ecfdf5' : (rec.badge_color === 'amber' ? '#fffbeb' : '#eff6ff'),
                          color: rec.badge_color === 'emerald' ? '#059669' : (rec.badge_color === 'amber' ? '#b45309' : '#1d4ed8'),
                        }}>
                          {rec.badge}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                        {rec.headline}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#475569', marginTop: '2px', lineHeight: 1.4 }}>
                        {rec.text}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>
        ) : activeTab === 'breakdown' ? (
          <PlantBreakdownView
            breakdownData={breakdownData}
            loading={loading}
            month={month}
            onMonthChange={setMonth}
          />
        ) : activeTab === 'monthly' ? (
          /* =========================================================================
             TAB 2: MONTHLY ROLLUP SUMMARY (Sheet1)
             ========================================================================= */
          <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
              <div>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                  Department Monthly Rollup Summary — {data?.month_name} {data?.year}
                </h3>
                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
                  Consolidated departmental manpower, overtime hours, and throughput efficiency
                </div>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                    <th style={{ padding: '12px 18px', fontWeight: 800, color: '#475569' }}>DEPARTMENT</th>
                    <th style={{ padding: '12px 18px', fontWeight: 800, color: '#475569', textAlign: 'right' }}>TOTAL MANPOWER</th>
                    <th style={{ padding: '12px 18px', fontWeight: 800, color: '#475569', textAlign: 'right' }}>TOTAL OVERTIME (HRS)</th>
                    <th style={{ padding: '12px 18px', fontWeight: 800, color: '#475569', textAlign: 'right' }}>AVE. ATTENDANCE</th>
                    <th style={{ padding: '12px 18px', fontWeight: 800, color: '#475569', textAlign: 'right' }}>TOTAL PRODUCTION</th>
                    <th style={{ padding: '12px 18px', fontWeight: 800, color: '#475569', textAlign: 'right' }}>AVG OUTPUT / WORKER</th>
                  </tr>
                </thead>
                <tbody>
                  {summaryData?.departments?.map((dept, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9', background: idx % 2 === 0 ? '#fff' : '#fcfcfd' }}>
                      <td style={{ padding: '12px 18px', fontWeight: 700, color: '#0f172a' }}>{dept.name}</td>
                      <td style={{ padding: '12px 18px', textAlign: 'right', fontWeight: 600, color: '#334155', fontVariantNumeric: 'tabular-nums' }}>{dept.manpower_total}</td>
                      <td style={{ padding: '12px 18px', textAlign: 'right', fontWeight: 600, color: '#d97706', fontVariantNumeric: 'tabular-nums' }}>{dept.ot_total}</td>
                      <td style={{ padding: '12px 18px', textAlign: 'right', fontWeight: 600, color: '#2563eb', fontVariantNumeric: 'tabular-nums' }}>{dept.ave_att}</td>
                      <td style={{ padding: '12px 18px', textAlign: 'right', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{dept.prod_units}</td>
                      <td style={{ padding: '12px 18px', textAlign: 'right', fontWeight: 800, color: '#059669', fontVariantNumeric: 'tabular-nums' }}>{dept.avg_per_manpower}</td>
                    </tr>
                  ))}
                  {/* Totals row */}
                  <tr style={{ background: '#f1f5f9', borderTop: '2px solid #cbd5e1', fontWeight: 900 }}>
                    <td style={{ padding: '14px 18px', color: '#0f172a' }}>TOTAL PLANT</td>
                    <td style={{ padding: '14px 18px', textAlign: 'right', color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{summaryData?.total_manpower}</td>
                    <td style={{ padding: '14px 18px', textAlign: 'right', color: '#d97706', fontVariantNumeric: 'tabular-nums' }}>{summaryData?.total_ot}</td>
                    <td style={{ padding: '14px 18px', textAlign: 'right', color: '#2563eb', fontVariantNumeric: 'tabular-nums' }}>{summaryData?.total_ave_att}</td>
                    <td style={{ padding: '14px 18px', textAlign: 'right', color: '#059669' }}>-</td>
                    <td style={{ padding: '14px 18px', textAlign: 'right', color: '#7c3aed' }}>-</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* =========================================================================
             TAB 3: COMPLETE 78-COLUMN DAILY TRACKING SHEET (Refined Industrial Chrome)
             ========================================================================= */
          <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a' }}>
                  Daily Manufacturing Tracking Sheet — {data?.month_name} {data?.year}
                </span>
                <span style={{ fontSize: '0.72rem', background: '#e2e8f0', color: '#334155', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                  {rows.length} Working Days
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Click <span style={{ color: '#2563eb', fontWeight: 700 }}>Edit</span> in any row to log manual scrap, building count, or mixing variation
              </div>
            </div>

            <div style={{ overflowX: 'auto', maxHeight: '72vh' }}>
              <table style={{ borderCollapse: 'separate', borderSpacing: 0, fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                {/* TIER 1 HEADER: Department Groups */}
                <thead>
                  <tr style={{ position: 'sticky', top: 0, zIndex: 12 }}>
                    <th style={{ position: 'sticky', left: 0, zIndex: 20, background: '#0f172a', color: '#fff', padding: '9px 12px', borderRight: '2px solid #334155', fontWeight: 900, minWidth: '90px' }}>
                      DATE
                    </th>
                    <th style={{ position: 'sticky', left: '90px', zIndex: 20, background: '#0f172a', color: '#fff', padding: '9px 10px', borderRight: '2px solid #334155', fontWeight: 900, minWidth: '45px' }}>
                      DAY
                    </th>
                    <th style={{ background: '#1e293b', color: '#fff', padding: '9px 10px', fontWeight: 800, minWidth: '55px', textAlign: 'center' }}>
                      EDIT
                    </th>

                    {/* Department Super Headers */}
                    {DEPT_SUPER_HEADERS.map((dh, i) => (
                      <th
                        key={i}
                        colSpan={dh.span}
                        style={{
                          background: dh.bg,
                          color: dh.color,
                          padding: '9px 10px',
                          textAlign: 'center',
                          fontWeight: 800,
                          fontSize: '0.72rem',
                          letterSpacing: '0.04em',
                          borderRight: '2px solid #cbd5e1',
                          borderBottom: '1px solid #cbd5e1',
                        }}
                      >
                        {dh.label}
                      </th>
                    ))}
                  </tr>

                  {/* TIER 2 HEADER: Column Names */}
                  <tr style={{ position: 'sticky', top: '35px', zIndex: 11, background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                    <th style={{ position: 'sticky', left: 0, zIndex: 20, background: '#f1f5f9', padding: '7px 8px', borderRight: '2px solid #cbd5e1' }}></th>
                    <th style={{ position: 'sticky', left: '90px', zIndex: 20, background: '#f1f5f9', padding: '7px 8px', borderRight: '2px solid #cbd5e1' }}></th>
                    <th style={{ background: '#f1f5f9', padding: '7px 8px', borderRight: '1px solid #e2e8f0' }}></th>

                    {/* WORK SHOP */}
                    <th style={thStyle}>MP</th>
                    <th style={thStyle}>OT</th>
                    <th style={{ ...thStyle, borderRight: '2px solid #cbd5e1' }}>AVE. ATT.</th>

                    {/* BOILER */}
                    <th style={thStyle}>MP</th>
                    <th style={thStyle}>OT</th>
                    <th style={{ ...thStyle, borderRight: '2px solid #cbd5e1' }}>AVE. ATT.</th>

                    {/* MIXING */}
                    <th style={thStyle}>MP</th>
                    <th style={thStyle}>OT</th>
                    <th style={thStyle}>AVE. ATT.</th>
                    <th style={{ ...thStyle, background: '#eff6ff', color: '#1d4ed8' }}>CT KG</th>
                    <th style={{ ...thStyle, background: '#fff7ed', color: '#c2410c' }}>AT KG</th>
                    <th style={{ ...thStyle, background: '#ecfdf5', color: '#047857' }}>TB KG</th>
                    <th style={{ ...thStyle, background: '#f0f9ff' }}>ACTUAL</th>
                    <th style={{ ...thStyle, background: '#f0f9ff', fontWeight: 800 }}>FINAL</th>
                    <th style={{ ...thStyle, background: '#f0f9ff', borderRight: '2px solid #cbd5e1' }}>VARIATION</th>

                    {/* CALENDER */}
                    <th style={thStyle}>MP</th>
                    <th style={thStyle}>OT</th>
                    <th style={thStyle}>AVE. ATT.</th>
                    <th style={{ ...thStyle, background: '#fefce8' }}>PROD KG</th>
                    <th style={{ ...thStyle, background: '#fefce8' }}>FAB SCRAP</th>
                    <th style={{ ...thStyle, background: '#fefce8', borderRight: '2px solid #cbd5e1' }}>COM SCRAP</th>

                    {/* CT BUILDING */}
                    <th style={thStyle}>MP</th>
                    <th style={thStyle}>OT</th>
                    <th style={thStyle}>AVE. ATT.</th>
                    <th style={{ ...thStyle, background: '#f0fdf4' }}>PROD KG</th>
                    <th style={{ ...thStyle, background: '#f0fdf4', borderRight: '2px solid #cbd5e1' }}>FAB SCRAP</th>

                    {/* CT CURING */}
                    <th style={thStyle}>MP</th>
                    <th style={thStyle}>OT</th>
                    <th style={thStyle}>AVE. ATT.</th>
                    <th style={{ ...thStyle, background: '#eff6ff', fontWeight: 900, color: '#1e40af' }}>PROD NUM</th>
                    <th style={{ ...thStyle, background: '#ecfdf5', color: '#047857' }}>1ST GRD</th>
                    <th style={{ ...thStyle, background: '#ecfdf5', fontWeight: 900, color: '#047857' }}>1ST %</th>
                    <th style={thStyle}>PACK NUM</th>
                    <th style={thStyle}>THEO KG</th>
                    <th style={thStyle}>THEO COMP</th>
                    <th style={thStyle}>PACKING KG</th>
                    <th style={thStyle}>VARIATION</th>
                    <th style={{ ...thStyle, color: '#b91c1c' }}>WASTE KG</th>
                    <th style={thStyle}>REJECTION</th>
                    <th style={thStyle}>AVG PROD</th>
                    <th style={thStyle}>AVG THEO</th>
                    <th style={{ ...thStyle, borderRight: '2px solid #cbd5e1' }}>AVG PACK</th>

                    {/* CT PACKING */}
                    <th style={thStyle}>MP</th>
                    <th style={thStyle}>OT</th>
                    <th style={thStyle}>AVE. ATT.</th>
                    <th style={{ ...thStyle, background: '#faf5ff', fontWeight: 900, color: '#6d28d9' }}>PROD NUM</th>
                    <th style={thStyle}>PROD KG</th>
                    <th style={thStyle}>AVG PROD</th>
                    <th style={{ ...thStyle, borderRight: '2px solid #cbd5e1' }}>AVG KG</th>

                    {/* AT BUILDING */}
                    <th style={thStyle}>MP</th>
                    <th style={thStyle}>OT</th>
                    <th style={thStyle}>AVE. ATT.</th>
                    <th style={{ ...thStyle, background: '#fef2f2', fontWeight: 900, color: '#991b1b' }}>PROD NUM</th>
                    <th style={{ ...thStyle, background: '#fef2f2', borderRight: '2px solid #cbd5e1' }}>FAB SCRAP</th>

                    {/* AT CURING */}
                    <th style={thStyle}>MP</th>
                    <th style={thStyle}>OT</th>
                    <th style={thStyle}>AVE. ATT.</th>
                    <th style={{ ...thStyle, background: '#fff7ed', fontWeight: 900, color: '#c2410c' }}>CURING PROD</th>
                    <th style={{ ...thStyle, background: '#ecfdf5', color: '#047857' }}>1ST GRD</th>
                    <th style={{ ...thStyle, background: '#ecfdf5', fontWeight: 900, color: '#047857' }}>1ST %</th>
                    <th style={thStyle}>PACKING NUM</th>
                    <th style={thStyle}>THEO KG</th>
                    <th style={thStyle}>THEO COMP</th>
                    <th style={thStyle}>PACKING KG</th>
                    <th style={thStyle}>VARIATION</th>
                    <th style={{ ...thStyle, color: '#b91c1c' }}>WASTE KG</th>
                    <th style={thStyle}>REJECTION</th>
                    <th style={thStyle}>AVG PROD</th>
                    <th style={thStyle}>AVG THEO</th>
                    <th style={{ ...thStyle, borderRight: '2px solid #cbd5e1' }}>AVG PACK</th>

                    {/* TUBE CURING */}
                    <th style={thStyle}>MP</th>
                    <th style={thStyle}>OT</th>
                    <th style={thStyle}>AVE. ATT.</th>
                    <th style={{ ...thStyle, background: '#f0fdf4', fontWeight: 900, color: '#15803d' }}>PROD NUM</th>
                    <th style={{ ...thStyle, background: '#ecfdf5', color: '#047857' }}>1ST (JT/MLD)</th>
                    <th style={{ ...thStyle, background: '#fffbeb', color: '#b45309' }}>2ND (FT)</th>
                    <th style={{ ...thStyle, background: '#fef2f2', color: '#b91c1c' }}>3RD (CROWN)</th>
                    <th style={{ ...thStyle, background: '#ecfdf5', fontWeight: 900, color: '#047857' }}>1ST %</th>
                    <th style={{ ...thStyle, borderRight: '2px solid #cbd5e1' }}>AVG PROD</th>

                    {/* TUBE PACKING */}
                    <th style={thStyle}>MP</th>
                    <th style={thStyle}>OT</th>
                    <th style={thStyle}>AVE. ATT.</th>
                    <th style={{ ...thStyle, background: '#ecfeff', fontWeight: 900, color: '#0e7490' }}>PACK PROD</th>
                    <th style={thStyle}>THEO WT</th>
                    <th style={thStyle}>PACK KG</th>
                    <th style={thStyle}>THEO COMP</th>
                    <th style={{ ...thStyle, color: '#b91c1c' }}>SCRAP</th>
                    <th style={thStyle}>AVG PROD</th>
                    <th style={{ ...thStyle, borderRight: '2px solid #cbd5e1' }}>AVG KG</th>

                    {/* TOTAL PLANT */}
                    <th style={{ ...thStyle, background: '#0f172a', color: '#34d399', fontWeight: 800 }}>1ST GRD %</th>
                    <th style={{ ...thStyle, background: '#0f172a', color: '#c4b5fd', fontWeight: 800 }}>WT ACT</th>
                    <th style={{ ...thStyle, background: '#0f172a', color: '#cbd5e1', fontWeight: 800 }}>WT THEO</th>
                    <th style={{ ...thStyle, background: '#0f172a', color: '#fca5a5', fontWeight: 800 }}>WASTE %</th>
                    <th style={{ ...thStyle, background: '#0f172a', color: '#fff', fontWeight: 800 }}>TOTAL MP</th>
                    <th style={{ ...thStyle, background: '#0f172a', color: '#fff', fontWeight: 800 }}>TOTAL OT</th>
                    <th style={{ ...thStyle, background: '#0f172a', color: '#38bdf8', fontWeight: 900 }}>TOTAL AVE</th>
                  </tr>
                </thead>

                <tbody>
                  {rows.map((r, idx) => {
                    const rowBg = idx % 2 === 0 ? '#ffffff' : '#fcfcfd';
                    const isSunday = r.day === 'Sun';
                    return (
                      <tr
                        key={r.date}
                        style={{
                          backgroundColor: isSunday ? '#f1f5f9' : rowBg,
                          borderBottom: '1px solid #f1f5f9',
                          transition: 'background-color 0.1s ease',
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f1f5f9'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = isSunday ? '#f1f5f9' : rowBg; }}
                      >
                        {/* Sticky Date */}
                        <td style={{ position: 'sticky', left: 0, zIndex: 10, background: isSunday ? '#e2e8f0' : (idx % 2 === 0 ? '#ffffff' : '#fcfcfd'), padding: '6px 10px', borderRight: '2px solid #cbd5e1', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                          {r.date}
                        </td>
                        <td style={{ position: 'sticky', left: '90px', zIndex: 10, background: isSunday ? '#e2e8f0' : (idx % 2 === 0 ? '#ffffff' : '#fcfcfd'), padding: '6px 8px', borderRight: '2px solid #cbd5e1', fontWeight: 800, color: isSunday ? '#dc2626' : '#475569' }}>
                          {r.day}
                        </td>
                        <td style={{ padding: '6px 8px', borderRight: '1px solid #e2e8f0', textAlign: 'center' }}>
                          <button
                            onClick={() => handleOpenEdit(r)}
                            style={{
                              background: '#f8fafc',
                              border: '1px solid #cbd5e1',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              color: '#2563eb',
                              cursor: 'pointer',
                            }}
                          >
                            Edit
                          </button>
                        </td>

                        {/* WORK SHOP */}
                        <td style={tdStyle(r.ws_mp)}>{r.ws_mp || '-'}</td>
                        <td style={tdStyle(r.ws_ot)}>{r.ws_ot || '-'}</td>
                        <td style={{ ...tdStyle(r.ws_ave), borderRight: '2px solid #cbd5e1' }}>{r.ws_ave || '-'}</td>

                        {/* BOILER */}
                        <td style={tdStyle(r.bo_mp)}>{r.bo_mp || '-'}</td>
                        <td style={tdStyle(r.bo_ot)}>{r.bo_ot || '-'}</td>
                        <td style={{ ...tdStyle(r.bo_ave), borderRight: '2px solid #cbd5e1' }}>{r.bo_ave || '-'}</td>

                        {/* MIXING */}
                        <td style={tdStyle(r.mix_mp)}>{r.mix_mp || '-'}</td>
                        <td style={tdStyle(r.mix_ot)}>{r.mix_ot || '-'}</td>
                        <td style={tdStyle(r.mix_ave)}>{r.mix_ave || '-'}</td>
                        <td style={{ ...tdStyle(r.mix_ct_kg), color: '#1d4ed8' }}>{fmtNum(r.mix_ct_kg)}</td>
                        <td style={{ ...tdStyle(r.mix_at_kg), color: '#c2410c' }}>{fmtNum(r.mix_at_kg)}</td>
                        <td style={{ ...tdStyle(r.mix_tb_kg), color: '#047857' }}>{fmtNum(r.mix_tb_kg)}</td>
                        <td style={tdStyle(r.mix_actual)}>{fmtNum(r.mix_actual)}</td>
                        <td style={{ ...tdStyle(r.mix_final), fontWeight: 700, color: '#0369a1' }}>{fmtNum(r.mix_final)}</td>
                        <td style={{ ...tdStyle(r.mix_variation), borderRight: '2px solid #cbd5e1' }}>{fmtNum(r.mix_variation)}</td>

                        {/* CALENDER */}
                        <td style={tdStyle(r.cal_mp)}>{r.cal_mp || '-'}</td>
                        <td style={tdStyle(r.cal_ot)}>{r.cal_ot || '-'}</td>
                        <td style={tdStyle(r.cal_ave)}>{r.cal_ave || '-'}</td>
                        <td style={{ ...tdStyle(r.cal_prod_kg), fontWeight: 700 }}>{fmtNum(r.cal_prod_kg)}</td>
                        <td style={tdStyle(r.cal_fab_scrap)}>{fmtNum(r.cal_fab_scrap)}</td>
                        <td style={{ ...tdStyle(r.cal_com_scrap), borderRight: '2px solid #cbd5e1' }}>{fmtNum(r.cal_com_scrap)}</td>

                        {/* CT BUILDING */}
                        <td style={tdStyle(r.ct_bld_mp)}>{r.ct_bld_mp || '-'}</td>
                        <td style={tdStyle(r.ct_bld_ot)}>{r.ct_bld_ot || '-'}</td>
                        <td style={tdStyle(r.ct_bld_ave)}>{r.ct_bld_ave || '-'}</td>
                        <td style={{ ...tdStyle(r.ct_bld_prod_kg), fontWeight: 700 }}>{fmtNum(r.ct_bld_prod_kg)}</td>
                        <td style={{ ...tdStyle(r.ct_bld_fab_scrap), borderRight: '2px solid #cbd5e1' }}>{fmtNum(r.ct_bld_fab_scrap)}</td>

                        {/* CT CURING */}
                        <td style={tdStyle(r.ct_cur_mp)}>{r.ct_cur_mp || '-'}</td>
                        <td style={tdStyle(r.ct_cur_ot)}>{r.ct_cur_ot || '-'}</td>
                        <td style={tdStyle(r.ct_cur_ave)}>{r.ct_cur_ave || '-'}</td>
                        <td style={{ ...tdStyle(r.ct_cur_prod_num), fontWeight: 800, color: '#1e40af' }}>{fmtInt(r.ct_cur_prod_num)}</td>
                        <td style={{ ...tdStyle(r.ct_cur_first_grade), color: '#047857' }}>{fmtInt(r.ct_cur_first_grade)}</td>
                        <td style={{ ...tdStyle(r.ct_cur_first_grade_pct), fontWeight: 800, color: '#059669' }}>{r.ct_cur_prod_num > 0 ? `${Number(r.ct_cur_first_grade_pct || 0).toFixed(2)}%` : '-'}</td>
                        <td style={tdStyle(r.ct_cur_pack_num)}>{fmtInt(r.ct_cur_pack_num)}</td>
                        <td style={tdStyle(r.ct_cur_theo_kg)}>{fmtNum(r.ct_cur_theo_kg)}</td>
                        <td style={tdStyle(r.ct_cur_theo_comp)}>{fmtNum(r.ct_cur_theo_comp)}</td>
                        <td style={tdStyle(r.ct_cur_pack_kg)}>{fmtNum(r.ct_cur_pack_kg)}</td>
                        <td style={tdStyle(r.ct_cur_variation)}>{fmtNum(r.ct_cur_variation)}</td>
                        <td style={{ ...tdStyle(r.ct_wastage_kg), color: '#b91c1c' }}>{fmtNum(r.ct_wastage_kg)}</td>
                        <td style={tdStyle(r.ct_cur_rejection)}>{r.ct_cur_rejection || '-'}</td>
                        <td style={tdStyle(r.ct_cur_avg_prod)}>{r.ct_cur_avg_prod || '-'}</td>
                        <td style={tdStyle(r.ct_cur_avg_theo)}>{r.ct_cur_avg_theo || '-'}</td>
                        <td style={{ ...tdStyle(r.ct_cur_avg_pack_kg), borderRight: '2px solid #cbd5e1' }}>{r.ct_cur_avg_pack_kg || '-'}</td>

                        {/* CT PACKING */}
                        <td style={tdStyle(r.ct_pck_mp)}>{r.ct_pck_mp || '-'}</td>
                        <td style={tdStyle(r.ct_pck_ot)}>{r.ct_pck_ot || '-'}</td>
                        <td style={tdStyle(r.ct_pck_ave)}>{r.ct_pck_ave || '-'}</td>
                        <td style={{ ...tdStyle(r.ct_pck_prod_num), fontWeight: 800, color: '#6d28d9' }}>{fmtInt(r.ct_pck_prod_num)}</td>
                        <td style={tdStyle(r.ct_pck_prod_kg)}>{fmtNum(r.ct_pck_prod_kg)}</td>
                        <td style={tdStyle(r.ct_pck_avg_prod)}>{r.ct_pck_avg_prod || '-'}</td>
                        <td style={{ ...tdStyle(r.ct_pck_avg_kg), borderRight: '2px solid #cbd5e1' }}>{r.ct_pck_avg_kg || '-'}</td>

                        {/* AT BUILDING */}
                        <td style={tdStyle(r.at_bld_mp)}>{r.at_bld_mp || '-'}</td>
                        <td style={tdStyle(r.at_bld_ot)}>{r.at_bld_ot || '-'}</td>
                        <td style={tdStyle(r.at_bld_ave)}>{r.at_bld_ave || '-'}</td>
                        <td style={{ ...tdStyle(r.at_bld_prod_num), fontWeight: 800, color: '#991b1b' }}>{fmtInt(r.at_bld_prod_num)}</td>
                        <td style={{ ...tdStyle(r.at_bld_fab_scrap), borderRight: '2px solid #cbd5e1' }}>{fmtNum(r.at_bld_fab_scrap)}</td>

                        {/* AT CURING */}
                        <td style={tdStyle(r.at_cur_mp)}>{r.at_cur_mp || '-'}</td>
                        <td style={tdStyle(r.at_cur_ot)}>{r.at_cur_ot || '-'}</td>
                        <td style={tdStyle(r.at_cur_ave)}>{r.at_cur_ave || '-'}</td>
                        <td style={{ ...tdStyle(r.at_cur_prod_num), fontWeight: 800, color: '#c2410c' }}>{fmtInt(r.at_cur_prod_num)}</td>
                        <td style={{ ...tdStyle(r.at_cur_first_grade), color: '#047857' }}>{fmtInt(r.at_cur_first_grade)}</td>
                        <td style={{ ...tdStyle(r.at_cur_first_grade_pct), fontWeight: 800, color: '#059669' }}>{r.at_cur_prod_num > 0 ? `${Number(r.at_cur_first_grade_pct || 0).toFixed(2)}%` : '-'}</td>
                        <td style={tdStyle(r.at_cur_pack_num)}>{fmtInt(r.at_cur_pack_num)}</td>
                        <td style={tdStyle(r.at_cur_theo_kg)}>{fmtNum(r.at_cur_theo_kg)}</td>
                        <td style={tdStyle(r.at_cur_theo_comp)}>{fmtNum(r.at_cur_theo_comp)}</td>
                        <td style={tdStyle(r.at_cur_pack_kg)}>{fmtNum(r.at_cur_pack_kg)}</td>
                        <td style={tdStyle(r.at_cur_variation)}>{fmtNum(r.at_cur_variation)}</td>
                        <td style={{ ...tdStyle(r.at_wastage_kg), color: '#b91c1c' }}>{fmtNum(r.at_wastage_kg)}</td>
                        <td style={tdStyle(r.at_cur_rejection)}>{r.at_cur_rejection || '-'}</td>
                        <td style={tdStyle(r.at_cur_avg_prod)}>{r.at_cur_avg_prod || '-'}</td>
                        <td style={tdStyle(r.at_cur_avg_theo)}>{r.at_cur_avg_theo || '-'}</td>
                        <td style={{ ...tdStyle(r.at_cur_avg_pack_kg), borderRight: '2px solid #cbd5e1' }}>{r.at_cur_avg_pack_kg || '-'}</td>

                        {/* TUBE CURING */}
                        <td style={tdStyle(r.tb_cur_mp)}>{r.tb_cur_mp || '-'}</td>
                        <td style={tdStyle(r.tb_cur_ot)}>{r.tb_cur_ot || '-'}</td>
                        <td style={tdStyle(r.tb_cur_ave)}>{r.tb_cur_ave || '-'}</td>
                        <td style={{ ...tdStyle(r.tb_cur_prod_num), fontWeight: 800, color: '#15803d' }}>{fmtInt(r.tb_cur_prod_num)}</td>
                        <td style={{ ...tdStyle(r.tb_cur_first_grade), color: '#047857' }}>{fmtInt(r.tb_cur_first_grade)}</td>
                        <td style={{ ...tdStyle(r.tb_cur_second_grade), color: '#b45309' }}>{fmtInt(r.tb_cur_second_grade)}</td>
                        <td style={{ ...tdStyle(r.tb_cur_third_grade), color: '#b91c1c' }}>{fmtInt(r.tb_cur_third_grade)}</td>
                        <td style={{ ...tdStyle(r.tb_cur_first_grade_pct), fontWeight: 800, color: '#059669' }}>{r.tb_cur_prod_num > 0 ? `${Number(r.tb_cur_first_grade_pct || 0).toFixed(2)}%` : '-'}</td>
                        <td style={{ ...tdStyle(r.tb_cur_avg_prod), borderRight: '2px solid #cbd5e1' }}>{r.tb_cur_avg_prod || '-'}</td>

                        {/* TUBE PACKING */}
                        <td style={tdStyle(r.tb_pck_mp)}>{r.tb_pck_mp || '-'}</td>
                        <td style={tdStyle(r.tb_pck_ot)}>{r.tb_pck_ot || '-'}</td>
                        <td style={tdStyle(r.tb_pck_ave)}>{r.tb_pck_ave || '-'}</td>
                        <td style={{ ...tdStyle(r.tb_pck_pack_prod), fontWeight: 800, color: '#0e7490' }}>{fmtInt(r.tb_pck_pack_prod)}</td>
                        <td style={tdStyle(r.tb_theo_wt)}>{fmtNum(r.tb_theo_wt)}</td>
                        <td style={tdStyle(r.tb_pck_pack_kg)}>{fmtNum(r.tb_pck_pack_kg)}</td>
                        <td style={tdStyle(r.tb_theo_comp)}>{fmtNum(r.tb_theo_comp)}</td>
                        <td style={{ ...tdStyle(r.tb_cur_wastage), color: '#b91c1c' }}>{fmtNum(r.tb_cur_wastage)}</td>
                        <td style={tdStyle(r.tb_pck_avg_prod)}>{r.tb_pck_avg_prod || '-'}</td>
                        <td style={{ ...tdStyle(r.tb_pck_avg_kg), borderRight: '2px solid #cbd5e1' }}>{r.tb_pck_avg_kg || '-'}</td>

                        {/* TOTAL PLANT */}
                        <td style={{ ...tdStyle(r.factory_first_grade_pct), fontWeight: 800, color: '#059669' }}>{(r.factory_total_curing || r.factory_tyre_curing) > 0 ? `${Number(r.factory_first_grade_pct || 0).toFixed(2)}%` : '-'}</td>
                        <td style={{ ...tdStyle(r.factory_wt_actual), fontWeight: 700, color: '#6d28d9' }}>{fmtNum(r.factory_wt_actual)}</td>
                        <td style={tdStyle(r.factory_wt_theo)}>{fmtNum(r.factory_wt_theo)}</td>
                        <td style={{ ...tdStyle(r.factory_wastage_pct), fontWeight: 800, color: '#b91c1c' }}>{r.mix_actual > 0 ? `${Number(r.factory_wastage_pct || 0).toFixed(2)}%` : '-'}</td>
                        <td style={{ ...tdStyle(r.total_mp), fontWeight: 700 }}>{r.total_mp || '-'}</td>
                        <td style={{ ...tdStyle(r.total_ot), fontWeight: 600, color: '#d97706' }}>{r.total_ot || '-'}</td>
                        <td style={{ ...tdStyle(r.total_ave), fontWeight: 800, color: '#0369a1' }}>{r.total_ave || '-'}</td>
                      </tr>
                    );
                  })}

                  {/* TOTALS FOOTER ROW */}
                  <tr style={{ position: 'sticky', bottom: 0, zIndex: 12, background: '#0f172a', color: '#fff', borderTop: '2px solid #334155', fontWeight: 800 }}>
                    <td colSpan="3" style={{ position: 'sticky', left: 0, zIndex: 20, background: '#0f172a', padding: '10px 14px', borderRight: '2px solid #334155', color: '#38bdf8', letterSpacing: '0.04em' }}>
                      MONTH TOTAL
                    </td>

                    {/* WORK SHOP */}
                    <td style={tfStyle(totals.ws_mp)}>{totals.ws_mp || '-'}</td>
                    <td style={tfStyle(totals.ws_ot)}>{totals.ws_ot || '-'}</td>
                    <td style={{ ...tfStyle(totals.ws_ave), borderRight: '2px solid #334155' }}>{totals.ws_ave || '-'}</td>

                    {/* BOILER */}
                    <td style={tfStyle(totals.bo_mp)}>{totals.bo_mp || '-'}</td>
                    <td style={tfStyle(totals.bo_ot)}>{totals.bo_ot || '-'}</td>
                    <td style={{ ...tfStyle(totals.bo_ave), borderRight: '2px solid #334155' }}>{totals.bo_ave || '-'}</td>

                    {/* MIXING */}
                    <td style={tfStyle(totals.mix_mp)}>{totals.mix_mp || '-'}</td>
                    <td style={tfStyle(totals.mix_ot)}>{totals.mix_ot || '-'}</td>
                    <td style={tfStyle(totals.mix_ave)}>{totals.mix_ave || '-'}</td>
                    <td style={{ ...tfStyle(totals.mix_ct_kg), color: '#93c5fd' }}>{fmtNum(totals.mix_ct_kg)}</td>
                    <td style={{ ...tfStyle(totals.mix_at_kg), color: '#fdba74' }}>{fmtNum(totals.mix_at_kg)}</td>
                    <td style={{ ...tfStyle(totals.mix_tb_kg), color: '#6ee7b7' }}>{fmtNum(totals.mix_tb_kg)}</td>
                    <td style={tfStyle(totals.mix_actual)}>{fmtNum(totals.mix_actual)}</td>
                    <td style={{ ...tfStyle(totals.mix_final), color: '#38bdf8' }}>{fmtNum(totals.mix_final)}</td>
                    <td style={{ ...tfStyle(totals.mix_variation), borderRight: '2px solid #334155' }}>{fmtNum(totals.mix_variation)}</td>

                    {/* CALENDER */}
                    <td style={tfStyle(totals.cal_mp)}>{totals.cal_mp || '-'}</td>
                    <td style={tfStyle(totals.cal_ot)}>{totals.cal_ot || '-'}</td>
                    <td style={tfStyle(totals.cal_ave)}>{totals.cal_ave || '-'}</td>
                    <td style={tfStyle(totals.cal_prod_kg)}>{fmtNum(totals.cal_prod_kg)}</td>
                    <td style={tfStyle(totals.cal_fab_scrap)}>{fmtNum(totals.cal_fab_scrap)}</td>
                    <td style={{ ...tfStyle(totals.cal_com_scrap), borderRight: '2px solid #334155' }}>{fmtNum(totals.cal_com_scrap)}</td>

                    {/* CT BUILDING */}
                    <td style={tfStyle(totals.ct_bld_mp)}>{totals.ct_bld_mp || '-'}</td>
                    <td style={tfStyle(totals.ct_bld_ot)}>{totals.ct_bld_ot || '-'}</td>
                    <td style={tfStyle(totals.ct_bld_ave)}>{totals.ct_bld_ave || '-'}</td>
                    <td style={tfStyle(totals.ct_bld_prod_kg)}>{fmtNum(totals.ct_bld_prod_kg)}</td>
                    <td style={{ ...tfStyle(totals.ct_bld_fab_scrap), borderRight: '2px solid #334155' }}>{fmtNum(totals.ct_bld_fab_scrap)}</td>

                    {/* CT CURING */}
                    <td style={tfStyle(totals.ct_cur_mp)}>{totals.ct_cur_mp || '-'}</td>
                    <td style={tfStyle(totals.ct_cur_ot)}>{totals.ct_cur_ot || '-'}</td>
                    <td style={tfStyle(totals.ct_cur_ave)}>{totals.ct_cur_ave || '-'}</td>
                    <td style={{ ...tfStyle(totals.ct_cur_prod_num), color: '#38bdf8' }}>{fmtInt(totals.ct_cur_prod_num)}</td>
                    <td style={{ ...tfStyle(totals.ct_cur_first_grade), color: '#6ee7b7' }}>{fmtInt(totals.ct_cur_first_grade)}</td>
                    <td style={{ ...tfStyle(totals.ct_cur_first_grade_pct), color: '#34d399' }}>{`${Number(totals.ct_cur_first_grade_pct || 0).toFixed(2)}%`}</td>
                    <td style={tfStyle(totals.ct_cur_pack_num)}>{fmtInt(totals.ct_cur_pack_num)}</td>
                    <td style={tfStyle(totals.ct_cur_theo_kg)}>{fmtNum(totals.ct_cur_theo_kg)}</td>
                    <td style={tfStyle(totals.ct_cur_theo_comp)}>{fmtNum(totals.ct_cur_theo_comp)}</td>
                    <td style={tfStyle(totals.ct_cur_pack_kg)}>{fmtNum(totals.ct_cur_pack_kg)}</td>
                    <td style={tfStyle(totals.ct_cur_variation)}>{fmtNum(totals.ct_cur_variation)}</td>
                    <td style={{ ...tfStyle(totals.ct_wastage_kg), color: '#fca5a5' }}>{fmtNum(totals.ct_wastage_kg)}</td>
                    <td style={tfStyle(totals.ct_cur_rejection)}>{totals.ct_cur_rejection || '-'}</td>
                    <td style={tfStyle(totals.ct_cur_avg_prod)}>{totals.ct_cur_avg_prod || '-'}</td>
                    <td style={tfStyle(totals.ct_cur_avg_theo)}>{totals.ct_cur_avg_theo || '-'}</td>
                    <td style={{ ...tfStyle(totals.ct_cur_avg_pack_kg), borderRight: '2px solid #334155' }}>{totals.ct_cur_avg_pack_kg || '-'}</td>

                    {/* CT PACKING */}
                    <td style={tfStyle(totals.ct_pck_mp)}>{totals.ct_pck_mp || '-'}</td>
                    <td style={tfStyle(totals.ct_pck_ot)}>{totals.ct_pck_ot || '-'}</td>
                    <td style={tfStyle(totals.ct_pck_ave)}>{totals.ct_pck_ave || '-'}</td>
                    <td style={{ ...tfStyle(totals.ct_pck_prod_num), color: '#38bdf8' }}>{fmtInt(totals.ct_pck_prod_num)}</td>
                    <td style={tfStyle(totals.ct_pck_prod_kg)}>{fmtNum(totals.ct_pck_prod_kg)}</td>
                    <td style={tfStyle(totals.ct_pck_avg_prod)}>{totals.ct_pck_avg_prod || '-'}</td>
                    <td style={{ ...tfStyle(totals.ct_pck_avg_kg), borderRight: '2px solid #334155' }}>{totals.ct_pck_avg_kg || '-'}</td>

                    {/* AT BUILDING */}
                    <td style={tfStyle(totals.at_bld_mp)}>{totals.at_bld_mp || '-'}</td>
                    <td style={tfStyle(totals.at_bld_ot)}>{totals.at_bld_ot || '-'}</td>
                    <td style={tfStyle(totals.at_bld_ave)}>{totals.at_bld_ave || '-'}</td>
                    <td style={{ ...tfStyle(totals.at_bld_prod_num), color: '#38bdf8' }}>{fmtInt(totals.at_bld_prod_num)}</td>
                    <td style={{ ...tfStyle(totals.at_bld_fab_scrap), borderRight: '2px solid #334155' }}>{fmtNum(totals.at_bld_fab_scrap)}</td>

                    {/* AT CURING */}
                    <td style={tfStyle(totals.at_cur_mp)}>{totals.at_cur_mp || '-'}</td>
                    <td style={tfStyle(totals.at_cur_ot)}>{totals.at_cur_ot || '-'}</td>
                    <td style={tfStyle(totals.at_cur_ave)}>{totals.at_cur_ave || '-'}</td>
                    <td style={{ ...tfStyle(totals.at_cur_prod_num), color: '#38bdf8' }}>{fmtInt(totals.at_cur_prod_num)}</td>
                    <td style={{ ...tfStyle(totals.at_cur_first_grade), color: '#6ee7b7' }}>{fmtInt(totals.at_cur_first_grade)}</td>
                    <td style={{ ...tfStyle(totals.at_cur_first_grade_pct), color: '#34d399' }}>{`${Number(totals.at_cur_first_grade_pct || 0).toFixed(2)}%`}</td>
                    <td style={tfStyle(totals.at_cur_pack_num)}>{fmtInt(totals.at_cur_pack_num)}</td>
                    <td style={tfStyle(totals.at_cur_theo_kg)}>{fmtNum(totals.at_cur_theo_kg)}</td>
                    <td style={tfStyle(totals.at_cur_theo_comp)}>{fmtNum(totals.at_cur_theo_comp)}</td>
                    <td style={tfStyle(totals.at_cur_pack_kg)}>{fmtNum(totals.at_cur_pack_kg)}</td>
                    <td style={tfStyle(totals.at_cur_variation)}>{fmtNum(totals.at_cur_variation)}</td>
                    <td style={{ ...tfStyle(totals.at_wastage_kg), color: '#fca5a5' }}>{fmtNum(totals.at_wastage_kg)}</td>
                    <td style={tfStyle(totals.at_cur_rejection)}>{totals.at_cur_rejection || '-'}</td>
                    <td style={tfStyle(totals.at_cur_avg_prod)}>{totals.at_cur_avg_prod || '-'}</td>
                    <td style={tfStyle(totals.at_cur_avg_theo)}>{totals.at_cur_avg_theo || '-'}</td>
                    <td style={{ ...tfStyle(totals.at_cur_avg_pack_kg), borderRight: '2px solid #334155' }}>{totals.at_cur_avg_pack_kg || '-'}</td>

                    {/* TUBE CURING */}
                    <td style={tfStyle(totals.tb_cur_mp)}>{totals.tb_cur_mp || '-'}</td>
                    <td style={tfStyle(totals.tb_cur_ot)}>{totals.tb_cur_ot || '-'}</td>
                    <td style={tfStyle(totals.tb_cur_ave)}>{totals.tb_cur_ave || '-'}</td>
                    <td style={{ ...tfStyle(totals.tb_cur_prod_num), color: '#38bdf8' }}>{fmtInt(totals.tb_cur_prod_num)}</td>
                    <td style={{ ...tfStyle(totals.tb_cur_first_grade), color: '#6ee7b7' }}>{fmtInt(totals.tb_cur_first_grade)}</td>
                    <td style={{ ...tfStyle(totals.tb_cur_second_grade), color: '#fcd34d' }}>{fmtInt(totals.tb_cur_second_grade)}</td>
                    <td style={{ ...tfStyle(totals.tb_cur_third_grade), color: '#fca5a5' }}>{fmtInt(totals.tb_cur_third_grade)}</td>
                    <td style={{ ...tfStyle(totals.tb_cur_first_grade_pct), color: '#34d399' }}>{`${Number(totals.tb_cur_first_grade_pct || 0).toFixed(2)}%`}</td>
                    <td style={{ ...tfStyle(totals.tb_cur_avg_prod), borderRight: '2px solid #334155' }}>{totals.tb_cur_avg_prod || '-'}</td>

                    {/* TUBE PACKING */}
                    <td style={tfStyle(totals.tb_pck_mp)}>{totals.tb_pck_mp || '-'}</td>
                    <td style={tfStyle(totals.tb_pck_ot)}>{totals.tb_pck_ot || '-'}</td>
                    <td style={tfStyle(totals.tb_pck_ave)}>{totals.tb_pck_ave || '-'}</td>
                    <td style={{ ...tfStyle(totals.tb_pck_pack_prod), color: '#38bdf8' }}>{fmtInt(totals.tb_pck_pack_prod)}</td>
                    <td style={tfStyle(totals.tb_theo_wt)}>{fmtNum(totals.tb_theo_wt)}</td>
                    <td style={tfStyle(totals.tb_pck_pack_kg)}>{fmtNum(totals.tb_pck_pack_kg)}</td>
                    <td style={tfStyle(totals.tb_theo_comp)}>{fmtNum(totals.tb_theo_comp)}</td>
                    <td style={{ ...tfStyle(totals.tb_cur_wastage), color: '#fca5a5' }}>{fmtNum(totals.tb_cur_wastage)}</td>
                    <td style={tfStyle(totals.tb_pck_avg_prod)}>{totals.tb_pck_avg_prod || '-'}</td>
                    <td style={{ ...tfStyle(totals.tb_pck_avg_kg), borderRight: '2px solid #334155' }}>{totals.tb_pck_avg_kg || '-'}</td>

                    {/* TOTAL PLANT */}
                    <td style={{ ...tfStyle(totals.factory_first_grade_pct), color: '#34d399' }}>{`${Number(totals.factory_first_grade_pct || 0).toFixed(2)}%`}</td>
                    <td style={{ ...tfStyle(totals.factory_wt_actual), color: '#c4b5fd' }}>{fmtNum(totals.factory_wt_actual)}</td>
                    <td style={{ ...tfStyle(totals.factory_wt_theo), color: '#cbd5e1' }}>{fmtNum(totals.factory_wt_theo)}</td>
                    <td style={{ ...tfStyle(totals.factory_wastage_pct), color: '#fca5a5' }}>{`${Number(totals.factory_wastage_pct || 0).toFixed(2)}%`}</td>
                    <td style={{ ...tfStyle(totals.total_mp), color: '#38bdf8' }}>{totals.total_mp || '-'}</td>
                    <td style={{ ...tfStyle(totals.total_ot), color: '#fbbf24' }}>{totals.total_ot || '-'}</td>
                    <td style={{ ...tfStyle(totals.total_ave), color: '#38bdf8' }}>{totals.total_ave || '-'}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =========================================================================
            MANUAL ENTRY MODAL
            ========================================================================= */}
        {editModalOpen && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
            <div style={{ background: '#fff', borderRadius: '8px', maxWidth: '520px', width: '100%', border: '1px solid #cbd5e1', boxShadow: '0 10px 25px rgba(0,0,0,0.15)', overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', background: '#0f172a', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800 }}>
                  Log Manual Manufacturing Entry — {manualForm.date}
                </h3>
                <button
                  onClick={() => setEditModalOpen(false)}
                  style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '1.1rem', cursor: 'pointer' }}
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSaveManual} style={{ padding: '20px' }}>
                {saveSuccessMsg && (
                  <div style={{ padding: '8px 12px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 700, marginBottom: '14px' }}>
                    {saveSuccessMsg}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '16px' }}>
                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '4px' }}>
                      Mixing Variation (Kg)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={manualForm.mixing_variation}
                      onChange={(e) => setManualForm({ ...manualForm, mixing_variation: e.target.value })}
                      style={modalInputStyle}
                      placeholder="0.00"
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '4px' }}>
                      Calender Prod (Kg)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={manualForm.calender_prod_kg}
                      onChange={(e) => setManualForm({ ...manualForm, calender_prod_kg: e.target.value })}
                      style={modalInputStyle}
                      placeholder="0.00"
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '4px' }}>
                      Calender Fabric Scrap (Kg)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={manualForm.calender_fab_scrap}
                      onChange={(e) => setManualForm({ ...manualForm, calender_fab_scrap: e.target.value })}
                      style={modalInputStyle}
                      placeholder="0.00"
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '4px' }}>
                      Calender Compound Scrap (Kg)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={manualForm.calender_com_scrap}
                      onChange={(e) => setManualForm({ ...manualForm, calender_com_scrap: e.target.value })}
                      style={modalInputStyle}
                      placeholder="0.00"
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '4px' }}>
                      Auto Tyre Building (Pcs)
                    </label>
                    <input
                      type="number"
                      value={manualForm.auto_building_prod_num}
                      onChange={(e) => setManualForm({ ...manualForm, auto_building_prod_num: e.target.value })}
                      style={modalInputStyle}
                      placeholder="0"
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '4px' }}>
                      Auto Building Fabric Scrap (Kg)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={manualForm.auto_building_fab_scrap}
                      onChange={(e) => setManualForm({ ...manualForm, auto_building_fab_scrap: e.target.value })}
                      style={modalInputStyle}
                      placeholder="0.00"
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid #e2e8f0', paddingTop: '14px' }}>
                  <button
                    type="button"
                    onClick={() => setEditModalOpen(false)}
                    style={{ padding: '7px 14px', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#fff', fontSize: '0.82rem', fontWeight: 700, color: '#475569', cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingManual}
                    style={{ padding: '7px 18px', borderRadius: '4px', border: 'none', background: '#0f172a', fontSize: '0.82rem', fontWeight: 800, color: '#fff', cursor: 'pointer' }}
                  >
                    {savingManual ? 'Saving...' : 'Save Record'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </>
  );
}

// Helpers
function fmtNum(v) {
  if (!v || v === 0) return '-';
  const n = parseFloat(v);
  return isNaN(n) ? '-' : n.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

function fmtInt(v) {
  if (!v || v === 0) return '-';
  const n = parseInt(v, 10);
  return isNaN(n) ? '-' : n.toLocaleString();
}

function tdStyle(v) {
  return {
    padding: '6px 8px',
    borderRight: '1px solid #f1f5f9',
    textAlign: 'right',
    color: (!v || v === 0) ? '#94a3b8' : '#1e293b',
    fontVariantNumeric: 'tabular-nums',
  };
}

function tfStyle(v) {
  return {
    padding: '10px 8px',
    borderRight: '1px solid #334155',
    textAlign: 'right',
    color: (!v || v === 0) ? '#64748b' : '#f8fafc',
    fontVariantNumeric: 'tabular-nums',
  };
}

const modalInputStyle = {
  width: '100%',
  padding: '7px 10px',
  borderRadius: '4px',
  border: '1px solid #cbd5e1',
  fontSize: '0.82rem',
  fontWeight: 600,
  color: '#0f172a',
  outline: 'none',
  boxSizing: 'border-box',
};
