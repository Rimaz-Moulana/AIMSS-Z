'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import Modal from './forms/Modal';
import DonorForm from './forms/DonorForm';
import StudentEnrollmentForm from './forms/StudentEnrollmentForm';
import ContactForm from './forms/ContactForm';
import styles from './CommunitySection.module.css';

const cards = [
    {
        id: 'donor',
        emoji: '❤️',
        title: 'Become a Monthly Donor',
        desc: 'Support deserving students by contributing monthly towards educational activities and shaping the future of science education.',
        btn: 'Become a Donor',
        color: '#059669',
        gradient: 'linear-gradient(135deg, #d1fae5, #a7f3d0)',
        borderColor: '#6ee7b7',
    },
    {
        id: 'student',
        emoji: '🎓',
        title: 'Student Enrollment',
        desc: 'Join AIMSS@Z Advanced Level Science Programme and unlock your potential with the best guidance and support.',
        btn: 'Enroll Now',
        color: '#2563eb',
        gradient: 'linear-gradient(135deg, #dbeafe, #bfdbfe)',
        borderColor: '#93c5fd',
    },
    {
        id: 'contact',
        emoji: '📞',
        title: 'Contact Us',
        desc: 'Have questions? Reach out to our team anytime. We\'re happy to guide you towards the right path.',
        btn: 'Send Message',
        color: '#d97706',
        gradient: 'linear-gradient(135deg, #fef3c7, #fde68a)',
        borderColor: '#fcd34d',
    },
];

const fadeUp = {
    hidden: { opacity: 0, y: 40 },
    visible: (i) => ({ opacity: 1, y: 0, transition: { duration: 0.55, delay: i * 0.12, ease: 'easeOut' } }),
};

export default function CommunitySection() {
    const [open, setOpen] = useState(null); // 'donor' | 'student' | 'contact' | null

    return (
        <section className={styles.section}>
            <div className="container">
                <motion.div
                    className={styles.header}
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5 }}
                >
                    <span className={styles.pill}>🌟 Get Involved</span>
                    <h2 className={styles.heading}>Join AIMSS@Z Community</h2>
                    <p className={styles.sub}>
                        Together we build a generation of scientists. Choose how you&apos;d like to be part of our journey.
                    </p>
                </motion.div>

                <div className={styles.grid}>
                    {cards.map((card, i) => (
                        <motion.div
                            key={card.id}
                            className={styles.card}
                            custom={i}
                            initial="hidden"
                            whileInView="visible"
                            viewport={{ once: true }}
                            variants={fadeUp}
                            style={{ borderTop: `4px solid ${card.color}` }}
                        >
                            <div className={styles.iconWrap} style={{ background: card.gradient, border: `1.5px solid ${card.borderColor}` }}>
                                <span className={styles.emoji}>{card.emoji}</span>
                            </div>
                            <h3 className={styles.cardTitle} style={{ color: card.color }}>
                                {card.title}
                            </h3>
                            <p className={styles.cardDesc}>{card.desc}</p>
                            <motion.button
                                className={styles.cardBtn}
                                style={{ background: card.color }}
                                onClick={() => setOpen(card.id)}
                                whileHover={{ scale: 1.04, filter: 'brightness(1.1)' }}
                                whileTap={{ scale: 0.97 }}
                            >
                                {card.btn}
                            </motion.button>
                        </motion.div>
                    ))}
                </div>
            </div>

            {/* Modals */}
            <Modal isOpen={open === 'donor'} onClose={() => setOpen(null)} title="Donor Enrollment">
                <DonorForm onClose={() => setOpen(null)} />
            </Modal>
            <Modal isOpen={open === 'student'} onClose={() => setOpen(null)} title="Student Enrollment">
                <StudentEnrollmentForm onClose={() => setOpen(null)} />
            </Modal>
            <Modal isOpen={open === 'contact'} onClose={() => setOpen(null)} title="Contact Us">
                <ContactForm onClose={() => setOpen(null)} />
            </Modal>
        </section>
    );
}
