import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, User, UserPlus } from 'lucide-react';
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
        // Ignore network errors; fallback to standard login screen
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
    <div className="min-h-screen flex flex-col justify-between bg-[#F4F6F9] text-slate-900">
      {/* Executive Navy Top Bar */}
      <header className="bg-[#1F2A44] text-white border-b border-[#141C30]">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 flex items-center justify-center bg-white/10 border border-white/20 text-white shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight text-white truncate">
                {dashboardTitle}
              </div>
              <div className="text-[11px] text-slate-300 truncate">
                {companyName} · {siteName}
              </div>
            </div>
          </div>
          <span className="text-[11px] font-medium text-slate-300 hidden sm:inline">
            Executive Navy Workspace
          </span>
        </div>
      </header>

      {/* Centered Tabbed Auth Card Only */}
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
          className="w-full max-w-[440px] bg-white border border-slate-300 shadow-sm"
        >
          {/* Tab Switcher */}
          <div className="grid grid-cols-2 border-b border-slate-300 bg-[#EEF2F7]">
            <button
              type="button"
              onClick={() => setActiveTab('login')}
              className={`py-3 px-4 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                activeTab === 'login'
                  ? 'bg-white text-[#1F2A44] border-[#1F2A44]'
                  : 'text-slate-600 border-transparent hover:text-[#1F2A44]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Login</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('signup')}
              className={`py-3 px-4 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                activeTab === 'signup'
                  ? 'bg-white text-[#1F2A44] border-[#1F2A44]'
                  : 'text-slate-600 border-transparent hover:text-[#1F2A44]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Sign Up</span>
            </button>
          </div>

          {!adminConfigured && !checkingStatus && (
            <div className="bg-[#EEF2F7] border-b border-slate-300 px-5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#1F2A44]">
                Initial setup: Claim the single Admin account first.
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('claim-admin')}
                className={`text-[11px] font-semibold px-2.5 py-1 border transition-colors ${
                  activeTab === 'claim-admin'
                    ? 'bg-[#1F2A44] text-white border-[#1F2A44]'
                    : 'bg-white text-[#1F2A44] border-[#1F2A44] hover:bg-[#1F2A44] hover:text-white'
                }`}
              >
                Admin Setup
              </button>
            </div>
          )}

          <div className="p-6 sm:p-8">
            <div className="mb-5">
              <h1 className="text-xl font-bold text-[#1F2A44] tracking-tight">
                {activeTab === 'login'
                  ? 'Sign In to Your Account'
                  : activeTab === 'signup'
                  ? 'Create Team Member Account'
                  : 'Claim Admin Account'}
              </h1>
              <p className="text-xs text-slate-600 mt-1">
                {activeTab === 'login'
                  ? 'Enter your User ID and password to access the HSE portal.'
                  : activeTab === 'signup'
                  ? 'Register with your Name, User ID, and Password to submit HSE data and pictures for Admin approval.'
                  : 'Set up the primary Admin credentials to manage users, approve merges, and export the master Excel file.'}
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-4 border border-[#C62828] bg-[#FDECEA] text-[#C62828] px-3.5 py-2.5 text-xs font-medium"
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
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={firstFieldRef}
                      id="auth-fullname"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 bg-[#F2F4F7] text-slate-900 focus:outline-none focus:bg-white focus:border-[#1F2A44] focus:ring-1 focus:ring-[#1F2A44]"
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
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 bg-[#F2F4F7] text-slate-900 focus:outline-none focus:bg-white focus:border-[#1F2A44] focus:ring-1 focus:ring-[#1F2A44]"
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
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={activeTab === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      activeTab === 'login'
                        ? 'Enter your password'
                        : 'Minimum 4 characters'
                    }
                    className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 bg-[#F2F4F7] text-slate-900 focus:outline-none focus:bg-white focus:border-[#1F2A44] focus:ring-1 focus:ring-[#1F2A44]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#1F2A44]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1F2A44] hover:bg-[#2C3A5C] transition-colors min-h-[44px] disabled:opacity-60"
              >
                {submitting
                  ? 'Please wait...'
                  : activeTab === 'login'
                  ? 'Sign In'
                  : activeTab === 'signup'
                  ? 'Create Account & Sign In'
                  : 'Create Admin Account'}
              </button>
            </form>
          </div>
        </motion.section>
      </main>

      <footer className="border-t border-slate-300 bg-white py-3 px-4 text-xs text-slate-500">
        <div className="max-w-[1100px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>{dashboardTitle} · {companyName}</span>
          <span>Role-Based HSE &amp; CAPA Portal</span>
        </div>
      </footer>
    </div>
  );
}
