"use client";
import { useState, useEffect } from 'react';
import { apiGet, apiPost, apiPut } from '@/utils/api';
import { useTheme } from '@/app/context/ThemeContext';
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

export default function AdminAppearancePage() {
  const { theme, setThemeMode, appearance, applyAppearance } = useTheme();
  const [form, setForm] = useState(appearance);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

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
  }, []);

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

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 style={{ marginBottom: '0.2rem' }}>Appearance &amp; Custom Colors</h1>
          <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>
            Customize Light/Dark mode, brand colors, and background/text colors (presets or custom hex)
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => setThemeMode(theme === 'light' ? 'dark' : 'light')}
            className="btn btn-secondary"
          >
            Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode
          </button>
          <button
            onClick={() => selectPreset(PRESETS[1])}
            className="btn btn-primary"
          >
            Reset Defaults
          </button>
        </div>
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

      {/* AI Provider Configuration */}
      <div className={styles.card}>
        <h3>AI Integration &amp; Provider Configuration</h3>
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
    </div>
  );
}
