"use client";
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  FaTachometerAlt,
  FaLayerGroup,
  FaUsers,
  FaChalkboardTeacher,
  FaCalendarAlt,
  FaVideo,
  FaFilePdf,
  FaClipboardCheck,
  FaInbox,
  FaGlobe,
  FaCog,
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

  const em = user.effectiveModules || {};
  const isSuperOrAdmin = ['SUPER_ADMIN', 'ADMIN'].includes(user.role);

  const allNavItems = [
    { href: '/admin/dashboard', label: 'Overview', icon: <FaTachometerAlt /> },
    { href: '/admin/batches', label: 'Batches', icon: <FaLayerGroup />, moduleKey: 'batches' },
    { href: '/admin/students', label: 'Students & Devices', icon: <FaUsers />, moduleKey: 'students' },
    { href: '/admin/schedule', label: 'Class Schedule', icon: <FaCalendarAlt /> },
    ...(isSuperOrAdmin
      ? [{ href: '/admin/teachers', label: 'Teachers & Salary', icon: <FaChalkboardTeacher />, moduleKey: 'teachers_salary' }]
      : []),
    { href: '/admin/videos', label: 'Video Lessons', icon: <FaVideo />, moduleKey: 'videos' },
    { href: '/admin/materials', label: 'Study Materials', icon: <FaFilePdf />, moduleKey: 'materials' },
    { href: '/admin/exams', label: 'Exams & Analytics', icon: <FaClipboardCheck />, moduleKey: 'exams' },
    { href: '/admin/ai-papers', label: 'AI Paper Generator', icon: <FaRobot />, moduleKey: 'ai_converter' },
    { href: '/admin/submissions', label: 'Submissions', icon: <FaInbox />, moduleKey: 'submissions' },
    { href: '/admin/cms', label: 'Website CMS', icon: <FaGlobe />, moduleKey: 'website' },
    ...(isSuperOrAdmin ? [{ href: '/admin/settings', label: 'Settings', icon: <FaCog /> }] : []),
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
