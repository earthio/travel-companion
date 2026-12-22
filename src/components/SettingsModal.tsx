import { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Copy,
  Download,
  Eye,
  EyeOff,
  Monitor,
  Moon,
  RefreshCw,
  RotateCcw,
  Share,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { AppData, Lang, ThemePreference } from '../types';
import {
  MAX_SYNC_PAYLOAD_BYTES,
  copyToClipboard,
  generateSecureSyncCode,
  isValidAppData,
  sanitizeAppData,
} from '../utils/storage';
import { useT } from '../i18n';
import { BottomSheet } from './BottomSheet';

interface CloudSyncControls {
  syncCode: string;
  lastSyncedAt: string;
  isSyncing: boolean;
  isConnected: boolean;
  connect: (rawCode: string) => Promise<boolean>;
  disconnect: () => void;
  syncNow: (silent?: boolean) => Promise<boolean>;
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  themePreference: ThemePreference;
  onThemeChange: (pref: ThemePreference) => void;
  isOnline: boolean;
  data: AppData;
  cloudSync: CloudSyncControls;
  onUpdateTripName: (name: string) => void;
  onClearTripData: () => void;
  onImportData: (next: AppData) => void;
  onResetData: () => void;
  onNotify: (message: string) => void;
}

const THEME_OPTIONS: { id: ThemePreference; label: string; icon: typeof Sun }[] = [
  { id: 'system', label: 'System', icon: Monitor },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
];

export function SettingsModal({
  isOpen,
  onClose,
  lang,
  onLangChange,
  themePreference,
  onThemeChange,
  isOnline,
  data,
  cloudSync,
  onUpdateTripName,
  onClearTripData,
  onImportData,
  onResetData,
  onNotify,
}: SettingsModalProps) {
  const t = useT(lang);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [revealCode, setRevealCode] = useState(false);
  const [revealInput, setRevealInput] = useState(false);
  const [tripNameDraft, setTripNameDraft] = useState(data.tripName);

  useEffect(() => {
    if (isOpen) {
      setTripNameDraft(data.tripName);
    }
  }, [isOpen, data.tripName]);

  function handleSaveTripName(e: React.FormEvent) {
    e.preventDefault();
    if (!tripNameDraft.trim()) return;
    onUpdateTripName(tripNameDraft);
  }

  function handleClearTrip() {
    if (!window.confirm(t.confirmClearTrip)) {
      return;
    }
    onClearTripData();
    onClose();
  }

  async function handleConnectSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await cloudSync.connect(codeInput);
    if (ok) {
      setCodeInput('');
      setRevealInput(false);
    }
  }

  function handleGenerateCode() {
    const generated = generateSecureSyncCode(16);
    setCodeInput(generated);
    setRevealInput(true);
    onNotify(t.syncGeneratedToast);
  }

  async function handleCopySyncCode() {
    if (!cloudSync.syncCode) return;
    const ok = await copyToClipboard(cloudSync.syncCode);
    onNotify(ok ? t.syncCopied : t.syncCopyFail);
  }

  function formatSyncTime(iso: string): string {
    if (!iso) return t.syncConnectedBadge;
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return t.syncConnectedBadge;
    const fmt = dt.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
    return t.syncLastTime(fmt);
  }

  function handleExport() {
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `travel-companion-backup-${dateStamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify(t.exportSuccess);
    } catch {
      onNotify(t.exportFail);
    }
  }

  function clearFileInput() {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_SYNC_PAYLOAD_BYTES) {
      onNotify(t.importTooLarge);
      clearFileInput();
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      onNotify(t.importReadFail);
      clearFileInput();
    };
    reader.onabort = () => {
      onNotify(t.importAborted);
      clearFileInput();
    };
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        if (!isValidAppData(parsed)) {
          throw new Error('Invalid format');
        }
        onImportData(sanitizeAppData(parsed));
        onNotify(t.importSuccess);
        onClose();
      } catch {
        onNotify(t.importInvalid);
      } finally {
        clearFileInput();
      }
    };
    reader.readAsText(file);
  }

  function handleReset() {
    if (!window.confirm(t.confirmResetSample)) {
      return;
    }
    onResetData();
    onNotify(t.resetSampleToast);
    onClose();
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={t.settingsTitle}
    >
      <div className="space-y-4">
        {/* Trip Name Editor */}
        <form onSubmit={handleSaveTripName} className="space-y-2">
          <div className="text-xs font-semibold text-stone-500 dark:text-zinc-400">
            {t.tripNameLabel}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={tripNameDraft}
              onChange={(e) => setTripNameDraft(e.target.value)}
              placeholder={t.tripNamePlaceholder}
              maxLength={60}
              className="flex-1 min-w-0 h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
            />
            <button
              type="submit"
              disabled={!tripNameDraft.trim() || tripNameDraft.trim() === data.tripName}
              className="shrink-0 rounded-xl bg-[#C83E2B] dark:bg-[#E05A47] px-4 h-11 text-xs font-semibold text-white disabled:opacity-45"
            >
              {t.save}
            </button>
          </div>
        </form>

        {/* Language Segmented Control */}
        <div>
          <div className="text-xs font-semibold text-stone-500 dark:text-zinc-400 mb-2">
            {t.languageLabel}
          </div>
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-stone-100 dark:bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => onLangChange('th')}
              className={`rounded-xl py-2 text-xs font-semibold transition-all ${
                lang === 'th'
                  ? 'bg-white text-stone-900 shadow-sm dark:bg-[#181B22] dark:text-white'
                  : 'text-stone-500 dark:text-zinc-400'
              }`}
            >
              ไทย (TH)
            </button>
            <button
              type="button"
              onClick={() => onLangChange('en')}
              className={`rounded-xl py-2 text-xs font-semibold transition-all ${
                lang === 'en'
                  ? 'bg-white text-stone-900 shadow-sm dark:bg-[#181B22] dark:text-white'
                  : 'text-stone-500 dark:text-zinc-400'
              }`}
            >
              English (EN)
            </button>
          </div>
        </div>

        {/* Vercel Cloud Sync Card */}
        <div className="rounded-2xl bg-[#2B4570]/5 dark:bg-[#6B91C9]/10 border border-[#2B4570]/15 dark:border-[#6B91C9]/25 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {cloudSync.isConnected ? (
                <Cloud className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <CloudOff className="w-5 h-5 text-[#2B4570] dark:text-[#9BB9E6] shrink-0" />
              )}
              <div>
                <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                  Vercel Cloud Sync
                </div>
                <div className="text-[11px] text-stone-500 dark:text-zinc-400">
                  {cloudSync.isConnected
                    ? cloudSync.isSyncing
                      ? t.syncSyncing
                      : formatSyncTime(cloudSync.lastSyncedAt)
                    : t.syncDesc}
                </div>
              </div>
            </div>
            {cloudSync.isConnected && (
              <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {t.syncConnectedBadge}
              </span>
            )}
          </div>

          {!cloudSync.isConnected ? (
            <form onSubmit={handleConnectSubmit} className="space-y-2">
              <div className="flex gap-2">
                <div className="relative flex-1 min-w-0">
                  <input
                    type={revealInput ? 'text' : 'password'}
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    placeholder={t.syncPlaceholder}
                    minLength={4}
                    maxLength={64}
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-white dark:bg-zinc-900 pl-3 pr-9 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#2B4570]/30"
                  />
                  <button
                    type="button"
                    onClick={() => setRevealInput((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-600 dark:text-zinc-500"
                    aria-label={revealInput ? 'Hide code' : 'Show code'}
                  >
                    {revealInput ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={cloudSync.isSyncing || codeInput.trim().length < 4}
                  className="shrink-0 rounded-xl bg-[#2B4570] dark:bg-[#6B91C9] px-3.5 h-11 text-xs font-semibold text-white dark:text-zinc-950 disabled:opacity-50"
                >
                  {cloudSync.isSyncing ? t.syncConnecting : t.syncConnect}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                  {t.syncHint}
                </p>
                <button
                  type="button"
                  onClick={handleGenerateCode}
                  className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold text-[#2B4570] dark:text-[#9BB9E6]"
                >
                  <Sparkles className="w-3 h-3" />
                  {t.syncGenerate}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-zinc-900 border border-[#E8E6E1] dark:border-[#262A34] px-3 py-2">
                <span className="font-mono text-xs text-stone-800 dark:text-zinc-200 truncate">
                  {revealCode
                    ? cloudSync.syncCode
                    : '•'.repeat(Math.min(12, Math.max(4, cloudSync.syncCode.length)))}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setRevealCode((v) => !v)}
                    className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    aria-label={revealCode ? 'Hide code' : 'Show code'}
                  >
                    {revealCode ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopySyncCode}
                    className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    aria-label="Copy code"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={cloudSync.isSyncing}
                  onClick={() => void cloudSync.syncNow(false)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2B4570] dark:bg-[#6B91C9] py-2.5 text-xs font-semibold text-white dark:text-zinc-950 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cloudSync.isSyncing ? 'animate-spin' : ''}`}
                  />
                  {t.syncNow}
                </button>
                <button
                  type="button"
                  onClick={cloudSync.disconnect}
                  className="rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-white dark:bg-zinc-900 py-2.5 text-xs font-semibold text-stone-600 dark:text-zinc-300"
                >
                  {t.syncDisconnect}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Online / Offline status */}
        <div className="flex items-center justify-between rounded-2xl bg-stone-50 dark:bg-zinc-900/70 border border-[#E8E6E1] dark:border-[#262A34] px-4 py-3">
          <div className="flex items-center gap-2.5">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            )}
            <div>
              <div className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                {isOnline ? t.onlineTitle : t.offlineTitle}
              </div>
              <div className="text-[11px] text-stone-500 dark:text-zinc-400">
                {t.localStorageHint}
              </div>
            </div>
          </div>
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              isOnline ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
        </div>

        {/* Theme Segmented Control */}
        <div>
          <div className="text-xs font-semibold text-stone-500 dark:text-zinc-400 mb-2">
            {t.themeLabel}
          </div>
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-stone-100 dark:bg-zinc-900 p-1">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = themePreference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onThemeChange(opt.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-white text-stone-900 shadow-sm dark:bg-[#181B22] dark:text-white'
                      : 'text-stone-500 dark:text-zinc-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Backup & Restore */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-stone-500 dark:text-zinc-400">
            {t.dataManagementLabel}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E8E6E1] dark:border-[#262A34] bg-white dark:bg-zinc-900 px-3 py-3 text-xs font-semibold text-stone-800 dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-800"
            >
              <Download className="w-4 h-4 text-[#2B4570] dark:text-[#9BB9E6]" />
              {t.exportJson}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E8E6E1] dark:border-[#262A34] bg-white dark:bg-zinc-900 px-3 py-3 text-xs font-semibold text-stone-800 dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-800"
            >
              <Upload className="w-4 h-4 text-[#C83E2B] dark:text-[#E05A47]" />
              {t.importJson}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          <button
            type="button"
            onClick={handleClearTrip}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-4 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.clearTripBtn}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E8E6E1] dark:border-[#262A34] bg-white dark:bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-stone-600 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.resetSampleBtn}
          </button>
        </div>

        {/* iPhone Install Tip */}
        <div className="rounded-2xl bg-[#2B4570]/6 dark:bg-[#6B91C9]/10 border border-[#2B4570]/15 dark:border-[#6B91C9]/20 p-3.5">
          <div className="flex items-start gap-2.5">
            <Share className="w-4 h-4 text-[#2B4570] dark:text-[#9BB9E6] shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-stone-700 dark:text-zinc-300">
              <span className="font-semibold">{t.iphoneTipTitle}</span>{' '}
              {t.iphoneTipBody}
            </div>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
