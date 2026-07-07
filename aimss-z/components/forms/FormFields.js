import styles from './FormFields.module.css';

export function FormInput({ label, name, register, error, icon: Icon, placeholder, type = 'text', helper, required }) {
    return (
        <div className={styles.inputWrapper}>
            <label className={styles.label} htmlFor={name}>
                {label}{required && <span className={styles.required}>*</span>}
            </label>
            <div className={styles.inputBox}>
                {Icon && <Icon className={styles.icon} />}
                <input
                    id={name}
                    type={type}
                    placeholder={placeholder}
                    className={`${styles.input} ${!Icon ? styles.noIcon : ''} ${error ? styles.error : ''}`}
                    {...register(name)}
                />
            </div>
            {helper && <span className={styles.helper}>{helper}</span>}
            {error && <span className={styles.errorMsg}>⚠ {error.message}</span>}
        </div>
    );
}

export function FormTextarea({ label, name, register, error, placeholder, required, rows = 3 }) {
    return (
        <div className={styles.inputWrapper}>
            <label className={styles.label} htmlFor={name}>
                {label}{required && <span className={styles.required}>*</span>}
            </label>
            <textarea
                id={name}
                placeholder={placeholder}
                rows={rows}
                className={`${styles.textarea} ${error ? styles.error : ''}`}
                {...register(name)}
            />
            {error && <span className={styles.errorMsg}>⚠ {error.message}</span>}
        </div>
    );
}

export function FormSelect({ label, name, register, error, options, required, icon: Icon }) {
    return (
        <div className={styles.inputWrapper}>
            <label className={styles.label} htmlFor={name}>
                {label}{required && <span className={styles.required}>*</span>}
            </label>
            <div className={styles.inputBox}>
                {Icon && <Icon className={styles.icon} />}
                <select
                    id={name}
                    className={`${styles.select} ${error ? styles.error : ''}`}
                    {...register(name)}
                >
                    <option value="">Select...</option>
                    {options.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                </select>
                <span className={styles.chevron}>▼</span>
            </div>
            {error && <span className={styles.errorMsg}>⚠ {error.message}</span>}
        </div>
    );
}

export function FormCheckbox({ label, name, register, error }) {
    return (
        <div className={styles.checkboxWrapper}>
            <input
                id={name}
                type="checkbox"
                className={styles.checkbox}
                {...register(name)}
            />
            <label htmlFor={name} className={styles.checkboxLabel}>{label}</label>
            {error && <span className={styles.errorMsg}>⚠ {error.message}</span>}
        </div>
    );
}
