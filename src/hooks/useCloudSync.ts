import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppData } from '../types';
import {
  MAX_SYNC_PAYLOAD_BYTES,
  getUtf8ByteLength,
  isValidAppData,
  readStorage,
  removeStorage,
  sanitizeAppData,
  writeStorage,
} from '../utils/storage';

const SYNC_CODE_KEY = 'travel-companion-sync-code';
const SYNC_UPDATED_KEY = 'travel-companion-sync-updated';
const LOCAL_UPDATED_KEY = 'travel-companion-local-updated';
const FETCH_TIMEOUT_MS = 15_000;

function isCloudApiAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.protocol === 'http:' ||
    window.location.protocol === 'https:'
  );
}

function parseTimestampMs(iso: string | null | undefined): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : null;
}

function getApiErrorMessage(payload: unknown, status: number): string {
  if (
    payload &&
    typeof payload === 'object' &&
    'error' in payload &&
    typeof (payload as { error: unknown }).error === 'string'
  ) {
    return (payload as { error: string }).error;
  }
  return `HTTP ${status}`;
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
  const [syncCode, setSyncCode] = useState<string>(
    () => readStorage(SYNC_CODE_KEY) || ''
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(
    () => readStorage(SYNC_UPDATED_KEY) || ''
  );
  const [isSyncing, setIsSyncing] = useState(false);

  const dataRef = useRef(data);
  dataRef.current = data;

  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  const syncCodeRef = useRef(syncCode);
  syncCodeRef.current = syncCode;

  const lastSyncedAtRef = useRef(lastSyncedAt);
  lastSyncedAtRef.current = lastSyncedAt;

  const skipNextPushRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);
  const activeControllerRef = useRef<AbortController | null>(null);
  const hasMountedRef = useRef(false);
  const prevOnlineRef = useRef(isOnline);

  const abortActiveRequest = useCallback(() => {
    if (activeControllerRef.current) {
      activeControllerRef.current.abort();
      activeControllerRef.current = null;
    }
  }, []);

  const setPersistedLastSynced = useCallback((iso: string) => {
    lastSyncedAtRef.current = iso;
    setLastSyncedAt(iso);
    if (iso) {
      writeStorage(SYNC_UPDATED_KEY, iso);
    } else {
      removeStorage(SYNC_UPDATED_KEY);
    }
  }, []);

  const fetchWithTimeout = useCallback(
    async (input: RequestInfo | URL, init: RequestInit): Promise<Response> => {
      abortActiveRequest();
      const controller = new AbortController();
      activeControllerRef.current = controller;
      const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        return await fetch(input, { ...init, signal: controller.signal });
      } finally {
        window.clearTimeout(timer);
        if (activeControllerRef.current === controller) {
          activeControllerRef.current = null;
        }
      }
    },
    [abortActiveRequest]
  );

  const pushNow = useCallback(
    async (
      silent = false,
      overrideCode?: string,
      manageSyncing = true
    ): Promise<boolean> => {
      const code = (overrideCode ?? syncCodeRef.current).trim();
      if (!code || !isCloudApiAvailable() || !isOnlineRef.current) return false;

      const cleanData = sanitizeAppData(dataRef.current);
      const bodyPayload: { data: AppData; expectedUpdatedAt?: string } = {
        data: cleanData,
      };
      if (lastSyncedAtRef.current && !overrideCode) {
        bodyPayload.expectedUpdatedAt = lastSyncedAtRef.current;
      }

      const serialized = JSON.stringify(bodyPayload);
      if (getUtf8ByteLength(serialized) > MAX_SYNC_PAYLOAD_BYTES) {
        if (!silent) {
          onNotify('ข้อมูลมีขนาดใหญ่เกิน 1.5 MB ไม่สามารถซิงค์ได้');
        }
        return false;
      }

      if (manageSyncing) setIsSyncing(true);
      try {
        const res = await fetchWithTimeout('/api/sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-sync-code': code,
          },
          body: serialized,
        });

        if (res.status === 409) {
          if (!silent) {
            onNotify('พบข้อมูลใหม่กว่าบน Cloud กำลังดึงล่าสุด...');
          }
          return false;
        }

        if (!res.ok) {
          const errPayload: unknown = await res.json().catch(() => null);
          throw new Error(getApiErrorMessage(errPayload, res.status));
        }

        const result = (await res.json()) as { updatedAt?: string };
        const stamp = result.updatedAt || new Date().toISOString();
        setPersistedLastSynced(stamp);
        writeStorage(LOCAL_UPDATED_KEY, stamp);

        if (!silent) {
          onNotify('บันทึกขึ้น Vercel Cloud แล้ว');
        }
        return true;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (!silent) onNotify('การเชื่อมต่อหมดเวลา กรุณาลองใหม่');
          return false;
        }
        const msg = err instanceof Error ? err.message : 'Network error';
        if (!silent) {
          onNotify(`ซิงค์ไม่สำเร็จ: ${msg}`);
        }
        return false;
      } finally {
        if (manageSyncing) setIsSyncing(false);
      }
    },
    [fetchWithTimeout, onNotify, setPersistedLastSynced]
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
        const res = await fetchWithTimeout('/api/sync', {
          method: 'GET',
          headers: { 'x-sync-code': code },
        });

        if (!res.ok) {
          const errPayload: unknown = await res.json().catch(() => null);
          throw new Error(getApiErrorMessage(errPayload, res.status));
        }

        const result = (await res.json()) as {
          data?: unknown;
          updatedAt?: string | null;
        };

        const cloudData = isValidAppData(result.data)
          ? sanitizeAppData(result.data)
          : null;
        const cloudUpdatedAt = typeof result.updatedAt === 'string' ? result.updatedAt : '';
        const localUpdatedAt = readStorage(LOCAL_UPDATED_KEY) || '';

        const cloudTime = parseTimestampMs(cloudUpdatedAt);
        const localTime = parseTimestampMs(localUpdatedAt);

        const shouldPullCloud =
          Boolean(cloudData) &&
          (localTime === null || (cloudTime !== null && cloudTime > localTime));

        if (shouldPullCloud && cloudData) {
          skipNextPushRef.current = true;
          onApplyCloudData(cloudData);
          const stamp = cloudUpdatedAt || new Date().toISOString();
          writeStorage(LOCAL_UPDATED_KEY, stamp);
          setPersistedLastSynced(stamp);
          if (!silent) {
            onNotify('ดึงข้อมูลล่าสุดจาก Cloud เรียบร้อย');
          }
          return true;
        }

        const shouldPushLocal =
          !cloudData ||
          (localTime !== null && (cloudTime === null || localTime > cloudTime));

        if (shouldPushLocal) {
          const pushed = await pushNow(true, code, false);
          if (pushed && !silent) {
            onNotify('อัปเดตข้อมูลขึ้น Cloud เรียบร้อย');
          }
          return pushed;
        }

        if (cloudUpdatedAt) {
          setPersistedLastSynced(cloudUpdatedAt);
        }
        if (!silent) {
          onNotify('ข้อมูลตรงกับ Cloud ล่าสุดแล้ว');
        }
        return true;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (!silent) onNotify('การเชื่อมต่อหมดเวลา กรุณาลองใหม่');
          return false;
        }
        const msg = err instanceof Error ? err.message : 'Network error';
        if (!silent) {
          onNotify(`ซิงค์ไม่สำเร็จ: ${msg}`);
        }
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [fetchWithTimeout, onApplyCloudData, onNotify, pushNow, setPersistedLastSynced]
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

      // Verify initial sync succeeds BEFORE persisting credentials / marking connected
      const ok = await syncNow(true, code);
      if (!ok) {
        onNotify('ไม่สามารถเชื่อมต่อ Cloud Sync ได้ กรุณาตรวจสอบเน็ตหรือรหัส');
        return false;
      }

      setSyncCode(code);
      syncCodeRef.current = code;
      writeStorage(SYNC_CODE_KEY, code);
      onNotify('เชื่อมต่อ Vercel Cloud Sync แล้ว');
      return true;
    },
    [onNotify, syncNow]
  );

  const disconnect = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    abortActiveRequest();
    setSyncCode('');
    syncCodeRef.current = '';
    setPersistedLastSynced('');
    removeStorage(SYNC_CODE_KEY);
    onNotify('ยกเลิกการซิงค์แล้ว (ข้อมูลในเครื่องยังอยู่ครบ)');
  }, [abortActiveRequest, onNotify, setPersistedLastSynced]);

  const markLocalChange = useCallback(() => {
    writeStorage(LOCAL_UPDATED_KEY, new Date().toISOString());
  }, []);

  // Silent sync on startup when connected & online
  useEffect(() => {
    if (syncCode && isOnline && isCloudApiAvailable()) {
      void syncNow(true);
    }
    return () => {
      abortActiveRequest();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-sync automatically when transitioning offline -> online (reuse App's isOnline prop)
  useEffect(() => {
    const wasOffline = !prevOnlineRef.current;
    prevOnlineRef.current = isOnline;
    if (wasOffline && isOnline && syncCodeRef.current && isCloudApiAvailable()) {
      void syncNow(true);
    }
  }, [isOnline, syncNow]);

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

  return useMemo(
    () => ({
      syncCode,
      lastSyncedAt,
      isSyncing,
      isConnected: Boolean(syncCode),
      connect,
      disconnect,
      syncNow,
      pushNow,
      markLocalChange,
    }),
    [
      syncCode,
      lastSyncedAt,
      isSyncing,
      connect,
      disconnect,
      syncNow,
      pushNow,
      markLocalChange,
    ]
  );
}
