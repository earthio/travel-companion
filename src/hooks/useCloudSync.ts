import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppData } from '../types';

const SYNC_CODE_KEY = 'travel-companion-sync-code';
const SYNC_UPDATED_KEY = 'travel-companion-sync-updated';
const LOCAL_UPDATED_KEY = 'travel-companion-local-updated';

function isValidAppData(data: unknown): data is AppData {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  return (
    Array.isArray(d.itinerary) &&
    Array.isArray(d.orderCards) &&
    Boolean(d.budget && typeof d.budget === 'object') &&
    Array.isArray(d.checklist)
  );
}

function isCloudApiAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.protocol === 'http:' ||
    window.location.protocol === 'https:'
  );
}

interface UseCloudSyncOptions {
  data: AppData;
  isOnline: boolean;
  onApplyCloudData: (cloudData: AppData) => void;
  onNotify: (message: string) => void;
}

export function useCloudSync({
  data,
  isOnline,
  onApplyCloudData,
  onNotify,
}: UseCloudSyncOptions) {
  const [syncCode, setSyncCode] = useState<string>(() => {
    try {
      return window.localStorage.getItem(SYNC_CODE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [lastSyncedAt, setLastSyncedAt] = useState<string>(() => {
    try {
      return window.localStorage.getItem(SYNC_UPDATED_KEY) || '';
    } catch {
      return '';
    }
  });

  const [isSyncing, setIsSyncing] = useState(false);

  const dataRef = useRef(data);
  dataRef.current = data;

  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  const syncCodeRef = useRef(syncCode);
  syncCodeRef.current = syncCode;

  const skipNextPushRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);
  const hasMountedRef = useRef(false);

  const getLocalUpdatedAt = useCallback((): string => {
    try {
      return window.localStorage.getItem(LOCAL_UPDATED_KEY) || '';
    } catch {
      return '';
    }
  }, []);

  const setLocalUpdatedAt = useCallback((iso: string) => {
    try {
      window.localStorage.setItem(LOCAL_UPDATED_KEY, iso);
    } catch {
      // ignore storage errors
    }
  }, []);

  const setPersistedLastSynced = useCallback((iso: string) => {
    setLastSyncedAt(iso);
    try {
      if (iso) {
        window.localStorage.setItem(SYNC_UPDATED_KEY, iso);
      } else {
        window.localStorage.removeItem(SYNC_UPDATED_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const pushNow = useCallback(
    async (silent = false, overrideCode?: string): Promise<boolean> => {
      const code = (overrideCode ?? syncCodeRef.current).trim();
      if (!code || !isCloudApiAvailable() || !isOnlineRef.current) return false;

      setIsSyncing(true);
      try {
        const res = await fetch('/api/sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-sync-code': code,
          },
          body: JSON.stringify({ data: dataRef.current }),
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || `HTTP ${res.status}`);
        }

        const result = (await res.json()) as { updatedAt?: string };
        const stamp = result.updatedAt || new Date().toISOString();
        setPersistedLastSynced(stamp);
        setLocalUpdatedAt(stamp);

        if (!silent) {
          onNotify('บันทึกขึ้น Vercel Cloud แล้ว');
        }
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Network error';
        if (!silent) {
          onNotify(`ซิงค์ไม่สำเร็จ: ${msg}`);
        }
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [onNotify, setLocalUpdatedAt, setPersistedLastSynced]
  );

  const syncNow = useCallback(
    async (silent = false, overrideCode?: string): Promise<boolean> => {
      const code = (overrideCode ?? syncCodeRef.current).trim();
      if (!code || !isCloudApiAvailable()) return false;
      if (!isOnlineRef.current) {
        if (!silent) {
          onNotify('ยังออฟไลน์อยู่ จะซิงค์อัตโนมัติเมื่อมีเน็ต');
        }
        return false;
      }

      setIsSyncing(true);
      try {
        const res = await fetch('/api/sync', {
          method: 'GET',
          headers: { 'x-sync-code': code },
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || `HTTP ${res.status}`);
        }

        const result = (await res.json()) as {
          data?: unknown;
          updatedAt?: string | null;
        };

        const cloudData = isValidAppData(result.data) ? result.data : null;
        const cloudUpdatedAt = result.updatedAt || '';
        const localUpdatedAt = getLocalUpdatedAt();

        const cloudTime = cloudUpdatedAt ? new Date(cloudUpdatedAt).getTime() : 0;
        const localTime = localUpdatedAt ? new Date(localUpdatedAt).getTime() : 0;

        if (cloudData && (!localUpdatedAt || cloudTime > localTime)) {
          skipNextPushRef.current = true;
          onApplyCloudData(cloudData);
          const stamp = cloudUpdatedAt || new Date().toISOString();
          setLocalUpdatedAt(stamp);
          setPersistedLastSynced(stamp);
          if (!silent) {
            onNotify('ดึงข้อมูลล่าสุดจาก Cloud เรียบร้อย');
          }
          return true;
        }

        if (!cloudData || localTime > cloudTime) {
          setIsSyncing(false);
          const pushed = await pushNow(true, code);
          if (pushed && !silent) {
            onNotify('อัปเดตข้อมูลขึ้น Cloud เรียบร้อย');
          }
          return pushed;
        }

        setPersistedLastSynced(cloudUpdatedAt || new Date().toISOString());
        if (!silent) {
          onNotify('ข้อมูลตรงกับ Cloud ล่าสุดแล้ว');
        }
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Network error';
        if (!silent) {
          onNotify(`ซิงค์ไม่สำเร็จ: ${msg}`);
        }
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [
      getLocalUpdatedAt,
      onApplyCloudData,
      onNotify,
      pushNow,
      setLocalUpdatedAt,
      setPersistedLastSynced,
    ]
  );

  const connect = useCallback(
    async (rawCode: string): Promise<boolean> => {
      const code = rawCode.trim();
      if (code.length < 4 || code.length > 64) {
        onNotify('กรุณาตั้งรหัสซิงค์ 4–64 ตัวอักษร');
        return false;
      }
      if (!isCloudApiAvailable()) {
        onNotify('กรุณาเปิดผ่านเว็บ Vercel (https://...) เพื่อใช้ Cloud Sync');
        return false;
      }

      setSyncCode(code);
      syncCodeRef.current = code;
      try {
        window.localStorage.setItem(SYNC_CODE_KEY, code);
      } catch {
        // ignore storage errors
      }

      const ok = await syncNow(true, code);
      if (ok) {
        onNotify('เชื่อมต่อ Vercel Cloud Sync แล้ว');
      }
      return ok;
    },
    [onNotify, syncNow]
  );

  const disconnect = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setSyncCode('');
    syncCodeRef.current = '';
    setPersistedLastSynced('');
    try {
      window.localStorage.removeItem(SYNC_CODE_KEY);
    } catch {
      // ignore storage errors
    }
    onNotify('ยกเลิกการซิงค์แล้ว (ข้อมูลในเครื่องยังอยู่ครบ)');
  }, [onNotify, setPersistedLastSynced]);

  const markLocalChange = useCallback(() => {
    setLocalUpdatedAt(new Date().toISOString());
  }, [setLocalUpdatedAt]);

  // Silent sync on startup when connected & online
  useEffect(() => {
    if (syncCode && isOnline && isCloudApiAvailable()) {
      void syncNow(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-sync automatically when coming back online
  useEffect(() => {
    const handleOnline = () => {
      if (syncCodeRef.current && isCloudApiAvailable()) {
        void syncNow(true);
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [syncNow]);

  // Debounced auto-push after local edits
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }
    if (!syncCode || !isOnline || !isCloudApiAvailable()) {
      return;
    }

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      void pushNow(true);
    }, 1200);

    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [data, isOnline, pushNow, syncCode]);

  return {
    syncCode,
    lastSyncedAt,
    isSyncing,
    isConnected: Boolean(syncCode),
    connect,
    disconnect,
    syncNow,
    pushNow,
    markLocalChange,
  };
}
