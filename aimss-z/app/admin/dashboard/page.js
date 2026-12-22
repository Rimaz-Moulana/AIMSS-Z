"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiGet } from '@/utils/api';
import styles from '../../lms.module.css';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    apiGet('/api/admin/dashboard').then((d) => setStats(d.stats));
  }, []);

  if (!stats) return <div className={styles.card}>Loading admin overview...</div>;

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1>Teacher &amp; Admin Command Center</h1>
        <Link href="/admin/exams" className="btn btn-primary">
          Create Exam
        </Link>
      </div>

      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{stats.studentsCount}</div>
          <div className={styles.statLabel}>Enrolled Students</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{stats.batchesCount}</div>
          <div className={styles.statLabel}>Active Batches</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{stats.videosCount}</div>
          <div className={styles.statLabel}>Video Lessons</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{stats.materialsCount}</div>
          <div className={styles.statLabel}>Study Materials</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{stats.examsCount}</div>
          <div className={styles.statLabel}>Exams</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{stats.pendingEnrollments}</div>
          <div className={styles.statLabel}>Pending Enrollments</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{stats.newDonors}</div>
          <div className={styles.statLabel}>New Donor Pledges</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{stats.newContacts}</div>
          <div className={styles.statLabel}>New Contact Messages</div>
        </div>
      </div>

      <div className={styles.card}>
        <h3>Quick Actions</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.75rem' }}>
          <Link href="/admin/submissions" className="btn btn-primary">Review Submissions</Link>
          <Link href="/admin/students" className="btn btn-secondary">Manage Students</Link>
          <Link href="/admin/materials" className="btn btn-primary">Upload Study PDF</Link>
          <Link href="/admin/videos" className="btn btn-secondary">Add Video Lesson</Link>
        </div>
      </div>
    </div>
  );
}
