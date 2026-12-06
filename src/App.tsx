import { useEffect } from 'react';
import '@fontsource-variable/inter';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AppLayout } from '@/components/layout/AppLayout';
import { useFontStore } from '@/stores/fontStore';
import './index.css';

export default function App() {
  const theme = useFontStore((s) => s.theme);
  const loadData = useFontStore((s) => s.loadData);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');

    if (theme === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      const apply = () => {
        const resolved = media.matches ? 'dark' : 'light';
        root.classList.toggle('dark', media.matches);
        root.classList.toggle('light', !media.matches);
        root.setAttribute('data-theme', resolved);
      };
      apply();
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }

    root.classList.add(theme);
    root.setAttribute('data-theme', theme);
    return undefined;
  }, [theme]);

  return (
    <ErrorBoundary>
      <AppLayout />
    </ErrorBoundary>
  );
}
