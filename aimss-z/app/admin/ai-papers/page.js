"use client";
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/utils/api';
import styles from '../../lms.module.css';

export default function AdminAiPapersPage() {
  const [batches, setBatches] = useState([]);
  const [form, setForm] = useState({
    subject: 'Physics',
    topic: 'Mechanics & Kinematics',
    difficulty: 'G.C.E. A/L Standard',
    count: 10,
    language: 'English',
    overrideProvider: '',
    notebookContext: '',
  });
  const [batchId, setBatchId] = useState('');
  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [paper, setPaper] = useState(null);
  const [providerUsed, setProviderUsed] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    apiGet('/api/admin/batches').then((d) => {
      setBatches(d.batches || []);
      if (d.batches?.length > 0) setBatchId(d.batches[0].id);
    });
  }, []);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setGenerating(true);
    try {
      const payload = {
        ...form,
        overrideProvider: form.overrideProvider || undefined,
        notebookContext: form.notebookContext || undefined,
      };
      const res = await apiPost('/api/ai/generate-paper', payload);
      setPaper(res.paper);
      setProviderUsed(res.providerUsed);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handlePublishExam = async () => {
    if (!paper || !batchId) return;
    setPublishing(true);
    setError('');
    try {
      await apiPost('/api/ai/publish-exam', {
        batchId,
        title: paper.title,
        subject: paper.subject,
        durationMinutes: Math.max(15, paper.questions.length * 2),
        answerKey: paper.answerKey,
      });
      setNotice(`Published "${paper.title}" as an active OMR Exam!`);
    } catch (err) {
      setError(err.message);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 style={{ marginBottom: '0.2rem' }}>AI Question Paper &amp; OMR Generator</h1>
          <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>
            Generate A/L MCQs using Gemini, Ollama, GPT, Claude, Notebook sources, or Custom AI
          </p>
        </div>
      </div>

      {error && (
        <div className={styles.card} style={{ background: '#fee2e2', color: '#991b1b' }}>
          <strong>{error}</strong>
        </div>
      )}
      {notice && (
        <div className={styles.card} style={{ background: '#dcfce7', color: '#166534' }}>
          <strong>{notice}</strong>
        </div>
      )}

      <div className={styles.card}>
        <h3>Paper Configuration</h3>
        <form onSubmit={handleGenerate} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
          <div className={styles.field}>
            <label>Subject</label>
            <select className={styles.select} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
              <option value="Biology">Biology</option>
              <option value="Combined Maths">Combined Maths</option>
              <option value="Physics">Physics</option>
              <option value="Chemistry">Chemistry</option>
            </select>
          </div>
          <div className={styles.field}>
            <label>Topic / Unit</label>
            <input className={styles.input} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} required />
          </div>
          <div className={styles.field}>
            <label>Difficulty</label>
            <select className={styles.select} value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
              <option value="Foundation / Easy">Foundation / Easy</option>
              <option value="G.C.E. A/L Standard">G.C.E. A/L Standard</option>
              <option value="Challenge / Hard">Challenge / Hard</option>
            </select>
          </div>
          <div className={styles.field}>
            <label>Questions (1–50)</label>
            <input className={styles.input} type="number" min="1" max="50" value={form.count} onChange={(e) => setForm({ ...form, count: Number(e.target.value) })} required />
          </div>
          <div className={styles.field}>
            <label>Language</label>
            <select className={styles.select} value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
              <option value="English">English</option>
              <option value="Tamil">Tamil</option>
              <option value="Sinhala">Sinhala</option>
            </select>
          </div>
          <div className={styles.field}>
            <label>AI Provider Override (Optional)</label>
            <select className={styles.select} value={form.overrideProvider} onChange={(e) => setForm({ ...form, overrideProvider: e.target.value })}>
              <option value="">Use Default Configured Provider</option>
              <option value="gemini">Google Gemini</option>
              <option value="ollama">Local Ollama</option>
              <option value="gpt">OpenAI GPT</option>
              <option value="claude">Anthropic Claude</option>
              <option value="notebook">Notebook (Source-Grounded)</option>
              <option value="custom">Custom Endpoint</option>
            </select>
          </div>
          <div className={styles.field} style={{ gridColumn: '1 / -1' }}>
            <label>Notebook / Syllabus Notes Context (Optional — grounded source text)</label>
            <textarea
              className={styles.textarea}
              rows={2}
              value={form.notebookContext}
              onChange={(e) => setForm({ ...form, notebookContext: e.target.value })}
              placeholder="Paste NotebookLM notes or syllabus extract here..."
            />
          </div>
          <div>
            <button type="submit" className="btn btn-primary" disabled={generating}>
              {generating ? 'Generating MCQs...' : 'Generate AI Paper'}
            </button>
          </div>
        </form>
      </div>

      {paper && (
        <div className={styles.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ marginBottom: '0.2rem' }}>{paper.title}</h3>
              <span className={`${styles.badge} ${styles.badgeInfo}`}>Generated via: {providerUsed}</span>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <select className={styles.select} value={batchId} onChange={(e) => setBatchId(e.target.value)}>
                {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <button onClick={handlePublishExam} className="btn btn-primary" disabled={publishing}>
                {publishing ? 'Publishing...' : 'Publish as OMR Exam'}
              </button>
              <button onClick={() => window.print()} className="btn btn-secondary">
                Print Paper
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {paper.questions.map((q) => (
              <div key={q.number} style={{ padding: '1rem', borderRadius: '8px', border: '1px solid var(--gray-light)' }}>
                <strong>Q{q.number}. {q.question}</strong>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.4rem', marginTop: '0.5rem', fontSize: '0.9rem' }}>
                  {Object.entries(q.options || {}).map(([k, v]) => (
                    <div key={k} style={{ fontWeight: k === q.correctAnswer ? 700 : 400, color: k === q.correctAnswer ? '#16a34a' : 'inherit' }}>
                      ({k}) {v}
                    </div>
                  ))}
                </div>
                {q.explanation && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.82rem', opacity: 0.8 }}>
                    <strong>Key ({q.correctAnswer}):</strong> {q.explanation}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
