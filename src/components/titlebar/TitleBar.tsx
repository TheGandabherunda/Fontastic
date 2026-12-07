import React from 'react';
import { Code2, Search, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { FontasticLogo } from '@/components/ui/Logo';
import { api } from '@/lib/api';
import { isMacPlatform } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

interface TitleBarProps {
  searchInputRef: React.RefObject<HTMLInputElement>;
}

export function TitleBar({ searchInputRef }: TitleBarProps) {
  const { searchFilter, setFilters } = useFontStore(
    useShallow((s) => ({
      searchFilter: s.filters.search,
      setFilters: s.setFilters,
    }))
  );

  const [isMaximized, setIsMaximized] = React.useState(false);
  const [devToolsEnabled, setDevToolsEnabled] = React.useState(false);
  const [localSearch, setLocalSearch] = React.useState(searchFilter);
  const logoSpinRef = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    const scrollPositions = new WeakMap<EventTarget, number>();
    let rotationDeg = 0;
    let rafId: number | null = null;

    const flushRotation = () => {
      rafId = null;
      if (logoSpinRef.current) {
        logoSpinRef.current.style.transform = `rotate(${rotationDeg.toFixed(2)}deg)`;
      }
    };

    const handleScroll = (e: Event) => {
      const el =
        e.target === document
          ? document.documentElement
          : e.target instanceof Element
            ? e.target
            : null;
      if (!el) return;

      const currentTop = el.scrollTop;
      const prevTop = scrollPositions.get(el) ?? 0;
      const deltaY = Math.max(-480, Math.min(480, currentTop - prevTop));
      scrollPositions.set(el, currentTop);
      if (deltaY === 0) return;

      // Positive delta (scrolling down) rotates clockwise; negative (scrolling up) anticlockwise.
      rotationDeg += deltaY * 0.35;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(flushRotation);
      }
    };

    window.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll, { capture: true });
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  React.useEffect(() => {
    setLocalSearch(searchFilter);
  }, [searchFilter]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== searchFilter) {
        void setFilters({ search: localSearch });
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [localSearch, searchFilter, setFilters]);

  React.useEffect(() => {
    void api.app
      .isDevToolsEnabled()
      .then(setDevToolsEnabled)
      .catch(() => setDevToolsEnabled(false));
    void api.window
      .isMaximized()
      .then(setIsMaximized)
      .catch(() => {});
    const off = api.on.windowMaximized((max) => setIsMaximized(max));
    return () => off();
  }, []);

  const handleMinimize = () => void api.window.minimize();
  const handleMaximize = () => void api.window.maximizeToggle().then(setIsMaximized);
  const handleClose = () => void api.window.close();

  return (
    <header
      onDoubleClick={handleMaximize}
      className="app-drag grid h-12 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-border bg-sidebar px-3"
    >
      <div className="flex items-center justify-self-start shrink-0">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center text-foreground"
          title="Fontastic"
          aria-label="Fontastic"
        >
          <span
            ref={logoSpinRef}
            data-testid="header-logo-spinner"
            className="inline-flex origin-center transition-transform duration-75 ease-out will-change-transform"
          >
            <FontasticLogo className="h-7 w-7" />
          </span>
        </div>
      </div>

      {/* Centered Search bar */}
      <div
        className="app-no-drag flex items-center justify-self-center min-w-0"
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <div className="relative w-72 sm:w-80 md:w-[420px] min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search fonts, styles, foundries..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            className="h-8 w-full rounded-xl bg-card pl-8 pr-12 text-xs text-foreground outline-none transition-colors focus:bg-background"
          />
          {localSearch ? (
            <button
              type="button"
              onClick={() => {
                setLocalSearch('');
                void setFilters({ search: '' });
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
              {isMacPlatform() ? 'Cmd+F' : 'Ctrl+F'}
            </kbd>
          )}
        </div>
      </div>

      <div
        className="app-no-drag flex items-center justify-self-end gap-1.5 shrink-0"
        onDoubleClick={(e) => e.stopPropagation()}
      >
        {devToolsEnabled && (
          <button
            type="button"
            onClick={() => void api.app.toggleDevTools()}
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            title="Inspect / Developer Tools (F12)"
            aria-label="Toggle Developer Tools"
          >
            <Code2 className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Windows Minimize / Maximize / Close controls */}
        <div
          className="flex items-center gap-0.5 rounded-xl bg-card p-0.5"
          role="group"
          aria-label="Window controls"
        >
          <button
            type="button"
            onClick={handleMinimize}
            className="flex h-6 w-7 items-center justify-center rounded-[7px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label="Minimize window"
            title="Minimize"
          >
            <svg
              viewBox="0 0 12 12"
              className="h-3 w-3 stroke-current"
              fill="none"
              strokeWidth="1.4"
            >
              <line x1="2.5" y1="6" x2="9.5" y2="6" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            onClick={handleMaximize}
            className="flex h-6 w-7 items-center justify-center rounded-[7px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
            title={isMaximized ? 'Restore' : 'Maximize'}
          >
            {isMaximized ? (
              <svg
                viewBox="0 0 12 12"
                className="h-3 w-3 stroke-current"
                fill="none"
                strokeWidth="1.25"
              >
                <rect x="2" y="3.5" width="6.5" height="6.5" rx="1.4" />
                <path d="M4 3.5V2.8A1.3 1.3 0 0 1 5.3 1.5h3.9a1.3 1.3 0 0 1 1.3 1.3v3.9A1.3 1.3 0 0 1 9.2 8H8.5" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 12 12"
                className="h-3 w-3 stroke-current"
                fill="none"
                strokeWidth="1.3"
              >
                <rect x="2.2" y="2.2" width="7.6" height="7.6" rx="1.8" />
              </svg>
            )}
          </button>

          <button
            type="button"
            onClick={handleClose}
            className="flex h-6 w-7 items-center justify-center rounded-[7px] text-muted-foreground transition-colors hover:bg-red-500 hover:text-white dark:hover:bg-red-600"
            aria-label="Close window"
            title="Close"
          >
            <svg
              viewBox="0 0 12 12"
              className="h-3 w-3 stroke-current"
              fill="none"
              strokeWidth="1.45"
            >
              <line x1="3" y1="3" x2="9" y2="9" strokeLinecap="round" />
              <line x1="9" y1="3" x2="3" y2="9" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
