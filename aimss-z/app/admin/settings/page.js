"use client";
import { useState, useEffect } from 'react';
import { apiGet, apiPost, apiPut } from '@/utils/api';
import { useTheme } from '@/app/context/ThemeContext';
import { useAuth } from '@/app/context/AuthContext';
import { DEFAULT_MODULE_ACCESS, MODULE_CATALOG, PACKAGE_PRESETS } from '@/utils/modules';
import styles from '../../lms.module.css';

const PRESETS = [
  {
    presetName: 'PhysicsPro LMS',
    primaryColor: '#1E3A8A',
    secondaryColor: '#F97316',
    accentColor: '#F59E0B',
    lightBgColor: '#F1F5F9',
    lightTextColor: '#0F172A',
    darkBgColor: '#0F172A',
    darkTextColor: '#F8FAFC',
  },
  {
    presetName: 'AIMSS@Z Classic',
    primaryColor: '#004d4d',
    secondaryColor: '#800000',
    accentColor: '#ffd700',
    lightBgColor: '#f8f9fa',
    lightTextColor: '#333333',
    darkBgColor: '#1a1a1a',
    darkTextColor: '#e0e0e0',
  },
  {
    presetName: 'Emerald Academy',
    primaryColor: '#065f46',
    secondaryColor: '#1e293b',
    accentColor: '#f59e0b',
    lightBgColor: '#f0fdf4',
    lightTextColor: '#1e293b',
    darkBgColor: '#0f172a',
    darkTextColor: '#f1f5f9',
  },
  {
    presetName: 'Royal Indigo',
    primaryColor: '#3730a3',
    secondaryColor: '#be123c',
    accentColor: '#eab308',
    lightBgColor: '#eef2ff',
    lightTextColor: '#1e1b4b',
    darkBgColor: '#111827',
    darkTextColor: '#f9fafb',
  },
];

function ColorField({ label, value, onChange }) {
  return (
    <div className={styles.field}>
      <label>{label}</label>
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <input
          className={styles.input}
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value || '') ? value : '#004d4d'}
          onChange={(e) => onChange(e.target.value)}
          style={{ width: 52, height: 40, padding: 3, cursor: 'pointer' }}
        />
        <input
          className={styles.input}
          type="text"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#004d4d"
          style={{ flex: 1, fontFamily: 'monospace' }}
        />
      </div>
    </div>
  );
}

export default function AdminSettingsPage() {
  const { theme, setThemeMode, appearance, applyAppearance } = useTheme();
  const { refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState('packages');

  // Appearance state
  const [form, setForm] = useState(appearance);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  // Global Package & Module Access state
  const [moduleConfig, setModuleConfig] = useState(DEFAULT_MODULE_ACCESS);
  const [moduleStatus, setModuleStatus] = useState('');
  const [savingModules, setSavingModules] = useState(false);

  // Per-Teacher & Per-Student Access Control state
  const [usersList, setUsersList] = useState([]);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [userSearch, setUserSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [userTier, setUserTier] = useState('GLOBAL');
  const [userOverrides, setUserOverrides] = useState({});
  const [userAccessStatus, setUserAccessStatus] = useState('');
  const [savingUserAccess, setSavingUserAccess] = useState(false);

  // AI Provider state
  const [aiConfig, setAiConfig] = useState({
    provider: 'gemini',
    geminiApiKey: '',
    geminiModel: 'gemini-2.5-flash',
    ollamaBaseUrl: 'http://ollama:11434',
    ollamaModel: 'qwen3:8b',
    openaiApiKey: '',
    openaiModel: 'gpt-4o-mini',
    claudeApiKey: '',
    claudeModel: 'claude-3-5-haiku-latest',
    notebookEngine: 'gemini',
    notebookSources: '',
    customBaseUrl: '',
    customApiKey: '',
    customModel: '',
    fallbackToOllama: false,
    enableStudentTutor: true,
  });
  const [aiStatus, setAiStatus] = useState('');

  useEffect(() => {
    setForm(appearance);
  }, [appearance]);

  useEffect(() => {
    apiGet('/api/ai/config')
      .then((res) => {
        if (res?.config) setAiConfig((prev) => ({ ...prev, ...res.config }));
      })
      .catch(() => {});

    apiGet('/api/admin/module-access')
      .then((res) => {
        if (res?.modules) {
          setModuleConfig({
            packageName: res.packageName || 'Enterprise',
            modules: { ...DEFAULT_MODULE_ACCESS.modules, ...res.modules },
          });
        }
      })
      .catch(() => {});

    apiGet('/api/admin/user-access')
      .then((res) => {
        if (Array.isArray(res?.users)) {
          setUsersList(res.users);
        }
      })
      .catch(() => {});
  }, []);

  const applyPackagePreset = (preset) => {
    setModuleConfig({
      packageName: preset.name,
      modules: { ...preset.modules },
    });
    setModuleStatus('');
  };

  const toggleGlobalModule = (key) => {
    setModuleConfig((prev) => ({
      packageName: 'Custom',
      modules: {
        ...prev.modules,
        [key]: !prev.modules[key],
      },
    }));
    setModuleStatus('');
  };

  const handleSaveModules = async () => {
    setSavingModules(true);
    setModuleStatus('');
    try {
      const updated = await apiPut('/api/admin/module-access', moduleConfig);
      setModuleConfig(updated);
      await refreshUser();
      setModuleStatus(`Saved! Active package: ${updated.packageName}.`);
    } catch (err) {
      setModuleStatus(`Error: ${err.message}`);
    } finally {
      setSavingModules(false);
    }
  };

  const selectUserForAccess = (u) => {
    setSelectedUser(u);
    setUserTier(u.packageTier || 'GLOBAL');
    setUserOverrides(u.featureOverrides && typeof u.featureOverrides === 'object' ? { ...u.featureOverrides } : {});
    setUserAccessStatus('');
  };

  const handleUserTierChange = (tier) => {
    setUserTier(tier);
    setUserAccessStatus('');
  };

  const toggleUserOverride = (key, currentEffective) => {
    setUserOverrides((prev) => {
      const next = { ...prev };
      if (typeof next[key] === 'boolean') {
        next[key] = !next[key];
      } else {
        next[key] = !currentEffective;
      }
      return next;
    });
    setUserAccessStatus('');
  };

  const resetUserOverrides = () => {
    setUserOverrides({});
    setUserTier('GLOBAL');
    setUserAccessStatus('');
  };

  const getPreviewEffective = (key) => {
    if (typeof userOverrides[key] === 'boolean') return userOverrides[key];
    const preset = PACKAGE_PRESETS.find((p) => p.id === userTier);
    if (preset) return preset.modules[key] !== false;
    return moduleConfig.modules[key] !== false;
  };

  const handleSaveUserAccess = async () => {
    if (!selectedUser) return;
    setSavingUserAccess(true);
    setUserAccessStatus('');
    try {
      const res = await apiPut(`/api/admin/user-access/${selectedUser.id}`, {
        packageTier: userTier,
        featureOverrides: userOverrides,
      });
      if (res?.user) {
        setUsersList((prev) => prev.map((item) => (item.id === res.user.id ? res.user : item)));
        setSelectedUser(res.user);
        setUserTier(res.user.packageTier || 'GLOBAL');
        setUserOverrides(res.user.featureOverrides || {});
      }
      setUserAccessStatus(`Updated access for ${selectedUser.fullName}!`);
    } catch (err) {
      setUserAccessStatus(`Error: ${err.message}`);
    } finally {
      setSavingUserAccess(false);
    }
  };

  const handleSaveAi = async (e) => {
    e.preventDefault();
    setAiStatus('');
    try {
      const res = await apiPut('/api/ai/config', aiConfig);
      if (res?.config) setAiConfig((prev) => ({ ...prev, ...res.config }));
      setAiStatus('AI provider settings saved!');
    } catch (err) {
      setAiStatus(`Error: ${err.message}`);
    }
  };

  const handleTestAi = async () => {
    setAiStatus('Testing AI connection...');
    try {
      const res = await apiPost('/api/ai/test', { provider: aiConfig.provider });
      setAiStatus(`Success (${res.providerUsed}): ${res.reply}`);
    } catch (err) {
      setAiStatus(`Test failed: ${err.message}`);
    }
  };

  const updateColor = (key, val) => {
    const next = { ...form, presetName: 'Custom', [key]: val };
    setForm(next);
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      applyAppearance(next);
    }
  };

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
      setNotice('Custom appearance colors saved for all users!');
    } catch (err) {
      setNotice(`Saved locally (${err.message})`);
    } finally {
      setSaving(false);
    }
  };

  const filteredUsers = usersList.filter((u) => {
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return (
      (u.fullName || '').toLowerCase().includes(q) ||
      (u.identifier || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q)
    );
  });

  const enabledCount = MODULE_CATALOG.filter((m) => moduleConfig.modules[m.key] !== false).length;

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 style={{ marginBottom: '0.2rem' }}>Settings, Packages &amp; Access Control</h1>
          <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>
            Configure Normal / Premium / Enterprise packages, per-teacher &amp; per-student feature access, Appearance, and AI Providers
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => setThemeMode(theme === 'light' ? 'dark' : 'light')}
            className="btn btn-secondary"
          >
            Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode
          </button>
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
        {[
          { id: 'packages', label: '📦 Packages & Modules' },
          { id: 'users', label: '👥 Teacher & Student Access' },
          { id: 'appearance', label: '🎨 Appearance & Colors' },
          { id: 'ai', label: '🤖 AI Package & Providers' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={activeTab === tab.id ? 'btn btn-primary' : 'btn btn-secondary'}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PACKAGES & GLOBAL MODULE ACCESS */}
      {activeTab === 'packages' && (
        <div>
          <div className={styles.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
              <div>
                <h3 style={{ marginBottom: '0.2rem' }}>Package Tier Presets (Normal / Premium / Enterprise)</h3>
                <p style={{ fontSize: '0.86rem', opacity: 0.8 }}>
                  Active Plan: <strong>{moduleConfig.packageName}</strong> ({enabledCount}/{MODULE_CATALOG.length} modules enabled)
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSaveModules}
                disabled={savingModules}
              >
                {savingModules ? 'Saving...' : 'Save Package Settings'}
              </button>
            </div>

            {moduleStatus && (
              <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', background: '#dcfce7', color: '#166534', marginBottom: '1rem', fontSize: '0.88rem' }}>
                <strong>{moduleStatus}</strong>
              </div>
            )}

            <div className={styles.statsGrid} style={{ marginBottom: 0 }}>
              {PACKAGE_PRESETS.map((preset) => {
                const isSelected = moduleConfig.packageName.toLowerCase() === preset.name.toLowerCase();
                return (
                  <div
                    key={preset.id}
                    onClick={() => applyPackagePreset(preset)}
                    style={{
                      padding: '1.1rem',
                      borderRadius: '12px',
                      cursor: 'pointer',
                      border: isSelected ? '2px solid var(--primary-color)' : '1px solid var(--border-color)',
                      background: isSelected ? 'var(--primary-soft)' : 'var(--surface-elevated)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                      <strong style={{ fontSize: '1.05rem' }}>{preset.name} Package</strong>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.2rem 0.55rem', borderRadius: '999px', background: 'var(--primary-color)', color: '#fff' }}>
                        {preset.badge}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.83rem', opacity: 0.85, lineHeight: 1.45 }}>{preset.summary}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={styles.card}>
            <h3 style={{ marginBottom: '0.25rem' }}>Individual Module Toggles</h3>
            <p style={{ fontSize: '0.86rem', opacity: 0.8, marginBottom: '1rem' }}>
              Enable or disable specific LMS modules globally across the platform.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '0.85rem' }}>
              {MODULE_CATALOG.map((mod) => {
                const enabled = moduleConfig.modules[mod.key] !== false;
                return (
                  <div
                    key={mod.key}
                    onClick={() => toggleGlobalModule(mod.key)}
                    style={{
                      padding: '0.95rem',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      border: enabled ? '1.5px solid var(--primary-color)' : '1px solid var(--border-color)',
                      background: enabled ? 'var(--surface)' : 'var(--surface-elevated)',
                      opacity: enabled ? 1 : 0.72,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <div>
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', opacity: 0.7 }}>
                          {mod.category}
                        </span>
                        <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{mod.label}</div>
                      </div>
                      <input type="checkbox" checked={enabled} readOnly style={{ width: 18, height: 18, cursor: 'pointer' }} />
                    </div>
                    <p style={{ fontSize: '0.8rem', opacity: 0.8, lineHeight: 1.4 }}>{mod.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PER-TEACHER & PER-STUDENT ACCESS CONTROL */}
      {activeTab === 'users' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 380px) 1fr', gap: '1rem', alignItems: 'start' }}>
          <div className={styles.card} style={{ marginBottom: 0 }}>
            <h3 style={{ marginBottom: '0.5rem' }}>Select Teacher or Student</h3>
            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.65rem' }}>
              {[
                { id: 'ALL', label: 'All' },
                { id: 'TEACHER', label: 'Teachers' },
                { id: 'STUDENT', label: 'Students' },
                { id: 'ADMIN', label: 'Admins' },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRoleFilter(r.id)}
                  className={roleFilter === r.id ? 'btn btn-primary' : 'btn btn-secondary'}
                  style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem' }}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <input
              className={styles.input}
              placeholder="Search name, ID, or email..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              style={{ marginBottom: '0.75rem' }}
            />
            <div style={{ maxHeight: 440, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {filteredUsers.map((u) => {
                const isSel = selectedUser?.id === u.id;
                const overrideCount = Object.keys(u.featureOverrides || {}).length;
                return (
                  <div
                    key={u.id}
                    onClick={() => selectUserForAccess(u)}
                    style={{
                      padding: '0.7rem 0.8rem',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      border: isSel ? '2px solid var(--primary-color)' : '1px solid var(--border-color)',
                      background: isSel ? 'var(--primary-soft)' : 'var(--surface-elevated)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                      <strong style={{ fontSize: '0.88rem' }}>{u.fullName}</strong>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.45rem', borderRadius: '6px', background: 'var(--gray-light)' }}>
                        {u.role}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.77rem', opacity: 0.78, marginTop: '0.15rem' }}>
                      {u.identifier} • Plan: <strong>{u.packageTier || 'GLOBAL'}</strong>
                      {overrideCount > 0 ? ` (${overrideCount} custom)` : ''}
                    </div>
                  </div>
                );
              })}
              {filteredUsers.length === 0 && (
                <p style={{ fontSize: '0.85rem', opacity: 0.7 }}>No matching teachers or students found.</p>
              )}
            </div>
          </div>

          <div className={styles.card} style={{ marginBottom: 0 }}>
            {!selectedUser ? (
              <div style={{ padding: '2rem 1rem', textAlign: 'center', opacity: 0.75 }}>
                <h3>Choose a Teacher or Student</h3>
                <p style={{ fontSize: '0.88rem', marginTop: '0.35rem' }}>
                  Select any user on the left to assign a <strong>Normal / Premium / Enterprise</strong> package or remove specific features just for that user.
                </p>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                  <div>
                    <h3 style={{ marginBottom: '0.15rem' }}>{selectedUser.fullName}</h3>
                    <p style={{ fontSize: '0.84rem', opacity: 0.8 }}>
                      {selectedUser.role} • {selectedUser.identifier} {selectedUser.stream ? `• ${selectedUser.stream}` : ''}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button type="button" className="btn btn-secondary" onClick={resetUserOverrides}>
                      Reset to Global
                    </button>
                    <button type="button" className="btn btn-primary" onClick={handleSaveUserAccess} disabled={savingUserAccess}>
                      {savingUserAccess ? 'Saving...' : 'Save User Access'}
                    </button>
                  </div>
                </div>

                {userAccessStatus && (
                  <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', background: '#dcfce7', color: '#166534', marginBottom: '1rem', fontSize: '0.88rem' }}>
                    <strong>{userAccessStatus}</strong>
                  </div>
                )}

                <div className={styles.field} style={{ maxWidth: 320, marginBottom: '1.1rem' }}>
                  <label>Assigned Package for {selectedUser.fullName}</label>
                  <select className={styles.select} value={userTier} onChange={(e) => handleUserTierChange(e.target.value)}>
                    <option value="GLOBAL">Inherit Global Package ({moduleConfig.packageName})</option>
                    <option value="NORMAL">Normal Package</option>
                    <option value="PREMIUM">Premium Package</option>
                    <option value="ENTERPRISE">Enterprise Package</option>
                  </select>
                </div>

                <h4 style={{ marginBottom: '0.5rem' }}>Feature Overrides (Click to Allow / Remove)</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '0.65rem' }}>
                  {MODULE_CATALOG.map((mod) => {
                    const effective = getPreviewEffective(mod.key);
                    const hasOverride = typeof userOverrides[mod.key] === 'boolean';
                    return (
                      <div
                        key={mod.key}
                        onClick={() => toggleUserOverride(mod.key, effective)}
                        style={{
                          padding: '0.75rem 0.85rem',
                          borderRadius: '9px',
                          cursor: 'pointer',
                          border: effective ? '1.5px solid var(--primary-color)' : '1px solid #ef4444',
                          background: effective ? 'var(--surface-elevated)' : 'rgba(239, 68, 68, 0.08)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.5rem',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{mod.label}</div>
                          <div style={{ fontSize: '0.73rem', opacity: 0.78 }}>
                            {effective ? 'Allowed' : 'Removed'} {hasOverride ? '(Custom Override)' : '(From Package)'}
                          </div>
                        </div>
                        <input type="checkbox" checked={effective} readOnly style={{ width: 17, height: 17, cursor: 'pointer' }} />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: APPEARANCE & CUSTOM COLORS */}
      {activeTab === 'appearance' && (
        <div>
          {notice && (
            <div className={styles.card} style={{ background: '#dcfce7', color: '#166534' }}>
              <strong>{notice}</strong>
            </div>
          )}

          <div className={styles.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3>One-Click Theme Presets</h3>
              <button onClick={() => selectPreset(PRESETS[1])} className="btn btn-secondary">
                Reset Defaults
              </button>
            </div>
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
            <h3>Custom Editable Appearance Colors</h3>
            <form onSubmit={handleSave} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
              <ColorField label="Primary Brand Color" value={form.primaryColor} onChange={(v) => updateColor('primaryColor', v)} />
              <ColorField label="Secondary / Action Color" value={form.secondaryColor} onChange={(v) => updateColor('secondaryColor', v)} />
              <ColorField label="Accent Color" value={form.accentColor} onChange={(v) => updateColor('accentColor', v)} />
              <ColorField label="Light Mode Background" value={form.lightBgColor} onChange={(v) => updateColor('lightBgColor', v)} />
              <ColorField label="Light Mode Text" value={form.lightTextColor} onChange={(v) => updateColor('lightTextColor', v)} />
              <ColorField label="Dark Mode Background" value={form.darkBgColor} onChange={(v) => updateColor('darkBgColor', v)} />
              <ColorField label="Dark Mode Text" value={form.darkTextColor} onChange={(v) => updateColor('darkTextColor', v)} />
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
      )}

      {/* TAB 4: AI PACKAGE & PROVIDER CONFIGURATION */}
      {activeTab === 'ai' && (
        <div className={styles.card}>
          <h3>AI Package &amp; Provider Configuration</h3>
          <p style={{ fontSize: '0.88rem', opacity: 0.8, marginBottom: '1rem' }}>
            Configure Gemini, Ollama, GPT (OpenAI), Claude (Anthropic), NotebookLM Knowledge Base, or Custom OpenAI-compatible AI
          </p>

          {aiStatus && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', background: 'var(--gray-light)', marginBottom: '1rem', fontSize: '0.88rem' }}>
              <strong>{aiStatus}</strong>
            </div>
          )}

          <form onSubmit={handleSaveAi} className={styles.formGrid}>
            <div className={styles.field}>
              <label>Active AI Provider</label>
              <select className={styles.select} value={aiConfig.provider} onChange={(e) => setAiConfig({ ...aiConfig, provider: e.target.value })}>
                <option value="gemini">Google Gemini</option>
                <option value="ollama">Ollama (Local / OCI VPS)</option>
                <option value="gpt">OpenAI GPT</option>
                <option value="claude">Anthropic Claude</option>
                <option value="notebook">Notebook (Syllabus / NotebookLM Grounded)</option>
                <option value="custom">Custom OpenAI-Compatible Endpoint</option>
              </select>
            </div>

            <div className={styles.field}>
              <label>Gemini API Key</label>
              <input className={styles.input} type="password" value={aiConfig.geminiApiKey} onChange={(e) => setAiConfig({ ...aiConfig, geminiApiKey: e.target.value })} placeholder="AIza..." />
            </div>
            <div className={styles.field}>
              <label>Gemini Model</label>
              <input className={styles.input} value={aiConfig.geminiModel} onChange={(e) => setAiConfig({ ...aiConfig, geminiModel: e.target.value })} />
            </div>

            <div className={styles.field}>
              <label>OpenAI (GPT) API Key</label>
              <input className={styles.input} type="password" value={aiConfig.openaiApiKey} onChange={(e) => setAiConfig({ ...aiConfig, openaiApiKey: e.target.value })} placeholder="sk-..." />
            </div>
            <div className={styles.field}>
              <label>GPT Model</label>
              <input className={styles.input} value={aiConfig.openaiModel} onChange={(e) => setAiConfig({ ...aiConfig, openaiModel: e.target.value })} />
            </div>

            <div className={styles.field}>
              <label>Claude API Key</label>
              <input className={styles.input} type="password" value={aiConfig.claudeApiKey} onChange={(e) => setAiConfig({ ...aiConfig, claudeApiKey: e.target.value })} placeholder="sk-ant-..." />
            </div>
            <div className={styles.field}>
              <label>Claude Model</label>
              <input className={styles.input} value={aiConfig.claudeModel} onChange={(e) => setAiConfig({ ...aiConfig, claudeModel: e.target.value })} />
            </div>

            <div className={styles.field}>
              <label>Ollama Base URL</label>
              <input className={styles.input} value={aiConfig.ollamaBaseUrl} onChange={(e) => setAiConfig({ ...aiConfig, ollamaBaseUrl: e.target.value })} placeholder="http://ollama:11434" />
            </div>
            <div className={styles.field}>
              <label>Ollama Model</label>
              <input className={styles.input} value={aiConfig.ollamaModel} onChange={(e) => setAiConfig({ ...aiConfig, ollamaModel: e.target.value })} />
            </div>

            <div className={styles.field}>
              <label>Custom Endpoint Base URL</label>
              <input className={styles.input} value={aiConfig.customBaseUrl} onChange={(e) => setAiConfig({ ...aiConfig, customBaseUrl: e.target.value })} placeholder="https://openrouter.ai/api/v1" />
            </div>
            <div className={styles.field}>
              <label>Custom API Key</label>
              <input className={styles.input} type="password" value={aiConfig.customApiKey} onChange={(e) => setAiConfig({ ...aiConfig, customApiKey: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label>Custom Model</label>
              <input className={styles.input} value={aiConfig.customModel} onChange={(e) => setAiConfig({ ...aiConfig, customModel: e.target.value })} placeholder="meta-llama/llama-3.1-70b" />
            </div>

            <div className={styles.field}>
              <label>Notebook Underlying Engine</label>
              <select className={styles.select} value={aiConfig.notebookEngine} onChange={(e) => setAiConfig({ ...aiConfig, notebookEngine: e.target.value })}>
                <option value="gemini">Gemini</option>
                <option value="gpt">GPT</option>
                <option value="claude">Claude</option>
                <option value="ollama">Ollama</option>
                <option value="custom">Custom</option>
              </select>
            </div>

            <div className={styles.field} style={{ gridColumn: '1 / -1' }}>
              <label>Notebook / Syllabus Knowledge Base Sources (Optional)</label>
              <textarea className={styles.textarea} rows={3} value={aiConfig.notebookSources} onChange={(e) => setAiConfig({ ...aiConfig, notebookSources: e.target.value })} placeholder="Paste NotebookLM exported notes or A/L syllabus summaries..." />
            </div>

            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                <input type="checkbox" checked={Boolean(aiConfig.fallbackToOllama)} onChange={(e) => setAiConfig({ ...aiConfig, fallbackToOllama: e.target.checked })} />
                Fallback to Ollama if primary provider fails
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                <input type="checkbox" checked={Boolean(aiConfig.enableStudentTutor)} onChange={(e) => setAiConfig({ ...aiConfig, enableStudentTutor: e.target.checked })} />
                Enable Student AI Study Tutor
              </label>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-primary">Save AI Settings</button>
              <button type="button" onClick={handleTestAi} className="btn btn-secondary">Test AI Connection</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
