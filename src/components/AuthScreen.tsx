'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  HardDrive,
  Lock,
  Mail,
  ShieldCheck,
  Smartphone,
  User,
} from 'lucide-react';
import { WalletLogo } from '@/components/WalletLogo';
import { useWallet } from '@/context/WalletContext';

export function AuthScreen() {
  const {
    supabaseConfigured,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    continueLocalMode,
  } = useWallet();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('auth_error');
  });
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('auth_error')) {
      params.delete('auth_error');
      const nextUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res =
        mode === 'reset'
          ? await sendPasswordReset(email)
          : mode === 'login'
            ? await signInWithEmail(email, password)
            : await signUpWithEmail(email, password, displayName);
      if (res.error) setErrorMsg(res.error);
      if (res.message) setInfoMsg(res.message);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res = await signInWithGoogle();
      if (res?.error) setErrorMsg(res.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-[var(--mw-bg)]">
      <div className="w-full max-w-md mw-card rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="space-y-3 pb-3 mw-divider-dashed">
          <WalletLogo size="lg" />
          <div className="space-y-1.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-[var(--mw-text)]">
              Catat keuangan lebih cepat, dari HP maupun desktop.
            </h1>
            <p className="text-sm text-[var(--mw-text-muted)] leading-relaxed">
              Pantau saldo tiap dompet, portofolio Bibit multi-produk, tabungan bersama pasangan, dan AI Advisor.
            </p>
          </div>
        </div>

        {supabaseConfigured ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[var(--mw-surface-2)] border-[1.5px] border-[var(--mw-border)] space-y-3">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--mw-surface)] border border-[var(--mw-border)] text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  aria-pressed={mode !== 'register'}
                  className="min-h-[40px] rounded-lg transition"
                  style={{
                    background: mode !== 'register' ? 'var(--mw-primary-soft)' : 'transparent',
                    color: mode !== 'register' ? 'var(--mw-primary)' : 'var(--mw-text-muted)',
                  }}
                >
                  Masuk Email
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  aria-pressed={mode === 'register'}
                  className="min-h-[40px] rounded-lg transition"
                  style={{
                    background: mode === 'register' ? 'var(--mw-primary-soft)' : 'transparent',
                    color: mode === 'register' ? 'var(--mw-primary)' : 'var(--mw-text-muted)',
                  }}
                >
                  Daftar Baru
                </button>
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-3 text-xs">
                {mode === 'reset' && (
                  <p className="text-xs text-[var(--mw-text-muted)] leading-relaxed">
                    Masukkan email akunmu untuk menerima link buat atau reset password baru.
                  </p>
                )}
                {mode === 'register' && (
                  <div className="space-y-1">
                    <label htmlFor="auth-name" className="block font-semibold text-[var(--mw-text)]">
                      Nama panggilan
                    </label>
                    <div className="relative">
                      <User
                        className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--mw-text-dim)]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-name"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Nama panggilanmu"
                        className="w-full pl-9 pr-3 min-h-[44px] rounded-xl bg-[var(--mw-cream)] border-[1.5px] border-[var(--mw-border)] text-[var(--mw-text)]"
                      />
                    </div>
                  </div>
                )}
                <div className="space-y-1">
                  <label htmlFor="auth-email" className="block font-semibold text-[var(--mw-text)]">
                    Alamat email
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--mw-text-dim)]"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="email@contoh.com"
                      className="w-full pl-9 pr-3 min-h-[44px] rounded-xl bg-[var(--mw-cream)] border-[1.5px] border-[var(--mw-border)] text-[var(--mw-text)]"
                    />
                  </div>
                </div>
                {mode !== 'reset' && (
                  <div className="space-y-1">
                    <label htmlFor="auth-password" className="block font-semibold text-[var(--mw-text)]">
                      Password
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--mw-text-dim)]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-password"
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full pl-9 pr-3 min-h-[44px] rounded-xl bg-[var(--mw-cream)] border-[1.5px] border-[var(--mw-border)] text-[var(--mw-text)]"
                      />
                    </div>
                  </div>
                )}

                {mode === 'login' && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className="min-h-[36px] px-1 text-xs font-semibold text-[var(--mw-primary)] hover:underline"
                    >
                      Lupa atau belum punya password?
                    </button>
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-2.5 rounded-xl text-xs font-medium"
                    style={{ background: 'var(--mw-expense-soft)', color: 'var(--mw-expense)' }}
                  >
                    {errorMsg}
                  </div>
                )}
                {infoMsg && (
                  <div
                    role="status"
                    className="p-2.5 rounded-xl text-xs font-medium"
                    style={{ background: 'var(--mw-primary-soft)', color: 'var(--mw-primary)' }}
                  >
                    {infoMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl font-extrabold text-sm mw-btn-accent flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <span>
                    {busy
                      ? 'Memproses...'
                      : mode === 'reset'
                        ? 'Kirim Link Buat / Reset Password'
                        : mode === 'login'
                          ? 'Masuk dengan Email'
                          : 'Buat Akun Baru'}
                  </span>
                </button>

                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="w-full min-h-[40px] text-xs font-semibold text-[var(--mw-text-muted)] hover:text-[var(--mw-text)]"
                  >
                    Kembali ke Masuk Email
                  </button>
                )}
              </form>
            </div>

            <div className="flex items-center gap-3 text-xs font-medium text-[var(--mw-text-dim)]">
              <div className="flex-1 h-px bg-[var(--mw-border)]" />
              <span>atau</span>
              <div className="flex-1 h-px bg-[var(--mw-border)]" />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleSignIn}
              className="w-full min-h-[48px] py-3 px-4 rounded-xl font-bold text-sm bg-[var(--mw-surface)] hover:bg-[var(--mw-surface-2)] border-[1.5px] border-[var(--mw-border-strong)] text-[var(--mw-text)] flex items-center justify-center gap-2.5 transition disabled:opacity-60"
            >
              <span>Masuk dengan Google</span>
            </button>

            <button
              type="button"
              onClick={continueLocalMode}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl font-semibold text-xs text-[var(--mw-text-muted)] hover:text-[var(--mw-text)] hover:bg-[var(--mw-surface-2)] flex items-center justify-center gap-2 transition"
            >
              <HardDrive className="w-4 h-4" aria-hidden="true" />
              <span>Atau coba Mode Lokal (offline di perangkat ini)</span>
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-2.5 text-xs text-[var(--mw-text-muted)]">
              <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-[var(--mw-cream)] border border-[var(--mw-border)]">
                <Smartphone className="w-4 h-4 shrink-0 text-[var(--mw-primary)]" aria-hidden="true" />
                <span>Tampilan responsif dan bisa dipasang ke home screen (PWA)</span>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-[var(--mw-cream)] border border-[var(--mw-border)]">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--mw-primary)]" aria-hidden="true" />
                <span>12 dompet, 5 produk Bibit, dan seluruh struktur kategori siap pakai</span>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-[var(--mw-cream)] border border-[var(--mw-border)]">
                <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--mw-primary)]" aria-hidden="true" />
                <span>Transfer antar dompet tidak masuk hitungan pengeluaran</span>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div className="p-3.5 rounded-2xl bg-[var(--mw-surface-2)] border border-[var(--mw-border)] text-xs text-[var(--mw-text-muted)] leading-relaxed space-y-1">
                <div className="font-bold text-[var(--mw-text)]">
                  Supabase belum terhubung di environment ini
                </div>
                <p>
                  Tambahkan{' '}
                  <code className="font-mono text-[var(--mw-primary)]">NEXT_PUBLIC_SUPABASE_URL</code>{' '}
                  dan{' '}
                  <code className="font-mono text-[var(--mw-primary)]">
                    NEXT_PUBLIC_SUPABASE_ANON_KEY
                  </code>{' '}
                  untuk mengaktifkan Login Email/Google dan sinkron cloud.
                </p>
              </div>

              <button
                type="button"
                onClick={continueLocalMode}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl font-extrabold text-sm mw-btn-accent flex items-center justify-center gap-2"
              >
                <HardDrive className="w-4 h-4" aria-hidden="true" />
                <span>Mulai Pakai di Mode Lokal</span>
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
