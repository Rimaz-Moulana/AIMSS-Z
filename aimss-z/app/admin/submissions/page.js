"use client";
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiPatch } from '@/utils/api';
import styles from '../../lms.module.css';

export default function AdminSubmissionsPage() {
  const [data, setData] = useState({ enrollments: [], donors: [], contacts: [] });
  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [createdNotice, setCreatedNotice] = useState('');

  const load = async () => {
    const [sub, b] = await Promise.all([apiGet('/api/admin/submissions'), apiGet('/api/admin/batches')]);
    setData(sub);
    setBatches(b.batches);
    if (!selectedBatch && b.batches.length > 0) setSelectedBatch(b.batches[0].id);
  };

  useEffect(() => { load(); }, []);

  const approveEnrollment = async (id) => {
    const res = await apiPost(`/api/admin/submissions/enrollments/${id}/approve`, { batchId: selectedBatch || null });
    setCreatedNotice(`Student account created: ${res.student.identifier} (Password: ${res.defaultPassword})`);
    load();
  };

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1>Website Submissions</h1>
      </div>

      {createdNotice && (
        <div className={styles.card} style={{ background: '#dcfce7', color: '#166534' }}>
          <strong>{createdNotice}</strong>
        </div>
      )}

      <div className={styles.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h3>Student Enrollments ({data.enrollments.length})</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.85rem' }}>Assign Batch on Approve:</label>
            <select className={styles.select} value={selectedBatch} onChange={(e) => setSelectedBatch(e.target.value)}>
              <option value="">No Batch</option>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Student</th>
                <th>Stream</th>
                <th>O/L (M/S/E)</th>
                <th>Parent Phone</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.enrollments.map((en) => (
                <tr key={en.id}>
                  <td><strong>{en.studentName}</strong> ({en.age}y)</td>
                  <td>{en.stream}</td>
                  <td>{en.mathsResult} / {en.scienceResult} / {en.englishResult}</td>
                  <td>{en.parentPhone}</td>
                  <td><span className={`${styles.badge} ${en.status === 'APPROVED' ? styles.badgeSuccess : styles.badgeWarn}`}>{en.status}</span></td>
                  <td>
                    {en.status === 'PENDING' && (
                      <button onClick={() => approveEnrollment(en.id)} className={styles.btnSm}>
                        Approve &amp; Create Account
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={styles.gridTwo}>
        <div className={styles.card}>
          <h3>Donor Pledges ({data.donors.length})</h3>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.donors.map((d) => (
                  <tr key={d.id}>
                    <td><strong>{d.name}</strong></td>
                    <td>{d.phone}</td>
                    <td>{d.amount || '-'}</td>
                    <td>
                      <button
                        onClick={() => apiPatch(`/api/admin/submissions/donors/${d.id}/status`, { status: 'CONTACTED' }).then(load)}
                        className={styles.btnSm}
                      >
                        {d.status}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className={styles.card}>
          <h3>Contact Messages ({data.contacts.length})</h3>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Message</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.contacts.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td>
                    <td>{c.phone || '-'}</td>
                    <td>{c.message}</td>
                    <td>
                      <button
                        onClick={() => apiPatch(`/api/admin/submissions/contacts/${c.id}/status`, { status: 'REPLIED' }).then(load)}
                        className={styles.btnSm}
                      >
                        {c.status}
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
  );
}
