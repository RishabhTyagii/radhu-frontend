'use client';

import { useState, useEffect, useRef } from 'react';
import Navbar from '@/components/Navbar';
import { apiGet, apiPost } from '@/lib/api';
import Link from 'next/link';

const isValidMonthStr = (mStr) => {
  if (!/^\d{4}-\d{2}$/.test(mStr || '')) return false;
  const [y, m] = mStr.split('-').map(Number);
  return y >= 2020 && y <= 2035 && m >= 1 && m <= 12;
};

const getLocalCurrentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

export default function MonthlyRegister() {
  const [departments, setDepartments] = useState([]);
  const [deptId, setDeptId] = useState('');
  
  // Default to URL param or current local month YYYY-MM
  const [month, setMonth] = useState(() => {
    if (typeof window !== 'undefined') {
      const mParam = new URLSearchParams(window.location.search).get('month');
      if (isValidMonthStr(mParam)) return mParam;
    }
    return getLocalCurrentMonth();
  });
  
  const [employees, setEmployees] = useState([]);
  const [attendanceData, setAttendanceData] = useState({});
  const [activeDaysMap, setActiveDaysMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const fetchReqIdRef = useRef(0);
  const loadedKeyRef = useRef('');

  // Generate days based on month
  const [days, setDays] = useState([]);

  useEffect(() => {
    fetchDepartments();
  }, []);

  useEffect(() => {
    if (!deptId || !isValidMonthStr(month)) return;
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('month', month);
      url.searchParams.set('department_id', String(deptId));
      window.history.replaceState({}, '', url.toString());
    }
    const timer = setTimeout(() => {
      fetchMonthlyData(month, deptId);
    }, 200);
    return () => clearTimeout(timer);
  }, [deptId, month]);

  async function fetchDepartments() {
    const res = await apiGet('/hrms/departments/');
    if (res && Array.isArray(res)) {
      setDepartments(res);
      if (res.length > 0) {
        let initialDept = res[0].id;
        if (typeof window !== 'undefined') {
          const dParam = new URLSearchParams(window.location.search).get('department_id');
          if (dParam && res.some((x) => String(x.id) === String(dParam))) {
            initialDept = dParam;
          }
        }
        setDeptId(initialDept);
      }
    }
  }

  async function fetchMonthlyData(targetMonth = month, targetDeptId = deptId) {
    if (!isValidMonthStr(targetMonth) || !targetDeptId) return;
    const reqId = ++fetchReqIdRef.current;
    loadedKeyRef.current = '';
    setEmployees([]);
    setAttendanceData({});
    setLoading(true);
    setLoadError(null);
    const y = parseInt(targetMonth.split('-')[0]);
    const m = parseInt(targetMonth.split('-')[1]);
    const daysInMonth = new Date(y, m, 0).getDate();
    const tempDays = [];
    for(let i=1; i<=daysInMonth; i++) {
      tempDays.push(String(i).padStart(2, '0'));
    }

    const res = await apiGet(`/hrms/attendance/monthly/?month=${targetMonth}&department_id=${targetDeptId}`);
    if (reqId !== fetchReqIdRef.current) return;

    if (!res || !Array.isArray(res.employees)) {
      setLoadError(`Monthly register load nahi hua (${targetMonth}). Kripya Retry karein.`);
      setLoading(false);
      return;
    }

    setDays(tempDays);
    setEmployees(res.employees);
      
    const map = {};
    res.employees.forEach(e => {
      map[e.id] = {};
      tempDays.forEach(d => {
         map[e.id][d] = { status: '', ot: '' };
      });
    });

    if (res.attendance) {
      res.attendance.forEach(a => {
        const empId = a.employee_id ?? a.employee;
        const dStr = String(a.date.split('-')[2]).padStart(2, '0');
        if (map[empId] && map[empId][dStr] !== undefined) {
          map[empId][dStr] = {
            status: a.leave_type ? a.leave_type : (a.status === 'Present' ? 'P' : a.status === 'Absent' ? 'A' : a.status === 'Half Day' ? 'HD' : a.status === 'Holiday' ? 'H' : a.status === 'Week Off' ? 'W' : ''),
            ot: a.overtime_hours > 0 ? String(parseFloat(a.overtime_hours)) : ''
          };
        }
      });
    }
    loadedKeyRef.current = `${targetMonth}|${targetDeptId}`;
    setAttendanceData(map);
    if (res.active_days_map) setActiveDaysMap(res.active_days_map);
    setLoading(false);
  }

  const handleCellChange = (empId, day, field, val) => {
    setAttendanceData(prev => ({
      ...prev,
      [empId]: {
        ...prev[empId],
        [day]: {
          ...prev[empId][day],
          [field]: val.toUpperCase()
        }
      }
    }));
  };

  const saveAll = async () => {
    const expectedKey = `${month}|${deptId}`;
    if (saving || loading || loadError || !isValidMonthStr(month) || loadedKeyRef.current !== expectedKey) {
      setMessage({ type: 'error', text: 'Pehle sahi month aur department load hone dein.' });
      return;
    }
    setSaving(true);
    setMessage(null);
    const entries = [];
    
    employees.forEach(emp => {
      days.forEach(d => {
        const cell = attendanceData[emp.id][d];
        if (cell.status || cell.ot) {
          const fullDate = `${month}-${d}`;
          let st = 'Absent';
          let wh = 0;
          let lt = '';
          if (cell.status === 'P') { st = 'Present'; wh = 8; }
          else if (cell.status === 'A') { st = 'Absent'; wh = 0; }
          else if (cell.status === 'HD') { st = 'Half Day'; wh = 4; }
          else if (cell.status === 'H') { st = 'Holiday'; wh = 0; }
          else if (cell.status === 'W') { st = 'Week Off'; wh = 0; }
          else if (cell.status === 'CL' || cell.status === 'EL') { st = 'Absent'; wh = 8; lt = cell.status; }
          else if (cell.status === 'LOP') { st = 'Absent'; wh = 0; lt = 'LOP'; }
          
          entries.push({
            employee_id: emp.id,
            date: fullDate,
            status: st,
            working_hours: wh,
            leave_type: lt,
            overtime_hours: parseFloat(cell.ot) || 0
          });
        }
      });
    });

    const res = await apiPost('/hrms/attendance/bulk-any/', { entries });
    setSaving(false);
    if (res && res.ok) {
      setMessage({ type: 'success', text: `Saved ${res.data?.count ?? entries.length} records successfully!` });
    } else {
      setMessage({ type: 'error', text: res?.data?.error || 'Failed to save attendance.' });
    }
  };

  return (
    <>
      <Navbar />
      <style>{`
        .reg-table th, .reg-table td { padding: 2px !important; border: 1px solid #cbd5e1; text-align: center; }
        .reg-table th { background: #1e293b; color: white; font-size: 0.8rem; position: sticky; top: 0; z-index: 10; }
        .cell-input { width: 28px; height: 24px; border: none; text-align: center; font-size: 0.75rem; font-weight: bold; background: transparent; }
        .cell-input:focus { outline: 1px solid #3b82f6; background: #eff6ff; }
        .status-P { color: #16a34a; }
        .status-A { color: #dc2626; }
        .status-HD { color: #d97706; }
        .status-CL, .status-EL { color: #8b5cf6; }
        .status-LOP { color: #ef4444; }
        .ot-input { width: 22px; height: 24px; border: none; border-left: 1px solid #e2e8f0; text-align: center; font-size: 0.75rem; background: #fffbeb; color: #92400e; }
        .ot-input:focus { outline: 1px solid #f59e0b; }
        .flex-cell { display: flex; align-items: center; justify-content: center; width: 50px; }
      `}</style>
      
      <div className="container" style={{ maxWidth: '98%' }}>
        <div className="page-header" style={{ marginBottom: '15px' }}>
          <div>
            <h1>📅 Monthly Attendance Register</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              P: Present | A: Absent | HD: Half Day | H: Holiday | W: Week Off | CL: Casual Leave | EL: Earned Leave | LOP. Enter OT hours in the yellow box.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <Link href="/hrms/employees" className="btn btn-outline" target="_blank">
              <i className="fas fa-users"></i> Add/Edit Employees
            </Link>
            <input type="month" className="form-input" value={month} onChange={e => setMonth(e.target.value)} />
            <select className="form-select" value={deptId} onChange={e => setDeptId(e.target.value)}>
              {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <button onClick={saveAll} className="btn btn-success" disabled={saving || loading || !!loadError || loadedKeyRef.current !== `${month}|${deptId}`}>
              {saving ? 'Saving...' : 'Save Register'}
            </button>
          </div>
        </div>

        {loadError && (
          <div className="message error" style={{ marginBottom: '10px', padding: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{loadError}</span>
            <button onClick={() => fetchMonthlyData(month, deptId)} className="btn btn-outline" style={{ padding: '4px 12px' }}>Retry</button>
          </div>
        )}

        {message && <div className={`message ${message.type}`} style={{ marginBottom: '10px', padding: '10px' }}>{message.text}</div>}

        <div className="card" style={{ padding: '0', overflowX: 'auto', maxHeight: '75vh', overflowY: 'auto' }}>
          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center' }}>Loading Register...</div>
          ) : (
            <table className="reg-table" style={{ width: 'max-content', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ minWidth: '70px', left: 0, position: 'sticky', zIndex: 12 }}>Code</th>
                  <th style={{ minWidth: '150px', left: '70px', position: 'sticky', zIndex: 12 }}>Name</th>
                  {days.map(d => (
                    <th key={d} style={{ width: '50px' }}>{parseInt(d)}<br/><span style={{fontSize:'0.6rem'}}>St|OT</span></th>
                  ))}
                  <th style={{ minWidth: '60px', background: '#10b981', right: '120px', position: 'sticky', zIndex: 12 }}>Active<br/><span style={{fontSize:'0.6rem'}}>Days</span></th>
                  <th style={{ minWidth: '60px', background: '#0284c7', right: '60px', position: 'sticky', zIndex: 12 }}>Total<br/><span style={{fontSize:'0.6rem'}}>Days</span></th>
                  <th style={{ minWidth: '60px', background: '#ea580c', right: 0, position: 'sticky', zIndex: 12 }}>Total<br/><span style={{fontSize:'0.6rem'}}>OT (h)</span></th>
                </tr>
              </thead>
              <tbody>
                {employees.map(emp => (
                  <tr key={emp.id}>
                    <td style={{ background: '#f8fafc', fontWeight: 'bold', fontSize: '0.8rem', left: 0, position: 'sticky', zIndex: 11 }}>{emp.employee_code}</td>
                    <td style={{ background: '#f8fafc', fontWeight: 'bold', fontSize: '0.85rem', textAlign: 'left', paddingLeft: '8px !important', left: '70px', position: 'sticky', zIndex: 11 }}>{emp.name}</td>
                    {(() => {
                      let totalDays = 0;
                      let totalOT = 0;
                      days.forEach(d => {
                        const cell = attendanceData[emp.id]?.[d] || { status: '', ot: '' };
                        if (cell.status === 'P' || cell.status === 'H' || cell.status === 'CL' || cell.status === 'EL') totalDays += 1;
                        else if (cell.status === 'HD') totalDays += 0.5;
                        if (cell.ot && !isNaN(parseFloat(cell.ot))) {
                          totalOT += parseFloat(cell.ot);
                        }
                      });
                      return (
                        <>
                          {days.map(d => {
                      const cell = attendanceData[emp.id]?.[d] || { status: '', ot: '' };
                      return (
                        <td key={d} style={{ padding: 0 }}>
                          <div className="flex-cell">
                            <input
                              type="text"
                              maxLength="2"
                              className={`cell-input status-${cell.status}`}
                              value={cell.status}
                              onChange={e => handleCellChange(emp.id, d, 'status', e.target.value)}
                              title="Status (P, A, HD, H, W, CL, EL, LOP)"
                            />
                            <input
                              type="text"
                              maxLength="4"
                              className="ot-input"
                              value={cell.ot}
                              onChange={e => handleCellChange(emp.id, d, 'ot', e.target.value)}
                              title="OT Hours"
                            />
                          </div>
                        </td>
                      );
                    })}
                          <td style={{ background: '#d1fae5', fontWeight: 'bold', fontSize: '0.9rem', color: '#047857', right: '120px', position: 'sticky', zIndex: 11 }} title="Present + Holiday + Half Day + Production Days">{activeDaysMap[emp.id] !== undefined ? activeDaysMap[emp.id] : '-'}</td>
                          <td style={{ background: '#e0f2fe', fontWeight: 'bold', fontSize: '0.9rem', color: '#0369a1', right: '60px', position: 'sticky', zIndex: 11 }}>{totalDays}</td>
                          <td style={{ background: '#ffedd5', fontWeight: 'bold', fontSize: '0.9rem', color: '#c2410c', right: 0, position: 'sticky', zIndex: 11 }}>{totalOT > 0 ? totalOT : 0}</td>
                        </>
                      );
                    })()}
                  </tr>
                ))}
                {employees.length === 0 && (
                  <tr><td colSpan={days.length + 2} style={{ padding: '30px' }}>No employees in this department.</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}
