"use client";
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { apiGet, apiPost, apiPut, apiDelete } from '@/utils/api';
import { useAuth } from '@/app/context/AuthContext';
import styles from '../../lms.module.css';

const SUBJECT_OPTIONS = ['Biology', 'Combined Maths', 'Physics', 'Chemistry'];

export default function ClassSchedulePage() {
  const { user } = useAuth();
  const isAdmin = user && ['SUPER_ADMIN', 'ADMIN'].includes(user.role);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [filterTeacherId, setFilterTeacherId] = useState('');

  const [teachers, setTeachers] = useState([]);
  const [batches, setBatches] = useState([]);
  const [sessionsData, setSessionsData] = useState({ sessions: [], summary: { totalHours: 0, totalAmount: 0 } });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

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

  const loadAll = useCallback(async () => {
    try {
      const [tRes, bRes, sRes] = await Promise.all([
        apiGet('/api/teachers'),
        apiGet('/api/admin/batches'),
        apiGet(`/api/teachers/sessions?year=${year}&month=${month}${isAdmin && filterTeacherId ? `&teacherId=${filterTeacherId}` : ''}`),
      ]);
      const list = tRes.teachers || [];
      setTeachers(list);
      setBatches(bRes.batches || []);
      setSessionsData(sRes);

      if (!sessionForm.teacherId && list.length > 0) {
        const firstT = list[0];
        const firstSub = firstT.teacherSubjects?.[0];
        setSessionForm((f) => ({
          ...f,
          teacherId: firstT.id,
          subject: firstSub?.subject || 'Physics',
          ...(isAdmin && firstSub?.hourlyRate ? { hourlyRate: firstSub.hourlyRate } : {}),
        }));
      }
      if (!sessionForm.batchId && bRes.batches?.length > 0) {
        setSessionForm((f) => ({ ...f, batchId: bRes.batches[0].id }));
      }
    } catch (err) {
      setError(err.message);
    }
  }, [year, month, filterTeacherId, isAdmin]);

  useEffect(() => {
    if (user) loadAll();
  }, [user, loadAll]);

  const handleTeacherOrSubjectChange = (newTeacherId, newSubject) => {
    const t = teachers.find((x) => x.id === newTeacherId);
    const matchedSub = t?.teacherSubjects?.find((s) => s.subject === newSubject);
    setSessionForm((f) => ({
      ...f,
      teacherId: newTeacherId,
      subject: newSubject,
      ...(isAdmin && matchedSub?.hourlyRate ? { hourlyRate: matchedSub.hourlyRate } : {}),
    }));
  };

  const handleCreateSession = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const payload = {
        batchId: sessionForm.batchId || null,
        subject: sessionForm.subject,
        topic: sessionForm.topic,
        sessionDate: sessionForm.sessionDate,
        startTime: sessionForm.startTime,
        endTime: sessionForm.endTime,
        intervalMinutes: Number(sessionForm.intervalMinutes || 0),
        status: sessionForm.status,
        ...(isAdmin
          ? {
              teacherId: sessionForm.teacherId,
              hourlyRate: Number(sessionForm.hourlyRate),
            }
          : {}),
      };
      await apiPost('/api/teachers/sessions', payload);
      setNotice(
        isAdmin
          ? 'Class session logged and synced with monthly payroll!'
          : 'Class session logged! Admin payroll records are updated automatically.'
      );
      setSessionForm((f) => ({ ...f, topic: '' }));
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveSessionEdit = async (e) => {
    e.preventDefault();
    if (!editingSession) return;
    setError('');
    setNotice('');
    try {
      await apiPut(`/api/teachers/sessions/${editingSession.id}`, {
        batchId: editingSession.batchId || null,
        subject: editingSession.subject,
        topic: editingSession.topic,
        sessionDate: editingSession.sessionDate.slice(0, 10),
        startTime: editingSession.startTime,
        endTime: editingSession.endTime,
        intervalMinutes: Number(editingSession.intervalMinutes || 0),
        hourlyRate: Number(editingSession.hourlyRate),
        status: editingSession.status,
      });
      setEditingSession(null);
      setNotice('Session updated and synced with monthly payroll.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteSession = async (id) => {
    setError('');
    try {
      await apiDelete(`/api/teachers/sessions/${id}`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const myTeacher = !isAdmin ? teachers[0] : null;
  const availableSubjects = !isAdmin && myTeacher?.teacherSubjects?.length
    ? myTeacher.teacherSubjects.map((s) => s.subject)
    : SUBJECT_OPTIONS;

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 style={{ marginBottom: '0.2rem' }}>
            {isAdmin ? 'Teacher Class Schedule' : 'My Class Schedule'}
          </h1>
          <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>
            {isAdmin
              ? 'Log and manage doing dates, period times & interval deductions (automatically feeds Teachers & Salary)'
              : 'Log your class sessions, doing dates, period times, and interval / break durations'}
          </p>
        </div>
        {isAdmin && (
          <Link href="/admin/teachers" className="btn btn-secondary">
            Open Teachers &amp; Salary →
          </Link>
        )}
      </div>

      {notice && (
        <div className={styles.card} style={{ background: '#dcfce7', color: '#166534' }}>
          <strong>{notice}</strong>
        </div>
      )}
      {error && (
        <div className={styles.card} style={{ background: '#fee2e2', color: '#991b1b' }}>
          <strong>{error}</strong>
        </div>
      )}

      {/* Month / Year / Teacher Filter */}
      <div className={styles.card} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div className={styles.field} style={{ marginBottom: 0, width: 110 }}>
          <label>Year</label>
          <input className={styles.input} type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} />
        </div>
        <div className={styles.field} style={{ marginBottom: 0, width: 160 }}>
          <label>Month</label>
          <select className={styles.select} value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {new Date(2026, m - 1, 1).toLocaleString('en', { month: 'long' })} ({m})
              </option>
            ))}
          </select>
        </div>
        {isAdmin && (
          <div className={styles.field} style={{ marginBottom: 0, minWidth: 210 }}>
            <label>Filter by Teacher</label>
            <select className={styles.select} value={filterTeacherId} onChange={(e) => setFilterTeacherId(e.target.value)}>
              <option value="">All Teachers</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>{t.fullName} ({t.identifier})</option>
              ))}
            </select>
          </div>
        )}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '1.5rem' }}>
          <div>
            <div style={{ fontSize: '0.78rem', opacity: 0.7 }}>Monthly Net Hours</div>
            <strong style={{ fontSize: '1.25rem', color: 'var(--primary-color)' }}>
              {sessionsData.summary?.totalHours || 0} hrs
            </strong>
          </div>
          {isAdmin && (
            <div>
              <div style={{ fontSize: '0.78rem', opacity: 0.7 }}>Monthly Total Pay</div>
              <strong style={{ fontSize: '1.25rem', color: 'var(--secondary-color)' }}>
                Rs. {Number(sessionsData.summary?.totalAmount || 0).toLocaleString()}
              </strong>
            </div>
          )}
        </div>
      </div>

      {/* Log Session Form */}
      <div className={styles.card}>
        <h3>{isAdmin ? 'Log Teacher Class Session (with Interval / Break Deduction)' : 'Log Class Session'}</h3>
        <form onSubmit={handleCreateSession} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
          {isAdmin && (
            <div className={styles.field}>
              <label>Teacher</label>
              <select
                className={styles.select}
                value={sessionForm.teacherId}
                onChange={(e) => handleTeacherOrSubjectChange(e.target.value, sessionForm.subject)}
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
              onChange={(e) => handleTeacherOrSubjectChange(sessionForm.teacherId, e.target.value)}
            >
              {availableSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className={styles.field}>
            <label>Batch</label>
            <select
              className={styles.select}
              value={sessionForm.batchId}
              onChange={(e) => setSessionForm({ ...sessionForm, batchId: e.target.value })}
            >
              <option value="">General / All Batches</option>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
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
            <label>Interval / Break (mins)</label>
            <input
              className={styles.input}
              type="number"
              min="0"
              max="180"
              value={sessionForm.intervalMinutes}
              onChange={(e) => setSessionForm({ ...sessionForm, intervalMinutes: e.target.value })}
              placeholder="e.g. 15"
            />
          </div>
          {isAdmin && (
            <div className={styles.field}>
              <label>Hourly Rate (LKR/hr)</label>
              <input
                className={styles.input}
                type="number"
                value={sessionForm.hourlyRate}
                onChange={(e) => setSessionForm({ ...sessionForm, hourlyRate: e.target.value })}
                required
              />
            </div>
          )}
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
              <option value="SCHEDULED">Scheduled (Upcoming)</option>
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '0.8rem' }}>
            <button type="submit" className="btn btn-primary">Save Session</button>
          </div>
        </form>
      </div>

      {/* Edit Session Modal (Admin only) */}
      {isAdmin && editingSession && (
        <div className={styles.card} style={{ border: '2px solid var(--primary-color)' }}>
          <h3>Edit Class Session</h3>
          <form onSubmit={handleSaveSessionEdit} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
            <div className={styles.field}>
              <label>Doing Date</label>
              <input
                className={styles.input}
                type="date"
                value={editingSession.sessionDate.slice(0, 10)}
                onChange={(e) => setEditingSession({ ...editingSession, sessionDate: e.target.value })}
                required
              />
            </div>
            <div className={styles.field}>
              <label>Start Time</label>
              <input
                className={styles.input}
                type="time"
                value={editingSession.startTime}
                onChange={(e) => setEditingSession({ ...editingSession, startTime: e.target.value })}
                required
              />
            </div>
            <div className={styles.field}>
              <label>End Time</label>
              <input
                className={styles.input}
                type="time"
                value={editingSession.endTime}
                onChange={(e) => setEditingSession({ ...editingSession, endTime: e.target.value })}
                required
              />
            </div>
            <div className={styles.field}>
              <label>Interval / Break (mins)</label>
              <input
                className={styles.input}
                type="number"
                min="0"
                max="180"
                value={editingSession.intervalMinutes ?? 0}
                onChange={(e) => setEditingSession({ ...editingSession, intervalMinutes: e.target.value })}
              />
            </div>
            <div className={styles.field}>
              <label>Hourly Rate (LKR)</label>
              <input
                className={styles.input}
                type="number"
                value={editingSession.hourlyRate}
                onChange={(e) => setEditingSession({ ...editingSession, hourlyRate: e.target.value })}
                required
              />
            </div>
            <div className={styles.field}>
              <label>Status</label>
              <select
                className={styles.select}
                value={editingSession.status}
                onChange={(e) => setEditingSession({ ...editingSession, status: e.target.value })}
              >
                <option value="COMPLETED">Completed</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end', marginBottom: '0.8rem' }}>
              <button type="submit" className="btn btn-primary">Save</button>
              <button type="button" className="btn btn-secondary" onClick={() => setEditingSession(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Class Schedule Table */}
      <div className={styles.card}>
        <h3>Class Schedule ({sessionsData.sessions?.length || 0} sessions)</h3>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Doing Date</th>
                {isAdmin && <th>Teacher</th>}
                <th>Subject</th>
                <th>Batch</th>
                <th>Start Time</th>
                <th>End Time</th>
                <th>Interval</th>
                <th>Net Duration</th>
                {isAdmin && <th>Rate</th>}
                {isAdmin && <th>Pay (Rs.)</th>}
                <th>Status</th>
                {isAdmin && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {(sessionsData.sessions || []).map((s) => (
                <tr key={s.id}>
                  <td>{new Date(s.sessionDate).toISOString().slice(0, 10)}</td>
                  {isAdmin && <td><strong>{s.teacher?.fullName}</strong></td>}
                  <td>{s.subject}</td>
                  <td>{s.batch?.name || '-'}</td>
                  <td>{s.startTime}</td>
                  <td>{s.endTime}</td>
                  <td>{s.intervalMinutes || 0} mins</td>
                  <td>{(s.durationMinutes / 60).toFixed(2)} hrs ({s.durationMinutes}m)</td>
                  {isAdmin && <td>Rs. {s.hourlyRate}</td>}
                  {isAdmin && <td><strong>Rs. {Number(s.totalAmount || 0).toLocaleString()}</strong></td>}
                  <td>
                    <span className={`${styles.badge} ${s.status === 'COMPLETED' ? styles.badgeSuccess : styles.badgeWarning}`}>
                      {s.status}
                    </span>
                  </td>
                  {isAdmin && (
                    <td style={{ display: 'flex', gap: '0.35rem' }}>
                      <button className={styles.btnSm} onClick={() => setEditingSession(s)}>Edit</button>
                      <button className={`${styles.btnSm} ${styles.btnDanger}`} onClick={() => handleDeleteSession(s.id)}>Del</button>
                    </td>
                  )}
                </tr>
              ))}
              {(!sessionsData.sessions || sessionsData.sessions.length === 0) && (
                <tr>
                  <td colSpan={isAdmin ? 12 : 8}>No class sessions recorded for this month yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
