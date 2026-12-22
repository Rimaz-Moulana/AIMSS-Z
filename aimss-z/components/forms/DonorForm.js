'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FaUser, FaBuilding, FaPhone, FaRupeeSign } from 'react-icons/fa';
import { FormInput, FormTextarea, FormCheckbox } from './FormFields';
import { sendWhatsAppMessage, buildDonorMessage } from '@/utils/whatsapp';
import { apiPost } from '@/utils/api';
import styles from './Forms.module.css';

const sriLankaPhone = /^(\+94|0)[0-9]{9}$/;

const schema = z.object({
    fullName: z.string().min(2, 'Full name is required'),
    organization: z.string().optional(),
    phone: z.string().regex(sriLankaPhone, 'Enter a valid Sri Lankan phone number (e.g. 0712345678)'),
    contribution: z.string()
        .min(1, 'Monthly contribution is required')
        .refine((v) => !isNaN(Number(v)) && Number(v) > 0, 'Enter a valid positive amount'),
    message: z.string().optional(),
    agree: z.boolean().refine((v) => v === true, 'You must agree to be contacted'),
});

export default function DonorForm({ onClose }) {
    const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
        resolver: zodResolver(schema),
        defaultValues: { agree: false },
    });

    const onSubmit = async (data) => {
        try {
            await apiPost(
                '/api/public/donate',
                {
                    name: data.fullName,
                    phone: data.phone,
                    organization: data.organization || '',
                    donationType: 'Monthly Donor',
                    amount: data.contribution,
                    message: data.message || '',
                },
                { skipAuth: true }
            );
        } catch (err) {
            console.warn('Could not save donor submission to API:', err);
        }
        sendWhatsAppMessage(buildDonorMessage(data));
        setTimeout(onClose, 500);
    };

    return (
        <div className={styles.formContainer}>
            {/* Header */}
            <div className={styles.formHeader} style={{ background: 'linear-gradient(135deg, #059669, #047857)' }}>
                <div className={styles.formIcon}>❤️</div>
                <h2 className={styles.formTitle}>Become a Monthly Donor</h2>
                <p className={styles.formSubtitle}>Support future scientists through your monthly contribution.</p>
                <span className={styles.badge}>100% Free Education Initiative</span>
            </div>

            {/* Info Box */}
            <div className={styles.infoBox}>
                <h4>💡 Why become a donor?</h4>
                <ul>
                    <li>📚 Learning materials for students</li>
                    <li>🔬 Laboratory sessions & equipment</li>
                    <li>🎓 Scholarships for deserving students</li>
                    <li>📢 Student seminars & workshops</li>
                </ul>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <FormInput label="Full Name" name="fullName" register={register} error={errors.fullName}
                    icon={FaUser} placeholder="Mohamed Rimaz" required />

                <FormInput label="Organization / Company" name="organization" register={register}
                    error={errors.organization} icon={FaBuilding} placeholder="(Optional)" />

                <FormInput label="Phone Number" name="phone" register={register} error={errors.phone}
                    icon={FaPhone} placeholder="0712345678 or +94712345678" type="tel" required />

                <FormInput
                    label="Expected Monthly Contribution (LKR)" name="contribution"
                    register={register} error={errors.contribution}
                    icon={FaRupeeSign} placeholder="e.g. 1000" type="number"
                    helper="Example: Rs. 1000 per month" required
                />

                <FormTextarea label="Additional Message" name="message" register={register}
                    error={errors.message} placeholder="Any message for our team... (optional)" rows={3} />

                <FormCheckbox
                    label="I agree to be contacted regarding my donation."
                    name="agree" register={register} error={errors.agree}
                />

                <div className={styles.btnRow}>
                    <button type="button" className={styles.cancelBtn} onClick={onClose}>Cancel</button>
                    <button type="submit" className={styles.submitBtn} disabled={isSubmitting}>
                        {isSubmitting ? <span className={styles.spinner} /> : '📲 Send via WhatsApp'}
                    </button>
                </div>
            </form>
        </div>
    );
}
