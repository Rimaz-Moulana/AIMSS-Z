"use client";
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiPatch, apiDelete } from '@/utils/api';
import styles from '../../lms.module.css';

export default function AdminExamsPage() {
  const [exams, setExams] = useState([]);
  const [batches, setBatches] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [form, setForm] = useState({
    batchId: '',
    title: '',
    subject: 'Physics',
    durationMinutes: 60,
    marksPerCorrect: 1,
    negativeMarks: 0,
    answerKeyText: 'A,B,C,D,E',
    opensAt: new Date(Date.now() - 3600 * 1000).toISOString().slice(0, 16),
    closesAt: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 16),
  });
  const [paperFile, setPaperFile] = useState(null);

  const load = async () => {
    const [e, b] = await Promise.all([apiGet('/api/admin/exams'), apiGet('/api/admin/batches')]);
    setExams(e.exams);
    setBatches(b.batches);
    if (!form.batchId && b.batches.length > 0) setForm((f) => ({ ...f, batchId: b.batches[0].id }));
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    const keyArray = form.answerKeyText
      .split(/[\s,]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const fd = new FormData();
    fd.append('batchId', form.batchId);
    fd.append('title', form.title);
    fd.append('subject', form.subject);
    fd.append('durationMinutes', String(form.durationMinutes));
    fd.append('marksPerCorrect', String(form.marksPerCorrect));
    fd.append('negativeMarks', String(form.negativeMarks));
    fd.append('opensAt', new Date(form.opensAt).toISOString());
    fd.append('closesAt', new Date(form.closesAt).toISOString());
    fd.append('answerKey', JSON.stringify(keyArray));
    fd.append('isPublished', 'true');
    if (paperFile) fd.append('paper', paperFile);

    await apiPost('/api/admin/exams', fd);
    setForm({ ...form, title: '' });
    setPaperFile(null);
    load();
  };

  const toggleRelease = async (id) => {
    await apiPatch(`/api/admin/exams/${id}/release-results`, {});
    load();
  };

  const viewAnalytics = async (id) => {
    const data = await apiGet(`/api/admin/exams/${id}/analytics`);
    setAnalytics(data);
  };

  const sendParentWhatsApp = (student, examTitle) => {
    if (!student.parentPhone) return alert('No parent phone recorded for this student.');
    const clean = student.parentPhone.replace(/[^0-9]/g, '').replace(/^0/, '94');
    const msg = encodeURIComponent(
      `AIMSS@Z Progress Update: ${student.fullName} (${student.identifier}) scored ${student.score}/${student.maxScore} (Rank #${student.rank}) in ${examTitle}.`
    );
    window.open(`https://wa.me/${clean}?text=${msg}`, '_blank');
  };

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1>Exams &amp; OMR Analytics</h1>
      </div>

      <div className={styles.card}>
        <h3>Create Exam</h3>
        <form onSubmit={handleCreate} className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
          <div className={styles.field}>
            <label>Batch</label>
            <select className={styles.select} value={form.batchId} onChange={(e) => setForm({ ...form, batchId: e.target.value })} required>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div className={styles.field}>
            <label>Exam Title</label>
            <input className={styles.input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Unit 01 MCQ Test" required />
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
            <label>Duration (mins)</label>
            <input className={styles.input} type="number" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} required />
          </div>
          <div className={styles.field}>
            <label>Marks / Correct</label>
            <input className={styles.input} type="number" step="0.25" value={form.marksPerCorrect} onChange={(e) => setForm({ ...form, marksPerCorrect: Number(e.target.value) })} required />
          </div>
          <div className={styles.field}>
            <label>Negative Marks</label>
            <input className={styles.input} type="number" step="0.25" value={form.negativeMarks} onChange={(e) => setForm({ ...form, negativeMarks: Number(e.target.value) })} required />
          </div>
          <div className={styles.field}>
            <label>Opens At</label>
            <input className={styles.input} type="datetime-local" value={form.opensAt} onChange={(e) => setForm({ ...form, opensAt: e.target.value })} required />
          </div>
          <div className={styles.field}>
            <label>Closes At</label>
            <input className={styles.input} type="datetime-local" value={form.closesAt} onChange={(e) => setForm({ ...form, closesAt: e.target.value })} required />
          </div>
          <div className={styles.field}>
            <label>Question Paper PDF (Optional)</label>
            <input className={styles.input} type="file" accept="application/pdf" onChange={(e) => setPaperFile(e.target.files?.[0] || null)} />
          </div>
          <div className={styles.field} style={{ gridColumn: '1 / -1' }}>
            <label>OMR Answer Key (comma-separated, e.g. A,B,C,D,E)</label>
            <textarea className={styles.textarea} rows={2} value={form.answerKeyText} onChange={(e) => setForm({ ...form, answerKeyText: e.target.value })} required />
          </div>
          <div>
            <button type="submit" className="btn btn-primary">Publish Exam</button>
          </div>
        </form>
      </div>

      <div className={styles.card}>
        <h3>All Exams</h3>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Title</th>
                <th>Batch</th>
                <th>Questions</th>
                <th>Attempts</th>
                <th>Results</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {exams.map((ex) => (
                <tr key={ex.id}>
                  <td><strong>{ex.title}</strong> ({ex.subject})</td>
                  <td>{ex.batch?.name}</td>
                  <td>{ex.totalQuestions}</td>
                  <td>{ex._count?.attempts || 0}</td>
                  <td>
                    <span className={`${styles.badge} ${ex.resultsReleased ? styles.badgeSuccess : styles.badgeWarn}`}>
                      {ex.resultsReleased ? 'Released' : 'Hidden'}
                    </span>
                  </td>
                  <td style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <button onClick={() => toggleRelease(ex.id)} className={styles.btnSm}>
                      {ex.resultsReleased ? 'Hide Results' : 'Release Results'}
                    </button>
                    <button onClick={() => viewAnalytics(ex.id)} className={`${styles.btnSm} ${styles.btnSecondary}`}>
                      Analytics
                    </button>
                    <button onClick={() => apiDelete(`/api/admin/exams/${ex.id}`).then(load)} className={`${styles.btnSm} ${styles.btnDanger}`}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {analytics && (
        <div className={styles.card}>
          <h3>Analytics: {analytics.exam.title}</h3>
          <p style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>
            Attempts: <strong>{analytics.summary.totalAttempts}</strong> • Average Score: <strong>{analytics.summary.avgScore}</strong> • Highest Score: <strong>{analytics.summary.highestScore}</strong>
          </p>

          <div className={styles.gridTwo}>
            <div>
              <h4>Student Rankings</h4>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Student</th>
                      <th>Score</th>
                      <th>Parent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.rankings.map((r) => (
                      <tr key={r.studentId}>
                        <td>#{r.rank}</td>
                        <td>{r.fullName} ({r.identifier})</td>
                        <td>{r.score} / {r.maxScore}</td>
                        <td>
                          <button onClick={() => sendParentWhatsApp(r, analytics.exam.title)} className={styles.btnSm}>
                            WhatsApp Parent
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h4>Most-Missed Questions</h4>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Q#</th>
                      <th>Key</th>
                      <th>Miss Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.questionStats.map((q) => (
                      <tr key={q.questionNumber}>
                        <td>Q{q.questionNumber}</td>
                        <td>{q.expected}</td>
                        <td>{q.missRate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
