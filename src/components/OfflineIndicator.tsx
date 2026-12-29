'use client';
import { useEffect, useState } from 'react';

/** Subtle Arabic offline notice shown only when connectivity drops. */
export function OfflineIndicator() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  if (online) return null;
  return (
    <div className="offline-banner" role="status">
      وضع عدم الاتصال — بعض الميزات (الذكاء الاصطناعي والحفظ) تحتاج إلى إنترنت
    </div>
  );
}
