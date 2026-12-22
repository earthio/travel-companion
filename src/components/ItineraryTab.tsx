import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Edit2,
  ExternalLink,
  MapPin,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import type {
  CustomCategory,
  ItineraryDay,
  ItineraryItem,
  Lang,
} from '../types';
import { getCategoryLabel, getCategoryStyle } from '../utils/categories';
import {
  copyToClipboard,
  createId,
  sanitizeExternalUrl,
} from '../utils/storage';
import { useT } from '../i18n';
import { BottomSheet } from './BottomSheet';
import { CategoryManagerModal } from './CategoryManagerModal';

interface ItineraryTabProps {
  lang: Lang;
  days: ItineraryDay[];
  categories: CustomCategory[];
  onChange: (next: ItineraryDay[]) => void;
  onChangeWithCategories: (next: ItineraryDay[], nextCategories: CustomCategory[]) => void;
  onNotify: (message: string) => void;
}

export function ItineraryTab({
  lang,
  days,
  categories,
  onChange,
  onChangeWithCategories,
  onNotify,
}: ItineraryTabProps) {
  const t = useT(lang);
  const [selectedDayId, setSelectedDayId] = useState<string>(days[0]?.id ?? '');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const categoryMap = useMemo(() => {
    const map = new Map<string, CustomCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const defaultCategoryId = categories[0]?.id ?? 'sightseeing';

  // Activity modal state
  const [editingItem, setEditingItem] = useState<ItineraryItem | null>(null);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [itemForm, setItemForm] = useState({
    time: '09:00',
    title: '',
    area: '',
    category: defaultCategoryId,
    mapsUrl: '',
    bookingRef: '',
    notes: '',
  });

  // Day modal state
  const [editingDay, setEditingDay] = useState<ItineraryDay | null>(null);
  const [isDayModalOpen, setIsDayModalOpen] = useState(false);
  const [dayForm, setDayForm] = useState({
    label: '',
    date: '',
    title: '',
  });

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const activeDay = days.find((d) => d.id === selectedDayId) ?? days[0];

  const completedCount = activeDay
    ? activeDay.items.filter((i) => i.completed).length
    : 0;

  async function handleCopyRef(id: string, ref: string) {
    const ok = await copyToClipboard(ref);
    if (!ok) {
      onNotify(t.copyFailed);
      return;
    }
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    setCopiedId(id);
    onNotify(t.copiedRefToast(ref));
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
      copyTimerRef.current = null;
    }, 1800);
  }

  function handleToggleComplete(itemId: string) {
    if (!activeDay) return;
    const next = days.map((d) =>
      d.id === activeDay.id
        ? {
            ...d,
            items: d.items.map((item) =>
              item.id === itemId
                ? { ...item, completed: !item.completed }
                : item
            ),
          }
        : d
    );
    onChange(next);
  }

  function openAddItem() {
    setEditingItem(null);
    setItemForm({
      time: '10:00',
      title: '',
      area: '',
      category: defaultCategoryId,
      mapsUrl: '',
      bookingRef: '',
      notes: '',
    });
    setIsItemModalOpen(true);
  }

  function openEditItem(item: ItineraryItem) {
    setEditingItem(item);
    setItemForm({
      time: item.time,
      title: item.title,
      area: item.area,
      category: categoryMap.has(item.category) ? item.category : defaultCategoryId,
      mapsUrl: item.mapsUrl,
      bookingRef: item.bookingRef ?? '',
      notes: item.notes ?? '',
    });
    setIsItemModalOpen(true);
  }

  function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!activeDay || !itemForm.title.trim()) return;

    const cleanMaps = sanitizeExternalUrl(
      itemForm.mapsUrl,
      `${itemForm.title} ${itemForm.area}`.trim()
    );

    const payload: ItineraryItem = {
      id: editingItem ? editingItem.id : createId('item'),
      time: itemForm.time.trim() || '09:00',
      title: itemForm.title.trim(),
      area: itemForm.area.trim(),
      category: itemForm.category || defaultCategoryId,
      mapsUrl: cleanMaps,
      bookingRef: itemForm.bookingRef.trim() || undefined,
      notes: itemForm.notes.trim() || undefined,
      completed: editingItem ? editingItem.completed : false,
    };

    const next = days.map((d) => {
      if (d.id !== activeDay.id) return d;
      const items = editingItem
        ? d.items.map((i) => (i.id === editingItem.id ? payload : i))
        : [...d.items, payload];
      items.sort((a, b) => a.time.localeCompare(b.time));
      return { ...d, items };
    });

    onChange(next);
    setIsItemModalOpen(false);
    onNotify(editingItem ? t.activityUpdated : t.activityAdded);
  }

  function handleDeleteItem(itemId: string) {
    if (!activeDay) return;
    if (!window.confirm(t.confirmDeleteActivity)) return;
    const next = days.map((d) =>
      d.id === activeDay.id
        ? { ...d, items: d.items.filter((i) => i.id !== itemId) }
        : d
    );
    onChange(next);
    setIsItemModalOpen(false);
    onNotify(t.activityDeleted);
  }

  function openAddDay() {
    setEditingDay(null);
    setDayForm({
      label: `Day ${days.length + 1}`,
      date: '',
      title: '',
    });
    setIsDayModalOpen(true);
  }

  function openEditDay(day: ItineraryDay) {
    setEditingDay(day);
    setDayForm({
      label: day.label,
      date: day.date,
      title: day.title,
    });
    setIsDayModalOpen(true);
  }

  function handleSaveDay(e: React.FormEvent) {
    e.preventDefault();
    if (!dayForm.label.trim()) return;

    if (editingDay) {
      const next = days.map((d) =>
        d.id === editingDay.id
          ? {
              ...d,
              label: dayForm.label.trim(),
              date: dayForm.date.trim(),
              title: dayForm.title.trim(),
            }
          : d
      );
      onChange(next);
      onNotify(t.dayUpdated);
    } else {
      const newDay: ItineraryDay = {
        id: createId('day'),
        label: dayForm.label.trim(),
        date: dayForm.date.trim(),
        title: dayForm.title.trim() || t.defaultDayTitle,
        items: [],
      };
      onChange([...days, newDay]);
      setSelectedDayId(newDay.id);
      onNotify(t.dayAdded(newDay.label));
    }
    setIsDayModalOpen(false);
  }

  function handleDeleteDay(dayId: string) {
    if (days.length <= 1) {
      onNotify(t.minOneDay);
      return;
    }
    if (!window.confirm(t.confirmDeleteDay)) return;
    const next = days.filter((d) => d.id !== dayId);
    onChange(next);
    setSelectedDayId(next[0]?.id ?? '');
    setIsDayModalOpen(false);
    onNotify(t.dayDeleted);
  }

  function handleAddCategory(newCat: CustomCategory) {
    onChangeWithCategories(days, [...categories, newCat]);
    setItemForm((f) => ({ ...f, category: newCat.id }));
  }

  function handleDeleteCategory(deletedId: string, fallbackId: string) {
    const nextCategories = categories.filter((c) => c.id !== deletedId);
    const nextDays = days.map((d) => ({
      ...d,
      items: d.items.map((item) =>
        item.category === deletedId ? { ...item, category: fallbackId } : item
      ),
    }));
    onChangeWithCategories(nextDays, nextCategories);
    if (itemForm.category === deletedId) {
      setItemForm((f) => ({ ...f, category: fallbackId }));
    }
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Horizontal Day Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
        {days.map((day) => {
          const isActive = activeDay?.id === day.id;
          return (
            <button
              key={day.id}
              type="button"
              onClick={() => setSelectedDayId(day.id)}
              className={`shrink-0 rounded-2xl px-4 py-2 text-left transition-all border ${
                isActive
                  ? 'bg-[#C83E2B] text-white border-[#C83E2B] shadow-sm dark:bg-[#E05A47] dark:border-[#E05A47]'
                  : 'bg-white text-stone-700 border-[#E8E6E1] hover:border-stone-300 dark:bg-[#181B22] dark:text-zinc-300 dark:border-[#262A34]'
              }`}
            >
              <div className="text-xs font-semibold leading-tight">
                {day.label}
              </div>
              {day.date && (
                <div
                  className={`text-[11px] leading-tight mt-0.5 ${
                    isActive
                      ? 'text-white/85'
                      : 'text-stone-400 dark:text-zinc-500'
                  }`}
                >
                  {day.date}
                </div>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={openAddDay}
          className="shrink-0 flex items-center gap-1 rounded-2xl px-3.5 py-2.5 text-xs font-medium border border-dashed border-stone-300 text-stone-600 hover:border-[#C83E2B] hover:text-[#C83E2B] transition-colors dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-[#E05A47] dark:hover:text-[#E05A47]"
        >
          <Plus className="w-3.5 h-3.5" />
          {t.addDay}
        </button>
      </div>

      {/* Active Day Header Card */}
      {activeDay && (
        <div className="rounded-2xl bg-white border border-[#E8E6E1] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:bg-[#181B22] dark:border-[#262A34]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium text-[#C83E2B] dark:text-[#E05A47]">
                <span>{activeDay.label}</span>
                {activeDay.date && (
                  <>
                    <span className="text-stone-300 dark:text-zinc-600">•</span>
                    <span className="text-stone-500 dark:text-zinc-400">
                      {activeDay.date}
                    </span>
                  </>
                )}
              </div>
              <h2 className="text-lg font-semibold text-stone-900 dark:text-zinc-100 mt-0.5 truncate">
                {activeDay.title}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => openEditDay(activeDay)}
                className="p-2 rounded-xl text-stone-500 hover:bg-stone-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors"
                aria-label={t.editDay}
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={openAddItem}
                className="inline-flex items-center gap-1 rounded-xl bg-[#C83E2B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#B03423] active:scale-[0.98] transition-all dark:bg-[#E05A47] dark:hover:bg-[#CE4E3C]"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.addActivity}
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-stone-500 dark:text-zinc-400">
            <span>{t.completedProgress(completedCount, activeDay.items.length)}</span>
            <button
              type="button"
              onClick={() => setIsCatModalOpen(true)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2B4570] dark:text-[#9BB9E6] hover:underline"
            >
              <Tag className="w-3 h-3" />
              {t.manageCategories}
            </button>
          </div>

          {activeDay.items.length > 0 && (
            <div className="mt-2.5 w-full h-1.5 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#C83E2B] dark:bg-[#E05A47] transition-all duration-300"
                style={{
                  width: `${(completedCount / activeDay.items.length) * 100}%`,
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Activity Cards */}
      {activeDay && activeDay.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 dark:border-zinc-700 p-8 text-center">
          <p className="text-sm text-stone-500 dark:text-zinc-400">
            {t.emptyDay}
          </p>
          <button
            type="button"
            onClick={openAddItem}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#C83E2B] px-4 py-2 text-xs font-semibold text-white dark:bg-[#E05A47]"
          >
            <Plus className="w-4 h-4" />
            {t.addFirstActivity}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {activeDay?.items.map((item) => {
            const catObj = categoryMap.get(item.category) ?? categories[0];
            const catStyle = getCategoryStyle(catObj?.color ?? 'slate');
            const catLabel = catObj ? getCategoryLabel(catObj, lang) : item.category;
            const isCopied = copiedId === item.id;
            const safeMapsUrl = sanitizeExternalUrl(
              item.mapsUrl,
              `${item.title} ${item.area}`.trim()
            );

            return (
              <article
                key={item.id}
                className={`rounded-2xl bg-white border border-[#E8E6E1] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all dark:bg-[#181B22] dark:border-[#262A34] ${
                  item.completed ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Completion Checkbox */}
                  <button
                    type="button"
                    onClick={() => handleToggleComplete(item.id)}
                    aria-label={item.title}
                    className={`mt-0.5 shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                      item.completed
                        ? 'bg-[#C83E2B] border-[#C83E2B] text-white dark:bg-[#E05A47] dark:border-[#E05A47]'
                        : 'border-stone-300 dark:border-zinc-600'
                    }`}
                  >
                    {item.completed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </button>

                  {/* Card Body */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold tabular-nums text-[#2B4570] dark:text-[#9BB9E6]">
                          {item.time}
                        </span>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${catStyle.badgeClass}`}
                        >
                          {catLabel}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openEditItem(item)}
                        className="p-1.5 -mr-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 dark:text-zinc-500 dark:hover:text-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                        aria-label={t.editActivityTitle}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <h3
                      className={`text-[15px] font-semibold leading-snug mt-1 text-stone-900 dark:text-zinc-100 ${
                        item.completed ? 'line-through' : ''
                      }`}
                    >
                      {item.title}
                    </h3>

                    {item.area && (
                      <p className="flex items-center gap-1 text-xs text-stone-500 dark:text-zinc-400 mt-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-stone-400 dark:text-zinc-500" />
                        <span className="truncate">{item.area}</span>
                      </p>
                    )}

                    {item.notes && (
                      <p className="text-xs leading-relaxed text-stone-600 dark:text-zinc-400 mt-2 bg-stone-50 dark:bg-zinc-900/60 rounded-xl px-3 py-2 border border-stone-100 dark:border-zinc-800">
                        {item.notes}
                      </p>
                    )}

                    {/* Actions Row: Booking Ref + Google Maps */}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {item.bookingRef && (
                        <button
                          type="button"
                          onClick={() => handleCopyRef(item.id, item.bookingRef!)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium border transition-colors ${
                            isCopied
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-300'
                              : 'bg-stone-50 border-[#E8E6E1] text-stone-700 hover:bg-stone-100 dark:bg-zinc-900 dark:border-[#262A34] dark:text-zinc-300 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 shrink-0 text-stone-400 dark:text-zinc-500" />
                          )}
                          <span className="font-mono tracking-tight">
                            {isCopied ? t.copied : item.bookingRef}
                          </span>
                        </button>
                      )}

                      <a
                        href={safeMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold bg-[#2B4570]/8 text-[#2B4570] hover:bg-[#2B4570]/15 active:scale-[0.98] transition-all dark:bg-[#6B91C9]/15 dark:text-[#A8C4EE]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Google Maps
                      </a>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Activity Bottom Sheet Modal */}
      <BottomSheet
        isOpen={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        title={editingItem ? t.editActivityTitle : t.addActivityTitle}
      >
        <form onSubmit={handleSaveItem} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0">
              <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                {t.timeLabel}
              </label>
              <input
                type="time"
                value={itemForm.time}
                onChange={(e) =>
                  setItemForm((f) => ({ ...f, time: e.target.value }))
                }
                className="w-full max-w-full min-w-0 h-11 appearance-none rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                  {t.categoryLabel}
                </label>
                <button
                  type="button"
                  onClick={() => setIsCatModalOpen(true)}
                  className="text-[11px] font-medium text-[#2B4570] dark:text-[#9BB9E6]"
                >
                  {t.manageShort}
                </button>
              </div>
              <div className="relative">
                <select
                  value={itemForm.category}
                  onChange={(e) =>
                    setItemForm((f) => ({
                      ...f,
                      category: e.target.value,
                    }))
                  }
                  className="w-full max-w-full min-w-0 h-11 appearance-none rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 pl-3 pr-8 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {getCategoryLabel(cat, lang)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-stone-400 dark:text-zinc-500 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
              {t.activityTitleLabel}
            </label>
            <input
              type="text"
              required
              placeholder={t.activityTitlePlaceholder}
              value={itemForm.title}
              onChange={(e) =>
                setItemForm((f) => ({ ...f, title: e.target.value }))
              }
              className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
              {t.areaLabel}
            </label>
            <input
              type="text"
              placeholder={t.areaPlaceholder}
              value={itemForm.area}
              onChange={(e) =>
                setItemForm((f) => ({ ...f, area: e.target.value }))
              }
              className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
              {t.bookingRefLabel}
            </label>
            <input
              type="text"
              placeholder="USJ-EXP-77419"
              autoComplete="off"
              spellCheck={false}
              value={itemForm.bookingRef}
              onChange={(e) =>
                setItemForm((f) => ({ ...f, bookingRef: e.target.value }))
              }
              className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm font-mono text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
              {t.mapsUrlLabel}
            </label>
            <input
              type="url"
              placeholder="https://maps.google.com/..."
              value={itemForm.mapsUrl}
              onChange={(e) =>
                setItemForm((f) => ({ ...f, mapsUrl: e.target.value }))
              }
              className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
              {t.notesLabel}
            </label>
            <textarea
              rows={2}
              placeholder={t.notesPlaceholder}
              value={itemForm.notes}
              onChange={(e) =>
                setItemForm((f) => ({ ...f, notes: e.target.value }))
              }
              className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30 resize-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            {editingItem && (
              <button
                type="button"
                onClick={() => handleDeleteItem(editingItem.id)}
                className="inline-flex items-center justify-center rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
                aria-label={t.delete}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              className="flex-1 rounded-xl bg-[#C83E2B] dark:bg-[#E05A47] py-3 text-sm font-semibold text-white active:scale-[0.99] transition-transform"
            >
              {editingItem ? t.saveChanges : t.addActivitySubmit}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Day Bottom Sheet Modal */}
      <BottomSheet
        isOpen={isDayModalOpen}
        onClose={() => setIsDayModalOpen(false)}
        title={editingDay ? t.editDay : t.addDayTitle}
      >
        <form onSubmit={handleSaveDay} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                {t.dayLabelField}
              </label>
              <input
                type="text"
                required
                placeholder="Day 5"
                value={dayForm.label}
                onChange={(e) =>
                  setDayForm((f) => ({ ...f, label: e.target.value }))
                }
                className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                {t.dayDateField}
              </label>
              <input
                type="text"
                placeholder={t.dayDatePlaceholder}
                value={dayForm.date}
                onChange={(e) =>
                  setDayForm((f) => ({ ...f, date: e.target.value }))
                }
                className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
              {t.dayTitleField}
            </label>
            <input
              type="text"
              placeholder={t.dayTitlePlaceholder}
              value={dayForm.title}
              onChange={(e) =>
                setDayForm((f) => ({ ...f, title: e.target.value }))
              }
              className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            {editingDay && days.length > 1 && (
              <button
                type="button"
                onClick={() => handleDeleteDay(editingDay.id)}
                className="inline-flex items-center justify-center rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
                aria-label={t.delete}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              className="flex-1 rounded-xl bg-[#C83E2B] dark:bg-[#E05A47] py-3 text-sm font-semibold text-white"
            >
              {editingDay ? t.saveChanges : t.addDay}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Activity Category Manager Modal */}
      <CategoryManagerModal
        isOpen={isCatModalOpen}
        onClose={() => setIsCatModalOpen(false)}
        title={t.categoryManagerItinerary}
        lang={lang}
        categories={categories}
        onAdd={handleAddCategory}
        onDelete={handleDeleteCategory}
        onNotify={onNotify}
      />
    </div>
  );
}
