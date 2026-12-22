'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import PlantBreakdownView from '@/components/PlantBreakdownView';
import { apiGet } from '@/lib/api';

export default function PlantBreakdownPage() {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [breakdownData, setBreakdownData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBreakdown();
  }, [month]);

  async function fetchBreakdown() {
    setLoading(true);
    try {
      const res = await apiGet(`/plant-performance/breakdown/?month=${month}`);
      if (res && res.status === 'success') {
        setBreakdownData(res);
      }
    } catch (err) {
      console.error('Error fetching breakdown:', err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Navbar />
      <div style={{ background: '#f8fafc', minHeight: '100dvh', padding: '24px 32px', color: '#0f172a', fontFamily: "'Segoe UI', -apple-system, sans-serif" }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '18px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ background: '#0f172a', color: '#f8fafc', padding: '4px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.05em' }}>
                PLANT MIS • BREAKDOWN
              </span>
              <h1 style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
                Daily · Weekly · Monthly Production &amp; Yield Breakdown
              </h1>
            </div>
            <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.84rem' }}>
              Individual &amp; Combined summary across Cycle Tyre, Auto Tyre, and Cycle Tube — production, 1st grade %, mixing compound, actual vs theoretical weight, and process wastage
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '4px 10px' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#475569', marginRight: '8px' }}>MONTH:</span>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                style={{ border: 'none', outline: 'none', fontWeight: 700, fontSize: '0.88rem', color: '#0f172a', background: 'transparent' }}
              />
            </div>
            <button
              onClick={fetchBreakdown}
              style={{
                background: '#fff',
                border: '1px solid #cbd5e1',
                padding: '7px 14px',
                borderRadius: '6px',
                fontWeight: 700,
                fontSize: '0.82rem',
                color: '#334155',
                cursor: 'pointer',
              }}
            >
              ↻ Refresh
            </button>
          </div>
        </div>

        <PlantBreakdownView
          breakdownData={breakdownData}
          loading={loading}
          month={month}
          onMonthChange={setMonth}
        />
      </div>
    </>
  );
}
