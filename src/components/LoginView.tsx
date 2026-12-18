import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { PublicUser } from '../types/collaboration';

export interface AuthSession {
  token: string;
  user: PublicUser;
}

type AuthTab = 'login' | 'signup' | 'claim-admin';

export function LoginView({
  dashboardTitle,
  companyName,
  siteName,
  onLoginSuccess,
}: {
  dashboardTitle: string;
  companyName: string;
  siteName: string;
  onLoginSuccess: (session: AuthSession) => void;
}) {
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [adminConfigured, setAdminConfigured] = useState<boolean>(true);
  const [checkingStatus, setCheckingStatus] = useState<boolean>(true);

  const [fullName, setFullName] = useState('');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const firstFieldRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let mounted = true;
    fetch('/api/auth')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mounted || !data) return;
        const configured = Boolean(data.adminConfigured);
        setAdminConfigured(configured);
        if (!configured) {
          setActiveTab('claim-admin');
        }
      })
      .catch(() => {
        // Fallback to standard login screen
      })
      .finally(() => {
        if (mounted) setCheckingStatus(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    setErrorMsg(null);
    const t = window.setTimeout(() => {
      firstFieldRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(t);
  }, [activeTab]);

  const triggerError = (msg: string) => {
    setErrorMsg(msg);
    setShakeKey((k) => k + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUserId = userId.trim();
    const cleanName = fullName.trim();

    if ((activeTab === 'signup' || activeTab === 'claim-admin') && !cleanName) {
      triggerError('Please enter your full name.');
      return;
    }
    if (!cleanUserId) {
      triggerError('Please enter your User ID.');
      return;
    }
    if (!password) {
      triggerError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const payload =
        activeTab === 'login'
          ? { action: 'login', userId: cleanUserId, password }
          : activeTab === 'signup'
          ? { action: 'signup', name: cleanName, userId: cleanUserId, password }
          : { action: 'claim-admin', name: cleanName, userId: cleanUserId, password };

      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        triggerError(data?.error || 'Authentication failed. Please check your credentials.');
        return;
      }

      if (!data?.token || !data?.user) {
        triggerError('Invalid server response.');
        return;
      }

      onLoginSuccess({
        token: data.token as string,
        user: data.user as PublicUser,
      });
    } catch {
      triggerError('Unable to reach authentication service.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#F8FAFC] text-slate-900">
      {/* Subtle Top Architectural Bar */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#1F2A44] text-white shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight text-[#1F2A44] truncate">
                {dashboardTitle}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {companyName} · {siteName}
              </div>
            </div>
          </div>
          <span className="text-xs font-medium text-slate-500 hidden sm:inline whitespace-nowrap">
            Executive Navy · HSE &amp; CAPA Portal
          </span>
        </div>
      </header>

      {/* Centered Light Auth Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <motion.section
          key={shakeKey}
          initial={{ opacity: 0, y: 12 }}
          animate={
            errorMsg
              ? { opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] }
              : { opacity: 1, y: 0 }
          }
          transition={{ duration: errorMsg ? 0.3 : 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[440px] bg-white border border-slate-200 rounded-2xl shadow-[0_8px_30px_rgba(15,23,42,0.05)] overflow-hidden"
        >
          {/* Tab Switcher */}
          <div
            className={`grid border-b border-slate-200 bg-slate-50/70 ${
              !adminConfigured && !checkingStatus ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            {!adminConfigured && !checkingStatus && (
              <button
                type="button"
                onClick={() => setActiveTab('claim-admin')}
                className={`py-3.5 px-3 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                  activeTab === 'claim-admin'
                    ? 'bg-white text-[#1F2A44] border-[#1F2A44]'
                    : 'text-slate-500 border-transparent hover:text-[#1F2A44]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Admin Setup</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('login')}
              className={`py-3.5 px-3 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                activeTab === 'login'
                  ? 'bg-white text-[#1F2A44] border-[#1F2A44]'
                  : 'text-slate-500 border-transparent hover:text-[#1F2A44]'
              }`}
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Login</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('signup')}
              className={`py-3.5 px-3 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                activeTab === 'signup'
                  ? 'bg-white text-[#1F2A44] border-[#1F2A44]'
                  : 'text-slate-500 border-transparent hover:text-[#1F2A44]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>Sign Up</span>
            </button>
          </div>

          <div className="p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="text-xl font-bold text-[#1F2A44] tracking-tight">
                {activeTab === 'login'
                  ? 'Sign In to Workspace'
                  : activeTab === 'signup'
                  ? 'Create Team Account'
                  : 'Initialize Admin Account'}
              </h1>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {activeTab === 'login'
                  ? 'Enter your User ID and password to open the HSE & CAPA dashboard.'
                  : activeTab === 'signup'
                  ? 'Create your account with Full Name, User ID, and Password to submit safety data and photos.'
                  : 'No preset password is active. Choose your own Admin User ID and password to unlock approvals, user management, and Excel exports.'}
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-red-200 bg-red-50 text-[#DC2626] px-3.5 py-2.5 text-xs font-medium"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {(activeTab === 'signup' || activeTab === 'claim-admin') && (
                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={firstFieldRef}
                      id="auth-fullname"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={
                        activeTab === 'claim-admin'
                          ? 'e.g. HSE Manager'
                          : 'Enter your full name'
                      }
                      className="w-full rounded-lg pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1F2A44] focus:ring-2 focus:ring-[#1F2A44]/10 transition-colors"
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-userid"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  User ID
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={activeTab === 'login' ? firstFieldRef : undefined}
                    id="auth-userid"
                    type="text"
                    autoComplete="username"
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder={
                      activeTab === 'claim-admin'
                        ? 'e.g. admin'
                        : 'Letters, numbers, dots, _ or -'
                    }
                    className="w-full rounded-lg pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1F2A44] focus:ring-2 focus:ring-[#1F2A44]/10 transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={activeTab === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      activeTab === 'login'
                        ? 'Enter your password'
                        : 'Minimum 3 characters'
                    }
                    className="w-full rounded-lg pl-10 pr-11 py-2.5 text-sm border border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1F2A44] focus:ring-2 focus:ring-[#1F2A44]/10 transition-colors"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-400 hover:text-[#1F2A44] hover:bg-slate-100 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg py-2.5 px-4 text-sm font-semibold text-white bg-[#1F2A44] hover:bg-[#2A385B] transition-colors min-h-[44px] disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                <span>
                  {submitting
                    ? 'Please wait...'
                    : activeTab === 'login'
                    ? 'Sign In'
                    : activeTab === 'signup'
                    ? 'Create Account & Sign In'
                    : 'Create Admin Account'}
                </span>
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          </div>
        </motion.section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-3.5 px-4 text-xs text-slate-500">
        <div className="max-w-[1160px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>{dashboardTitle} · {companyName}</span>
          <span>Role-Based HSE &amp; CAPA Portal</span>
        </div>
      </footer>
    </div>
  );
}
