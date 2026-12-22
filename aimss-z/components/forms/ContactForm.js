'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FaUser, FaPhone } from 'react-icons/fa';
import { FormInput, FormTextarea } from './FormFields';
import { sendWhatsAppMessage, buildContactMessage } from '@/utils/whatsapp';
import { apiPost } from '@/utils/api';
import styles from './Forms.module.css';

const sriLankaPhone = /^(\+94|0)[0-9]{9}$/;

const schema = z.object({
    name: z.string().min(2, 'Name is required'),
    phone: z.string().regex(sriLankaPhone, 'Enter a valid Sri Lankan phone number (e.g. 0712345678)'),
    message: z.string().min(5, 'Please enter your message'),
});

export default function ContactForm({ onClose }) {
    const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
        resolver: zodResolver(schema),
    });

    const onSubmit = async (data) => {
        try {
            await apiPost(
                '/api/public/contact',
                {
                    name: data.name,
                    phone: data.phone,
                    subject: 'Website Contact Inquiry',
                    message: data.message,
                },
                { skipAuth: true }
            );
        } catch (err) {
            console.warn('Could not save contact submission to API:', err);
        }
        sendWhatsAppMessage(buildContactMessage(data));
        setTimeout(onClose, 500);
    };

    return (
        <div className={styles.formContainer}>
            {/* Header */}
            <div className={styles.formHeader} style={{ background: 'linear-gradient(135deg, #d97706, #b45309)' }}>
                <div className={styles.formIcon}>📞</div>
                <h2 className={styles.formTitle}>Contact AIMSS@Z</h2>
                <p className={styles.formSubtitle}>Have questions? Reach out to our team anytime.</p>
            </div>

            <div className={styles.infoBox} style={{ borderColor: '#d97706', background: '#fffbeb' }}>
                <h4>📍 We&apos;re here to help!</h4>
                <p style={{ fontSize: '0.88rem', color: '#6b7280', marginTop: '0.3rem' }}>
                    Your message will be sent directly to our WhatsApp. We typically respond within a few hours.
                </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <FormInput label="Your Name" name="name" register={register} error={errors.name}
                    icon={FaUser} placeholder="Mohamed Rimaz" required />

                <FormInput label="Phone Number" name="phone" register={register} error={errors.phone}
                    icon={FaPhone} placeholder="0712345678 or +94712345678" type="tel" required />

                <FormTextarea label="Your Message" name="message" register={register} error={errors.message}
                    placeholder="How can we help you?" rows={4} required />

                <div className={styles.btnRow}>
                    <button type="button" className={styles.cancelBtn} onClick={onClose}>Cancel</button>
                    <button type="submit" className={styles.submitBtn} style={{ background: '#d97706' }} disabled={isSubmitting}>
                        {isSubmitting ? <span className={styles.spinner} /> : '📲 Send WhatsApp Message'}
                    </button>
                </div>
            </form>
        </div>
    );
}
