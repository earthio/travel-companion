import { useState } from 'react';
import {
  Check,
  Copy,
  Edit2,
  ExternalLink,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ItineraryCategory,
  ItineraryDay,
  ItineraryItem,
} from '../types';
import { buildGoogleMapsSearchUrl } from '../data/mockData';

interface ItineraryTabProps {
  days: ItineraryDay[];
  onChange: (next: ItineraryDay[]) => void;
  onNotify: (message: string) => void;
}

const CATEGORY_META: Record<
  ItineraryCategory,
  { label: string; badgeClass: string }
> = {
  transport: {
    label: 'เดินทาง',
    badgeClass:
      'bg-[#2B4570]/10 text-[#2B4570] dark:bg-[#6B91C9]/15 dark:text-[#9BB9E6]',
  },
  sightseeing: {
    label: 'ท่องเที่ยว',
    badgeClass:
      'bg-[#C83E2B]/10 text-[#C83E2B] dark:bg-[#E05A47]/15 dark:text-[#F08879]',
  },
  food: {
    label: 'อาหาร',
    badgeClass:
      'bg-amber-500/12 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
  },
  shopping: {
    label: 'ช้อปปิ้ง',
    badgeClass:
      'bg-violet-500/12 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300',
  },
  hotel: {
    label: 'ที่พัก',
    badgeClass:
      'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
  },
  ticket: {
    label: 'ตั๋ว/กิจกรรม',
    badgeClass:
      'bg-rose-500/12 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300',
  },
};

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function ItineraryTab({ days, onChange, onNotify }: ItineraryTabProps) {
  const [selectedDayId, setSelectedDayId] = useState<string>(days[0]?.id ?? '');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Activity modal state
  const [editingItem, setEditingItem] = useState<ItineraryItem | null>(null);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [itemForm, setItemForm] = useState({
    time: '09:00',
    title: '',
    area: '',
    category: 'sightseeing' as ItineraryCategory,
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

  const activeDay = days.find((d) => d.id === selectedDayId) ?? days[0];

  const completedCount = activeDay
    ? activeDay.items.filter((i) => i.completed).length
    : 0;

  async function handleCopyRef(id: string, ref: string) {
    try {
      await navigator.clipboard.writeText(ref);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = ref;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(id);
    onNotify(`คัดลอก ${ref} แล้ว`);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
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
      category: 'sightseeing',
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
      category: item.category,
      mapsUrl: item.mapsUrl,
      bookingRef: item.bookingRef ?? '',
      notes: item.notes ?? '',
    });
    setIsItemModalOpen(true);
  }

  function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!activeDay || !itemForm.title.trim()) return;

    const cleanMaps =
      itemForm.mapsUrl.trim() ||
      buildGoogleMapsSearchUrl(`${itemForm.title} ${itemForm.area}`.trim());

    const payload: ItineraryItem = {
      id: editingItem ? editingItem.id : createId('item'),
      time: itemForm.time.trim() || '09:00',
      title: itemForm.title.trim(),
      area: itemForm.area.trim(),
      category: itemForm.category,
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
    onNotify(editingItem ? 'อัปเดตกิจกรรมแล้ว' : 'เพิ่มกิจกรรมใหม่แล้ว');
  }

  function handleDeleteItem(itemId: string) {
    if (!activeDay) return;
    if (!window.confirm('ต้องการลบกิจกรรมนี้ใช่ไหม?')) return;
    const next = days.map((d) =>
      d.id === activeDay.id
        ? { ...d, items: d.items.filter((i) => i.id !== itemId) }
        : d
    );
    onChange(next);
    setIsItemModalOpen(false);
    onNotify('ลบกิจกรรมแล้ว');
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
      onNotify('อัปเดตข้อมูลวันแล้ว');
    } else {
      const newDay: ItineraryDay = {
        id: createId('day'),
        label: dayForm.label.trim(),
        date: dayForm.date.trim(),
        title: dayForm.title.trim() || 'แผนการเดินทาง',
        items: [],
      };
      onChange([...days, newDay]);
      setSelectedDayId(newDay.id);
      onNotify(`เพิ่ม ${newDay.label} แล้ว`);
    }
    setIsDayModalOpen(false);
  }

  function handleDeleteDay(dayId: string) {
    if (days.length <= 1) {
      onNotify('ต้องมีอย่างน้อย 1 วันในทริป');
      return;
    }
    if (!window.confirm('ต้องการลบวันนี้และกิจกรรมทั้งหมดในวันนี้ใช่ไหม?')) return;
    const next = days.filter((d) => d.id !== dayId);
    onChange(next);
    setSelectedDayId(next[0]?.id ?? '');
    setIsDayModalOpen(false);
    onNotify('ลบวันเรียบร้อยแล้ว');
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
          เพิ่มวัน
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
                aria-label="แก้ไขวัน"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={openAddItem}
                className="inline-flex items-center gap-1 rounded-xl bg-[#C83E2B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#B03423] active:scale-[0.98] transition-all dark:bg-[#E05A47] dark:hover:bg-[#CE4E3C]"
              >
                <Plus className="w-3.5 h-3.5" />
                เพิ่มกิจกรรม
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-stone-500 dark:text-zinc-400">
            <span>
              ผ่านแล้ว {completedCount} / {activeDay.items.length} กิจกรรม
            </span>
            {activeDay.items.length > 0 && (
              <div className="w-28 h-1.5 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#C83E2B] dark:bg-[#E05A47] transition-all duration-300"
                  style={{
                    width: `${(completedCount / activeDay.items.length) * 100}%`,
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Activity Cards */}
      {activeDay && activeDay.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 dark:border-zinc-700 p-8 text-center">
          <p className="text-sm text-stone-500 dark:text-zinc-400">
            ยังไม่มีกิจกรรมในวันนี้
          </p>
          <button
            type="button"
            onClick={openAddItem}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#C83E2B] px-4 py-2 text-xs font-semibold text-white dark:bg-[#E05A47]"
          >
            <Plus className="w-4 h-4" />
            เพิ่มกิจกรรมแรก
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {activeDay?.items.map((item) => {
            const cat = CATEGORY_META[item.category];
            const isCopied = copiedId === item.id;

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
                    aria-label={item.completed ? 'ยกเลิกติ๊กผ่าน' : 'ติ๊กผ่านแล้ว'}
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
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${cat.badgeClass}`}
                        >
                          {cat.label}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openEditItem(item)}
                        className="p-1.5 -mr-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 dark:text-zinc-500 dark:hover:text-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                        aria-label="แก้ไขกิจกรรม"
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
                            {isCopied ? 'คัดลอกแล้ว' : item.bookingRef}
                          </span>
                        </button>
                      )}

                      <a
                        href={item.mapsUrl}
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
      {isItemModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] animate-fade-in"
          onClick={() => setIsItemModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-[#181B22] border-t border-[#E8E6E1] dark:border-[#262A34] p-5 pb-8 max-h-[90dvh] overflow-y-auto animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                {editingItem ? 'แก้ไขกิจกรรม' : 'เพิ่มกิจกรรมใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setIsItemModalOpen(false)}
                className="p-2 -mr-2 rounded-full text-stone-400 hover:bg-stone-100 dark:hover:bg-zinc-800"
                aria-label="ปิด"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                    เวลา
                  </label>
                  <input
                    type="time"
                    value={itemForm.time}
                    onChange={(e) =>
                      setItemForm((f) => ({ ...f, time: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                    หมวดหมู่
                  </label>
                  <select
                    value={itemForm.category}
                    onChange={(e) =>
                      setItemForm((f) => ({
                        ...f,
                        category: e.target.value as ItineraryCategory,
                      }))
                    }
                    className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
                  >
                    {Object.entries(CATEGORY_META).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                  ชื่อกิจกรรม *
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น วัดคิโยมิซุเดระ"
                  value={itemForm.title}
                  onChange={(e) =>
                    setItemForm((f) => ({ ...f, title: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                  ย่าน / สถานที่
                </label>
                <input
                  type="text"
                  placeholder="เช่น Higashiyama, Kyoto"
                  value={itemForm.area}
                  onChange={(e) =>
                    setItemForm((f) => ({ ...f, area: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                  Booking Ref (ถ้ามี)
                </label>
                <input
                  type="text"
                  placeholder="เช่น USJ-EXP-77419"
                  value={itemForm.bookingRef}
                  onChange={(e) =>
                    setItemForm((f) => ({ ...f, bookingRef: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm font-mono text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                  ลิงก์ Google Maps (เว้นว่างเพื่อสร้างอัตโนมัติ)
                </label>
                <input
                  type="url"
                  placeholder="https://maps.google.com/..."
                  value={itemForm.mapsUrl}
                  onChange={(e) =>
                    setItemForm((f) => ({ ...f, mapsUrl: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                  โน้ตเพิ่มเติม
                </label>
                <textarea
                  rows={2}
                  placeholder="รายละเอียดการเดินทาง, รอบเวลา, ข้อควรจำ"
                  value={itemForm.notes}
                  onChange={(e) =>
                    setItemForm((f) => ({ ...f, notes: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30 resize-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                {editingItem && (
                  <button
                    type="button"
                    onClick={() => handleDeleteItem(editingItem.id)}
                    className="inline-flex items-center justify-center rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
                    aria-label="ลบกิจกรรม"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#C83E2B] dark:bg-[#E05A47] py-3 text-sm font-semibold text-white active:scale-[0.99] transition-transform"
                >
                  {editingItem ? 'บันทึกการแก้ไข' : 'เพิ่มลงแผนการเดินทาง'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Day Bottom Sheet Modal */}
      {isDayModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] animate-fade-in"
          onClick={() => setIsDayModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-[#181B22] border-t border-[#E8E6E1] dark:border-[#262A34] p-5 pb-8 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                {editingDay ? 'แก้ไขข้อมูลวัน' : 'เพิ่มวันใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setIsDayModalOpen(false)}
                className="p-2 -mr-2 rounded-full text-stone-400 hover:bg-stone-100 dark:hover:bg-zinc-800"
                aria-label="ปิด"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDay} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                    ชื่อแท็บวัน *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Day 5"
                    value={dayForm.label}
                    onChange={(e) =>
                      setDayForm((f) => ({ ...f, label: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                    วันที่
                  </label>
                  <input
                    type="text"
                    placeholder="18 พ.ย."
                    value={dayForm.date}
                    onChange={(e) =>
                      setDayForm((f) => ({ ...f, date: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                  หัวข้อประจำวัน
                </label>
                <input
                  type="text"
                  placeholder="เช่น เที่ยวนารา & ให้อาหารกวาง"
                  value={dayForm.title}
                  onChange={(e) =>
                    setDayForm((f) => ({ ...f, title: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                {editingDay && days.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteDay(editingDay.id)}
                    className="inline-flex items-center justify-center rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
                    aria-label="ลบวัน"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#C83E2B] dark:bg-[#E05A47] py-3 text-sm font-semibold text-white"
                >
                  {editingDay ? 'บันทึกการแก้ไข' : 'เพิ่มวัน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
