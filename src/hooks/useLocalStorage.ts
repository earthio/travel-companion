import { useState, useEffect, useCallback } from 'react';

export function useLocalStorage<T>(key: string, initialFactory: () => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        return JSON.parse(raw) as T;
      }
    } catch {
      // Fallback to default data if storage is unavailable or corrupted
    }
    return initialFactory();
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota errors in restricted browsing modes
    }
  }, [key, value]);

  const resetValue = useCallback((next?: T) => {
    const resolved = next !== undefined ? next : initialFactory();
    setValue(resolved);
    try {
      window.localStorage.setItem(key, JSON.stringify(resolved));
    } catch {
      // Ignore storage errors
    }
  }, [key, initialFactory]);

  return [value, setValue, resetValue] as const;
}
