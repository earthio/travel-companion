import { useRef } from 'react';
import {
  Download,
  Monitor,
  Moon,
  RotateCcw,
  Share,
  Sun,
  Upload,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { AppData, ThemePreference } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  themePreference: ThemePreference;
  onThemeChange: (pref: ThemePreference) => void;
  isOnline: boolean;
  data: AppData;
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
  themePreference,
  onThemeChange,
  isOnline,
  data,
  onImportData,
  onResetData,
  onNotify,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  function handleExport() {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `travel-companion-backup-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('ส่งออกไฟล์สำรองข้อมูลแล้ว');
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppData;
        if (
          !parsed ||
          !Array.isArray(parsed.itinerary) ||
          !Array.isArray(parsed.orderCards) ||
          !parsed.budget ||
          !Array.isArray(parsed.checklist)
        ) {
          throw new Error('Invalid format');
        }
        onImportData(parsed);
        onNotify('นำเข้าข้อมูลสำรองสำเร็จ');
        onClose();
      } catch {
        onNotify('ไฟล์ JSON ไม่ถูกต้อง');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  }

  function handleReset() {
    if (
      !window.confirm(
        'ต้องการรีเซ็ตข้อมูลทั้งหมดกลับเป็นข้อมูลตัวอย่าง (Osaka & Kyoto) ใช่ไหม?'
      )
    ) {
      return;
    }
    onResetData();
    onNotify('รีเซ็ตเป็นข้อมูลตัวอย่างแล้ว');
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-[#181B22] border-t border-[#E8E6E1] dark:border-[#262A34] p-5 pb-8 max-h-[88dvh] overflow-y-auto animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            ตั้งค่า & สำรองข้อมูล
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 rounded-full text-stone-400 hover:bg-stone-100 dark:hover:bg-zinc-800"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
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
                  {isOnline ? 'ออนไลน์' : 'โหมดออฟไลน์'}
                </div>
                <div className="text-[11px] text-stone-500 dark:text-zinc-400">
                  ข้อมูลทั้งหมดถูกบันทึกใน localStorage บนเครื่องนี้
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
              โหมดการแสดงผล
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
              จัดการข้อมูล (Backup / Restore)
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E8E6E1] dark:border-[#262A34] bg-white dark:bg-zinc-900 px-3 py-3 text-xs font-semibold text-stone-800 dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-800"
              >
                <Download className="w-4 h-4 text-[#2B4570] dark:text-[#9BB9E6]" />
                Export JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E8E6E1] dark:border-[#262A34] bg-white dark:bg-zinc-900 px-3 py-3 text-xs font-semibold text-stone-800 dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-800"
              >
                <Upload className="w-4 h-4 text-[#C83E2B] dark:text-[#E05A47]" />
                Import JSON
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
              onClick={handleReset}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-4 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              รีเซ็ตเป็นข้อมูลตัวอย่าง (Osaka & Kyoto)
            </button>
          </div>

          {/* iPhone Install Tip */}
          <div className="rounded-2xl bg-[#2B4570]/6 dark:bg-[#6B91C9]/10 border border-[#2B4570]/15 dark:border-[#6B91C9]/20 p-3.5">
            <div className="flex items-start gap-2.5">
              <Share className="w-4 h-4 text-[#2B4570] dark:text-[#9BB9E6] shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed text-stone-700 dark:text-zinc-300">
                <span className="font-semibold">วิธีติดตั้งบน iPhone:</span>{' '}
                เปิดใน Safari แล้วกดปุ่ม <span className="font-semibold">Share</span> →
                เลือก <span className="font-semibold">Add to Home Screen</span>{' '}
                เพื่อเปิดใช้งานเต็มจอแบบ Offline ได้ทันที
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
