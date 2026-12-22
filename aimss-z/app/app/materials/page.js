"use client";
import { useEffect, useState } from 'react';
import { apiGet, downloadAuthBlob } from '@/utils/api';
import styles from '../../lms.module.css';

export default function StudentMaterialsPage() {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet('/api/student/materials')
      .then((d) => setMaterials(d.materials))
      .finally(() => setLoading(false));
  }, []);

  const handleDownload = async (m) => {
    const blob = await downloadAuthBlob(`/api/student/materials/${m.id}/download`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = m.fileName || 'material.pdf';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <div className={styles.card}>Loading study materials...</div>;

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1>Study Materials (PDF)</h1>
      </div>

      <div className={styles.card}>
        {materials.length === 0 ? (
          <p style={{ opacity: 0.75 }}>No study materials available yet.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Subject</th>
                  <th>Batch</th>
                  <th>Size</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {materials.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.title}</strong>
                      {m.description && <div style={{ fontSize: '0.8rem', opacity: 0.75 }}>{m.description}</div>}
                    </td>
                    <td>{m.subject}</td>
                    <td>{m.batchName}</td>
                    <td>{Math.max(1, Math.round(m.fileSize / 1024))} KB</td>
                    <td>
                      <button onClick={() => handleDownload(m)} className={styles.btnSm}>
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
    </div>
  );
}
