"use client";
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/utils/api';
import styles from '../../lms.module.css';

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

export default function StudentVideosPage() {
  const [videos, setVideos] = useState([]);
  const [activeVideo, setActiveVideo] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadVideos = async () => {
    try {
      const data = await apiGet('/api/student/videos');
      setVideos(data.videos);
      if (data.videos.length > 0 && !activeVideo) {
        setActiveVideo(data.videos[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVideos();
  }, []);

  const toggleComplete = async (video) => {
    const nextCompleted = !video.completed;
    await apiPost(`/api/student/videos/${video.id}/progress`, {
      watchedSeconds: video.watchedSeconds || 0,
      completed: nextCompleted,
    });
    setVideos((prev) => prev.map((v) => (v.id === video.id ? { ...v, completed: nextCompleted } : v)));
    if (activeVideo?.id === video.id) {
      setActiveVideo({ ...activeVideo, completed: nextCompleted });
    }
  };

  if (loading) return <div className={styles.card}>Loading video lessons...</div>;

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1>Video Lessons</h1>
      </div>

      {videos.length === 0 ? (
        <div className={styles.card}>No video lessons published for your batch yet.</div>
      ) : (
        <div className={styles.examSplit}>
          <div className={styles.card}>
            {activeVideo && (
              <>
                <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, marginBottom: '1rem' }}>
                  <iframe
                    src={toEmbedUrl(activeVideo.youtubeUrl)}
                    title={activeVideo.title}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      border: 0,
                      borderRadius: '8px',
                    }}
                    allowFullScreen
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                  <div>
                    <span className={`${styles.badge} ${styles.badgeInfo}`}>{activeVideo.subject}</span>
                    <h2 style={{ marginTop: '0.4rem', marginBottom: '0.3rem' }}>{activeVideo.title}</h2>
                    <p style={{ opacity: 0.8, fontSize: '0.92rem' }}>{activeVideo.description}</p>
                  </div>
                  <button
                    onClick={() => toggleComplete(activeVideo)}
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
            <h3>Lesson Playlist</h3>
            {videos.map((v) => (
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
                <div style={{ fontSize: '0.8rem', opacity: 0.75 }}>{v.subject}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
