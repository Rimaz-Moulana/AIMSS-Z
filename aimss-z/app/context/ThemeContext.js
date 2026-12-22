"use client";
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiGet } from '@/utils/api';

const DEFAULT_APPEARANCE = {
    presetName: 'AIMSS@Z Classic',
    primaryColor: '#004d4d',
    secondaryColor: '#800000',
    accentColor: '#ffd700',
    defaultTheme: 'light',
    brandName: 'AIMSS@Z',
};

const ThemeContext = createContext();

export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (!context) {
        return {
            theme: 'light',
            toggleTheme: () => { },
            setThemeMode: () => { },
            appearance: DEFAULT_APPEARANCE,
            applyAppearance: () => { },
        };
    }
    return context;
};

function applyCssPalette(app) {
    if (typeof document === 'undefined' || !app) return;
    const root = document.documentElement.style;
    if (app.primaryColor) root.setProperty('--primary-color', app.primaryColor);
    if (app.secondaryColor) root.setProperty('--secondary-color', app.secondaryColor);
    if (app.accentColor) root.setProperty('--accent-color', app.accentColor);
}

export const ThemeProvider = ({ children }) => {
    const [theme, setTheme] = useState('light');
    const [appearance, setAppearance] = useState(DEFAULT_APPEARANCE);
    const [mounted, setMounted] = useState(false);

    const applyAppearance = useCallback((nextApp) => {
        const merged = { ...DEFAULT_APPEARANCE, ...nextApp };
        setAppearance(merged);
        applyCssPalette(merged);
        localStorage.setItem('aimss_appearance', JSON.stringify(merged));
    }, []);

    useEffect(() => {
        setMounted(true);
        const savedTheme = localStorage.getItem('theme');
        const initialTheme = savedTheme || 'light';
        setTheme(initialTheme);
        document.documentElement.setAttribute('data-theme', initialTheme);

        try {
            const cachedApp = localStorage.getItem('aimss_appearance');
            if (cachedApp) {
                const parsed = JSON.parse(cachedApp);
                setAppearance(parsed);
                applyCssPalette(parsed);
            }
        } catch {
            // ignore
        }

        apiGet('/api/public/appearance', { skipAuth: true })
            .then((res) => {
                if (res?.appearance) {
                    applyAppearance(res.appearance);
                    if (!savedTheme && res.appearance.defaultTheme) {
                        setTheme(res.appearance.defaultTheme);
                        document.documentElement.setAttribute('data-theme', res.appearance.defaultTheme);
                    }
                }
            })
            .catch(() => {
                // fallback to cached/default appearance
            });
    }, [applyAppearance]);

    const setThemeMode = (newTheme) => {
        setTheme(newTheme);
        localStorage.setItem('theme', newTheme);
        document.documentElement.setAttribute('data-theme', newTheme);
    };

    const toggleTheme = () => {
        setThemeMode(theme === 'light' ? 'dark' : 'light');
    };

    if (!mounted) {
        return <>{children}</>;
    }

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme, setThemeMode, appearance, applyAppearance }}>
            {children}
        </ThemeContext.Provider>
    );
};
