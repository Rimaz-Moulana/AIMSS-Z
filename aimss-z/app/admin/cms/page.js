"use client";
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiPut, apiDelete, resolveAssetUrl } from '@/utils/api';
import { useCms } from '@/app/context/CmsContext';
import styles from '../../lms.module.css';

const SECTIONS = [
  { value: 'slider', label: 'Hero Sliding Banner' },
  { value: 'testimonial', label: 'Testimonial' },
  { value: 'event', label: 'Gallery & Event' },
  { value: 'announcement', label: 'Announcement Banner' },
  { value: 'activity', label: 'What We Do (Activity)' },
  { value: 'stat', label: 'Our Impact (Stat)' },
  { value: 'future_plan', label: 'Future Plan' },
  { value: 'committee', label: 'Committee Member' },
];

export default function AdminCmsPage() {
  const { siteConfig, refreshCms } = useCms();
  const [tab, setTab] = useState('sections'); // 'sections' | 'site'
  const [items, setItems] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState('');
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    section: 'slider',
    title: '',
    subtitle: '',
    description: '',
    imageUrl: '',
    orderIndex: 0,
  });

  const [siteForm, setSiteForm] = useState(siteConfig);

  const load = async () => {
    const d = await apiGet('/api/admin/cms');
    setItems((d.items || []).filter((i) => !['site_config', 'appearance'].includes(i.section)));
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    setSiteForm(siteConfig);
  }, [siteConfig]);

  const handleImageUpload = async (e, onDone) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiPost('/api/admin/cms/upload', fd);
      onDone(res.imageUrl);
    } finally {
      setUploading(false);
    }
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    setNotice('');
    if (editingId) {
      await apiPut(`/api/admin/cms/${editingId}`, form);
      setNotice('CMS item updated.');
    } else {
      await apiPost('/api/admin/cms', form);
      setNotice('CMS item published.');
    }
    setEditingId(null);
    setForm({ section: form.section, title: '', subtitle: '', description: '', imageUrl: '', orderIndex: 0 });
    await load();
    await refreshCms();
  };

  const startEditItem = (it) => {
    setEditingId(it.id);
    setForm({
      section: it.section,
      title: it.title || '',
      subtitle: it.subtitle || '',
      description: it.description || '',
      imageUrl: it.imageUrl || '',
      orderIndex: it.orderIndex || 0,
    });
    setTab('sections');
  };

  const handleSaveSiteConfig = async (e) => {
    e.preventDefault();
    setNotice('');
    await apiPut('/api/admin/cms/site-config', siteForm);
    await refreshCms();
    setNotice('Navigation bar, Footer, Logos, and Home Mission/Vision saved!');
  };

  const updateNavLink = (idx, key, val) => {
    const next = [...(siteForm.navLinks || [])];
    next[idx] = { ...next[idx], [key]: val };
    setSiteForm({ ...siteForm, navLinks: next });
  };

  const addNavLink = () => {
    setSiteForm({
      ...siteForm,
      navLinks: [...(siteForm.navLinks || []), { name: 'New Link', href: '/' }],
    });
  };

  const removeNavLink = (idx) => {
    setSiteForm({
      ...siteForm,
      navLinks: (siteForm.navLinks || []).filter((_, i) => i !== idx),
    });
  };

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 style={{ marginBottom: '0.2rem' }}>Website CMS (Full Public Editor)</h1>
          <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>
            Edit Navigation Bar, Footer, Logos, Hero Sliding Banners, Gallery Photos, and Testimonials
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            onClick={() => setTab('sections')}
            className={`btn ${tab === 'sections' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.5rem 1rem', fontSize: '0.88rem' }}
          >
            Banners, Gallery &amp; Testimonials
          </button>
          <button
            onClick={() => setTab('site')}
            className={`btn ${tab === 'site' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.5rem 1rem', fontSize: '0.88rem' }}
          >
            Navbar, Footer &amp; Home Text
          </button>
        </div>
      </div>

      {notice && (
        <div className={styles.card} style={{ background: '#dcfce7', color: '#166534' }}>
          <strong>{notice}</strong>
        </div>
      )}

      {tab === 'sections' && (
        <>
          <div className={styles.card}>
            <h3>{editingId ? 'Edit CMS Item' : 'Add Banner, Testimonial, or Gallery Photo'}</h3>
            <form onSubmit={handleSaveItem} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
              <div className={styles.field}>
                <label>Section</label>
                <select className={styles.select} value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })}>
                  {SECTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              <div className={styles.field}>
                <label>Title / Name</label>
                <input className={styles.input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Banner title, Event title, or Person name" required />
              </div>
              <div className={styles.field}>
                <label>Subtitle (Date / Batch / Role / Stat Value)</label>
                <input className={styles.input} value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} placeholder="e.g. 2025 A/L Medical Entrant or 500+" />
              </div>
              <div className={styles.field}>
                <label>Order</label>
                <input className={styles.input} type="number" value={form.orderIndex} onChange={(e) => setForm({ ...form, orderIndex: Number(e.target.value) })} />
              </div>
              <div className={styles.field}>
                <label>Photo URL (or upload below)</label>
                <input className={styles.input} value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="/images/... or https://..." />
              </div>
              <div className={styles.field}>
                <label>Upload Photo {uploading ? '(Uploading...)' : ''}</label>
                <input
                  className={styles.input}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, (url) => setForm((f) => ({ ...f, imageUrl: url })))}
                />
              </div>
              <div className={styles.field} style={{ gridColumn: '1 / -1' }}>
                <label>Description / Testimonial Quote</label>
                <textarea className={styles.textarea} rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="submit" className="btn btn-primary">{editingId ? 'Save Changes' : 'Publish Item'}</button>
                {editingId && (
                  <button type="button" onClick={() => { setEditingId(null); setForm({ section: 'slider', title: '', subtitle: '', description: '', imageUrl: '', orderIndex: 0 }); }} className="btn btn-secondary">
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className={styles.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0 }}>Published CMS Items ({items.length})</h3>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setEditingId(null);
                  setForm({ section: 'testimonial', title: '', subtitle: '', description: '', imageUrl: '/images/testimonials/student-1.jpg', orderIndex: items.filter((i) => i.section === 'testimonial').length + 1 });
                }}
              >
                + Quick Add Student Testimonial
              </button>
            </div>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Photo</th>
                    <th>Section</th>
                    <th>Title</th>
                    <th>Subtitle</th>
                    <th>Description</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it) => (
                    <tr key={it.id}>
                      <td>
                        {it.imageUrl ? (
                          <img
                            src={resolveAssetUrl(it.imageUrl)}
                            alt={it.title}
                            style={{
                              width: it.section === 'testimonial' ? 42 : 48,
                              height: it.section === 'testimonial' ? 42 : 36,
                              objectFit: 'cover',
                              borderRadius: it.section === 'testimonial' ? '50%' : 4,
                            }}
                          />
                        ) : '-'}
                      </td>
                      <td><span className={`${styles.badge} ${styles.badgeInfo}`}>{it.section}</span></td>
                      <td><strong>{it.title}</strong></td>
                      <td>{it.subtitle || '-'}</td>
                      <td style={{ maxWidth: 260 }}>{it.description}</td>
                      <td style={{ display: 'flex', gap: '0.4rem' }}>
                        <button onClick={() => startEditItem(it)} className={styles.btnSm}>Edit</button>
                        <button onClick={() => apiDelete(`/api/admin/cms/${it.id}`).then(() => { load(); refreshCms(); })} className={`${styles.btnSm} ${styles.btnDanger}`}>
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

      {tab === 'site' && (
        <form onSubmit={handleSaveSiteConfig} className={styles.card}>
          <h3>Navigation Bar, Logos, Footer &amp; Home Content</h3>
          <div className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
            <div className={styles.field}>
              <label>Brand Name</label>
              <input className={styles.input} value={siteForm.brandName || ''} onChange={(e) => setSiteForm({ ...siteForm, brandName: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label>Logo 1 URL (or upload)</label>
              <input className={styles.input} value={siteForm.logo1Url || ''} onChange={(e) => setSiteForm({ ...siteForm, logo1Url: e.target.value })} />
              <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, (url) => setSiteForm((f) => ({ ...f, logo1Url: url })))} />
            </div>
            <div className={styles.field}>
              <label>Logo 2 URL (or upload)</label>
              <input className={styles.input} value={siteForm.logo2Url || ''} onChange={(e) => setSiteForm({ ...siteForm, logo2Url: e.target.value })} />
              <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, (url) => setSiteForm((f) => ({ ...f, logo2Url: url })))} />
            </div>
            <div className={styles.field}>
              <label>Welcome Title</label>
              <input className={styles.input} value={siteForm.welcomeTitle || ''} onChange={(e) => setSiteForm({ ...siteForm, welcomeTitle: e.target.value })} />
            </div>
            <div className={styles.field} style={{ gridColumn: '1 / -1' }}>
              <label>Welcome Lead</label>
              <input className={styles.input} value={siteForm.welcomeLead || ''} onChange={(e) => setSiteForm({ ...siteForm, welcomeLead: e.target.value })} />
            </div>
            <div className={styles.field} style={{ gridColumn: '1 / -1' }}>
              <label>Mission Text</label>
              <textarea className={styles.textarea} rows={2} value={siteForm.missionText || ''} onChange={(e) => setSiteForm({ ...siteForm, missionText: e.target.value })} />
            </div>
            <div className={styles.field} style={{ gridColumn: '1 / -1' }}>
              <label>Vision Text</label>
              <textarea className={styles.textarea} rows={2} value={siteForm.visionText || ''} onChange={(e) => setSiteForm({ ...siteForm, visionText: e.target.value })} />
            </div>
            <div className={styles.field} style={{ gridColumn: '1 / -1' }}>
              <label>Footer Description</label>
              <input className={styles.input} value={siteForm.footerDescription || ''} onChange={(e) => setSiteForm({ ...siteForm, footerDescription: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label>Footer Address</label>
              <input className={styles.input} value={siteForm.footerAddress || ''} onChange={(e) => setSiteForm({ ...siteForm, footerAddress: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label>Footer Email</label>
              <input className={styles.input} value={siteForm.footerEmail || ''} onChange={(e) => setSiteForm({ ...siteForm, footerEmail: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label>Footer Phone</label>
              <input className={styles.input} value={siteForm.footerPhone || ''} onChange={(e) => setSiteForm({ ...siteForm, footerPhone: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label>Facebook URL</label>
              <input className={styles.input} value={siteForm.facebookUrl || ''} onChange={(e) => setSiteForm({ ...siteForm, facebookUrl: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label>Copyright Text</label>
              <input className={styles.input} value={siteForm.copyrightText || ''} onChange={(e) => setSiteForm({ ...siteForm, copyrightText: e.target.value })} />
            </div>
          </div>

          <div style={{ marginTop: '1rem', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <strong>Navigation Bar Links</strong>
              <button type="button" onClick={addNavLink} className={styles.btnSm}>+ Add Nav Link</button>
            </div>
            {(siteForm.navLinks || []).map((link, idx) => (
              <div key={idx} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                <input className={styles.input} value={link.name} onChange={(e) => updateNavLink(idx, 'name', e.target.value)} placeholder="Label" />
                <input className={styles.input} value={link.href} onChange={(e) => updateNavLink(idx, 'href', e.target.value)} placeholder="/path" />
                <button type="button" onClick={() => removeNavLink(idx)} className={`${styles.btnSm} ${styles.btnDanger}`}>Remove</button>
              </div>
            ))}
          </div>

          <button type="submit" className="btn btn-primary">Save Site Configuration</button>
        </form>
      )}
    </div>
  );
}
