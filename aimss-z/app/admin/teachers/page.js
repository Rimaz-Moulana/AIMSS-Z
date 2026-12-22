"use client";
import { useEffect, useState, useCallback } from 'react';
import { apiGet, apiPost, apiPatch, apiDelete } from '@/utils/api';
import { useAuth } from '@/app/context/AuthContext';
import styles from '../../lms.module.css';

const SUBJECT_OPTIONS = ['Biology', 'Combined Maths', 'Physics', 'Chemistry'];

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

  // Session form
  const [sessionForm, setSessionForm] = useState({
    teacherId: '',
    batchId: '',
    subject: 'Physics',
    topic: '',
    sessionDate: now.toISOString().slice(0, 10),
    startTime: '08:30',
    endTime: '10:30',
    status: 'COMPLETED',
  });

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
        setSessionForm((f) => ({
          ...f,
          teacherId: firstT.id,
          subject: firstT.teacherSubjects?.[0]?.subject || 'Physics',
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
      await apiPost('/api/teachers', {
        ...teacherForm,
        subjects: selectedSubjects,
      });
      setNotice(`Teacher ${teacherForm.fullName} registered successfully.`);
      setTeacherForm({ identifier: '', fullName: '', email: '', phone: '', password: 'Teacher@12345' });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLogSession = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiPost('/api/teachers/sessions', sessionForm);
      setNotice('Class session logged and hourly pay calculated.');
      setSessionForm((f) => ({ ...f, topic: '' }));
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMarkPaid = async (teacherId, fullName) => {
    const referenceNo = prompt(`Enter payment reference / slip number for ${fullName} (optional):`) || '';
    await apiPost('/api/teachers/salary-summary/pay', {
      teacherId,
      year,
      month,
      referenceNo,
    });
    setNotice(`Marked ${fullName}'s salary as PAID for ${year}-${String(month).padStart(2, '0')}.`);
    loadAll();
  };

  const selectedTeacherObj = teachers.find((t) => t.id === sessionForm.teacherId);
  const teacherSubjectChoices = selectedTeacherObj?.teacherSubjects?.map((s) => s.subject) || SUBJECT_OPTIONS;

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 style={{ marginBottom: '0.2rem' }}>Teachers, Class Schedule &amp; Monthly Salary</h1>
          <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>
            Hourly subject rates, period schedule tracking, and monthly payroll management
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
              Register Teacher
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
                      setSessionForm({
                        ...sessionForm,
                        teacherId: e.target.value,
                        subject: t?.teacherSubjects?.[0]?.subject || 'Physics',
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
                  onChange={(e) => setSessionForm({ ...sessionForm, subject: e.target.value })}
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
                    <th>Start Time</th>
                    <th>End Time</th>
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
                        <td>{(s.durationMinutes / 60).toFixed(2)} hrs ({s.durationMinutes}m)</td>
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
                            {s.status === 'SCHEDULED' && (
                              <button
                                onClick={() => apiPatch(`/api/teachers/sessions/${s.id}/status`, { status: 'COMPLETED' }).then(loadAll)}
                                className={styles.btnSm}
                              >
                                Complete
                              </button>
                            )}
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
                  <th>Teacher ID</th>
                  <th>Name</th>
                  <th>Subjects &amp; Hourly Rates</th>
                  <th>Sessions</th>
                  <th>Total Hours</th>
                  <th>Monthly Salary (LKR)</th>
                  <th>Status</th>
                  {isAdmin && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {salaryData.summary.map((row) => (
                  <tr key={row.teacherId}>
                    <td><strong>{row.identifier}</strong></td>
                    <td>{row.fullName}</td>
                    <td>
                      {row.subjects.map((sub) => (
                        <span key={sub.subject} className={`${styles.badge} ${styles.badgeInfo}`} style={{ marginRight: '0.3rem', marginBottom: '0.2rem' }}>
                          {sub.subject}: Rs.{sub.hourlyRate}/hr
                        </span>
                      ))}
                    </td>
                    <td>{row.sessionCount}</td>
                    <td><strong>{row.totalHours} hrs</strong></td>
                    <td><strong>Rs. {row.totalSalary.toLocaleString()}</strong></td>
                    <td>
                      <span className={`${styles.badge} ${row.paymentStatus === 'PAID' ? styles.badgeSuccess : styles.badgeWarn}`}>
                        {row.paymentStatus}
                      </span>
                      {row.referenceNo && <div style={{ fontSize: '0.75rem', opacity: 0.75 }}>Ref: {row.referenceNo}</div>}
                    </td>
                    {isAdmin && (
                      <td>
                        {row.paymentStatus !== 'PAID' ? (
                          <button onClick={() => handleMarkPaid(row.teacherId, row.fullName)} className={styles.btnSm}>
                            Mark Paid
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.8rem', opacity: 0.75 }}>
                            {row.paidAt ? new Date(row.paidAt).toLocaleDateString() : 'Paid'}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: TEACHER REGISTRATION (MULTI-SUBJECT + HOURLY RATES) */}
      {tab === 'teachers' && isAdmin && (
        <>
          <div className={styles.card}>
            <h3>Register Teacher (Multi-Subject Hourly Rates)</h3>
            <form onSubmit={handleRegisterTeacher} style={{ marginTop: '0.75rem' }}>
              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label>Teacher ID</label>
                  <input
                    className={styles.input}
                    value={teacherForm.identifier}
                    onChange={(e) => setTeacherForm({ ...teacherForm, identifier: e.target.value })}
                    placeholder="TEACHER-02"
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label>Full Name</label>
                  <input
                    className={styles.input}
                    value={teacherForm.fullName}
                    onChange={(e) => setTeacherForm({ ...teacherForm, fullName: e.target.value })}
                    placeholder="Mr. A.B.C. Perera"
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label>Email</label>
                  <input
                    className={styles.input}
                    type="email"
                    value={teacherForm.email}
                    onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })}
                    placeholder="teacher@zahirascienceunion.org"
                  />
                </div>
                <div className={styles.field}>
                  <label>Phone</label>
                  <input
                    className={styles.input}
                    value={teacherForm.phone}
                    onChange={(e) => setTeacherForm({ ...teacherForm, phone: e.target.value })}
                    placeholder="0771234567"
                  />
                </div>
                <div className={styles.field}>
                  <label>Initial Password</label>
                  <input
                    className={styles.input}
                    value={teacherForm.password}
                    onChange={(e) => setTeacherForm({ ...teacherForm, password: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ margin: '1rem 0' }}>
                <label style={{ fontWeight: 700, display: 'block', marginBottom: '0.5rem' }}>
                  Assigned Subjects &amp; Hourly Rate (LKR/hr) — Select one or more:
                </label>
                <div className={styles.formGrid}>
                  {SUBJECT_OPTIONS.map((sub) => (
                    <div
                      key={sub}
                      style={{
                        padding: '0.75rem',
                        borderRadius: '8px',
                        border: '1px solid var(--gray-light)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.4rem',
                      }}
                    >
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
                      <td>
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
