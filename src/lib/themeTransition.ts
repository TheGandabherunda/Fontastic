import { flushSync } from 'react-dom';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface ThemeTransitionOrigin {
  x?: number;
  y?: number;
  element?: HTMLElement | null;
}

export function resolveEffectiveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'dark') return 'dark';
  if (pref === 'light') return 'light';
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function applyThemeToDocument(activeTheme: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(activeTheme);
  root.setAttribute('data-theme', activeTheme);
}

/**
 * Switches theme preference using a circular radial View Transition reveal
 * expanding from the clicked coordinates (or element center on keyboard activation).
 */
export function applyThemeWithTransition(
  nextPref: ThemePreference,
  setTheme: (theme: ThemePreference) => Promise<void>,
  origin?: ThemeTransitionOrigin
): void {
  const nextEffective = resolveEffectiveTheme(nextPref);

  const commit = () => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('theme-preference', nextPref);
      } catch {
        // Ignore storage restrictions
      }
      window.dispatchEvent(new CustomEvent('themeChange', { detail: nextEffective }));
    }
    applyThemeToDocument(nextEffective);
    void setTheme(nextPref);
  };

  if (typeof document === 'undefined' || typeof window === 'undefined') {
    commit();
    return;
  }

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };

  const canAnimate =
    typeof doc.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const prevEffective: 'light' | 'dark' = document.documentElement.classList.contains('dark')
    ? 'dark'
    : 'light';

  if (prevEffective === nextEffective) {
    commit();
    return;
  }

  let x = origin?.x ?? 0;
  let y = origin?.y ?? 0;
  if ((x === 0 && y === 0) || !Number.isFinite(x) || !Number.isFinite(y)) {
    const el = origin?.element;
    if (el) {
      const rect = el.getBoundingClientRect();
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    } else {
      x = window.innerWidth / 2;
      y = window.innerHeight / 2;
    }
  }

  if (canAnimate && doc.startViewTransition) {
    const maxSize = Math.max(window.innerWidth, window.innerHeight) * 10;

    const existing = document.getElementById('theme-transition-styles');
    if (existing) existing.remove();

    const transitionStyles = `
      ::view-transition-old(root),
      ::view-transition-new(root) {
        animation: none;
        mix-blend-mode: normal;
      }
      ::view-transition-group(root) {
        animation-duration: 1000ms;
        animation-timing-function: ease-in-out;
      }
      ::view-transition-new(root) {
        animation: themeReveal 1000ms ease-in-out forwards;
        transform-origin: ${x}px ${y}px;
        mask: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="-66 -66 132 132"><defs><filter id="blur"><feGaussianBlur stdDeviation="5"/></filter></defs><circle cx="0" cy="0" r="33" fill="black" filter="url(%23blur)"/></svg>') ${x}px ${y}px / 0 no-repeat;
      }
      ::view-transition-old(root),
      .dark::view-transition-old(root) {
        transform-origin: ${x}px ${y}px;
        animation: none;
        z-index: -1;
      }
      @keyframes themeReveal {
        0% {
          mask-position: ${x}px ${y}px;
          mask-size: 0;
        }
        100% {
          mask-position: ${x - maxSize / 2}px ${y - maxSize / 2}px;
          mask-size: ${maxSize}px;
        }
      }
    `;

    const styleSheet = document.createElement('style');
    styleSheet.id = 'theme-transition-styles';
    styleSheet.textContent = transitionStyles;
    document.head.appendChild(styleSheet);

    try {
      doc
        .startViewTransition(() => {
          flushSync(() => {
            commit();
          });
        })
        .finished.then(() => {
          window.setTimeout(() => {
            document.getElementById('theme-transition-styles')?.remove();
          }, 100);
        })
        .catch(() => {
          document.getElementById('theme-transition-styles')?.remove();
          commit();
        });
    } catch {
      document.getElementById('theme-transition-styles')?.remove();
      commit();
    }
    return;
  }

  commit();
}
