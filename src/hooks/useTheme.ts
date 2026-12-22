import { useState, useEffect, useCallback } from 'react';
import type { ThemePreference } from '../types';
import { THEME_STORAGE_KEY } from '../data/mockData';
import { readStorage, writeStorage } from '../utils/storage';

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function useTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    const stored = readStorage(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }
    return 'system';
  });

  const [systemDark, setSystemDark] = useState<boolean>(getSystemPrefersDark);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDark = preference === 'dark' || (preference === 'system' && systemDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    writeStorage(THEME_STORAGE_KEY, preference);
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
  }, []);

  const toggleQuick = useCallback(() => {
    setPreferenceState((prev) => {
      const currentlyDark =
        prev === 'dark' || (prev === 'system' && getSystemPrefersDark());
      return currentlyDark ? 'light' : 'dark';
    });
  }, []);

  return { preference, setPreference, isDark, toggleQuick };
}
