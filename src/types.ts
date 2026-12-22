export type TabId = 'itinerary' | 'order-cards' | 'budget' | 'checklist';

export type ThemePreference = 'system' | 'light' | 'dark';

export type Lang = 'th' | 'en';

export type CategoryColorKey =
  | 'vermilion'
  | 'indigo'
  | 'amber'
  | 'violet'
  | 'emerald'
  | 'rose'
  | 'sky'
  | 'slate';

export interface CustomCategory {
  id: string;
  label: string;
  labelEn?: string;
  color: CategoryColorKey;
}

export interface ItineraryItem {
  id: string;
  time: string;
  title: string;
  area: string;
  category: string;
  mapsUrl: string;
  bookingRef?: string;
  notes?: string;
  completed: boolean;
}

export interface ItineraryDay {
  id: string;
  label: string;
  date: string;
  title: string;
  items: ItineraryItem[];
}

export interface OrderCard {
  id: string;
  thaiTitle: string;
  thaiHint?: string;
  japaneseText: string;
  japaneseSubtext?: string;
  romaji?: string;
  pinned?: boolean;
  emoji?: string;
}

export interface Expense {
  id: string;
  title: string;
  amountJpy: number;
  category: string;
  createdAt: string;
}

export interface BudgetState {
  totalBudgetThb: number;
  exchangeRate: number; // THB per 1 JPY (e.g. 0.235 => 100 JPY = 23.50 THB)
  expenses: Expense[];
}

export type ChecklistCategory =
  | 'documents'
  | 'clothing'
  | 'electronics'
  | 'toiletries';

export interface ChecklistItem {
  id: string;
  label: string;
  category: ChecklistCategory;
  checked: boolean;
}

export interface AppData {
  tripName: string;
  itinerary: ItineraryDay[];
  itineraryCategories?: CustomCategory[];
  orderCards: OrderCard[];
  budget: BudgetState;
  budgetCategories?: CustomCategory[];
  checklist: ChecklistItem[];
}
