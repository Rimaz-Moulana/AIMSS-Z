"use client";
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/app/context/AuthContext';
import styles from './login.module.css';

const PORTAL_META = {
  student: {
    badge: 'A/L Science Student Portal',
    title: 'Learn Smarter. Master Every Subject.',
    desc: 'Access your stream-specific notes, recorded video lessons, past papers, timed exams, and AI study assistant.',
    heading: 'Student Sign In',
    sub: 'Enter your Student ID (e.g. AIMSS-2026-0001) and password.',
    idLabel: 'Student ID or Email',
    idPlaceholder: 'AIMSS-2026-0001',
    cta: 'Sign In to Student Portal',
    noteTitle: 'Device Protection:',
    noteBody: 'Student accounts support up to 2 registered devices. Contact AIMSS@Z administration if you need a device reset.',
    features: [
      { icon: '🧬', title: 'Bio & Physical Science Streams', sub: 'Biology, Combined Maths, Physics & Chemistry organized by subject.' },
      { icon: '📝', title: 'Timed Exams & Instant Results', sub: 'Practice MCQs and structured papers with server-verified grading.' },
      { icon: '🤖', title: 'AI Study Assistant', sub: 'Get step-by-step explanations and revision help anytime.' },
    ],
  },
  staff: {
    badge: 'Teacher & Super Admin Console',
    title: 'Enterprise LMS & Faculty Operations.',
    desc: 'Manage student enrollments, hourly class schedules, two-table monthly payment sheets, AI paper generation, and live CMS.',
    heading: 'Staff & Super Admin Sign In',
    sub: 'Sign in with your Teacher or Super Admin email address.',
    idLabel: 'Staff / Super Admin Email',
    idPlaceholder: 'superadmin@zahirascienceunion.org',
    cta: 'Sign In to Admin Console',
    noteTitle: 'Role-Based Access:',
    noteBody: 'Supports Super Admin, Admin, and Teacher accounts with hourly schedule & payment sheet controls.',
    features: [
      { icon: '📊', title: 'Hourly Schedule & Payment Sheets', sub: 'Track interval-adjusted hours and export CSV / PDF payment tables.' },
      { icon: '✨', title: 'AI Paper & Material Studio', sub: 'Generate exam questions and notes via Gemini, GPT, Claude, or Ollama.' },
      { icon: '🌐', title: 'Live Public Website CMS', sub: 'Update banners, gallery, testimonials, and appearance colors instantly.' },
    ],
  },
};

export default function LoginPage() {
  const { user, login } = useAuth();
  const router = useRouter();
  const [portal, setPortal] = useState('student');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      router.replace(['SUPER_ADMIN', 'ADMIN', 'TEACHER'].includes(user.role) ? '/admin/dashboard' : '/app/dashboard');
    }
  }, [user, router]);

  const meta = PORTAL_META[portal];
  const isStaff = portal === 'staff';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedInUser = await login(identifier.trim(), password);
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
    <div className={styles.pageWrap}>
      <div className={styles.splitCard}>
        {/* Left Brand & Portal Highlights */}
        <div className={`${styles.heroPanel} ${isStaff ? styles.heroPanelStaff : ''}`}>
          <div className={styles.heroGlow} />
          <div className={styles.heroContent}>
            <div className={styles.brandRow}>
              <img src="/images/aims.jpg" alt="AIMSS@Z" className={styles.brandLogo} />
              <div>
                <div className={styles.brandName}>AIMSS@Z LMS</div>
                <div className={styles.brandSub}>Hambantota Zahira College Science Union</div>
              </div>
            </div>

            <div className={styles.portalBadge}>
              <span className={styles.dot} />
              {meta.badge}
            </div>

            <h1 className={styles.heroTitle}>{meta.title}</h1>
            <p className={styles.heroDesc}>{meta.desc}</p>

            <div className={styles.featureList}>
              {meta.features.map((item) => (
                <div key={item.title} className={styles.featureItem}>
                  <div className={styles.featureIcon}>{item.icon}</div>
                  <div>
                    <div className={styles.featureTitle}>{item.title}</div>
                    <div className={styles.featureSub}>{item.sub}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.heroFooter}>
            <span>zahirascienceunion.org</span>
            <span>JWT Secured • Role-Based</span>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className={styles.formPanel}>
          <div className={styles.roleTabs} role="tablist" aria-label="Select login portal">
            <button
              type="button"
              role="tab"
              aria-selected={!isStaff}
              className={`${styles.roleTab} ${!isStaff ? styles.roleTabActive : ''}`}
              onClick={() => {
                setPortal('student');
                setError('');
              }}
            >
              🎓 Student Portal
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isStaff}
              className={`${styles.roleTab} ${isStaff ? styles.roleTabActiveStaff : ''}`}
              onClick={() => {
                setPortal('staff');
                setError('');
              }}
            >
              🛡️ Teacher / Admin
            </button>
          </div>

          <h2 className={styles.formHeading}>{meta.heading}</h2>
          <p className={styles.formSub}>{meta.sub}</p>

          {error && (
            <div className={styles.errorBox} role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className={styles.inputGroup}>
              <label htmlFor="identifier" className={styles.label}>
                {meta.idLabel}
              </label>
              <div className={styles.inputWrap}>
                <input
                  id="identifier"
                  className={styles.inputControl}
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={meta.idPlaceholder}
                  required
                />
              </div>
            </div>

            <div className={styles.inputGroup}>
              <label htmlFor="password" className={styles.label}>
                Password
              </label>
              <div className={styles.inputWrap}>
                <input
                  id="password"
                  className={`${styles.inputControl} ${styles.inputWithBtn}`}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  className={styles.togglePassBtn}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className={`${styles.submitBtn} ${isStaff ? styles.submitBtnStaff : ''}`}
              disabled={submitting}
            >
              {submitting ? 'Signing in...' : meta.cta}
            </button>
          </form>

          <div className={styles.infoBanner}>
            <strong>{meta.noteTitle}</strong> {meta.noteBody}
          </div>
        </div>
      </div>
    </div>
  );
}
