"use client";
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiPatch, apiDelete } from '@/utils/api';
import styles from '../../lms.module.css';

export default function AdminStudentsPage() {
  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [form, setForm] = useState({
    identifier: '',
    fullName: '',
    parentPhone: '',
    stream: 'Physical Science',
    batchId: '',
    password: 'Student@12345',
  });

  const load = async () => {
    const [s, b] = await Promise.all([apiGet('/api/admin/students'), apiGet('/api/admin/batches')]);
    setStudents(s.students);
    setBatches(b.batches);
    if (!form.batchId && b.batches.length > 0) {
      setForm((f) => ({ ...f, batchId: b.batches[0].id, stream: b.batches[0].stream || 'Physical Science' }));
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    await apiPost('/api/admin/students', form);
    setForm({ ...form, identifier: '', fullName: '', parentPhone: '' });
    load();
  };

  const resetDevices = async (id) => {
    await apiDelete(`/api/admin/students/${id}/devices`);
    load();
  };

  const toggleActive = async (id) => {
    await apiPatch(`/api/admin/students/${id}/toggle`, {});
    load();
  };

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1>Students &amp; Device Policy</h1>
      </div>

      <div className={styles.card}>
        <h3>Register Student</h3>
        <form onSubmit={handleCreate} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
          <div className={styles.field}>
            <label>Student ID</label>
            <input className={styles.input} value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} placeholder="AIMSS-2026-0003" required />
          </div>
          <div className={styles.field}>
            <label>Full Name</label>
            <input className={styles.input} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Student Full Name" required />
          </div>
          <div className={styles.field}>
            <label>Stream</label>
            <select className={styles.select} value={form.stream} onChange={(e) => setForm({ ...form, stream: e.target.value })} required>
              <option value="Physical Science">Physical Science (Combined Maths, Physics, Chemistry)</option>
              <option value="Biological Science">Biological Science (Biology, Physics, Chemistry)</option>
            </select>
          </div>
          <div className={styles.field}>
            <label>Parent Phone</label>
            <input className={styles.input} value={form.parentPhone} onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} placeholder="0712345678" />
          </div>
          <div className={styles.field}>
            <label>Batch</label>
            <select className={styles.select} value={form.batchId} onChange={(e) => setForm({ ...form, batchId: e.target.value })}>
              <option value="">-- Select Batch --</option>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div className={styles.field}>
            <label>Initial Password</label>
            <input className={styles.input} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '0.8rem' }}>
            <button type="submit" className="btn btn-primary">Add Student</button>
          </div>
        </form>
      </div>

      <div className={styles.card}>
        <h3>Enrolled Students ({students.length})</h3>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Stream</th>
                <th>Batch</th>
                <th>Parent Phone</th>
                <th>Devices</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.identifier}</strong></td>
                  <td>{s.fullName}</td>
                  <td><span className={`${styles.badge} ${styles.badgeInfo}`}>{s.stream || s.batch?.stream || '-'}</span></td>
                  <td>{s.batch?.name || '-'}</td>
                  <td>{s.parentPhone || '-'}</td>
                  <td>{s.devices?.length || 0} / {s.maxDevices}</td>
                  <td>
                    <span className={`${styles.badge} ${s.isActive ? styles.badgeSuccess : styles.badgeDanger}`}>
                      {s.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td style={{ display: 'flex', gap: '0.4rem' }}>
                    <button onClick={() => resetDevices(s.id)} className={styles.btnSm}>Reset Devices</button>
                    <button onClick={() => toggleActive(s.id)} className={`${styles.btnSm} ${styles.btnSecondary}`}>
                      {s.isActive ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
