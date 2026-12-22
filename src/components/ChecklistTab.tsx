import { useMemo, useState } from 'react';
import {
  Check,
  FileText,
  Pill,
  Plus,
  RotateCcw,
  Shirt,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type { ChecklistCategory, ChecklistItem } from '../types';
import { createId } from '../utils/storage';

interface ChecklistTabProps {
  items: ChecklistItem[];
  onChange: (next: ChecklistItem[]) => void;
  onNotify: (message: string) => void;
}

const CATEGORIES: {
  id: ChecklistCategory;
  label: string;
  icon: typeof FileText;
}[] = [
  { id: 'documents', label: 'เอกสารสำคัญ', icon: FileText },
  { id: 'clothing', label: 'เสื้อผ้า', icon: Shirt },
  { id: 'electronics', label: 'อุปกรณ์ไฟฟ้า & เน็ต', icon: Smartphone },
  { id: 'toiletries', label: 'ของใช้ส่วนตัว & ยา', icon: Pill },
];

export function ChecklistTab({ items, onChange, onNotify }: ChecklistTabProps) {
  const [labelInput, setLabelInput] = useState('');
  const [categoryInput, setCategoryInput] =
    useState<ChecklistCategory>('documents');

  const { grouped, checkedCount } = useMemo(() => {
    const map: Record<ChecklistCategory, { items: ChecklistItem[]; done: number }> = {
      documents: { items: [], done: 0 },
      clothing: { items: [], done: 0 },
      electronics: { items: [], done: 0 },
      toiletries: { items: [], done: 0 },
    };
    let doneTotal = 0;

    for (const item of items) {
      const bucket = map[item.category] ?? map.documents;
      bucket.items.push(item);
      if (item.checked) {
        bucket.done += 1;
        doneTotal += 1;
      }
    }

    return { grouped: map, checkedCount: doneTotal };
  }, [items]);

  const progress = items.length > 0 ? (checkedCount / items.length) * 100 : 0;

  function handleToggle(id: string) {
    onChange(
      items.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!labelInput.trim()) return;
    const newItem: ChecklistItem = {
      id: createId('cl'),
      label: labelInput.trim(),
      category: categoryInput,
      checked: false,
    };
    onChange([...items, newItem]);
    setLabelInput('');
    onNotify('เพิ่มรายการจัดกระเป๋าแล้ว');
  }

  function handleDelete(id: string) {
    onChange(items.filter((i) => i.id !== id));
  }

  function handleResetAll() {
    if (checkedCount === 0) return;
    if (!window.confirm('ต้องการรีเซ็ตติ๊กทั้งหมดเป็นยังไม่จัดใช่ไหม?')) return;
    onChange(items.map((i) => ({ ...i, checked: false })));
    onNotify('รีเซ็ตเช็กลิสต์แล้ว');
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Progress Card */}
      <div className="rounded-2xl bg-white border border-[#E8E6E1] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:bg-[#181B22] dark:border-[#262A34]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-stone-500 dark:text-zinc-400">
              ความคืบหน้าจัดกระเป๋า
            </div>
            <div className="text-2xl font-bold tabular-nums text-stone-900 dark:text-white mt-0.5">
              {checkedCount} / {items.length}{' '}
              <span className="text-sm font-medium text-stone-400 dark:text-zinc-500">
                ({Math.round(progress)}%)
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetAll}
            disabled={checkedCount === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] px-3 py-2 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            รีเซ็ตติ๊ก
          </button>
        </div>

        <div className="mt-3 w-full h-2.5 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#C83E2B] dark:bg-[#E05A47] transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Quick Add Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl bg-white border border-[#E8E6E1] p-3.5 space-y-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:bg-[#181B22] dark:border-[#262A34]"
      >
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="เพิ่มของที่ต้องเตรียม..."
            value={labelInput}
            onChange={(e) => setLabelInput(e.target.value)}
            className="flex-1 min-w-0 h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
          />
          <button
            type="submit"
            className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#C83E2B] dark:bg-[#E05A47] px-3.5 h-11 text-xs font-semibold text-white"
          >
            <Plus className="w-4 h-4" />
            เพิ่ม
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {CATEGORIES.map((cat) => {
            const active = categoryInput === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryInput(cat.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-[#2B4570] text-white border-[#2B4570] dark:bg-[#6B91C9] dark:text-zinc-950 dark:border-[#6B91C9]'
                    : 'bg-stone-50 text-stone-600 border-[#E8E6E1] dark:bg-zinc-900 dark:text-zinc-400 dark:border-[#262A34]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </form>

      {/* Grouped Category Cards */}
      <div className="space-y-3">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const bucket = grouped[cat.id];

          return (
            <section
              key={cat.id}
              className="rounded-2xl bg-white border border-[#E8E6E1] overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:bg-[#181B22] dark:border-[#262A34]"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100 dark:border-zinc-800/80">
                <div className="flex items-center gap-2">
                  <Icon className="w-4 h-4 text-[#C83E2B] dark:text-[#E05A47]" />
                  <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                    {cat.label}
                  </h3>
                </div>
                <span className="text-xs font-medium tabular-nums text-stone-400 dark:text-zinc-500">
                  {bucket.done}/{bucket.items.length}
                </span>
              </div>

              {bucket.items.length === 0 ? (
                <p className="px-4 py-3 text-xs text-stone-400 dark:text-zinc-500">
                  ยังไม่มีรายการในหมวดนี้
                </p>
              ) : (
                <ul className="divide-y divide-stone-100 dark:divide-zinc-800/70">
                  {bucket.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50/70 dark:hover:bg-zinc-900/40 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggle(item.id)}
                        className="flex items-center gap-3 flex-1 min-w-0 text-left"
                      >
                        <span
                          className={`shrink-0 w-5.5 h-5.5 rounded-lg border-2 flex items-center justify-center transition-colors ${
                            item.checked
                              ? 'bg-[#C83E2B] border-[#C83E2B] text-white dark:bg-[#E05A47] dark:border-[#E05A47]'
                              : 'border-stone-300 dark:border-zinc-600'
                          }`}
                        >
                          {item.checked && (
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          )}
                        </span>
                        <span
                          className={`text-sm leading-snug truncate ${
                            item.checked
                              ? 'line-through text-stone-400 dark:text-zinc-500'
                              : 'text-stone-800 dark:text-zinc-200'
                          }`}
                        >
                          {item.label}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="shrink-0 p-1.5 rounded-lg text-stone-300 hover:text-red-500 hover:bg-red-50 dark:text-zinc-600 dark:hover:text-red-400 dark:hover:bg-red-950/30 transition-colors"
                        aria-label="ลบรายการ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
