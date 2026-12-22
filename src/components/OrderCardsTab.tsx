import { useState } from 'react';
import {
  Edit2,
  Maximize2,
  Pin,
  Plus,
  RotateCw,
  SunMoon,
  Trash2,
  X,
} from 'lucide-react';
import type { OrderCard } from '../types';

interface OrderCardsTabProps {
  cards: OrderCard[];
  onChange: (next: OrderCard[]) => void;
  onNotify: (message: string) => void;
}

function createId() {
  return `oc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function OrderCardsTab({
  cards,
  onChange,
  onNotify,
}: OrderCardsTabProps) {
  const [activeCard, setActiveCard] = useState<OrderCard | null>(null);
  const [overlayDark, setOverlayDark] = useState(false);
  const [overlayRotated, setOverlayRotated] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<OrderCard | null>(null);
  const [form, setForm] = useState({
    thaiTitle: '',
    thaiHint: '',
    japaneseText: '',
    japaneseSubtext: '',
    romaji: '',
    emoji: '🗣️',
    pinned: false,
  });

  const pinnedCards = cards.filter((c) => c.pinned);
  const otherCards = cards.filter((c) => !c.pinned);

  function openFullscreen(card: OrderCard) {
    setActiveCard(card);
    setOverlayRotated(false);
  }

  function openAdd() {
    setEditingCard(null);
    setForm({
      thaiTitle: '',
      thaiHint: '',
      japaneseText: '',
      japaneseSubtext: '',
      romaji: '',
      emoji: '🗣️',
      pinned: false,
    });
    setIsModalOpen(true);
  }

  function openEdit(card: OrderCard, e: React.MouseEvent) {
    e.stopPropagation();
    setEditingCard(card);
    setForm({
      thaiTitle: card.thaiTitle,
      thaiHint: card.thaiHint ?? '',
      japaneseText: card.japaneseText,
      japaneseSubtext: card.japaneseSubtext ?? '',
      romaji: card.romaji ?? '',
      emoji: card.emoji ?? '🗣️',
      pinned: Boolean(card.pinned),
    });
    setIsModalOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.thaiTitle.trim() || !form.japaneseText.trim()) return;

    const payload: OrderCard = {
      id: editingCard ? editingCard.id : createId(),
      thaiTitle: form.thaiTitle.trim(),
      thaiHint: form.thaiHint.trim() || undefined,
      japaneseText: form.japaneseText.trim(),
      japaneseSubtext: form.japaneseSubtext.trim() || undefined,
      romaji: form.romaji.trim() || undefined,
      emoji: form.emoji.trim() || '🗣️',
      pinned: form.pinned,
    };

    const next = editingCard
      ? cards.map((c) => (c.id === editingCard.id ? payload : c))
      : [...cards, payload];

    onChange(next);
    setIsModalOpen(false);
    onNotify(editingCard ? 'อัปเดตการ์ดแล้ว' : 'เพิ่มการ์ดใหม่แล้ว');
  }

  function handleDelete(cardId: string) {
    if (!window.confirm('ต้องการลบการ์ดนี้ใช่ไหม?')) return;
    onChange(cards.filter((c) => c.id !== cardId));
    setIsModalOpen(false);
    onNotify('ลบการ์ดแล้ว');
  }

  return (
    <div className="space-y-5 pb-6">
      {/* Intro & Add Button */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-stone-900 dark:text-zinc-100">
            การ์ดยื่นให้ร้านดู
          </h2>
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            แตะที่การ์ดเพื่อขยายตัวหนังสือภาษาญี่ปุ่นเต็มจอ
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#C83E2B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#B03423] active:scale-[0.98] transition-all dark:bg-[#E05A47]"
        >
          <Plus className="w-3.5 h-3.5" />
          เพิ่มการ์ด
        </button>
      </div>

      {/* Pinned Primary Cards */}
      {pinnedCards.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C83E2B] dark:text-[#E05A47]">
            <Pin className="w-3.5 h-3.5" />
            <span>การ์ดหลักที่ใช้บ่อย</span>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {pinnedCards.map((card) => (
              <div
                key={card.id}
                role="button"
                tabIndex={0}
                onClick={() => openFullscreen(card)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') openFullscreen(card);
                }}
                className="group relative rounded-2xl bg-white border-2 border-[#C83E2B]/25 hover:border-[#C83E2B]/60 p-4 shadow-sm active:scale-[0.99] transition-all cursor-pointer dark:bg-[#181B22] dark:border-[#E05A47]/35 dark:hover:border-[#E05A47]/70"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-2xl leading-none shrink-0">
                      {card.emoji || '🗣️'}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-bold text-stone-900 dark:text-zinc-100 leading-snug">
                        {card.thaiTitle}
                      </h3>
                      {card.thaiHint && (
                        <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                          {card.thaiHint}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => openEdit(card, e)}
                      className="p-2 rounded-xl text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                      aria-label="แก้ไขการ์ด"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 rounded-xl bg-[#FAF8F5] dark:bg-zinc-900/80 border border-[#E8E6E1] dark:border-[#262A34] px-3.5 py-3">
                  <p className="text-lg font-bold tracking-wide text-stone-900 dark:text-white leading-relaxed">
                    {card.japaneseText}
                  </p>
                  {card.japaneseSubtext && (
                    <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1">
                      {card.japaneseSubtext}
                    </p>
                  )}
                </div>

                <div className="mt-2.5 flex items-center justify-end gap-1.5 text-xs font-medium text-[#C83E2B] dark:text-[#E05A47]">
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>แตะเพื่อแสดงเต็มจอ</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Secondary / Quick Presets */}
      <section className="space-y-3">
        <h3 className="text-xs font-semibold text-stone-500 dark:text-zinc-400">
          คำสั่งใช้บ่อยอื่นๆ ({otherCards.length})
        </h3>
        <div className="grid grid-cols-1 gap-2.5">
          {otherCards.map((card) => (
            <div
              key={card.id}
              role="button"
              tabIndex={0}
              onClick={() => openFullscreen(card)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') openFullscreen(card);
              }}
              className="rounded-2xl bg-white border border-[#E8E6E1] p-3.5 flex items-center justify-between gap-3 active:scale-[0.99] transition-all cursor-pointer dark:bg-[#181B22] dark:border-[#262A34]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-xl leading-none shrink-0">
                  {card.emoji || '🗣️'}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
                    {card.thaiTitle}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-zinc-400 truncate mt-0.5">
                    {card.japaneseText}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={(e) => openEdit(card, e)}
                  className="p-2 rounded-xl text-stone-400 hover:bg-stone-100 dark:hover:bg-zinc-800"
                  aria-label="แก้ไขการ์ด"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <div className="p-1.5 text-stone-400 dark:text-zinc-500">
                  <Maximize2 className="w-4 h-4" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Full-Screen Show Overlay */}
      {activeCard && (
        <div
          className={`fixed inset-0 z-50 flex flex-col justify-between p-6 pt-safe pb-safe transition-colors animate-fade-in ${
            overlayDark
              ? 'bg-[#0A0B0E] text-white'
              : 'bg-[#FFFFFF] text-[#141414]'
          }`}
        >
          {/* Top Controls */}
          <div className="flex items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOverlayDark((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold border transition-colors ${
                  overlayDark
                    ? 'border-zinc-700 bg-zinc-900 text-zinc-200'
                    : 'border-stone-200 bg-stone-100 text-stone-700'
                }`}
              >
                <SunMoon className="w-4 h-4" />
                {overlayDark ? 'พื้นขาว' : 'พื้นดำ'}
              </button>

              <button
                type="button"
                onClick={() => setOverlayRotated((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold border transition-colors ${
                  overlayDark
                    ? 'border-zinc-700 bg-zinc-900 text-zinc-200'
                    : 'border-stone-200 bg-stone-100 text-stone-700'
                }`}
              >
                <RotateCw className="w-4 h-4" />
                หมุนจอ
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveCard(null)}
              className={`inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                overlayDark
                  ? 'bg-zinc-800 text-white hover:bg-zinc-700'
                  : 'bg-stone-900 text-white hover:bg-stone-800'
              }`}
            >
              <X className="w-4 h-4" />
              ปิด
            </button>
          </div>

          {/* Center Japanese Display */}
          <div className="flex-1 flex items-center justify-center overflow-hidden my-4">
            <div
              className={`text-center transition-transform duration-300 ${
                overlayRotated
                  ? 'rotate-90 w-[72vh] max-w-none'
                  : 'w-full max-w-md'
              }`}
            >
              <div className="text-4xl mb-4">{activeCard.emoji || '🗣️'}</div>
              <p
                className="font-bold tracking-wide leading-[1.32] break-words"
                style={{ fontSize: 'clamp(2.1rem, 8.8vw, 3.6rem)' }}
              >
                {activeCard.japaneseText}
              </p>

              {activeCard.japaneseSubtext && (
                <p
                  className={`mt-5 text-xl sm:text-2xl font-medium leading-relaxed ${
                    overlayDark ? 'text-zinc-300' : 'text-stone-600'
                  }`}
                >
                  {activeCard.japaneseSubtext}
                </p>
              )}

              {activeCard.romaji && (
                <p
                  className={`mt-4 text-sm tracking-wide ${
                    overlayDark ? 'text-zinc-500' : 'text-stone-400'
                  }`}
                >
                  {activeCard.romaji}
                </p>
              )}
            </div>
          </div>

          {/* Bottom Thai Label */}
          <div
            className={`text-center pb-3 pt-3 border-t ${
              overlayDark ? 'border-zinc-800' : 'border-stone-200'
            }`}
          >
            <div className="text-sm font-semibold">{activeCard.thaiTitle}</div>
            {activeCard.thaiHint && (
              <div
                className={`text-xs mt-0.5 ${
                  overlayDark ? 'text-zinc-400' : 'text-stone-500'
                }`}
              >
                {activeCard.thaiHint}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] animate-fade-in"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-[#181B22] border-t border-[#E8E6E1] dark:border-[#262A34] p-5 pb-8 max-h-[90dvh] overflow-y-auto animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                {editingCard ? 'แก้ไข Order Card' : 'เพิ่ม Order Card ใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 -mr-2 rounded-full text-stone-400 hover:bg-stone-100 dark:hover:bg-zinc-800"
                aria-label="ปิด"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                    ไอคอน
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={form.emoji}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, emoji: e.target.value }))
                    }
                    className="w-full text-center rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-2 py-2.5 text-lg"
                  />
                </div>
                <div className="col-span-3">
                  <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                    ชื่อการ์ด (ภาษาไทย) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น ไม่ใส่ไข่"
                    value={form.thaiTitle}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, thaiTitle: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm text-stone-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                  ข้อความภาษาญี่ปุ่น (ตัวใหญ่) *
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="เช่น 卵抜きでお願いします"
                  value={form.japaneseText}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, japaneseText: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-base font-medium text-stone-900 dark:text-zinc-100 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                  ข้อความเสริมภาษาญี่ปุ่น (ถ้ามี)
                </label>
                <input
                  type="text"
                  placeholder="เช่น アレルギーがあります"
                  value={form.japaneseSubtext}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, japaneseSubtext: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm text-stone-900 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                  คำอ่าน Romaji (ถ้ามี)
                </label>
                <input
                  type="text"
                  placeholder="Tamago nuki de onegai shimasu"
                  value={form.romaji}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, romaji: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm text-stone-900 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                  คำอธิบายสั้น (ภาษาไทย)
                </label>
                <input
                  type="text"
                  placeholder="ใช้เวลาสั่งอาหารที่ไม่ต้องการไข่"
                  value={form.thaiHint}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, thaiHint: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E8E6E1] dark:border-[#262A34] bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-sm text-stone-900 dark:text-zinc-100"
                />
              </div>

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.pinned}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, pinned: e.target.checked }))
                  }
                  className="w-4 h-4 rounded accent-[#C83E2B]"
                />
                <span className="text-xs font-medium text-stone-700 dark:text-zinc-300">
                  ปักหมุดไว้ด้านบน (การ์ดหลัก)
                </span>
              </label>

              <div className="flex items-center gap-2 pt-2">
                {editingCard && (
                  <button
                    type="button"
                    onClick={() => handleDelete(editingCard.id)}
                    className="inline-flex items-center justify-center rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
                    aria-label="ลบการ์ด"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#C83E2B] dark:bg-[#E05A47] py-3 text-sm font-semibold text-white"
                >
                  {editingCard ? 'บันทึกการแก้ไข' : 'เพิ่มการ์ด'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
