"use client";
import Section from '@/components/Section';
import Image from 'next/image';
import { events } from '@/data/mockData';
import { useCms } from '@/app/context/CmsContext';
import { resolveAssetUrl } from '@/utils/api';
import styles from './page.module.css';

export default function Gallery() {
    const { cms } = useCms();
    const displayEvents = cms.event?.length
        ? cms.event.map((e) => ({
            id: e.id,
            title: e.title,
            date: e.subtitle || '',
            description: e.description || '',
            image: resolveAssetUrl(e.imageUrl || '/images/school.jpg'),
        }))
        : events;

    return (
        <main>
            <Section className={styles.headerSection}>
                <h1>Gallery &amp; Events</h1>
                <p>Celebrating Our Achievements and Moments</p>
            </Section>

            <Section>
                <div className={styles.galleryGrid}>
                    {displayEvents.map((event) => (
                        <div key={event.id} className={styles.eventCard}>
                            <div className={styles.eventImage}>
                                <Image
                                    src={event.image}
                                    alt={event.title}
                                    fill
                                    loading="lazy"
                                    sizes="(max-width: 768px) 100vw, 33vw"
                                    style={{ objectFit: 'cover' }}
                                />
                            </div>
                            <div className={styles.eventContent}>
                                <span className={styles.date}>{event.date}</span>
                                <h3>{event.title}</h3>
                                <p>{event.description}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </Section>
        </main>
    );
}
