"use client";
import { useState, useEffect } from 'react';
import { apiPut } from '@/utils/api';
import { useTheme } from '@/app/context/ThemeContext';
import styles from '../../lms.module.css';

const PRESETS = [
  {
    presetName: 'PhysicsPro LMS',
    primaryColor: '#1E3A8A',
    secondaryColor: '#F97316',
    accentColor: '#F59E0B',
  },
  {
    presetName: 'AIMSS@Z Classic',
    primaryColor: '#004d4d',
    secondaryColor: '#800000',
    accentColor: '#ffd700',
  },
  {
    presetName: 'Emerald Academy',
    primaryColor: '#065f46',
    secondaryColor: '#1e293b',
    accentColor: '#f59e0b',
  },
  {
    presetName: 'Royal Indigo',
    primaryColor: '#3730a3',
    secondaryColor: '#be123c',
    accentColor: '#eab308',
  },
];

export default function AdminAppearancePage() {
  const { theme, setThemeMode, appearance, applyAppearance } = useTheme();
  const [form, setForm] = useState(appearance);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(appearance);
  }, [appearance]);

  const selectPreset = (preset) => {
    const next = { ...form, ...preset };
    setForm(next);
    applyAppearance(next);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      const res = await apiPut('/api/admin/appearance', form);
      applyAppearance(res.appearance);
      setNotice('Appearance settings saved for all users!');
    } catch (err) {
      setNotice(`Saved locally (${err.message})`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 style={{ marginBottom: '0.2rem' }}>Appearance &amp; Theme Customizer</h1>
          <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>
            Customize Light/Dark mode and brand colors (including PhysicsPro LMS Navy &amp; Orange)
          </p>
        </div>
        <button
          onClick={() => setThemeMode(theme === 'light' ? 'dark' : 'light')}
          className="btn btn-secondary"
        >
          Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode
        </button>
      </div>

      {notice && (
        <div className={styles.card} style={{ background: '#dcfce7', color: '#166534' }}>
          <strong>{notice}</strong>
        </div>
      )}

      <div className={styles.card}>
        <h3>One-Click Theme Presets</h3>
        <div className={styles.statsGrid} style={{ marginTop: '0.75rem', marginBottom: 0 }}>
          {PRESETS.map((p) => (
            <div
              key={p.presetName}
              onClick={() => selectPreset(p)}
              style={{
                padding: '1rem',
                borderRadius: '10px',
                cursor: 'pointer',
                border: form.presetName === p.presetName ? `2px solid ${p.primaryColor}` : '1px solid var(--gray-light)',
              }}
            >
              <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.5rem' }}>
                <span style={{ width: 22, height: 22, borderRadius: '50%', background: p.primaryColor }} />
                <span style={{ width: 22, height: 22, borderRadius: '50%', background: p.secondaryColor }} />
                <span style={{ width: 22, height: 22, borderRadius: '50%', background: p.accentColor }} />
              </div>
              <strong>{p.presetName}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.card}>
        <h3>Custom Colors &amp; Default Mode</h3>
        <form onSubmit={handleSave} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
          <div className={styles.field}>
            <label>Primary Color</label>
            <input
              className={styles.input}
              type="color"
              value={form.primaryColor}
              onChange={(e) => {
                const next = { ...form, presetName: 'Custom', primaryColor: e.target.value };
                setForm(next);
                applyAppearance(next);
              }}
              style={{ height: 42, padding: 4 }}
            />
          </div>
          <div className={styles.field}>
            <label>Secondary / Action Color</label>
            <input
              className={styles.input}
              type="color"
              value={form.secondaryColor}
              onChange={(e) => {
                const next = { ...form, presetName: 'Custom', secondaryColor: e.target.value };
                setForm(next);
                applyAppearance(next);
              }}
              style={{ height: 42, padding: 4 }}
            />
          </div>
          <div className={styles.field}>
            <label>Accent Color</label>
            <input
              className={styles.input}
              type="color"
              value={form.accentColor}
              onChange={(e) => {
                const next = { ...form, presetName: 'Custom', accentColor: e.target.value };
                setForm(next);
                applyAppearance(next);
              }}
              style={{ height: 42, padding: 4 }}
            />
          </div>
          <div className={styles.field}>
            <label>Default Theme Mode</label>
            <select
              className={styles.select}
              value={form.defaultTheme}
              onChange={(e) => {
                setForm({ ...form, defaultTheme: e.target.value });
                setThemeMode(e.target.value);
              }}
            >
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
            </select>
          </div>
          <div className={styles.field}>
            <label>Platform Brand Name</label>
            <input
              className={styles.input}
              value={form.brandName}
              onChange={(e) => setForm({ ...form, brandName: e.target.value })}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '0.8rem' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Appearance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
