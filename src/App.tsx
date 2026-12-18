import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  BarChart3,
  Bell,
  Camera,
  Download,
  LayoutDashboard,
  LogOut,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  TableProperties,
} from 'lucide-react';
import {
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
import { PicturesView } from './components/PicturesView';
import { SettingsAndDefinitionsView } from './components/SettingsAndDefinitionsView';
import { TrackingAndApprovalsView } from './components/TrackingAndApprovalsView';
import {
  ActivityLogEntry,
  ApprovedPicture,
  MergeSubmission,
  PublicUser,
  StagedPicture,
  SubmissionChanges,
  UserRole,
  WorkspacePayload,
} from './types/collaboration';

const ACTIVE_VIEW_SESSION_KEY = 'itswf_active_view';
const VALID_VIEWS: NavTarget[] = [
  'dashboard',
  'capa',
  'summary',
  'data',
  'pictures',
  'approvals',
  'settings',
];

const VIEW_LABELS: Record<NavTarget, string> = {
  dashboard: 'Executive Overview',
  capa: 'CAPA Dashboard',
  summary: 'KPI Summary',
  data: 'Data Registers',
  pictures: 'Hazard Pictures',
  approvals: 'Approvals & Tracking',
  settings: 'Settings & Guide',
};

function emptyStagedChanges(): SubmissionChanges {
  return {
    hours: [],
    incidents: [],
    capas: [],
    inspections: [],
    training: [],
    pictures: [],
  };
}

function getDraftSessionKey(userId: string): string {
  return `itswf_user_draft_${userId}`;
}

function loadStagedDraft(userId: string): SubmissionChanges {
  try {
    const raw = sessionStorage.getItem(getDraftSessionKey(userId));
    if (!raw) return emptyStagedChanges();
    const parsed = JSON.parse(raw) as Partial<SubmissionChanges>;
    return {
      hours: Array.isArray(parsed.hours) ? parsed.hours : [],
      incidents: Array.isArray(parsed.incidents) ? parsed.incidents : [],
      capas: Array.isArray(parsed.capas) ? parsed.capas : [],
      inspections: Array.isArray(parsed.inspections) ? parsed.inspections : [],
      training: Array.isArray(parsed.training) ? parsed.training : [],
      pictures: Array.isArray(parsed.pictures) ? parsed.pictures : [],
    };
  } catch {
    return emptyStagedChanges();
  }
}

function mergeWithDefaultDataset(raw: Partial<WorkbookDataset> | null): WorkbookDataset {
  const base = createSampleDataset();
  if (!raw || typeof raw !== 'object') return base;
  const rawSettings = raw.settings || ({} as Partial<WorkbookDataset['settings']>);
  return {
    settings: {
      ...DEFAULT_SETTINGS,
      ...rawSettings,
      uiTheme: 'navy',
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
    pictures: Array.isArray(raw.pictures) ? raw.pictures : [],
  };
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

export default function App() {
  // Auth token stored strictly in React memory (never localStorage/sessionStorage)
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [activeView, setActiveView] = useState<NavTarget>(loadInitialView);

  // Master workspace state loaded from backend storage
  const [masterDataset, setMasterDataset] = useState<WorkbookDataset>(() => createSampleDataset());
  const [viewMonthOverride, setViewMonthOverride] = useState<MonthCode | null>(null);
  const [approvedPictures, setApprovedPictures] = useState<ApprovedPicture[]>([]);
  const [submissions, setSubmissions] = useState<MergeSubmission[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [unseenPendingCount, setUnseenPendingCount] = useState(0);

  // Non-admin user staged additions stored in browser sessionStorage until Admin approval
  const [stagedChanges, setStagedChanges] = useState<SubmissionChanges>(emptyStagedChanges);

  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [submittingMerge, setSubmittingMerge] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  const mainContentRef = useRef<HTMLElement>(null);
  const adminSaveTimerRef = useRef<number | null>(null);

  const isAdmin = authSession?.user.role === 'admin';
  const dashboardTitle = masterDataset.settings.dashboardTitle?.trim() || 'ITSWF Dashboard';

  // Lock Executive Navy in DOM + sync document title
  useEffect(() => {
    const rootEl = document.documentElement;
    rootEl.dataset.theme = 'navy';
    rootEl.classList.remove('dark');
    if (!authSession) {
      document.title = `Sign In · ${dashboardTitle}`;
    } else {
      document.title = `${dashboardTitle} · ${VIEW_LABELS[activeView]}`;
    }
  }, [authSession, activeView, dashboardTitle]);

  // Persist active tab in sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(ACTIVE_VIEW_SESSION_KEY, activeView);
    } catch {
      // Ignore
    }
  }, [activeView]);

  // Load & save user's sessionStorage draft when signed in
  useEffect(() => {
    if (!authSession || authSession.user.role === 'admin') {
      setStagedChanges(emptyStagedChanges());
      return;
    }
    setStagedChanges(loadStagedDraft(authSession.user.userId));
  }, [authSession]);

  useEffect(() => {
    if (!authSession || authSession.user.role === 'admin') return;
    try {
      sessionStorage.setItem(
        getDraftSessionKey(authSession.user.userId),
        JSON.stringify(stagedChanges)
      );
    } catch {
      // Ignore quota errors
    }
  }, [stagedChanges, authSession]);

  const apiFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      if (!authSession) throw new Error('Not authenticated');
      const headers = new Headers(options.headers || {});
      headers.set('Authorization', `Bearer ${authSession.token}`);
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, { ...options, headers });
      if (res.status === 401) {
        setAuthSession(null);
        throw new Error('Session expired or revoked. Please sign in again.');
      }
      return res;
    },
    [authSession]
  );

  const refreshWorkspace = useCallback(async () => {
    if (!authSession) return;
    try {
      const res = await apiFetch('/api/workspace');
      if (!res.ok) return;
      const data = (await res.json()) as WorkspacePayload;
      setMasterDataset(mergeWithDefaultDataset(data.masterDataset));
      setApprovedPictures(Array.isArray(data.approvedPictures) ? data.approvedPictures : []);
      setSubmissions(Array.isArray(data.submissions) ? data.submissions : []);
      setActivityLog(Array.isArray(data.activityLog) ? data.activityLog : []);
      setPendingCount(data.pendingCount || 0);
      setUnseenPendingCount(data.unseenPendingCount || 0);
      if (Array.isArray(data.users)) {
        setUsers(data.users);
      }
    } catch {
      // Handled inside apiFetch on 401
    }
  }, [authSession, apiFetch]);

  useEffect(() => {
    if (!authSession) return;
    refreshWorkspace();
    const interval = window.setInterval(refreshWorkspace, 20000);
    return () => window.clearInterval(interval);
  }, [authSession, refreshWorkspace]);

  const handleLoginSuccess = (session: AuthSession) => {
    setBannerError(null);
    setBannerNotice(null);
    setViewMonthOverride(null);
    setAuthSession(session);
  };

  const handleLogout = () => {
    if (adminSaveTimerRef.current) window.clearTimeout(adminSaveTimerRef.current);
    setAuthSession(null);
    setVerification(null);
    setBannerError(null);
    setBannerNotice(null);
  };

  const navigateTo = (target: NavTarget) => {
    setActiveView(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Admin: update masterDataset locally + debounce save to backend DB
  const handleAdminUpdateMaster = useCallback(
    (next: WorkbookDataset) => {
      if (!isAdmin) return;
      const normalized = mergeWithDefaultDataset(next);
      setMasterDataset(normalized);
      if (adminSaveTimerRef.current) {
        window.clearTimeout(adminSaveTimerRef.current);
      }
      adminSaveTimerRef.current = window.setTimeout(async () => {
        try {
          const res = await apiFetch('/api/workspace', {
            method: 'PUT',
            body: JSON.stringify({ masterDataset: normalized }),
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            setBannerError(err?.error || 'Failed to save changes to database.');
          }
        } catch (e) {
          setBannerError(e instanceof Error ? e.message : 'Save error');
        }
      }, 450);
    },
    [isAdmin, apiFetch]
  );

  // Month switcher on Dashboard (Admin saves to master; Users inspect locally)
  const handleSelectMonth = (m: MonthCode) => {
    if (isAdmin) {
      setViewMonthOverride(null);
      handleAdminUpdateMaster({
        ...masterDataset,
        settings: { ...masterDataset.settings, reportingMonth: m },
      });
    } else {
      setViewMonthOverride(m);
    }
  };

  // Dataset passed to dashboards (applies user's local month inspection if selected)
  const dashboardDataset = useMemo<WorkbookDataset>(() => {
    const withPics: WorkbookDataset = {
      ...masterDataset,
      pictures: approvedPictures,
    };
    if (!isAdmin && viewMonthOverride) {
      return {
        ...withPics,
        settings: { ...withPics.settings, reportingMonth: viewMonthOverride },
      };
    }
    return withPics;
  }, [masterDataset, approvedPictures, isAdmin, viewMonthOverride]);

  const snapshot = useMemo(() => computeDashboardSnapshot(dashboardDataset), [dashboardDataset]);

  const stagedTotalCount =
    stagedChanges.hours.length +
    stagedChanges.incidents.length +
    stagedChanges.capas.length +
    stagedChanges.inspections.length +
    stagedChanges.training.length +
    stagedChanges.pictures.length;

  // User submits staged sessionStorage draft to Admin for review & merge
  const handleSubmitForApproval = async () => {
    if (!authSession || isAdmin || stagedTotalCount === 0) return;
    setSubmittingMerge(true);
    setBannerError(null);
    setBannerNotice(null);
    try {
      const res = await apiFetch('/api/submissions', {
        method: 'POST',
        body: JSON.stringify({ changes: stagedChanges }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Unable to submit merge request.');
      }
      setStagedChanges(emptyStagedChanges());
      try {
        sessionStorage.removeItem(getDraftSessionKey(authSession.user.userId));
      } catch {
        // Ignore
      }
      setBannerNotice(
        `Submitted ${data.submission?.id || 'draft'} to Admin for approval. Track read receipts in Tracking.`
      );
      await refreshWorkspace();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmittingMerge(false);
    }
  };

  // Read-receipt tracking
  const handleInspectSubmission = async (submissionId: string) => {
    try {
      const res = await apiFetch('/api/submissions', {
        method: 'PATCH',
        body: JSON.stringify({ action: 'seen', submissionId }),
      });
      if (res.ok) {
        await refreshWorkspace();
      }
    } catch {
      // Ignore transient errors
    }
  };

  const handleReviewSubmission = async (
    submissionId: string,
    decision: 'approve' | 'reject',
    adminNote?: string
  ) => {
    setBannerError(null);
    setBannerNotice(null);
    try {
      const res = await apiFetch('/api/submissions', {
        method: 'PATCH',
        body: JSON.stringify({ action: 'review', submissionId, decision, adminNote }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Review action failed.');
      }
      setBannerNotice(
        decision === 'approve'
          ? `Submission ${submissionId} approved and merged into the master workbook.`
          : `Submission ${submissionId} rejected and returned.`
      );
      await refreshWorkspace();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to process submission.');
    }
  };

  const handleDeleteSubmission = async (submissionId: string) => {
    try {
      const res = await apiFetch('/api/submissions', {
        method: 'DELETE',
        body: JSON.stringify({ submissionId }),
      });
      if (res.ok) {
        await refreshWorkspace();
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleMarkActivitySeen = async () => {
    try {
      const res = await apiFetch('/api/submissions', {
        method: 'PATCH',
        body: JSON.stringify({ action: 'seen-activity' }),
      });
      if (res.ok) {
        await refreshWorkspace();
      }
    } catch {
      // Ignore
    }
  };

  // Pictures handlers
  const handleAddStagedPicture = (pic: StagedPicture) => {
    setStagedChanges((prev) => ({
      ...prev,
      pictures: [pic, ...prev.pictures],
    }));
    setBannerNotice(`Photo "${pic.title}" staged in sessionStorage. Submit for Admin approval to merge.`);
  };

  const handleRemoveStagedPicture = (picId: string) => {
    setStagedChanges((prev) => ({
      ...prev,
      pictures: prev.pictures.filter((p) => p.id !== picId),
    }));
  };

  const handleAdminAddPicture = async (pic: StagedPicture) => {
    const res = await apiFetch('/api/pictures', {
      method: 'POST',
      body: JSON.stringify({ picture: pic }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to publish picture.');
    setBannerNotice(`Picture "${pic.title}" added to approved Excel gallery.`);
    await refreshWorkspace();
  };

  const handleAdminUpdatePicture = async (
    id: string,
    patch: Partial<Pick<ApprovedPicture, 'title' | 'category' | 'department' | 'linkedRef' | 'notes'>>
  ) => {
    const res = await apiFetch('/api/pictures', {
      method: 'PATCH',
      body: JSON.stringify({ id, ...patch }),
    });
    if (res.ok) {
      await refreshWorkspace();
    }
  };

  const handleAdminDeletePicture = async (id: string) => {
    const res = await apiFetch('/api/pictures', {
      method: 'DELETE',
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setBannerNotice('Approved picture removed.');
      await refreshWorkspace();
    }
  };

  // Admin User Management CRUD
  const handleCreateUser = async (payload: {
    name: string;
    userId: string;
    password: string;
    role: UserRole;
  }) => {
    const res = await apiFetch('/api/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to create user.');
    await refreshWorkspace();
  };

  const handleUpdateUser = async (
    id: string,
    patch: { name?: string; role?: UserRole; active?: boolean; newPassword?: string }
  ) => {
    const res = await apiFetch('/api/users', {
      method: 'PATCH',
      body: JSON.stringify({ id, ...patch }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to update user.');
    await refreshWorkspace();
  };

  const handleDeleteUser = async (id: string) => {
    const res = await apiFetch('/api/users', {
      method: 'DELETE',
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setBannerNotice('User account removed.');
      await refreshWorkspace();
    }
  };

  // Admin-only Workbook Export & Verification
  const safeFilePrefix =
    dashboardTitle.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'ITSWF_Dashboard';
  const exportFileName = `${safeFilePrefix}_HSE_CAPA_${masterDataset.settings.reportingYear}.xlsx`;

  const handleDownloadXlsx = async () => {
    if (!isAdmin) return;
    setDownloading(true);
    setBannerError(null);
    try {
      const res = await apiFetch('/api/export-workbook', {
        method: 'POST',
        body: JSON.stringify({ ...masterDataset, pictures: approvedPictures }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || 'Failed to generate workbook');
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
      setBannerError(err instanceof Error ? err.message : 'Download failed');
    } finally {
      setDownloading(false);
    }
  };

  const handleRunVerify = async () => {
    if (!isAdmin) return;
    setVerifying(true);
    try {
      const res = await apiFetch('/api/verify-workbook', {
        method: 'POST',
        body: JSON.stringify({ ...masterDataset, pictures: approvedPictures }),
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
    if (!isAdmin) return;
    const fresh = createSampleDataset();
    fresh.settings.uiTheme = 'navy';
    handleAdminUpdateMaster(fresh);
  };

  if (!authSession) {
    return (
      <MotionConfig reducedMotion="user">
        <LoginView
          dashboardTitle={dashboardTitle}
          companyName={masterDataset.settings.companyName}
          siteName={masterDataset.settings.siteName}
          onLoginSuccess={handleLoginSuccess}
        />
      </MotionConfig>
    );
  }

  const desktopNavItems: {
    id: NavTarget;
    label: string;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Overview' },
    { id: 'capa', label: 'CAPA' },
    { id: 'summary', label: 'KPIs' },
    { id: 'data', label: 'Registers' },
    { id: 'pictures', label: 'Pictures', badge: approvedPictures.length || undefined },
    {
      id: 'approvals',
      label: isAdmin ? 'Approvals' : 'Tracking',
      badge: isAdmin ? pendingCount || undefined : undefined,
    },
    { id: 'settings', label: 'Settings' },
  ];

  const mobileBottomNav: {
    id: NavTarget;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'dashboard', shortLabel: 'Overview', icon: LayoutDashboard },
    { id: 'capa', shortLabel: 'CAPA', icon: ShieldAlert },
    { id: 'data', shortLabel: 'Data', icon: TableProperties },
    { id: 'pictures', shortLabel: 'Photos', icon: Camera },
    {
      id: 'approvals',
      shortLabel: isAdmin ? 'Approve' : 'Track',
      icon: Bell,
      badge: isAdmin ? pendingCount || undefined : undefined,
    },
  ];

  const sparklineCount = 31 + (masterDataset.settings.customKpis?.length || 0);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
        {/* Crisp Light Architectural Header with Executive Navy Brand Ink */}
        <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-20">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => navigateTo('dashboard')}
              className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left group"
            >
              <span className="w-7 h-7 rounded-lg bg-[#1F2A44] text-white inline-flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <span className="text-sm sm:text-base font-bold tracking-tight text-[#1F2A44]">
                {dashboardTitle}
              </span>
            </button>

            <nav aria-label="Primary sections" className="hidden lg:flex items-center gap-6 text-sm">
              {desktopNavItems.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`relative whitespace-nowrap shrink-0 py-4 inline-flex items-center gap-1.5 transition-colors ${
                      isActive
                        ? 'text-[#1F2A44] font-semibold'
                        : 'text-slate-500 hover:text-[#1F2A44] font-medium'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-num leading-none font-bold ${
                          item.id === 'approvals'
                            ? 'bg-[#DC2626] text-white'
                            : 'bg-slate-100 text-[#1F2A44]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                    {isActive && (
                      <motion.span
                        layoutId="desktop-nav-underline"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute left-0 right-0 bottom-0 h-0.5 bg-[#1F2A44]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              {/* Compact Tablet/Mobile quick actions for KPIs & Settings */}
              <button
                type="button"
                onClick={() => navigateTo('summary')}
                aria-label="KPI Summary"
                className={`lg:hidden p-2 rounded-lg border transition-colors ${
                  activeView === 'summary'
                    ? 'bg-[#1F2A44] text-white border-[#1F2A44]'
                    : 'bg-white text-slate-600 border-slate-200 hover:text-[#1F2A44]'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateTo('settings')}
                aria-label="Settings and Guide"
                className={`lg:hidden p-2 rounded-lg border transition-colors ${
                  activeView === 'settings'
                    ? 'bg-[#1F2A44] text-white border-[#1F2A44]'
                    : 'bg-white text-slate-600 border-slate-200 hover:text-[#1F2A44]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>

              {isAdmin ? (
                <button
                  type="button"
                  onClick={handleDownloadXlsx}
                  disabled={downloading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#1F2A44] text-white hover:bg-[#2A385B] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 min-h-[36px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloading ? 'Building...' : 'Download .xlsx'}</span>
                </button>
              ) : stagedTotalCount > 0 ? (
                <button
                  type="button"
                  onClick={handleSubmitForApproval}
                  disabled={submittingMerge}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#16A34A] text-white hover:bg-[#15803D] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 min-h-[36px]"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submittingMerge ? 'Sending...' : `Submit (${stagedTotalCount})`}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigateTo('approvals')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-[#1F2A44] hover:bg-slate-50 whitespace-nowrap shrink-0 min-h-[36px]"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Track Submissions</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main
          ref={mainContentRef}
          className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-5 pb-24 lg:pb-10 space-y-6"
        >
          {/* Unboxed Typographic Context Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 border-b border-slate-200 pb-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="font-semibold text-[#1F2A44]">{VIEW_LABELS[activeView]}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{exportFileName}</span>
              <span aria-hidden="true">·</span>
              <span>{approvedPictures.length} Photos</span>
              <span aria-hidden="true">·</span>
              <span>{sparklineCount} Sparklines</span>
              {isAdmin && unseenPendingCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => navigateTo('approvals')}
                    className="font-semibold text-[#DC2626] hover:underline"
                  >
                    {unseenPendingCount} Unseen Request{unseenPendingCount === 1 ? '' : 's'}
                  </button>
                </>
              )}
              {verification && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num text-[#16A34A] font-semibold">
                    {verification.totalFormulasEvaluated} Formulas OK
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3">
              <span className="text-xs text-slate-600">
                <strong className="text-[#1F2A44] font-semibold">{authSession.user.name}</strong> ·{' '}
                <span className="uppercase font-mono-num text-[11px]">{authSession.user.role}</span>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-[#1F2A44] whitespace-nowrap transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {bannerError && (
            <div className="rounded-xl border border-red-200 bg-red-50 text-[#DC2626] px-4 py-3 text-xs font-medium flex items-center justify-between gap-2">
              <span>{bannerError}</span>
              <button type="button" onClick={() => setBannerError(null)} className="font-semibold hover:underline">
                Dismiss
              </button>
            </div>
          )}

          {bannerNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 text-[#16A34A] px-4 py-3 text-xs font-medium flex items-center justify-between gap-2">
              <span>{bannerNotice}</span>
              <button type="button" onClick={() => setBannerNotice(null)} className="font-semibold hover:underline">
                Dismiss
              </button>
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
                  dataset={dashboardDataset}
                  snapshot={snapshot}
                  onSelectMonth={handleSelectMonth}
                  onNavigate={navigateTo}
                />
              )}
              {activeView === 'capa' && (
                <CapaDashboardView dataset={dashboardDataset} snapshot={snapshot} />
              )}
              {activeView === 'summary' && (
                <KpiSummaryView dataset={dashboardDataset} snapshot={snapshot} />
              )}
              {activeView === 'data' && (
                <DataRegistersView
                  userRole={authSession.user.role}
                  dataset={masterDataset}
                  stagedChanges={stagedChanges}
                  submittingMerge={submittingMerge}
                  onUpdateDataset={handleAdminUpdateMaster}
                  onUpdateStagedChanges={setStagedChanges}
                  onSubmitForApproval={handleSubmitForApproval}
                  onResetSample={handleResetSample}
                />
              )}
              {activeView === 'pictures' && (
                <PicturesView
                  user={authSession.user}
                  dataset={masterDataset}
                  approvedPictures={approvedPictures}
                  stagedPictures={stagedChanges.pictures}
                  stagedTotalCount={stagedTotalCount}
                  submittingMerge={submittingMerge}
                  onAddStagedPicture={handleAddStagedPicture}
                  onRemoveStagedPicture={handleRemoveStagedPicture}
                  onSubmitForApproval={handleSubmitForApproval}
                  onAdminAddPicture={handleAdminAddPicture}
                  onAdminUpdatePicture={handleAdminUpdatePicture}
                  onAdminDeletePicture={handleAdminDeletePicture}
                />
              )}
              {activeView === 'approvals' && (
                <TrackingAndApprovalsView
                  currentUser={authSession.user}
                  submissions={submissions}
                  activityLog={activityLog}
                  users={users}
                  pendingCount={pendingCount}
                  unseenPendingCount={unseenPendingCount}
                  onInspectSubmission={handleInspectSubmission}
                  onReviewSubmission={handleReviewSubmission}
                  onDeleteSubmission={handleDeleteSubmission}
                  onMarkActivitySeen={handleMarkActivitySeen}
                  onCreateUser={handleCreateUser}
                  onUpdateUser={handleUpdateUser}
                  onDeleteUser={handleDeleteUser}
                />
              )}
              {activeView === 'settings' && (
                <SettingsAndDefinitionsView
                  currentUser={authSession.user}
                  dataset={masterDataset}
                  verification={verification}
                  verifying={verifying}
                  onUpdateDataset={handleAdminUpdateMaster}
                  onRunVerify={handleRunVerify}
                  onLogout={handleLogout}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Footer */}
        <footer className="border-t border-slate-200 bg-white py-3.5 px-4 sm:px-6 pb-20 lg:pb-3.5 text-xs text-slate-500">
          <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>
              {dashboardTitle} · {masterDataset.settings.companyName} · {masterDataset.settings.siteName}
            </span>
            <span>
              {isAdmin
                ? 'Admin Access: Master CRUD, Approvals & Merged .xlsx Export'
                : 'Team Access: Session Staging, Hazard Photos & Read-Receipt Tracking'}
            </span>
          </div>
        </footer>

        {/* Thumb-Friendly Mobile Bottom Navigation Bar (56px height) */}
        <nav
          aria-label="Mobile sections"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5"
        >
          {mobileBottomNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[#1F2A44] font-semibold' : 'text-slate-500'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-indicator"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute top-0 left-3 right-3 h-0.5 bg-[#1F2A44]"
                  />
                )}
                <div className="relative">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 px-1 rounded-full text-[9px] font-mono-num bg-[#DC2626] text-white leading-tight">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="whitespace-nowrap leading-none">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </MotionConfig>
  );
}
