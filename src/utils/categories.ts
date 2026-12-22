import type { CategoryColorKey, CustomCategory, Lang } from '../types';

export const CATEGORY_COLOR_KEYS: CategoryColorKey[] = [
  'vermilion',
  'indigo',
  'amber',
  'violet',
  'emerald',
  'rose',
  'sky',
  'slate',
];

export const CATEGORY_COLORS: Record<
  CategoryColorKey,
  { badgeClass: string; barColor: string; swatchClass: string }
> = {
  vermilion: {
    badgeClass:
      'bg-[#C83E2B]/10 text-[#C83E2B] dark:bg-[#E05A47]/15 dark:text-[#F08879]',
    barColor: 'bg-[#C83E2B] dark:bg-[#E05A47]',
    swatchClass: 'bg-[#C83E2B] dark:bg-[#E05A47]',
  },
  indigo: {
    badgeClass:
      'bg-[#2B4570]/10 text-[#2B4570] dark:bg-[#6B91C9]/15 dark:text-[#9BB9E6]',
    barColor: 'bg-[#2B4570] dark:bg-[#6B91C9]',
    swatchClass: 'bg-[#2B4570] dark:bg-[#6B91C9]',
  },
  amber: {
    badgeClass:
      'bg-amber-500/12 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
    barColor: 'bg-amber-500',
    swatchClass: 'bg-amber-500',
  },
  violet: {
    badgeClass:
      'bg-violet-500/12 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300',
    barColor: 'bg-violet-500',
    swatchClass: 'bg-violet-500',
  },
  emerald: {
    badgeClass:
      'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
    barColor: 'bg-emerald-500',
    swatchClass: 'bg-emerald-500',
  },
  rose: {
    badgeClass:
      'bg-rose-500/12 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300',
    barColor: 'bg-rose-500',
    swatchClass: 'bg-rose-500',
  },
  sky: {
    badgeClass:
      'bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300',
    barColor: 'bg-sky-500',
    swatchClass: 'bg-sky-500',
  },
  slate: {
    badgeClass:
      'bg-stone-500/12 text-stone-700 dark:bg-zinc-500/20 dark:text-zinc-300',
    barColor: 'bg-stone-400 dark:bg-zinc-500',
    swatchClass: 'bg-stone-500 dark:bg-zinc-400',
  },
};

export const DEFAULT_ITINERARY_CATEGORIES: CustomCategory[] = [
  { id: 'transport', label: 'เดินทาง', labelEn: 'Transport', color: 'indigo' },
  { id: 'sightseeing', label: 'ท่องเที่ยว', labelEn: 'Sightseeing', color: 'vermilion' },
  { id: 'food', label: 'อาหาร', labelEn: 'Food', color: 'amber' },
  { id: 'shopping', label: 'ช้อปปิ้ง', labelEn: 'Shopping', color: 'violet' },
  { id: 'hotel', label: 'ที่พัก', labelEn: 'Hotel', color: 'emerald' },
  { id: 'ticket', label: 'ตั๋ว/กิจกรรม', labelEn: 'Tickets', color: 'rose' },
];

export const DEFAULT_BUDGET_CATEGORIES: CustomCategory[] = [
  { id: 'food', label: 'อาหาร', labelEn: 'Food', color: 'amber' },
  { id: 'transport', label: 'เดินทาง', labelEn: 'Transport', color: 'indigo' },
  { id: 'shopping', label: 'ช้อปปิ้ง', labelEn: 'Shopping', color: 'violet' },
  { id: 'ticket', label: 'ตั๋ว/ที่พัก', labelEn: 'Tickets/Stay', color: 'vermilion' },
  { id: 'other', label: 'อื่นๆ', labelEn: 'Other', color: 'slate' },
];

export function getCategoryLabel(cat: CustomCategory, lang: Lang): string {
  if (lang === 'en') {
    return cat.labelEn || cat.label;
  }
  return cat.label;
}

export function getCategoryStyle(color: CategoryColorKey | string) {
  if (color in CATEGORY_COLORS) {
    return CATEGORY_COLORS[color as CategoryColorKey];
  }
  return CATEGORY_COLORS.slate;
}
