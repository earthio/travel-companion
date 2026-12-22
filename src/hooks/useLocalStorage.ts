import { useState, useEffect, useCallback, useRef } from 'react';
import { readStorage, writeStorage } from '../utils/storage';

interface UseLocalStorageOptions<T> {
  validator?: (value: unknown) => value is T;
  onWriteError?: () => void;
}

export function useLocalStorage<T>(
  key: string,
  initialFactory: () => T,
  options?: UseLocalStorageOptions<T>
) {
  const loadedFromStorageRef = useRef(false);
  const skipNextWriteRef = useRef(false);
  const validatorRef = useRef(options?.validator);
  validatorRef.current = options?.validator;
  const onWriteErrorRef = useRef(options?.onWriteError);
  onWriteErrorRef.current = options?.onWriteError;

  const [value, setValue] = useState<T>(() => {
    const raw = readStorage(key);
    if (raw) {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (!validatorRef.current || validatorRef.current(parsed)) {
          loadedFromStorageRef.current = true;
          return parsed as T;
        }
      } catch {
        // Fallback to default data if storage JSON is corrupted
      }
    }
    return initialFactory();
  });

  useEffect(() => {
    if (loadedFromStorageRef.current) {
      loadedFromStorageRef.current = false;
      skipNextWriteRef.current = false;
      return;
    }
    if (skipNextWriteRef.current) {
      skipNextWriteRef.current = false;
      return;
    }
    const ok = writeStorage(key, JSON.stringify(value));
    if (!ok) {
      onWriteErrorRef.current?.();
    }
  }, [key, value]);

  const resetValue = useCallback(
    (next?: T) => {
      const resolved = next !== undefined ? next : initialFactory();
      setValue(resolved);
    },
    [initialFactory]
  );

  return [value, setValue, resetValue] as const;
}
