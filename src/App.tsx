import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  BarChart3,
  Download,
  LayoutDashboard,
  LogOut,
  ShieldAlert,
  SlidersHorizontal,
  TableProperties,
} from 'lucide-react';
import {
  CorporateThemeId,
  DEFAULT_SETTINGS,
  MonthCode,
  WorkbookDataset,
  createSampleDataset,
} from './data/hseSampleData';
import { computeDashboardSnapshot } from './data/kpiCalculator';
import type { VerificationResult } from './excel/verifyWorkbook';
import { CapaDashboardView } from './components/CapaDashboardView';
import { DataRegistersView } from './components/DataRegistersView';
import { ExecutiveDashboardView, NavTarget } from './components/ExecutiveDashboardView';
import { KpiSummaryView } from './components/KpiSummaryView';
import { AuthSession, LoginView } from './components/LoginView';
import { SettingsAndDefinitionsView } from './components/SettingsAndDefinitionsView';

const DATASET_SESSION_KEY = 'itswf_hse_dataset_session';
const AUTH_SESSION_KEY = 'itswf_auth_session';
const ACTIVE_VIEW_SESSION_KEY = 'itswf_active_view';
const THEME_SESSION_KEY = 'itswf_ui_theme';

const VIEW_LABELS: Record<NavTarget, string> = {
  dashboard: 'Executive Overview',
  capa: 'CAPA Dashboard',
  summary: 'KPI Summary',
  data: 'Data Registers',
  settings: 'Settings & Guide',
};

const VALID_THEMES: CorporateThemeId[] = ['navy', 'slate', 'emerald', 'dark'];
const VALID_VIEWS: NavTarget[] = ['dashboard', 'capa', 'summary', 'data', 'settings'];

function mergeWithDefaultDataset(raw: Partial<WorkbookDataset> | null): WorkbookDataset {
  const base = createSampleDataset();
  if (!raw || typeof raw !== 'object') return base;
  const rawSettings = raw.settings || ({} as Partial<WorkbookDataset['settings']>);
  return {
    settings: {
      ...DEFAULT_SETTINGS,
      ...rawSettings,
      targets: {
        ...DEFAULT_SETTINGS.targets,
        ...(rawSettings.targets || {}),
      },
      customLists: {
        ...DEFAULT_SETTINGS.customLists,
        ...(rawSettings.customLists || {}),
      },
      kpiFormulaOverrides: {
        ...DEFAULT_SETTINGS.kpiFormulaOverrides,
        ...(rawSettings.kpiFormulaOverrides || {}),
      },
      customKpis: Array.isArray(rawSettings.customKpis)
        ? rawSettings.customKpis
        : DEFAULT_SETTINGS.customKpis,
    },
    hours: Array.isArray(raw.hours) ? raw.hours : base.hours,
    incidents: Array.isArray(raw.incidents) ? raw.incidents : base.incidents,
    capas: Array.isArray(raw.capas) ? raw.capas : base.capas,
    inspections: Array.isArray(raw.inspections) ? raw.inspections : base.inspections,
    training: Array.isArray(raw.training) ? raw.training : base.training,
  };
}

function loadInitialDataset(): WorkbookDataset {
  try {
    const saved = sessionStorage.getItem(DATASET_SESSION_KEY);
    if (saved) {
      return mergeWithDefaultDataset(JSON.parse(saved) as Partial<WorkbookDataset>);
    }
  } catch {
    // Ignore invalid sessionStorage state
  }
  return createSampleDataset();
}

function loadInitialAuth(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed && parsed.authenticated && parsed.username === 'admin') {
      return parsed;
    }
  } catch {
    // Ignore invalid auth JSON
  }
  return null;
}

function loadInitialView(): NavTarget {
  try {
    const raw = sessionStorage.getItem(ACTIVE_VIEW_SESSION_KEY) as NavTarget | null;
    if (raw && VALID_VIEWS.includes(raw)) return raw;
  } catch {
    // Ignore
  }
  return 'dashboard';
}

function loadInitialTheme(datasetTheme?: CorporateThemeId): CorporateThemeId {
  try {
    const raw = sessionStorage.getItem(THEME_SESSION_KEY) as CorporateThemeId | null;
    if (raw && VALID_THEMES.includes(raw)) return raw;
  } catch {
    // Ignore
  }
  if (datasetTheme && VALID_THEMES.includes(datasetTheme)) return datasetTheme;
  return 'navy';
}

export default function App() {
  const [authSession, setAuthSession] = useState<AuthSession | null>(loadInitialAuth);
  const [dataset, setDataset] = useState<WorkbookDataset>(loadInitialDataset);
  const [activeView, setActiveView] = useState<NavTarget>(loadInitialView);
  const [uiTheme, setUiTheme] = useState<CorporateThemeId>(() =>
    loadInitialTheme(dataset.settings.uiTheme)
  );
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const mainContentRef = useRef<HTMLElement>(null);

  // Sync dataset into sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(DATASET_SESSION_KEY, JSON.stringify(dataset));
    } catch {
      // Ignore quota errors
    }
  }, [dataset]);

  // Sync active view into sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(ACTIVE_VIEW_SESSION_KEY, activeView);
    } catch {
      // Ignore
    }
  }, [activeView]);

  // Keep dataset.settings.uiTheme aligned when changed
  const handleChangeTheme = (nextTheme: CorporateThemeId) => {
    setUiTheme(nextTheme);
    setDataset((prev) => ({
      ...prev,
      settings: { ...prev.settings, uiTheme: nextTheme },
    }));
    try {
      sessionStorage.setItem(THEME_SESSION_KEY, nextTheme);
    } catch {
      // Ignore
    }
  };

  // Sync theme if changed via Settings view
  useEffect(() => {
    if (dataset.settings.uiTheme && dataset.settings.uiTheme !== uiTheme && VALID_THEMES.includes(dataset.settings.uiTheme)) {
      setUiTheme(dataset.settings.uiTheme);
      try {
        sessionStorage.setItem(THEME_SESSION_KEY, dataset.settings.uiTheme);
      } catch {
        // Ignore
      }
    }
  }, [dataset.settings.uiTheme, uiTheme]);

  // Real DOM Manipulation: apply theme attributes, dark mode class, and document title
  const dashboardTitle = dataset.settings.dashboardTitle?.trim() || 'ITSWF Dashboard';
  useEffect(() => {
    const rootEl = document.documentElement;
    rootEl.dataset.theme = uiTheme;
    rootEl.classList.toggle('dark', uiTheme === 'dark');

    if (!authSession) {
      document.title = `Sign In · ${dashboardTitle}`;
    } else {
      document.title = `${dashboardTitle} · ${VIEW_LABELS[activeView]}`;
    }
  }, [uiTheme, authSession, activeView, dashboardTitle]);

  // Fetch initial workbook audit once authenticated
  useEffect(() => {
    if (!authSession) return;
    fetch('/api/workbook-data')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.verification) {
          setVerification(data.verification);
        }
      })
      .catch(() => {
        // Fallback silently; client dataset is already initialized
      });
  }, [authSession]);

  const handleLoginSuccess = (session: AuthSession) => {
    setAuthSession(session);
    try {
      sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore
    }
  };

  const handleLogout = () => {
    setAuthSession(null);
    try {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
    } catch {
      // Ignore
    }
  };

  const navigateTo = (target: NavTarget) => {
    setActiveView(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const snapshot = useMemo(() => computeDashboardSnapshot(dataset), [dataset]);
  const safeFilePrefix =
    dashboardTitle.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'ITSWF_Dashboard';
  const exportFileName = `${safeFilePrefix}_HSE_CAPA_${dataset.settings.reportingYear}.xlsx`;

  const handleSelectMonth = (m: MonthCode) => {
    setDataset((prev) => ({
      ...prev,
      settings: { ...prev.settings, reportingMonth: m },
    }));
  };

  const handleDownloadXlsx = async () => {
    setDownloading(true);
    setExportError(null);
    try {
      const res = await fetch('/api/export-workbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dataset),
      });
      if (!res.ok) {
        throw new Error('Failed to generate workbook');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = exportFileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Download failed');
    } finally {
      setDownloading(false);
    }
  };

  const handleRunVerify = async () => {
    setVerifying(true);
    try {
      const res = await fetch('/api/verify-workbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dataset),
      });
      if (res.ok) {
        const data = (await res.json()) as VerificationResult;
        setVerification(data);
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleResetSample = () => {
    const fresh = createSampleDataset();
    fresh.settings.uiTheme = uiTheme;
    setDataset(fresh);
    try {
      sessionStorage.removeItem(DATASET_SESSION_KEY);
    } catch {
      // Ignore
    }
  };

  if (!authSession) {
    return (
      <MotionConfig reducedMotion="user">
        <LoginView
          dashboardTitle={dashboardTitle}
          companyName={dataset.settings.companyName}
          siteName={dataset.settings.siteName}
          theme={uiTheme}
          onChangeTheme={handleChangeTheme}
          onLoginSuccess={handleLoginSuccess}
        />
      </MotionConfig>
    );
  }

  const navItems: {
    id: NavTarget;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: dashboardTitle, shortLabel: 'ITSWF', icon: LayoutDashboard },
    { id: 'capa', label: 'CAPA Dashboard', shortLabel: 'CAPA', icon: ShieldAlert },
    { id: 'summary', label: 'KPI Summary', shortLabel: 'KPIs', icon: BarChart3 },
    { id: 'data', label: 'Data Registers', shortLabel: 'Data', icon: TableProperties },
    { id: 'settings', label: 'Settings & Guide', shortLabel: 'Settings', icon: SlidersHorizontal },
  ];

  const sparklineCount = 31 + (dataset.settings.customKpis?.length || 0);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[var(--canvas-bg)] text-slate-900 dark:text-slate-100 flex flex-col">
        {/* Clean 3-Zone Corporate Top Bar */}
        <header className="bg-white dark:bg-slate-900 border-b border-[var(--border-color)] sticky top-0 z-20">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => navigateTo('dashboard')}
              className="text-sm sm:text-base font-bold tracking-tight text-[var(--brand-primary)] dark:text-white whitespace-nowrap shrink-0 text-left"
            >
              {dashboardTitle}
            </button>

            <nav aria-label="Primary sections" className="hidden md:flex items-center gap-6 text-sm font-medium">
              {navItems.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`relative whitespace-nowrap shrink-0 py-2 transition-colors ${
                      isActive
                        ? 'text-[var(--brand-primary)] dark:text-blue-400 font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <motion.span
                        layoutId="desktop-nav-underline"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute left-0 right-0 bottom-0 h-0.5 bg-[var(--brand-primary)] dark:bg-blue-400"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={handleDownloadXlsx}
                disabled={downloading}
                className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 min-h-[36px]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloading ? 'Building...' : 'Download .xlsx'}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main
          ref={mainContentRef}
          className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 sm:py-5 pb-24 md:pb-8 space-y-5"
        >
          {/* Uncluttered Workspace Utility Strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400 border-b border-[var(--border-color)] pb-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-[var(--brand-primary)] dark:text-slate-100">
                {exportFileName}
              </span>
              <span aria-hidden="true">·</span>
              <span>11 Worksheets</span>
              <span aria-hidden="true">·</span>
              <span>5 Tables</span>
              <span aria-hidden="true">·</span>
              <span>12 Charts</span>
              <span aria-hidden="true">·</span>
              <span>{sparklineCount} Sparklines</span>
              {verification && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num text-[#2E7D32] dark:text-emerald-400 font-semibold">
                    {verification.totalFormulasEvaluated} Formulas OK
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5">
              <label htmlFor="workspace-theme-select" className="sr-only">
                Workspace Theme
              </label>
              <select
                id="workspace-theme-select"
                value={uiTheme}
                onChange={(e) => handleChangeTheme(e.target.value as CorporateThemeId)}
                className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-2.5 py-1 text-xs font-medium focus:outline-none"
              >
                <option value="navy">Theme: Executive Navy</option>
                <option value="slate">Theme: Industrial Slate</option>
                <option value="emerald">Theme: Safety Emerald</option>
                <option value="dark">Theme: Midnight Dark</option>
              </select>

              <a
                href="/api/download-workbook"
                download={exportFileName}
                className="text-[var(--brand-primary)] dark:text-blue-400 underline font-semibold hover:opacity-80 whitespace-nowrap"
              >
                Direct File
              </a>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out ({authSession.username})</span>
              </button>
            </div>
          </div>

          {exportError && (
            <div className="border border-[#C62828] bg-[#FDECEA] dark:bg-red-950/60 text-[#C62828] dark:text-red-300 px-4 py-2 text-xs font-medium">
              Export error: {exportError}
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeView === 'dashboard' && (
                <ExecutiveDashboardView
                  dataset={dataset}
                  snapshot={snapshot}
                  onSelectMonth={handleSelectMonth}
                  onNavigate={navigateTo}
                />
              )}
              {activeView === 'capa' && (
                <CapaDashboardView dataset={dataset} snapshot={snapshot} />
              )}
              {activeView === 'summary' && (
                <KpiSummaryView dataset={dataset} snapshot={snapshot} />
              )}
              {activeView === 'data' && (
                <DataRegistersView
                  dataset={dataset}
                  onUpdateDataset={setDataset}
                  onResetSample={handleResetSample}
                />
              )}
              {activeView === 'settings' && (
                <SettingsAndDefinitionsView
                  dataset={dataset}
                  verification={verification}
                  verifying={verifying}
                  onUpdateDataset={setDataset}
                  onRunVerify={handleRunVerify}
                  onChangeTheme={handleChangeTheme}
                  onLogout={handleLogout}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Desktop Footer (hidden above mobile bottom nav clearance) */}
        <footer className="border-t border-[var(--border-color)] bg-white dark:bg-slate-900 py-3 px-4 sm:px-6 pb-20 md:pb-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>
              {dashboardTitle} · {dataset.settings.companyName} · {dataset.settings.siteName}
            </span>
            <span>
              {dataset.settings.excelProtectionEnabled ? (
                <>
                  Sheet protection password:{' '}
                  <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-200">
                    hse2026
                  </span>{' '}
                  · Data &amp; Settings unlocked
                </>
              ) : (
                'Excel export unlocked: Charts, cards & all data tables editable directly in Excel'
              )}
            </span>
          </div>
        </footer>

        {/* Thumb-Friendly Mobile Bottom Navigation Bar (no congested menus or horizontal scrollbar) */}
        <nav
          aria-label="Mobile sections"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-[var(--border-color)] grid grid-cols-5"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'text-[var(--brand-primary)] dark:text-blue-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-indicator"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute top-0 left-3 right-3 h-0.5 bg-[var(--brand-primary)] dark:bg-blue-400"
                  />
                )}
                <Icon className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap leading-none">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </MotionConfig>
  );
}
