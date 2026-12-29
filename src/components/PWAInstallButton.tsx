'use client';
import { useState } from 'react';
import { usePWAInstall } from '@/lib/usePWAInstall';

/** In-app PWA install button styled to match Examify's hand-drawn sketch header. */
export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button type="button" className="sketch-pill header-btn pwa-install-btn" onClick={install}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
        <span>تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button type="button" className="sketch-pill header-btn pwa-install-btn" onClick={() => setShowIOSGuide(true)}>
          تثبيت على iOS
        </button>
        {showIOSGuide && (
          <div className="c-overlay" role="dialog" aria-modal="true" aria-labelledby="ios-guide-title" onClick={() => setShowIOSGuide(false)}>
            <div className="c-dialog" onClick={(e) => e.stopPropagation()}>
              <h3 id="ios-guide-title">تثبيت التطبيق على iPhone / iPad</h3>
              <p>
                1. اضغط على زر <strong>مشاركة (Share)</strong> في شريط Safari.<br />
                2. مرّر لأسفل واضغط على <strong>إضافة إلى الشاشة الرئيسية</strong>.
              </p>
              <div className="c-actions">
                <button type="button" className="primary" onClick={() => setShowIOSGuide(false)}>حسنًا</button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
