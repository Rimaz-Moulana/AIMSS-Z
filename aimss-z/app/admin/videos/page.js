"use client";
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiDelete } from '@/utils/api';
import styles from '../../lms.module.css';

export default function AdminVideosPage() {
  const [videos, setVideos] = useState([]);
  const [batches, setBatches] = useState([]);
  const [form, setForm] = useState({ batchId: '', subject: 'Physics', title: '', youtubeUrl: '', description: '' });

  const load = async () => {
    const [v, b] = await Promise.all([apiGet('/api/admin/videos'), apiGet('/api/admin/batches')]);
    setVideos(v.videos);
    setBatches(b.batches);
    if (!form.batchId && b.batches.length > 0) setForm((f) => ({ ...f, batchId: b.batches[0].id }));
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    await apiPost('/api/admin/videos', form);
    setForm({ ...form, title: '', youtubeUrl: '', description: '' });
    load();
  };

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1>Manage Video Lessons</h1>
      </div>

      <div className={styles.card}>
        <h3>Add YouTube Lesson</h3>
        <form onSubmit={handleCreate} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
          <div className={styles.field}>
            <label>Batch</label>
            <select className={styles.select} value={form.batchId} onChange={(e) => setForm({ ...form, batchId: e.target.value })} required>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div className={styles.field}>
            <label>Subject</label>
            <select className={styles.select} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required>
              <option value="Biology">Biology</option>
              <option value="Combined Maths">Combined Maths</option>
              <option value="Physics">Physics</option>
              <option value="Chemistry">Chemistry</option>
            </select>
          </div>
          <div className={styles.field}>
            <label>Title</label>
            <input className={styles.input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className={styles.field}>
            <label>YouTube URL</label>
            <input className={styles.input} type="url" value={form.youtubeUrl} onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=..." required />
          </div>
          <div className={styles.field}>
            <label>Description</label>
            <input className={styles.input} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '0.8rem' }}>
            <button type="submit" className="btn btn-primary">Add Video</button>
          </div>
        </form>
      </div>

      <div className={styles.card}>
        <h3>Published Videos ({videos.length})</h3>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Title</th>
                <th>Subject</th>
                <th>Batch</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {videos.map((v) => (
                <tr key={v.id}>
                  <td><strong>{v.title}</strong></td>
                  <td>{v.subject}</td>
                  <td>{v.batch?.name}</td>
                  <td>
                    <button onClick={() => apiDelete(`/api/admin/videos/${v.id}`).then(load)} className={`${styles.btnSm} ${styles.btnDanger}`}>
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
