"use client";
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiDelete } from '@/utils/api';
import styles from '../../lms.module.css';

export default function AdminBatchesPage() {
  const [batches, setBatches] = useState([]);
  const [form, setForm] = useState({ name: '', stream: 'Physical Science', year: 2026, description: '' });

  const load = () => apiGet('/api/admin/batches').then((d) => setBatches(d.batches));
  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    await apiPost('/api/admin/batches', form);
    setForm({ name: '', stream: 'Physical Science', year: 2026, description: '' });
    load();
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this batch?')) return;
    await apiDelete(`/api/admin/batches/${id}`);
    load();
  };

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1>Manage Batches</h1>
      </div>

      <div className={styles.card}>
        <h3>Create New Batch</h3>
        <form onSubmit={handleCreate} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
          <div className={styles.field}>
            <label>Batch Name</label>
            <input className={styles.input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="2027 A/L Physical Science" required />
          </div>
          <div className={styles.field}>
            <label>Stream</label>
            <select className={styles.select} value={form.stream} onChange={(e) => setForm({ ...form, stream: e.target.value })}>
              <option value="Physical Science">Physical Science (Combined Maths, Physics, Chemistry)</option>
              <option value="Biological Science">Biological Science (Biology, Physics, Chemistry)</option>
            </select>
          </div>
          <div className={styles.field}>
            <label>Year</label>
            <input className={styles.input} type="number" value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} required />
          </div>
          <div className={styles.field}>
            <label>Description</label>
            <input className={styles.input} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional notes" />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '0.8rem' }}>
            <button type="submit" className="btn btn-primary">Create Batch</button>
          </div>
        </form>
      </div>

      <div className={styles.card}>
        <h3>All Batches</h3>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Stream</th>
                <th>Year</th>
                <th>Students</th>
                <th>Videos</th>
                <th>Exams</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.id}>
                  <td><strong>{b.name}</strong></td>
                  <td>{b.stream}</td>
                  <td>{b.year}</td>
                  <td>{b._count?.students || 0}</td>
                  <td>{b._count?.videos || 0}</td>
                  <td>{b._count?.exams || 0}</td>
                  <td>
                    <button onClick={() => handleDelete(b.id)} className={`${styles.btnSm} ${styles.btnDanger}`}>Delete</button>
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
