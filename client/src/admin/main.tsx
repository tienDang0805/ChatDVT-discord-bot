import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { LanguageProvider } from '../shared/i18n/LanguageContext';
import { ThemeProvider, useTheme } from '../shared/contexts/ThemeContext';
import { ErrorBoundary } from '../shared/components/ErrorBoundary';
import { AdminApp } from './core/AdminApp';
import { useEffect } from 'react';
import '../index.css';
import './styles.css';

function ControlCenter() {
  const { theme } = useTheme();
  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 875px)');
    const updateColor = () => {
      const color = narrow.matches ? '#0e1e1c' : theme === 'dark' ? '#182825' : '#ffffff';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
    };
    updateColor();
    narrow.addEventListener('change', updateColor);
    return () => narrow.removeEventListener('change', updateColor);
  }, [theme]);
  return <ErrorBoundary>
    <AdminApp />
    <Toaster position="top-right" containerClassName="cc-toasts" toastOptions={{ className: 'cc-toast' }} />
  </ErrorBoundary>;
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><LanguageProvider preferenceKey="dvt-admin-language">
    <ThemeProvider storageKey="dvt-admin-theme" initialTheme={document.documentElement.classList.contains('dark') ? 'dark' : 'light'}>
      <ControlCenter />
    </ThemeProvider>
  </LanguageProvider></BrowserRouter></React.StrictMode>,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin/', updateViaCache: 'none' })
      .catch(error => console.error('Control Center offline support could not start:', error));
  });
}
