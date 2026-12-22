'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FaUser, FaPhone, FaSchool, FaMapMarkerAlt } from 'react-icons/fa';
import { FormInput, FormTextarea, FormSelect } from './FormFields';
import { sendWhatsAppMessage, buildStudentMessage } from '@/utils/whatsapp';
import { apiPost } from '@/utils/api';
import styles from './Forms.module.css';

const sriLankaPhone = /^(\+94|0)[0-9]{9}$/;
const olGrades = ['A', 'B', 'C', 'S', 'W'].map(g => ({ value: g, label: g }));
const genderOptions = [{ value: 'Male', label: 'Male' }, { value: 'Female', label: 'Female' }];
const streamOptions = [
    { value: 'Physical Science', label: 'Physical Science (Combined Maths, Physics & Chemistry)' },
    { value: 'Biological Science', label: 'Biological Science (Biology, Physics & Chemistry)' },
];

const schema = z.object({
    studentName: z.string().min(2, 'Student name is required'),
    age: z.string()
        .min(1, 'Age is required')
        .refine((v) => Number(v) >= 15 && Number(v) <= 25, 'Age must be between 15 and 25'),
    gender: z.string().min(1, 'Gender is required'),
    parentPhone: z.string().regex(sriLankaPhone, 'Enter a valid Sri Lankan phone number'),
    mathsResult: z.string().min(1, 'Mathematics result is required'),
    scienceResult: z.string().min(1, 'Science result is required'),
    englishResult: z.string().min(1, 'English result is required'),
    fatherOccupation: z.string().min(2, "Father's occupation is required"),
    stream: z.string().min(1, 'Preferred stream is required'),
    previousSchool: z.string().min(2, 'Previous school name is required'),
    address: z.string().optional(),
});

export default function StudentEnrollmentForm({ onClose }) {
    const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
        resolver: zodResolver(schema),
    });

    const onSubmit = async (data) => {
        try {
            await apiPost('/api/public/enroll', data, { skipAuth: true });
        } catch (err) {
            console.warn('Could not save enrollment to API:', err);
        }
        sendWhatsAppMessage(buildStudentMessage(data));
        setTimeout(onClose, 500);
    };

    return (
        <div className={styles.formContainer}>
            {/* Header */}
            <div className={styles.formHeader} style={{ background: 'linear-gradient(135deg, #2563eb, #1d4ed8)' }}>
                <div className={styles.formIcon}>🎓</div>
                <h2 className={styles.formTitle}>Student Enrollment</h2>
                <p className={styles.formSubtitle}>Join the AIMSS@Z Advanced Level Science Programme</p>
                <span className={styles.badge}>Enroll for Free</span>
            </div>

            {/* Eligibility Info */}
            <div className={styles.infoBox} style={{ borderColor: '#2563eb', background: '#eff6ff' }}>
                <h4>✅ Eligibility Criteria</h4>
                <ul>
                    <li>📄 Completed G.C.E O/L examinations</li>
                    <li>🔬 Interested in A/L Science stream</li>
                    <li>📅 Committed to regular attendance</li>
                </ul>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <div className={styles.twoCol}>
                    <FormInput label="Student Name" name="studentName" register={register} error={errors.studentName}
                        icon={FaUser} placeholder="Full Name" required />
                    <FormInput label="Age" name="age" register={register} error={errors.age}
                        placeholder="e.g. 17" type="number" required />
                </div>

                <div className={styles.twoCol}>
                    <FormSelect label="Gender" name="gender" register={register} error={errors.gender}
                        options={genderOptions} required />
                    <FormInput label="Parent/Guardian Phone" name="parentPhone" register={register}
                        error={errors.parentPhone} icon={FaPhone} placeholder="0712345678" type="tel" required />
                </div>

                <p className={styles.sectionLabel}>O/L Results</p>
                <div className={styles.threeCol}>
                    <FormSelect label="Mathematics" name="mathsResult" register={register}
                        error={errors.mathsResult} options={olGrades} required />
                    <FormSelect label="Science" name="scienceResult" register={register}
                        error={errors.scienceResult} options={olGrades} required />
                    <FormSelect label="English" name="englishResult" register={register}
                        error={errors.englishResult} options={olGrades} required />
                </div>

                <div className={styles.twoCol}>
                    <FormInput label="Father's Occupation" name="fatherOccupation" register={register}
                        error={errors.fatherOccupation} placeholder="e.g. Farmer" required />
                    <FormSelect label="Preferred Stream" name="stream" register={register}
                        error={errors.stream} options={streamOptions} required />
                </div>

                <FormInput label="Previous School Name" name="previousSchool" register={register}
                    error={errors.previousSchool} icon={FaSchool} placeholder="e.g. Zahira National School" required />

                <FormTextarea label="Current Address" name="address" register={register}
                    error={errors.address} placeholder="Your home address (optional)" rows={2} />

                <div className={styles.btnRow}>
                    <button type="button" className={styles.cancelBtn} onClick={onClose}>Cancel</button>
                    <button type="submit" className={styles.submitBtn} style={{ background: '#2563eb' }} disabled={isSubmitting}>
                        {isSubmitting ? <span className={styles.spinner} /> : '📲 Enroll via WhatsApp'}
                    </button>
                </div>
            </form>
        </div>
    );
}
