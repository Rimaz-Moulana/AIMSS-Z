"use client";
import { useEffect, useState } from 'react';
import { apiGet } from '@/utils/api';
import styles from '../../lms.module.css';

export default function StudentResultsPage() {
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet('/api/student/results')
      .then((d) => {
        setResults(d.results);
        if (d.results.length > 0) setSelected(d.results[0]);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className={styles.card}>Loading results...</div>;

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1>Results &amp; Progress Report</h1>
        {selected && (
          <button onClick={() => window.print()} className="btn btn-primary">
            Print Report Card
          </button>
        )}
      </div>

      {results.length === 0 ? (
        <div className={styles.card}>No released exam results available yet.</div>
      ) : (
        <div className={styles.gridTwo}>
          <div className={styles.card}>
            <h3>Released Exams</h3>
            {results.map((r) => (
              <div
                key={r.attemptId}
                onClick={() => setSelected(r)}
                style={{
                  padding: '0.85rem',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  marginBottom: '0.5rem',
                  border: selected?.attemptId === r.attemptId ? '2px solid var(--primary-color)' : '1px solid var(--gray-light)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{r.examTitle}</strong>
                  <span className={`${styles.badge} ${styles.badgeSuccess}`}>
                    {r.score} / {r.maxScore}
                  </span>
                </div>
                <div style={{ fontSize: '0.82rem', opacity: 0.75 }}>
                  Rank #{r.rank} of {r.totalParticipants} • {r.percentile}th percentile
                </div>
              </div>
            ))}
          </div>

          {selected && (
            <div className={styles.card}>
              <h3>{selected.examTitle} — Report Card</h3>
              <p style={{ fontSize: '0.9rem', opacity: 0.8, marginBottom: '1rem' }}>
                {selected.subject} • {selected.batchName}
              </p>

              <div className={styles.statsGrid}>
                <div className={styles.statCard}>
                  <div className={styles.statValue}>{selected.score}/{selected.maxScore}</div>
                  <div className={styles.statLabel}>Total Score</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statValue}>#{selected.rank}</div>
                  <div className={styles.statLabel}>Batch Rank ({selected.totalParticipants} students)</div>
                </div>
              </div>

              <p style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>
                Correct: <strong>{selected.correctCount}</strong> • Wrong: <strong>{selected.wrongCount}</strong> • Unanswered: <strong>{selected.unansweredCount}</strong>
              </p>

              <h4>Answer Review</h4>
              <div style={{ maxHeight: '300px', overflowY: 'auto', marginTop: '0.5rem' }}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Q#</th>
                      <th>Your Answer</th>
                      <th>Correct Key</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selected.answerKey || []).map((key, idx) => {
                      const qNum = String(idx + 1);
                      const mine = selected.studentAnswers?.[qNum] || '-';
                      const isCorrect = mine === key;
                      return (
                        <tr key={qNum}>
                          <td>Q{qNum}</td>
                          <td>{mine}</td>
                          <td>{key}</td>
                          <td>
                            <span className={`${styles.badge} ${isCorrect ? styles.badgeSuccess : styles.badgeDanger}`}>
                              {mine === '-' ? 'Blank' : isCorrect ? 'Correct' : 'Wrong'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
