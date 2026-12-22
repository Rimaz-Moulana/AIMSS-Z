"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiGet } from '@/utils/api';
import styles from '../../lms.module.css';

export default function StudentDashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiGet('/api/student/dashboard')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <div className={styles.card}>Error: {error}</div>;
  if (!data) return <div className={styles.card}>Loading dashboard...</div>;

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 style={{ marginBottom: '0.25rem' }}>Welcome, {data.student.fullName}</h1>
          <p style={{ opacity: 0.8 }}>
            Stream: <strong>{data.student.stream || data.student.batch?.stream || 'Not assigned'}</strong>
            {data.student.allowedSubjects?.length > 0 && (
              <> ({data.student.allowedSubjects.join(', ')})</>
            )}
            {' '}• Batch: <strong>{data.student.batch?.name || 'Not assigned yet'}</strong>
          </p>
        </div>
        <Link href="/app/exams" className="btn btn-primary">
          Go to Exams
        </Link>
      </div>

      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{data.stats.videosCount}</div>
          <div className={styles.statLabel}>Video Lessons ({data.stats.completedVideos} completed)</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{data.stats.materialsCount}</div>
          <div className={styles.statLabel}>Study Materials (PDF)</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{data.stats.examsCount}</div>
          <div className={styles.statLabel}>Published Exams</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{data.stats.releasedResultsCount}</div>
          <div className={styles.statLabel}>Released Results</div>
        </div>
      </div>

      <div className={styles.gridTwo}>
        <div className={styles.card}>
          <h3>Upcoming &amp; Active Exams</h3>
          {data.upcomingExams.length === 0 ? (
            <p style={{ opacity: 0.75 }}>No exams scheduled for your batch yet.</p>
          ) : (
            data.upcomingExams.map((ex) => (
              <div
                key={ex.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.65rem 0',
                  borderBottom: '1px solid var(--gray-light)',
                }}
              >
                <div>
                  <strong>{ex.title}</strong>
                  <div style={{ fontSize: '0.82rem', opacity: 0.75 }}>
                    {ex.subject} • {ex.durationMinutes} mins • {ex.totalQuestions} Qs
                  </div>
                </div>
                <Link href={`/app/exams/${ex.id}`} className={styles.btnSm}>
                  Open
                </Link>
              </div>
            ))
          )}
        </div>

        <div className={styles.card}>
          <h3>Recent Released Results</h3>
          {data.recentResults.length === 0 ? (
            <p style={{ opacity: 0.75 }}>No released results yet.</p>
          ) : (
            data.recentResults.map((r) => (
              <div
                key={r.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '0.65rem 0',
                  borderBottom: '1px solid var(--gray-light)',
                }}
              >
                <div>
                  <strong>{r.examTitle}</strong>
                  <div style={{ fontSize: '0.82rem', opacity: 0.75 }}>{r.subject}</div>
                </div>
                <span className={`${styles.badge} ${styles.badgeSuccess}`}>
                  {r.score} / {r.maxScore}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
