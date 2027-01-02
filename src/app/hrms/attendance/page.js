'use client';

import { useState, useEffect, useRef } from 'react';
import Navbar from '@/components/Navbar';
import { apiGet, apiPost } from '@/lib/api';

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

export default function HRMSAttendance() {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const todayStr = getLocalTodayStr();
  const [date, setDate] = useState(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('date');
      if (isValidDateStr(param)) return param;
    }
    return todayStr;
  });
  const [attendanceMap, setAttendanceMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const fetchReqIdRef = useRef(0);
  const loadedDateRef = useRef('');

  const isSundayDate = (dateStr) => {
    if (!isValidDateStr(dateStr)) return false;
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getDay() === 0;
  };

  const isFutureDate = isValidDateStr(date) && date > todayStr;

  useEffect(() => {
    if (!isValidDateStr(date)) return;
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.get('date') !== date) {
        url.searchParams.set('date', date);
        window.history.replaceState({}, '', url.toString());
      }
    }
    const timer = setTimeout(() => {
      fetchData(date);
    }, 180);
    return () => clearTimeout(timer);
  }, [date]);

  async function fetchData(targetDate = date) {
    if (!isValidDateStr(targetDate)) return;
    const reqId = ++fetchReqIdRef.current;
    loadedDateRef.current = '';
    setAttendanceMap({});
    setLoading(true);
    setLoadError(null);

    const [empRes, attRes, deptRes] = await Promise.all([
      apiGet('/hrms/employees/?status=Active'),
      apiGet(`/hrms/attendance/?date=${targetDate}`),
      apiGet('/hrms/departments/'),
    ]);

    // Ignore stale responses if the user switched dates while this request was in flight
    if (reqId !== fetchReqIdRef.current) return;

    if (!Array.isArray(empRes) || !attRes || !Array.isArray(attRes.attendance)) {
      setLoadError(`Attendance data load nahi hua (${targetDate}). Kripya reload karein — Save disable rakha gaya hai taaki purana data delete na ho.`);
      setLoading(false);
      return;
    }

    setEmployees(empRes);
    if (Array.isArray(deptRes)) setDepartments(deptRes);

    const savedMap = {};
    attRes.attendance.forEach((a) => {
      savedMap[a.employee] = {
        status: a.status,
        working_hours: a.working_hours,
        overtime_hours: a.overtime_hours,
        remarks: a.remarks || '',
        leave_type: a.leave_type || '',
      };
    });

    const isSunday = isSundayDate(targetDate);
    const defaultStatus = isSunday ? 'Week Off' : 'Absent';
    const defaultRemarks = isSunday ? 'Sunday / Weekly Off' : '';

    const map = {};
    empRes.forEach((e) => {
      if (savedMap[e.id]) {
        map[e.id] = savedMap[e.id];
      } else {
        map[e.id] = {
          status: defaultStatus,
          working_hours: '0',
          overtime_hours: '0',
          leave_type: '',
          remarks: defaultRemarks,
        };
      }
    });

    loadedDateRef.current = targetDate;
    setAttendanceMap(map);
    setLoading(false);
  }

  const handleFieldChange = (empId, field, val) => {
    let updatedVal = val;
    let autoWorkHours = attendanceMap[empId]?.working_hours || '0';
    let updatedLeave = field === 'leave_type' ? val : attendanceMap[empId]?.leave_type;
    if (field === 'leave_type') {
      if (val === 'CL' || val === 'EL') { autoWorkHours = '8'; updatedVal = val; }
      if (val === 'LOP') { autoWorkHours = '0'; updatedVal = val; }
    }

    if (field === 'status') {
      if (val === 'Present') autoWorkHours = '8';
      else if (val === 'Half Day') autoWorkHours = '4';
      else if (val === 'Absent') autoWorkHours = '0';
      else if (val === 'Holiday') autoWorkHours = '8';
      else if (val === 'Week Off') autoWorkHours = '0';
    }

    setAttendanceMap((prev) => ({
      ...prev,
      [empId]: {
        ...prev[empId],
        [field]: updatedVal,
        working_hours: (field === 'status' || field === 'leave_type') ? autoWorkHours : prev[empId]?.working_hours,
        leave_type: updatedLeave,
      },
    }));
  };

  const handleSaveBulk = async () => {
    if (saving || loading || loadError || !isValidDateStr(date) || loadedDateRef.current !== date) {
      setMessage({ type: 'error', text: 'Pehle sahi date ki attendance load hone dein.' });
      return;
    }
    setSaving(true);
    setMessage(null);

    const entries = employees.map((e) => ({
      employee_id: e.id,
      status: attendanceMap[e.id]?.status || 'Absent',
      working_hours: attendanceMap[e.id]?.working_hours || '0',
      overtime_hours: attendanceMap[e.id]?.overtime_hours || '0',
      leave_type: attendanceMap[e.id]?.leave_type || '',
      remarks: attendanceMap[e.id]?.remarks || '',
    }));

    const presentCnt = entries.filter((x) => x.status === 'Present').length;
    const absentCnt = entries.filter((x) => x.status === 'Absent').length;

    const res = await apiPost('/hrms/attendance/bulk/', {
      date,
      entries,
    });
    setSaving(false);

    if (res && res.ok) {
      const savedCount = res.data?.count ?? entries.length;
      setMessage({
        type: 'success',
        text: `Attendance saved for ${date}: ${savedCount} employees (${presentCnt} Present, ${absentCnt} Absent)!`,
      });
      fetchData(date);
    } else {
      setMessage({ type: 'error', text: res?.data?.error || 'Failed to save attendance' });
    }
  };

  const markAllPresent = () => {
    const nextMap = { ...attendanceMap };
    filteredEmployees.forEach((e) => {
      nextMap[e.id] = { ...(nextMap[e.id] || {}), status: 'Present', working_hours: '8' };
    });
    setAttendanceMap(nextMap);
  };

  const markAllAbsent = () => {
    const nextMap = { ...attendanceMap };
    filteredEmployees.forEach((e) => {
      nextMap[e.id] = { ...(nextMap[e.id] || {}), status: 'Absent', working_hours: '0', overtime_hours: '0' };
    });
    setAttendanceMap(nextMap);
  };

  const markAllHoliday = () => {
    const nextMap = { ...attendanceMap };
    filteredEmployees.forEach((e) => {
      nextMap[e.id] = { ...(nextMap[e.id] || {}), status: 'Holiday', working_hours: '0', overtime_hours: '0' };
    });
    setAttendanceMap(nextMap);
  };

  const markAllWeekOff = () => {
    const nextMap = { ...attendanceMap };
    filteredEmployees.forEach((e) => {
      nextMap[e.id] = {
        ...(nextMap[e.id] || {}),
        status: 'Week Off',
        working_hours: '0',
        overtime_hours: '0',
        leave_type: '',
        remarks: 'Sunday / Weekly Off',
      };
    });
    setAttendanceMap(nextMap);
  };

  const filteredEmployees = employees.filter((emp) => {
    if (deptFilter && String(emp.department) !== String(deptFilter)) return false;
    if (search) {
      const term = search.toLowerCase();
      return (
        (emp.name && emp.name.toLowerCase().includes(term)) ||
        (emp.employee_code && emp.employee_code.toLowerCase().includes(term)) ||
        (emp.designation && emp.designation.toLowerCase().includes(term))
      );
    }
    return true;
  });

  return (
    <>
      <Navbar />
      <div className="container">
        <div className="page-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0 }}>📅 Daily Attendance Register</h1>
              {isSundayDate(date) && (
                <span className="badge" style={{ background: '#ede9fe', color: '#6d28d9', border: '1px solid #c4b5fd', fontWeight: 700, padding: '5px 12px', fontSize: '0.82rem', borderRadius: '6px' }}>
                  <i className="fas fa-calendar-check" style={{ marginRight: '6px' }}></i> Sunday Mode: Auto Week Off Active
                </span>
              )}
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '4px', marginBottom: 0 }}>
              {isSundayDate(date) ? (
                <>Sunday Default: <strong style={{ color: '#6d28d9' }}>Week Off</strong> (Aap kisi bhi worker ko edit karke Present/OT mark kar sakte hain, baaki sab Week Off rahenge)</>
              ) : (
                <>Default: <strong>Absent</strong> (Select Present/Half Day & Overtime hours for active workers)</>
              )}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="date"
              className="form-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              style={{ width: '160px', fontWeight: 700 }}
            />
            <button onClick={markAllPresent} className="btn" style={{ background: '#dcfce7', color: '#15803d', fontWeight: 600 }}>
              Mark Filtered Present
            </button>
            <button onClick={markAllAbsent} className="btn" style={{ background: '#fee2e2', color: '#b91c1c', fontWeight: 600 }}>
              Mark Filtered Absent
            </button>
            <button onClick={markAllHoliday} className="btn" style={{ background: '#fef3c7', color: '#d97706', fontWeight: 600 }}>
              Mark Filtered Holiday
            </button>
            <button onClick={markAllWeekOff} className="btn" style={{ background: '#ede9fe', color: '#6d28d9', fontWeight: 600 }}>
              Mark Filtered Week Off
            </button>
            <button onClick={handleSaveBulk} className="btn btn-success" disabled={saving || loading || !!loadError || loadedDateRef.current !== date}>
              {saving ? 'Saving...' : 'Save Attendance Sheet'}
            </button>
          </div>
        </div>

        {isFutureDate && (
          <div className="message" style={{ marginBottom: '14px', background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d', padding: '12px 16px', borderRadius: '8px', fontWeight: 600 }}>
            Warning: Aapne FUTURE date ({date}) select ki hai! Save karne se pehle month/year check kar lein (jaise December 2026 ke bajay January 2027 na ho).
          </div>
        )}

        {loadError && (
          <div className="message error" style={{ marginBottom: '14px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <span>{loadError}</span>
            <button onClick={() => fetchData(date)} className="btn btn-outline" style={{ padding: '4px 12px', fontSize: '0.85rem' }}>Retry</button>
          </div>
        )}

        {message && <div className={`message ${message.type}`} style={{ marginBottom: '20px' }}>{message.text}</div>}

        {/* Filter Card */}
        <div className="card" style={{ marginBottom: '20px', padding: '16px 20px' }}>
          <div className="grid-2" style={{ gap: '16px', alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <i className="fas fa-search" style={{ position: 'absolute', left: '12px', top: '10px', color: 'var(--text-muted)' }}></i>
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: '36px' }}
                placeholder="Search by worker name or employee code..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div>
              <select
                className="form-select"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
              >
                <option value="">All Departments ({departments.length})</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Grouped Attendance Tables */}
        <div>
          {loading ? (
            <div className="card" style={{ textAlign: 'center', padding: '40px' }}>Loading attendance sheet...</div>
          ) : (
            (() => {
              const groups = {};
              filteredEmployees.forEach(emp => {
                const deptName = emp.department_name || 'Unassigned';
                if (!groups[deptName]) groups[deptName] = [];
                groups[deptName].push(emp);
              });
              
              const sortedDepts = Object.keys(groups).sort();
              
              if (sortedDepts.length === 0) {
                 return <div className="card" style={{ padding: '40px', textAlign: 'center' }}>No employees found.</div>;
              }

              return sortedDepts.map(dept => (
                <div key={dept} className="card" style={{ marginBottom: '30px' }}>
                  <div style={{ background: '#f8fafc', padding: '15px 20px', borderBottom: '2px solid #e2e8f0', borderRadius: '8px 8px 0 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, color: '#1e293b', fontSize: '1.1rem' }}>
                      <i className="fas fa-users" style={{ marginRight: '8px', color: '#3b82f6' }}></i>
                      {dept} <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'normal', marginLeft: '8px' }}>({groups[dept].length} workers)</span>
                    </h3>
                  </div>
                  <div className="table-container">
                    <table>
                      <thead>
                        <tr style={{ background: '#1e293b', color: 'white' }}>
                          <th style={{ width: '80px' }}>CODE</th>
                          <th style={{ width: '180px' }}>NAME</th>
                          <th style={{ width: '120px' }}>TYPE</th>
                          <th style={{ width: '150px' }}>STATUS</th>
                          <th style={{ width: '100px' }}>LEAVE</th>
                          <th style={{ width: '100px' }}>WORK HRS</th>
                          <th style={{ width: '100px' }}>OT HRS</th>
                          <th>REMARKS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {groups[dept].map((emp) => {
                          const isSun = isSundayDate(date);
                          const att = attendanceMap[emp.id] || {
                            status: isSun ? 'Week Off' : 'Absent',
                            working_hours: '0',
                            overtime_hours: '0',
                            leave_type: '',
                            remarks: isSun ? 'Sunday / Weekly Off' : ''
                          };
                          const isWeekOff = att.status === 'Week Off';
                          const isPresent = att.status === 'Present';
                          const isAbsent = att.status === 'Absent';
                          return (
                            <tr
                              key={emp.id}
                              style={{
                                background: isAbsent
                                  ? '#fff1f2'
                                  : isPresent
                                  ? '#f0fdf4'
                                  : isWeekOff
                                  ? '#f5f3ff'
                                  : 'transparent'
                              }}
                            >
                              <td style={{ fontWeight: 700, color: '#2563eb' }}>{emp.employee_code}</td>
                              <td style={{ fontWeight: 600 }}>{emp.name}</td>
                              <td>
                                {emp.employee_type === 'Company' ? (
                                  <span className="badge" style={{ background: '#8b5cf6', color: 'white', fontWeight: 800 }}>CO</span>
                                ) : (
                                  <span className="badge" style={{ background: '#f59e0b', color: 'white', fontWeight: 600 }}>
                                    Contractor {emp.contractor_name ? `(${emp.contractor_name})` : ''}
                                  </span>
                                )}
                              </td>
                              <td>
                                <select
                                  className="form-select"
                                  style={{
                                    fontSize: '0.85rem',
                                    padding: '4px 8px',
                                    width: '120px',
                                    fontWeight: 700,
                                    color: isPresent ? '#16a34a' : isAbsent ? '#dc2626' : isWeekOff ? '#6d28d9' : '#d97706',
                                    borderColor: isPresent ? '#bbf7d0' : isAbsent ? '#fecaca' : isWeekOff ? '#ddd6fe' : '#fde68a'
                                  }}
                                  value={att.status}
                                  onChange={(e) => handleFieldChange(emp.id, 'status', e.target.value)}
                                >
                                  <option value="Absent" style={{ color: '#dc2626', fontWeight: 700 }}>Absent</option>
                                  <option value="Present" style={{ color: '#16a34a', fontWeight: 700 }}>Present</option>
                                  <option value="Half Day" style={{ color: '#d97706', fontWeight: 700 }}>Half Day</option>
                                  <option value="Holiday" style={{ color: '#d97706', fontWeight: 700 }}>Holiday</option>
                                  <option value="Week Off" style={{ color: '#6d28d9', fontWeight: 700 }}>Week Off</option>
                                </select>
                              </td>
                              <td>
                                <select
                                  className="form-select"
                                  style={{ fontSize: '0.85rem', padding: '4px 8px', width: '80px', fontWeight: 700 }}
                                  value={att.leave_type || ''}
                                  onChange={(e) => handleFieldChange(emp.id, 'leave_type', e.target.value)}
                                >
                                  <option value="">--</option>
                                  <option value="CL">CL</option>
                                  <option value="EL">EL</option>
                                  <option value="LOP">LOP</option>
                                </select>
                              </td>
                              <td>
                                <input
                                  type="number"
                                  step="0.5"
                                  className="form-input"
                                  style={{ width: '70px', padding: '4px 8px', fontSize: '0.9rem', textAlign: 'center' }}
                                  value={att.working_hours}
                                  onChange={(e) => handleFieldChange(emp.id, 'working_hours', e.target.value)}
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  step="0.5"
                                  className="form-input"
                                  style={{ width: '70px', padding: '4px 8px', fontSize: '0.9rem', textAlign: 'center', background: '#fffbeb', borderColor: '#fde68a' }}
                                  value={att.overtime_hours}
                                  onChange={(e) => handleFieldChange(emp.id, 'overtime_hours', e.target.value)}
                                />
                              </td>
                              <td>
                                <input
                                  type="text"
                                  className="form-input"
                                  style={{ padding: '4px 8px', fontSize: '0.85rem' }}
                                  placeholder="Optional remark"
                                  value={att.remarks}
                                  onChange={(e) => handleFieldChange(emp.id, 'remarks', e.target.value)}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ));
            })()
          )}
        </div>
      </div>
    </>
  );
}
