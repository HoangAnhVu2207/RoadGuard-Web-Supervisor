import {useCallback, useEffect, useState} from 'react';
import type {Theme, ThemeSwitchVariant} from '@/components/arc/theme-switch/theme-switch';

const STORAGE_KEY = 'rg-sup-theme';

function readStoredTheme(): Theme {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function applyThemeToDom(theme: Theme) {
  const root = document.documentElement;
  root.dataset.accent = 'orange';
  if (theme === 'dark') {
    root.dataset.theme = 'dark';
  } else {
    delete root.dataset.theme;
  }
}

export function initTheme() {
  applyThemeToDom(readStoredTheme());
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readStoredTheme);

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  const changeTheme = useCallback((next: Theme, _variant?: ThemeSwitchVariant) => {
    const commit = () => {
      try { localStorage.setItem(STORAGE_KEY, next); } catch { /* ignore */ }
      applyThemeToDom(next);
      setTheme(next);
    };
    const doc = document as Document & {startViewTransition?: (cb: () => void) => unknown};
    if (typeof doc.startViewTransition === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      doc.startViewTransition(commit);
    } else {
      commit();
    }
  }, []);

  return {theme, changeTheme};
}
