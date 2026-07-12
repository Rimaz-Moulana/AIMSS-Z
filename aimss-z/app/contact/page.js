import Section from '@/components/Section';
import styles from './page.module.css';
import CommunitySection from '@/components/CommunitySection';

export default function Contact() {
    return (
        <main>
            <Section className={styles.headerSection}>
                <h1>Contact Us</h1>
                <p>Get in Touch with AIMSS@Z</p>
            </Section>
            <Section>
                <CommunitySection />
            </Section>
        </main>
    );
}
