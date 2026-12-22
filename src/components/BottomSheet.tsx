import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export function BottomSheet({ isOpen, onClose, title, children }: BottomSheetProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-[#181B22] border-t border-[#E8E6E1] dark:border-[#262A34] px-5 pt-2.5 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] max-h-[90dvh] overflow-y-auto overscroll-contain animate-slide-up shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* iOS Drag Handle */}
        <div className="flex justify-center pb-2.5">
          <div className="w-10 h-1 rounded-full bg-stone-300/90 dark:bg-zinc-600/80" />
        </div>

        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 rounded-full text-stone-400 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
