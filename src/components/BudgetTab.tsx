import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Edit2,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import type { BudgetState, Expense, ExpenseCategory } from '../types';
import { createId } from '../utils/storage';
import { BottomSheet } from './BottomSheet';

interface BudgetTabProps {
  budget: BudgetState;
  onChange: (next: BudgetState) => void;
  onNotify: (message: string) => void;
}

const EXPENSE_CATEGORIES: Record<
  ExpenseCategory,
  { label: string; colorClass: string; barColor: string }
> = {
  food: {
    label: 'อาหาร',
    colorClass:
      'bg-amber-500/12 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
    barColor: 'bg-amber-500',
  },
  transport: {
    label: 'เดินทาง',
    colorClass:
      'bg-[#2B4570]/10 text-[#2B4570] dark:bg-[#6B91C9]/15 dark:text-[#9BB9E6]',
    barColor: 'bg-[#2B4570] dark:bg-[#6B91C9]',
  },
  shopping: {
    label: 'ช้อปปิ้ง',
    colorClass:
      'bg-violet-500/12 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300',
    barColor: 'bg-violet-500',
  },
  ticket: {
    label: 'ตั๋ว/ที่พัก',
    colorClass:
      'bg-[#C83E2B]/10 text-[#C83E2B] dark:bg-[#E05A47]/15 dark:text-[#F08879]',
    barColor: 'bg-[#C83E2B] dark:bg-[#E05A47]',
  },
  other: {
    label: 'อื่นๆ',
    colorClass:
      'bg-stone-500/12 text-stone-700 dark:bg-zinc-500/20 dark:text-zinc-300',
    barColor: 'bg-stone-400',
  },
};

const EXPENSE_CATEGORY_KEYS = Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[];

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
  category: ExpenseCategory
): { amountJpy: number; title: string } | null {
  const amount = Number.parseFloat(rawAmount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return {
    amountJpy: Math.round(amount),
    title: rawTitle.trim() || EXPENSE_CATEGORIES[category].label,
  };
}

export function BudgetTab({ budget, onChange, onNotify }: BudgetTabProps) {
  const [amountInput, setAmountInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<ExpenseCategory>('food');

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
    category: 'food' as ExpenseCategory,
  });

  // Single-pass accumulation across expenses
  const totals = useMemo(() => {
    const categoryTotals: Record<ExpenseCategory, number> = {
      food: 0,
      transport: 0,
      shopping: 0,
      ticket: 0,
      other: 0,
    };
    let spentJpy = 0;

    for (const exp of budget.expenses) {
      spentJpy += exp.amountJpy;
      if (exp.category in categoryTotals) {
        categoryTotals[exp.category] += exp.amountJpy;
      } else {
        categoryTotals.other += exp.amountJpy;
      }
    }

    const spentThb = spentJpy * budget.exchangeRate;
    const remainingThb = budget.totalBudgetThb - spentThb;
    const remainingJpy =
      budget.exchangeRate > 0 ? remainingThb / budget.exchangeRate : 0;
    const percentUsed =
      budget.totalBudgetThb > 0 ? (spentThb / budget.totalBudgetThb) * 100 : 0;

    const activeCategories = EXPENSE_CATEGORY_KEYS.filter(
      (cat) => categoryTotals[cat] > 0
    ).map((cat) => ({
      category: cat,
      jpy: categoryTotals[cat],
      thb: categoryTotals[cat] * budget.exchangeRate,
    }));

    return {
      spentJpy,
      spentThb,
      remainingThb,
      remainingJpy,
      percentUsed,
      activeCategories,
    };
  }, [budget]);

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
    const normalized = normalizeExpenseInput(amountInput, titleInput, categoryInput);
    if (!normalized) return;

    const newExpense: Expense = {
      id: createId('exp'),
      title: normalized.title,
      amountJpy: normalized.amountJpy,
      category: categoryInput,
      createdAt: new Date().toISOString(),
    };

    onChange({
      ...budget,
      expenses: [newExpense, ...budget.expenses],
    });
    setAmountInput('');
    setTitleInput('');
    onNotify(`บันทึก ¥${formatJpy(newExpense.amountJpy)} แล้ว`);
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
    onNotify('อัปเดตงบประมาณและเรตเงินเยนแล้ว');
  }

  function openEditExpense(expense: Expense) {
    setEditingExpense(expense);
    setEditForm({
      title: expense.title,
      amountJpy: String(expense.amountJpy),
      category: expense.category,
    });
  }

  function handleSaveEditExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!editingExpense) return;
    const normalized = normalizeExpenseInput(
      editForm.amountJpy,
      editForm.title,
      editForm.category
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
    onNotify('อัปเดตรายการแล้ว');
  }

  function handleDeleteExpense(expenseId: string) {
    onChange({
      ...budget,
      expenses: budget.expenses.filter((e) => e.id !== expenseId),
    });
    setEditingExpense(null);
    onNotify('ลบรายการแล้ว');
  }

  function handleClearAllExpenses() {
    if (budget.expenses.length === 0) return;
    if (!window.confirm('ต้องการล้างรายการค่าใช้จ่ายทั้งหมดใช่ไหม?')) return;
    onChange({
      ...budget,
      expenses: [],
    });
    onNotify('ล้างรายการค่าใช้จ่ายทั้งหมดแล้ว');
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
              <span>งบประมาณคงเหลือ</span>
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
              ≈ ¥{formatJpy(totals.remainingJpy)} • เรต 100 JPY = {ratePer100} THB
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
            {isEditingConfig ? 'ยกเลิก' : 'ตั้งงบ/เรต'}
          </button>
        </div>

        {/* Inline Config Editor */}
        {isEditingConfig && (
          <div className="mt-3.5 pt-3.5 border-t border-[#E8E6E1] dark:border-[#262A34] space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-stone-500 dark:text-zinc-400 mb-1">
                  งบรวม (THB)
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
              บันทึกงบประมาณและเรต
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
              ใช้ไป ฿{formatThb(totals.spentThb)} (¥{formatJpy(totals.spentJpy)})
            </span>
            <span>จาก ฿{formatThb(budget.totalBudgetThb)}</span>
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
            จดค่าใช้จ่าย (JPY)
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
            placeholder="รายการ (เช่น ราเมง)"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            className="w-full h-11 rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 text-base sm:text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/30"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {EXPENSE_CATEGORY_KEYS.map((cat) => {
            const active = categoryInput === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryInput(cat)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-[#C83E2B] text-white border-[#C83E2B] dark:bg-[#E05A47] dark:border-[#E05A47]'
                    : 'bg-stone-50 text-stone-600 border-[#E8E6E1] dark:bg-zinc-900 dark:text-zinc-400 dark:border-[#262A34]'
                }`}
              >
                {EXPENSE_CATEGORIES[cat].label}
              </button>
            );
          })}
        </div>

        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C83E2B] dark:bg-[#E05A47] py-2.5 text-sm font-semibold text-white active:scale-[0.99] transition-transform"
        >
          <Plus className="w-4 h-4" />
          บันทึกรายจ่าย
        </button>
      </form>

      {/* Category Breakdown */}
      {totals.spentJpy > 0 && (
        <div className="rounded-2xl bg-white border border-[#E8E6E1] p-4 dark:bg-[#181B22] dark:border-[#262A34]">
          <h3 className="text-xs font-semibold text-stone-500 dark:text-zinc-400 mb-3">
            สรุปแยกตามหมวดหมู่
          </h3>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-zinc-800 gap-0.5">
            {totals.activeCategories.map((c) => (
              <div
                key={c.category}
                className={EXPENSE_CATEGORIES[c.category].barColor}
                style={{ width: `${(c.jpy / totals.spentJpy) * 100}%` }}
              />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 mt-3">
            {totals.activeCategories.map((c) => (
              <div
                key={c.category}
                className="flex items-center justify-between text-xs bg-stone-50 dark:bg-zinc-900/60 rounded-xl px-2.5 py-1.5"
              >
                <span className="flex items-center gap-1.5 text-stone-600 dark:text-zinc-300">
                  <span
                    className={`w-2 h-2 rounded-full ${EXPENSE_CATEGORIES[c.category].barColor}`}
                  />
                  {EXPENSE_CATEGORIES[c.category].label}
                </span>
                <span className="font-semibold tabular-nums text-stone-800 dark:text-zinc-100">
                  ฿{formatThb(c.thb)}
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
            รายการล่าสุด ({budget.expenses.length})
          </h3>
          {budget.expenses.length > 0 && (
            <button
              type="button"
              onClick={handleClearAllExpenses}
              className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
            >
              ล้างรายการทั้งหมด
            </button>
          )}
        </div>
        {budget.expenses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 dark:border-zinc-700 p-6 text-center text-sm text-stone-500 dark:text-zinc-400">
            ยังไม่มีรายการค่าใช้จ่าย
          </div>
        ) : (
          budget.expenses.map((expense) => {
            const cat = EXPENSE_CATEGORIES[expense.category] ?? EXPENSE_CATEGORIES.other;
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
                      className={`shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full ${cat.colorClass}`}
                    >
                      {cat.label}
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
        title="แก้ไขรายการค่าใช้จ่าย"
      >
        {editingExpense && (
          <form onSubmit={handleSaveEditExpense} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                จำนวนเงิน (JPY)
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
                ชื่อรายการ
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
                หมวดหมู่
              </label>
              <div className="relative">
                <select
                  value={editForm.category}
                  onChange={(e) =>
                    setEditForm((f) => ({
                      ...f,
                      category: e.target.value as ExpenseCategory,
                    }))
                  }
                  className="w-full h-11 appearance-none rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 pl-3 pr-8 text-base sm:text-sm text-stone-900 dark:text-zinc-100"
                >
                  {EXPENSE_CATEGORY_KEYS.map((cat) => (
                    <option key={cat} value={cat}>
                      {EXPENSE_CATEGORIES[cat].label}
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
                aria-label="ลบรายการ"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#C83E2B] dark:bg-[#E05A47] py-3 text-sm font-semibold text-white"
              >
                บันทึกการแก้ไข
              </button>
            </div>
          </form>
        )}
      </BottomSheet>
    </div>
  );
}
