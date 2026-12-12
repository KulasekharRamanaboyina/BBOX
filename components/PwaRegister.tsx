'use client';

import { useEffect, useState } from 'react';
import { Download, X, Smartphone, Check } from 'lucide-react';

export function PwaRegister() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Unregister Service Worker in development to prevent stale chunk hydration mismatches
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      if (process.env.NODE_ENV !== 'production') {
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((reg) => reg.unregister());
        });
      } else {
        navigator.serviceWorker
          .register('/sw.js')
          .then((reg) => {
            console.log('[5MC BBOX PWA] Service Worker registered:', reg.scope);
          })
          .catch((err) => {
            console.error('[5MC BBOX PWA] Service Worker registration failed:', err);
          });
      }
    }

    // Check if running in standalone mode (already installed)
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    if (isStandalone) {
      setIsInstalled(true);
      return;
    }

    // Capture beforeinstallprompt event (Chrome, Edge, Android)
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBanner(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    // Detect appinstalled
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      setShowInstallBanner(false);
      setDeferredPrompt(null);
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
    setShowInstallBanner(false);
  };

  if (!showInstallBanner || isInstalled) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-sm bg-[#FFFFFF] border border-amber-500/40 rounded-xl p-3.5 shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-4 duration-200">
      <div className="w-9 h-9 rounded-full bg-white p-0.5 ring-2 ring-amber-500/40 flex items-center justify-center shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/5m-collective-logo.png" alt="5MC BBOX" className="w-full h-full object-contain rounded-full" />
      </div>

      <div className="flex-1 min-w-0">
        <h4 className="text-xs font-bold text-[#0B1C30] flex items-center gap-1.5">
          <Smartphone className="w-3.5 h-3.5 text-[#9A651B]" />
          <span>Install 5MC BBOX</span>
        </h4>
        <p className="text-[10px] text-[#43474E] truncate">
          Add to Home Screen for fast, full-screen mobile access.
        </p>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          onClick={handleInstallClick}
          className="px-2.5 py-1 bg-[#022448] hover:bg-[#1E3A5F] text-white font-bold text-[11px] rounded-lg transition shadow-sm flex items-center gap-1"
        >
          <Download className="w-3 h-3" />
          <span>Install</span>
        </button>
        <button
          onClick={() => setShowInstallBanner(false)}
          className="p-1 text-[#74777F] hover:text-[#43474E] transition rounded"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
