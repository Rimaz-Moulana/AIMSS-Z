"use client";
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiDelete } from '@/utils/api';
import styles from '../../lms.module.css';

export default function AdminCmsPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ section: 'announcement', title: '', description: '', imageUrl: '' });

  const load = () => apiGet('/api/admin/cms').then((d) => setItems(d.items));
  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    await apiPost('/api/admin/cms', form);
    setForm({ ...form, title: '', description: '', imageUrl: '' });
    load();
  };

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1>Website CMS</h1>
      </div>

      <div className={styles.card}>
        <h3>Add CMS Content</h3>
        <form onSubmit={handleCreate} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
          <div className={styles.field}>
            <label>Section</label>
            <select className={styles.select} value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })}>
              <option value="announcement">Announcement</option>
              <option value="event">Event / Gallery</option>
              <option value="activity">Activity</option>
              <option value="future_plan">Future Plan</option>
            </select>
          </div>
          <div className={styles.field}>
            <label>Title</label>
            <input className={styles.input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className={styles.field}>
            <label>Image URL (Optional)</label>
            <input className={styles.input} value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="/images/..." />
          </div>
          <div className={styles.field} style={{ gridColumn: '1 / -1' }}>
            <label>Description</label>
            <textarea className={styles.textarea} rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <button type="submit" className="btn btn-primary">Publish CMS Item</button>
          </div>
        </form>
      </div>

      <div className={styles.card}>
        <h3>Published Items ({items.length})</h3>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Section</th>
                <th>Title</th>
                <th>Description</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id}>
                  <td><span className={`${styles.badge} ${styles.badgeInfo}`}>{it.section}</span></td>
                  <td><strong>{it.title}</strong></td>
                  <td>{it.description}</td>
                  <td>
                    <button onClick={() => apiDelete(`/api/admin/cms/${it.id}`).then(load)} className={`${styles.btnSm} ${styles.btnDanger}`}>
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
