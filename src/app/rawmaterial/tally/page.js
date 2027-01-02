'use client';
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Navbar from '@/components/Navbar';
import { apiGet, apiPost, apiDelete } from '@/lib/api';

const getLocalTodayStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const isValidDateStr = (dateStr) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (y < 2020 || y > 2035 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
};

// ─── Design Tokens ───
const theme = {
  bg: '#f5f5f5',
  canvas: '#ffffff',
  border: '#e0e0e0',
  borderDark: '#bdbdbd',
  borderLight: '#f5f5f5',
  text: '#212121',
  textMuted: '#424242',
  textSub: '#757575',
  textFaint: '#9e9e9e',
  primary: '#1976d2',
  primaryDark: '#1565c0',
  primarySoft: '#e3f2fd',
  green: '#2e7d32',
  greenDark: '#1b5e20',
  greenSoft: '#e8f5e9',
  red: '#c62828',
  redDark: '#b71c1c',
  redSoft: '#ffebee',
  amber: '#f57f17',
  amberDark: '#e65100',
  amberSoft: '#fff8e1',
  purple: '#6a1b9a',
  purpleSoft: '#f3e5f5',
  navy: '#263238',
  cardShadow: '0 1px 3px rgba(0,0,0,0.08)',
  cardShadowHover: '0 2px 6px rgba(0,0,0,0.1)',
};

const inputBase = {
  width: '100%',
  padding: '7px 10px',
  borderRadius: '4px',
  border: `1px solid ${theme.border}`,
  fontSize: '13px',
  color: theme.text,
  background: theme.canvas,
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
};

const labelStyle = {
  display: 'block',
  fontSize: '12px',
  fontWeight: 600,
  color: theme.textSub,
  marginBottom: '4px',
};

const thStyle = {
  padding: '8px 12px',
  fontSize: '12px',
  fontWeight: 600,
  color: theme.textSub,
  background: '#fafafa',
  whiteSpace: 'nowrap',
  borderBottom: `1px solid ${theme.border}`,
  textAlign: 'left',
};

const tdStyle = {
  padding: '8px 12px',
  fontSize: '13px',
  color: theme.text,
  borderBottom: `1px solid ${theme.borderLight}`,
  whiteSpace: 'nowrap',
  verticalAlign: 'middle',
};


const sheetThStyle = {
  padding: '6px 8px',
  fontSize: '11px',
  fontWeight: 600,
  color: '#757575',
  background: '#fafafa',
  whiteSpace: 'nowrap',
};

const sheetTdStyle = {
  padding: '5px 8px',
  fontSize: '13px',
  color: '#212121',
  whiteSpace: 'nowrap',
  verticalAlign: 'middle',
};

const sheetInputBase = {
  width: '100%',
  padding: '4px 6px',
  borderRadius: '3px',
  border: '1px solid #bdbdbd',
  fontSize: '13px',
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
  textAlign: 'right',
};

const TABS = [
  { id: 'bulk', label: 'Daily Stock Sheet', icon: '📋' },
  { id: 'datewise', label: 'Date-wise Movements', icon: '📅' },
  { id: 'passbook', label: 'Material Passbook', icon: '📒' },
  { id: 'forecast', label: 'Run-Out Forecast', icon: '⚡' },
  { id: 'ledger', label: 'Stock Ledger', icon: '📊' },
  { id: 'stock', label: 'Current Inventory', icon: '🏭' },
  { id: 'entry', label: 'Single Entry', icon: '✏️' },
  { id: 'setup', label: 'Master Setup', icon: '⚙️' },
];


function highlightMatch(text, query) {
  if (!query || !query.trim() || typeof text !== 'string') return text;
  const q = query.trim();
  const index = text.toLowerCase().indexOf(q.toLowerCase());
  if (index === -1) return text;
  return (
    <>
      {text.substring(0, index)}
      <span style={{ background: '#fff9c4', color: '#212121', padding: '1px 2px', borderRadius: '2px', fontWeight: 700 }}>
        {text.substring(index, index + q.length)}
      </span>
      {text.substring(index + q.length)}
    </>
  );
}

export default function RawMaterialTallyPage() {
  const [tab, setTab] = useState('bulk');
  const [groups, setGroups] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [entries, setEntries] = useState([]);
  const [currentStockData, setCurrentStockData] = useState({ groups: [], total_valuation: 0 });
  const [forecastData, setForecastData] = useState({ forecast: [], kpis: {} });
  const [loadingBase, setLoadingBase] = useState(false);
  const [loadingLedger, setLoadingLedger] = useState(false);
  const [loadingForecast, setLoadingForecast] = useState(false);
  const [toast, setToast] = useState(null);

  // Forecast Tab Controls
  const [forecastFilter, setForecastFilter] = useState('ALL'); // ALL, CRITICAL, LOW, ANOMALY, HEALTHY, OVERSTOCKED, DORMANT
  const [forecastGroupFilter, setForecastGroupFilter] = useState('ALL');
  const [forecastSort, setForecastSort] = useState('RISK'); // RISK, DAYS, TREND, VALUATION
  const [forecastViewMode, setForecastViewMode] = useState('CARDS'); // CARDS, TABLE
  const [forecastSearch, setForecastSearch] = useState('');

  // AI Procurement & Risk Strategist State
  const [aiBrief, setAiBrief] = useState(null);
  const [loadingAiBrief, setLoadingAiBrief] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiPanelOpen, setAiPanelOpen] = useState(true);

  // Ledger Filter
  const [filterMat, setFilterMat] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');

  // Daily Stock Sheet State (Dual-Column Factory Matrix)
  const [sheetDate, setSheetDate] = useState(() => getLocalTodayStr());
  const [sheetData, setSheetData] = useState(null);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [savingSheet, setSavingSheet] = useState(false);
  const [sheetSearch, setSheetSearch] = useState('');
  const [sheetCategoryFilter, setSheetCategoryFilter] = useState('ALL');
  const [sheetStatusFilter, setSheetStatusFilter] = useState('ALL'); // ALL, IN_STOCK, MODIFIED, ZERO
  const [modifiedItems, setModifiedItems] = useState({});
  const sheetReqIdRef = useRef(0);
  const datewiseReqIdRef = useRef(0);

  const totalMatchesCount = useMemo(() => {
    if (!sheetData) return 0;
    const allSections = [...(sheetData.left_sections || []), ...(sheetData.right_sections || [])];
    let count = 0;
    allSections.forEach((sec) => {
      if (sheetCategoryFilter !== 'ALL' && sec.group_name !== sheetCategoryFilter) return;
      sec.items.forEach((it) => {
        const mod = modifiedItems[it.material_id];
        const isMod = Boolean(mod?.is_modified);
        const closeQ = mod ? (mod.closing ?? it.closing) : it.closing;

        if (sheetStatusFilter === 'IN_STOCK' && closeQ <= 0) return;
        if (sheetStatusFilter === 'ZERO' && closeQ > 0) return;
        if (sheetStatusFilter === 'MODIFIED' && !isMod) return;

        if (sheetSearch && sheetSearch.trim()) {
          const q = sheetSearch.trim().toLowerCase();
          const matchName = it.material_name.toLowerCase().includes(q);
          const matchUnit = it.unit.toLowerCase().includes(q);
          const matchGrp = sec.group_name.toLowerCase().includes(q);
          if (!matchName && !matchUnit && !matchGrp) return;
        }
        count++;
      });
    });
    return count;
  }, [sheetData, sheetCategoryFilter, sheetStatusFilter, sheetSearch, modifiedItems]);

  const fetchDailySheet = useCallback(async (targetDate) => {
    if (!isValidDateStr(targetDate)) return;
    const reqId = ++sheetReqIdRef.current;
    setLoadingSheet(true);
    try {
      const res = await apiGet(`/rawmaterial/daily-sheet/?date=${targetDate}`);
      if (reqId !== sheetReqIdRef.current) return;
      if (res && res.date) {
        setSheetData(res);
        setModifiedItems({});
      }
    } catch (e) {
      if (reqId !== sheetReqIdRef.current) return;
      console.error('Error fetching daily sheet:', e);
      showToast('error', 'Failed to load daily stock sheet.');
    } finally {
      if (reqId === sheetReqIdRef.current) setLoadingSheet(false);
    }
  }, []);

  useEffect(() => {
    if (tab !== 'bulk' || !isValidDateStr(sheetDate)) return;
    const timer = setTimeout(() => {
      fetchDailySheet(sheetDate);
    }, 180);
    return () => clearTimeout(timer);
  }, [tab, sheetDate, fetchDailySheet]);

  const handleClosingChange = (matId, opening, newCloseVal) => {
    const cVal = parseFloat(newCloseVal);
    if (isNaN(cVal)) {
      setModifiedItems((prev) => {
        const copy = { ...prev };
        delete copy[matId];
        return copy;
      });
      return;
    }
    let inQ = 0;
    let outQ = 0;
    if (cVal < opening) {
      outQ = Number((opening - cVal).toFixed(2));
      inQ = 0;
    } else if (cVal > opening) {
      inQ = Number((cVal - opening).toFixed(2));
      outQ = 0;
    }
    setModifiedItems((prev) => ({
      ...prev,
      [matId]: {
        ...prev[matId],
        closing: cVal,
        received_quantity: inQ,
        used_quantity: outQ,
        is_modified: true,
      },
    }));
  };

  const handleInwardChange = (matId, opening, currentUsed, newInwardVal) => {
    const inVal = parseFloat(newInwardVal) || 0;
    const outVal = parseFloat(currentUsed) || 0;
    const newClose = Number((opening + inVal - outVal).toFixed(2));
    setModifiedItems((prev) => ({
      ...prev,
      [matId]: {
        ...prev[matId],
        received_quantity: inVal,
        used_quantity: outVal,
        closing: newClose,
        is_modified: true,
      },
    }));
  };

  const handleUsedChange = (matId, opening, currentInward, newUsedVal) => {
    const outVal = parseFloat(newUsedVal) || 0;
    const inVal = parseFloat(currentInward) || 0;
    const newClose = Number((opening + inVal - outVal).toFixed(2));
    setModifiedItems((prev) => ({
      ...prev,
      [matId]: {
        ...prev[matId],
        received_quantity: inVal,
        used_quantity: outVal,
        closing: newClose,
        is_modified: true,
      },
    }));
  };

  const handleSaveDailySheet = async () => {
    if (!sheetData) return;
    setSavingSheet(true);

    const allSections = [...(sheetData.left_sections || []), ...(sheetData.right_sections || [])];
    const itemsToSave = [];

    allSections.forEach((sec) => {
      sec.items.forEach((it) => {
        const mod = modifiedItems[it.material_id];
        const opening = it.opening;
        const recv = mod ? (mod.received_quantity ?? it.received_quantity) : it.received_quantity;
        const used = mod ? (mod.used_quantity ?? it.used_quantity) : it.used_quantity;
        const closing = mod ? (mod.closing ?? it.closing) : it.closing;
        const rate = mod ? (mod.rate_per_unit ?? it.rate_per_unit) : it.rate_per_unit;

        itemsToSave.push({
          material_id: it.material_id,
          opening: opening,
          received_quantity: recv,
          used_quantity: used,
          closing: closing,
          rate_per_unit: rate,
          supplier_name: it.supplier_name || '',
          bill_challan_no: it.bill_challan_no || '',
          notes: it.notes || '',
        });
      });
    });

    const res = await apiPost('/rawmaterial/daily-sheet/', {
      date: sheetDate,
      items: itemsToSave,
    });
    setSavingSheet(false);

    if (res && res.ok) {
      showToast('success', `Daily stock sheet for ${sheetDate} saved! (${res.data?.saved_count || itemsToSave.length} items recorded)`);
      setModifiedItems({});
      fetchDailySheet(sheetDate);
      fetchBaseData();
    } else {
      showToast('error', res?.data?.error || 'Failed to save daily sheet.');
    }
  };

  const renderSheetSection = (sec) => {
    if (sheetCategoryFilter !== 'ALL' && sec.group_name !== sheetCategoryFilter) {
      return null;
    }

    const filteredItems = sec.items.filter((it) => {
      const mod = modifiedItems[it.material_id];
      const isMod = Boolean(mod?.is_modified);
      const closeQ = mod ? (mod.closing ?? it.closing) : it.closing;

      if (sheetStatusFilter === 'IN_STOCK' && closeQ <= 0) return false;
      if (sheetStatusFilter === 'ZERO' && closeQ > 0) return false;
      if (sheetStatusFilter === 'MODIFIED' && !isMod) return false;

      if (sheetSearch && sheetSearch.trim()) {
        const q = sheetSearch.trim().toLowerCase();
        const matchName = it.material_name.toLowerCase().includes(q);
        const matchUnit = it.unit.toLowerCase().includes(q);
        const matchGrp = sec.group_name.toLowerCase().includes(q);
        if (!matchName && !matchUnit && !matchGrp) return false;
      }
      return true;
    });

    if (filteredItems.length === 0 && (sheetSearch || sheetStatusFilter !== 'ALL' || sheetCategoryFilter !== 'ALL')) {
      return null;
    }

    let secTotalQty = 0;
    let secTotalKg = 0;
    filteredItems.forEach((it) => {
      const mod = modifiedItems[it.material_id];
      const closeQ = mod ? (mod.closing ?? it.closing) : it.closing;
      const pb = it.per_bag || 0;
      const kgVal = pb > 0 ? closeQ * pb : (it.unit.toLowerCase() === 'kg' ? closeQ : 0);
      secTotalQty += closeQ;
      secTotalKg += kgVal;
    });

    return (
      <div
        key={sec.group_name}
        style={{
          background: theme.canvas,
          borderRadius: '10px',
          border: `1px solid ${theme.border}`,
          overflow: 'hidden',
          boxShadow: theme.cardShadow,
        }}
      >
        <div
          style={{
            background: '#1e293b',
            padding: '10px 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: '0.84rem',
                fontWeight: 900,
                color: '#ffffff',
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
              }}
            >
              {highlightMatch(sec.group_name, sheetSearch)}
            </span>
            <span
              style={{
                padding: '2px 7px',
                borderRadius: '12px',
                fontSize: '0.68rem',
                fontWeight: 800,
                background: '#334155',
                color: '#cbd5e1',
              }}
            >
              {filteredItems.length} items
            </span>
          </div>

          <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700 }}>
            Total: <span style={{ color: '#ffffff' }}>{Number(secTotalQty).toLocaleString('en-IN')}</span> Qty
            {secTotalKg > 0 && (
              <> | <span style={{ color: '#67e8f9' }}>{Number(secTotalKg).toLocaleString('en-IN')} Kg</span></>
            )}
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: `1.5px solid ${theme.border}` }}>
                <th style={{ ...sheetThStyle, width: '36px', textAlign: 'center' }}>#</th>
                <th style={{ ...sheetThStyle, textAlign: 'left' }}>Particulars</th>
                <th style={{ ...sheetThStyle, textAlign: 'right', width: '65px' }}>Open</th>
                <th style={{ ...sheetThStyle, textAlign: 'right', width: '70px', color: '#15803d' }}>Inward (+)</th>
                <th style={{ ...sheetThStyle, textAlign: 'right', width: '70px', color: '#b91c1c' }}>Used (-)</th>
                <th style={{ ...sheetThStyle, textAlign: 'right', width: '80px', color: '#1d4ed8' }}>Closing Qty</th>
                <th style={{ ...sheetThStyle, textAlign: 'center', width: '45px' }}>Unit</th>
                <th style={{ ...sheetThStyle, textAlign: 'right', width: '55px' }}>Per Bag</th>
                <th style={{ ...sheetThStyle, textAlign: 'right', width: '80px' }}>Total Kg</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((it, idx) => {
                const mod = modifiedItems[it.material_id];
                const openQ = it.opening;
                const inQ = mod ? (mod.received_quantity ?? it.received_quantity) : it.received_quantity;
                const outQ = mod ? (mod.used_quantity ?? it.used_quantity) : it.used_quantity;
                const closeQ = mod ? (mod.closing ?? it.closing) : it.closing;
                const pb = it.per_bag || 0;
                const kgVal = pb > 0 ? Number((closeQ * pb).toFixed(2)) : (it.unit.toLowerCase() === 'kg' ? closeQ : 0);
                const isModified = Boolean(mod?.is_modified);

                return (
                  <tr
                    key={it.material_id}
                    style={{
                      background: isModified ? '#eff6ff' : (idx % 2 === 0 ? theme.canvas : '#fafbfc'),
                      borderBottom: `1px solid ${theme.borderLight}`,
                      borderLeft: isModified ? '3.5px solid #2563eb' : 'none',
                    }}
                  >
                    <td style={{ ...sheetTdStyle, textAlign: 'center', color: theme.textFaint, fontWeight: 700 }}>
                      {it.sno}
                    </td>
                    <td style={{ ...sheetTdStyle, fontWeight: 700, color: theme.navy }}>
                      {highlightMatch(it.material_name, sheetSearch)}
                      {isModified && (
                        <span
                          style={{
                            marginLeft: '6px',
                            fontSize: '0.64rem',
                            background: '#dbeafe',
                            color: '#1e40af',
                            padding: '1px 5px',
                            borderRadius: '4px',
                            fontWeight: 800,
                          }}
                        >
                          EDITED
                        </span>
                      )}
                    </td>
                    <td style={{ ...sheetTdStyle, textAlign: 'right', color: theme.textSub, fontWeight: 600 }}>
                      {Number(openQ).toFixed(0)}
                    </td>
                    <td style={{ ...sheetTdStyle, padding: '3px 4px' }}>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={inQ === 0 ? '' : inQ}
                        placeholder="0"
                        onChange={(e) => handleInwardChange(it.material_id, openQ, outQ, e.target.value)}
                        style={{
                          ...sheetInputBase,
                          color: inQ > 0 ? '#15803d' : theme.text,
                          fontWeight: inQ > 0 ? 800 : 500,
                          background: inQ > 0 ? '#f0fdf4' : '#ffffff',
                          borderColor: inQ > 0 ? '#86efac' : theme.border,
                        }}
                      />
                    </td>
                    <td style={{ ...sheetTdStyle, padding: '3px 4px' }}>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={outQ === 0 ? '' : outQ}
                        placeholder="0"
                        onChange={(e) => handleUsedChange(it.material_id, openQ, inQ, e.target.value)}
                        style={{
                          ...sheetInputBase,
                          color: outQ > 0 ? '#b91c1c' : theme.text,
                          fontWeight: outQ > 0 ? 800 : 500,
                          background: outQ > 0 ? '#fef2f2' : '#ffffff',
                          borderColor: outQ > 0 ? '#fca5a5' : theme.border,
                        }}
                      />
                    </td>
                    <td style={{ ...sheetTdStyle, padding: '3px 4px' }}>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={closeQ === 0 && openQ === 0 && inQ === 0 ? '' : closeQ}
                        placeholder="0"
                        onChange={(e) => handleClosingChange(it.material_id, openQ, e.target.value)}
                        style={{
                          ...sheetInputBase,
                          fontWeight: 900,
                          color: isModified ? '#1d4ed8' : theme.navy,
                          background: isModified ? '#dbeafe' : '#f8fafc',
                          borderColor: isModified ? '#60a5fa' : theme.border,
                        }}
                      />
                    </td>
                    <td style={{ ...sheetTdStyle, textAlign: 'center', fontSize: '0.72rem', color: theme.textSub, fontWeight: 600 }}>
                      {it.unit}
                    </td>
                    <td style={{ ...sheetTdStyle, textAlign: 'right', color: theme.textFaint, fontSize: '0.74rem' }}>
                      {pb > 0 ? pb : '-'}
                    </td>
                    <td style={{ ...sheetTdStyle, textAlign: 'right', fontWeight: 800, color: '#475569' }}>
                      {kgVal > 0 ? Number(kgVal).toLocaleString('en-IN') : '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // Bulk Shift Entry State
  const [bulkDate, setBulkDate] = useState(new Date().toISOString().slice(0, 10));
  const [reportMonth, setReportMonth] = useState(new Date().toISOString().slice(0, 7));
  const [bulkGroupFilter, setBulkGroupFilter] = useState('');
  const [bulkRows, setBulkRows] = useState([]);
  const [savingBulk, setSavingBulk] = useState(false);

  // Passbook State
  const [selectedPassbookMatId, setSelectedPassbookMatId] = useState('');
  const [passbookData, setPassbookData] = useState(null);
  const [loadingPassbook, setLoadingPassbook] = useState(false);
  const [passbookFrom, setPassbookFrom] = useState('');
  const [passbookTo, setPassbookTo] = useState('');
  const [passbookTableSearch, setPassbookTableSearch] = useState('');

  const handlePassbookQuickDate = (type) => {
    const cur = new Date();
    const today = cur.toISOString().split('T')[0];
    if (type === 'today') {
      setPassbookFrom(today);
      setPassbookTo(today);
    } else if (type === 'this_month') {
      const start = new Date(cur.getFullYear(), cur.getMonth(), 1).toISOString().split('T')[0];
      setPassbookFrom(start);
      setPassbookTo(today);
    } else if (type === 'last_month') {
      const start = new Date(cur.getFullYear(), cur.getMonth() - 1, 1).toISOString().split('T')[0];
      const end = new Date(cur.getFullYear(), cur.getMonth(), 0).toISOString().split('T')[0];
      setPassbookFrom(start);
      setPassbookTo(end);
    } else if (type === 'last_30_days') {
      const start = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      setPassbookFrom(start);
      setPassbookTo(today);
    } else if (type === 'all_time') {
      setPassbookFrom('');
      setPassbookTo('');
    }
  };

  // Date-wise View State
  const [datewiseDate, setDatewiseDate] = useState(() => getLocalTodayStr());
  const [datewiseData, setDatewiseData] = useState(null);
  const [loadingDatewise, setLoadingDatewise] = useState(false);
  const [datewiseSearch, setDatewiseSearch] = useState('');

  // Single Entry Form
  const [entryForm, setEntryForm] = useState({
    material_id: '',
    date: getLocalTodayStr(),
    received_quantity: '',
    used_quantity: '',
    rate_per_unit: '',
    supplier_name: '',
    bill_challan_no: '',
    vehicle_no: '',
    received_by: '',
    notes: '',
  });
  const [savingEntry, setSavingEntry] = useState(false);
  const [selectedMaterialInfo, setSelectedMaterialInfo] = useState(null);

  // Master Setup
  const [groupName, setGroupName] = useState('');
  const [savingGroup, setSavingGroup] = useState(false);
  const [matForm, setMatForm] = useState({
    name: '',
    group_id: '',
    unit: 'Kg',
    minimum_stock: '',
    standard_rate: '',
    hsn_code: '',
  });
  const [savingMat, setSavingMat] = useState(false);
  const [searchMaterial, setSearchMaterial] = useState('');

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  // ── Fetching Data ───────────────────────────────────────────────────────────
  const fetchBaseData = useCallback(async () => {
    setLoadingBase(true);
    try {
      const [g, m, cs, fc] = await Promise.all([
        apiGet('/rawmaterial/groups/'),
        apiGet('/rawmaterial/materials/'),
        apiGet('/rawmaterial/current-stock/'),
        apiGet('/rawmaterial/forecast/'),
      ]);
      if (Array.isArray(g)) setGroups(g);
      if (Array.isArray(m)) {
        setMaterials(m);
        if (!selectedPassbookMatId && m.length > 0) {
          setSelectedPassbookMatId(String(m[0].id));
        }
      }
      if (cs && cs.groups) setCurrentStockData(cs);
      if (fc && fc.forecast) setForecastData(fc);
    } catch (e) {
      console.error('Error fetching base data:', e);
    } finally {
      setLoadingBase(false);
    }
  }, [selectedPassbookMatId]);

  const fetchLedger = useCallback(async () => {
    setLoadingLedger(true);
    try {
      let url = '/rawmaterial/stock-entries/?';
      if (filterMat) url += `material_id=${filterMat}&`;
      if (filterFrom) url += `from_date=${filterFrom}&`;
      if (filterTo) url += `to_date=${filterTo}&`;
      const res = await apiGet(url);
      if (Array.isArray(res)) setEntries(res);
    } catch (e) {
      console.error('Error fetching ledger:', e);
    } finally {
      setLoadingLedger(false);
    }
  }, [filterMat, filterFrom, filterTo]);

  const fetchForecast = useCallback(async () => {
    setLoadingForecast(true);
    try {
      const fc = await apiGet('/rawmaterial/forecast/');
      if (fc && fc.forecast) setForecastData(fc);
    } catch (e) {
      console.error('Error fetching forecast:', e);
    } finally {
      setLoadingForecast(false);
    }
  }, []);

  const handleGenerateAiBrief = async (customPrompt = null, focusMode = 'ALL') => {
    setLoadingAiBrief(true);
    setAiPanelOpen(true);
    try {
      const q = customPrompt !== null ? customPrompt : aiQuestion;
      const res = await apiPost('/rawmaterial/forecast/ai-brief/', {
        question: q,
        focus: focusMode,
      });
      if (res && res.brief) {
        setAiBrief(res);
      } else {
        showToast('error', 'Failed to generate AI risk brief.');
      }
    } catch (e) {
      console.error('AI brief error:', e);
      showToast('error', 'AI analysis request failed.');
    } finally {
      setLoadingAiBrief(false);
    }
  };

  const fetchPassbook = useCallback(async (matId) => {
    if (!matId) return;
    setLoadingPassbook(true);
    try {
      let url = `/rawmaterial/materials/${matId}/passbook/?`;
      if (passbookFrom) url += `from_date=${passbookFrom}&`;
      if (passbookTo) url += `to_date=${passbookTo}&`;
      const res = await apiGet(url);
      if (res && res.material) setPassbookData(res);
    } catch (e) {
      console.error('Error fetching passbook:', e);
    } finally {
      setLoadingPassbook(false);
    }
  }, [passbookFrom, passbookTo]);

  const fetchDatewiseSheet = useCallback(async (targetDate) => {
    if (!isValidDateStr(targetDate)) return;
    const reqId = ++datewiseReqIdRef.current;
    setLoadingDatewise(true);
    try {
      const res = await apiGet(`/rawmaterial/daily-sheet/?date=${targetDate}`);
      if (reqId !== datewiseReqIdRef.current) return;
      if (res && res.date) {
        setDatewiseData(res);
      }
    } catch (e) {
      if (reqId !== datewiseReqIdRef.current) return;
      showToast('error', 'Failed to load date-wise sheet.');
    } finally {
      if (reqId === datewiseReqIdRef.current) setLoadingDatewise(false);
    }
  }, []);

  const handleDatewiseStep = (delta) => {
    if (!isValidDateStr(datewiseDate)) return;
    const [y, m, day] = datewiseDate.split('-').map(Number);
    const d = new Date(y, m - 1, day);
    d.setDate(d.getDate() + delta);
    const nextStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setDatewiseDate(nextStr);
  };

  useEffect(() => {
    fetchBaseData();
  }, [fetchBaseData]);

  useEffect(() => {
    if (tab === 'ledger') fetchLedger();
    if (tab === 'forecast') fetchForecast();
    if (tab === 'passbook' && selectedPassbookMatId) fetchPassbook(selectedPassbookMatId);
  }, [tab, fetchLedger, fetchForecast, fetchPassbook, selectedPassbookMatId]);

  useEffect(() => {
    if (tab !== 'datewise' || !isValidDateStr(datewiseDate)) return;
    const timer = setTimeout(() => {
      fetchDatewiseSheet(datewiseDate);
    }, 180);
    return () => clearTimeout(timer);
  }, [tab, datewiseDate, fetchDatewiseSheet]);

  // Bulk shift row init
  useEffect(() => {
    if (materials.length > 0) {
      const rows = materials
        .filter((m) => !bulkGroupFilter || String(m.group_id) === String(bulkGroupFilter))
        .map((m) => {
          let opening = 0;
          currentStockData.groups.forEach((g) => {
            const found = g.materials?.find((mm) => mm.material_id === m.id);
            if (found) opening = found.closing_stock;
          });
          return {
            material_id: m.id,
            name: m.name,
            group_name: m.group_name,
            unit: m.unit,
            rate_per_unit: m.standard_rate || 0,
            opening: opening,
            received_quantity: '',
            supplier_name: '',
            bill_challan_no: '',
            vehicle_no: '',
            used_quantity: '',
            notes: '',
          };
        });
      setBulkRows(rows);
    }
  }, [materials, bulkGroupFilter, currentStockData]);

  // Single entry opening preview
  useEffect(() => {
    if (!entryForm.material_id) {
      setSelectedMaterialInfo(null);
      return;
    }
    const mat = materials.find((m) => String(m.id) === String(entryForm.material_id));
    if (!mat) {
      setSelectedMaterialInfo(null);
      return;
    }

    let closingStock = 0;
    currentStockData.groups.forEach((g) => {
      const found = g.materials?.find((mm) => mm.material_id === mat.id);
      if (found) closingStock = found.closing_stock;
    });

    setSelectedMaterialInfo({
      id: mat.id,
      name: mat.name,
      group: mat.group_name,
      unit: mat.unit,
      standard_rate: mat.standard_rate,
      currentClosing: closingStock,
    });

    if (!entryForm.rate_per_unit && mat.standard_rate) {
      setEntryForm((p) => ({ ...p, rate_per_unit: mat.standard_rate }));
    }
  }, [entryForm.material_id, materials, currentStockData, entryForm.rate_per_unit]);

  // Handlers
  async function handleBulkShiftSubmit(e) {
    e.preventDefault();
    setSavingBulk(true);
    const activeEntries = bulkRows
      .filter((r) => parseFloat(r.received_quantity) > 0 || parseFloat(r.used_quantity) > 0)
      .map((r) => ({
        material_id: r.material_id,
        received_quantity: parseFloat(r.received_quantity) || 0,
        used_quantity: parseFloat(r.used_quantity) || 0,
        rate_per_unit: parseFloat(r.rate_per_unit) || 0,
        supplier_name: r.supplier_name || '',
        bill_challan_no: r.bill_challan_no || '',
        vehicle_no: r.vehicle_no || '',
        notes: r.notes || '',
      }));

    if (activeEntries.length === 0) {
      showToast('error', 'Please enter Received or Used quantities for at least one material.');
      setSavingBulk(false);
      return;
    }

    const res = await apiPost('/rawmaterial/stock-entries/bulk/', {
      date: bulkDate,
      entries: activeEntries,
    });
    setSavingBulk(false);

    if (res && res.ok) {
      showToast('success', `Shift saved! ${res.data?.saved_count || activeEntries.length} items updated for ${bulkDate}`);
      fetchBaseData();
      fetchLedger();
    } else {
      showToast('error', res?.data?.error || 'Failed to save bulk entries');
    }
  }

  async function handleSingleEntrySubmit(e) {
    e.preventDefault();
    if (!entryForm.material_id || !entryForm.date) {
      showToast('error', 'Material and Date are required');
      return;
    }
    setSavingEntry(true);
    const payload = {
      material_id: entryForm.material_id,
      date: entryForm.date,
      received_quantity: entryForm.received_quantity || 0,
      used_quantity: entryForm.used_quantity || 0,
      rate_per_unit: entryForm.rate_per_unit || 0,
      supplier_name: entryForm.supplier_name || '',
      bill_challan_no: entryForm.bill_challan_no || '',
      vehicle_no: entryForm.vehicle_no || '',
      received_by: entryForm.received_by || '',
      notes: entryForm.notes || '',
    };
    const res = await apiPost('/rawmaterial/stock-entries/', payload);
    setSavingEntry(false);

    if (res && res.ok) {
      showToast('success', `Entry recorded! Closing: ${res.data?.closing} ${res.data?.unit || ''}`);
      setEntryForm((p) => ({
        ...p,
        received_quantity: '',
        used_quantity: '',
        bill_challan_no: '',
        vehicle_no: '',
        notes: '',
      }));
      fetchBaseData();
      fetchLedger();
    } else {
      showToast('error', res?.data?.error || res?.data?.detail || 'Failed to save entry');
    }
  }

  async function handleAddGroup(e) {
    e.preventDefault();
    if (!groupName.trim()) return showToast('error', 'Group name required');
    setSavingGroup(true);
    const res = await apiPost('/rawmaterial/groups/', { name: groupName.trim() });
    setSavingGroup(false);
    if (res && res.ok) {
      showToast('success', `Category "${res.data?.name || groupName}" created!`);
      setGroupName('');
      fetchBaseData();
    } else {
      showToast('error', res?.data?.error || 'Failed to add group');
    }
  }

  async function handleAddMaterial(e) {
    e.preventDefault();
    if (!matForm.name.trim() || !matForm.group_id) {
      showToast('error', 'Name and Group are required');
      return;
    }
    setSavingMat(true);
    const res = await apiPost('/rawmaterial/materials/', {
      name: matForm.name.trim(),
      group_id: matForm.group_id,
      unit: matForm.unit || 'Kg',
      minimum_stock: matForm.minimum_stock || 0,
      standard_rate: matForm.standard_rate || 0,
      hsn_code: matForm.hsn_code || '',
    });
    setSavingMat(false);
    if (res && res.ok) {
      showToast('success', `Material "${res.data?.name}" registered!`);
      setMatForm((p) => ({ ...p, name: '', minimum_stock: '', standard_rate: '', hsn_code: '' }));
      fetchBaseData();
    } else {
      showToast('error', res?.data?.error || 'Failed to add material');
    }
  }

  async function handleDeleteEntry(id) {
    if (!confirm('Are you sure you want to delete this stock entry?')) return;
    const res = await apiDelete(`/rawmaterial/stock-entries/${id}/`);
    if (res && res.ok) {
      showToast('success', 'Entry deleted');
      fetchLedger();
      fetchBaseData();
    }
  }

  async function handleDeleteMaterial(id, name) {
    if (!confirm(`Delete material "${name}"?`)) return;
    const res = await apiDelete(`/rawmaterial/materials/${id}/`);
    if (res && res.ok) {
      showToast('success', 'Material deleted');
      fetchBaseData();
    }
  }

  async function handleDeleteGroup(id, name) {
    if (!confirm(`Delete category "${name}" and all materials inside?`)) return;
    const res = await apiDelete(`/rawmaterial/groups/${id}/`);
    if (res && res.ok) {
      showToast('success', 'Category deleted');
      fetchBaseData();
    }
  }

  const filteredPassbookTransactions = useMemo(() => {
    if (!passbookData?.transactions) return [];
    if (!passbookTableSearch.trim()) return passbookData.transactions;
    const q = passbookTableSearch.trim().toLowerCase();
    return passbookData.transactions.filter((t) =>
      (t.particulars && t.particulars.toLowerCase().includes(q)) ||
      (t.supplier_name && t.supplier_name.toLowerCase().includes(q)) ||
      (t.bill_challan_no && t.bill_challan_no.toLowerCase().includes(q)) ||
      (t.date && t.date.toLowerCase().includes(q))
    );
  }, [passbookData?.transactions, passbookTableSearch]);

  function openPassbookFor(materialId) {
    const mId = String(materialId);
    setSelectedPassbookMatId(mId);
    setTab('passbook');
    fetchPassbook(mId);
  }

  const todayStr = new Date().toISOString().slice(0, 10);

  // Formatted valuation
  const totalValuationFormatted = useMemo(() => {
    const val = currentStockData.total_valuation || 0;
    if (val >= 10000000) return `Rs ${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `Rs ${(val / 100000).toFixed(2)} L`;
    return `Rs ${val.toLocaleString()}`;
  }, [currentStockData]);

  // Total daily factory burn (True Kg & Ltr separated from backend)
  const totalDailyBurnKg = forecastData.kpis?.total_daily_burn_kg || 0;
  const totalDailyBurnLtr = forecastData.kpis?.total_daily_burn_ltr || 0;

  // Unique forecast category groups
  const forecastGroups = useMemo(() => {
    const set = new Set();
    (forecastData.forecast || []).forEach((f) => {
      if (f.group_name) set.add(f.group_name);
    });
    return Array.from(set).sort();
  }, [forecastData]);

  // Filtered & sorted forecast items
  const filteredForecast = useMemo(() => {
    const list = (forecastData.forecast || []).filter((f) => {
      const q = forecastSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        f.material_name.toLowerCase().includes(q) ||
        f.group_name.toLowerCase().includes(q) ||
        (f.risk_reason && f.risk_reason.toLowerCase().includes(q));

      if (!matchesSearch) return false;
      if (forecastGroupFilter !== 'ALL' && f.group_name !== forecastGroupFilter) return false;

      if (forecastFilter === 'CRITICAL') {
        return f.status === 'OUT OF STOCK' || f.status === 'CRITICAL' || f.status === 'NEGATIVE STOCK';
      }
      if (forecastFilter === 'LOW') {
        return f.status === 'LOW BUFFER';
      }
      if (forecastFilter === 'ANOMALY') {
        return Boolean(f.is_negative_anomaly) || f.trend === 'ACCELERATING';
      }
      if (forecastFilter === 'HEALTHY') {
        return f.status === 'HEALTHY';
      }
      if (forecastFilter === 'OVERSTOCKED') {
        return f.status === 'OVERSTOCKED';
      }
      if (forecastFilter === 'DORMANT') {
        return f.status === 'DORMANT';
      }
      return true;
    });

    if (forecastSort === 'DAYS') {
      return [...list].sort((a, b) => (a.days_left ?? 99999) - (b.days_left ?? 99999));
    }
    if (forecastSort === 'TREND') {
      return [...list].sort((a, b) => (b.trend_pct ?? -999) - (a.trend_pct ?? -999));
    }
    if (forecastSort === 'VALUATION') {
      return [...list].sort((a, b) => (b.valuation || 0) - (a.valuation || 0));
    }
    return list;
  }, [forecastData, forecastFilter, forecastGroupFilter, forecastSort, forecastSearch]);

  const criticalCount = forecastData.kpis?.critical_count || 0;
  const lowCount = forecastData.kpis?.low_count || 0;
  const healthyCount = forecastData.kpis?.healthy_count ?? 0;
  const overstockedCount = forecastData.kpis?.overstocked_count || 0;
  const dormantCount = forecastData.kpis?.dormant_count || 0;
  const anomalyCount = forecastData.kpis?.anomaly_count || 0;
  const acceleratingCount = useMemo(
    () => (forecastData.forecast || []).filter((f) => f.trend === 'ACCELERATING').length,
    [forecastData]
  );
  const topDepletionItem = useMemo(() => {
    const active = (forecastData.forecast || []).filter((f) => f.status !== 'DORMANT');
    return active[0] || forecastData.forecast?.[0] || null;
  }, [forecastData]);

  return (
    <>
      <Navbar />

      {/* Edge-to-Edge Container (Zero lateral pinch, 100% full screen width) */}
      <div
        style={{
          width: '100%',
          maxWidth: '100%',
          minHeight: '100vh',
          background: '#f8fafc',
          color: '#0f172a',
          padding: '24px 28px',
          boxSizing: 'border-box',
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        }}
      >
        {/* Toast Alert */}
        {toast && (
          <div
            style={{
              position: 'fixed',
              top: '20px',
              right: '28px',
              zIndex: 9999,
              padding: '14px 22px',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '0.86rem',
              background: toast.type === 'success' ? theme.greenSoft : theme.redSoft,
              color: toast.type === 'success' ? theme.greenDark : theme.redDark,
              border: `1.5px solid ${toast.type === 'success' ? '#86efac' : '#fca5a5'}`,
              boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
              maxWidth: '440px',
            }}
          >
            {toast.text}
          </div>
        )}

        {/* ── Page Header & Quick Controls (Cycle Tyre Style) ────────────────── */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            marginBottom: '20px',
            background: '#ffffff',
            padding: '18px 24px',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #2563eb, #3b82f6)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '20px',
                boxShadow: '0 4px 10px rgba(37,99,235,0.2)',
              }}
            >
              <i className="fas fa-boxes-stacked"></i>
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h1 style={{ fontSize: '22px', fontWeight: '800', margin: 0, color: '#0f172a', letterSpacing: '-0.02em' }}>
                  Raw Material Intelligence & Ledgers
                </h1>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    background: '#eff6ff',
                    color: '#2563eb',
                    padding: '3px 9px',
                    borderRadius: '20px',
                    border: '1px solid #bfdbfe',
                  }}
                >
                  Live ERP Sync
                </span>
              </div>
              <p style={{ margin: '3px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                Factory Stock Matrix • Daily Movement Register • Material Passbooks & AI Forecast
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 6px 4px 10px',
                borderRadius: '8px',
                border: '1px solid #a7f3d0',
                background: '#ecfdf5',
              }}
            >
              <input
                type="month"
                value={reportMonth}
                onChange={(e) => setReportMonth(e.target.value)}
                title="Select month for Monthly Stock Excel Report"
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#065f46',
                  fontSize: '12px',
                  fontWeight: '700',
                  outline: 'none',
                  cursor: 'pointer',
                }}
              />
              <a
                href={`https://api.radhuerp.site/api/rawmaterial/monthly-report/export-excel/?month=${reportMonth}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  background: '#059669',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: '700',
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                <i className="fas fa-file-excel"></i> Monthly Excel
              </a>
            </div>
            <button
              onClick={() => window.print()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '9px 16px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontSize: '13px',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
              onMouseLeave={(e) => (e.currentTarget.style.background = '#ffffff')}
            >
              <i className="fas fa-print" style={{ color: '#64748b' }}></i> Print Statement
            </button>
            <button
              onClick={() => {
                fetchBaseData();
                if (tab === 'ledger') fetchLedger();
                if (tab === 'forecast') fetchForecast();
                if (tab === 'passbook') fetchPassbook(selectedPassbookMatId);
                if (tab === 'datewise') fetchDatewiseSheet(datewiseDate);
                if (tab === 'bulk') fetchDailySheet(sheetDate);
                showToast('success', 'Real-time telemetry refreshed');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '9px 18px',
                borderRadius: '8px',
                border: 'none',
                background: '#2563eb',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: '600',
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(37,99,235,0.25)',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#1d4ed8')}
              onMouseLeave={(e) => (e.currentTarget.style.background = '#2563eb')}
            >
              <i className="fas fa-sync-alt"></i> Refresh Telemetry
            </button>
          </div>
        </div>

        {/* ── Executive Telemetry Cards (4 Stat Cards) ───────────────────────── */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: '16px',
            marginBottom: '20px',
          }}
        >
          {/* Card 1: Valuation */}
          <div
            style={{
              background: '#ffffff',
              padding: '18px 22px',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Inventory Valuation
              </span>
              <span
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: '#f1f5f9',
                  color: '#475569',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '13px',
                }}
              >
                <i className="fas fa-coins"></i>
              </span>
            </div>
            <div style={{ fontSize: '26px', fontWeight: '800', color: '#0f172a', marginTop: '8px', letterSpacing: '-0.02em' }}>
              {totalValuationFormatted}
            </div>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
              {(materials.length - dormantCount)} active • {dormantCount} dormant items
            </div>
          </div>

          {/* Card 2: Line Stoppage Risk */}
          <div
            onClick={() => { setTab('forecast'); setForecastFilter('CRITICAL'); }}
            style={{
              background: '#ffffff',
              padding: '18px 22px',
              borderRadius: '14px',
              border: `1px solid ${criticalCount > 0 ? '#fee2e2' : '#e2e8f0'}`,
              boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
              cursor: 'pointer',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', fontWeight: '800', color: criticalCount > 0 ? '#dc2626' : '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Stoppage Risk Items
              </span>
              <span
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: criticalCount > 0 ? '#fee2e2' : '#f1f5f9',
                  color: criticalCount > 0 ? '#dc2626' : '#475569',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '13px',
                }}
              >
                <i className="fas fa-triangle-exclamation"></i>
              </span>
            </div>
            <div style={{ fontSize: '26px', fontWeight: '800', color: criticalCount > 0 ? '#dc2626' : '#0f172a', marginTop: '8px', letterSpacing: '-0.02em' }}>
              {criticalCount} <span style={{ fontSize: '13px', fontWeight: '500', color: '#64748b' }}>active critical</span>
            </div>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
              {lowCount} low buffer{anomalyCount > 0 ? ` • ${anomalyCount} ledger anomaly` : ''}
            </div>
          </div>

          {/* Card 3: Daily Burn Rate */}
          <div
            style={{
              background: '#ffffff',
              padding: '18px 22px',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Factory Burn Rate (EWMA)
              </span>
              <span
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: '#f1f5f9',
                  color: '#475569',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '13px',
                }}
              >
                <i className="fas fa-fire"></i>
              </span>
            </div>
            <div style={{ fontSize: '26px', fontWeight: '800', color: '#0f172a', marginTop: '8px', letterSpacing: '-0.02em' }}>
              {totalDailyBurnKg.toLocaleString(undefined, { maximumFractionDigits: 0 })} <span style={{ fontSize: '13px', fontWeight: '500', color: '#64748b' }}>Kg / Day</span>
            </div>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
              +{totalDailyBurnLtr.toLocaleString(undefined, { maximumFractionDigits: 0 })} Ltr/d liquids • {forecastData.kpis?.factory_op_days_30d || 0} op days (30d)
            </div>
          </div>

          {/* Card 4: Earliest Run-Out Alert */}
          <div
            onClick={() => { setTab('forecast'); setForecastFilter('CRITICAL'); }}
            style={{
              background: '#ffffff',
              padding: '18px 22px',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
              cursor: 'pointer',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Top Priority Risk
              </span>
              <span
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: '#ede9fe',
                  color: '#6d28d9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '13px',
                }}
              >
                <i className="fas fa-clock"></i>
              </span>
            </div>
            {topDepletionItem ? (
              <>
                <div style={{ fontSize: '18px', fontWeight: '800', color: '#0f172a', marginTop: '8px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {topDepletionItem.material_name}
                </div>
                <div style={{ fontSize: '12px', fontWeight: '700', color: '#dc2626', marginTop: '4px' }}>
                  {topDepletionItem.status === 'NEGATIVE STOCK'
                    ? `${topDepletionItem.closing_stock} ${topDepletionItem.unit} • Verify GRN`
                    : topDepletionItem.days_left !== null
                    ? `${topDepletionItem.days_left}d Left (${topDepletionItem.op_days_left ?? topDepletionItem.days_left} op d) • ${topDepletionItem.run_out_date}`
                    : `${topDepletionItem.status}`}
                </div>
              </>
            ) : (
              <div style={{ fontSize: '14px', color: '#94a3b8', marginTop: '8px' }}>No depletion alerts</div>
            )}
          </div>
        </div>

        {/* ── Tab Navigation (Smooth Modern Pill Switcher) ────────────────── */}
        <div
          style={{
            display: 'flex',
            gap: '6px',
            background: '#ffffff',
            padding: '6px',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            marginBottom: '20px',
            overflowX: 'auto',
            boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
          }}
        >
          {TABS.map((t) => {
            const isActive = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '9px 16px',
                  borderRadius: '10px',
                  border: 'none',
                  fontWeight: isActive ? 700 : 600,
                  fontSize: '13px',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  background: isActive ? '#2563eb' : 'transparent',
                  color: isActive ? '#ffffff' : '#475569',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease',
                  boxShadow: isActive ? '0 2px 6px rgba(37,99,235,0.25)' : 'none',
                }}
                onMouseEnter={(e) => {
                  if (!isActive) e.currentTarget.style.background = '#f1f5f9';
                }}
                onMouseLeave={(e) => {
                  if (!isActive) e.currentTarget.style.background = 'transparent';
                }}
              >
                <span>{t.icon}</span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* ════════════════════════════════════════════════════════════════════ */}
        {tab === 'forecast' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* ── Adaptive Risk Intelligence & AI Procurement Strategist Panel ── */}
            <div
              style={{
                background: '#ffffff',
                borderRadius: '12px',
                border: '1px solid #cbd5e1',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  padding: '14px 20px',
                  background: '#f8fafc',
                  borderBottom: '1px solid #e2e8f0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: '#dbeafe',
                      color: '#1d4ed8',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '14px',
                    }}
                  >
                    <i className="fas fa-brain"></i>
                  </span>
                  <div>
                    <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>
                      Adaptive Risk Intelligence &amp; AI Procurement Strategist
                    </div>
                    <div style={{ fontSize: '0.73rem', color: '#64748b', display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '2px' }}>
                      <span>EWMA (7d/14d/30d/60d) + 95% Statistical Safety Floor</span>
                      {forecastData.kpis?.anchor_date && (
                        <span>• Full Sheet Anchor: <strong>{forecastData.kpis.anchor_date}</strong></span>
                      )}
                      {forecastData.kpis?.estimated_urgent_po_cost > 0 && (
                        <span>• Known Urgent PO Est: <strong style={{ color: '#b91c1c' }}>Rs {Number(forecastData.kpis.estimated_urgent_po_cost).toLocaleString()}</strong></span>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button
                    onClick={() => handleGenerateAiBrief(null, forecastFilter === 'OVERSTOCKED' ? 'OVERSTOCK' : forecastFilter === 'ANOMALY' ? 'ANOMALY' : 'ALL')}
                    disabled={loadingAiBrief}
                    style={{
                      padding: '8px 15px',
                      borderRadius: '8px',
                      border: 'none',
                      background: loadingAiBrief ? '#93c5fd' : '#1d4ed8',
                      color: '#ffffff',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: loadingAiBrief ? 'wait' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                    }}
                  >
                    <i className={`fas ${loadingAiBrief ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`}></i>
                    <span>{loadingAiBrief ? 'Analyzing Factory Stock...' : 'Generate AI Action Plan'}</span>
                  </button>
                  <button
                    onClick={() => setAiPanelOpen((v) => !v)}
                    style={{
                      padding: '7px 11px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#475569',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {aiPanelOpen ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {aiPanelOpen && (
                <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {/* Instant Live Telemetry Signals */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
                    {/* Digest Headlines */}
                    <div style={{ background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', padding: '12px 14px' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#334155', textTransform: 'uppercase', marginBottom: '6px' }}>
                        Live Plant Diagnostics
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '0.78rem', color: '#1e293b', lineHeight: 1.55 }}>
                        {(forecastData.kpis?.ai_summary?.headlines || []).map((h, i) => (
                          <li key={i}>{h}</li>
                        ))}
                      </ul>
                    </div>

                    {/* Negative Anomalies & Batch Risks */}
                    <div style={{ background: anomalyCount > 0 ? '#fef2f2' : '#f8fafc', borderRadius: '8px', border: `1px solid ${anomalyCount > 0 ? '#fecaca' : '#e2e8f0'}`, padding: '12px 14px' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 800, color: anomalyCount > 0 ? '#b91c1c' : '#334155', textTransform: 'uppercase', marginBottom: '6px' }}>
                        Ledger Audits &amp; Demand Surges
                      </div>
                      {(forecastData.kpis?.ai_summary?.anomaly_alerts || []).length > 0 ? (
                        <div style={{ fontSize: '0.76rem', color: '#991b1b', marginBottom: '6px', lineHeight: 1.45 }}>
                          {forecastData.kpis.ai_summary.anomaly_alerts.map((a, i) => (
                            <div key={i}>• <strong>Verify GRN:</strong> {a}</div>
                          ))}
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.76rem', color: '#166534', marginBottom: '6px' }}>No negative stock ledger discrepancies.</div>
                      )}
                      {(forecastData.kpis?.ai_summary?.accelerating_watch || []).length > 0 && (
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                          {forecastData.kpis.ai_summary.accelerating_watch.map((w, i) => (
                            <span key={i} style={{ fontSize: '0.7rem', fontWeight: 700, padding: '2px 7px', borderRadius: '6px', background: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa' }}>
                              {w.material_name} +{Math.round(w.trend_pct)}%
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Interactive Prompt Bar for Gemini AI Agent */}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="text"
                      value={aiQuestion}
                      onChange={(e) => setAiQuestion(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleGenerateAiBrief(); }}
                      placeholder="Ask AI Strategist (e.g., Aaj ka urgent PO plan do / Overstock mein kitna paisa fasa hai?)"
                      style={{ ...inputBase, flex: '1 1 280px', padding: '8px 12px', fontSize: '0.8rem', borderColor: '#cbd5e1' }}
                    />
                    {[
                      { label: 'Urgent PO Plan', q: 'Aaj aur is week ke liye urgent Purchase Order plan do with exact quantities.', focus: 'CRITICAL' },
                      { label: 'Audit Negative Stock', q: 'Jo items negative closing dikha rahe hain aur accelerating burn items ka audit analysis do.', focus: 'ANOMALY' },
                      { label: 'Overstock Cash Hold', q: 'Overstocked items ka review karke batao kaunse purchases hold karke working capital bachayein.', focus: 'OVERSTOCK' },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        onClick={() => { setAiQuestion(preset.q); handleGenerateAiBrief(preset.q, preset.focus); }}
                        disabled={loadingAiBrief}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          background: '#f8fafc',
                          color: '#334155',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {/* Rendered Gemini / Algorithmic AI Brief */}
                  {aiBrief && (
                    <div
                      style={{
                        background: '#f8fafc',
                        borderRadius: '10px',
                        border: '1px solid #bfdbfe',
                        padding: '14px 18px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', borderBottom: '1px solid #dbeafe', paddingBottom: '6px' }}>
                        <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#1e40af', textTransform: 'uppercase' }}>
                          AI Procurement Brief ({aiBrief.model || aiBrief.source})
                        </span>
                        <button
                          onClick={() => setAiBrief(null)}
                          style={{ border: 'none', background: 'transparent', color: '#64748b', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                        >
                          Clear
                        </button>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#1e293b', lineHeight: 1.6 }}>
                        {aiBrief.brief.split('\n').map((line, idx) => {
                          const t = line.trim();
                          if (!t) return <div key={idx} style={{ height: '6px' }} />;
                          if (t === '---') return <hr key={idx} style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '8px 0' }} />;
                          const renderInlineBold = (txt) =>
                            txt.split(/(\*\*.*?\*\*)/g).map((part, pi) =>
                              part.startsWith('**') && part.endsWith('**')
                                ? <strong key={pi}>{part.slice(2, -2)}</strong>
                                : part
                            );
                          if (t.startsWith('###') || t.startsWith('####')) {
                            return (
                              <div key={idx} style={{ fontWeight: 800, fontSize: '0.86rem', color: '#0f172a', marginTop: '8px', marginBottom: '3px' }}>
                                {renderInlineBold(t.replace(/^#+\s*/, ''))}
                              </div>
                            );
                          }
                          if (t.startsWith('* ') || t.startsWith('- ')) {
                            return (
                              <div key={idx} style={{ paddingLeft: '14px', position: 'relative', marginBottom: '2px' }}>
                                <span style={{ position: 'absolute', left: '2px' }}>•</span>
                                {renderInlineBold(t.slice(2))}
                              </div>
                            );
                          }
                          return <div key={idx}>{renderInlineBold(t)}</div>;
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Filter Control Bar */}
            <div
              style={{
                background: theme.canvas,
                borderRadius: '10px',
                border: `1px solid ${theme.border}`,
                padding: '14px 20px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                boxShadow: theme.cardShadow,
              }}
            >
              {/* Status Filter Pills */}
              <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap' }}>
                {[
                  { id: 'ALL', label: 'All Materials', count: (forecastData.forecast || []).length, color: theme.text },
                  { id: 'CRITICAL', label: 'Critical / Out', count: criticalCount, color: theme.redDark, bg: theme.redSoft },
                  { id: 'LOW', label: 'Low Buffer', count: lowCount, color: theme.amberDark, bg: theme.amberSoft },
                  { id: 'ANOMALY', label: 'Audit & Surging', count: anomalyCount + acceleratingCount, color: '#7c2d12', bg: '#ffedd5' },
                  { id: 'HEALTHY', label: 'Healthy', count: healthyCount, color: theme.greenDark, bg: theme.greenSoft },
                  { id: 'OVERSTOCKED', label: 'Overstocked', count: overstockedCount, color: theme.primaryDark, bg: theme.primarySoft },
                  { id: 'DORMANT', label: 'Dormant (90d 0)', count: dormantCount, color: '#475569', bg: '#f1f5f9' },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setForecastFilter(f.id)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '8px',
                      border: forecastFilter === f.id ? `2px solid ${f.color}` : `1px solid ${theme.border}`,
                      background: forecastFilter === f.id ? (f.bg || '#f1f5f9') : theme.canvas,
                      color: forecastFilter === f.id ? f.color : theme.textSub,
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <span>{f.label}</span>
                    <span
                      style={{
                        padding: '1px 6px',
                        borderRadius: '10px',
                        background: '#00000010',
                        fontSize: '0.68rem',
                      }}
                    >
                      {f.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Group + Sort + Search + View Toggle */}
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <select
                  value={forecastGroupFilter}
                  onChange={(e) => setForecastGroupFilter(e.target.value)}
                  style={{ ...inputBase, width: 'auto', padding: '6px 10px', fontSize: '0.78rem', fontWeight: 600 }}
                >
                  <option value="ALL">All Categories</option>
                  {forecastGroups.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>

                <select
                  value={forecastSort}
                  onChange={(e) => setForecastSort(e.target.value)}
                  style={{ ...inputBase, width: 'auto', padding: '6px 10px', fontSize: '0.78rem', fontWeight: 600 }}
                >
                  <option value="RISK">Sort: Urgency Score</option>
                  <option value="DAYS">Sort: Shortest Runway</option>
                  <option value="TREND">Sort: 7d Burn Surge %</option>
                  <option value="VALUATION">Sort: Valuation</option>
                </select>

                <div style={{ width: '210px' }}>
                  <input
                    type="text"
                    placeholder="Search material or diagnosis..."
                    style={{ ...inputBase, padding: '6px 11px', fontSize: '0.78rem' }}
                    value={forecastSearch}
                    onChange={(e) => setForecastSearch(e.target.value)}
                  />
                </div>

                <div
                  style={{
                    display: 'flex',
                    background: '#f1f5f9',
                    borderRadius: '6px',
                    padding: '3px',
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  <button
                    onClick={() => setForecastViewMode('CARDS')}
                    style={{
                      padding: '5px 11px',
                      borderRadius: '4px',
                      border: 'none',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      background: forecastViewMode === 'CARDS' ? theme.canvas : 'transparent',
                      color: forecastViewMode === 'CARDS' ? theme.text : theme.textSub,
                      boxShadow: forecastViewMode === 'CARDS' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    }}
                  >
                    Card Grid
                  </button>
                  <button
                    onClick={() => setForecastViewMode('TABLE')}
                    style={{
                      padding: '5px 11px',
                      borderRadius: '4px',
                      border: 'none',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      background: forecastViewMode === 'TABLE' ? theme.canvas : 'transparent',
                      color: forecastViewMode === 'TABLE' ? theme.text : theme.textSub,
                      boxShadow: forecastViewMode === 'TABLE' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    }}
                  >
                    Dense Table
                  </button>
                </div>
              </div>
            </div>

            {/* ── View 1: Adaptive Intelligence Cards ───────────────────────── */}
            {forecastViewMode === 'CARDS' && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(365px, 1fr))',
                  gap: '16px',
                }}
              >
                {loadingForecast ? (
                  <div style={{ gridColumn: '1 / -1', padding: '60px', textAlign: 'center', color: theme.textFaint }}>
                    Running adaptive multi-horizon burn telemetry...
                  </div>
                ) : filteredForecast.length === 0 ? (
                  <div style={{ gridColumn: '1 / -1', padding: '60px', textAlign: 'center', color: theme.textFaint, background: theme.canvas, borderRadius: '10px', border: `1px solid ${theme.border}` }}>
                    No materials matched the selected urgency filter.
                  </div>
                ) : (
                  filteredForecast.map((item) => {
                    const isNeg = item.status === 'NEGATIVE STOCK';
                    const isCritical = item.status === 'OUT OF STOCK' || item.status === 'CRITICAL' || isNeg;
                    const isLow = item.status === 'LOW BUFFER';
                    const isOver = item.status === 'OVERSTOCKED';
                    const isDormant = item.status === 'DORMANT';

                    const safetyTarget = item.dynamic_safety_stock > 0 ? item.dynamic_safety_stock : (item.minimum_stock > 0 ? item.minimum_stock : 0);
                    const bufferRatio = isDormant
                      ? 100
                      : item.closing_stock <= 0
                      ? 4
                      : safetyTarget > 0
                      ? Math.min(100, Math.max(6, (item.closing_stock / (safetyTarget * 2)) * 100))
                      : 65;

                    const cardBorderColor = isCritical
                      ? '#fca5a5'
                      : isLow
                      ? '#fcd34d'
                      : isOver
                      ? '#bfdbfe'
                      : theme.border;

                    const barColor = isCritical
                      ? '#ef4444'
                      : isLow
                      ? '#f59e0b'
                      : isOver
                      ? '#3b82f6'
                      : isDormant
                      ? '#94a3b8'
                      : '#10b981';

                    const badgeBg = isCritical
                      ? theme.redSoft
                      : isLow
                      ? theme.amberSoft
                      : isOver
                      ? theme.primarySoft
                      : isDormant
                      ? '#f1f5f9'
                      : theme.greenSoft;

                    return (
                      <div
                        key={item.material_id}
                        style={{
                          background: theme.canvas,
                          borderRadius: '12px',
                          border: `1.5px solid ${cardBorderColor}`,
                          padding: '17px 19px',
                          boxShadow: isCritical ? '0 4px 16px rgba(239, 68, 68, 0.08)' : theme.cardShadow,
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '12px',
                          position: 'relative',
                          overflow: 'hidden',
                          opacity: isDormant ? 0.84 : 1,
                        }}
                      >
                        {/* Top Accent Strip */}
                        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '4px', background: barColor }} />

                        {/* Top: Category + Demand Pattern + Risk Score + Status Badge */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '6px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: theme.textSub, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                {item.group_name}
                              </span>
                              {item.demand_pattern && (
                                <span style={{ fontSize: '0.62rem', fontWeight: 700, color: '#475569', background: '#f1f5f9', padding: '1px 6px', borderRadius: '4px' }}>
                                  {item.demand_pattern}
                                </span>
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                              {!isDormant && (
                                <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#64748b' }}>
                                  Score {item.risk_score}
                                </span>
                              )}
                              <span
                                style={{
                                  padding: '3px 8px',
                                  borderRadius: '12px',
                                  background: badgeBg,
                                  color: item.status_color,
                                  fontSize: '0.66rem',
                                  fontWeight: 800,
                                  letterSpacing: '0.03em',
                                }}
                              >
                                {item.status}
                              </span>
                            </div>
                          </div>

                          <div style={{ fontSize: '1.02rem', fontWeight: 900, color: theme.text, lineHeight: 1.3 }}>
                            {item.material_name}
                          </div>
                        </div>

                        {/* Middle: Stock vs Runway */}
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '1.15fr 1fr',
                            gap: '12px',
                            background: '#f8fafc',
                            borderRadius: '8px',
                            padding: '11px 13px',
                            border: `1px solid ${theme.border}`,
                          }}
                        >
                          <div>
                            <div style={{ fontSize: '0.66rem', fontWeight: 700, color: theme.textSub, textTransform: 'uppercase' }}>
                              Closing Stock
                            </div>
                            <div style={{ fontSize: '1.28rem', fontWeight: 900, color: isCritical ? theme.red : theme.text, marginTop: '2px' }}>
                              {Number(item.closing_stock).toFixed(1)} <span style={{ fontSize: '0.74rem', fontWeight: 600, color: theme.textSub }}>{item.unit}</span>
                            </div>
                            <div style={{ fontSize: '0.69rem', color: theme.textFaint, marginTop: '2px' }}>
                              {item.closing_kg ? `${Number(item.closing_kg).toLocaleString()} Kg • ` : ''}
                              {item.valuation > 0 ? `Rs ${Number(item.valuation).toLocaleString()}` : 'No rate entered'}
                            </div>
                          </div>

                          <div style={{ borderLeft: `1px solid ${theme.border}`, paddingLeft: '12px' }}>
                            <div style={{ fontSize: '0.66rem', fontWeight: 700, color: theme.textSub, textTransform: 'uppercase' }}>
                              Est. Runway
                            </div>
                            <div
                              style={{
                                fontSize: '1.28rem',
                                fontWeight: 900,
                                color: isCritical ? theme.red : isLow ? theme.amber : isDormant ? '#64748b' : theme.green,
                                marginTop: '2px',
                              }}
                            >
                              {isNeg
                                ? 'Audit'
                                : item.days_left !== null
                                ? `${item.days_left}d`
                                : isDormant
                                ? 'Idle'
                                : '365d+'}
                            </div>
                            <div style={{ fontSize: '0.69rem', color: theme.textFaint, marginTop: '2px' }}>
                              {item.batches_remaining !== null
                                ? `~${item.batches_remaining} batches (${item.op_days_left} op d)`
                                : item.op_days_left !== null && !isNeg
                                ? `${item.op_days_left} op d • ${item.run_out_date}`
                                : item.run_out_date}
                            </div>
                          </div>
                        </div>

                        {/* Velocity Telemetry & Statistical Safety Meter */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.71rem', fontWeight: 700, marginBottom: '5px', gap: '6px' }}>
                            <span style={{ color: theme.textSub }}>
                              EWMA: <strong style={{ color: theme.text }}>{item.daily_velocity}</strong> {item.unit}/d
                              {!isDormant && (
                                <span style={{ color: '#94a3b8', fontWeight: 600 }}> (7d: {item.velocity_7d} | 30d: {item.velocity_30d})</span>
                              )}
                            </span>
                            {item.trend === 'ACCELERATING' && (
                              <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#c2410c', background: '#ffedd5', padding: '1px 6px', borderRadius: '6px' }}>
                                +{Math.round(item.trend_pct)}% SURGE
                              </span>
                            )}
                            {item.trend === 'DECELERATING' && (
                              <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#0369a1', background: '#e0f2fe', padding: '1px 6px', borderRadius: '6px' }}>
                                {Math.round(item.trend_pct)}% SLOW
                              </span>
                            )}
                          </div>

                          <div style={{ width: '100%', height: '6px', borderRadius: '4px', background: '#e2e8f0', overflow: 'hidden' }}>
                            <div style={{ width: `${bufferRatio}%`, height: '100%', background: barColor, borderRadius: '4px', transition: 'width 0.4s ease' }} />
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.67rem', color: '#64748b', marginTop: '4px' }}>
                            <span>Safety Floor: <strong>{safetyTarget} {item.unit}</strong> (LT {item.lead_time_days}d)</span>
                            <span>{item.active_days_30d}/{item.total_op_days_30d} active d • {item.confidence} conf.</span>
                          </div>
                        </div>

                        {/* Root-Cause Diagnostic Explanation */}
                        {item.risk_reason && (
                          <div
                            style={{
                              fontSize: '0.73rem',
                              lineHeight: 1.45,
                              color: isCritical ? '#991b1b' : '#475569',
                              background: isCritical ? '#fef2f2' : '#f8fafc',
                              border: `1px solid ${isCritical ? '#fecaca' : '#e2e8f0'}`,
                              borderRadius: '7px',
                              padding: '7px 10px',
                            }}
                          >
                            {item.risk_reason}
                          </div>
                        )}

                        {/* Bottom: Reorder Recommendation + Action Buttons */}
                        <div
                          style={{
                            paddingTop: '10px',
                            borderTop: `1px solid ${theme.border}`,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <div>
                            <div style={{ fontSize: '0.66rem', color: theme.textFaint, fontWeight: 700, textTransform: 'uppercase' }}>
                              Recommended PO Qty
                            </div>
                            <div style={{ fontSize: '0.86rem', fontWeight: 800, color: item.recommended_reorder > 0 ? theme.red : isOver ? theme.primaryDark : theme.greenDark }}>
                              {item.recommended_reorder > 0
                                ? `+${item.recommended_reorder.toLocaleString()} ${item.unit}`
                                : isOver
                                ? 'Hold Purchases (>90d)'
                                : isDormant
                                ? 'Zero Demand (90d)'
                                : 'Stock Sufficient'}
                              {item.recommended_po_cost > 0 && (
                                <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748b', marginLeft: '6px' }}>
                                  (~Rs {Number(item.recommended_po_cost).toLocaleString()})
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            onClick={() => openPassbookFor(item.material_id)}
                            style={{
                              padding: '7px 14px',
                              background: theme.canvas,
                              color: theme.primaryDark,
                              border: '1.5px solid #bfdbfe',
                              borderRadius: '6px',
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                              boxShadow: '0 1px 2px rgba(37,99,235,0.06)',
                            }}
                          >
                            Passbook
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* ── View 2: High-Density Analytics Table View ───────────────── */}
            {forecastViewMode === 'TABLE' && (
              <div style={{ background: theme.canvas, borderRadius: '10px', border: `1px solid ${theme.border}`, overflow: 'hidden', boxShadow: theme.cardShadow }}>
                <div style={{ overflowX: 'auto', maxHeight: '72vh' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '1220px' }}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Material &amp; Diagnosis</th>
                        <th style={thStyle}>Category</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>Closing</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>EWMA Burn</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>7d vs 30d</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>Safety Floor</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>Runway (Cal / Op)</th>
                        <th style={{ ...thStyle, width: '130px' }}>Buffer Meter</th>
                        <th style={{ ...thStyle, textAlign: 'center' }}>Status</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>Suggested PO</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>Valuation</th>
                        <th style={{ ...thStyle, textAlign: 'center' }}>Statement</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredForecast.map((f, idx) => {
                        const isNeg = f.status === 'NEGATIVE STOCK';
                        const isCrit = f.status === 'OUT OF STOCK' || f.status === 'CRITICAL' || isNeg;
                        const isLow = f.status === 'LOW BUFFER';
                        const isDormant = f.status === 'DORMANT';
                        const isOver = f.status === 'OVERSTOCKED';
                        const barColor = isCrit ? '#ef4444' : isLow ? '#f59e0b' : isOver ? '#3b82f6' : isDormant ? '#94a3b8' : '#10b981';
                        const saf = f.dynamic_safety_stock > 0 ? f.dynamic_safety_stock : (f.minimum_stock > 0 ? f.minimum_stock : 0);
                        const ratio = isDormant ? 100 : f.closing_stock <= 0 ? 4 : saf > 0 ? Math.min(100, Math.max(6, (f.closing_stock / (saf * 2)) * 100)) : 65;

                        return (
                          <tr key={f.material_id} style={{ background: idx % 2 === 0 ? theme.canvas : '#fafbfc' }}>
                            <td style={{ ...tdStyle, whiteSpace: 'normal', maxWidth: '290px' }}>
                              <div style={{ fontWeight: 700, color: theme.text }}>{f.material_name}</div>
                              <div style={{ fontSize: '0.7rem', color: isCrit ? '#b91c1c' : theme.textSub, marginTop: '2px', lineHeight: 1.35 }}>
                                {f.risk_reason}
                              </div>
                            </td>
                            <td style={{ ...tdStyle, color: theme.textSub, fontSize: '0.76rem' }}>
                              <div>{f.group_name}</div>
                              <div style={{ fontSize: '0.66rem', color: '#94a3b8' }}>{f.demand_pattern}</div>
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 800, color: isCrit ? theme.red : theme.text }}>
                              <div>{Number(f.closing_stock).toFixed(1)} {f.unit}</div>
                              {f.closing_kg && <div style={{ fontSize: '0.67rem', color: '#94a3b8', fontWeight: 600 }}>{Number(f.closing_kg).toLocaleString()} Kg</div>}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: isDormant ? '#94a3b8' : theme.text }}>
                              {f.daily_velocity} {f.unit}/d
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', fontSize: '0.74rem' }}>
                              <div>{f.velocity_7d} vs {f.velocity_30d}</div>
                              {f.trend === 'ACCELERATING' && (
                                <span style={{ color: '#c2410c', fontWeight: 800, fontSize: '0.68rem' }}>+{Math.round(f.trend_pct)}% Surge</span>
                              )}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', fontSize: '0.78rem', color: theme.textSub }}>
                              {saf} {f.unit}
                            </td>
                            <td
                              style={{
                                ...tdStyle,
                                textAlign: 'right',
                                fontWeight: 900,
                                fontSize: '0.86rem',
                                color: isCrit ? theme.red : isLow ? theme.amber : isDormant ? '#94a3b8' : theme.green,
                              }}
                            >
                              <div>{isNeg ? 'Audit' : f.days_left !== null ? `${f.days_left}d` : isDormant ? 'Idle' : '365d+'}</div>
                              <div style={{ fontSize: '0.67rem', color: '#64748b', fontWeight: 600 }}>
                                {f.op_days_left !== null && !isNeg ? `${f.op_days_left} op d` : f.run_out_date}
                              </div>
                            </td>
                            <td style={tdStyle}>
                              <div style={{ width: '100%', height: '6px', borderRadius: '3px', background: '#e2e8f0', overflow: 'hidden' }}>
                                <div style={{ width: `${ratio}%`, height: '100%', background: barColor }} />
                              </div>
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'center' }}>
                              <span
                                style={{
                                  padding: '2px 8px',
                                  borderRadius: '10px',
                                  fontSize: '0.66rem',
                                  fontWeight: 800,
                                  background: isCrit ? theme.redSoft : isLow ? theme.amberSoft : isOver ? theme.primarySoft : isDormant ? '#f1f5f9' : theme.greenSoft,
                                  color: f.status_color,
                                }}
                              >
                                {f.status}
                              </span>
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 800, color: f.recommended_reorder > 0 ? theme.red : theme.textFaint }}>
                              {f.recommended_reorder > 0 ? `+${f.recommended_reorder.toLocaleString()} ${f.unit}` : isOver ? 'Hold' : 'OK'}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: theme.greenDark }}>
                              Rs {Number(f.valuation).toLocaleString()}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'center' }}>
                              <button
                                onClick={() => openPassbookFor(f.material_id)}
                                style={{
                                  padding: '4px 10px',
                                  background: theme.canvas,
                                  border: `1px solid ${theme.borderDark}`,
                                  borderRadius: '4px',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                Passbook
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* TAB 2: STOCK LEDGER                                                  */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {tab === 'ledger' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Filter Bar */}
            <div style={{ background: theme.canvas, borderRadius: '10px', border: `1px solid ${theme.border}`, padding: '16px 20px', boxShadow: theme.cardShadow }}>
              <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div style={{ minWidth: '260px', flex: 1 }}>
                  <label style={labelStyle}>Material Filter</label>
                  <select
                    style={inputBase}
                    value={filterMat}
                    onChange={(e) => setFilterMat(e.target.value)}
                  >
                    <option value="">All Materials ({materials.length})</option>
                    {groups.map((g) => (
                      <optgroup key={g.id} label={g.name}>
                        {materials
                          .filter((m) => m.group_id === g.id)
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.unit})
                            </option>
                          ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div style={{ minWidth: '160px' }}>
                  <label style={labelStyle}>From Date</label>
                  <input
                    type="date"
                    style={inputBase}
                    value={filterFrom}
                    onChange={(e) => setFilterFrom(e.target.value)}
                  />
                </div>

                <div style={{ minWidth: '160px' }}>
                  <label style={labelStyle}>To Date</label>
                  <input
                    type="date"
                    style={inputBase}
                    value={filterTo}
                    onChange={(e) => setFilterTo(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={fetchLedger}
                    style={{
                      padding: '10px 20px',
                      background: theme.primary,
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 800,
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                    }}
                  >
                    Filter Ledger
                  </button>
                  <button
                    onClick={() => {
                      setFilterMat('');
                      setFilterFrom('');
                      setFilterTo('');
                    }}
                    style={{
                      padding: '10px 16px',
                      background: '#f1f5f9',
                      color: theme.textMuted,
                      border: `1px solid ${theme.border}`,
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                    }}
                  >
                    Reset
                  </button>
                  <a
                    href={
                      filterFrom && filterTo
                        ? `https://api.radhuerp.site/api/rawmaterial/monthly-report/export-excel/?start_date=${filterFrom}&end_date=${filterTo}`
                        : `https://api.radhuerp.site/api/rawmaterial/monthly-report/export-excel/?month=${reportMonth}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '10px 16px',
                      background: '#ecfdf5',
                      color: '#047857',
                      border: '1px solid #10b981',
                      borderRadius: '8px',
                      fontWeight: 800,
                      fontSize: '0.84rem',
                      textDecoration: 'none',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <i className="fas fa-file-excel"></i> Export Report Excel
                  </a>
                </div>
              </div>
            </div>

            {/* Table */}
            <div style={{ background: theme.canvas, borderRadius: '10px', border: `1px solid ${theme.border}`, overflow: 'hidden', boxShadow: theme.cardShadow }}>
              <div
                style={{
                  padding: '14px 20px',
                  borderBottom: `1px solid ${theme.border}`,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: theme.text }}>
                  Transaction History & Inward Challans
                </div>
                <span style={{ fontSize: '0.78rem', color: theme.textSub, fontWeight: 700 }}>
                  Showing {entries.length} entries
                </span>
              </div>

              <div style={{ overflowX: 'auto', maxHeight: '68vh' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '1100px' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Date</th>
                      <th style={thStyle}>Category</th>
                      <th style={thStyle}>Material</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Opening</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Inward (+)</th>
                      <th style={thStyle}>Supplier / Challan Reference</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Purchase Rate</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Total Inward Cost</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Used (-)</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Closing Stock</th>
                      <th style={{ ...thStyle, textAlign: 'center' }}>Passbook</th>
                      <th style={{ ...thStyle, textAlign: 'center' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingLedger ? (
                      <tr>
                        <td colSpan={12} style={{ ...tdStyle, textAlign: 'center', padding: '40px', color: theme.textFaint }}>
                          Loading stock records...
                        </td>
                      </tr>
                    ) : entries.length === 0 ? (
                      <tr>
                        <td colSpan={12} style={{ ...tdStyle, textAlign: 'center', padding: '48px', color: theme.textFaint }}>
                          No entries found for selected filter criteria.
                        </td>
                      </tr>
                    ) : (
                      entries.map((e, idx) => {
                        const isToday = e.date === todayStr;
                        const rowBg = isToday ? '#faf5ff' : idx % 2 === 0 ? theme.canvas : '#fafbfc';
                        const borderLeft = isToday ? `4px solid ${theme.purple}` : `4px solid transparent`;

                        return (
                          <tr key={e.id} style={{ background: rowBg, borderLeft }}>
                            <td style={{ ...tdStyle, fontWeight: isToday ? 800 : 600, color: isToday ? theme.purple : theme.textMuted }}>
                              {e.date}
                              {isToday && (
                                <span style={{ padding: '2px 6px', borderRadius: '8px', background: theme.purpleSoft, color: theme.purple, marginLeft: '6px', fontSize: '0.62rem', fontWeight: 800 }}>
                                  TODAY
                                </span>
                              )}
                            </td>
                            <td style={{ ...tdStyle, fontSize: '0.78rem', color: theme.textSub }}>{e.group_name}</td>
                            <td style={{ ...tdStyle, fontWeight: 700, color: theme.text }}>{e.material_name}</td>
                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 600, color: theme.primary }}>
                              {Number(e.opening).toFixed(2)}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: theme.green }}>
                              {Number(e.received_quantity) > 0 ? `+${Number(e.received_quantity).toFixed(2)}` : '0.00'}
                            </td>
                            <td style={{ ...tdStyle, fontSize: '0.78rem' }}>
                              {e.supplier_name ? (
                                <div>
                                  <div style={{ fontWeight: 700, color: theme.text }}>{e.supplier_name}</div>
                                  {e.bill_challan_no && (
                                    <div style={{ color: theme.textSub, fontSize: '0.7rem' }}>Challan #{e.bill_challan_no}</div>
                                  )}
                                </div>
                              ) : (
                                <span style={{ color: theme.textFaint }}>—</span>
                              )}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', color: theme.textSub }}>
                              {e.rate_per_unit > 0 ? `Rs ${Number(e.rate_per_unit).toFixed(2)}` : '—'}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: theme.greenDark }}>
                              {e.total_cost > 0 ? `Rs ${Number(e.total_cost).toLocaleString()}` : '—'}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: theme.red }}>
                              {Number(e.used_quantity) > 0 ? `-${Number(e.used_quantity).toFixed(2)}` : '0.00'}
                            </td>
                            <td
                              style={{
                                ...tdStyle,
                                textAlign: 'right',
                                fontWeight: 900,
                                fontSize: '0.92rem',
                                color: Number(e.closing) < 0 ? theme.red : theme.text,
                              }}
                            >
                              {Number(e.closing).toFixed(2)} {e.unit}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'center' }}>
                              <button
                                onClick={() => openPassbookFor(e.material_id)}
                                style={{
                                  padding: '4px 10px',
                                  background: theme.primarySoft,
                                  color: theme.primaryDark,
                                  border: '1px solid #bfdbfe',
                                  borderRadius: '4px',
                                  fontSize: '0.7rem',
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                }}
                              >
                                View
                              </button>
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'center' }}>
                              <button
                                onClick={() => handleDeleteEntry(e.id)}
                                style={{
                                  padding: '4px 8px',
                                  background: theme.redSoft,
                                  color: theme.red,
                                  border: 'none',
                                  borderRadius: '4px',
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                Del
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* TAB 3: BULK SHIFT ENTRY (High-Speed Daily Grid)                      */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {tab === 'bulk' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Top Toolbar */}
            <div style={{ background: theme.canvas, borderRadius: '12px', border: `1px solid ${theme.border}`, padding: '18px 22px', boxShadow: theme.cardShadow }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                
                {/* Left: Title & Date Navigation */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '1.08rem', fontWeight: 900, color: theme.navy, letterSpacing: '-0.01em' }}>
                        Raw Materials Stock Position Sheet
                      </span>
                      {sheetData?.is_saved ? (
                        <span style={{ padding: '3px 9px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 800, background: '#dcfce7', color: '#15803d', border: '1px solid #bbf7d0' }}>
                          ✓ Saved Sheet
                        </span>
                      ) : (
                        <span style={{ padding: '3px 9px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 800, background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' }}>
                          ⚡ New Sheet
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: theme.textSub, marginTop: '2px' }}>
                      Exact factory closing sheet: Rubbers, Carbon & Oils (Left) | Fillers, Fabrics, Valves & Engineering (Right)
                    </div>
                  </div>

                  {/* Date Navigation Strip */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f1f5f9', padding: '4px 6px', borderRadius: '8px', border: `1px solid ${theme.border}` }}>
                    <button
                      type="button"
                      disabled={!sheetData?.previous_date || loadingSheet}
                      onClick={() => sheetData?.previous_date && setSheetDate(sheetData.previous_date)}
                      style={{
                        padding: '6px 10px',
                        background: sheetData?.previous_date ? '#ffffff' : '#f8fafc',
                        border: `1px solid ${theme.border}`,
                        borderRadius: '6px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: sheetData?.previous_date ? 'pointer' : 'not-allowed',
                        color: sheetData?.previous_date ? theme.text : theme.textFaint,
                      }}
                      title="Previous day sheet"
                    >
                      ◀ Prev
                    </button>

                    <input
                      type="date"
                      value={sheetDate}
                      onChange={(e) => setSheetDate(e.target.value)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '6px',
                        border: `1px solid ${theme.border}`,
                        fontSize: '0.82rem',
                        fontWeight: 800,
                        color: theme.navy,
                        background: '#ffffff',
                        outline: 'none',
                      }}
                    />

                    <button
                      type="button"
                      disabled={!sheetData?.next_date || loadingSheet}
                      onClick={() => sheetData?.next_date && setSheetDate(sheetData.next_date)}
                      style={{
                        padding: '6px 10px',
                        background: sheetData?.next_date ? '#ffffff' : '#f8fafc',
                        border: `1px solid ${theme.border}`,
                        borderRadius: '6px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: sheetData?.next_date ? 'pointer' : 'not-allowed',
                        color: sheetData?.next_date ? theme.text : theme.textFaint,
                      }}
                      title="Next day sheet"
                    >
                      Next ▶
                    </button>

                    <select
                      value={sheetDate}
                      onChange={(e) => setSheetDate(e.target.value)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '6px',
                        border: `1px solid ${theme.border}`,
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: theme.text,
                        background: '#ffffff',
                        outline: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      <option value={sheetDate}>Jump: {sheetDate}</option>
                      {sheetData?.available_dates?.map((d) => (
                        <option key={d} value={d}>
                          {d} (Saved)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Right: Export & Save Buttons */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <a
                    href={`https://api.radhuerp.site/api/rawmaterial/daily-sheet/export-excel/?date=${sheetDate}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '9px 16px',
                      background: '#ffffff',
                      color: '#047857',
                      border: '1.5px solid #10b981',
                      borderRadius: '8px',
                      fontWeight: 800,
                      fontSize: '0.82rem',
                      textDecoration: 'none',
                      boxShadow: '0 1px 3px rgba(16,185,129,0.1)',
                    }}
                  >
                    📥 Export Excel
                  </a>

                  <button
                    onClick={handleSaveDailySheet}
                    disabled={savingSheet}
                    style={{
                      padding: '10px 22px',
                      background: savingSheet ? theme.textFaint : '#15803d',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 800,
                      fontSize: '0.84rem',
                      cursor: savingSheet ? 'not-allowed' : 'pointer',
                      boxShadow: '0 2px 8px rgba(21,128,61,0.25)',
                    }}
                  >
                    {savingSheet ? 'Saving Sheet...' : `Save Day Sheet (${Object.keys(modifiedItems).length} modified)`}
                  </button>
                </div>
              </div>

              {/* KPI Strip */}
              {sheetData?.kpis && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px', marginTop: '16px', paddingTop: '14px', borderTop: `1px solid ${theme.borderLight}` }}>
                  <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: '8px', border: `1px solid ${theme.border}` }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 800, color: theme.textSub, textTransform: 'uppercase' }}>Materials</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 900, color: theme.navy }}>{sheetData.kpis.total_materials} Items</div>
                  </div>
                  <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: '8px', border: `1px solid ${theme.border}` }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 800, color: theme.textSub, textTransform: 'uppercase' }}>Opening Qty</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 900, color: theme.primary }}>{Number(sheetData.kpis.total_opening).toLocaleString('en-IN')}</div>
                  </div>
                  <div style={{ background: '#f0fdf4', padding: '8px 12px', borderRadius: '8px', border: '1px solid #bbf7d0' }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#15803d', textTransform: 'uppercase' }}>Day Inward (+)</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#15803d' }}>+{Number(sheetData.kpis.total_received).toLocaleString('en-IN')}</div>
                  </div>
                  <div style={{ background: '#fef2f2', padding: '8px 12px', borderRadius: '8px', border: '1px solid #fecaca' }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#b91c1c', textTransform: 'uppercase' }}>Day Used (-)</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#b91c1c' }}>-{Number(sheetData.kpis.total_used).toLocaleString('en-IN')}</div>
                  </div>
                  <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: '8px', border: `1px solid ${theme.border}` }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 800, color: theme.textSub, textTransform: 'uppercase' }}>Closing Qty</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 900, color: theme.navy }}>{Number(sheetData.kpis.total_closing).toLocaleString('en-IN')}</div>
                  </div>
                  <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: '8px', border: `1px solid ${theme.border}` }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 800, color: theme.textSub, textTransform: 'uppercase' }}>Total Weight (Kg)</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#7c3aed' }}>{Number(sheetData.kpis.total_kg).toLocaleString('en-IN')} Kg</div>
                  </div>
                </div>
              )}

              {/* 🔍 ACTIVE SEARCH & FILTER CONTROL BAR */}
              <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: `1px solid ${theme.borderLight}`, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  
                  {/* Active Search Input */}
                  <div style={{ position: 'relative', flex: 1, minWidth: '280px' }}>
                    <input
                      type="text"
                      placeholder="Type to actively search material name or unit (e.g. RSS, Clay, Diesel, Wax, NTC, Resin)..."
                      value={sheetSearch}
                      onChange={(e) => setSheetSearch(e.target.value)}
                      style={{
                        ...inputBase,
                        padding: '10px 38px 10px 14px',
                        fontSize: '0.86rem',
                        borderRadius: '8px',
                        borderColor: sheetSearch ? theme.primary : theme.border,
                        boxShadow: sheetSearch ? '0 0 0 3px rgba(37,99,235,0.1)' : 'none',
                      }}
                    />
                    {sheetSearch && (
                      <button
                        type="button"
                        onClick={() => setSheetSearch('')}
                        style={{
                          position: 'absolute',
                          right: '10px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: theme.textSub,
                          cursor: 'pointer',
                          fontSize: '0.9rem',
                          fontWeight: 800,
                          padding: '4px',
                        }}
                        title="Clear search"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {/* Active Matches Counter */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        padding: '8px 14px',
                        borderRadius: '8px',
                        fontSize: '0.8rem',
                        fontWeight: 800,
                        background: sheetSearch || sheetStatusFilter !== 'ALL' || sheetCategoryFilter !== 'ALL' ? '#eff6ff' : '#f1f5f9',
                        color: sheetSearch || sheetStatusFilter !== 'ALL' || sheetCategoryFilter !== 'ALL' ? theme.primaryDark : theme.textSub,
                        border: `1px solid ${sheetSearch || sheetStatusFilter !== 'ALL' || sheetCategoryFilter !== 'ALL' ? '#bfdbfe' : theme.border}`,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Showing: <strong>{totalMatchesCount}</strong> of 96 items
                    </span>

                    {(sheetSearch || sheetStatusFilter !== 'ALL' || sheetCategoryFilter !== 'ALL') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSheetSearch('');
                          setSheetCategoryFilter('ALL');
                          setSheetStatusFilter('ALL');
                        }}
                        style={{
                          padding: '8px 12px',
                          borderRadius: '8px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          background: '#ffffff',
                          color: '#dc2626',
                          border: '1px solid #fca5a5',
                          cursor: 'pointer',
                        }}
                      >
                        Reset All Filters
                      </button>
                    )}
                  </div>
                </div>

                {/* Filter Pills: Sections & Status */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  
                  {/* Category Filter Pills */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: theme.textSub, textTransform: 'uppercase', marginRight: '4px' }}>
                      Section:
                    </span>
                    {['ALL', 'Rubbers', 'Chemical & Carbon', 'Processing Oils', 'Fillers', 'Other Main', 'Tube Valve', 'Boiler', 'Engineering', 'Miscellaneous'].map((cat) => {
                      const isActive = sheetCategoryFilter === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSheetCategoryFilter(cat)}
                          style={{
                            padding: '4px 10px',
                            borderRadius: '6px',
                            fontSize: '0.74rem',
                            fontWeight: isActive ? 800 : 600,
                            background: isActive ? '#0f172a' : '#f1f5f9',
                            color: isActive ? '#ffffff' : theme.textSub,
                            border: `1px solid ${isActive ? '#0f172a' : theme.border}`,
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          {cat === 'ALL' ? 'All Sections (9)' : cat}
                        </button>
                      );
                    })}
                  </div>

                  {/* Status Filters */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: theme.textSub, textTransform: 'uppercase', marginRight: '4px' }}>
                      Status:
                    </span>
                    {[
                      { id: 'ALL', label: 'All Stock' },
                      { id: 'IN_STOCK', label: 'With Stock (> 0)' },
                      { id: 'MODIFIED', label: `Modified (${Object.keys(modifiedItems).length})` },
                      { id: 'ZERO', label: 'Zero Stock (= 0)' },
                    ].map((st) => {
                      const isActive = sheetStatusFilter === st.id;
                      const isModTag = st.id === 'MODIFIED' && Object.keys(modifiedItems).length > 0;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setSheetStatusFilter(st.id)}
                          style={{
                            padding: '4px 10px',
                            borderRadius: '6px',
                            fontSize: '0.74rem',
                            fontWeight: isActive ? 800 : 600,
                            background: isActive ? (isModTag ? '#1d4ed8' : '#0f172a') : (isModTag ? '#dbeafe' : '#f1f5f9'),
                            color: isActive ? '#ffffff' : (isModTag ? '#1e40af' : theme.textSub),
                            border: `1px solid ${isActive ? (isModTag ? '#1d4ed8' : '#0f172a') : (isModTag ? '#93c5fd' : theme.border)}`,
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>

                </div>
              </div>
            </div>

            {/* DUAL-COLUMN FACTORY SHEET */}
            {loadingSheet ? (
              <div style={{ padding: '60px', textAlign: 'center', color: theme.textSub, fontWeight: 700 }}>
                Loading Daily Stock Sheet for {sheetDate}...
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(560px, 1fr))', gap: '16px', alignItems: 'start' }}>
                
                {/* LEFT COLUMN: RUBBERS, CHEMICAL & CARBON, PROCESSING OILS */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {sheetData?.left_sections?.map((sec) => renderSheetSection(sec))}
                </div>

                {/* RIGHT COLUMN: FILLERS, OTHER MAIN, TUBE VALVE, BOILER, ENGINEERING, MISCELLANEOUS */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {sheetData?.right_sections?.map((sec) => renderSheetSection(sec))}
                </div>

              </div>
            )}
          </div>
        )}

                {/* ════════════════════════════════════════════════════════════════════ */}
        {/* TAB: DATE-WISE MOVEMENT REGISTER (ENTRIES ONLY)                    */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {tab === 'datewise' && (() => {
          const allDatewiseSections = [
            ...(datewiseData?.left_sections || []),
            ...(datewiseData?.right_sections || []),
          ];
          let serialCount = 0;
          const enteredItems = [];
          allDatewiseSections.forEach((sec) => {
            (sec.items || []).forEach((it) => {
              const inQ = Number(it.received_quantity || 0);
              const outQ = Number(it.used_quantity || 0);
              // STRICT REQUIREMENT: ONLY show items with Inward or Used entry on this date!
              if (inQ <= 0 && outQ <= 0) return;

              const q = datewiseSearch.trim().toLowerCase();
              if (q && !it.material_name.toLowerCase().includes(q) && !sec.group_name.toLowerCase().includes(q)) return;
              serialCount++;
              enteredItems.push({
                ...it,
                group_name: sec.group_name,
                serial: serialCount,
                inQ,
                outQ,
                net: inQ - outQ,
              });
            });
          });

          const totalInwardDay = enteredItems.reduce((acc, it) => acc + it.inQ, 0);
          const totalUsedDay = enteredItems.reduce((acc, it) => acc + it.outQ, 0);
          const netDayMovement = totalInwardDay - totalUsedDay;

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* CONTROLS & DATE NAVIGATION TOOLBAR */}
              <div
                style={{
                  background: '#ffffff',
                  borderRadius: '14px',
                  border: '1px solid #e2e8f0',
                  padding: '18px 22px',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                  {/* Left: Date Step Navigation */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'inline-flex', borderRadius: '8px', border: '1px solid #cbd5e1', overflow: 'hidden' }}>
                      <button
                        onClick={() => handleDatewiseStep(-1)}
                        title="Previous Day"
                        style={{
                          padding: '8px 14px',
                          background: '#f8fafc',
                          border: 'none',
                          borderRight: '1px solid #cbd5e1',
                          color: '#334155',
                          fontSize: '13px',
                          fontWeight: '700',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <i className="fas fa-chevron-left"></i> Prev Day
                      </button>
                      <input
                        type="date"
                        value={datewiseDate}
                        onChange={(e) => {
                          setDatewiseDate(e.target.value);
                          fetchDatewiseSheet(e.target.value);
                        }}
                        style={{
                          padding: '8px 14px',
                          border: 'none',
                          background: '#ffffff',
                          fontSize: '14px',
                          fontWeight: '700',
                          color: '#0f172a',
                          outline: 'none',
                          fontFamily: 'inherit',
                          cursor: 'pointer',
                        }}
                      />
                      <button
                        onClick={() => handleDatewiseStep(1)}
                        title="Next Day"
                        style={{
                          padding: '8px 14px',
                          background: '#f8fafc',
                          border: 'none',
                          borderLeft: '1px solid #cbd5e1',
                          color: '#334155',
                          fontSize: '13px',
                          fontWeight: '700',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        Next Day <i className="fas fa-chevron-right"></i>
                      </button>
                    </div>

                    {/* Quick jump to today */}
                    <button
                      onClick={() => {
                        const cur = new Date().toISOString().split('T')[0];
                        setDatewiseDate(cur);
                        fetchDatewiseSheet(cur);
                      }}
                      style={{
                        padding: '8px 14px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        fontSize: '13px',
                        fontWeight: '600',
                        color: '#475569',
                        cursor: 'pointer',
                      }}
                    >
                      Today
                    </button>

                    {/* Status badge */}
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 12px',
                        borderRadius: '20px',
                        fontSize: '12px',
                        fontWeight: '700',
                        background: datewiseData?.is_saved ? '#dcfce7' : '#fef3c7',
                        color: datewiseData?.is_saved ? '#15803d' : '#b45309',
                        border: `1px solid ${datewiseData?.is_saved ? '#bbf7d0' : '#fde68a'}`,
                      }}
                    >
                      <i className={`fas ${datewiseData?.is_saved ? 'fa-check-circle' : 'fa-clock'}`}></i>
                      {datewiseData?.is_saved ? 'Saved Day Register' : 'Draft / Unsaved'}
                    </span>
                  </div>

                  {/* Right: Quick Search in Date Sheet */}
                  <div style={{ position: 'relative', width: '280px' }}>
                    <i
                      className="fas fa-search"
                      style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontSize: '13px' }}
                    ></i>
                    <input
                      type="text"
                      placeholder="Filter active materials..."
                      value={datewiseSearch}
                      onChange={(e) => setDatewiseSearch(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '9px 34px 9px 34px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '13px',
                        color: '#0f172a',
                        background: '#ffffff',
                        outline: 'none',
                        boxSizing: 'border-box',
                        fontFamily: 'inherit',
                      }}
                    />
                    {datewiseSearch && (
                      <button
                        onClick={() => setDatewiseSearch('')}
                        style={{
                          position: 'absolute',
                          right: '10px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: '#94a3b8',
                          cursor: 'pointer',
                          fontSize: '12px',
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 4 SUMMARY STAT CARDS (EXACT CYCLE-TYRE STYLE) */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                  gap: '16px',
                }}
              >
                {/* Card 1: Active Materials */}
                <div
                  style={{
                    background: '#ffffff',
                    padding: '18px 22px',
                    borderRadius: '14px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Materials Moved
                    </span>
                    <span
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        background: '#f1f5f9',
                        color: '#475569',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '13px',
                      }}
                    >
                      <i className="fas fa-boxes-stacked"></i>
                    </span>
                  </div>
                  <div style={{ fontSize: '26px', fontWeight: '800', color: '#0f172a', marginTop: '8px', letterSpacing: '-0.02em' }}>
                    {loadingDatewise ? '...' : enteredItems.length} <span style={{ fontSize: '13px', fontWeight: '500', color: '#64748b' }}>items with entries</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                    Filtered from 96 total catalog items
                  </div>
                </div>

                {/* Card 2: Total Inward (+) */}
                <div
                  style={{
                    background: '#ffffff',
                    padding: '18px 22px',
                    borderRadius: '14px',
                    border: '1px solid #dcfce7',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: '#16a34a', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Day Inward (+)
                    </span>
                    <span
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        background: '#dcfce7',
                        color: '#16a34a',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '13px',
                      }}
                    >
                      <i className="fas fa-arrow-down"></i>
                    </span>
                  </div>
                  <div style={{ fontSize: '26px', fontWeight: '800', color: '#16a34a', marginTop: '8px', letterSpacing: '-0.02em' }}>
                    {loadingDatewise ? '...' : `+${totalInwardDay.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
                  </div>
                  <div style={{ fontSize: '12px', color: '#16a34a', marginTop: '4px' }}>
                    Total receipts & inward supplies
                  </div>
                </div>

                {/* Card 3: Total Used (-) */}
                <div
                  style={{
                    background: '#ffffff',
                    padding: '18px 22px',
                    borderRadius: '14px',
                    border: '1px solid #fee2e2',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: '#dc2626', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Day Outward / Used (-)
                    </span>
                    <span
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        background: '#fee2e2',
                        color: '#dc2626',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '13px',
                      }}
                    >
                      <i className="fas fa-arrow-up"></i>
                    </span>
                  </div>
                  <div style={{ fontSize: '26px', fontWeight: '800', color: '#dc2626', marginTop: '8px', letterSpacing: '-0.02em' }}>
                    {loadingDatewise ? '...' : `-${totalUsedDay.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
                  </div>
                  <div style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px' }}>
                    Factory consumption & compounding
                  </div>
                </div>

                {/* Card 4: Net Day Movement */}
                <div
                  style={{
                    background: 'linear-gradient(135deg, #1e293b, #0f172a)',
                    padding: '18px 22px',
                    borderRadius: '14px',
                    border: '1px solid #334155',
                    color: '#ffffff',
                    boxShadow: '0 4px 10px rgba(15,23,42,0.12)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Net Daily Movement
                    </span>
                    <span
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        background: 'rgba(255,255,255,0.1)',
                        color: '#38bdf8',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '13px',
                      }}
                    >
                      <i className="fas fa-exchange-alt"></i>
                    </span>
                  </div>
                  <div style={{ fontSize: '26px', fontWeight: '800', color: netDayMovement >= 0 ? '#38bdf8' : '#f87171', marginTop: '8px', letterSpacing: '-0.02em' }}>
                    {loadingDatewise ? '...' : `${netDayMovement >= 0 ? '+' : ''}${netDayMovement.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
                  </div>
                  <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                    Inward minus factory usage
                  </div>
                </div>
              </div>

              {/* MOVEMENTS STATEMENT TABLE */}
              <div
                style={{
                  background: '#ffffff',
                  borderRadius: '14px',
                  border: '1px solid #e2e8f0',
                  overflow: 'hidden',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                }}
              >
                {/* Statement Subheader */}
                <div
                  style={{
                    background: '#f8fafc',
                    padding: '14px 22px',
                    borderBottom: '1px solid #e2e8f0',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a', letterSpacing: '-0.01em' }}>
                      Movement Register for {datewiseDate}
                    </span>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: '700',
                        background: '#eff6ff',
                        color: '#2563eb',
                        padding: '3px 10px',
                        borderRadius: '12px',
                        border: '1px solid #bfdbfe',
                      }}
                    >
                      {enteredItems.length} items entered
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>
                    Showing only materials with inward (+) or outward (-) activity on this date
                  </div>
                </div>

                {loadingDatewise ? (
                  <div style={{ padding: '60px 20px', textAlign: 'center', color: '#64748b' }}>
                    <i className="fas fa-circle-notch fa-spin" style={{ fontSize: '28px', color: '#2563eb', marginBottom: '12px' }}></i>
                    <div style={{ fontSize: '14px', fontWeight: '600' }}>Loading day movements...</div>
                  </div>
                ) : enteredItems.length === 0 ? (
                  <div style={{ padding: '60px 20px', textAlign: 'center' }}>
                    <div
                      style={{
                        width: '60px',
                        height: '60px',
                        borderRadius: '50%',
                        background: '#f1f5f9',
                        color: '#94a3b8',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '24px',
                        margin: '0 auto 16px auto',
                      }}
                    >
                      <i className="fas fa-calendar-xmark"></i>
                    </div>
                    <div style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>
                      No Raw Material Entries on {datewiseDate}
                    </div>
                    <p style={{ fontSize: '13px', color: '#64748b', maxWidth: '440px', margin: '6px auto 16px auto' }}>
                      None of the 96 materials had received (inward) or used (outward) quantities entered for this date.
                    </p>
                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                      <button
                        onClick={() => handleDatewiseStep(-1)}
                        style={{
                          padding: '8px 16px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          fontSize: '13px',
                          fontWeight: '600',
                          color: '#334155',
                          cursor: 'pointer',
                        }}
                      >
                        ◀ Check Previous Day
                      </button>
                      <button
                        onClick={() => handleDatewiseStep(1)}
                        style={{
                          padding: '8px 16px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          fontSize: '13px',
                          fontWeight: '600',
                          color: '#334155',
                          cursor: 'pointer',
                        }}
                      >
                        Check Next Day ▶
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                          <th style={{ padding: '12px 16px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>S.No</th>
                          <th style={{ padding: '12px 16px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Category</th>
                          <th style={{ padding: '12px 16px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Material Name</th>
                          <th style={{ padding: '12px 16px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>Opening Stock</th>
                          <th style={{ padding: '12px 16px', fontSize: '11px', fontWeight: '800', color: '#16a34a', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>Inward (+)</th>
                          <th style={{ padding: '12px 16px', fontSize: '11px', fontWeight: '800', color: '#dc2626', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>Used / Out (-)</th>
                          <th style={{ padding: '12px 16px', fontSize: '11px', fontWeight: '800', color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>Closing Stock</th>
                          <th style={{ padding: '12px 16px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Unit</th>
                          <th style={{ padding: '12px 16px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>Passbook</th>
                        </tr>
                      </thead>
                      <tbody>
                        {enteredItems.map((it, idx) => (
                          <tr
                            key={it.material_id}
                            style={{
                              borderBottom: '1px solid #f1f5f9',
                              background: idx % 2 === 0 ? '#ffffff' : '#fafafa',
                              transition: 'background 0.1s ease',
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')}
                            onMouseLeave={(e) => (e.currentTarget.style.background = idx % 2 === 0 ? '#ffffff' : '#fafafa')}
                          >
                            <td style={{ padding: '13px 16px', fontWeight: '700', color: '#64748b', fontSize: '13px' }}>
                              #{it.serial}
                            </td>
                            <td style={{ padding: '13px 16px' }}>
                              <span
                                style={{
                                  display: 'inline-block',
                                  padding: '3px 9px',
                                  borderRadius: '6px',
                                  fontSize: '11px',
                                  fontWeight: '700',
                                  background: '#f1f5f9',
                                  color: '#334155',
                                  border: '1px solid #e2e8f0',
                                }}
                              >
                                {it.group_name}
                              </span>
                            </td>
                            <td style={{ padding: '13px 16px', fontWeight: '700', color: '#0f172a', fontSize: '14px' }}>
                              {highlightMatch(it.material_name, datewiseSearch)}
                            </td>
                            <td style={{ padding: '13px 16px', textAlign: 'right', color: '#475569', fontSize: '13px', fontWeight: '600' }}>
                              {Number(it.opening || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td style={{ padding: '13px 16px', textAlign: 'right' }}>
                              {it.inQ > 0 ? (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '3px 9px',
                                    borderRadius: '6px',
                                    fontSize: '12px',
                                    fontWeight: '700',
                                    background: '#dcfce7',
                                    color: '#15803d',
                                    border: '1px solid #bbf7d0',
                                  }}
                                >
                                  <i className="fas fa-plus" style={{ fontSize: '10px' }}></i>
                                  {it.inQ.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              ) : (
                                <span style={{ color: '#cbd5e1' }}>—</span>
                              )}
                            </td>
                            <td style={{ padding: '13px 16px', textAlign: 'right' }}>
                              {it.outQ > 0 ? (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '3px 9px',
                                    borderRadius: '6px',
                                    fontSize: '12px',
                                    fontWeight: '700',
                                    background: '#fee2e2',
                                    color: '#b91c1c',
                                    border: '1px solid #fecaca',
                                  }}
                                >
                                  <i className="fas fa-minus" style={{ fontSize: '10px' }}></i>
                                  {it.outQ.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              ) : (
                                <span style={{ color: '#cbd5e1' }}>—</span>
                              )}
                            </td>
                            <td style={{ padding: '13px 16px', textAlign: 'right', fontWeight: '800', fontSize: '14px', color: '#0f172a' }}>
                              {Number(it.closing || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td style={{ padding: '13px 16px', fontSize: '12px', fontWeight: '600', color: '#64748b' }}>
                              {it.unit}
                            </td>
                            <td style={{ padding: '13px 16px', textAlign: 'center' }}>
                              <button
                                onClick={() => openPassbookFor(it.material_id)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  padding: '6px 12px',
                                  borderRadius: '6px',
                                  border: '1px solid #cbd5e1',
                                  background: '#ffffff',
                                  fontSize: '12px',
                                  fontWeight: '600',
                                  color: '#2563eb',
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease',
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.background = '#eff6ff';
                                  e.currentTarget.style.borderColor = '#93c5fd';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.background = '#ffffff';
                                  e.currentTarget.style.borderColor = '#cbd5e1';
                                }}
                              >
                                <i className="fas fa-book-open"></i> Passbook
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* TAB: MATERIAL PASSBOOK (EXACT CYCLE-TYRE TRANSACTIONS STYLE)         */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {tab === 'passbook' && (() => {
          const selectedMatObj = materials.find((m) => String(m.id) === String(selectedPassbookMatId)) || passbookData?.material;

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* CONTROLS & FILTER TOOLBAR */}
              <div
                style={{
                  background: '#ffffff',
                  borderRadius: '14px',
                  border: '1px solid #e2e8f0',
                  padding: '18px 22px',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '18px', alignItems: 'flex-end' }}>
                  {/* Select Material */}
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                      Select Raw Material
                    </label>
                    <select
                      value={selectedPassbookMatId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setSelectedPassbookMatId(id);
                        if (id) fetchPassbook(id);
                      }}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        fontSize: '14px',
                        fontWeight: '600',
                        color: selectedPassbookMatId ? '#0f172a' : '#94a3b8',
                        outline: 'none',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      <option value="">-- Choose Raw Material Statement --</option>
                      {groups.map((g) => (
                        <optgroup key={g.id} label={g.name}>
                          {materials
                            .filter((m) => m.group_id === g.id)
                            .map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name} ({m.unit})
                              </option>
                            ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>

                  {/* Date Range: From & To */}
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end' }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                        From Date
                      </label>
                      <input
                        type="date"
                        value={passbookFrom}
                        onChange={(e) => setPassbookFrom(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '13px',
                          color: '#0f172a',
                          background: '#ffffff',
                          outline: 'none',
                          boxSizing: 'border-box',
                          fontFamily: 'inherit',
                        }}
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                        To Date
                      </label>
                      <input
                        type="date"
                        value={passbookTo}
                        onChange={(e) => setPassbookTo(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '13px',
                          color: '#0f172a',
                          background: '#ffffff',
                          outline: 'none',
                          boxSizing: 'border-box',
                          fontFamily: 'inherit',
                        }}
                      />
                    </div>
                  </div>

                  {/* Actions & Excel Export */}
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => fetchPassbook(selectedPassbookMatId)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '10px 18px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#2563eb',
                        color: '#ffffff',
                        fontSize: '13px',
                        fontWeight: '700',
                        cursor: 'pointer',
                        boxShadow: '0 2px 6px rgba(37,99,235,0.25)',
                      }}
                    >
                      <i className="fas fa-search"></i> Query Passbook
                    </button>
                    {selectedPassbookMatId && (
                      <a
                        href={`https://api.radhuerp.site/api/rawmaterial/materials/${selectedPassbookMatId}/passbook/export-excel/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '10px 18px',
                          borderRadius: '8px',
                          border: 'none',
                          background: '#059669',
                          color: '#ffffff',
                          textDecoration: 'none',
                          fontSize: '13px',
                          fontWeight: '700',
                          boxShadow: '0 2px 6px rgba(5,150,105,0.25)',
                        }}
                      >
                        <i className="fas fa-file-excel"></i> Export Excel
                      </a>
                    )}
                  </div>
                </div>

                {/* Quick Date Presets */}
                <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #f1f5f9', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '11px', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Quick Range:
                  </span>
                  {[
                    { label: 'Today', type: 'today' },
                    { label: 'This Month', type: 'this_month' },
                    { label: 'Last Month', type: 'last_month' },
                    { label: 'Last 30 Days', type: 'last_30_days' },
                    { label: 'All Time', type: 'all_time' },
                  ].map((p) => (
                    <button
                      key={p.type}
                      onClick={() => {
                        handlePassbookQuickDate(p.type);
                        setTimeout(() => fetchPassbook(selectedPassbookMatId), 50);
                      }}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        fontSize: '11px',
                        fontWeight: '600',
                        color: '#475569',
                        cursor: 'pointer',
                        transition: 'all 0.1s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#e2e8f0')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = '#f8fafc')}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 SUMMARY STAT CARDS (EXACT CYCLE-TYRE TRANSACTIONS STYLE) */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                  gap: '16px',
                }}
              >
                {/* Card 1: Opening Balance */}
                <div
                  style={{
                    background: '#ffffff',
                    padding: '18px 22px',
                    borderRadius: '14px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Opening Balance
                    </span>
                    <span
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        background: '#f1f5f9',
                        color: '#475569',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '13px',
                      }}
                    >
                      <i className="fas fa-history"></i>
                    </span>
                  </div>
                  <div style={{ fontSize: '26px', fontWeight: '800', color: '#0f172a', marginTop: '8px', letterSpacing: '-0.02em' }}>
                    {loadingPassbook ? '...' : Number(passbookData?.summary?.opening_balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span style={{ fontSize: '13px', fontWeight: '500', color: '#64748b' }}>{selectedMatObj?.unit || ''}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                    As of {passbookFrom || 'Start'} (B/F)
                  </div>
                </div>

                {/* Card 2: Total Inward (+) */}
                <div
                  style={{
                    background: '#ffffff',
                    padding: '18px 22px',
                    borderRadius: '14px',
                    border: '1px solid #dcfce7',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: '#16a34a', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Total Inward (+)
                    </span>
                    <span
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        background: '#dcfce7',
                        color: '#16a34a',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '13px',
                      }}
                    >
                      <i className="fas fa-arrow-down"></i>
                    </span>
                  </div>
                  <div style={{ fontSize: '26px', fontWeight: '800', color: '#16a34a', marginTop: '8px', letterSpacing: '-0.02em' }}>
                    {loadingPassbook ? '...' : `+${Number(passbookData?.summary?.total_inward || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} <span style={{ fontSize: '13px', fontWeight: '500', color: '#15803d' }}>{selectedMatObj?.unit || ''}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#16a34a', marginTop: '4px' }}>
                    Receipts & Purchases Inflow
                  </div>
                </div>

                {/* Card 3: Total Outward (-) */}
                <div
                  style={{
                    background: '#ffffff',
                    padding: '18px 22px',
                    borderRadius: '14px',
                    border: '1px solid #fee2e2',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: '#dc2626', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Total Outward / Used (-)
                    </span>
                    <span
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        background: '#fee2e2',
                        color: '#dc2626',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '13px',
                      }}
                    >
                      <i className="fas fa-arrow-up"></i>
                    </span>
                  </div>
                  <div style={{ fontSize: '26px', fontWeight: '800', color: '#dc2626', marginTop: '8px', letterSpacing: '-0.02em' }}>
                    {loadingPassbook ? '...' : `-${Number(passbookData?.summary?.total_used || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} <span style={{ fontSize: '13px', fontWeight: '500', color: '#b91c1c' }}>{selectedMatObj?.unit || ''}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px' }}>
                    Factory Consumption Outflow
                  </div>
                </div>

                {/* Card 4: Net Running Balance */}
                <div
                  style={{
                    background: 'linear-gradient(135deg, #1e293b, #0f172a)',
                    padding: '18px 22px',
                    borderRadius: '14px',
                    border: '1px solid #334155',
                    color: '#ffffff',
                    boxShadow: '0 4px 10px rgba(15,23,42,0.12)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Closing Running Balance
                    </span>
                    <span
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        background: 'rgba(255,255,255,0.1)',
                        color: '#38bdf8',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '13px',
                      }}
                    >
                      <i className="fas fa-coins"></i>
                    </span>
                  </div>
                  <div style={{ fontSize: '26px', fontWeight: '800', color: '#38bdf8', marginTop: '8px', letterSpacing: '-0.02em' }}>
                    {loadingPassbook ? '...' : Number(passbookData?.summary?.closing_balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span style={{ fontSize: '13px', fontWeight: '500', color: '#94a3b8' }}>{selectedMatObj?.unit || ''}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                    Current Available Stock
                  </div>
                </div>
              </div>

              {/* TRANSACTIONS STATEMENT TABLE */}
              <div
                style={{
                  background: '#ffffff',
                  borderRadius: '14px',
                  border: '1px solid #e2e8f0',
                  overflow: 'hidden',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                }}
              >
                {/* Statement Subheader */}
                <div
                  style={{
                    background: '#f8fafc',
                    padding: '14px 22px',
                    borderBottom: '1px solid #e2e8f0',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a', letterSpacing: '-0.01em' }}>
                      Transaction History
                    </span>
                    {selectedMatObj && (
                      <span
                        style={{
                          fontSize: '12px',
                          fontWeight: '700',
                          background: '#eff6ff',
                          color: '#2563eb',
                          padding: '3px 10px',
                          borderRadius: '12px',
                          border: '1px solid #bfdbfe',
                        }}
                      >
                        {selectedMatObj.name} ({selectedMatObj.unit})
                      </span>
                    )}
                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                      {filteredPassbookTransactions.length} records found
                    </span>
                  </div>

                  <div style={{ position: 'relative', width: '280px' }}>
                    <i
                      className="fas fa-search"
                      style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontSize: '13px' }}
                    ></i>
                    <input
                      type="text"
                      placeholder="Search transactions..."
                      value={passbookTableSearch}
                      onChange={(e) => setPassbookTableSearch(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 30px 8px 34px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '13px',
                        color: '#0f172a',
                        background: '#ffffff',
                        outline: 'none',
                        boxSizing: 'border-box',
                        fontFamily: 'inherit',
                      }}
                    />
                    {passbookTableSearch && (
                      <button
                        onClick={() => setPassbookTableSearch('')}
                        style={{
                          position: 'absolute',
                          right: '10px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: '#94a3b8',
                          cursor: 'pointer',
                          fontSize: '12px',
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {loadingPassbook ? (
                  <div style={{ padding: '60px 20px', textAlign: 'center', color: '#64748b' }}>
                    <i className="fas fa-circle-notch fa-spin" style={{ fontSize: '28px', color: '#2563eb', marginBottom: '12px' }}></i>
                    <div style={{ fontSize: '14px', fontWeight: '600' }}>Loading material statement ledger...</div>
                  </div>
                ) : !selectedPassbookMatId ? (
                  <div style={{ padding: '60px 20px', textAlign: 'center', color: '#64748b' }}>
                    <i className="fas fa-hand-pointer" style={{ fontSize: '32px', color: '#94a3b8', marginBottom: '12px' }}></i>
                    <div style={{ fontSize: '15px', fontWeight: '700', color: '#0f172a' }}>Please select a raw material above</div>
                    <p style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
                      Choose any material to inspect its full opening, inward purchase bills, daily consumption and running balance statement.
                    </p>
                  </div>
                ) : filteredPassbookTransactions.length === 0 ? (
                  <div style={{ padding: '60px 20px', textAlign: 'center', color: '#64748b' }}>
                    <i className="fas fa-file-invoice" style={{ fontSize: '32px', color: '#94a3b8', marginBottom: '12px' }}></i>
                    <div style={{ fontSize: '15px', fontWeight: '700', color: '#0f172a' }}>No transaction history found</div>
                    <p style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
                      No stock entries or purchase receipts match the selected date range.
                    </p>
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                          <th style={{ padding: '13px 18px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Date</th>
                          <th style={{ padding: '13px 18px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Type</th>
                          <th style={{ padding: '13px 18px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Particulars / Narration</th>
                          <th style={{ padding: '13px 18px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Supplier / Party</th>
                          <th style={{ padding: '13px 18px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Bill / Challan</th>
                          <th style={{ padding: '13px 18px', fontSize: '11px', fontWeight: '800', color: '#16a34a', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>Inward (+)</th>
                          <th style={{ padding: '13px 18px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>Unit Rate</th>
                          <th style={{ padding: '13px 18px', fontSize: '11px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>Total Cost</th>
                          <th style={{ padding: '13px 18px', fontSize: '11px', fontWeight: '800', color: '#dc2626', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>Outward (-)</th>
                          <th style={{ padding: '13px 18px', fontSize: '11px', fontWeight: '800', color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>Running Balance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPassbookTransactions.map((t, idx) => {
                          const isInward = Number(t.received || 0) > 0;
                          const isOutward = Number(t.used || 0) > 0;

                          return (
                            <tr
                              key={t.id || idx}
                              style={{
                                borderBottom: '1px solid #f1f5f9',
                                background: idx % 2 === 0 ? '#ffffff' : '#fafafa',
                                transition: 'background 0.1s ease',
                              }}
                              onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')}
                              onMouseLeave={(e) => (e.currentTarget.style.background = idx % 2 === 0 ? '#ffffff' : '#fafafa')}
                            >
                              <td style={{ padding: '13px 18px', fontWeight: '700', color: '#0f172a', fontSize: '13px', whiteSpace: 'nowrap' }}>
                                {t.date}
                              </td>
                              <td style={{ padding: '13px 18px' }}>
                                {isInward && (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      padding: '3px 9px',
                                      borderRadius: '6px',
                                      fontSize: '11px',
                                      fontWeight: '700',
                                      background: '#dcfce7',
                                      color: '#15803d',
                                      border: '1px solid #bbf7d0',
                                    }}
                                  >
                                    <i className="fas fa-arrow-down"></i> Inward
                                  </span>
                                )}
                                {isOutward && (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      padding: '3px 9px',
                                      borderRadius: '6px',
                                      fontSize: '11px',
                                      fontWeight: '700',
                                      background: '#fee2e2',
                                      color: '#b91c1c',
                                      border: '1px solid #fecaca',
                                    }}
                                  >
                                    <i className="fas fa-arrow-up"></i> Outward
                                  </span>
                                )}
                                {!isInward && !isOutward && (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      padding: '3px 9px',
                                      borderRadius: '6px',
                                      fontSize: '11px',
                                      fontWeight: '700',
                                      background: '#f1f5f9',
                                      color: '#475569',
                                    }}
                                  >
                                    Balance B/F
                                  </span>
                                )}
                              </td>
                              <td style={{ padding: '13px 18px', fontSize: '13px', color: '#334155', fontWeight: '500' }}>
                                {t.particulars || '—'}
                              </td>
                              <td style={{ padding: '13px 18px', fontSize: '13px', color: '#475569' }}>
                                {t.supplier_name || '—'}
                              </td>
                              <td style={{ padding: '13px 18px', fontSize: '12px', color: '#64748b' }}>
                                {t.bill_challan_no || '—'}
                              </td>
                              <td style={{ padding: '13px 18px', textAlign: 'right', fontWeight: '700', color: '#16a34a', fontSize: '13px' }}>
                                {isInward ? `+${Number(t.received).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                              </td>
                              <td style={{ padding: '13px 18px', textAlign: 'right', color: '#64748b', fontSize: '13px' }}>
                                {Number(t.rate || 0) > 0 ? `₹${Number(t.rate).toFixed(2)}` : '—'}
                              </td>
                              <td style={{ padding: '13px 18px', textAlign: 'right', color: '#15803d', fontWeight: '600', fontSize: '13px' }}>
                                {Number(t.cost || 0) > 0 ? `₹${Number(t.cost).toLocaleString('en-IN')}` : '—'}
                              </td>
                              <td style={{ padding: '13px 18px', textAlign: 'right', fontWeight: '700', color: '#dc2626', fontSize: '13px' }}>
                                {isOutward ? `-${Number(t.used).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                              </td>
                              <td
                                style={{
                                  padding: '13px 18px',
                                  textAlign: 'right',
                                  fontWeight: '800',
                                  fontSize: '14px',
                                  color: Number(t.closing || 0) < 0 ? '#dc2626' : '#0f172a',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {Number(t.closing || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                                <span style={{ fontSize: '11px', fontWeight: '500', color: '#64748b' }}>{selectedMatObj?.unit || ''}</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

{/* ════════════════════════════════════════════════════════════════════ */}
        {/* TAB 5: CURRENT INVENTORY                                             */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {tab === 'stock' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {currentStockData.groups?.map((grp) => (
              <div key={grp.group_id} style={{ background: theme.canvas, borderRadius: '10px', border: `1px solid ${theme.border}`, overflow: 'hidden', boxShadow: theme.cardShadow }}>
                <div
                  style={{
                    padding: '12px 20px',
                    background: theme.navy,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span style={{ fontWeight: 800, color: '#f8fafc', fontSize: '0.9rem' }}>{grp.group_name}</span>
                  <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                    Category Valuation: Rs {Number(grp.group_valuation || 0).toLocaleString()} • {grp.materials?.length || 0} items
                  </span>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        <th style={{ ...thStyle, background: '#1e293b' }}>Material Name</th>
                        <th style={{ ...thStyle, background: '#1e293b' }}>Unit</th>
                        <th style={{ ...thStyle, background: '#1e293b', textAlign: 'right' }}>Closing Stock</th>
                        <th style={{ ...thStyle, background: '#1e293b', textAlign: 'right' }}>Effective Rate</th>
                        <th style={{ ...thStyle, background: '#1e293b', textAlign: 'right' }}>Inventory Value</th>
                        <th style={{ ...thStyle, background: '#1e293b', textAlign: 'right' }}>Min Threshold</th>
                        <th style={{ ...thStyle, background: '#1e293b' }}>Last Transaction</th>
                        <th style={{ ...thStyle, background: '#1e293b', textAlign: 'center' }}>Status</th>
                        <th style={{ ...thStyle, background: '#1e293b', textAlign: 'center' }}>Passbook</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grp.materials?.map((m, idx) => {
                        const isOut = m.closing_stock <= 0;
                        const isLow = !isOut && m.is_low;

                        return (
                          <tr key={m.material_id} style={{ background: idx % 2 === 0 ? theme.canvas : '#fafbfc' }}>
                            <td style={{ ...tdStyle, fontWeight: 700, color: theme.text }}>{m.material_name}</td>
                            <td style={{ ...tdStyle, color: theme.textFaint, fontSize: '0.75rem' }}>{m.unit}</td>
                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, fontSize: '0.95rem', color: isOut ? theme.red : isLow ? theme.amber : theme.text }}>
                              {Number(m.closing_stock).toFixed(2)}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', color: theme.textSub }}>
                              Rs {Number(m.effective_rate || 0).toFixed(2)}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: theme.greenDark }}>
                              Rs {Number(m.valuation || 0).toLocaleString()}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', color: theme.textSub }}>
                              {m.minimum_stock > 0 ? Number(m.minimum_stock).toFixed(2) : '—'}
                            </td>
                            <td style={{ ...tdStyle, color: theme.textFaint, fontSize: '0.78rem' }}>
                              {m.last_entry_date || 'No entries'}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'center' }}>
                              <span
                                style={{
                                  padding: '2px 8px',
                                  borderRadius: '10px',
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  background: isOut ? theme.redSoft : isLow ? theme.amberSoft : theme.greenSoft,
                                  color: isOut ? theme.red : isLow ? theme.amber : theme.greenDark,
                                }}
                              >
                                {isOut ? 'OUT OF STOCK' : isLow ? 'LOW STOCK' : 'HEALTHY'}
                              </span>
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'center' }}>
                              <button
                                onClick={() => openPassbookFor(m.material_id)}
                                style={{
                                  padding: '3px 8px',
                                  background: theme.primarySoft,
                                  color: theme.primaryDark,
                                  border: '1px solid #bfdbfe',
                                  borderRadius: '4px',
                                  fontSize: '0.7rem',
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                }}
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* TAB 6: SINGLE TRANSACTION ENTRY                                      */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {tab === 'entry' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(400px, 480px) 1fr', gap: '20px', alignItems: 'start' }}>
            <div style={{ background: theme.canvas, borderRadius: '10px', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow, overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', borderBottom: `1px solid ${theme.border}`, background: '#fafafa' }}>
                <div style={{ fontWeight: 800, fontSize: '0.95rem', color: theme.text }}>
                  Record Individual Inward / Outward
                </div>
                <div style={{ fontSize: '0.75rem', color: theme.textSub }}>
                  Auto-fetches opening balance from previous closing
                </div>
              </div>

              <form onSubmit={handleSingleEntrySubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={labelStyle}>Material *</label>
                  <select
                    style={inputBase}
                    value={entryForm.material_id}
                    onChange={(e) => setEntryForm((p) => ({ ...p, material_id: e.target.value }))}
                    required
                  >
                    <option value="">-- Select Material --</option>
                    {groups.map((g) => (
                      <optgroup key={g.id} label={g.name}>
                        {materials
                          .filter((m) => m.group_id === g.id)
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.unit})
                            </option>
                          ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Date *</label>
                  <input
                    type="date"
                    style={inputBase}
                    value={entryForm.date}
                    onChange={(e) => setEntryForm((p) => ({ ...p, date: e.target.value }))}
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ ...labelStyle, color: theme.greenDark }}>Inward Qty (+)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      style={{ ...inputBase, fontWeight: 700, color: theme.greenDark }}
                      value={entryForm.received_quantity}
                      onChange={(e) => setEntryForm((p) => ({ ...p, received_quantity: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label style={{ ...labelStyle, color: theme.red }}>Consumption / Used (-)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      style={{ ...inputBase, fontWeight: 700, color: theme.red }}
                      value={entryForm.used_quantity}
                      onChange={(e) => setEntryForm((p) => ({ ...p, used_quantity: e.target.value }))}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={labelStyle}>Purchase Rate (Rs)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      style={inputBase}
                      value={entryForm.rate_per_unit}
                      onChange={(e) => setEntryForm((p) => ({ ...p, rate_per_unit: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Supplier Name</label>
                    <input
                      type="text"
                      placeholder="Supplier / Mill"
                      style={inputBase}
                      value={entryForm.supplier_name}
                      onChange={(e) => setEntryForm((p) => ({ ...p, supplier_name: e.target.value }))}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={labelStyle}>Bill / Challan No</label>
                    <input
                      type="text"
                      placeholder="CH-XXXX"
                      style={inputBase}
                      value={entryForm.bill_challan_no}
                      onChange={(e) => setEntryForm((p) => ({ ...p, bill_challan_no: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Vehicle No</label>
                    <input
                      type="text"
                      placeholder="DL-01-XX"
                      style={inputBase}
                      value={entryForm.vehicle_no}
                      onChange={(e) => setEntryForm((p) => ({ ...p, vehicle_no: e.target.value }))}
                    />
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>Remarks</label>
                  <input
                    type="text"
                    placeholder="Shift / Batch note..."
                    style={inputBase}
                    value={entryForm.notes}
                    onChange={(e) => setEntryForm((p) => ({ ...p, notes: e.target.value }))}
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingEntry}
                  style={{
                    padding: '12px',
                    background: savingEntry ? theme.textFaint : theme.primary,
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: 800,
                    fontSize: '0.88rem',
                    cursor: savingEntry ? 'not-allowed' : 'pointer',
                    marginTop: '4px',
                  }}
                >
                  {savingEntry ? 'Saving...' : 'Save Stock Entry'}
                </button>
              </form>
            </div>

            {/* Today's Transactions */}
            <div style={{ background: theme.canvas, borderRadius: '10px', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow, overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', borderBottom: `1px solid ${theme.border}`, background: '#fafafa' }}>
                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: theme.text }}>Transactions Recorded Today ({todayStr})</div>
              </div>
              <div style={{ overflowX: 'auto', maxHeight: '520px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Material</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Inward</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Used</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Closing</th>
                      <th style={thStyle}>Supplier / Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const list = entries.filter((e) => e.date === todayStr);
                      if (list.length === 0) {
                        return (
                          <tr>
                            <td colSpan={5} style={{ ...tdStyle, textAlign: 'center', padding: '36px', color: theme.textFaint }}>
                              No transactions recorded for today yet.
                            </td>
                          </tr>
                        );
                      }
                      return list.map((e, idx) => (
                        <tr key={e.id} style={{ background: idx % 2 === 0 ? theme.canvas : '#fafbfc' }}>
                          <td style={{ ...tdStyle, fontWeight: 700, color: theme.text }}>{e.material_name}</td>
                          <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: theme.green }}>
                            {e.received_quantity > 0 ? `+${Number(e.received_quantity).toFixed(2)}` : '0.00'}
                          </td>
                          <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: theme.red }}>
                            {e.used_quantity > 0 ? `-${Number(e.used_quantity).toFixed(2)}` : '0.00'}
                          </td>
                          <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: theme.text }}>
                            {Number(e.closing).toFixed(2)}
                          </td>
                          <td style={{ ...tdStyle, fontSize: '0.78rem', color: theme.textSub }}>
                            {e.supplier_name || e.notes || '—'}
                          </td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* TAB 7: MASTER SETUP                                                  */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {tab === 'setup' && (
          <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: '20px', alignItems: 'start' }}>
            {/* Category / Group Management */}
            <div style={{ background: theme.canvas, borderRadius: '10px', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow, overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', borderBottom: `1px solid ${theme.border}`, background: '#fafafa' }}>
                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: theme.text }}>Material Categories</div>
                <div style={{ fontSize: '0.74rem', color: theme.textSub }}>Rubber, Chemicals, Carbon Black, etc.</div>
              </div>
              <div style={{ padding: '18px' }}>
                <form onSubmit={handleAddGroup} style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
                  <input
                    type="text"
                    placeholder="Category name..."
                    style={{ ...inputBase, flex: 1 }}
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                  />
                  <button
                    type="submit"
                    disabled={savingGroup}
                    style={{
                      padding: '10px 18px',
                      background: theme.primary,
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 800,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    Add
                  </button>
                </form>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '460px', overflowY: 'auto' }}>
                  {groups.map((g) => {
                    const count = materials.filter((m) => m.group_id === g.id).length;
                    return (
                      <div
                        key={g.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '9px 12px',
                          background: '#f8fafc',
                          borderRadius: '6px',
                          border: `1px solid ${theme.border}`,
                        }}
                      >
                        <div>
                          <span style={{ fontWeight: 700, color: theme.text, fontSize: '0.85rem' }}>{g.name}</span>
                          <span style={{ padding: '2px 8px', borderRadius: '10px', background: theme.primarySoft, color: theme.primary, marginLeft: '8px', fontSize: '0.68rem', fontWeight: 800 }}>
                            {count} items
                          </span>
                        </div>
                        <button
                          onClick={() => handleDeleteGroup(g.id, g.name)}
                          style={{
                            padding: '3px 8px',
                            background: theme.redSoft,
                            color: theme.red,
                            border: 'none',
                            borderRadius: '4px',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Materials Master Register */}
            <div style={{ background: theme.canvas, borderRadius: '10px', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow, overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', borderBottom: `1px solid ${theme.border}`, background: '#fafafa', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.92rem', color: theme.text }}>Raw Materials Directory</div>
                  <div style={{ fontSize: '0.74rem', color: theme.textSub }}>Set standard purchase rate, HSN & min stock</div>
                </div>
                <div style={{ width: '220px' }}>
                  <input
                    type="text"
                    placeholder="Search material..."
                    style={{ ...inputBase, padding: '7px 12px', fontSize: '0.8rem' }}
                    value={searchMaterial}
                    onChange={(e) => setSearchMaterial(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ padding: '18px' }}>
                <form
                  onSubmit={handleAddMaterial}
                  style={{
                    background: '#f8fafc',
                    border: `1px solid ${theme.border}`,
                    borderRadius: '8px',
                    padding: '16px',
                    marginBottom: '18px',
                  }}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr 1fr 1fr 1fr 1fr auto', gap: '8px', alignItems: 'flex-end' }}>
                    <div>
                      <label style={labelStyle}>Material Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. RSS-4 Rubber"
                        style={inputBase}
                        value={matForm.name}
                        onChange={(e) => setMatForm((p) => ({ ...p, name: e.target.value }))}
                        required
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Category *</label>
                      <select
                        style={inputBase}
                        value={matForm.group_id}
                        onChange={(e) => setMatForm((p) => ({ ...p, group_id: e.target.value }))}
                        required
                      >
                        <option value="">-- Select --</option>
                        {groups.map((g) => (
                          <option key={g.id} value={g.id}>{g.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Unit</label>
                      <select
                        style={inputBase}
                        value={matForm.unit}
                        onChange={(e) => setMatForm((p) => ({ ...p, unit: e.target.value }))}
                      >
                        {['Kg', 'Gram', 'Litre', 'Pcs', 'Bundle', 'Bag', 'Drum', 'Meter', 'Ton'].map((u) => (
                          <option key={u} value={u}>{u}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Std Rate (Rs)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        style={inputBase}
                        value={matForm.standard_rate}
                        onChange={(e) => setMatForm((p) => ({ ...p, standard_rate: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Min Stock</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        style={inputBase}
                        value={matForm.minimum_stock}
                        onChange={(e) => setMatForm((p) => ({ ...p, minimum_stock: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>HSN Code</label>
                      <input
                        type="text"
                        placeholder="e.g. 4001"
                        style={inputBase}
                        value={matForm.hsn_code}
                        onChange={(e) => setMatForm((p) => ({ ...p, hsn_code: e.target.value }))}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingMat}
                      style={{
                        padding: '10px 18px',
                        background: theme.greenDark,
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        fontWeight: 800,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        height: '40px',
                      }}
                    >
                      {savingMat ? '...' : 'Register'}
                    </button>
                  </div>
                </form>

                <div style={{ overflowX: 'auto', maxHeight: '460px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Material Name</th>
                        <th style={thStyle}>Category</th>
                        <th style={thStyle}>Unit</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>Std Rate (Rs)</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>Min Threshold</th>
                        <th style={thStyle}>HSN</th>
                        <th style={{ ...thStyle, textAlign: 'center' }}>Passbook</th>
                        <th style={{ ...thStyle, textAlign: 'center' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {materials
                        .filter(
                          (m) =>
                            !searchMaterial ||
                            m.name.toLowerCase().includes(searchMaterial.toLowerCase()) ||
                            m.group_name.toLowerCase().includes(searchMaterial.toLowerCase())
                        )
                        .map((m, idx) => (
                          <tr key={m.id} style={{ background: idx % 2 === 0 ? theme.canvas : '#fafbfc' }}>
                            <td style={{ ...tdStyle, fontWeight: 700, color: theme.text }}>{m.name}</td>
                            <td style={{ ...tdStyle, color: theme.textSub }}>{m.group_name}</td>
                            <td style={{ ...tdStyle, color: theme.textFaint, fontSize: '0.75rem' }}>{m.unit}</td>
                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 600, color: theme.greenDark }}>
                              {m.standard_rate > 0 ? `Rs ${Number(m.standard_rate).toFixed(2)}` : '—'}
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'right', color: theme.textMuted }}>
                              {m.minimum_stock > 0 ? `${Number(m.minimum_stock).toFixed(2)} ${m.unit}` : '—'}
                            </td>
                            <td style={{ ...tdStyle, color: theme.textFaint, fontSize: '0.75rem' }}>{m.hsn_code || '—'}</td>
                            <td style={{ ...tdStyle, textAlign: 'center' }}>
                              <button
                                onClick={() => openPassbookFor(m.id)}
                                style={{
                                  padding: '3px 8px',
                                  background: theme.primarySoft,
                                  color: theme.primary,
                                  border: '1px solid #bfdbfe',
                                  borderRadius: '4px',
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                View
                              </button>
                            </td>
                            <td style={{ ...tdStyle, textAlign: 'center' }}>
                              <button
                                onClick={() => handleDeleteMaterial(m.id, m.name)}
                                style={{
                                  padding: '3px 8px',
                                  background: theme.redSoft,
                                  color: theme.red,
                                  border: 'none',
                                  borderRadius: '4px',
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
