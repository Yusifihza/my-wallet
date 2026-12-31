'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AlertTriangle, MessageSquarePlus, SendHorizontal, X } from 'lucide-react';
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

// WCAG AA >= 5.1:1 badge pairs on the deep teal preview chip
const TYPE_STYLE: Record<ChatTxType, { color: string; bg: string }> = {
  expense: { color: '#ffffff', bg: '#c63e22' },
  income: { color: '#0e5b57', bg: '#ffffff' },
  saving: { color: '#ffffff', bg: '#186fa3' },
  saving_withdrawal: { color: '#0f2b2a', bg: '#ffd23f' },
  transfer: { color: '#ffffff', bg: '#334155' },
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
    visibleWallets.find((w) => w.id === id)?.name ?? '-';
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
    ? 'fixed left-1/2 -translate-x-1/2 w-full max-w-[480px] px-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 pointer-events-none'
    : forceDesktop
      ? 'fixed bottom-4 left-60 xl:left-64 right-0 px-6 z-30 flex justify-center pointer-events-none'
      : 'fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] px-3 md:bottom-4 md:left-20 xl:left-64 md:px-6 z-30 flex justify-center pointer-events-none';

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
        {parsed && previewStyle && (
          <div className="flex flex-wrap items-center gap-1.5 px-1 animate-sheet-up">
            <div
              className="max-w-full inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 px-3 py-1.5 rounded-2xl border-[1.5px] text-[11px] leading-snug"
              style={{
                background: 'var(--mw-chat-chip-bg)',
                borderColor: parsed.valid ? 'var(--mw-chat-border)' : 'var(--mw-chat-warn)',
                boxShadow: 'var(--mw-chat-shadow)',
              }}
            >
              <span
                className="font-bold px-2 py-0.5 rounded-full text-[10px] shrink-0"
                style={{ background: previewStyle.bg, color: previewStyle.color }}
              >
                {CHAT_TYPE_LABEL[parsed.type]}
              </span>

              {previewSub && parsed.type !== 'transfer' && (
                <>
                  <span className="text-[var(--mw-chat-placeholder)]" aria-hidden="true">•</span>
                  <span className="font-semibold text-[var(--mw-chat-text)] truncate max-w-[140px]">
                    {previewSub}
                  </span>
                </>
              )}

              <span className="text-[var(--mw-chat-placeholder)]" aria-hidden="true">•</span>
              <span className="font-bold tab-num text-[var(--mw-chat-text)]">
                {parsed.amount > 0 ? formatIDR(parsed.amount, privacy) : 'Rp0'}
              </span>

              <span className="text-[var(--mw-chat-placeholder)]" aria-hidden="true">•</span>
              {isTransferLike ? (
                <span className="text-[var(--mw-chat-text)] font-medium">
                  {walletName(parsed.walletId)} ke {walletName(parsed.toWalletId)}
                </span>
              ) : (
                <span className="text-[var(--mw-chat-text)] font-medium">
                  {walletName(parsed.walletId)}
                </span>
              )}

              {previewGoal && (
                <span
                  className="text-[10px] font-semibold"
                  style={{ color: 'var(--mw-chat-saving)' }}
                >
                  · Goal: {previewGoal}
                </span>
              )}

              {parsed.fee > 0 && isTransferLike && (
                <span
                  className="text-[10px] font-semibold tab-num"
                  style={{ color: 'var(--mw-chat-warn)' }}
                >
                  + Adm {formatIDR(parsed.fee, privacy)}
                </span>
              )}

              {parsed.date !== today && (
                <span className="text-[10px] font-medium text-[var(--mw-chat-placeholder)]">
                  · {formatDateID(parsed.date, today)}
                </span>
              )}

              {parsed.note && (
                <span className="text-[10px] text-[var(--mw-chat-placeholder)] truncate max-w-[120px]">
                  ({parsed.note})
                </span>
              )}

              {!parsed.valid && parsed.warnings[0] && (
                <span
                  className="inline-flex items-center gap-1 font-semibold text-[10px]"
                  style={{ color: 'var(--mw-chat-warn)' }}
                >
                  <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                  {parsed.warnings[0]}
                </span>
              )}
            </div>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 pl-3.5 pr-1.5 py-1.5 rounded-full border-[1.5px] border-[var(--mw-chat-border)] transition focus-within:ring-2 focus-within:ring-[#ffd23f]"
          style={{
            background: 'var(--mw-chat-bg)',
            boxShadow: 'var(--mw-chat-shadow)',
          }}
        >
          <MessageSquarePlus
            className="w-4 h-4 shrink-0"
            style={{ color: 'var(--mw-chat-icon)' }}
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            enterKeyHint="send"
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={PLACEHOLDERS[placeholderIdx]}
            aria-label="Catat transaksi cepat dengan ketikan natural"
            className="mw-chat-input flex-1 min-w-0 bg-transparent text-xs sm:text-sm font-medium text-[var(--mw-chat-text)] placeholder:text-[var(--mw-chat-placeholder)] focus:outline-none py-1.5 caret-[#ffd23f]"
          />
          {text && (
            <button
              type="button"
              onClick={() => {
                setText('');
                inputRef.current?.focus();
              }}
              aria-label="Bersihkan ketikan"
              className="w-11 h-11 -my-1 rounded-full flex items-center justify-center text-[var(--mw-chat-placeholder)] hover:text-[var(--mw-chat-text)] hover:bg-[var(--mw-chat-hover-bg)] transition shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="submit"
            disabled={!parsed?.valid}
            aria-label="Kirim dan catat transaksi"
            className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition active:translate-y-[1px]"
            style={
              parsed?.valid
                ? {
                    background: 'var(--mw-chat-btn-active-bg)',
                    color: 'var(--mw-chat-btn-active-fg)',
                    borderBottom: '2px solid var(--mw-accent-ledge)',
                  }
                : {
                    background: 'var(--mw-chat-btn-idle-bg)',
                    color: 'var(--mw-chat-btn-idle-fg)',
                  }
            }
          >
            <SendHorizontal className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
