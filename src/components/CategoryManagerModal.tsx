import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { CategoryColorKey, CustomCategory, Lang } from '../types';
import {
  CATEGORY_COLORS,
  CATEGORY_COLOR_KEYS,
  getCategoryLabel,
} from '../utils/categories';
import { createId } from '../utils/storage';
import { useT } from '../i18n';
import { BottomSheet } from './BottomSheet';

interface CategoryManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  lang: Lang;
  categories: CustomCategory[];
  onAdd: (category: CustomCategory) => void;
  onDelete: (deletedId: string, fallbackId: string) => void;
  onNotify: (message: string) => void;
}

export function CategoryManagerModal({
  isOpen,
  onClose,
  title,
  lang,
  categories,
  onAdd,
  onDelete,
  onNotify,
}: CategoryManagerModalProps) {
  const t = useT(lang);
  const [nameInput, setNameInput] = useState('');
  const [colorInput, setColorInput] = useState<CategoryColorKey>('sky');

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (!cleaned) return;
    onAdd({
      id: createId('cat'),
      label: cleaned,
      color: colorInput,
    });
    setNameInput('');
    onNotify(t.categoryAdded);
  }

  function handleDelete(cat: CustomCategory) {
    if (categories.length <= 1) {
      onNotify(t.minOneCategory);
      return;
    }
    const label = getCategoryLabel(cat, lang);
    if (!window.confirm(t.confirmDeleteCategory(label))) return;
    const fallback = categories.find((c) => c.id !== cat.id);
    if (!fallback) return;
    onDelete(cat.id, fallback.id);
    onNotify(t.categoryDeleted);
  }

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={title}>
      <div className="space-y-4">
        {/* Add New Category Form */}
        <form onSubmit={handleAdd} className="space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={t.newCategoryPlaceholder}
              maxLength={30}
              className="flex-1 min-w-0 h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
            />
            <button
              type="submit"
              disabled={!nameInput.trim()}
              className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#C83E2B] dark:bg-[#E05A47] px-3.5 h-11 text-xs font-semibold text-white disabled:opacity-45"
            >
              <Plus className="w-4 h-4" />
              {t.add}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-stone-500 dark:text-zinc-400">
              {t.colorLabel}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {CATEGORY_COLOR_KEYS.map((colorKey) => {
                const active = colorInput === colorKey;
                return (
                  <button
                    key={colorKey}
                    type="button"
                    onClick={() => setColorInput(colorKey)}
                    aria-label={colorKey}
                    className={`w-7 h-7 rounded-full transition-transform ${CATEGORY_COLORS[colorKey].swatchClass} ${
                      active
                        ? 'ring-2 ring-offset-2 ring-stone-900 dark:ring-white dark:ring-offset-[#181B22] scale-110'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </form>

        {/* Existing Categories List */}
        <ul className="divide-y divide-stone-100 dark:divide-zinc-800/80 rounded-2xl border border-[#E8E6E1] dark:border-[#262A34] overflow-hidden">
          {categories.map((cat) => {
            const style = CATEGORY_COLORS[cat.color] ?? CATEGORY_COLORS.slate;
            return (
              <li
                key={cat.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white dark:bg-[#181B22]"
              >
                <span
                  className={`text-xs font-medium px-2.5 py-1 rounded-full ${style.badgeClass}`}
                >
                  {getCategoryLabel(cat, lang)}
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(cat)}
                  disabled={categories.length <= 1}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-red-500 hover:bg-red-50 dark:text-zinc-500 dark:hover:text-red-400 dark:hover:bg-red-950/30 disabled:opacity-30 transition-colors"
                  aria-label={t.delete}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </BottomSheet>
  );
}
