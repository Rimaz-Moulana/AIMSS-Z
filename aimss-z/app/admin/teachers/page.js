"use client";
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiGet, apiPost, apiPut, apiDelete } from '@/utils/api';
import { useAuth } from '@/app/context/AuthContext';
import styles from '../../lms.module.css';

const SUBJECT_OPTIONS = ['Biology', 'Combined Maths', 'Physics', 'Chemistry'];
const PAYMENT_METHODS = ['Bank Transfer', 'Cash', 'Cheque'];

function buildEmptyRow(batchYears) {
  const batches = {};
  for (const yr of batchYears) batches[yr] = 0;
  return {
    id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    teacherName: '',
    subject: 'Physics',
    batches,
    totalHours: 0,
    hourlyRate: 0,
    amount: 0,
    certifiedBy: '',
    approvedBy: '',
    receivedBy: '',
  };
}

export default function AdminTeachersPage() {
  const { user } = useAuth();
  const router = useRouter();
  const isAdmin = user && ['SUPER_ADMIN', 'ADMIN'].includes(user.role);
  const isSuperAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  useEffect(() => {
    if (user && !isAdmin) {
      router.replace('/admin/schedule');
    }
  }, [user, isAdmin, router]);

  const now = new Date();
  const [tab, setTab] = useState('sheet'); // 'sheet' | 'salary' | 'teachers'
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [filterTeacherId, setFilterTeacherId] = useState('');

  const [teachers, setTeachers] = useState([]);
  const [batches, setBatches] = useState([]);
  const [sessionsData, setSessionsData] = useState({ sessions: [], summary: { totalHours: 0, totalAmount: 0 } });
  const [salaryData, setSalaryData] = useState({ summary: [], grandTotalSalary: 0, grandTotalHours: 0 });
  const [paymentSheet, setPaymentSheet] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Teacher registration form
  const [teacherForm, setTeacherForm] = useState({
    identifier: '',
    fullName: '',
    email: '',
    phone: '',
    password: 'Teacher@12345',
  });
  const [subjectRates, setSubjectRates] = useState({
    Biology: { enabled: false, rate: 2500 },
    'Combined Maths': { enabled: false, rate: 2500 },
    Physics: { enabled: true, rate: 2500 },
    Chemistry: { enabled: false, rate: 2500 },
  });

  const [editingTeacher, setEditingTeacher] = useState(null);
  const [editRates, setEditRates] = useState({});

  const [sessionForm, setSessionForm] = useState({
    teacherId: '',
    batchId: '',
    subject: 'Physics',
    topic: '',
    sessionDate: now.toISOString().slice(0, 10),
    startTime: '08:30',
    endTime: '11:00',
    intervalMinutes: 15,
    hourlyRate: 2500,
    status: 'COMPLETED',
  });

  const [editingSession, setEditingSession] = useState(null);
  const [editingPayroll, setEditingPayroll] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [tRes, bRes, sRes, pRes, sheetRes] = await Promise.all([
        apiGet('/api/teachers'),
        apiGet('/api/admin/batches'),
        apiGet(`/api/teachers/sessions?year=${year}&month=${month}${filterTeacherId ? `&teacherId=${filterTeacherId}` : ''}`),
        apiGet(`/api/teachers/salary-summary?year=${year}&month=${month}`),
        apiGet(`/api/teachers/payment-sheet?year=${year}&month=${month}`),
      ]);
      setTeachers(tRes.teachers || []);
      setBatches(bRes.batches || []);
      setSessionsData(sRes);
      setSalaryData(pRes);
      setPaymentSheet(sheetRes.sheet || null);

      if (!sessionForm.teacherId && tRes.teachers?.length > 0) {
        const firstT = tRes.teachers[0];
        const firstSub = firstT.teacherSubjects?.[0];
        setSessionForm((f) => ({
          ...f,
          teacherId: firstT.id,
          subject: firstSub?.subject || 'Physics',
          hourlyRate: firstSub?.hourlyRate || 2500,
        }));
      }
      if (!sessionForm.batchId && bRes.batches?.length > 0) {
        setSessionForm((f) => ({ ...f, batchId: bRes.batches[0].id }));
      }
    } catch (err) {
      setError(err.message);
    }
  }, [year, month, filterTeacherId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRegisterTeacher = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const selectedSubjects = Object.entries(subjectRates)
      .filter(([, cfg]) => cfg.enabled)
      .map(([subject, cfg]) => ({ subject, hourlyRate: Number(cfg.rate) }));
    if (selectedSubjects.length === 0) {
      setError('Please select at least one subject with an hourly rate.');
      return;
    }
    try {
      await apiPost('/api/teachers', { ...teacherForm, subjects: selectedSubjects });
      setNotice(`Teacher ${teacherForm.fullName} registered successfully.`);
      setTeacherForm({ identifier: '', fullName: '', email: '', phone: '', password: 'Teacher@12345' });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const openEditTeacherRates = (teacher) => {
    const map = {};
    for (const sub of SUBJECT_OPTIONS) {
      const found = teacher.teacherSubjects?.find((s) => s.subject === sub);
      map[sub] = { enabled: Boolean(found), rate: found?.hourlyRate || 2500 };
    }
    setEditRates(map);
    setEditingTeacher(teacher);
  };

  const saveTeacherRates = async (e) => {
    e.preventDefault();
    const subjects = Object.entries(editRates)
      .filter(([, cfg]) => cfg.enabled)
      .map(([subject, cfg]) => ({ subject, hourlyRate: Number(cfg.rate) }));
    if (subjects.length === 0) {
      setError('Teacher must have at least one subject.');
      return;
    }
    await apiPut(`/api/teachers/${editingTeacher.id}/subjects`, { subjects });
    setNotice(`Updated hourly rates for ${editingTeacher.fullName}.`);
    setEditingTeacher(null);
    loadAll();
  };

  const handleLogSession = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiPost('/api/teachers/sessions', {
        ...sessionForm,
        intervalMinutes: Number(sessionForm.intervalMinutes || 0),
        hourlyRate: Number(sessionForm.hourlyRate),
      });
      setNotice('Class session logged (net duration after interval calculated).');
      setSessionForm((f) => ({ ...f, topic: '' }));
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const saveSessionEdit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiPut(`/api/teachers/sessions/${editingSession.id}`, {
        sessionDate: editingSession.sessionDate,
        startTime: editingSession.startTime,
        endTime: editingSession.endTime,
        intervalMinutes: Number(editingSession.intervalMinutes || 0),
        hourlyRate: Number(editingSession.hourlyRate),
        totalAmount: editingSession.overrideTotal !== '' ? Number(editingSession.overrideTotal) : undefined,
        status: editingSession.status,
        topic: editingSession.topic,
      });
      setNotice('Session schedule, interval, and payment updated.');
      setEditingSession(null);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const openPayrollConfig = (row) => {
    setEditingPayroll({
      teacherId: row.teacherId,
      fullName: row.fullName,
      baseAmount: row.baseAmount,
      bonusAmount: row.bonusAmount || 0,
      deductionAmount: row.deductionAmount || 0,
      totalOverride: '',
      paymentMethod: row.paymentMethod || 'Bank Transfer',
      referenceNo: row.referenceNo || '',
      notes: row.notes || '',
      status: row.paymentStatus || 'PENDING',
    });
  };

  const savePayrollConfig = async (targetStatus) => {
    setError('');
    try {
      await apiPost('/api/teachers/salary-summary/pay', {
        teacherId: editingPayroll.teacherId,
        year,
        month,
        bonusAmount: Number(editingPayroll.bonusAmount || 0),
        deductionAmount: Number(editingPayroll.deductionAmount || 0),
        totalAmountOverride: editingPayroll.totalOverride !== '' ? Number(editingPayroll.totalOverride) : undefined,
        paymentMethod: editingPayroll.paymentMethod,
        referenceNo: editingPayroll.referenceNo,
        notes: editingPayroll.notes,
        status: targetStatus,
      });
      setNotice(`Saved monthly payroll for ${editingPayroll.fullName} (${targetStatus}).`);
      setEditingPayroll(null);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  // ── Excel-Editable Two-Table Payment Sheet Helpers ─────────────────────────
  const updateSheetCell = (tableKey, rowIdx, field, value, batchYear = null) => {
    if (!isSuperAdmin || !paymentSheet) return;
    const rows = [...(paymentSheet[tableKey] || [])];
    const row = { ...rows[rowIdx] };

    if (batchYear) {
      const batchesCopy = { ...(row.batches || {}) };
      batchesCopy[batchYear] = Number(value) || 0;
      row.batches = batchesCopy;
      row.totalHours = Math.round(Object.values(batchesCopy).reduce((s, v) => s + Number(v || 0), 0) * 100) / 100;
      if (Number(row.hourlyRate) > 0) {
        row.amount = Math.round(row.totalHours * Number(row.hourlyRate) * 100) / 100;
      }
    } else if (field === 'hourlyRate') {
      row.hourlyRate = Number(value) || 0;
      row.amount = Math.round(Number(row.totalHours || 0) * row.hourlyRate * 100) / 100;
    } else if (field === 'totalHours' || field === 'amount') {
      row[field] = Number(value) || 0;
    } else {
      row[field] = value;
    }

    rows[rowIdx] = row;
    setPaymentSheet({ ...paymentSheet, [tableKey]: rows });
  };

  const addSheetRow = (tableKey) => {
    if (!paymentSheet) return;
    const next = [...(paymentSheet[tableKey] || []), buildEmptyRow(paymentSheet.batchYears || [])];
    setPaymentSheet({ ...paymentSheet, [tableKey]: next });
  };

  const removeSheetRow = (tableKey, idx) => {
    if (!paymentSheet) return;
    const next = (paymentSheet[tableKey] || []).filter((_, i) => i !== idx);
    setPaymentSheet({ ...paymentSheet, [tableKey]: next });
  };

  const savePaymentSheet = async () => {
    setError('');
    setNotice('');
    try {
      await apiPut('/api/teachers/payment-sheet', { year, month, sheet: paymentSheet });
      setNotice('Official 2-table Monthly Payment Sheet saved to PostgreSQL!');
    } catch (err) {
      setError(err.message);
    }
  };

  const downloadSheetCsv = (which = 'both') => {
    if (!paymentSheet) return;
    const batchCols = paymentSheet.batchYears || [];
    const monthName = new Date(year, month - 1, 1).toLocaleString('en-US', { month: 'long' });
    const header = [
      'Teacher Name',
      'Subject',
      ...batchCols.map((b) => `${b} batch`),
      'Total (hour/days)',
      '1 hour payment (Rs.)',
      'Amount (Rs.)',
      'Certified by (Principal)',
      'Approved by',
      'Received by',
    ];

    const formatTable = (title, rows) => {
      const lines = [[title], header];
      let totalAmt = 0;
      for (const r of rows) {
        totalAmt += Number(r.amount || 0);
        lines.push([
          r.teacherName,
          r.subject,
          ...batchCols.map((b) => r.batches?.[b] || 0),
          r.totalHours || 0,
          r.hourlyRate || 0,
          r.amount || 0,
          r.certifiedBy || '',
          r.approvedBy || '',
          r.receivedBy || '',
        ]);
      }
      lines.push(['TOTAL', '', ...batchCols.map(() => ''), '', '', totalAmt.toFixed(2)]);
      return lines;
    };

    let csvRows = [[`Hambantota Zahira College A/L Science Stream - Private Teacher's Monthly Payment Details (${monthName} - ${year})`], []];
    if (which === 'table1' || which === 'both') {
      csvRows = csvRows.concat(formatTable('Table 1: Full Monthly Payment Details', paymentSheet.table1Rows || []));
      csvRows.push(['Total Science Union Contribution (Rs.)', paymentSheet.unionContribution || 0]);
      csvRows.push([]);
    }
    if (which === 'both' && paymentSheet.note) {
      csvRows.push([paymentSheet.note]);
      csvRows.push([]);
    }
    if (which === 'table2' || which === 'both') {
      csvRows = csvRows.concat(formatTable('Table 2: School-Approved / Net Monthly Payment Details', paymentSheet.table2Rows || []));
    }

    const csvText = csvRows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AIMSS-Z-Teacher-Payment-${year}-${String(month).padStart(2, '0')}-${which}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedTeacherObj = teachers.find((t) => t.id === sessionForm.teacherId);
  const teacherSubjectChoices = selectedTeacherObj?.teacherSubjects?.map((s) => s.subject) || SUBJECT_OPTIONS;
  const monthLabel = new Date(year, month - 1, 1).toLocaleString('en-US', { month: 'long' });

  const renderOfficialTable = (tableKey, heading, showUnionContribution) => {
    if (!paymentSheet) return null;
    const rows = paymentSheet[tableKey] || [];
    const batchCols = paymentSheet.batchYears || [];
    const totalAmount = rows.reduce((s, r) => s + Number(r.amount || 0), 0);

    return (
      <div className={styles.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <h3 style={{ marginBottom: 0 }}>{heading}</h3>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => downloadSheetCsv(tableKey === 'table1Rows' ? 'table1' : 'table2')} className={`${styles.btnSm} ${styles.btnSecondary}`}>
              Download CSV
            </button>
            {isSuperAdmin && (
              <button type="button" onClick={() => addSheetRow(tableKey)} className={styles.btnSm}>
                + Add Row
              </button>
            )}
          </div>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table} style={{ fontSize: '0.82rem' }}>
            <thead>
              <tr>
                <th rowSpan={2}>Teacher Name</th>
                <th rowSpan={2}>Subject</th>
                <th colSpan={batchCols.length} style={{ textAlign: 'center', borderBottom: '1px solid var(--border-color)' }}>
                  Duration (hour/days)
                </th>
                <th rowSpan={2}>Total (hr)</th>
                <th rowSpan={2}>1 hr Pay (Rs.)</th>
                <th rowSpan={2}>Amount (Rs.)</th>
                <th rowSpan={2}>Certified by (Principal)</th>
                <th rowSpan={2}>Approved by</th>
                <th rowSpan={2}>Received by</th>
                {isSuperAdmin && <th rowSpan={2}>Del</th>}
              </tr>
              <tr>
                {batchCols.map((yr) => (
                  <th key={yr} style={{ textAlign: 'center' }}>{yr} batch</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => (
                <tr key={r.id || idx}>
                  <td>
                    <input
                      className={styles.input}
                      style={{ padding: '0.3rem 0.45rem', minWidth: 135 }}
                      value={r.teacherName}
                      disabled={!isSuperAdmin}
                      onChange={(e) => updateSheetCell(tableKey, idx, 'teacherName', e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      className={styles.input}
                      style={{ padding: '0.3rem 0.45rem', minWidth: 105 }}
                      value={r.subject}
                      disabled={!isSuperAdmin}
                      onChange={(e) => updateSheetCell(tableKey, idx, 'subject', e.target.value)}
                    />
                  </td>
                  {batchCols.map((yr) => (
                    <td key={yr}>
                      <input
                        className={styles.input}
                        type="number"
                        step="0.25"
                        style={{ padding: '0.3rem 0.4rem', width: 65, textAlign: 'center' }}
                        value={r.batches?.[yr] ?? 0}
                        disabled={!isSuperAdmin}
                        onChange={(e) => updateSheetCell(tableKey, idx, 'batches', e.target.value, yr)}
                      />
                    </td>
                  ))}
                  <td>
                    <input
                      className={styles.input}
                      type="number"
                      step="0.25"
                      style={{ padding: '0.3rem 0.4rem', width: 70, fontWeight: 700 }}
                      value={r.totalHours}
                      disabled={!isSuperAdmin}
                      onChange={(e) => updateSheetCell(tableKey, idx, 'totalHours', e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      className={styles.input}
                      type="number"
                      step="50"
                      style={{ padding: '0.3rem 0.4rem', width: 85 }}
                      value={r.hourlyRate}
                      disabled={!isSuperAdmin}
                      onChange={(e) => updateSheetCell(tableKey, idx, 'hourlyRate', e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      className={styles.input}
                      type="number"
                      step="50"
                      style={{ padding: '0.3rem 0.4rem', width: 95, fontWeight: 700 }}
                      value={r.amount}
                      disabled={!isSuperAdmin}
                      onChange={(e) => updateSheetCell(tableKey, idx, 'amount', e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      className={styles.input}
                      style={{ padding: '0.3rem 0.4rem', width: 95 }}
                      value={r.certifiedBy || ''}
                      disabled={!isSuperAdmin}
                      onChange={(e) => updateSheetCell(tableKey, idx, 'certifiedBy', e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      className={styles.input}
                      style={{ padding: '0.3rem 0.4rem', width: 95 }}
                      value={r.approvedBy || ''}
                      disabled={!isSuperAdmin}
                      onChange={(e) => updateSheetCell(tableKey, idx, 'approvedBy', e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      className={styles.input}
                      style={{ padding: '0.3rem 0.4rem', width: 95 }}
                      value={r.receivedBy || ''}
                      disabled={!isSuperAdmin}
                      onChange={(e) => updateSheetCell(tableKey, idx, 'receivedBy', e.target.value)}
                    />
                  </td>
                  {isSuperAdmin && (
                    <td>
                      <button type="button" onClick={() => removeSheetRow(tableKey, idx)} className={`${styles.btnSm} ${styles.btnDanger}`}>
                        ×
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              <tr style={{ background: 'var(--surface-elevated)', fontWeight: 800 }}>
                <td colSpan={2 + batchCols.length + 2} style={{ textAlign: 'right' }}>TOTAL</td>
                <td>Rs. {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                {showUnionContribution ? (
                  <>
                    <td style={{ fontSize: '0.78rem' }}>Total Science Union Contribution</td>
                    <td colSpan={isSuperAdmin ? 3 : 2}>
                      <input
                        className={styles.input}
                        type="number"
                        style={{ padding: '0.3rem 0.5rem', width: 120, fontWeight: 700 }}
                        value={paymentSheet.unionContribution || 0}
                        disabled={!isSuperAdmin}
                        onChange={(e) => setPaymentSheet({ ...paymentSheet, unionContribution: Number(e.target.value) || 0 })}
                      />
                    </td>
                  </>
                ) : (
                  <td colSpan={isSuperAdmin ? 4 : 3} />
                )}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  if (!isAdmin) {
    return <div className="container section">Redirecting to Class Schedule...</div>;
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 style={{ marginBottom: '0.2rem' }}>Teachers &amp; Monthly Salary</h1>
          <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>
            2-table Excel-editable Monthly Payment Sheet, CSV/PDF download, payroll &amp; hourly rates (Admin Only)
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button onClick={() => setTab('sheet')} className={`btn ${tab === 'sheet' ? 'btn-primary' : 'btn-secondary'}`}>
            2-Table Payment Sheet
          </button>
          <button onClick={() => setTab('salary')} className={`btn ${tab === 'salary' ? 'btn-primary' : 'btn-secondary'}`}>
            Monthly Payroll
          </button>
          <button onClick={() => setTab('teachers')} className={`btn ${tab === 'teachers' ? 'btn-primary' : 'btn-secondary'}`}>
            Teachers &amp; Rates
          </button>
          <Link href="/admin/schedule" className="btn btn-secondary">
            📅 Class Schedule →
          </Link>
        </div>
      </div>

      {notice && (
        <div className={styles.card} style={{ background: '#dcfce7', color: '#166534', padding: '0.85rem 1.2rem' }}>
          <strong>{notice}</strong>
        </div>
      )}
      {error && (
        <div className={styles.card} style={{ background: '#fee2e2', color: '#991b1b', padding: '0.85rem 1.2rem' }}>
          <strong>{error}</strong>
        </div>
      )}

      {/* Monthly Filter Bar */}
      <div className={styles.card} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div className={styles.field} style={{ marginBottom: 0 }}>
          <label>Year</label>
          <input className={styles.input} type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} style={{ width: '110px' }} />
        </div>
        <div className={styles.field} style={{ marginBottom: 0 }}>
          <label>Month</label>
          <select className={styles.select} value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {new Date(2026, m - 1, 1).toLocaleString('en-US', { month: 'long' })} ({m})
              </option>
            ))}
          </select>
        </div>
        {isAdmin && tab === 'schedule' && (
          <div className={styles.field} style={{ marginBottom: 0 }}>
            <label>Filter by Teacher</label>
            <select className={styles.select} value={filterTeacherId} onChange={(e) => setFilterTeacherId(e.target.value)}>
              <option value="">All Teachers</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>{t.fullName}</option>
              ))}
            </select>
          </div>
        )}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '1.5rem' }}>
          <div>
            <div style={{ fontSize: '0.78rem', opacity: 0.75 }}>Monthly Net Hours</div>
            <strong style={{ fontSize: '1.25rem', color: 'var(--primary-color)' }}>
              {tab === 'salary' ? salaryData.grandTotalHours : sessionsData.summary.totalHours} hrs
            </strong>
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', opacity: 0.75 }}>Monthly Total Pay</div>
            <strong style={{ fontSize: '1.25rem', color: 'var(--secondary-color)' }}>
              Rs. {(tab === 'salary' ? salaryData.grandTotalSalary : sessionsData.summary.totalAmount).toLocaleString()}
            </strong>
          </div>
        </div>
      </div>

      {/* TAB 1: CLASS SCHEDULE WITH INTERVAL & NET DURATION */}
      {tab === 'schedule' && (
        <>
          <div className={styles.card}>
            <h3>Log Teacher Class Session (with Interval / Break Deduction)</h3>
            <form onSubmit={handleLogSession} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
              {isAdmin && (
                <div className={styles.field}>
                  <label>Teacher</label>
                  <select
                    className={styles.select}
                    value={sessionForm.teacherId}
                    onChange={(e) => {
                      const t = teachers.find((x) => x.id === e.target.value);
                      const firstSub = t?.teacherSubjects?.[0];
                      setSessionForm({
                        ...sessionForm,
                        teacherId: e.target.value,
                        subject: firstSub?.subject || 'Physics',
                        hourlyRate: firstSub?.hourlyRate || 2500,
                      });
                    }}
                    required
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>{t.fullName} ({t.identifier})</option>
                    ))}
                  </select>
                </div>
              )}

              <div className={styles.field}>
                <label>Subject</label>
                <select
                  className={styles.select}
                  value={sessionForm.subject}
                  onChange={(e) => {
                    const sub = e.target.value;
                    const rate = selectedTeacherObj?.teacherSubjects?.find((s) => s.subject === sub)?.hourlyRate;
                    setSessionForm({ ...sessionForm, subject: sub, hourlyRate: rate || sessionForm.hourlyRate });
                  }}
                  required
                >
                  {teacherSubjectChoices.map((sub) => (
                    <option key={sub} value={sub}>{sub}</option>
                  ))}
                </select>
              </div>

              <div className={styles.field}>
                <label>Batch</label>
                <select className={styles.select} value={sessionForm.batchId} onChange={(e) => setSessionForm({ ...sessionForm, batchId: e.target.value })}>
                  <option value="">-- Optional Batch --</option>
                  {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>

              <div className={styles.field}>
                <label>Doing Date</label>
                <input className={styles.input} type="date" value={sessionForm.sessionDate} onChange={(e) => setSessionForm({ ...sessionForm, sessionDate: e.target.value })} required />
              </div>

              <div className={styles.field}>
                <label>Period Start Time</label>
                <input className={styles.input} type="time" value={sessionForm.startTime} onChange={(e) => setSessionForm({ ...sessionForm, startTime: e.target.value })} required />
              </div>

              <div className={styles.field}>
                <label>Period End Time</label>
                <input className={styles.input} type="time" value={sessionForm.endTime} onChange={(e) => setSessionForm({ ...sessionForm, endTime: e.target.value })} required />
              </div>

              <div className={styles.field}>
                <label>Interval / Break (mins)</label>
                <input className={styles.input} type="number" min="0" max="180" step="5" value={sessionForm.intervalMinutes} onChange={(e) => setSessionForm({ ...sessionForm, intervalMinutes: e.target.value })} />
              </div>

              <div className={styles.field}>
                <label>Hourly Rate (LKR/hr)</label>
                <input className={styles.input} type="number" min="0" step="50" value={sessionForm.hourlyRate} onChange={(e) => setSessionForm({ ...sessionForm, hourlyRate: e.target.value })} disabled={!isAdmin} required />
              </div>

              <div className={styles.field}>
                <label>Topic / Notes</label>
                <input className={styles.input} value={sessionForm.topic} onChange={(e) => setSessionForm({ ...sessionForm, topic: e.target.value })} placeholder="e.g. Mechanics Unit 2" />
              </div>

              <div className={styles.field}>
                <label>Status</label>
                <select className={styles.select} value={sessionForm.status} onChange={(e) => setSessionForm({ ...sessionForm, status: e.target.value })}>
                  <option value="COMPLETED">Completed (Billable)</option>
                  <option value="SCHEDULED">Scheduled</option>
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '0.8rem' }}>
                <button type="submit" className="btn btn-primary">Save Session</button>
              </div>
            </form>
          </div>

          {editingSession && (
            <div className={styles.card} style={{ border: '2px solid var(--primary-color)' }}>
              <h3>Edit Session, Interval &amp; Payment ({editingSession.teacherName})</h3>
              <form onSubmit={saveSessionEdit} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
                <div className={styles.field}>
                  <label>Doing Date</label>
                  <input className={styles.input} type="date" value={editingSession.sessionDate} onChange={(e) => setEditingSession({ ...editingSession, sessionDate: e.target.value })} required />
                </div>
                <div className={styles.field}>
                  <label>Start Time</label>
                  <input className={styles.input} type="time" value={editingSession.startTime} onChange={(e) => setEditingSession({ ...editingSession, startTime: e.target.value })} required />
                </div>
                <div className={styles.field}>
                  <label>End Time</label>
                  <input className={styles.input} type="time" value={editingSession.endTime} onChange={(e) => setEditingSession({ ...editingSession, endTime: e.target.value })} required />
                </div>
                <div className={styles.field}>
                  <label>Interval (mins)</label>
                  <input className={styles.input} type="number" min="0" max="180" value={editingSession.intervalMinutes} onChange={(e) => setEditingSession({ ...editingSession, intervalMinutes: e.target.value })} />
                </div>
                <div className={styles.field}>
                  <label>Hourly Rate (LKR/hr)</label>
                  <input className={styles.input} type="number" min="0" step="50" value={editingSession.hourlyRate} onChange={(e) => setEditingSession({ ...editingSession, hourlyRate: e.target.value })} required />
                </div>
                <div className={styles.field}>
                  <label>Total Pay Override (Optional LKR)</label>
                  <input className={styles.input} type="number" min="0" placeholder="Leave blank for auto" value={editingSession.overrideTotal} onChange={(e) => setEditingSession({ ...editingSession, overrideTotal: e.target.value })} />
                </div>
                <div className={styles.field}>
                  <label>Status</label>
                  <select className={styles.select} value={editingSession.status} onChange={(e) => setEditingSession({ ...editingSession, status: e.target.value })}>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="SCHEDULED">SCHEDULED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end', marginBottom: '0.8rem' }}>
                  <button type="submit" className="btn btn-primary">Save Changes</button>
                  <button type="button" onClick={() => setEditingSession(null)} className="btn btn-secondary">Cancel</button>
                </div>
              </form>
            </div>
          )}

          <div className={styles.card}>
            <h3>Teacher Class Schedule Table ({sessionsData.sessions.length} sessions)</h3>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Doing Date</th>
                    <th>Teacher</th>
                    <th>Subject</th>
                    <th>Batch</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Interval</th>
                    <th>Net Duration</th>
                    <th>Rate (LKR/hr)</th>
                    <th>Pay (LKR)</th>
                    <th>Status</th>
                    {isAdmin && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {sessionsData.sessions.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 12 : 11} style={{ textAlign: 'center', opacity: 0.7 }}>
                        No sessions recorded for this month.
                      </td>
                    </tr>
                  ) : (
                    sessionsData.sessions.map((s) => (
                      <tr key={s.id}>
                        <td>{new Date(s.sessionDate).toISOString().slice(0, 10)}</td>
                        <td><strong>{s.teacher?.fullName}</strong></td>
                        <td>{s.subject}</td>
                        <td>{s.batch?.name || '-'}</td>
                        <td>{s.startTime}</td>
                        <td>{s.endTime}</td>
                        <td>{s.intervalMinutes || 0} mins</td>
                        <td><strong>{(s.durationMinutes / 60).toFixed(2)} hrs</strong> ({s.durationMinutes}m)</td>
                        <td>Rs. {s.hourlyRate.toLocaleString()}</td>
                        <td><strong>Rs. {s.totalAmount.toLocaleString()}</strong></td>
                        <td>
                          <span className={`${styles.badge} ${s.status === 'COMPLETED' ? styles.badgeSuccess : s.status === 'SCHEDULED' ? styles.badgeInfo : styles.badgeDanger}`}>
                            {s.status}
                          </span>
                        </td>
                        {isAdmin && (
                          <td style={{ display: 'flex', gap: '0.35rem' }}>
                            <button
                              onClick={() =>
                                setEditingSession({
                                  id: s.id,
                                  teacherName: s.teacher?.fullName,
                                  sessionDate: new Date(s.sessionDate).toISOString().slice(0, 10),
                                  startTime: s.startTime,
                                  endTime: s.endTime,
                                  intervalMinutes: s.intervalMinutes || 0,
                                  hourlyRate: s.hourlyRate,
                                  overrideTotal: '',
                                  status: s.status,
                                  topic: s.topic || '',
                                })
                              }
                              className={styles.btnSm}
                            >
                              Edit
                            </button>
                            <button onClick={() => apiDelete(`/api/teachers/sessions/${s.id}`).then(loadAll)} className={`${styles.btnSm} ${styles.btnDanger}`}>
                              Delete
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 2: TWO EXCEL-EDITABLE MONTHLY PAYMENT TABLES */}
      {tab === 'sheet' && paymentSheet && (
        <>
          <div className={styles.card} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <img src="/images/aims.jpg" alt="AIMSS@Z" style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover' }} />
              <div>
                <h2 style={{ marginBottom: '0.15rem', fontSize: '1.15rem' }}>
                  Hambantota Zahira College A/L Science Stream
                </h2>
                <div style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                  Private Teacher&apos;s Monthly Payment Details ({monthLabel} - {year})
                </div>
              </div>
              <img src="/images/zahira.jpg" alt="Zahira College" style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover' }} />
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await apiGet(`/api/teachers/payment-sheet?year=${year}&month=${month}&refresh=1`);
                    if (res?.sheet) setPaymentSheet(res.sheet);
                    setNotice('Payment sheet synced with latest Class Schedule sessions!');
                  } catch (err) {
                    setError(err.message);
                  }
                }}
                className="btn btn-secondary"
              >
                🔄 Sync from Schedule
              </button>
              <button type="button" onClick={() => downloadSheetCsv('both')} className="btn btn-secondary">
                Download Full Excel (CSV)
              </button>
              <button type="button" onClick={() => window.print()} className="btn btn-secondary">
                Print / Save PDF
              </button>
              {isSuperAdmin && (
                <button type="button" onClick={savePaymentSheet} className="btn btn-primary">
                  Save Sheet Changes
                </button>
              )}
            </div>
          </div>

          {renderOfficialTable('table1Rows', 'Table 1: Full Monthly Payment Summary (All Contributions)', true)}

          <div className={styles.card}>
            <div className={styles.field} style={{ marginBottom: 0 }}>
              <label>Payment Sheet Note / Remarks (Printed between Table 1 &amp; Table 2)</label>
              <input
                className={styles.input}
                value={paymentSheet.note || ''}
                disabled={!isSuperAdmin}
                onChange={(e) => setPaymentSheet({ ...paymentSheet, note: e.target.value })}
                placeholder="*e.g. Science Union contribution / balance notes..."
              />
            </div>
          </div>

          {renderOfficialTable('table2Rows', 'Table 2: School-Approved / Net Monthly Payment Summary', false)}
        </>
      )}

      {/* TAB 3: MONTHLY SALARY PAYROLL */}
      {tab === 'salary' && (
        <>
          {editingPayroll && (
            <div className={styles.card} style={{ border: '2px solid var(--primary-color)' }}>
              <h3>Configure Monthly Payment — {editingPayroll.fullName} ({year}-{String(month).padStart(2, '0')})</h3>
              <p style={{ fontSize: '0.88rem', opacity: 0.8, marginBottom: '0.75rem' }}>
                Base Hourly Pay: <strong>Rs. {editingPayroll.baseAmount.toLocaleString()}</strong> •
                Computed Net: <strong>Rs. {Math.max(0, editingPayroll.baseAmount + Number(editingPayroll.bonusAmount || 0) - Number(editingPayroll.deductionAmount || 0)).toLocaleString()}</strong>
              </p>
              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label>Bonus / Allowance (+ LKR)</label>
                  <input className={styles.input} type="number" min="0" value={editingPayroll.bonusAmount} onChange={(e) => setEditingPayroll({ ...editingPayroll, bonusAmount: e.target.value })} />
                </div>
                <div className={styles.field}>
                  <label>Deduction / Advance (- LKR)</label>
                  <input className={styles.input} type="number" min="0" value={editingPayroll.deductionAmount} onChange={(e) => setEditingPayroll({ ...editingPayroll, deductionAmount: e.target.value })} />
                </div>
                <div className={styles.field}>
                  <label>Final Total Override (Optional LKR)</label>
                  <input className={styles.input} type="number" min="0" placeholder="Leave blank for Base + Bonus - Deduction" value={editingPayroll.totalOverride} onChange={(e) => setEditingPayroll({ ...editingPayroll, totalOverride: e.target.value })} />
                </div>
                <div className={styles.field}>
                  <label>Payment Method</label>
                  <select className={styles.select} value={editingPayroll.paymentMethod} onChange={(e) => setEditingPayroll({ ...editingPayroll, paymentMethod: e.target.value })}>
                    {PAYMENT_METHODS.map((pm) => <option key={pm} value={pm}>{pm}</option>)}
                  </select>
                </div>
                <div className={styles.field}>
                  <label>Reference / Slip No</label>
                  <input className={styles.input} value={editingPayroll.referenceNo} onChange={(e) => setEditingPayroll({ ...editingPayroll, referenceNo: e.target.value })} placeholder="e.g. SLIP-2026-1201" />
                </div>
                <div className={styles.field}>
                  <label>Notes</label>
                  <input className={styles.input} value={editingPayroll.notes} onChange={(e) => setEditingPayroll({ ...editingPayroll, notes: e.target.value })} placeholder="Optional payroll note" />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                <button type="button" onClick={() => savePayrollConfig('PAID')} className="btn btn-primary">Save &amp; Mark PAID</button>
                <button type="button" onClick={() => savePayrollConfig('PENDING')} className="btn btn-secondary">Save Adjustments (Pending)</button>
                <button type="button" onClick={() => setEditingPayroll(null)} className={styles.btnSm}>Cancel</button>
              </div>
            </div>
          )}

          <div className={styles.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3>Monthly Salary Payroll ({year}-{String(month).padStart(2, '0')})</h3>
              <button onClick={() => window.print()} className="btn btn-primary" style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}>
                Print Payroll Report
              </button>
            </div>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Teacher</th>
                    <th>Subjects &amp; Hourly Rates</th>
                    <th>Hours</th>
                    <th>Base Pay</th>
                    <th>Bonus</th>
                    <th>Deduction</th>
                    <th>Net Total (LKR)</th>
                    <th>Status</th>
                    {isAdmin && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {salaryData.summary.map((row) => (
                    <tr key={row.teacherId}>
                      <td>
                        <strong>{row.fullName}</strong>
                        <div style={{ fontSize: '0.75rem', opacity: 0.75 }}>{row.identifier}</div>
                      </td>
                      <td>
                        {row.subjects.map((sub) => (
                          <span key={sub.subject} className={`${styles.badge} ${styles.badgeInfo}`} style={{ marginRight: '0.3rem', marginBottom: '0.2rem' }}>
                            {sub.subject}: Rs.{sub.hourlyRate}/hr
                          </span>
                        ))}
                      </td>
                      <td><strong>{row.totalHours} hrs</strong> ({row.sessionCount})</td>
                      <td>Rs. {row.baseAmount.toLocaleString()}</td>
                      <td>+Rs. {row.bonusAmount.toLocaleString()}</td>
                      <td>-Rs. {row.deductionAmount.toLocaleString()}</td>
                      <td><strong>Rs. {row.totalSalary.toLocaleString()}</strong></td>
                      <td>
                        <span className={`${styles.badge} ${row.paymentStatus === 'PAID' ? styles.badgeSuccess : styles.badgeWarn}`}>
                          {row.paymentStatus}
                        </span>
                        {row.referenceNo && <div style={{ fontSize: '0.75rem', opacity: 0.75 }}>{row.paymentMethod} • {row.referenceNo}</div>}
                      </td>
                      {isAdmin && (
                        <td>
                          <button onClick={() => openPayrollConfig(row)} className={styles.btnSm}>
                            Configure / Pay
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 4: TEACHER REGISTRATION & EDIT HOURLY RATES */}
      {tab === 'teachers' && isAdmin && (
        <>
          {editingTeacher && (
            <div className={styles.card} style={{ border: '2px solid var(--primary-color)' }}>
              <h3>Edit Subjects &amp; Hourly Rates — {editingTeacher.fullName}</h3>
              <form onSubmit={saveTeacherRates} style={{ marginTop: '0.75rem' }}>
                <div className={styles.formGrid}>
                  {SUBJECT_OPTIONS.map((sub) => (
                    <div key={sub} style={{ padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(editRates[sub]?.enabled)}
                          onChange={(e) => setEditRates((prev) => ({ ...prev, [sub]: { ...prev[sub], enabled: e.target.checked } }))}
                        />
                        {sub}
                      </label>
                      {editRates[sub]?.enabled && (
                        <input
                          className={styles.input}
                          type="number"
                          min="100"
                          step="50"
                          value={editRates[sub]?.rate || 2500}
                          onChange={(e) => setEditRates((prev) => ({ ...prev, [sub]: { ...prev[sub], rate: Number(e.target.value) } }))}
                        />
                      )}
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                  <button type="submit" className="btn btn-primary">Save Hourly Rates</button>
                  <button type="button" onClick={() => setEditingTeacher(null)} className="btn btn-secondary">Cancel</button>
                </div>
              </form>
            </div>
          )}

          <div className={styles.card}>
            <h3>Register Teacher (Multi-Subject Hourly Rates)</h3>
            <form onSubmit={handleRegisterTeacher} style={{ marginTop: '0.75rem' }}>
              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label>Teacher ID</label>
                  <input className={styles.input} value={teacherForm.identifier} onChange={(e) => setTeacherForm({ ...teacherForm, identifier: e.target.value })} placeholder="TEACHER-02" required />
                </div>
                <div className={styles.field}>
                  <label>Full Name</label>
                  <input className={styles.input} value={teacherForm.fullName} onChange={(e) => setTeacherForm({ ...teacherForm, fullName: e.target.value })} placeholder="Mr. A.B.C. Perera" required />
                </div>
                <div className={styles.field}>
                  <label>Email</label>
                  <input className={styles.input} type="email" value={teacherForm.email} onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })} placeholder="teacher@zahirascienceunion.org" />
                </div>
                <div className={styles.field}>
                  <label>Phone</label>
                  <input className={styles.input} value={teacherForm.phone} onChange={(e) => setTeacherForm({ ...teacherForm, phone: e.target.value })} placeholder="0771234567" />
                </div>
                <div className={styles.field}>
                  <label>Initial Password</label>
                  <input className={styles.input} value={teacherForm.password} onChange={(e) => setTeacherForm({ ...teacherForm, password: e.target.value })} required />
                </div>
              </div>

              <div style={{ margin: '1rem 0' }}>
                <label style={{ fontWeight: 700, display: 'block', marginBottom: '0.5rem' }}>
                  Assigned Subjects &amp; Hourly Rate (LKR/hr) — Select one or more:
                </label>
                <div className={styles.formGrid}>
                  {SUBJECT_OPTIONS.map((sub) => (
                    <div key={sub} style={{ padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                        <input
                          type="checkbox"
                          checked={subjectRates[sub].enabled}
                          onChange={(e) => setSubjectRates((prev) => ({ ...prev, [sub]: { ...prev[sub], enabled: e.target.checked } }))}
                        />
                        {sub}
                      </label>
                      {subjectRates[sub].enabled && (
                        <input
                          className={styles.input}
                          type="number"
                          min="100"
                          step="50"
                          value={subjectRates[sub].rate}
                          onChange={(e) => setSubjectRates((prev) => ({ ...prev, [sub]: { ...prev[sub], rate: Number(e.target.value) } }))}
                          placeholder="Hourly Rate (LKR)"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <button type="submit" className="btn btn-primary">Register Teacher</button>
            </form>
          </div>

          <div className={styles.card}>
            <h3>Registered Teachers ({teachers.length})</h3>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Subjects &amp; Hourly Rates</th>
                    <th>Sessions</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {teachers.map((t) => (
                    <tr key={t.id}>
                      <td><strong>{t.identifier}</strong></td>
                      <td>{t.fullName}</td>
                      <td>{t.phone || '-'}</td>
                      <td>
                        {t.teacherSubjects?.map((s) => (
                          <span key={s.id} className={`${styles.badge} ${styles.badgeInfo}`} style={{ marginRight: '0.3rem' }}>
                            {s.subject} (Rs.{s.hourlyRate}/hr)
                          </span>
                        ))}
                      </td>
                      <td>{t._count?.teacherSessions || 0}</td>
                      <td style={{ display: 'flex', gap: '0.4rem' }}>
                        <button onClick={() => openEditTeacherRates(t)} className={styles.btnSm}>Edit Rates</button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete teacher ${t.fullName}?`)) {
                              apiDelete(`/api/teachers/${t.id}`).then(loadAll);
                            }
                          }}
                          className={`${styles.btnSm} ${styles.btnDanger}`}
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
        </>
      )}
    </div>
  );
}
