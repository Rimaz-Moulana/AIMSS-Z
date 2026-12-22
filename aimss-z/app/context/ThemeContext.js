"use client";
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiGet } from '@/utils/api';

const DEFAULT_APPEARANCE = {
    presetName: 'AIMSS@Z Classic',
    primaryColor: '#004d4d',
    secondaryColor: '#800000',
    accentColor: '#ffd700',
    lightBgColor: '#f8f9fa',
    lightTextColor: '#333333',
    darkBgColor: '#1a1a1a',
    darkTextColor: '#e0e0e0',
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

function applyCssPalette(app, currentTheme) {
    if (typeof document === 'undefined' || !app) return;
    const root = document.documentElement.style;
    if (app.primaryColor) root.setProperty('--primary-color', app.primaryColor);
    if (app.secondaryColor) root.setProperty('--secondary-color', app.secondaryColor);
    if (app.accentColor) root.setProperty('--accent-color', app.accentColor);
    if (currentTheme === 'dark') {
        if (app.darkBgColor) root.setProperty('--background-color', app.darkBgColor);
        if (app.darkTextColor) root.setProperty('--text-color', app.darkTextColor);
    } else {
        if (app.lightBgColor) root.setProperty('--background-color', app.lightBgColor);
        if (app.lightTextColor) root.setProperty('--text-color', app.lightTextColor);
    }
}

export const ThemeProvider = ({ children }) => {
    const [theme, setTheme] = useState('light');
    const [appearance, setAppearance] = useState(DEFAULT_APPEARANCE);
    const [mounted, setMounted] = useState(false);

    const applyAppearance = useCallback((nextApp, modeOverride) => {
        const merged = { ...DEFAULT_APPEARANCE, ...nextApp };
        setAppearance(merged);
        const activeTheme = modeOverride || document.documentElement.getAttribute('data-theme') || 'light';
        applyCssPalette(merged, activeTheme);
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
                applyCssPalette(parsed, initialTheme);
            }
        } catch {
            // ignore
        }

        apiGet('/api/public/appearance', { skipAuth: true })
            .then((res) => {
                if (res?.appearance) {
                    const targetTheme = !savedTheme && res.appearance.defaultTheme ? res.appearance.defaultTheme : initialTheme;
                    if (!savedTheme && res.appearance.defaultTheme) {
                        setTheme(targetTheme);
                        document.documentElement.setAttribute('data-theme', targetTheme);
                    }
                    applyAppearance(res.appearance, targetTheme);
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
        applyCssPalette(appearance, newTheme);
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
