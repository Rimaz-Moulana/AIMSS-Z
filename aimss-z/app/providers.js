"use client";
import { useEffect } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { CmsProvider } from './context/CmsContext';

export function Providers({ children }) {
    useEffect(() => {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js').catch((error) => {
                console.warn('Service worker registration failed:', error);
            });
        }
    }, []);

    return (
        <ThemeProvider>
            <CmsProvider>
                <AuthProvider>{children}</AuthProvider>
            </CmsProvider>
        </ThemeProvider>
    );
}
