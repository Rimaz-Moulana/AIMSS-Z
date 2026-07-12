import Link from 'next/link';
import { FaFacebook, FaTwitter, FaInstagram, FaLinkedin } from 'react-icons/fa';
import styles from './Footer.module.css';

const Footer = () => {
    return (
        <footer className={styles.footer}>
            <div className={`container ${styles.footerContainer}`}>
                <div className={styles.column}>
                    <div className={styles.footerLogoSection}>
                        <img src="/images/zahira.jpg" alt="School logo" className={styles.footerLogoImg} />
                        <img src="/images/aims.jpg" alt="AIMSS logo" className={styles.footerLogoImg} />
                        <h3 className={styles.footerLogo}>AIMSS@Z</h3>
                    </div>
                    <p className={styles.description}>
                        Transforming Zahira National School into a center for excellence in Science education.
                    </p>
                    <div className={styles.socialIcons}>
                        <a href="https://www.facebook.com/share/187iZDm2rB/" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><FaFacebook /></a>
                    </div>
                </div>

                <div className={styles.column}>
                    <h4>Quick Links</h4>
                    <ul className={styles.linkList}>
                        <li><Link href="/about">About Us</Link></li>
                        <li><Link href="/activities">Activities</Link></li>
                        <li><Link href="/future-plans">Future Plans</Link></li>
                        <li><Link href="/contact">Contact Us</Link></li>
                    </ul>
                </div>

                <div className={styles.column}>
                    <h4>Contact Us</h4>
                    <p>Zahira National School</p>
                    <p>Hambantota, Sri Lanka</p>
                    <p>Email: <a href="mailto:zahirascienceunio@gmail.com">zahirascienceunio@gmail.com</a></p>
                    <p>Phone: <a href="tel:+94772254522">+94 772254522</a></p>
                </div>
            </div>

            <div className={styles.copyright}>
                <p>&copy; {new Date().getFullYear()} AIMSS@Z. All rights reserved.</p>
            </div>
        </footer>
    );
};

export default Footer;
