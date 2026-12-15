import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import './index.css';

// Graceful one-shot recovery when an open tab navigates to a lazy chunk across a fresh deployment
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    try {
      const key = 'ft_preload_reload_ts';
      const last = Number(window.sessionStorage.getItem(key) || '0');
      const now = Date.now();
      if (now - last > 15_000) {
        event.preventDefault();
        window.sessionStorage.setItem(key, String(now));
        window.location.reload();
      }
    } catch {
      // Fall back to AppErrorBoundary if sessionStorage is unavailable
    }
  });
}

// Register PWA Service Worker ONLY on real HTTPS deployments (never on localhost, where stopping
// a dev preview server would leave a zombie cached shell with broken uncached images!)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const isLocalDev =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  if (isLocalDev) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => regs.forEach((r) => void r.unregister()))
      .catch(() => undefined);
  } else if (
    window.location.protocol === 'https:' &&
    !window.location.pathname.startsWith('/embed/')
  ) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Non-fatal in private browsing or restricted contexts
      });
    });
  }
}

// Optional zero-cookie Cloudflare Web Analytics beacon (loads only when VITE_CF_ANALYTICS_TOKEN is set)
const cfAnalyticsToken = import.meta.env.VITE_CF_ANALYTICS_TOKEN?.trim();
if (typeof document !== 'undefined' && cfAnalyticsToken) {
  const script = document.createElement('script');
  script.defer = true;
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  script.setAttribute('data-cf-beacon', JSON.stringify({ token: cfAnalyticsToken }));
  document.head.appendChild(script);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>,
);
