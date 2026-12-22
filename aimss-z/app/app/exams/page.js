"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiGet } from '@/utils/api';
import styles from '../../lms.module.css';

export default function StudentExamsPage() {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet('/api/student/exams')
      .then((d) => setExams(d.exams))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className={styles.card}>Loading exams...</div>;

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1>Exam Room</h1>
      </div>

      {exams.length === 0 ? (
        <div className={styles.card}>No exams published for your batch yet.</div>
      ) : (
        <div className={styles.gridTwo}>
          {exams.map((ex) => {
            const now = Date.now();
            const opens = new Date(ex.opensAt).getTime();
            const closes = new Date(ex.closesAt).getTime();
            const isSubmitted = ex.attempt && ex.attempt.status !== 'IN_PROGRESS';
            const isOpen = now >= opens && now <= closes;

            return (
              <div key={ex.id} className={styles.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className={`${styles.badge} ${styles.badgeInfo}`}>{ex.subject}</span>
                  {isSubmitted ? (
                    <span className={`${styles.badge} ${styles.badgeSuccess}`}>{ex.attempt.status}</span>
                  ) : isOpen ? (
                    <span className={`${styles.badge} ${styles.badgeWarn}`}>Open Now</span>
                  ) : (
                    <span className={`${styles.badge} ${styles.badgeDanger}`}>
                      {now < opens ? 'Upcoming' : 'Closed'}
                    </span>
                  )}
                </div>

                <h3 style={{ marginTop: '0.75rem', marginBottom: '0.35rem' }}>{ex.title}</h3>
                <p style={{ fontSize: '0.88rem', opacity: 0.8, marginBottom: '0.75rem' }}>
                  {ex.durationMinutes} mins • {ex.totalQuestions} Questions • +{ex.marksPerCorrect} / -{ex.negativeMarks}
                </p>
                <div style={{ fontSize: '0.8rem', opacity: 0.75, marginBottom: '1rem' }}>
                  Opens: {new Date(ex.opensAt).toLocaleString()} <br />
                  Closes: {new Date(ex.closesAt).toLocaleString()}
                </div>

                {isSubmitted ? (
                  <Link href="/app/results" className="btn btn-secondary" style={{ fontSize: '0.88rem', padding: '0.5rem 1rem' }}>
                    {ex.resultsReleased ? `View Result (${ex.attempt.score}/${ex.attempt.maxScore})` : 'Submitted (Awaiting Release)'}
                  </Link>
                ) : isOpen ? (
                  <Link href={`/app/exams/${ex.id}`} className="btn btn-primary" style={{ fontSize: '0.88rem', padding: '0.5rem 1rem' }}>
                    Enter Exam Room
                  </Link>
                ) : (
                  <button disabled className={styles.btnSm} style={{ opacity: 0.5, cursor: 'not-allowed' }}>
                    {now < opens ? 'Not Yet Open' : 'Window Closed'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
