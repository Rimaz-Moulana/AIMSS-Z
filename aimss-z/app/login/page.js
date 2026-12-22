"use client";
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/app/context/AuthContext';
import styles from '../lms.module.css';

export default function LoginPage() {
  const { user, login } = useAuth();
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      router.replace(['SUPER_ADMIN', 'ADMIN', 'TEACHER'].includes(user.role) ? '/admin/dashboard' : '/app/dashboard');
    }
  }, [user, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedInUser = await login(identifier, password);
      if (['SUPER_ADMIN', 'ADMIN', 'TEACHER'].includes(loggedInUser.role)) {
        router.push('/admin/dashboard');
      } else {
        router.push('/app/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container section" style={{ maxWidth: '480px' }}>
      <div className={styles.card}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <img
            src="/images/aims.jpg"
            alt="AIMSS@Z"
            style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', marginBottom: '0.75rem' }}
          />
          <h1 style={{ fontSize: '1.6rem', marginBottom: '0.25rem' }}>AIMSS@Z LMS Portal</h1>
          <p style={{ fontSize: '0.92rem', opacity: 0.8 }}>
            Sign in with your Student ID (e.g. AIMSS-2026-0001) or Admin Email
          </p>
        </div>

        {error && (
          <div
            style={{
              background: '#fee2e2',
              color: '#991b1b',
              padding: '0.75rem 1rem',
              borderRadius: '6px',
              marginBottom: '1rem',
              fontSize: '0.9rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label htmlFor="identifier">Student ID or Email</label>
            <input
              id="identifier"
              className={styles.input}
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="AIMSS-2026-0001 or admin@aimssz.org"
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              className={styles.input}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '0.5rem' }}
            disabled={submitting}
          >
            {submitting ? 'Signing in...' : 'Sign In to LMS'}
          </button>
        </form>

        <div
          style={{
            marginTop: '1.25rem',
            padding: '0.85rem',
            borderRadius: '6px',
            background: 'var(--gray-light)',
            fontSize: '0.82rem',
          }}
        >
          <strong>Note:</strong> Student accounts support up to 2 registered devices. Contact AIMSS@Z
          administration if you need a device reset.
        </div>
      </div>
    </div>
  );
}
