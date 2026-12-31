'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  FlaskConical,
  PiggyBank,
  Plus,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DynamicIcon } from '@/components/IconMap';
import { useWallet } from '@/context/WalletContext';
import { generateFinancialInsights } from '@/lib/advisor';
import {
  buildMonthlyTrend,
  calculateCategoryBudgets,
  calculateGoalProgress,
  formatDateID,
  formatIDR,
  formatIDRCompact,
} from '@/lib/finance';
import { todayISO } from '@/lib/seed';

// Curated 5-tone Flip7-aligned chart palette (Teal, Coral, Amber-Gold, Sky, Slate)
const CHART_PALETTE = ['#147a75', '#ef6c4a', '#d99b00', '#186fa3', '#5b7a82'];

export function DashboardView() {
  const {
    dataset,
    nowDate,
    periodLabel,
    periodTransactions,
    periodSummary,
    walletBalances,
    visibleWalletBalances,
    netWorth,
    openQuickInput,
    openReceiptScanner,
    loadThreeMonthDummyData,
  } = useWallet();

  const privacy = dataset.profile.privacyMode;
  const today = todayISO();

  const dismissStorageKey = `mw_hide_dummy_banner_v1:${dataset.profile.id}`;
  const [dummyBannerDismissed, setDummyBannerDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(`mw_hide_dummy_banner_v1:${dataset.profile.id}`) === 'true';
    } catch {
      return false;
    }
  });

  const handleDismissDummyBanner = () => {
    setDummyBannerDismissed(true);
    try {
      window.localStorage.setItem(dismissStorageKey, 'true');
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  };

  const [drillCatId, setDrillCatId] = useState<string | null>(null);

  const bibitSummary = useMemo(
    () => visibleWalletBalances.find((b) => b.wallet.group === 'investment') ?? null,
    [visibleWalletBalances]
  );

  const aiReport = useMemo(() => generateFinancialInsights(dataset, nowDate), [dataset, nowDate]);

  const monthlyTrend = useMemo(
    () => buildMonthlyTrend(dataset.transactions, 6, nowDate),
    [dataset.transactions, nowDate]
  );

  const expenseBudgets = useMemo(
    () =>
      calculateCategoryBudgets(
        dataset.categories,
        dataset.subcategories,
        periodTransactions,
        'expense'
      ),
    [dataset.categories, dataset.subcategories, periodTransactions]
  );

  const criticalBudgets = useMemo(() => {
    return [...expenseBudgets.items]
      .filter((i) => i.effectiveBudget !== null)
      .sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0))
      .slice(0, 4);
  }, [expenseBudgets.items]);

  const donutData = useMemo(() => {
    if (drillCatId) {
      const catItem = expenseBudgets.items.find((i) => i.category.id === drillCatId);
      if (!catItem) return [];
      return catItem.subStatuses
        .filter((s) => s.actual > 0)
        .sort((a, b) => b.actual - a.actual)
        .map((s, idx) => ({
          id: s.subcategory.id,
          name: s.subcategory.name,
          value: s.actual,
          color: CHART_PALETTE[idx % CHART_PALETTE.length],
        }));
    }

    return expenseBudgets.items
      .filter((i) => i.actual > 0)
      .sort((a, b) => b.actual - a.actual)
      .map((i, idx) => ({
        id: i.category.id,
        name: i.category.name,
        value: i.actual,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
      }));
  }, [drillCatId, expenseBudgets.items]);

  const donutTotal = useMemo(
    () => donutData.reduce((sum, item) => sum + item.value, 0),
    [donutData]
  );

  const drillCatName = drillCatId
    ? dataset.categories.find((c) => c.id === drillCatId)?.name ?? ''
    : '';

  const recentTx = useMemo(
    () =>
      [...dataset.transactions]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, 5),
    [dataset.transactions]
  );

  const subById = useMemo(
    () => new Map(dataset.subcategories.map((s) => [s.id, s])),
    [dataset.subcategories]
  );
  const catById = useMemo(
    () => new Map(dataset.categories.map((c) => [c.id, c])),
    [dataset.categories]
  );
  const walletById = useMemo(
    () => new Map(dataset.wallets.map((w) => [w.id, w])),
    [dataset.wallets]
  );

  const greeting = (() => {
    const h = nowDate.getHours();
    if (h < 11) return 'Selamat pagi';
    if (h < 15) return 'Selamat siang';
    if (h < 18) return 'Selamat sore';
    return 'Selamat malam';
  })();

  const savingsPctBar = Math.max(0, Math.min(100, Math.round(periodSummary.savingsRate)));

  return (
    <div className="space-y-7">
      {/* Greeting & Action Strip */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[var(--mw-text-muted)]">
            {greeting}, {dataset.profile.displayName}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--mw-text)] mt-0.5">
            Ringkasan {periodLabel}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openReceiptScanner}
            className="px-3.5 min-h-[44px] rounded-xl text-xs font-bold bg-[var(--mw-cream)] hover:bg-[var(--mw-surface-2)] border-[1.5px] border-[var(--mw-border)] text-[var(--mw-text)] inline-flex items-center gap-1.5 transition"
          >
            <Camera className="w-4 h-4 text-[var(--mw-primary)]" aria-hidden="true" />
            <span>Scan Struk</span>
          </button>
          <button
            type="button"
            onClick={() => openQuickInput({ mode: 'create', type: 'transfer' })}
            className="px-3.5 min-h-[44px] rounded-xl text-xs font-bold bg-[var(--mw-surface)] hover:bg-[var(--mw-surface-2)] border-[1.5px] border-[var(--mw-border)] text-[var(--mw-text)] inline-flex items-center gap-1.5 transition"
          >
            <ArrowLeftRight className="w-4 h-4 text-[var(--mw-primary)]" aria-hidden="true" />
            <span>Transfer</span>
          </button>
          <button
            type="button"
            onClick={() => openQuickInput({ mode: 'create', type: 'expense' })}
            className="hidden sm:inline-flex px-4 min-h-[44px] rounded-xl text-xs font-extrabold mw-btn-accent items-center gap-1.5"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Transaksi Baru</span>
          </button>
        </div>
      </div>

      {/* Dummy Data Starter OR Financial Advisor Summary Strip */}
      {dataset.transactions.length === 0 ? (
        !dummyBannerDismissed && (
          <div className="mw-well rounded-2xl p-4 pr-14 relative flex flex-wrap items-center justify-between gap-3 text-xs">
            <button
              type="button"
              onClick={handleDismissDummyBanner}
              aria-label="Tutup banner Muat Data Dummy"
              title="Tutup"
              className="absolute top-2.5 right-2.5 w-11 h-11 rounded-xl bg-[var(--mw-surface)] border border-[var(--mw-border)] text-[var(--mw-text-muted)] hover:text-[var(--mw-text)] flex items-center justify-center transition"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[var(--mw-primary-soft)] text-[var(--mw-primary)] border border-[var(--mw-border)] flex items-center justify-center shrink-0">
                <FlaskConical className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-[var(--mw-text)]">
                  Ingin lihat grafik MoM, Heatmap, Portofolio Bibit 5 Produk, dan AI Advisor langsung terisi?
                </div>
                <div className="text-[var(--mw-text-muted)] mt-0.5">
                  Coba muat Data Dummy 3 Bulan, lalu hapus kembali ke 0 dalam 1 klik kapan saja.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={loadThreeMonthDummyData}
              className="px-4 min-h-[44px] rounded-xl font-bold mw-btn-primary shrink-0"
            >
              Muat Data Dummy 3 Bulan
            </button>
          </div>
        )
      ) : (
        <Link
          href="/advisor"
          className="mw-well rounded-2xl p-3.5 flex items-center justify-between gap-3 hover:border-[var(--mw-primary)] transition text-xs"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[var(--mw-surface)] border border-[var(--mw-border)] text-[var(--mw-primary)] flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="font-bold text-[var(--mw-text)] truncate">
                AI Advisor · Skor {aiReport.score}/100 ({aiReport.scoreLabel})
              </div>
              <div className="text-[var(--mw-text-muted)] truncate">
                {aiReport.cards[0]?.title || aiReport.headline}
              </div>
            </div>
          </div>
          <span className="text-[var(--mw-primary)] font-bold shrink-0 inline-flex items-center gap-0.5">
            Tanya AI <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </span>
        </Link>
      )}

      {/* FOCAL BAND: Tactile Hero Net Worth + Asymmetric Cashflow & Savings Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 mw-hero-gradient rounded-3xl p-5 sm:p-6 text-white flex flex-col justify-between">
          <div className="space-y-2.5">
            <span className="inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold tracking-tight mw-ribbon-tag">
              Total Kekayaan Bersih
            </span>
            <div className="text-3xl sm:text-4xl font-extrabold tab-num tracking-tight">
              {formatIDR(netWorth.netWorth, privacy)}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-5 mt-5 border-t border-dashed border-white/30">
            <div>
              <div className="text-xs text-white/85 font-medium">Saldo Liquid</div>
              <div className="text-base font-extrabold tab-num mt-0.5">
                {formatIDR(netWorth.liquid, privacy)}
              </div>
            </div>
            <Link href="/wallets" className="group">
              <div className="text-xs text-white/85 font-medium flex items-center gap-1.5 flex-wrap">
                <span>Investasi (Bibit)</span>
                {bibitSummary && bibitSummary.unrealizedGainPct !== null && (
                  <span className="px-1.5 py-0.5 rounded-md bg-[#ffd23f] text-[#0f2b2a] text-[10px] font-extrabold tab-num">
                    {bibitSummary.unrealizedGain >= 0 ? '+' : ''}
                    {bibitSummary.unrealizedGainPct.toFixed(1).replace('.', ',')}%
                  </span>
                )}
              </div>
              <div className="text-base font-extrabold tab-num mt-0.5 group-hover:underline">
                {formatIDR(netWorth.investment, privacy)}
              </div>
            </Link>
          </div>
        </div>

        {/* Asymmetric Cashflow + Savings Deck (replaces 4 identical stat cards) */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          {/* Top Combined Strip: Net Cashflow + Savings Rate */}
          <div className="mw-card rounded-2xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-7 space-y-1">
              <div className="text-xs font-bold text-[var(--mw-text-muted)]">
                Arus Kas Bersih ({periodLabel})
              </div>
              <div
                className="text-2xl sm:text-3xl font-extrabold tab-num tracking-tight"
                style={{
                  color:
                    periodSummary.netCashflow >= 0 ? 'var(--mw-text)' : 'var(--mw-expense)',
                }}
              >
                {formatIDR(periodSummary.netCashflow, privacy)}
              </div>
              <div className="text-xs text-[var(--mw-text-dim)]">
                Selisih pemasukan dikurangi pengeluaran periode ini
              </div>
            </div>

            <div className="sm:col-span-5 p-3.5 rounded-xl bg-[var(--mw-surface-2)] border border-[var(--mw-border)] space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[var(--mw-text)]">
                  <PiggyBank className="w-4 h-4 text-[var(--mw-saving)]" aria-hidden="true" />
                  Tabungan Bersih
                </span>
                <span
                  className="font-extrabold tab-num"
                  style={{ color: 'var(--mw-saving)' }}
                >
                  {periodSummary.savingsRate}%
                </span>
              </div>
              <div
                className="text-base font-extrabold tab-num"
                style={{ color: 'var(--mw-saving)' }}
              >
                {formatIDR(periodSummary.savingNet, privacy)}
              </div>
              <div className="h-2 rounded-full bg-[var(--mw-surface)] border border-[var(--mw-border)] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${savingsPctBar}%`, background: 'var(--mw-saving)' }}
                />
              </div>
            </div>
          </div>

          {/* Bottom Split: Income vs Expense */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            <div className="mw-card rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--mw-text-muted)]">Pemasukan</div>
                <div
                  className="text-lg sm:text-xl font-extrabold tab-num mt-1"
                  style={{ color: 'var(--mw-income)' }}
                >
                  {formatIDR(periodSummary.income, privacy)}
                </div>
              </div>
              <span
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'var(--mw-income-soft)', color: 'var(--mw-income)' }}
                aria-hidden="true"
              >
                <ArrowDownLeft className="w-5 h-5" />
              </span>
            </div>

            <div className="mw-card rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--mw-text-muted)]">Pengeluaran</div>
                <div
                  className="text-lg sm:text-xl font-extrabold tab-num mt-1"
                  style={{ color: 'var(--mw-expense)' }}
                >
                  {formatIDR(periodSummary.expense, privacy)}
                </div>
              </div>
              <span
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'var(--mw-expense-soft)', color: 'var(--mw-expense)' }}
                aria-hidden="true"
              >
                <ArrowUpRight className="w-5 h-5" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* LIVE WALLET STRIP */}
      <section className="space-y-3">
        <div className="flex items-center justify-between pb-2 mw-divider-dashed">
          <h2 className="text-sm font-extrabold text-[var(--mw-text)]">Saldo Dompet Live</h2>
          <Link
            href="/wallets"
            className="text-xs font-bold text-[var(--mw-primary)] inline-flex items-center gap-0.5 hover:underline min-h-[36px]"
          >
            <span>Lihat semua ({visibleWalletBalances.length})</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="flex gap-3 overflow-x-auto mw-scroll pb-1.5">
          {visibleWalletBalances.slice(0, 8).map((item) => {
            const w = item.wallet;
            return (
              <Link
                key={w.id}
                href={`/wallets?wallet=${w.id}`}
                className="mw-card rounded-2xl p-3.5 min-w-[162px] sm:min-w-[176px] shrink-0 hover:border-[var(--mw-primary)] transition space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center border border-[var(--mw-border)]"
                    style={{ background: 'var(--mw-cream)', color: 'var(--mw-primary)' }}
                    aria-hidden="true"
                  >
                    <DynamicIcon name={w.icon} className="w-4 h-4" />
                  </div>
                  {item.unrealizedGainPct !== null && (
                    <span
                      className="text-xs font-bold tab-num px-2 py-0.5 rounded-lg"
                      style={{
                        background:
                          item.unrealizedGain >= 0
                            ? 'var(--mw-income-soft)'
                            : 'var(--mw-expense-soft)',
                        color:
                          item.unrealizedGain >= 0
                            ? 'var(--mw-income)'
                            : 'var(--mw-expense)',
                      }}
                    >
                      {item.unrealizedGain >= 0 ? '+' : ''}
                      {item.unrealizedGainPct.toFixed(1).replace('.', ',')}%
                    </span>
                  )}
                </div>
                <div>
                  <div className="text-xs font-medium text-[var(--mw-text-muted)] truncate">
                    {w.name}
                  </div>
                  <div className="text-sm font-extrabold tab-num text-[var(--mw-text)] mt-0.5">
                    {formatIDR(item.balance, privacy)}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* CHARTS BAND: Question-Driven Titles + Curated Flip7 Palette */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 mw-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 mw-divider-dashed">
            <div>
              <h2 className="text-sm font-extrabold text-[var(--mw-text)]">
                Apakah pemasukan lebih besar dari pengeluaran?
              </h2>
              <p className="text-xs text-[var(--mw-text-muted)]">
                Perbandingan arus kas 6 bulan terakhir
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold text-[var(--mw-text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#147a75]" aria-hidden="true" />
                Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#ef6c4a]" aria-hidden="true" />
                Pengeluaran
              </span>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrend} margin={{ top: 8, right: 6, left: -16, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--mw-text-dim)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--mw-text-dim)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v === 0 ? '0' : `${Math.round(v / 1000)}rb`)}
                />
                <Tooltip
                  cursor={{ fill: 'var(--mw-surface-2)' }}
                  contentStyle={{
                    background: 'var(--mw-surface)',
                    border: '1.5px solid var(--mw-border-strong)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: 'var(--mw-text)',
                  }}
                  formatter={(value) => formatIDR(Number(value ?? 0), privacy)}
                />
                <Bar
                  dataKey="income"
                  name="Pemasukan"
                  fill="#147a75"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  dataKey="expense"
                  name="Pengeluaran"
                  fill="#ef6c4a"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expense Donut with Drill-down & Dynamic Top-Right Rupiah Total */}
        <div className="lg:col-span-5 mw-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-start justify-between gap-3 pb-2.5 mw-divider-dashed">
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-[var(--mw-text)] leading-snug">
                {drillCatId ? `Detail: ${drillCatName}` : 'Ke mana uangmu pergi?'}
              </h2>
              <p className="text-xs text-[var(--mw-text-muted)]">
                {drillCatId ? 'Rincian per sub-kategori' : 'Klik kategori untuk melihat sub-kategori'}
              </p>
              {drillCatId && (
                <button
                  type="button"
                  onClick={() => setDrillCatId(null)}
                  className="mt-2 px-3 min-h-[44px] rounded-xl text-xs font-bold bg-[var(--mw-cream)] border border-[var(--mw-border)] text-[var(--mw-text)] inline-flex items-center gap-1 transition hover:border-[var(--mw-primary)]"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  Semua kategori
                </button>
              )}
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] font-semibold text-[var(--mw-text-muted)]">
                {drillCatId ? 'Total kategori' : 'Total pengeluaran'}
              </p>
              <p className="text-base sm:text-lg font-extrabold tab-num text-[var(--mw-text)] leading-tight">
                {formatIDR(donutTotal, privacy)}
              </p>
            </div>
          </div>

          {donutData.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-center px-4 space-y-3">
              <p className="text-xs text-[var(--mw-text-muted)]">
                Belum ada pengeluaran pada periode {periodLabel}.
              </p>
              <button
                type="button"
                onClick={() => openQuickInput({ mode: 'create', type: 'expense' })}
                className="px-4 min-h-[44px] rounded-xl text-xs font-bold mw-btn-primary"
              >
                Catat Pengeluaran Pertama
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={44}
                      outerRadius={70}
                      paddingAngle={2}
                      onClick={(_, index) => {
                        const target = donutData[index];
                        if (!drillCatId && target) setDrillCatId(target.id);
                      }}
                      className={!drillCatId ? 'cursor-pointer' : ''}
                    >
                      {donutData.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: 'var(--mw-surface)',
                        border: '1.5px solid var(--mw-border-strong)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: 'var(--mw-text)',
                      }}
                      formatter={(value) => formatIDR(Number(value ?? 0), privacy)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-1 max-h-44 overflow-y-auto mw-scroll pr-1">
                {donutData.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={Boolean(drillCatId)}
                    onClick={() => !drillCatId && setDrillCatId(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 min-h-[38px] rounded-xl text-left text-xs transition ${
                      !drillCatId ? 'hover:bg-[var(--mw-surface-2)]' : ''
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: item.color }}
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-[var(--mw-text)] truncate">{item.name}</span>
                    </span>
                    <span className="font-bold tab-num text-[var(--mw-text-muted)] shrink-0">
                      {formatIDRCompact(item.value, privacy)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ACTION DECK: Budget Alerts, Goals Progress, Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Budget Progress (state-only left stripe when warn/over per K3) */}
        <div className="lg:col-span-4 mw-card rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between pb-2 mw-divider-dashed">
            <h2 className="text-sm font-extrabold text-[var(--mw-text)]">Budget Bulan Ini</h2>
            <Link
              href="/budget"
              className="text-xs font-bold text-[var(--mw-primary)] hover:underline min-h-[36px] inline-flex items-center"
            >
              Kelola
            </Link>
          </div>
          {criticalBudgets.length === 0 ? (
            <p className="text-xs text-[var(--mw-text-muted)] py-4">
              Belum ada plafon budget kategori yang diatur. Atur di menu Budget untuk memantau batas bulanan.
            </p>
          ) : (
            <div className="space-y-3">
              {criticalBudgets.map((item) => {
                const pct = item.pct ?? 0;
                const isAlert = item.status === 'over' || item.status === 'warn';
                const barColor =
                  item.status === 'over'
                    ? 'var(--mw-expense)'
                    : item.status === 'warn'
                      ? 'var(--mw-warn)'
                      : 'var(--mw-primary)';
                return (
                  <div
                    key={item.category.id}
                    className={`space-y-1.5 rounded-xl p-2.5 ${
                      isAlert
                        ? 'bg-[var(--mw-cream)] border-l-4'
                        : 'bg-[var(--mw-surface-2)]/60'
                    }`}
                    style={isAlert ? { borderLeftColor: barColor } : undefined}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--mw-text)] truncate">
                        {item.category.name}
                      </span>
                      <span className="tab-num font-extrabold" style={{ color: barColor }}>
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--mw-surface)] border border-[var(--mw-border)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${Math.min(100, pct)}%`, background: barColor }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-[var(--mw-text-dim)] tab-num font-medium">
                      <span>{formatIDR(item.actual, privacy)}</span>
                      <span>dari {formatIDR(item.effectiveBudget ?? 0, privacy)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Goals Preview */}
        <div className="lg:col-span-4 mw-card rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between pb-2 mw-divider-dashed">
            <h2 className="text-sm font-extrabold text-[var(--mw-text)]">Target Tabungan</h2>
            <Link
              href="/goals"
              className="text-xs font-bold text-[var(--mw-primary)] hover:underline min-h-[36px] inline-flex items-center"
            >
              Semua
            </Link>
          </div>
          <div className="space-y-3">
            {dataset.goals.slice(0, 3).map((g) => {
              const prog = calculateGoalProgress(
                g,
                dataset.transactions,
                nowDate,
                dataset.goalContributions,
                dataset.investmentProducts,
                dataset.sharedGoalPeers?.[g.id],
                walletBalances
              );
              return (
                <div
                  key={g.id}
                  className="p-3 rounded-xl bg-[var(--mw-cream)] border border-[var(--mw-border)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <DynamicIcon
                        name={g.icon}
                        className="w-4 h-4 shrink-0 text-[var(--mw-primary)]"
                      />
                      <span className="text-xs font-bold text-[var(--mw-text)] truncate">
                        {g.name}
                      </span>
                      {g.isShared && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[var(--mw-primary-soft)] text-[var(--mw-primary)]">
                          Bersama
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-extrabold tab-num text-[var(--mw-primary)]">
                      {prog.pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--mw-surface)] border border-[var(--mw-border)] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${prog.pct}%`, background: 'var(--mw-primary-fill)' }}
                    />
                  </div>
                  <div className="text-xs font-medium text-[var(--mw-text-muted)] tab-num">
                    {formatIDR(prog.saved, privacy)} / {formatIDR(g.targetAmount, privacy)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="lg:col-span-4 mw-card rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between pb-2 mw-divider-dashed">
            <h2 className="text-sm font-extrabold text-[var(--mw-text)]">Transaksi Terakhir</h2>
            <Link
              href="/transactions"
              className="text-xs font-bold text-[var(--mw-primary)] hover:underline min-h-[36px] inline-flex items-center"
            >
              Riwayat
            </Link>
          </div>

          {recentTx.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--mw-text-muted)] space-y-2">
              <p className="font-semibold text-[var(--mw-text)]">Belum ada transaksi tercatat.</p>
              <p className="text-[var(--mw-text-dim)]">
                Tekan tombol <b>+</b>, ketik di bar cepat bawah, atau tekan <kbd className="font-mono font-bold">N</kbd> di desktop.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {recentTx.map((tx) => {
                const sub = tx.subcategoryId ? subById.get(tx.subcategoryId) : undefined;
                const cat = sub ? catById.get(sub.categoryId) : undefined;
                const fromW = walletById.get(tx.walletId);
                const toW = tx.toWalletId ? walletById.get(tx.toWalletId) : undefined;

                const title =
                  tx.type === 'transfer'
                    ? `${fromW?.name ?? 'Wallet'} ke ${toW?.name ?? 'Wallet'}`
                    : tx.type === 'adjustment'
                      ? `Rekonsiliasi · ${fromW?.name ?? ''}`
                      : sub?.name ?? cat?.name ?? tx.type;

                const color =
                  tx.type === 'income'
                    ? 'var(--mw-income)'
                    : tx.type === 'expense'
                      ? 'var(--mw-expense)'
                      : tx.type === 'saving' || tx.type === 'saving_withdrawal'
                        ? 'var(--mw-saving)'
                        : 'var(--mw-transfer)';

                const sign =
                  tx.type === 'income'
                    ? '+'
                    : tx.type === 'expense'
                      ? '−'
                      : tx.type === 'adjustment'
                        ? tx.amount >= 0
                          ? '+'
                          : '−'
                        : '';

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => openQuickInput({ mode: 'edit', transaction: tx })}
                    className="w-full p-2.5 min-h-[48px] rounded-xl hover:bg-[var(--mw-surface-2)] flex items-center justify-between gap-2.5 text-left transition"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--mw-text)] truncate">
                        {title}
                      </div>
                      <div className="text-xs text-[var(--mw-text-dim)] truncate">
                        {formatDateID(tx.date, today)} · {fromW?.name}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </div>
                    </div>
                    <div className="text-xs font-extrabold tab-num shrink-0" style={{ color }}>
                      {sign}
                      {formatIDR(Math.abs(tx.amount), privacy)}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
