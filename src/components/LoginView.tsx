import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';
import { CorporateThemeId } from '../data/hseSampleData';

export interface AuthSession {
  authenticated: boolean;
  username: string;
  loginAt: string;
}

const THEME_OPTIONS: { id: CorporateThemeId; label: string }[] = [
  { id: 'navy', label: 'Executive Navy' },
  { id: 'slate', label: 'Industrial Slate' },
  { id: 'emerald', label: 'Safety Emerald' },
  { id: 'dark', label: 'Midnight Dark' },
];

export function LoginView({
  dashboardTitle,
  companyName,
  siteName,
  theme,
  onChangeTheme,
  onLoginSuccess,
}: {
  dashboardTitle: string;
  companyName: string;
  siteName: string;
  theme: CorporateThemeId;
  onChangeTheme: (next: CorporateThemeId) => void;
  onLoginSuccess: (session: AuthSession) => void;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const usernameInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const errorBannerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    usernameInputRef.current?.focus();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim();
    if (!cleanUser) {
      setErrorMsg('Please enter your username.');
      setShakeKey((k) => k + 1);
      usernameInputRef.current?.focus();
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      setShakeKey((k) => k + 1);
      passwordInputRef.current?.focus();
      return;
    }

    if (cleanUser === 'admin' && password === '123') {
      setErrorMsg(null);
      onLoginSuccess({
        authenticated: true,
        username: 'admin',
        loginAt: new Date().toISOString(),
      });
      return;
    }

    setErrorMsg('Invalid credentials. Use username "admin" and password "123".');
    setShakeKey((k) => k + 1);
    passwordInputRef.current?.select();
    passwordInputRef.current?.focus();
    errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleFillDemo = () => {
    setUsername('admin');
    setPassword('123');
    setErrorMsg(null);
    passwordInputRef.current?.focus();
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[var(--canvas-bg)] text-slate-900 dark:text-slate-100">
      {/* Clean top bar */}
      <header className="border-b border-[var(--border-color)] bg-white dark:bg-slate-900">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 flex items-center justify-center bg-[var(--brand-primary)] text-white shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight text-[var(--brand-primary)] dark:text-white truncate">
                {dashboardTitle}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {companyName} · {siteName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="login-theme-select" className="sr-only">
              Color Theme
            </label>
            <select
              id="login-theme-select"
              value={theme}
              onChange={(e) => onChangeTheme(e.target.value as CorporateThemeId)}
              className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
            >
              {THEME_OPTIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  Theme: {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {/* Main Auth Grid */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-[1040px] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Platform Overview Panel */}
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 bg-[var(--brand-primary)] text-white p-6 sm:p-8 flex flex-col justify-between border border-[var(--brand-primary)] dark:border-slate-800"
          >
            <div className="space-y-4">
              <div className="text-[11px] uppercase tracking-widest text-slate-300 font-semibold">
                HSE &amp; CAPA Operations Portal
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
                {dashboardTitle}
              </h1>
              <p className="text-sm text-slate-200 leading-relaxed max-w-xl">
                Centralized Health, Safety &amp; Environment performance workbench with live KPI formulas,
                CAPA ownership tracking, mobile field inspection registers, and native Excel (.xlsx) workbook export.
              </p>

              <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-white/15 text-xs">
                <div className="bg-white/10 p-3.5">
                  <div className="font-semibold text-white">Executive &amp; CAPA Analytics</div>
                  <div className="text-slate-200 mt-1">
                    Interactive 12-month trends, TRIR/LTIFR indicators, and overdue CAPA watchlists.
                  </div>
                </div>
                <div className="bg-white/10 p-3.5">
                  <div className="font-semibold text-white">Assigned Responsibility Tracking</div>
                  <div className="text-slate-200 mt-1">
                    Assign individual owners or sections across Hours, Incidents, CAPAs, Inspections &amp; Training.
                  </div>
                </div>
                <div className="bg-white/10 p-3.5">
                  <div className="font-semibold text-white">Formula &amp; Threshold Control</div>
                  <div className="text-slate-200 mt-1">
                    Customize KPI formulas, targets, lookup lists, and workbook editability in real time.
                  </div>
                </div>
                <div className="bg-white/10 p-3.5">
                  <div className="font-semibold text-white">Verified Native Excel Output</div>
                  <div className="text-slate-200 mt-1">
                    11 worksheets, 5 Excel Tables, 12 native charts, and automated 0-error formula checks.
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <span>{companyName} · {siteName}</span>
              <span className="font-mono-num">Session Storage Protected</span>
            </div>
          </motion.section>

          {/* Sign-In Card */}
          <motion.section
            key={shakeKey}
            initial={{ opacity: 0, y: 14 }}
            animate={
              errorMsg
                ? { opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] }
                : { opacity: 1, y: 0 }
            }
            transition={{ duration: errorMsg ? 0.32 : 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-[var(--border-color)] p-6 sm:p-8 flex flex-col justify-center shadow-sm"
          >
            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                Authorized Sign In
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Sign in with your workspace credentials to access HSE records and Excel exports.
              </p>
            </div>

            {errorMsg && (
              <div
                ref={errorBannerRef}
                role="alert"
                className="mb-4 border border-[#C62828] bg-[#FDECEA] dark:bg-red-950/60 text-[#C62828] dark:text-red-300 px-3.5 py-2.5 text-xs font-medium"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={usernameInputRef}
                    id="login-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter username"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 dark:border-slate-700 bg-[var(--surface-muted)] dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[var(--brand-primary)] focus:ring-1 focus:ring-[var(--brand-primary)]"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={passwordInputRef}
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 dark:border-slate-700 bg-[var(--surface-muted)] dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[var(--brand-primary)] focus:ring-1 focus:ring-[var(--brand-primary)]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setShowPassword((prev) => !prev);
                      passwordInputRef.current?.focus();
                    }}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] transition-colors min-h-[44px]"
              >
                Sign In to Workspace
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>
                Standard Access: <strong className="font-mono-num text-slate-800 dark:text-slate-200">admin</strong> / <strong className="font-mono-num text-slate-800 dark:text-slate-200">123</strong>
              </span>
              <button
                type="button"
                onClick={handleFillDemo}
                className="font-semibold text-[var(--brand-primary)] dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Fill Credentials
              </button>
            </div>
          </motion.section>
        </div>
      </main>

      <footer className="border-t border-[var(--border-color)] bg-white dark:bg-slate-900 py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>{dashboardTitle} · Protected HSE Access Layer</span>
          <span>Session state persists for active browser tab</span>
        </div>
      </footer>
    </div>
  );
}
