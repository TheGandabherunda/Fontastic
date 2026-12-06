import React from 'react';
import { applyThemeWithTransition, resolveEffectiveTheme } from '@/lib/themeTransition';
import { useFontStore } from '@/stores/fontStore';

export function ThemeToggle() {
  const { theme, setTheme } = useFontStore();
  const buttonRef = React.useRef<HTMLButtonElement>(null);

  const activeTheme = resolveEffectiveTheme(theme);
  const isDark = activeTheme === 'dark';

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const nextTheme: 'light' | 'dark' = activeTheme === 'dark' ? 'light' : 'dark';
    applyThemeWithTransition(nextTheme, setTheme, {
      x: e.clientX,
      y: e.clientY,
      element: buttonRef.current,
    });
  };

  return (
    <button
      ref={buttonRef}
      id="theme-toggle"
      type="button"
      onClick={handleClick}
      className="theme-switcher-container flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      aria-label={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
      aria-live="polite"
      title={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
    >
      <span className="theme-toggle flex items-center justify-center" aria-hidden="true">
        <svg className="sun-and-moon h-4 w-4" width="16" height="16" viewBox="0 0 24 24">
          <circle
            className="sun"
            cx="12"
            cy="12"
            r="6"
            mask="url(#moon-mask)"
            fill="currentColor"
          />
          <g className="sun-beams">
            <circle cx="12" cy="3" r="1.25" />
            <circle cx="12" cy="21" r="1.25" />
            <circle cx="5.64" cy="5.64" r="1.25" />
            <circle cx="18.36" cy="18.36" r="1.25" />
            <circle cx="3" cy="12" r="1.25" />
            <circle cx="21" cy="12" r="1.25" />
            <circle cx="5.64" cy="18.36" r="1.25" />
            <circle cx="18.36" cy="5.64" r="1.25" />
          </g>
          <mask className="moon" id="moon-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            <circle cx="24" cy="10" r="6" fill="black" />
          </mask>
        </svg>
      </span>
    </button>
  );
}
