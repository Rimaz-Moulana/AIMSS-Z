"use client";
import { useState } from 'react';
import Link from 'next/link';
import { FaBars, FaTimes, FaSun, FaMoon } from 'react-icons/fa';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '../app/context/ThemeContext';
import { useAuth } from '../app/context/AuthContext';
import { useCms } from '../app/context/CmsContext';
import { resolveAssetUrl } from '@/utils/api';
import PwaInstallButton from './PwaInstallButton';
import styles from './Header.module.css';

const Header = () => {
    const [isOpen, setIsOpen] = useState(false);
    const { theme, toggleTheme } = useTheme();
    const { user } = useAuth();
    const { siteConfig } = useCms();

    const toggleMenu = () => setIsOpen(!isOpen);

    const portalHref = user
        ? (['SUPER_ADMIN', 'ADMIN', 'TEACHER'].includes(user.role) ? '/admin/dashboard' : '/app/dashboard')
        : '/login';
    const portalLabel = user ? 'LMS Dashboard' : 'LMS Login';

    const navLinks = siteConfig?.navLinks?.length ? siteConfig.navLinks : [
        { name: 'Home', href: '/' },
        { name: 'About Us', href: '/about' },
        { name: 'Activities', href: '/activities' },
        { name: 'Future Plans', href: '/future-plans' },
        { name: 'Gallery', href: '/gallery' },
        { name: 'Contact', href: '/contact' },
    ];

    return (
        <header className={styles.header}>
            <div className={`container ${styles.navContainer}`}>
                <Link href="/" className={styles.logoSection}>
                    <img src={resolveAssetUrl(siteConfig.logo1Url || '/images/zahira.jpg')} alt="School Logo" className={styles.logoImage} />
                    <img src={resolveAssetUrl(siteConfig.logo2Url || '/images/aims.jpg')} alt="AIMSS@Z Logo" className={styles.logoImage} />
                    <span className={styles.logoText}>{siteConfig.brandName || 'AIMSS@Z'}</span>
                </Link>
                <nav className={styles.desktopNav}>
                    {navLinks.map((link) => (
                        <Link key={link.name} href={link.href} className={styles.navLink}>
                            {link.name}
                        </Link>
                    ))}
                    <Link
                        href={portalHref}
                        className="btn"
                        style={{
                            padding: '0.5rem 1.1rem',
                            fontSize: '0.88rem',
                            borderRadius: '10px',
                            background: 'var(--accent-color)',
                            color: '#0f172a',
                            fontWeight: 700,
                        }}
                    >
                        {portalLabel}
                    </Link>
                    <PwaInstallButton />
                </nav>
                <button
                    onClick={toggleTheme}
                    className={styles.themeToggle}
                    aria-label="Toggle theme"
                >
                    {theme === 'light' ? <FaMoon /> : <FaSun />}
                </button>
                <button className={styles.menuButton} onClick={toggleMenu} aria-label="Toggle menu">
                    {isOpen ? <FaTimes /> : <FaBars />}
                </button>
            </div>

            <AnimatePresence>
                {isOpen && (
                    <motion.nav
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className={styles.mobileNav}
                    >
                        {navLinks.map((link) => (
                            <Link
                                key={link.name}
                                href={link.href}
                                className={styles.mobileNavLink}
                                onClick={toggleMenu}
                            >
                                {link.name}
                            </Link>
                        ))}
                        <Link
                            href={portalHref}
                            className={styles.mobileNavLink}
                            style={{ fontWeight: 700, color: 'var(--primary-color)' }}
                            onClick={toggleMenu}
                        >
                            {portalLabel}
                        </Link>
                        <PwaInstallButton mobile onAfterClick={toggleMenu} />
                    </motion.nav>
                )}
            </AnimatePresence>
        </header>
    );
};

export default Header;
