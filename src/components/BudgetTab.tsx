import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Edit2,
  Plus,
  Tag,
  Trash2,
  Wallet,
} from 'lucide-react';
import type { BudgetState, CustomCategory, Expense, Lang } from '../types';
import { getCategoryLabel, getCategoryStyle } from '../utils/categories';
import { createId } from '../utils/storage';
import { useT } from '../i18n';
import { BottomSheet } from './BottomSheet';
import { CategoryManagerModal } from './CategoryManagerModal';

interface BudgetTabProps {
  lang: Lang;
  budget: BudgetState;
  categories: CustomCategory[];
  onChange: (next: BudgetState) => void;
  onChangeWithCategories: (next: BudgetState, nextCategories: CustomCategory[]) => void;
  onNotify: (message: string) => void;
}

function formatThb(value: number): string {
  return value.toLocaleString('th-TH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function formatJpy(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

function normalizeExpenseInput(
  rawAmount: string,
  rawTitle: string,
  fallbackLabel: string
): { amountJpy: number; title: string } | null {
  const amount = Number.parseFloat(rawAmount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return {
    amountJpy: Math.round(amount),
    title: rawTitle.trim() || fallbackLabel,
  };
}

export function BudgetTab({
  lang,
  budget,
  categories,
  onChange,
  onChangeWithCategories,
  onNotify,
}: BudgetTabProps) {
  const t = useT(lang);
  const categoryMap = useMemo(() => {
    const map = new Map<string, CustomCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const defaultCategoryId = categories[0]?.id ?? 'other';

  const [amountInput, setAmountInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<string>(defaultCategoryId);
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);

  // Inline budget/rate editor
  const [isEditingConfig, setIsEditingConfig] = useState(false);
  const [totalBudgetDraft, setTotalBudgetDraft] = useState(
    String(budget.totalBudgetThb)
  );
  const [rateDraft, setRateDraft] = useState(String(budget.exchangeRate));

  // Edit expense modal
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editForm, setEditForm] = useState({
    title: '',
    amountJpy: '',
    category: defaultCategoryId,
  });

  // Single-pass accumulation across expenses
  const totals = useMemo(() => {
    const categoryTotals = new Map<string, number>();
    let spentJpy = 0;

    for (const exp of budget.expenses) {
      spentJpy += exp.amountJpy;
      const key = categoryMap.has(exp.category) ? exp.category : defaultCategoryId;
      categoryTotals.set(key, (categoryTotals.get(key) ?? 0) + exp.amountJpy);
    }

    const spentThb = spentJpy * budget.exchangeRate;
    const remainingThb = budget.totalBudgetThb - spentThb;
    const remainingJpy =
      budget.exchangeRate > 0 ? remainingThb / budget.exchangeRate : 0;
    const percentUsed =
      budget.totalBudgetThb > 0 ? (spentThb / budget.totalBudgetThb) * 100 : 0;

    const activeCategories = categories
      .filter((cat) => (categoryTotals.get(cat.id) ?? 0) > 0)
      .map((cat) => {
        const jpy = categoryTotals.get(cat.id) ?? 0;
        return {
          cat,
          jpy,
          thb: jpy * budget.exchangeRate,
        };
      });

    return {
      spentJpy,
      spentThb,
      remainingThb,
      remainingJpy,
      percentUsed,
      activeCategories,
    };
  }, [budget, categories, categoryMap, defaultCategoryId]);

  const liveJpy = Number.parseFloat(amountInput);
  const liveThb =
    Number.isFinite(liveJpy) && liveJpy > 0 ? liveJpy * budget.exchangeRate : 0;

  const progressBarColor =
    totals.percentUsed >= 95
      ? 'bg-red-500'
      : totals.percentUsed >= 75
      ? 'bg-amber-500'
      : 'bg-[#C83E2B] dark:bg-[#E05A47]';

  function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    const activeCatId = categoryMap.has(categoryInput) ? categoryInput : defaultCategoryId;
    const catObj = categoryMap.get(activeCatId);
    const fallbackLabel = catObj ? getCategoryLabel(catObj, lang) : activeCatId;
    const normalized = normalizeExpenseInput(amountInput, titleInput, fallbackLabel);
    if (!normalized) return;

    const newExpense: Expense = {
      id: createId('exp'),
      title: normalized.title,
      amountJpy: normalized.amountJpy,
      category: activeCatId,
      createdAt: new Date().toISOString(),
    };

    onChange({
      ...budget,
      expenses: [newExpense, ...budget.expenses],
    });
    setAmountInput('');
    setTitleInput('');
    onNotify(t.expenseAdded(formatJpy(newExpense.amountJpy)));
  }

  function handleSaveConfig() {
    const nextTotal = Number.parseFloat(totalBudgetDraft);
    const nextRate = Number.parseFloat(rateDraft);
    if (!Number.isFinite(nextTotal) || nextTotal < 0) return;
    if (!Number.isFinite(nextRate) || nextRate <= 0) return;

    onChange({
      ...budget,
      totalBudgetThb: nextTotal,
      exchangeRate: nextRate,
    });
    setIsEditingConfig(false);
    onNotify(t.budgetUpdated);
  }

  function openEditExpense(expense: Expense) {
    setEditingExpense(expense);
    setEditForm({
      title: expense.title,
      amountJpy: String(expense.amountJpy),
      category: categoryMap.has(expense.category) ? expense.category : defaultCategoryId,
    });
  }

  function handleSaveEditExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!editingExpense) return;
    const catObj = categoryMap.get(editForm.category);
    const fallbackLabel = catObj ? getCategoryLabel(catObj, lang) : editForm.category;
    const normalized = normalizeExpenseInput(
      editForm.amountJpy,
      editForm.title,
      fallbackLabel
    );
    if (!normalized) return;

    onChange({
      ...budget,
      expenses: budget.expenses.map((item) =>
        item.id === editingExpense.id
          ? {
              ...item,
              title: normalized.title,
              amountJpy: normalized.amountJpy,
              category: editForm.category,
            }
          : item
      ),
    });
    setEditingExpense(null);
    onNotify(t.expenseUpdated);
  }

  function handleDeleteExpense(expenseId: string) {
    onChange({
      ...budget,
      expenses: budget.expenses.filter((e) => e.id !== expenseId),
    });
    setEditingExpense(null);
    onNotify(t.expenseDeleted);
  }

  function handleClearAllExpenses() {
    if (budget.expenses.length === 0) return;
    if (!window.confirm(t.confirmClearExpenses)) return;
    onChange({
      ...budget,
      expenses: [],
    });
    onNotify(t.expensesCleared);
  }

  function handleAddCategory(newCat: CustomCategory) {
    onChangeWithCategories(budget, [...categories, newCat]);
    setCategoryInput(newCat.id);
  }

  function handleDeleteCategory(deletedId: string, fallbackId: string) {
    const nextCategories = categories.filter((c) => c.id !== deletedId);
    const nextBudget: BudgetState = {
      ...budget,
      expenses: budget.expenses.map((exp) =>
        exp.category === deletedId ? { ...exp, category: fallbackId } : exp
      ),
    };
    onChangeWithCategories(nextBudget, nextCategories);
    if (categoryInput === deletedId) setCategoryInput(fallbackId);
    if (editForm.category === deletedId) {
      setEditForm((f) => ({ ...f, category: fallbackId }));
    }
  }

  const ratePer100 = (budget.exchangeRate * 100).toFixed(2);

  return (
    <div className="space-y-4 pb-6">
      {/* Summary Hero Card */}
      <div className="rounded-2xl bg-white border border-[#E8E6E1] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:bg-[#181B22] dark:border-[#262A34]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500 dark:text-zinc-400">
              <Wallet className="w-3.5 h-3.5" />
              <span>{t.remainingBudget}</span>
            </div>
            <div
              className={`text-3xl font-bold tabular-nums tracking-tight mt-1 ${
                totals.remainingThb < 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-stone-900 dark:text-white'
              }`}
            >
              ฿{formatThb(totals.remainingThb)}
            </div>
            <div className="text-xs text-stone-500 dark:text-zinc-400 tabular-nums mt-0.5">
              ≈ ¥{formatJpy(totals.remainingJpy)} • {t.rateLabel(ratePer100)}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setTotalBudgetDraft(String(budget.totalBudgetThb));
              setRateDraft(String(budget.exchangeRate));
              setIsEditingConfig((v) => !v);
            }}
            className="shrink-0 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800"
          >
            {isEditingConfig ? t.cancel : t.editBudgetRate}
          </button>
        </div>

        {/* Inline Config Editor */}
        {isEditingConfig && (
          <div className="mt-3.5 pt-3.5 border-t border-[#E8E6E1] dark:border-[#262A34] space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-stone-500 dark:text-zinc-400 mb-1">
                  {t.totalBudgetThb}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={totalBudgetDraft}
                  onChange={(e) => setTotalBudgetDraft(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm tabular-nums text-stone-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-stone-500 dark:text-zinc-400 mb-1">
                  1 JPY = ? THB
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.001"
                  value={rateDraft}
                  onChange={(e) => setRateDraft(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm tabular-nums text-stone-900 dark:text-zinc-100"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleSaveConfig}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2B4570] dark:bg-[#6B91C9] py-2.5 text-xs font-semibold text-white dark:text-zinc-950"
            >
              <Check className="w-4 h-4" />
              {t.saveBudgetRate}
            </button>
          </div>
        )}

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="w-full h-2.5 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
              style={{ width: `${Math.min(100, Math.max(0, totals.percentUsed))}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-zinc-400 mt-1.5 tabular-nums">
            <span>
              {t.spentPrefix} ฿{formatThb(totals.spentThb)} (¥{formatJpy(totals.spentJpy)})
            </span>
            <span>
              {t.ofTotal} ฿{formatThb(budget.totalBudgetThb)}
            </span>
          </div>
        </div>
      </div>

      {/* Quick Add Expense Form */}
      <form
        onSubmit={handleAddExpense}
        className="rounded-2xl bg-white border border-[#E8E6E1] p-4 space-y-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:bg-[#181B22] dark:border-[#262A34]"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            {t.addExpenseTitle}
          </h3>
          {liveThb > 0 && (
            <span className="text-xs font-semibold tabular-nums text-[#C83E2B] dark:text-[#E05A47]">
              ≈ ฿{formatThb(liveThb)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-stone-400 dark:text-zinc-500">
              ¥
            </span>
            <input
              type="number"
              inputMode="decimal"
              required
              min="1"
              step="any"
              placeholder="1500"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 pl-7 pr-3 text-base sm:text-sm font-semibold tabular-nums text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
            />
          </div>

          <input
            type="text"
            placeholder={t.expensePlaceholder}
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {categories.map((cat) => {
            const active = categoryInput === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryInput(cat.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-[#C83E2B] text-white border-[#C83E2B] dark:bg-[#E05A47] dark:border-[#E05A47]'
                    : 'bg-stone-50 text-stone-600 border-[#E8E6E1] dark:bg-zinc-900 dark:text-zinc-400 dark:border-[#262A34]'
                }`}
              >
                {getCategoryLabel(cat, lang)}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setIsCatModalOpen(true)}
            className="shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium border border-dashed border-stone-300 text-stone-500 hover:border-[#2B4570] hover:text-[#2B4570] dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-[#9BB9E6] dark:hover:text-[#9BB9E6]"
          >
            <Tag className="w-3 h-3" />
            {t.manageShort}
          </button>
        </div>

        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C83E2B] dark:bg-[#E05A47] py-2.5 text-sm font-semibold text-white active:scale-[0.99] transition-transform"
        >
          <Plus className="w-4 h-4" />
          {t.saveExpense}
        </button>
      </form>

      {/* Category Breakdown */}
      {totals.spentJpy > 0 && (
        <div className="rounded-2xl bg-white border border-[#E8E6E1] p-4 dark:bg-[#181B22] dark:border-[#262A34]">
          <h3 className="text-xs font-semibold text-stone-500 dark:text-zinc-400 mb-3">
            {t.categoryBreakdown}
          </h3>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-zinc-800 gap-0.5">
            {totals.activeCategories.map((item) => (
              <div
                key={item.cat.id}
                className={getCategoryStyle(item.cat.color).barColor}
                style={{ width: `${(item.jpy / totals.spentJpy) * 100}%` }}
              />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 mt-3">
            {totals.activeCategories.map((item) => (
              <div
                key={item.cat.id}
                className="flex items-center justify-between text-xs bg-stone-50 dark:bg-zinc-900/60 rounded-xl px-2.5 py-1.5"
              >
                <span className="flex items-center gap-1.5 text-stone-600 dark:text-zinc-300 min-w-0">
                  <span
                    className={`w-2 h-2 shrink-0 rounded-full ${getCategoryStyle(item.cat.color).barColor}`}
                  />
                  <span className="truncate">{getCategoryLabel(item.cat, lang)}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-stone-800 dark:text-zinc-100 ml-1">
                  ฿{formatThb(item.thb)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Expense List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-semibold text-stone-500 dark:text-zinc-400">
            {t.recentExpenses(budget.expenses.length)}
          </h3>
          {budget.expenses.length > 0 && (
            <button
              type="button"
              onClick={handleClearAllExpenses}
              className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
            >
              {t.clearAllExpenses}
            </button>
          )}
        </div>
        {budget.expenses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 dark:border-zinc-700 p-6 text-center text-sm text-stone-500 dark:text-zinc-400">
            {t.noExpenses}
          </div>
        ) : (
          budget.expenses.map((expense) => {
            const catObj = categoryMap.get(expense.category) ?? categories[0];
            const catStyle = getCategoryStyle(catObj?.color ?? 'slate');
            const catLabel = catObj ? getCategoryLabel(catObj, lang) : expense.category;
            const thb = expense.amountJpy * budget.exchangeRate;
            return (
              <div
                key={expense.id}
                onClick={() => openEditExpense(expense)}
                className="rounded-2xl bg-white border border-[#E8E6E1] px-4 py-3 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-all dark:bg-[#181B22] dark:border-[#262A34]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full ${catStyle.badgeClass}`}
                    >
                      {catLabel}
                    </span>
                    <span className="text-sm font-medium text-stone-900 dark:text-zinc-100 truncate">
                      {expense.title}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="text-right tabular-nums">
                    <div className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                      ¥{formatJpy(expense.amountJpy)}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-zinc-400">
                      ฿{formatThb(thb)}
                    </div>
                  </div>
                  <Edit2 className="w-3.5 h-3.5 text-stone-300 dark:text-zinc-600" />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Edit Expense Bottom Sheet */}
      <BottomSheet
        isOpen={Boolean(editingExpense)}
        onClose={() => setEditingExpense(null)}
        title={t.editExpenseTitle}
      >
        {editingExpense && (
          <form onSubmit={handleSaveEditExpense} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                {t.amountJpyLabel}
              </label>
              <input
                type="number"
                inputMode="decimal"
                required
                min="1"
                value={editForm.amountJpy}
                onChange={(e) =>
                  setEditForm((f) => ({ ...f, amountJpy: e.target.value }))
                }
                className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm font-semibold tabular-nums text-stone-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                {t.expenseTitleLabel}
              </label>
              <input
                type="text"
                value={editForm.title}
                onChange={(e) =>
                  setEditForm((f) => ({ ...f, title: e.target.value }))
                }
                className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm text-stone-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                {t.categoryLabel}
              </label>
              <div className="relative">
                <select
                  value={editForm.category}
                  onChange={(e) =>
                    setEditForm((f) => ({
                      ...f,
                      category: e.target.value,
                    }))
                  }
                  className="w-full h-11 appearance-none rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 pl-3 pr-8 text-base sm:text-sm text-stone-900 dark:text-zinc-100"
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

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleDeleteExpense(editingExpense.id)}
                className="inline-flex items-center justify-center rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
                aria-label={t.delete}
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#C83E2B] dark:bg-[#E05A47] py-3 text-sm font-semibold text-white"
              >
                {t.saveChanges}
              </button>
            </div>
          </form>
        )}
      </BottomSheet>

      {/* Budget Category Manager Modal */}
      <CategoryManagerModal
        isOpen={isCatModalOpen}
        onClose={() => setIsCatModalOpen(false)}
        title={t.categoryManagerBudget}
        lang={lang}
        categories={categories}
        onAdd={handleAddCategory}
        onDelete={handleDeleteCategory}
        onNotify={onNotify}
      />
    </div>
  );
}
