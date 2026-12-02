import { useEffect } from 'react';
import '@fontsource-variable/inter';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AppLayout } from '@/components/layout/AppLayout';
import { useFontStore } from '@/stores/fontStore';
import './index.css';

export default function App() {
  const { theme, loadData } = useFontStore();

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');

    if (theme === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      const apply = () => {
        root.classList.toggle('dark', media.matches);
        root.classList.toggle('light', !media.matches);
      };
      apply();
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }

    root.classList.add(theme);
    return undefined;
  }, [theme]);

  return (
    <ErrorBoundary>
      <AppLayout />
    </ErrorBoundary>
  );
}
