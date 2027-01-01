"use client";
import { useEffect, useState } from 'react';
import { FaDownload, FaTimes } from 'react-icons/fa';

function detectPlatform() {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  if (/Mac/i.test(ua)) return 'macos';
  if (/Win/i.test(ua)) return 'windows';
  return 'linux';
}

const OS_GUIDE = {
  ios: {
    title: 'Install AIMSS@Z on iPhone / iPad',
    steps: [
      'Tap the Share button (square with upward arrow) at the bottom/top of Safari.',
      'Scroll down and tap "Add to Home Screen".',
      'Tap "Add" in the top-right corner to launch AIMSS@Z like a native app.',
    ],
  },
  macos: {
    title: 'Install AIMSS@Z on macOS',
    steps: [
      'In Chrome / Edge: click the Install icon in the right side of the address bar (or Menu → Save and Share → Install AIMSS@Z).',
      'In Safari (macOS Sonoma+): click File → "Add to Dock..." in the menu bar.',
    ],
  },
  windows: {
    title: 'Install AIMSS@Z on Windows',
    steps: [
      'In Chrome or Microsoft Edge, click the Install App icon in the right side of the address bar.',
      'Or open Browser Menu (⋮ / ⋯) → "Install AIMSS@Z" / "Apps → Install this site as an app".',
    ],
  },
  android: {
    title: 'Install AIMSS@Z on Android',
    steps: [
      'Open Browser Menu (⋮) in Chrome, Edge, or Samsung Internet.',
      'Tap "Install app" or "Add to Home screen" and confirm.',
    ],
  },
  linux: {
    title: 'Install AIMSS@Z on Desktop',
    steps: [
      'In Chrome, Brave, or Edge, click the Install icon in the address bar.',
      'Or open Menu (⋮) → "Save and Share" → "Install AIMSS@Z".',
    ],
  },
};

export default function PwaInstallButton({ mobile = false, onAfterClick }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [platform, setPlatform] = useState('desktop');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setPlatform(detectPlatform());

    const checkInstalled = () => {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true;
      setIsInstalled(standalone);
    };
    checkInstalled();

    if (window.__pwaInstallPrompt) {
      setDeferredPrompt(window.__pwaInstallPrompt);
    }

    const onPromptReady = () => {
      if (window.__pwaInstallPrompt) {
        setDeferredPrompt(window.__pwaInstallPrompt);
      }
    };
    const onBeforeInstall = (e) => {
      e.preventDefault();
      window.__pwaInstallPrompt = e;
      setDeferredPrompt(e);
    };
    const onAppInstalled = () => {
      window.__pwaInstallPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
      setShowGuide(false);
    };

    window.addEventListener('pwa-prompt-ready', onPromptReady);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('pwa-prompt-ready', onPromptReady);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleInstallClick = async () => {
    const promptEvent = deferredPrompt || (typeof window !== 'undefined' ? window.__pwaInstallPrompt : null);
    if (promptEvent) {
      promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice?.outcome === 'accepted') {
        window.__pwaInstallPrompt = null;
        setDeferredPrompt(null);
      }
      if (onAfterClick) onAfterClick();
      return;
    }
    setShowGuide(true);
  };

  const guide = OS_GUIDE[platform] || OS_GUIDE.windows;

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        style={
          mobile
            ? {
                width: '100%',
                padding: '1rem',
                border: 'none',
                borderTop: '1px solid rgba(255, 255, 255, 0.1)',
                background: 'rgba(255, 255, 255, 0.08)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.95rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                cursor: 'pointer',
              }
            : {
                padding: '0.5rem 0.95rem',
                fontSize: '0.86rem',
                borderRadius: '10px',
                border: '1.5px solid rgba(255, 255, 255, 0.45)',
                background: 'rgba(255, 255, 255, 0.14)',
                color: '#ffffff',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }
        }
        title="Install AIMSS@Z App (Android, iOS, macOS, Windows)"
      >
        <FaDownload />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowGuide(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            zIndex: 2000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 440,
              background: 'var(--surface, #ffffff)',
              color: 'var(--text-color, #0f172a)',
              borderRadius: '16px',
              padding: '1.5rem',
              border: '1px solid var(--border-color, #e2e8f0)',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.28)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--primary-color, #1E3A8A)' }}>
                {guide.title}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                style={{ background: 'transparent', border: 'none', color: 'var(--muted-color, #64748b)', fontSize: '1.1rem', cursor: 'pointer' }}
              >
                <FaTimes />
              </button>
            </div>
            <ol style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.9rem', lineHeight: 1.55, marginBottom: '1.15rem' }}>
              {guide.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <div style={{ fontSize: '0.78rem', opacity: 0.75, marginBottom: '1rem' }}>
              Supports Android, iOS/iPadOS, macOS, Windows &amp; Linux.
            </div>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => {
                setShowGuide(false);
                if (onAfterClick) onAfterClick();
              }}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
