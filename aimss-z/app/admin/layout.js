"use client";
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  FaTachometerAlt,
  FaLayerGroup,
  FaUsers,
  FaChalkboardTeacher,
  FaVideo,
  FaFilePdf,
  FaClipboardCheck,
  FaInbox,
  FaGlobe,
  FaPalette,
  FaRobot,
  FaSignOutAlt,
} from 'react-icons/fa';
import { useAuth } from '@/app/context/AuthContext';
import styles from '../lms.module.css';

export default function AdminLayout({ children }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isStaff = user && ['SUPER_ADMIN', 'ADMIN', 'TEACHER'].includes(user.role);

  useEffect(() => {
    if (!loading) {
      if (!user) router.replace('/login');
      else if (!isStaff) router.replace('/app/dashboard');
    }
  }, [loading, user, isStaff, router]);

  if (loading || !isStaff) {
    return <div className="container section">Loading Admin Command Center...</div>;
  }

  const navItems = [
    { href: '/admin/dashboard', label: 'Overview', icon: <FaTachometerAlt /> },
    { href: '/admin/batches', label: 'Batches', icon: <FaLayerGroup /> },
    { href: '/admin/students', label: 'Students & Devices', icon: <FaUsers /> },
    { href: '/admin/teachers', label: 'Teachers & Salary', icon: <FaChalkboardTeacher /> },
    { href: '/admin/videos', label: 'Video Lessons', icon: <FaVideo /> },
    { href: '/admin/materials', label: 'Study Materials', icon: <FaFilePdf /> },
    { href: '/admin/exams', label: 'Exams & Analytics', icon: <FaClipboardCheck /> },
    { href: '/admin/ai-papers', label: 'AI Paper Generator', icon: <FaRobot /> },
    { href: '/admin/submissions', label: 'Submissions', icon: <FaInbox /> },
    { href: '/admin/cms', label: 'Website CMS', icon: <FaGlobe /> },
    { href: '/admin/settings', label: 'Appearance & AI', icon: <FaPalette /> },
  ];

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <div className={styles.lmsShell}>
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <div className={styles.sidebarTitle}>AIMSS@Z Admin</div>
          <div className={styles.sidebarSub}>{user.fullName} ({user.role})</div>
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
