"use client";
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { FaHome, FaVideo, FaFilePdf, FaClipboardList, FaChartBar, FaSignOutAlt } from 'react-icons/fa';
import { useAuth } from '@/app/context/AuthContext';
import styles from '../lms.module.css';

export default function StudentLayout({ children }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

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

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <div className={styles.lmsShell}>
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <div className={styles.sidebarTitle}>{user.fullName}</div>
          <div className={styles.sidebarSub}>
            {user.identifier} • {user.batch?.name || user.batchName || 'Student'}
          </div>
        </div>

        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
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
      </aside>

      <section className={styles.mainContent}>{children}</section>
    </div>
  );
}
