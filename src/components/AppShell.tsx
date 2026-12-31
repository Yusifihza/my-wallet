'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeftRight,
  BarChart3,
  Camera,
  Cloud,
  Compass,
  Eye,
  EyeOff,
  FlaskConical,
  HardDrive,
  Home,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PieChart,
  Plus,
  Settings,
  Sun,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { AuthScreen } from '@/components/AuthScreen';
import { FloatingChatBar } from '@/components/FloatingChatBar';
import { OnboardingWizard } from '@/components/OnboardingWizard';
import { QuickInputSheet } from '@/components/QuickInputSheet';
import { ReceiptScannerModal } from '@/components/ReceiptScannerModal';
import { WalletLogo } from '@/components/WalletLogo';
import { useWallet } from '@/context/WalletContext';
import { buildPeriodOptions } from '@/lib/finance';
import { useEscapeKey } from '@/lib/useEscapeKey';
import type { PeriodPreset } from '@/types/finance';

const NAV_GROUPS = [
  {
    label: 'Utama',
    items: [
      { href: '/', label: 'Beranda', icon: Home },
      { href: '/transactions', label: 'Transaksi', icon: ArrowLeftRight },
      { href: '/wallets', label: 'Wallet & Bibit', icon: Wallet },
    ],
  },
  {
    label: 'Perencanaan',
    items: [
      { href: '/budget', label: 'Budget', icon: PieChart },
      { href: '/goals', label: 'Goals', icon: Target },
      { href: '/analytics', label: 'Analitik', icon: BarChart3 },
    ],
  },
  {
    label: 'Asisten & Akun',
    items: [
      { href: '/advisor', label: 'AI Advisor', icon: Compass },
      { href: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const SIDEBAR_STORAGE_KEY = 'mw_sidebar_collapsed_v1';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    loading,
    authMode,
    dataset,
    viewMode,
    period,
    setPeriod,
    openQuickInput,
    openReceiptScanner,
    toast,
    dismissToast,
    setTheme,
    togglePrivacyMode,
    removeDummyData,
  } = useWallet();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  const closeMobileMenu = useCallback(() => {
    setMobileMenuOpen(false);
    setTimeout(() => menuTriggerRef.current?.focus(), 0);
  }, []);

  useEscapeKey(mobileMenuOpen, closeMobileMenu);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const periodOptions = useMemo(
    () => (loading ? [] : buildPeriodOptions(dataset.transactions)),
    [dataset.transactions, loading]
  );
  const safePeriod = periodOptions.some((o) => o.value === period) ? period : 'this_month';

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--mw-bg)]">
        <div className="flex flex-col items-center gap-3">
          <WalletLogo size="lg" />
          <p className="text-xs font-medium text-[var(--mw-text-muted)]">
            Memuat data dompetmu...
          </p>
        </div>
      </div>
    );
  }

  if (authMode === 'unauthenticated') {
    return <AuthScreen />;
  }

  const forceMobile = viewMode === 'mobile';
  const forceDesktop = viewMode === 'desktop';
  const showChatBar = !pathname.startsWith('/advisor') && dataset.profile.onboardingCompleted;

  const toastPositionClass = showChatBar
    ? forceMobile
      ? 'fixed bottom-[calc(9.75rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[448px] z-50 animate-sheet-up'
      : forceDesktop
        ? 'fixed bottom-20 right-6 w-96 z-50 animate-sheet-up'
        : 'fixed bottom-[calc(9.75rem+env(safe-area-inset-bottom))] md:bottom-20 right-4 left-4 md:left-auto md:w-96 z-50 animate-sheet-up'
    : 'fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:w-96 z-50 animate-sheet-up';

  const toastBanner = toast ? (
    <div className={toastPositionClass} role="status" aria-live="polite">
      <div className="pl-4 pr-2 py-2 rounded-2xl bg-[var(--mw-surface)] border-[1.5px] border-[var(--mw-border-strong)] mw-elevated flex items-center justify-between gap-2 text-xs">
        <span className="text-[var(--mw-text)] font-semibold truncate">{toast.text}</span>
        <div className="flex items-center gap-1 shrink-0">
          {toast.action && toast.actionLabel && (
            <button
              type="button"
              onClick={() => {
                toast.action?.();
                dismissToast();
              }}
              className="px-2.5 min-h-[36px] rounded-lg font-bold text-[var(--mw-text)] hover:bg-[var(--mw-surface-2)] transition"
            >
              {toast.actionLabel}
            </button>
          )}
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo?.();
                dismissToast();
              }}
              className="px-2.5 min-h-[36px] rounded-lg font-bold text-[var(--mw-primary)] hover:bg-[var(--mw-primary-soft)] transition"
            >
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Tutup notifikasi"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--mw-text-dim)] hover:text-[var(--mw-text)] hover:bg-[var(--mw-surface-2)] transition"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (!dataset.profile.onboardingCompleted) {
    return (
      <>
        <OnboardingWizard />
        {toastBanner}
      </>
    );
  }

  const isDark = dataset.profile.theme === 'dark';
  const privacy = dataset.profile.privacyMode;
  const compactRail = sidebarCollapsed;

  return (
    <div
      className={`min-h-screen flex bg-[var(--mw-bg)] text-[var(--mw-text)] ${
        forceMobile ? 'justify-center' : ''
      }`}
    >
      {/* SIDEBAR SHELL (Tablet Icon Rail + Collapsible Desktop Sidebar) */}
      {!forceMobile && (
        <aside
          className={`${
            forceDesktop
              ? compactRail
                ? 'flex w-20 p-3'
                : 'flex w-64 p-4'
              : compactRail
                ? 'hidden md:flex md:w-20 p-3'
                : 'hidden md:flex md:w-20 xl:w-64 p-3 xl:p-4'
          } shrink-0 flex-col justify-between border-r-[1.5px] border-[var(--mw-border)] bg-[var(--mw-surface)] sticky top-0 h-screen transition-[width] duration-150`}
        >
          <div className="space-y-5 overflow-y-auto mw-scroll pr-0.5">
            <div
              className={`flex items-center gap-2 px-1 pt-1 ${
                compactRail
                  ? 'justify-center flex-col gap-3'
                  : forceDesktop
                    ? 'justify-between'
                    : 'justify-center xl:justify-between'
              }`}
            >
              <Link href="/" aria-label="My Wallet Beranda" className="min-h-[44px] inline-flex items-center">
                {compactRail ? (
                  <WalletLogo size="md" showWordmark={false} />
                ) : forceDesktop ? (
                  <WalletLogo size="md" showWordmark />
                ) : (
                  <>
                    <span className="xl:hidden">
                      <WalletLogo size="md" showWordmark={false} />
                    </span>
                    <span className="hidden xl:inline-flex">
                      <WalletLogo size="md" showWordmark />
                    </span>
                  </>
                )}
              </Link>

              <button
                type="button"
                onClick={toggleSidebar}
                aria-expanded={!compactRail}
                aria-label={compactRail ? 'Perluas navigasi samping' : 'Ciutkan navigasi samping'}
                title={compactRail ? 'Perluas sidebar' : 'Ciutkan sidebar'}
                className={`${
                  forceDesktop ? 'flex' : 'hidden xl:flex'
                } w-10 h-10 rounded-xl items-center justify-center text-[var(--mw-text-muted)] hover:text-[var(--mw-text)] hover:bg-[var(--mw-surface-2)] border border-transparent hover:border-[var(--mw-border)] transition shrink-0`}
              >
                {compactRail ? (
                  <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>

            <nav className="space-y-4" aria-label="Navigasi utama">
              {NAV_GROUPS.map((group) => (
                <div key={group.label} className="space-y-1">
                  <div
                    className={`${
                      compactRail
                        ? 'hidden'
                        : forceDesktop
                          ? 'block'
                          : 'hidden xl:block'
                    } px-3 pb-1 text-[11px] font-bold text-[var(--mw-text-dim)]`}
                  >
                    {group.label}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active =
                      item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        title={item.label}
                        aria-label={item.label}
                        aria-current={active ? 'page' : undefined}
                        className={`relative flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-sm transition ${
                          compactRail
                            ? 'justify-center'
                            : forceDesktop
                              ? 'justify-start'
                              : 'justify-center xl:justify-start'
                        } ${
                          active
                            ? 'font-bold bg-[var(--mw-primary-soft)] text-[var(--mw-primary)] border border-[var(--mw-border-strong)]'
                            : 'font-medium text-[var(--mw-text-muted)] hover:text-[var(--mw-text)] hover:bg-[var(--mw-surface-2)] border border-transparent'
                        }`}
                      >
                        {active && (
                          <span
                            className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-[var(--mw-primary)]"
                            aria-hidden="true"
                          />
                        )}
                        <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                        <span
                          className={
                            compactRail ? 'hidden' : forceDesktop ? 'inline' : 'hidden xl:inline'
                          }
                        >
                          {item.label}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-dashed border-[var(--mw-border)]">
            <div
              className={`${
                compactRail ? 'hidden' : forceDesktop ? 'flex' : 'hidden xl:flex'
              } items-center gap-2 px-3 py-2 rounded-xl bg-[var(--mw-cream)] border border-[var(--mw-border)] text-xs font-medium text-[var(--mw-text-muted)]`}
            >
              {authMode === 'supabase' ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-[var(--mw-primary)] shrink-0" aria-hidden="true" />
                  <span className="truncate">Tersinkron Supabase</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5 text-[var(--mw-text-dim)] shrink-0" aria-hidden="true" />
                  <span className="truncate">Mode Lokal (Offline)</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={openReceiptScanner}
              aria-label="Scan Struk AI"
              className="w-full min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-bold bg-[var(--mw-cream)] hover:bg-[var(--mw-surface-2)] border-[1.5px] border-[var(--mw-border)] text-[var(--mw-text)] flex items-center justify-center gap-2 transition"
              title="Scan Struk AI"
            >
              <Camera className="w-4 h-4 text-[var(--mw-primary)] shrink-0" aria-hidden="true" />
              <span
                className={compactRail ? 'hidden' : forceDesktop ? 'inline' : 'hidden xl:inline'}
              >
                Scan Struk
              </span>
            </button>

            <button
              type="button"
              onClick={() => openQuickInput({ mode: 'create' })}
              aria-label="Tambah Transaksi Baru"
              className="w-full min-h-[46px] py-2.5 px-3 rounded-xl text-sm font-extrabold mw-btn-accent flex items-center justify-center gap-2"
              title="Tambah Transaksi (N)"
            >
              <Plus className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span
                className={compactRail ? 'hidden' : forceDesktop ? 'inline' : 'hidden xl:inline'}
              >
                Tambah Transaksi
              </span>
              <kbd
                className={`${
                  compactRail
                    ? 'hidden'
                    : forceDesktop
                      ? 'inline-block'
                      : 'hidden xl:inline-block'
                } text-[11px] px-1.5 py-0.5 rounded bg-black/10 font-mono font-bold`}
              >
                N
              </kbd>
            </button>
          </div>
        </aside>
      )}

      {/* MAIN CONTENT COLUMN */}
      <div
        className={`flex-1 flex flex-col min-w-0 ${
          forceMobile
            ? 'max-w-[480px] w-full border-x-[1.5px] border-[var(--mw-border)] bg-[var(--mw-bg)]'
            : ''
        }`}
      >
        {/* TOP HEADER */}
        <header
          className={`sticky top-0 z-30 border-b-[1.5px] border-[var(--mw-border)] bg-[var(--mw-surface)] py-2.5 flex items-center justify-between gap-2 ${
            forceMobile ? 'px-3' : 'px-3 sm:px-4 md:px-6'
          }`}
        >
          <div className={`${forceMobile ? 'block' : forceDesktop ? 'hidden' : 'md:hidden'} shrink-0`}>
            <Link
              href="/"
              aria-label="My Wallet Beranda"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center sm:justify-start"
            >
              <WalletLogo
                size="sm"
                wordmarkClassName={forceMobile ? 'hidden' : 'hidden sm:inline'}
              />
            </Link>
          </div>

          <div className="flex items-center gap-2 flex-1 min-w-0 md:flex-none">
            <label
              htmlFor="global-period"
              className={`${
                forceMobile ? 'hidden' : forceDesktop ? 'inline' : 'hidden md:inline'
              } text-xs font-semibold text-[var(--mw-text-muted)] shrink-0`}
            >
              Periode:
            </label>
            <select
              id="global-period"
              value={safePeriod}
              onChange={(e) => setPeriod(e.target.value as PeriodPreset)}
              className="w-full max-w-[188px] md:w-auto md:max-w-none px-2.5 sm:px-3 min-h-[44px] rounded-xl text-xs font-bold bg-[var(--mw-cream)] border-[1.5px] border-[var(--mw-border)] text-[var(--mw-text)] hover:border-[var(--mw-border-strong)] truncate transition"
            >
              {periodOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={openReceiptScanner}
              aria-label="Scan Struk"
              title="Scan Struk"
              className={`${
                forceMobile ? 'hidden' : forceDesktop ? 'flex' : 'hidden md:flex'
              } w-11 h-11 rounded-xl bg-[var(--mw-cream)] hover:bg-[var(--mw-surface-2)] border-[1.5px] border-[var(--mw-border)] items-center justify-center text-[var(--mw-primary)] transition`}
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={togglePrivacyMode}
              aria-label={privacy ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
              aria-pressed={privacy}
              title={privacy ? 'Tampilkan nominal' : 'Mode privasi'}
              className="w-11 h-11 rounded-xl bg-[var(--mw-surface-2)] hover:bg-[var(--mw-surface-3)] border-[1.5px] border-[var(--mw-border)] flex items-center justify-center text-[var(--mw-text)] transition"
            >
              {privacy ? (
                <EyeOff className="w-4 h-4 text-[var(--mw-primary)]" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              aria-label={isDark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
              title={isDark ? 'Tema terang' : 'Tema gelap'}
              className="w-11 h-11 rounded-xl bg-[var(--mw-surface-2)] hover:bg-[var(--mw-surface-3)] border-[1.5px] border-[var(--mw-border)] flex items-center justify-center text-[var(--mw-text)] transition"
            >
              {isDark ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <Link
              href="/settings"
              className={`${
                forceMobile ? 'hidden' : 'hidden sm:inline-flex'
              } items-center gap-2 pl-2 pr-3 min-h-[44px] rounded-xl bg-[var(--mw-surface-2)] hover:bg-[var(--mw-surface-3)] border-[1.5px] border-[var(--mw-border)] text-xs font-bold text-[var(--mw-text)] transition`}
            >
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold text-white"
                style={{ background: 'var(--mw-primary-fill)' }}
                aria-hidden="true"
              >
                {(dataset.profile.displayName || 'K').slice(0, 1).toUpperCase()}
              </span>
              <span className="max-w-[96px] truncate">{dataset.profile.displayName}</span>
            </Link>
          </div>
        </header>

        {dataset.profile.isDemoData && (
          <div
            className="px-4 md:px-6 py-2.5 border-b-[1.5px] border-[var(--mw-border)] flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{ background: 'var(--mw-warn-soft)' }}
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--mw-text)]">
              <FlaskConical
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--mw-warn)' }}
                aria-hidden="true"
              />
              <span>Mode Data Dummy 3 Bulan aktif (hanya untuk simulasi).</span>
            </span>
            <button
              type="button"
              onClick={removeDummyData}
              className="px-3 min-h-[36px] rounded-xl font-bold bg-[var(--mw-surface)] border-[1.5px] border-[var(--mw-border-strong)] text-[var(--mw-text)] hover:border-[var(--mw-expense)] transition"
            >
              Hapus Data Dummy (Mulai dari 0)
            </button>
          </div>
        )}

        {/* PAGE BODY */}
        <main
          className={`flex-1 w-full mx-auto ${
            forceMobile
              ? showChatBar
                ? 'px-4 py-4 pb-48'
                : 'px-4 py-4 pb-24'
              : forceDesktop
                ? showChatBar
                  ? 'max-w-7xl px-6 py-6 pb-28'
                  : 'max-w-7xl px-6 py-6 pb-8'
                : showChatBar
                  ? 'max-w-7xl px-4 md:px-6 py-4 md:py-6 pb-48 md:pb-28'
                  : 'max-w-7xl px-4 md:px-6 py-4 md:py-6 pb-24 md:pb-8'
          }`}
        >
          {children}
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION */}
      {!forceDesktop && (
        <nav
          aria-label="Navigasi bawah mobile"
          className={`${
            forceMobile
              ? 'fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] border-x-[1.5px]'
              : 'md:hidden fixed bottom-0 inset-x-0'
          } z-40 border-t-[1.5px] border-[var(--mw-border)] bg-[var(--mw-surface)] px-1.5 pt-1.5 pb-safe`}
        >
          <div className="flex items-end justify-between max-w-md mx-auto">
            <div className="flex-1 grid grid-cols-2">
              <MobileNavLink href="/" label="Beranda" icon={Home} active={pathname === '/'} />
              <MobileNavLink
                href="/transactions"
                label="Transaksi"
                icon={ArrowLeftRight}
                active={pathname.startsWith('/transactions')}
              />
            </div>

            <div className="shrink-0 flex items-end gap-2 px-1.5">
              <button
                type="button"
                onClick={() => openQuickInput({ mode: 'create' })}
                aria-label="Tambah Transaksi"
                className="flex flex-col items-center justify-center gap-0.5 py-0.5 min-w-[48px] transition"
              >
                <span className="w-12 h-11 -mt-4 rounded-xl mw-btn-accent flex items-center justify-center">
                  <Plus className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-bold text-[var(--mw-text)]">Catat</span>
              </button>

              <button
                type="button"
                onClick={openReceiptScanner}
                aria-label="Scan Struk"
                className="flex flex-col items-center justify-center gap-0.5 py-0.5 min-w-[48px] transition"
              >
                <span className="w-12 h-11 -mt-4 rounded-xl bg-[var(--mw-cream)] border-[1.5px] border-[var(--mw-border-strong)] text-[var(--mw-primary)] flex items-center justify-center active:translate-y-[1px] transition">
                  <Camera className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-bold text-[var(--mw-text-muted)]">Scan</span>
              </button>
            </div>

            <div className="flex-1 grid grid-cols-2">
              <MobileNavLink
                href="/goals"
                label="Goals"
                icon={Target}
                active={pathname.startsWith('/goals')}
              />

              <button
                ref={menuTriggerRef}
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-expanded={mobileMenuOpen}
                aria-haspopup="dialog"
                className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] py-1 text-[var(--mw-text-muted)] hover:text-[var(--mw-text)] transition"
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
                <span className="text-[11px] font-semibold">Menu</span>
              </button>
            </div>
          </div>
        </nav>
      )}

      {/* MOBILE MENU DRAWER */}
      {mobileMenuOpen && !forceDesktop && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi lainnya"
          className={`${
            forceMobile
              ? 'fixed inset-0 z-50 flex flex-col justify-end items-center'
              : 'md:hidden fixed inset-0 z-50 flex flex-col justify-end'
          }`}
          style={{ background: 'var(--mw-backdrop)' }}
        >
          <button
            type="button"
            aria-label="Tutup menu navigasi"
            onClick={closeMobileMenu}
            className="flex-1 w-full bg-transparent border-0"
          />
          <div
            className={`w-full ${
              forceMobile ? 'max-w-[480px]' : ''
            } bg-[var(--mw-surface)] rounded-t-3xl border-t-[1.5px] border-[var(--mw-border-strong)] mw-elevated p-5 pb-safe space-y-4 animate-sheet-up`}
          >
            <div className="flex items-center justify-between pb-3 mw-divider-dashed">
              <WalletLogo size="sm" />
              <button
                type="button"
                onClick={closeMobileMenu}
                aria-label="Tutup menu"
                className="w-11 h-11 rounded-xl bg-[var(--mw-surface-2)] border border-[var(--mw-border)] text-[var(--mw-text)] flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openReceiptScanner();
              }}
              className="w-full min-h-[48px] p-3 rounded-xl mw-btn-accent flex items-center justify-center gap-2 text-sm font-extrabold"
            >
              <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Scan Struk (Kamera / Galeri)</span>
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { href: '/wallets', label: 'Wallet & Bibit', icon: Wallet },
                { href: '/budget', label: 'Budget Bulanan', icon: PieChart },
                { href: '/analytics', label: 'Analitik & Heatmap', icon: BarChart3 },
                { href: '/advisor', label: 'AI Advisor', icon: Compass },
                { href: '/goals', label: 'Target Tabungan', icon: Target },
                { href: '/settings', label: 'Settings', icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className="p-3.5 min-h-[48px] rounded-2xl border-[1.5px] flex items-center gap-2.5 text-sm font-bold transition"
                    style={{
                      background: active ? 'var(--mw-primary-soft)' : 'var(--mw-cream)',
                      borderColor: active ? 'var(--mw-primary)' : 'var(--mw-border)',
                      color: active ? 'var(--mw-primary)' : 'var(--mw-text)',
                    }}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <FloatingChatBar mobileMenuOpen={mobileMenuOpen} />
      <QuickInputSheet />
      <ReceiptScannerModal />
      {toastBanner}
    </div>
  );
}

function MobileNavLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] py-1 transition ${
        active ? 'font-bold text-[var(--mw-primary)]' : 'font-medium text-[var(--mw-text-muted)]'
      }`}
    >
      {active && (
        <span
          className="absolute top-0 w-6 h-1 rounded-b-full bg-[var(--mw-primary)]"
          aria-hidden="true"
        />
      )}
      <Icon className="w-5 h-5" aria-hidden={true} />
      <span className="text-[11px]">{label}</span>
    </Link>
  );
}
