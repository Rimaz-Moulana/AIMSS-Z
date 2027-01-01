"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { FaHome, FaVideo, FaFilePdf, FaClipboardList, FaChartBar, FaSignOutAlt, FaBars, FaTimes } from 'react-icons/fa';
import { useAuth } from '@/app/context/AuthContext';
import styles from '../lms.module.css';

export default function StudentLayout({ children }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return <div className="container section">Loading Student Portal...</div>;
  }

  const em = user.effectiveModules || {};
  const allNavItems = [
    { href: '/app/dashboard', label: 'Dashboard', icon: <FaHome /> },
    { href: '/app/videos', label: 'Video Lessons', icon: <FaVideo />, moduleKey: 'videos' },
    { href: '/app/materials', label: 'Study Materials', icon: <FaFilePdf />, moduleKey: 'materials' },
    { href: '/app/exams', label: 'Exam Room', icon: <FaClipboardList />, moduleKey: 'exams' },
    { href: '/app/results', label: 'Results & Rank', icon: <FaChartBar />, moduleKey: 'analytics' },
  ];
  const navItems = allNavItems.filter(
    (item) => !item.moduleKey || em[item.moduleKey] !== false
  );
  const currentItem = navItems.find((item) => pathname.startsWith(item.href)) || navItems[0];

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <div className={styles.lmsShell}>
      <aside className={styles.sidebar}>
        <div className={styles.mobileBar}>
          <div>
            <div className={styles.sidebarTitle} style={{ marginBottom: 0 }}>
              {currentItem?.label || 'Student Portal'}
            </div>
            <div className={styles.sidebarSub}>
              {user.fullName} • {user.identifier}
            </div>
          </div>
          <button
            type="button"
            className={styles.mobileMenuBtn}
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <FaTimes /> : <FaBars />}
            <span>{mobileOpen ? 'Close' : 'Menu'}</span>
          </button>
        </div>

        <div className={styles.sidebarHeader}>
          <div className={styles.sidebarTitle}>{user.fullName}</div>
          <div className={styles.sidebarSub}>
            {user.identifier} • {user.batch?.name || user.batchName || 'Student'}
          </div>
        </div>

        <div className={`${styles.sidebarNav} ${mobileOpen ? styles.sidebarNavOpen : ''}`}>
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`${styles.navItem} ${pathname.startsWith(item.href) ? styles.navItemActive : ''}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          ))}

          <button onClick={handleLogout} className={styles.logoutBtn}>
            <FaSignOutAlt />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <section className={styles.mainContent}>{children}</section>
    </div>
  );
}
