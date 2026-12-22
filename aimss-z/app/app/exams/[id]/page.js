"use client";
import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiPost, apiPut, downloadAuthBlob } from '@/utils/api';
import styles from '../../../lms.module.css';

const OPTIONS = ['A', 'B', 'C', 'D', 'E'];

export default function ExamRoomPage() {
  const { id } = useParams();
  const router = useRouter();
  const [exam, setExam] = useState(null);
  const [answers, setAnswers] = useState({});
  const [remaining, setRemaining] = useState(0);
  const [paperUrl, setPaperUrl] = useState('');
  const [status, setStatus] = useState('LOADING');
  const [error, setError] = useState('');
  const submittedRef = useRef(false);

  useEffect(() => {
    let objectUrl = '';
    async function init() {
      try {
        const res = await apiPost(`/api/student/exams/${id}/start`, {});
        setExam(res.exam);
        setAnswers(res.attempt.answers || {});
        setRemaining(res.remainingSeconds);

        if (res.attempt.status !== 'IN_PROGRESS') {
          setStatus('SUBMITTED');
        } else {
          setStatus('ACTIVE');
        }

        if (res.exam.paperPath) {
          const blob = await downloadAuthBlob(`/api/student/exams/${id}/paper`);
          objectUrl = URL.createObjectURL(blob);
          setPaperUrl(objectUrl);
        }
      } catch (err) {
        setError(err.message);
        setStatus('ERROR');
      }
    }
    init();
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);

  const submitExam = useCallback(
    async (autoSubmit = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      try {
        await apiPost(`/api/student/exams/${id}/submit`, { answers, autoSubmit });
        setStatus('SUBMITTED');
      } catch (err) {
        submittedRef.current = false;
        setError(err.message);
      }
    },
    [id, answers]
  );

  useEffect(() => {
    if (status !== 'ACTIVE') return;
    const timer = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          submitExam(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [status, submitExam]);

  const selectOption = async (qNum, opt) => {
    if (status !== 'ACTIVE') return;
    const next = { ...answers, [String(qNum)]: answers[String(qNum)] === opt ? '' : opt };
    setAnswers(next);
    try {
      await apiPut(`/api/student/exams/${id}/answers`, { answers: next });
    } catch {
      // ignore transient save errors
    }
  };

  const formatTime = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  };

  if (status === 'LOADING') return <div className={styles.card}>Preparing Exam Room...</div>;
  if (status === 'ERROR') return <div className={styles.card}>Error: {error}</div>;

  if (status === 'SUBMITTED') {
    return (
      <div className={styles.card} style={{ textAlign: 'center', padding: '2.5rem' }}>
        <h2>Exam Submitted Successfully</h2>
        <p style={{ margin: '0.75rem 0 1.5rem', opacity: 0.8 }}>
          Your OMR sheet has been recorded on the server. Results will appear in Results &amp; Rank once released by your teacher.
        </p>
        <button onClick={() => router.push('/app/results')} className="btn btn-primary">
          Go to Results
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h2 style={{ marginBottom: '0.2rem' }}>{exam.title}</h2>
          <span style={{ fontSize: '0.88rem', opacity: 0.8 }}>
            {exam.subject} • {exam.totalQuestions} Questions
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div
            style={{
              padding: '0.5rem 1rem',
              borderRadius: '8px',
              background: remaining < 300 ? '#fee2e2' : 'var(--gray-light)',
              color: remaining < 300 ? '#991b1b' : 'var(--primary-color)',
              fontWeight: 700,
              fontSize: '1.1rem',
            }}
          >
            ⏱ {formatTime(remaining)}
          </div>
          <button
            onClick={() => {
              if (confirm('Submit your exam answers now?')) submitExam(false);
            }}
            className="btn btn-secondary"
          >
            Submit Exam
          </button>
        </div>
      </div>

      <div className={styles.examSplit}>
        <div className={styles.card} style={{ minHeight: '72vh' }}>
          <h4 style={{ marginBottom: '0.75rem' }}>Question Paper</h4>
          {paperUrl ? (
            <iframe
              src={paperUrl}
              title="Question Paper PDF"
              style={{ width: '100%', height: '68vh', border: '1px solid var(--gray-light)', borderRadius: '6px' }}
            />
          ) : (
            <p style={{ opacity: 0.75 }}>No PDF attached to this exam. Use your printed question paper with the Digital OMR sheet on the right.</p>
          )}
        </div>

        <div className={styles.card} style={{ maxHeight: '78vh', overflowY: 'auto' }}>
          <h4 style={{ marginBottom: '0.75rem' }}>Digital OMR Answer Sheet</h4>
          {Array.from({ length: exam.totalQuestions }, (_, i) => i + 1).map((qNum) => {
            const chosen = answers[String(qNum)] || '';
            return (
              <div key={qNum} className={styles.omrRow}>
                <strong>Q{String(qNum).padStart(2, '0')}</strong>
                <div className={styles.omrBubbles}>
                  {OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => selectOption(qNum, opt)}
                      className={`${styles.omrBubble} ${chosen === opt ? styles.omrBubbleSelected : ''}`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
