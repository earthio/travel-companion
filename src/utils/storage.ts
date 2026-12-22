import type {
  AppData,
  CategoryColorKey,
  ChecklistItem,
  CustomCategory,
  Expense,
  ItineraryDay,
  ItineraryItem,
  OrderCard,
} from '../types';
import { buildGoogleMapsSearchUrl } from '../data/mockData';
import { CATEGORY_COLOR_KEYS } from './categories';

export const MAX_SYNC_PAYLOAD_BYTES = 1_500_000;

export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeStorage(key: string): boolean {
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function sanitizeExternalUrl(rawUrl: string | undefined, fallbackQuery: string): string {
  const candidate = (rawUrl ?? '').trim();
  if (candidate) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
    } catch {
      // Invalid URL — fall back below
    }
  }
  return buildGoogleMapsSearchUrl(fallbackQuery || 'Osaka Japan');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isValidCustomCategory(cat: unknown): cat is CustomCategory {
  return (
    isPlainObject(cat) &&
    typeof cat.id === 'string' &&
    typeof cat.label === 'string' &&
    cat.label.trim().length > 0 &&
    typeof cat.color === 'string' &&
    (CATEGORY_COLOR_KEYS as string[]).includes(cat.color)
  );
}

function isValidItineraryItem(item: unknown): item is ItineraryItem {
  return (
    isPlainObject(item) &&
    typeof item.id === 'string' &&
    typeof item.time === 'string' &&
    typeof item.title === 'string' &&
    typeof item.area === 'string' &&
    typeof item.category === 'string' &&
    typeof item.mapsUrl === 'string' &&
    typeof item.completed === 'boolean'
  );
}

function isValidItineraryDay(day: unknown): day is ItineraryDay {
  return (
    isPlainObject(day) &&
    typeof day.id === 'string' &&
    typeof day.label === 'string' &&
    typeof day.date === 'string' &&
    typeof day.title === 'string' &&
    Array.isArray(day.items) &&
    day.items.every(isValidItineraryItem)
  );
}

function isValidOrderCard(card: unknown): card is OrderCard {
  return (
    isPlainObject(card) &&
    typeof card.id === 'string' &&
    typeof card.thaiTitle === 'string' &&
    typeof card.japaneseText === 'string'
  );
}

function isValidExpense(exp: unknown): exp is Expense {
  return (
    isPlainObject(exp) &&
    typeof exp.id === 'string' &&
    typeof exp.title === 'string' &&
    typeof exp.amountJpy === 'number' &&
    Number.isFinite(exp.amountJpy) &&
    typeof exp.category === 'string' &&
    typeof exp.createdAt === 'string'
  );
}

function isValidChecklistItem(item: unknown): item is ChecklistItem {
  return (
    isPlainObject(item) &&
    typeof item.id === 'string' &&
    typeof item.label === 'string' &&
    typeof item.category === 'string' &&
    typeof item.checked === 'boolean'
  );
}

export function isValidAppData(data: unknown): data is AppData {
  if (!isPlainObject(data)) return false;
  if (typeof data.tripName !== 'string') return false;
  if (!Array.isArray(data.itinerary) || !data.itinerary.every(isValidItineraryDay)) {
    return false;
  }
  if (
    data.itineraryCategories !== undefined &&
    (!Array.isArray(data.itineraryCategories) ||
      !data.itineraryCategories.every(isValidCustomCategory))
  ) {
    return false;
  }
  if (!Array.isArray(data.orderCards) || !data.orderCards.every(isValidOrderCard)) {
    return false;
  }
  if (!isPlainObject(data.budget)) return false;
  const budget = data.budget;
  if (
    typeof budget.totalBudgetThb !== 'number' ||
    !Number.isFinite(budget.totalBudgetThb) ||
    typeof budget.exchangeRate !== 'number' ||
    !Number.isFinite(budget.exchangeRate) ||
    budget.exchangeRate <= 0 ||
    !Array.isArray(budget.expenses) ||
    !budget.expenses.every(isValidExpense)
  ) {
    return false;
  }
  if (
    data.budgetCategories !== undefined &&
    (!Array.isArray(data.budgetCategories) ||
      !data.budgetCategories.every(isValidCustomCategory))
  ) {
    return false;
  }
  if (!Array.isArray(data.checklist) || !data.checklist.every(isValidChecklistItem)) {
    return false;
  }
  return true;
}

function sanitizeCategories(list?: CustomCategory[]): CustomCategory[] | undefined {
  if (!Array.isArray(list)) return undefined;
  return list.map((cat) => ({
    id: cat.id,
    label: cat.label.trim(),
    labelEn: typeof cat.labelEn === 'string' && cat.labelEn.trim() ? cat.labelEn.trim() : undefined,
    color: (CATEGORY_COLOR_KEYS as string[]).includes(cat.color)
      ? cat.color
      : ('slate' as CategoryColorKey),
  }));
}

export function sanitizeAppData(data: AppData): AppData {
  return {
    tripName: data.tripName,
    itinerary: data.itinerary.map((day) => ({
      id: day.id,
      label: day.label,
      date: day.date,
      title: day.title,
      items: day.items.map((item) => ({
        id: item.id,
        time: item.time,
        title: item.title,
        area: item.area,
        category: item.category,
        mapsUrl: sanitizeExternalUrl(item.mapsUrl, `${item.title} ${item.area}`.trim()),
        bookingRef: item.bookingRef,
        notes: item.notes,
        completed: item.completed,
      })),
    })),
    itineraryCategories: sanitizeCategories(data.itineraryCategories),
    orderCards: data.orderCards.map((card) => ({
      id: card.id,
      thaiTitle: card.thaiTitle,
      thaiHint: card.thaiHint,
      japaneseText: card.japaneseText,
      japaneseSubtext: card.japaneseSubtext,
      romaji: card.romaji,
      pinned: card.pinned,
      emoji: card.emoji,
    })),
    budget: {
      totalBudgetThb: data.budget.totalBudgetThb,
      exchangeRate: data.budget.exchangeRate,
      expenses: data.budget.expenses.map((exp) => ({
        id: exp.id,
        title: exp.title,
        amountJpy: exp.amountJpy,
        category: exp.category,
        createdAt: exp.createdAt,
      })),
    },
    budgetCategories: sanitizeCategories(data.budgetCategories),
    checklist: data.checklist.map((item) => ({
      id: item.id,
      label: item.label,
      category: item.category,
      checked: item.checked,
    })),
  };
}

export function getUtf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function generateSecureSyncCode(length = 16): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
    if ((i + 1) % 4 === 0 && i + 1 < length) {
      out += '-';
    }
  }
  return out;
}
