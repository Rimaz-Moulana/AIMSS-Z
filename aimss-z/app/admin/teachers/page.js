"use client";
import { useEffect, useState, useCallback } from 'react';
import { apiGet, apiPost, apiPut, apiPatch, apiDelete } from '@/utils/api';
import { useAuth } from '@/app/context/AuthContext';
import styles from '../../lms.module.css';

const SUBJECT_OPTIONS = ['Biology', 'Combined Maths', 'Physics', 'Chemistry'];
const PAYMENT_METHODS = ['Bank Transfer', 'Cash', 'Cheque'];

export default function AdminTeachersPage() {
  const { user } = useAuth();
  const isAdmin = user && ['SUPER_ADMIN', 'ADMIN'].includes(user.role);

  const now = new Date();
  const [tab, setTab] = useState('schedule'); // 'schedule' | 'salary' | 'teachers'
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [filterTeacherId, setFilterTeacherId] = useState('');

  const [teachers, setTeachers] = useState([]);
  const [batches, setBatches] = useState([]);
  const [sessionsData, setSessionsData] = useState({ sessions: [], summary: { totalHours: 0, totalAmount: 0 } });
  const [salaryData, setSalaryData] = useState({ summary: [], grandTotalSalary: 0, grandTotalHours: 0 });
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

  // Edit existing teacher's subjects & hourly rates
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [editRates, setEditRates] = useState({});

  // Session log form (with configurable hourlyRate override)
  const [sessionForm, setSessionForm] = useState({
    teacherId: '',
    batchId: '',
    subject: 'Physics',
    topic: '',
    sessionDate: now.toISOString().slice(0, 10),
    startTime: '08:30',
    endTime: '10:30',
    hourlyRate: 2500,
    status: 'COMPLETED',
  });

  // Edit existing session
  const [editingSession, setEditingSession] = useState(null);

  // Configure monthly payroll modal/panel
  const [editingPayroll, setEditingPayroll] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [tRes, bRes, sRes, pRes] = await Promise.all([
        apiGet('/api/teachers'),
        apiGet('/api/admin/batches'),
        apiGet(`/api/teachers/sessions?year=${year}&month=${month}${filterTeacherId ? `&teacherId=${filterTeacherId}` : ''}`),
        apiGet(`/api/teachers/salary-summary?year=${year}&month=${month}`),
      ]);
      setTeachers(tRes.teachers || []);
      setBatches(bRes.batches || []);
      setSessionsData(sRes);
      setSalaryData(pRes);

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
        hourlyRate: Number(sessionForm.hourlyRate),
      });
      setNotice('Class session logged and hourly pay calculated.');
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
        hourlyRate: Number(editingSession.hourlyRate),
        totalAmount: editingSession.overrideTotal !== '' ? Number(editingSession.overrideTotal) : undefined,
        status: editingSession.status,
        topic: editingSession.topic,
      });
      setNotice('Session payment and schedule updated.');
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
        totalAmountOverride:
          editingPayroll.totalOverride !== '' ? Number(editingPayroll.totalOverride) : undefined,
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

  const selectedTeacherObj = teachers.find((t) => t.id === sessionForm.teacherId);
  const teacherSubjectChoices = selectedTeacherObj?.teacherSubjects?.map((s) => s.subject) || SUBJECT_OPTIONS;

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 style={{ marginBottom: '0.2rem' }}>Teachers, Class Schedule &amp; Monthly Salary</h1>
          <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>
            Configurable per-teacher hourly rates, session pay overrides, bonuses, deductions &amp; payroll
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => setTab('schedule')}
            className={`btn ${tab === 'schedule' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.5rem 1rem', fontSize: '0.88rem' }}
          >
            Class Schedule
          </button>
          <button
            onClick={() => setTab('salary')}
            className={`btn ${tab === 'salary' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.5rem 1rem', fontSize: '0.88rem' }}
          >
            Monthly Salary
          </button>
          {isAdmin && (
            <button
              onClick={() => setTab('teachers')}
              className={`btn ${tab === 'teachers' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '0.5rem 1rem', fontSize: '0.88rem' }}
            >
              Teachers &amp; Rates
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className={styles.card} style={{ background: '#dcfce7', color: '#166534', padding: '0.85rem 1.2rem' }}>
          {notice}
        </div>
      )}
      {error && (
        <div className={styles.card} style={{ background: '#fee2e2', color: '#991b1b', padding: '0.85rem 1.2rem' }}>
          {error}
        </div>
      )}

      {/* Monthly Filter Bar */}
      <div className={styles.card} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div className={styles.field} style={{ marginBottom: 0 }}>
          <label>Year</label>
          <input
            className={styles.input}
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            style={{ width: '110px' }}
          />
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
            <div style={{ fontSize: '0.78rem', opacity: 0.75 }}>Monthly Total Hours</div>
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

      {/* TAB 1: CLASS SCHEDULE & TUITION LOG */}
      {tab === 'schedule' && (
        <>
          <div className={styles.card}>
            <h3>Log Teacher Class Session</h3>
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
                    setSessionForm({
                      ...sessionForm,
                      subject: sub,
                      hourlyRate: rate || sessionForm.hourlyRate,
                    });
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
                <select
                  className={styles.select}
                  value={sessionForm.batchId}
                  onChange={(e) => setSessionForm({ ...sessionForm, batchId: e.target.value })}
                >
                  <option value="">-- Optional Batch --</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>

              <div className={styles.field}>
                <label>Doing Date</label>
                <input
                  className={styles.input}
                  type="date"
                  value={sessionForm.sessionDate}
                  onChange={(e) => setSessionForm({ ...sessionForm, sessionDate: e.target.value })}
                  required
                />
              </div>

              <div className={styles.field}>
                <label>Period Start Time</label>
                <input
                  className={styles.input}
                  type="time"
                  value={sessionForm.startTime}
                  onChange={(e) => setSessionForm({ ...sessionForm, startTime: e.target.value })}
                  required
                />
              </div>

              <div className={styles.field}>
                <label>Period End Time</label>
                <input
                  className={styles.input}
                  type="time"
                  value={sessionForm.endTime}
                  onChange={(e) => setSessionForm({ ...sessionForm, endTime: e.target.value })}
                  required
                />
              </div>

              <div className={styles.field}>
                <label>Hourly Rate (LKR/hr)</label>
                <input
                  className={styles.input}
                  type="number"
                  min="0"
                  step="50"
                  value={sessionForm.hourlyRate}
                  onChange={(e) => setSessionForm({ ...sessionForm, hourlyRate: e.target.value })}
                  disabled={!isAdmin}
                  required
                />
              </div>

              <div className={styles.field}>
                <label>Topic / Notes</label>
                <input
                  className={styles.input}
                  value={sessionForm.topic}
                  onChange={(e) => setSessionForm({ ...sessionForm, topic: e.target.value })}
                  placeholder="e.g. Mechanics Unit 2"
                />
              </div>

              <div className={styles.field}>
                <label>Status</label>
                <select
                  className={styles.select}
                  value={sessionForm.status}
                  onChange={(e) => setSessionForm({ ...sessionForm, status: e.target.value })}
                >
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
              <h3>Edit Session &amp; Payment ({editingSession.teacherName})</h3>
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
                    <th>Duration</th>
                    <th>Rate (LKR/hr)</th>
                    <th>Pay (LKR)</th>
                    <th>Status</th>
                    {isAdmin && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {sessionsData.sessions.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 11 : 10} style={{ textAlign: 'center', opacity: 0.7 }}>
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
                        <td>{(s.durationMinutes / 60).toFixed(2)} hrs</td>
                        <td>Rs. {s.hourlyRate.toLocaleString()}</td>
                        <td><strong>Rs. {s.totalAmount.toLocaleString()}</strong></td>
                        <td>
                          <span
                            className={`${styles.badge} ${
                              s.status === 'COMPLETED'
                                ? styles.badgeSuccess
                                : s.status === 'SCHEDULED'
                                ? styles.badgeInfo
                                : styles.badgeDanger
                            }`}
                          >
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
                            <button
                              onClick={() => apiDelete(`/api/teachers/sessions/${s.id}`).then(loadAll)}
                              className={`${styles.btnSm} ${styles.btnDanger}`}
                            >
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

      {/* TAB 2: MONTHLY SALARY PAYROLL */}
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

      {/* TAB 3: TEACHER REGISTRATION & EDIT HOURLY RATES */}
      {tab === 'teachers' && isAdmin && (
        <>
          {editingTeacher && (
            <div className={styles.card} style={{ border: '2px solid var(--primary-color)' }}>
              <h3>Edit Subjects &amp; Hourly Rates — {editingTeacher.fullName}</h3>
              <form onSubmit={saveTeacherRates} style={{ marginTop: '0.75rem' }}>
                <div className={styles.formGrid}>
                  {SUBJECT_OPTIONS.map((sub) => (
                    <div key={sub} style={{ padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--gray-light)' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(editRates[sub]?.enabled)}
                          onChange={(e) =>
                            setEditRates((prev) => ({
                              ...prev,
                              [sub]: { ...prev[sub], enabled: e.target.checked },
                            }))
                          }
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
                          onChange={(e) =>
                            setEditRates((prev) => ({
                              ...prev,
                              [sub]: { ...prev[sub], rate: Number(e.target.value) },
                            }))
                          }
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
                    <div key={sub} style={{ padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--gray-light)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                        <input
                          type="checkbox"
                          checked={subjectRates[sub].enabled}
                          onChange={(e) =>
                            setSubjectRates((prev) => ({
                              ...prev,
                              [sub]: { ...prev[sub], enabled: e.target.checked },
                            }))
                          }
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
                          onChange={(e) =>
                            setSubjectRates((prev) => ({
                              ...prev,
                              [sub]: { ...prev[sub], rate: Number(e.target.value) },
                            }))
                          }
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
                        <button onClick={() => openEditTeacherRates(t)} className={styles.btnSm}>
                          Edit Rates
                        </button>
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
