"use client";
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiDelete } from '@/utils/api';
import styles from '../../lms.module.css';

export default function AdminMaterialsPage() {
  const [materials, setMaterials] = useState([]);
  const [batches, setBatches] = useState([]);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Physics');
  const [category, setCategory] = useState('NOTE');
  const [batchId, setBatchId] = useState('');
  const [isPublic, setIsPublic] = useState('false');
  const [file, setFile] = useState(null);

  const load = async () => {
    const [m, b] = await Promise.all([apiGet('/api/admin/materials'), apiGet('/api/admin/batches')]);
    setMaterials(m.materials);
    setBatches(b.batches);
  };

  useEffect(() => { load(); }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;
    const fd = new FormData();
    fd.append('title', title);
    fd.append('subject', subject);
    fd.append('category', category);
    fd.append('batchId', batchId);
    fd.append('isPublic', isPublic);
    fd.append('file', file);
    await apiPost('/api/admin/materials', fd);
    setTitle('');
    setFile(null);
    load();
  };

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1>Study Materials &amp; Paper PDFs</h1>
      </div>

      <div className={styles.card}>
        <h3>Upload Material (Maps Automatically to Student Stream Subjects)</h3>
        <form onSubmit={handleUpload} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
          <div className={styles.field}>
            <label>Title</label>
            <input className={styles.input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Mechanics Unit 1 Notes" required />
          </div>
          <div className={styles.field}>
            <label>Subject</label>
            <select className={styles.select} value={subject} onChange={(e) => setSubject(e.target.value)} required>
              <option value="Biology">Biology</option>
              <option value="Combined Maths">Combined Maths</option>
              <option value="Physics">Physics</option>
              <option value="Chemistry">Chemistry</option>
            </select>
          </div>
          <div className={styles.field}>
            <label>Category</label>
            <select className={styles.select} value={category} onChange={(e) => setCategory(e.target.value)} required>
              <option value="NOTE">Notes / Study Guide (PDF)</option>
              <option value="PAPER">Paper PDF (Past / Model Paper)</option>
            </select>
          </div>
          <div className={styles.field}>
            <label>Batch (Optional)</label>
            <select className={styles.select} value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">All Batches (Mapped by Stream Subject)</option>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div className={styles.field}>
            <label>Visibility</label>
            <select className={styles.select} value={isPublic} onChange={(e) => setIsPublic(e.target.value)}>
              <option value="false">Enrolled Students Only</option>
              <option value="true">Public (Free Resource)</option>
            </select>
          </div>
          <div className={styles.field}>
            <label>PDF File</label>
            <input className={styles.input} type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} required />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '0.8rem' }}>
            <button type="submit" className="btn btn-primary">Upload PDF</button>
          </div>
        </form>
      </div>

      <div className={styles.card}>
        <h3>Uploaded Materials ({materials.length})</h3>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Title</th>
                <th>Subject</th>
                <th>Category</th>
                <th>Batch</th>
                <th>Visibility</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => (
                <tr key={m.id}>
                  <td><strong>{m.title}</strong></td>
                  <td>{m.subject}</td>
                  <td>
                    <span className={`${styles.badge} ${m.category === 'PAPER' ? styles.badgeWarn : styles.badgeInfo}`}>
                      {m.category === 'PAPER' ? 'Paper PDF' : 'Notes PDF'}
                    </span>
                  </td>
                  <td>{m.batch?.name || 'All Batches'}</td>
                  <td>
                    <span className={`${styles.badge} ${m.isPublic ? styles.badgeSuccess : styles.badgeInfo}`}>
                      {m.isPublic ? 'Public' : 'Stream'}
                    </span>
                  </td>
                  <td>
                    <button onClick={() => apiDelete(`/api/admin/materials/${m.id}`).then(load)} className={`${styles.btnSm} ${styles.btnDanger}`}>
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
  );
}
