'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AlertTriangle, SendHorizontal, Sparkles, X } from 'lucide-react';
import { useWallet } from '@/context/WalletContext';
import {
  CHAT_TYPE_LABEL,
  chatResultToTransactionInput,
  parseChatInput,
  type ChatTxType,
} from '@/lib/chatParser';
import { formatDateID, formatIDR, toISODate } from '@/lib/finance';

const PLACEHOLDERS = [
  'Ketik cepat: pentol 10rb tunai / tf 500rb krom ke bibit...',
  'Coba: kopi 25rb gopay / topup gopay 100k dari jago...',
  'Coba: tarik tunai 200rb jago / gaji 8jt jago...',
  'Coba: nabung 1jt bibit wedding / parkir 5rb kemarin...',
];

const TYPE_STYLE: Record<ChatTxType, { color: string; bg: string }> = {
  expense: { color: 'var(--mw-expense)', bg: 'var(--mw-expense-soft)' },
  income: { color: 'var(--mw-income)', bg: 'var(--mw-income-soft)' },
  saving: { color: 'var(--mw-saving)', bg: 'var(--mw-saving-soft)' },
  saving_withdrawal: { color: 'var(--mw-warn)', bg: 'var(--mw-warn-soft)' },
  transfer: { color: 'var(--mw-transfer)', bg: 'var(--mw-transfer-soft)' },
};

export function FloatingChatBar({ mobileMenuOpen = false }: { mobileMenuOpen?: boolean }) {
  const pathname = usePathname();
  const {
    dataset,
    viewMode,
    nowDate,
    visibleWalletBalances,
    quickInputOpen,
    receiptScannerOpen,
    addTransaction,
  } = useWallet();

  const [text, setText] = useState('');
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const hidden =
    quickInputOpen || receiptScannerOpen || mobileMenuOpen || pathname.startsWith('/advisor');

  useEffect(() => {
    if (hidden || text.length > 0) return;
    const timer = setInterval(() => {
      setPlaceholderIdx((prev) => (prev + 1) % PLACEHOLDERS.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [hidden, text.length]);

  const visibleWallets = useMemo(
    () => visibleWalletBalances.map((b) => b.wallet),
    [visibleWalletBalances]
  );

  const today = useMemo(() => toISODate(nowDate), [nowDate]);
  const privacy = dataset.profile.privacyMode;

  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    return parseChatInput(text, {
      wallets: visibleWallets,
      categories: dataset.categories,
      subcategories: dataset.subcategories,
      goals: dataset.goals,
      today,
    });
  }, [dataset.categories, dataset.goals, dataset.subcategories, text, today, visibleWallets]);

  if (hidden) return null;

  const forceMobile = viewMode === 'mobile';
  const forceDesktop = viewMode === 'desktop';

  const walletName = (id: string | null) =>
    visibleWallets.find((w) => w.id === id)?.name ?? '—';
  const subName = (id: string | null) =>
    dataset.subcategories.find((s) => s.id === id)?.name ?? null;
  const goalName = (id: string | null) =>
    dataset.goals.find((g) => g.id === id)?.name ?? null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed || !parsed.valid) return;
    const txInput = chatResultToTransactionInput(parsed);
    const label = CHAT_TYPE_LABEL[parsed.type];
    addTransaction(txInput, {
      toastText: `Tercatat! ${label} ${formatIDR(parsed.amount, privacy)}`,
      toastDurationMs: 4000,
      includeEditAction: true,
    });
    setText('');
  };

  const positionClass = forceMobile
    ? 'fixed left-1/2 -translate-x-1/2 w-full max-w-[480px] px-3 bottom-[calc(5.15rem+env(safe-area-inset-bottom))] z-30 pointer-events-none'
    : forceDesktop
      ? 'fixed bottom-4 left-60 xl:left-64 right-0 px-6 z-30 flex justify-center pointer-events-none'
      : 'fixed inset-x-0 bottom-[calc(5.15rem+env(safe-area-inset-bottom))] px-3 md:bottom-4 md:left-20 xl:left-64 md:px-6 z-30 flex justify-center pointer-events-none';

  const isTransferLike =
    parsed &&
    (parsed.type === 'transfer' ||
      parsed.type === 'saving' ||
      parsed.type === 'saving_withdrawal');

  const previewStyle = parsed ? TYPE_STYLE[parsed.type] : null;
  const previewSub = parsed ? subName(parsed.subcategoryId) : null;
  const previewGoal = parsed ? goalName(parsed.goalId) : null;

  return (
    <div className={positionClass}>
      <div className="w-full max-w-[640px] flex flex-col items-stretch gap-1.5 pointer-events-auto">
        {/* LIVE PREVIEW CHIP */}
        {parsed && previewStyle && (
          <div className="flex flex-wrap items-center gap-1.5 px-1 animate-sheet-up">
            <div
              className="max-w-full inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 px-3 py-1 rounded-2xl border bg-[var(--mw-surface)]/95 backdrop-blur-md shadow-md text-[11px] leading-snug"
              style={{
                borderColor: parsed.valid ? 'var(--mw-border)' : 'var(--mw-warn)',
              }}
            >
              <span
                className="font-bold px-1.5 py-0.5 rounded-full text-[10px] shrink-0"
                style={{ background: previewStyle.bg, color: previewStyle.color }}
              >
                {CHAT_TYPE_LABEL[parsed.type]}
              </span>

              {previewSub && parsed.type !== 'transfer' && (
                <>
                  <span className="text-[var(--mw-text-dim)]">•</span>
                  <span className="font-medium text-[var(--mw-text)] truncate max-w-[140px]">
                    {previewSub}
                  </span>
                </>
              )}

              <span className="text-[var(--mw-text-dim)]">•</span>
              <span className="font-bold tab-num text-[var(--mw-text)]">
                {parsed.amount > 0 ? formatIDR(parsed.amount, privacy) : 'Rp—'}
              </span>

              <span className="text-[var(--mw-text-dim)]">•</span>
              {isTransferLike ? (
                <span className="text-[var(--mw-text-muted)] font-medium">
                  {walletName(parsed.walletId)} ➔ {walletName(parsed.toWalletId)}
                </span>
              ) : (
                <span className="text-[var(--mw-text-muted)] font-medium">
                  {walletName(parsed.walletId)}
                </span>
              )}

              {previewGoal && (
                <span className="text-[10px] font-semibold text-[var(--mw-saving)]">
                  · Goal: {previewGoal}
                </span>
              )}

              {parsed.fee > 0 && isTransferLike && (
                <span className="text-[10px] font-semibold tab-num text-[var(--mw-warn)]">
                  + Adm {formatIDR(parsed.fee, privacy)}
                </span>
              )}

              {parsed.date !== today && (
                <span className="text-[10px] font-medium text-[var(--mw-text-dim)]">
                  • {formatDateID(parsed.date, today)}
                </span>
              )}

              {parsed.note && (
                <span className="text-[10px] text-[var(--mw-text-dim)] truncate max-w-[120px]">
                  “{parsed.note}”
                </span>
              )}

              {!parsed.valid && parsed.warnings[0] && (
                <span
                  className="inline-flex items-center gap-1 font-semibold text-[10px]"
                  style={{ color: 'var(--mw-warn)' }}
                >
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  {parsed.warnings[0]}
                </span>
              )}
            </div>
          </div>
        )}

        {/* FLOATING PILL CHAT BAR */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 pl-3.5 pr-1.5 py-1.5 rounded-full bg-[var(--mw-surface)]/95 backdrop-blur-md border border-[var(--mw-border)] shadow-xl transition focus-within:border-[var(--mw-primary)] focus-within:ring-2 focus-within:ring-[var(--mw-primary)]/20"
        >
          <Sparkles className="w-4 h-4 shrink-0 text-[var(--mw-primary)]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            enterKeyHint="send"
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={PLACEHOLDERS[placeholderIdx]}
            aria-label="Catat transaksi cepat dengan ketikan natural"
            className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-[var(--mw-text)] placeholder:text-[var(--mw-text-dim)] focus:outline-none py-1"
          />
          {text && (
            <button
              type="button"
              onClick={() => {
                setText('');
                inputRef.current?.focus();
              }}
              aria-label="Bersihkan ketikan"
              className="p-1.5 rounded-full text-[var(--mw-text-dim)] hover:text-[var(--mw-text)] hover:bg-[var(--mw-surface-2)] transition cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="submit"
            disabled={!parsed?.valid}
            aria-label="Kirim dan catat transaksi"
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition active:scale-95"
            style={
              parsed?.valid
                ? {
                    background: 'linear-gradient(135deg, #0d9488 0%, #059669 100%)',
                    color: '#ffffff',
                    cursor: 'pointer',
                  }
                : {
                    background: 'var(--mw-surface-2)',
                    color: 'var(--mw-text-dim)',
                    cursor: 'not-allowed',
                  }
            }
          >
            <SendHorizontal className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
