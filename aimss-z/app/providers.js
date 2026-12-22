"use client";
import { useEffect, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { CmsProvider } from './context/CmsContext';

export function Providers({ children }) {
    const [waitingWorker, setWaitingWorker] = useState(null);
    const [showUpdateBanner, setShowUpdateBanner] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

        let refreshing = false;
        const onControllerChange = () => {
            if (refreshing) return;
            refreshing = true;
            window.location.reload();
        };
        navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

        navigator.serviceWorker
            .register('/sw.js')
            .then((reg) => {
                if (reg.waiting) {
                    setWaitingWorker(reg.waiting);
                    setShowUpdateBanner(true);
                }

                reg.addEventListener('updatefound', () => {
                    const newWorker = reg.installing;
                    if (!newWorker) return;
                    newWorker.addEventListener('statechange', () => {
                        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                            setWaitingWorker(newWorker);
                            setShowUpdateBanner(true);
                        }
                    });
                });

                // Check for updates when user returns to the app tab
                const checkUpdate = () => reg.update().catch(() => {});
                window.addEventListener('focus', checkUpdate);
                const interval = setInterval(checkUpdate, 5 * 60 * 1000);

                return () => {
                    window.removeEventListener('focus', checkUpdate);
                    clearInterval(interval);
                };
            })
            .catch((error) => {
                console.warn('Service worker registration failed:', error);
            });

        return () => {
            navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
        };
    }, []);

    const handleRefreshApp = () => {
        if (waitingWorker) {
            waitingWorker.postMessage({ type: 'SKIP_WAITING' });
        } else {
            window.location.reload();
        }
    };

    return (
        <ThemeProvider>
            <CmsProvider>
                <AuthProvider>
                    {children}
                    {showUpdateBanner && (
                        <div
                            role="status"
                            aria-live="polite"
                            style={{
                                position: 'fixed',
                                bottom: '1.25rem',
                                right: '1.25rem',
                                zIndex: 9999,
                                maxWidth: '360px',
                                background: 'var(--primary-color, #004d4d)',
                                color: '#ffffff',
                                borderRadius: '12px',
                                padding: '1rem 1.15rem',
                                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.25)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.65rem',
                            }}
                        >
                            <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                                New Update Available
                            </div>
                            <div style={{ fontSize: '0.84rem', opacity: 0.92 }}>
                                A newer version of AIMSS@Z is ready. Refresh to load the latest features and fixes.
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                                <button
                                    type="button"
                                    onClick={() => setShowUpdateBanner(false)}
                                    style={{
                                        padding: '0.4rem 0.75rem',
                                        borderRadius: '6px',
                                        fontSize: '0.82rem',
                                        fontWeight: 600,
                                        background: 'rgba(255,255,255,0.16)',
                                        color: '#ffffff',
                                    }}
                                >
                                    Later
                                </button>
                                <button
                                    type="button"
                                    onClick={handleRefreshApp}
                                    style={{
                                        padding: '0.4rem 0.9rem',
                                        borderRadius: '6px',
                                        fontSize: '0.82rem',
                                        fontWeight: 700,
                                        background: 'var(--accent-color, #ffd700)',
                                        color: '#111827',
                                    }}
                                >
                                    Refresh Now
                                </button>
                            </div>
                        </div>
                    )}
                </AuthProvider>
            </CmsProvider>
        </ThemeProvider>
    );
}
