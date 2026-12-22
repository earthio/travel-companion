import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  CheckSquare,
  Edit2,
  Languages,
  Moon,
  Settings,
  Sun,
  Wallet,
} from 'lucide-react';
import type {
  AppData,
  BudgetState,
  ChecklistItem,
  CustomCategory,
  ItineraryDay,
  OrderCard,
  TabId,
} from './types';
import { STORAGE_KEY, createMockData } from './data/mockData';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useTheme } from './hooks/useTheme';
import { useLang } from './hooks/useLang';
import { useCloudSync } from './hooks/useCloudSync';
import { useT } from './i18n';
import {
  DEFAULT_BUDGET_CATEGORIES,
  DEFAULT_ITINERARY_CATEGORIES,
} from './utils/categories';
import { isValidAppData, sanitizeAppData } from './utils/storage';
import { ItineraryTab } from './components/ItineraryTab';
import { OrderCardsTab } from './components/OrderCardsTab';
import { BudgetTab } from './components/BudgetTab';
import { ChecklistTab } from './components/ChecklistTab';
import { SettingsModal } from './components/SettingsModal';

const TABS: { id: TabId; label: string; icon: typeof CalendarDays }[] = [
  { id: 'itinerary', label: 'Itinerary', icon: CalendarDays },
  { id: 'order-cards', label: 'Order Cards', icon: Languages },
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'checklist', label: 'Checklist', icon: CheckSquare },
];

export function App() {
  const { lang, setLang, toggleLang } = useLang();
  const t = useT(lang);
  const toastTimerRef = useRef<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(message);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleStorageError = useCallback(() => {
    showToast(t.storageFullError);
  }, [showToast, t.storageFullError]);

  const [data, setData, resetData] = useLocalStorage<AppData>(
    STORAGE_KEY,
    createMockData,
    {
      validator: isValidAppData,
      onWriteError: handleStorageError,
    }
  );
  const { preference, setPreference, isDark, toggleQuick } = useTheme();
  const [activeTab, setActiveTab] = useState<TabId>('itinerary');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleApplyCloudData = useCallback(
    (cloudData: AppData) => {
      setData(sanitizeAppData(cloudData));
    },
    [setData]
  );

  const cloudSync = useCloudSync({
    data,
    lang,
    isOnline,
    onApplyCloudData: handleApplyCloudData,
    onNotify: showToast,
  });

  const { markLocalChange } = cloudSync;

  const itineraryCategories =
    data.itineraryCategories && data.itineraryCategories.length > 0
      ? data.itineraryCategories
      : DEFAULT_ITINERARY_CATEGORIES;

  const budgetCategories =
    data.budgetCategories && data.budgetCategories.length > 0
      ? data.budgetCategories
      : DEFAULT_BUDGET_CATEGORIES;

  const updateItinerary = useCallback(
    (itinerary: ItineraryDay[]) => {
      markLocalChange();
      setData((prev) => ({ ...prev, itinerary }));
    },
    [markLocalChange, setData]
  );

  const updateItineraryWithCategories = useCallback(
    (itinerary: ItineraryDay[], nextCategories: CustomCategory[]) => {
      markLocalChange();
      setData((prev) => ({
        ...prev,
        itinerary,
        itineraryCategories: nextCategories,
      }));
    },
    [markLocalChange, setData]
  );

  const updateOrderCards = useCallback(
    (orderCards: OrderCard[]) => {
      markLocalChange();
      setData((prev) => ({ ...prev, orderCards }));
    },
    [markLocalChange, setData]
  );

  const updateBudget = useCallback(
    (budget: BudgetState) => {
      markLocalChange();
      setData((prev) => ({ ...prev, budget }));
    },
    [markLocalChange, setData]
  );

  const updateBudgetWithCategories = useCallback(
    (budget: BudgetState, nextCategories: CustomCategory[]) => {
      markLocalChange();
      setData((prev) => ({
        ...prev,
        budget,
        budgetCategories: nextCategories,
      }));
    },
    [markLocalChange, setData]
  );

  const updateChecklist = useCallback(
    (checklist: ChecklistItem[]) => {
      markLocalChange();
      setData((prev) => ({ ...prev, checklist }));
    },
    [markLocalChange, setData]
  );

  const handleImportData = useCallback(
    (next: AppData) => {
      markLocalChange();
      resetData(sanitizeAppData(next));
    },
    [markLocalChange, resetData]
  );

  const handleResetData = useCallback(() => {
    markLocalChange();
    resetData(createMockData());
  }, [markLocalChange, resetData]);

  const updateTripName = useCallback(
    (tripName: string) => {
      const cleaned = tripName.trim();
      if (!cleaned) return;
      markLocalChange();
      setData((prev) => ({ ...prev, tripName: cleaned }));
      showToast(t.tripNameUpdated);
    },
    [markLocalChange, setData, showToast, t.tripNameUpdated]
  );

  const handleClearTripData = useCallback(() => {
    markLocalChange();
    setData((prev) => ({
      ...prev,
      itinerary: [
        {
          id: `day-${Date.now()}`,
          label: 'Day 1',
          date: '',
          title: t.defaultDayTitle,
          items: [],
        },
      ],
      budget: {
        ...prev.budget,
        expenses: [],
      },
      checklist: prev.checklist.map((item) => ({ ...item, checked: false })),
    }));
    showToast(t.clearTripToast);
  }, [markLocalChange, setData, showToast, t.clearTripToast, t.defaultDayTitle]);

  const handleCloseSettings = useCallback(() => {
    setIsSettingsOpen(false);
  }, []);

  return (
    <div className="min-h-dvh flex flex-col bg-[#F7F7F5] dark:bg-[#0F1115] text-stone-900 dark:text-zinc-100">
      {/* Sticky Translucent Header */}
      <header className="sticky top-0 z-30 glass-bar border-b border-[#E8E6E1]/80 dark:border-[#262A34]/80 pt-safe">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="flex items-center gap-2.5 min-w-0 text-left group"
            aria-label={t.editTripSettingsAria}
          >
            <img
              src="./favicon.svg"
              alt="Travel Companion"
              className="w-8 h-8 rounded-xl shadow-sm shrink-0"
            />
            <div className="min-w-0">
              <h1
                lang="en"
                className="text-[15px] font-bold leading-tight tracking-tight truncate"
              >
                Travel Companion
              </h1>
              <div className="flex items-center gap-1 text-[11px] text-stone-500 dark:text-zinc-400 leading-tight">
                <span className="truncate">{data.tripName}</span>
                <Edit2 className="w-2.5 h-2.5 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" />
                {!isOnline && (
                  <span
                    lang="en"
                    className="shrink-0 px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-medium"
                  >
                    {t.offlineBadge}
                  </span>
                )}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Switch language"
              className="px-2 py-1.5 rounded-lg text-[11px] font-bold tracking-wide text-stone-600 hover:bg-stone-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800/80 transition-colors"
            >
              {lang === 'th' ? 'EN' : 'TH'}
            </button>
            <button
              type="button"
              onClick={toggleQuick}
              aria-label={t.toggleThemeAria}
              className="p-2.5 rounded-xl text-stone-600 hover:bg-stone-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800/80 transition-colors"
            >
              {isDark ? (
                <Sun className="w-[18px] h-[18px]" />
              ) : (
                <Moon className="w-[18px] h-[18px]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              aria-label={t.openSettingsAria}
              className="relative p-2.5 rounded-xl text-stone-600 hover:bg-stone-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800/80 transition-colors"
            >
              <Settings className="w-[18px] h-[18px]" />
              {cloudSync.isConnected && (
                <span
                  className={`absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-[#F7F7F5] dark:ring-[#0F1115] ${
                    cloudSync.isSyncing ? 'animate-pulse' : ''
                  }`}
                />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 pt-4 pb-28">
        {activeTab === 'itinerary' && (
          <ItineraryTab
            lang={lang}
            days={data.itinerary}
            categories={itineraryCategories}
            onChange={updateItinerary}
            onChangeWithCategories={updateItineraryWithCategories}
            onNotify={showToast}
          />
        )}

        {activeTab === 'order-cards' && (
          <OrderCardsTab
            lang={lang}
            cards={data.orderCards}
            onChange={updateOrderCards}
            onNotify={showToast}
          />
        )}

        {activeTab === 'budget' && (
          <BudgetTab
            lang={lang}
            budget={data.budget}
            categories={budgetCategories}
            onChange={updateBudget}
            onChangeWithCategories={updateBudgetWithCategories}
            onNotify={showToast}
          />
        )}

        {activeTab === 'checklist' && (
          <ChecklistTab
            lang={lang}
            items={data.checklist}
            onChange={updateChecklist}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Sticky Bottom Tab Bar */}
      <nav
        aria-label="Main navigation"
        className="fixed bottom-0 inset-x-0 z-30 glass-bar border-t border-[#E8E6E1]/90 dark:border-[#262A34]/90 pb-safe"
      >
        <div className="max-w-lg mx-auto grid grid-cols-4 h-16 px-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
                  active
                    ? 'text-[#C83E2B] dark:text-[#E05A47]'
                    : 'text-stone-400 hover:text-stone-600 dark:text-zinc-500 dark:hover:text-zinc-300'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`}
                />
                <span lang="en" className="text-[11px] font-medium leading-none">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Global Toast Notification */}
      {toast && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-24 z-50 pointer-events-none animate-fade-in">
          <div className="rounded-full bg-stone-900/92 dark:bg-zinc-100/95 text-white dark:text-zinc-900 px-4 py-2 text-xs font-medium shadow-lg whitespace-nowrap">
            {toast}
          </div>
        </div>
      )}

      {/* Settings & Backup Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={handleCloseSettings}
        lang={lang}
        onLangChange={setLang}
        themePreference={preference}
        onThemeChange={setPreference}
        isOnline={isOnline}
        data={data}
        cloudSync={cloudSync}
        onUpdateTripName={updateTripName}
        onClearTripData={handleClearTripData}
        onImportData={handleImportData}
        onResetData={handleResetData}
        onNotify={showToast}
      />
    </div>
  );
}

export default App;
