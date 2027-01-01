'use client';

import { useEffect } from 'react';

/**
 * Registers the offline-first service worker from every route in production
 * (not just the home page) so visiting /download or /about first still
 * enables full offline execution.
 */
export function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore registration failures (e.g. insecure HTTP non-localhost).
    });
  }, []);

  return null;
}
