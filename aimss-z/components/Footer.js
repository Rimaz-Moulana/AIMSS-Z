"use client";
import Link from 'next/link';
import { FaFacebook } from 'react-icons/fa';
import { useCms } from '@/app/context/CmsContext';
import { resolveAssetUrl } from '@/utils/api';
import styles from './Footer.module.css';

const Footer = () => {
    const { siteConfig } = useCms();
    const links = siteConfig?.navLinks?.length ? siteConfig.navLinks.slice(0, 5) : [
        { name: 'About Us', href: '/about' },
        { name: 'Activities', href: '/activities' },
        { name: 'Future Plans', href: '/future-plans' },
        { name: 'Contact Us', href: '/contact' },
    ];

    return (
        <footer className={styles.footer}>
            <div className={`container ${styles.footerContainer}`}>
                <div className={styles.column}>
                    <div className={styles.footerLogoSection}>
                        <img src={resolveAssetUrl(siteConfig.logo1Url || '/images/zahira.jpg')} alt="School logo" className={styles.footerLogoImg} />
                        <img src={resolveAssetUrl(siteConfig.logo2Url || '/images/aims.jpg')} alt="AIMSS logo" className={styles.footerLogoImg} />
                        <h3 className={styles.footerLogo}>{siteConfig.brandName || 'AIMSS@Z'}</h3>
                    </div>
                    <p className={styles.description}>
                        {siteConfig.footerDescription}
                    </p>
                    {siteConfig.facebookUrl && (
                        <div className={styles.socialIcons}>
                            <a href={siteConfig.facebookUrl} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><FaFacebook /></a>
                        </div>
                    )}
                </div>

                <div className={styles.column}>
                    <h4>Quick Links</h4>
                    <ul className={styles.linkList}>
                        {links.map((l) => (
                            <li key={`${l.href}-${l.name}`}><Link href={l.href}>{l.name}</Link></li>
                        ))}
                    </ul>
                </div>

                <div className={styles.column}>
                    <h4>Contact Us</h4>
                    <p>{siteConfig.footerAddress}</p>
                    <p>Email: <a href={`mailto:${siteConfig.footerEmail}`}>{siteConfig.footerEmail}</a></p>
                    <p>Phone: <a href={`tel:${siteConfig.footerPhone}`}>{siteConfig.footerPhone}</a></p>
                </div>
            </div>

            <div className={styles.copyright}>
                <p>&copy; {new Date().getFullYear()} {siteConfig.copyrightText || 'AIMSS@Z. All rights reserved.'}</p>
            </div>
        </footer>
    );
};

export default Footer;
