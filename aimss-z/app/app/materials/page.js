"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiGet, apiPost, downloadAuthBlob } from '@/utils/api';
import styles from '../../lms.module.css';

const SUBJECT_ICONS = {
  Biology: '🧬',
  'Combined Maths': '📐',
  Physics: '⚛️',
  Chemistry: '🧪',
};

function toEmbedUrl(url) {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;
    }
    const v = u.searchParams.get('v');
    if (v) return `https://www.youtube.com/embed/${v}`;
  } catch {
    // ignore
  }
  return url;
}

export default function StudentMaterialsPage() {
  const [stream, setStream] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectName, setSelectedSubjectName] = useState(null);
  const [activeTab, setActiveTab] = useState('notes'); // 'notes' | 'videos' | 'papers' | 'tutor'
  const [activeVideo, setActiveVideo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tutorQuestion, setTutorQuestion] = useState('');
  const [tutorReply, setTutorReply] = useState('');
  const [tutorLoading, setTutorLoading] = useState(false);

  const askTutor = async (e) => {
    e.preventDefault();
    if (!tutorQuestion.trim() || !selectedSubjectName) return;
    setTutorLoading(true);
    setTutorReply('');
    try {
      const res = await apiPost('/api/ai/tutor', { subject: selectedSubjectName, question: tutorQuestion });
      setTutorReply(res.reply);
    } catch (err) {
      setTutorReply(`Error: ${err.message}`);
    } finally {
      setTutorLoading(false);
    }
  };

  const load = async () => {
    try {
      const data = await apiGet('/api/student/subjects');
      setStream(data.stream || '');
      setSubjects(data.subjects || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const selectedSubject = subjects.find((s) => s.subject === selectedSubjectName) || null;

  const openSubject = (subObj) => {
    setSelectedSubjectName(subObj.subject);
    setActiveTab('notes');
    setActiveVideo(subObj.videos?.[0] || null);
  };

  const handleDownloadMaterial = async (id, fileName) => {
    const blob = await downloadAuthBlob(`/api/student/materials/${id}/download`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || 'material.pdf';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadExamPaper = async (examId, title) => {
    const blob = await downloadAuthBlob(`/api/student/exams/${examId}/paper`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title || 'exam-paper'}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleVideoComplete = async (video) => {
    const nextCompleted = !video.completed;
    await apiPost(`/api/student/videos/${video.id}/progress`, {
      watchedSeconds: video.watchedSeconds || 0,
      completed: nextCompleted,
    });
    setSubjects((prev) =>
      prev.map((s) =>
        s.subject === selectedSubjectName
          ? {
              ...s,
              videos: s.videos.map((v) => (v.id === video.id ? { ...v, completed: nextCompleted } : v)),
            }
          : s
      )
    );
    if (activeVideo?.id === video.id) {
      setActiveVideo({ ...activeVideo, completed: nextCompleted });
    }
  };

  if (loading) return <div className={styles.card}>Loading your stream subjects...</div>;

  // ── View 1: 3 Subject Cards for Student's Stream ──────────────────────────
  if (!selectedSubject) {
    return (
      <div>
        <div className={styles.pageHeader}>
          <div>
            <h1 style={{ marginBottom: '0.25rem' }}>My Subjects &amp; Study Materials</h1>
            <p style={{ opacity: 0.8, fontSize: '0.92rem' }}>
              Stream: <strong>{stream || 'All Subjects'}</strong> — Click a subject card to open Notes, Videos, and Paper PDFs
            </p>
          </div>
        </div>

        <div className={styles.statsGrid} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
          {subjects.map((sub) => (
            <div
              key={sub.subject}
              onClick={() => openSubject(sub)}
              className={styles.card}
              style={{
                cursor: 'pointer',
                borderTop: '4px solid var(--primary-color)',
                transition: 'transform 0.15s ease',
                marginBottom: 0,
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>
                {SUBJECT_ICONS[sub.subject] || '📚'}
              </div>
              <h2 style={{ marginBottom: '0.35rem', fontSize: '1.35rem' }}>{sub.subject}</h2>
              <p style={{ fontSize: '0.85rem', opacity: 0.78, marginBottom: '1rem' }}>
                Notes, Video Lessons &amp; Paper PDFs
              </p>

              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                <span className={`${styles.badge} ${styles.badgeInfo}`}>{sub.counts.notes} Notes</span>
                <span className={`${styles.badge} ${styles.badgeSuccess}`}>{sub.counts.videos} Videos</span>
                <span className={`${styles.badge} ${styles.badgeWarn}`}>{sub.counts.papers} Papers</span>
              </div>

              <span className={styles.btnSm} style={{ display: 'inline-block' }}>
                Open {sub.subject} →
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ── View 2: Subject Workspace with Notes / Videos / Paper PDFs Tabs ─────────
  return (
    <div>
      <div className={styles.pageHeader}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => setSelectedSubjectName(null)}
            className="btn btn-secondary"
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
          >
            ← All Subjects
          </button>
          <div>
            <h1 style={{ marginBottom: '0.1rem' }}>
              {SUBJECT_ICONS[selectedSubject.subject] || '📚'} {selectedSubject.subject}
            </h1>
            <span style={{ fontSize: '0.85rem', opacity: 0.8 }}>{stream}</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => setActiveTab('notes')}
            className={`btn ${activeTab === 'notes' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
          >
            Notes ({selectedSubject.counts.notes})
          </button>
          <button
            onClick={() => {
              setActiveTab('videos');
              if (!activeVideo && selectedSubject.videos.length > 0) {
                setActiveVideo(selectedSubject.videos[0]);
              }
            }}
            className={`btn ${activeTab === 'videos' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
          >
            Videos ({selectedSubject.counts.videos})
          </button>
          <button
            onClick={() => setActiveTab('papers')}
            className={`btn ${activeTab === 'papers' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
          >
            Paper PDFs ({selectedSubject.counts.papers})
          </button>
          <button
            onClick={() => setActiveTab('tutor')}
            className={`btn ${activeTab === 'tutor' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
          >
            AI Tutor
          </button>
        </div>
      </div>

      {/* TAB 1: NOTES (PDF) */}
      {activeTab === 'notes' && (
        <div className={styles.card}>
          <h3>{selectedSubject.subject} — Notes &amp; Study Guides</h3>
          {selectedSubject.notes.length === 0 ? (
            <p style={{ opacity: 0.75, marginTop: '0.5rem' }}>No notes uploaded for {selectedSubject.subject} yet.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Batch</th>
                    <th>Size</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedSubject.notes.map((n) => (
                    <tr key={n.id}>
                      <td>
                        <strong>{n.title}</strong>
                        {n.description && <div style={{ fontSize: '0.8rem', opacity: 0.75 }}>{n.description}</div>}
                      </td>
                      <td>{n.batchName}</td>
                      <td>{Math.max(1, Math.round(n.fileSize / 1024))} KB</td>
                      <td>
                        <button onClick={() => handleDownloadMaterial(n.id, n.fileName)} className={styles.btnSm}>
                          Download PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: VIDEO LESSONS */}
      {activeTab === 'videos' && (
        selectedSubject.videos.length === 0 ? (
          <div className={styles.card}>No video lessons published for {selectedSubject.subject} yet.</div>
        ) : (
          <div className={styles.examSplit}>
            <div className={styles.card}>
              {activeVideo && (
                <>
                  <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, marginBottom: '1rem' }}>
                    <iframe
                      src={toEmbedUrl(activeVideo.youtubeUrl)}
                      title={activeVideo.title}
                      style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0, borderRadius: '8px' }}
                      allowFullScreen
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                    <div>
                      <h3 style={{ marginBottom: '0.25rem' }}>{activeVideo.title}</h3>
                      <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>{activeVideo.description}</p>
                    </div>
                    <button
                      onClick={() => toggleVideoComplete(activeVideo)}
                      className={styles.btnSm}
                      style={{ background: activeVideo.completed ? '#16a34a' : 'var(--primary-color)' }}
                    >
                      {activeVideo.completed ? 'Completed ✓' : 'Mark Completed'}
                    </button>
                  </div>
                </>
              )}
            </div>
            <div className={styles.card}>
              <h3>{selectedSubject.subject} Videos</h3>
              {selectedSubject.videos.map((v) => (
                <div
                  key={v.id}
                  onClick={() => setActiveVideo(v)}
                  style={{
                    padding: '0.75rem',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    marginBottom: '0.5rem',
                    border: activeVideo?.id === v.id ? '2px solid var(--primary-color)' : '1px solid var(--gray-light)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.92rem' }}>{v.title}</strong>
                    {v.completed && <span className={`${styles.badge} ${styles.badgeSuccess}`}>Done</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      )}

      {/* TAB 3: PAPER PDFs & EXAMS */}
      {activeTab === 'papers' && (
        <div className={styles.card}>
          <h3>{selectedSubject.subject} — Paper PDFs &amp; OMR Exams</h3>
          {selectedSubject.papers.length === 0 ? (
            <p style={{ opacity: 0.75, marginTop: '0.5rem' }}>No papers uploaded for {selectedSubject.subject} yet.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Type</th>
                    <th>Details</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedSubject.papers.map((p) => (
                    <tr key={`${p.kind}-${p.id}`}>
                      <td><strong>{p.title}</strong></td>
                      <td>
                        <span className={`${styles.badge} ${p.kind === 'EXAM_PAPER' ? styles.badgeWarn : styles.badgeInfo}`}>
                          {p.kind === 'EXAM_PAPER' ? 'OMR Exam Paper' : 'Paper PDF'}
                        </span>
                      </td>
                      <td>
                        {p.kind === 'EXAM_PAPER'
                          ? `${p.durationMinutes} mins • ${p.totalQuestions} Qs`
                          : `${Math.max(1, Math.round(p.fileSize / 1024))} KB`}
                      </td>
                      <td style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        {p.kind === 'MATERIAL_PDF' ? (
                          <button onClick={() => handleDownloadMaterial(p.id, p.fileName)} className={styles.btnSm}>
                            Download Paper PDF
                          </button>
                        ) : (
                          <>
                            {p.hasPaperPdf && (
                              <button onClick={() => handleDownloadExamPaper(p.id, p.title)} className={styles.btnSm}>
                                Download Paper PDF
                              </button>
                            )}
                            <Link href={`/app/exams/${p.id}`} className={`${styles.btnSm} ${styles.btnSecondary}`}>
                              Enter Exam Room
                            </Link>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {/* TAB 4: AI STUDY TUTOR */}
      {activeTab === 'tutor' && (
        <div className={styles.card}>
          <h3>{selectedSubject.subject} — AI Study Tutor</h3>
          <p style={{ fontSize: '0.88rem', opacity: 0.8, marginBottom: '0.85rem' }}>
            Ask any A/L {selectedSubject.subject} question for step-by-step explanations.
          </p>
          <form onSubmit={askTutor} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <textarea
              className={styles.textarea}
              rows={3}
              value={tutorQuestion}
              onChange={(e) => setTutorQuestion(e.target.value)}
              placeholder={`Ask a ${selectedSubject.subject} question...`}
              required
            />
            <div>
              <button type="submit" className="btn btn-primary" disabled={tutorLoading}>
                {tutorLoading ? 'Thinking...' : 'Ask AI Tutor'}
              </button>
            </div>
          </form>
          {tutorReply && (
            <div style={{ marginTop: '1rem', padding: '1rem', borderRadius: '8px', background: 'var(--gray-light)', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
              {tutorReply}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
