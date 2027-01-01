"use client";
import Hero from '@/components/Hero';
import Section from '@/components/Section';
import Card from '@/components/Card';
import Stats from '@/components/Stats';
import CommunitySection from '@/components/CommunitySection';
import { sliderData, activities, stats } from '@/data/mockData';
import { useCms } from '@/app/context/CmsContext';
import { resolveAssetUrl } from '@/utils/api';
import styles from './page.module.css';
import Link from 'next/link';

const DEFAULT_TESTIMONIALS = [
  {
    id: 't-1',
    title: 'Mohamed Aadhil',
    subtitle: '2025 A/L Physical Science • Engineering Entrant',
    description: 'AIMSS@Z provided free seminars, past paper discussions, and online OMR exams that boosted my confidence for A/L Physics and Combined Maths.',
    imageUrl: '/images/testimonials/student-1.jpg',
  },
  {
    id: 't-2',
    title: 'Fathima Nusra',
    subtitle: '2025 A/L Biological Science • Medical Entrant',
    description: 'The dedicated teachers and structured study materials in Tamil medium helped me stay on track throughout the academic year.',
    imageUrl: '/images/testimonials/student-2.jpg',
  },
  {
    id: 't-3',
    title: 'Ahamed Rifkan',
    subtitle: '2026 A/L Physical Science Batch',
    description: 'Having Physics, Chemistry, and Combined Maths notes plus recorded video lessons in one portal made daily revision effortless.',
    imageUrl: '/images/testimonials/student-3.jpg',
  },
  {
    id: 't-4',
    title: 'Zainab Farhan',
    subtitle: '2026 A/L Biological Science Batch',
    description: 'Timed practice exams and instant analytics showed me exactly which Biology and Chemistry topics needed extra focus.',
    imageUrl: '/images/testimonials/student-4.jpg',
  },
];

export default function Home() {
  const { cms, siteConfig } = useCms();

  const heroSlides = cms.slider?.length
    ? cms.slider.map((s) => ({
        id: s.id,
        image: resolveAssetUrl(s.imageUrl || '/images/school.jpg'),
        title: s.title,
        description: s.description || '',
      }))
    : sliderData;

  const displayStats = cms.stat?.length
    ? cms.stat.map((st) => ({
        id: st.id,
        label: st.title,
        value: Number(String(st.subtitle || '0').replace(/[^0-9]/g, '')) || 0,
        suffix: String(st.subtitle || '').replace(/[0-9]/g, '') || '+',
      }))
    : stats;

  const displayActivities = cms.activity?.length
    ? cms.activity.map((a) => ({
        id: a.id,
        title: a.title,
        description: a.description || '',
        icon: a.subtitle || 'FaChalkboardTeacher',
      }))
    : activities;

  const testimonials = cms.testimonial?.length ? cms.testimonial : DEFAULT_TESTIMONIALS;
  const announcements = cms.announcement || [];

  return (
    <main>
      {announcements.length > 0 && (
        <div
          style={{
            background: 'var(--secondary-color)',
            color: '#ffffff',
            textAlign: 'center',
            padding: '0.6rem 1rem',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}
        >
          📢 {announcements[0].title}
          {announcements[0].description ? ` — ${announcements[0].description}` : ''}
        </div>
      )}

      <Hero data={heroSlides} />

      <Section className={styles.missionSection}>
        <div className={styles.introContent}>
          <h2>{siteConfig.welcomeTitle}</h2>
          <p className="lead">{siteConfig.welcomeLead}</p>
          <p>{siteConfig.welcomeBody}</p>
        </div>

        <div className={styles.missionVisionGrid}>
          <div className={styles.mvBox}>
            <h3>Our Mission</h3>
            <p>{siteConfig.missionText}</p>
          </div>
          <div className={styles.mvBox}>
            <h3>Our Vision</h3>
            <p>{siteConfig.visionText}</p>
          </div>
        </div>
      </Section>

      <Section background="dark" className={styles.statsSection}>
        <div className="container">
          <h2 className={styles.sectionTitleWhite}>Our Impact</h2>
          <Stats stats={displayStats} />
        </div>
      </Section>

      <Section>
        <h2 className={styles.sectionTitle}>What We Do</h2>
        <div className={styles.grid}>
          {displayActivities.slice(0, 3).map((activity) => (
            <Card
              key={activity.id}
              title={activity.title}
              description={activity.description}
              icon={activity.icon}
            />
          ))}
        </div>
        <div className={styles.centerBtn}>
          <Link href="/activities" className="btn btn-primary">
            View All Activities
          </Link>
        </div>
      </Section>

      {/* Testimonials Section (Editable via Admin CMS) */}
      <Section>
        <h2 className={styles.sectionTitle}>Student Testimonials</h2>
        <div className={styles.grid}>
          {testimonials.map((t) => (
            <div
              key={t.id}
              style={{
                background: 'var(--surface)',
                color: 'var(--text-color)',
                border: '1px solid var(--border-color)',
                borderRadius: '14px',
                padding: '1.5rem',
                boxShadow: 'var(--shadow-md)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.9rem',
              }}
            >
              <p style={{ fontStyle: 'italic', lineHeight: 1.65 }}>&ldquo;{t.description}&rdquo;</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginTop: 'auto' }}>
                <img
                  src={resolveAssetUrl(t.imageUrl || '/images/testimonials/student-1.jpg')}
                  alt={t.title}
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: '50%',
                    objectFit: 'cover',
                    border: '2px solid var(--primary-color)',
                    flexShrink: 0,
                  }}
                />
                <div>
                  <strong style={{ display: 'block', color: 'var(--primary-color)', fontSize: '0.98rem' }}>{t.title}</strong>
                  <span style={{ fontSize: '0.82rem', color: 'var(--muted-color)' }}>{t.subtitle}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <CommunitySection />
    </main>
  );
}
