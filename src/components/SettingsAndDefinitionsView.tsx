import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LogOut } from 'lucide-react';
import {
  CustomKpiDef,
  CustomLookupLists,
  KPI_DEFINITIONS,
  MONTHS,
  MonthCode,
  WorkbookDataset,
  WorkbookTargets,
} from '../data/hseSampleData';
import { PublicUser } from '../types/collaboration';
import {
  DEFAULT_EXCEL_HELPER_ROWS,
  FORMULA_VARIABLES,
  computeDashboardSnapshot,
  evaluateCustomFormula,
  translateCustomFormulaToExcel,
} from '../data/kpiCalculator';
import type { VerificationResult } from '../excel/verifyWorkbook';
import { formatCustomKpiValue } from './ExecutiveDashboardView';

type SettingsSubTab = 'general' | 'targets' | 'lists' | 'formulas' | 'guide';

const SETTINGS_TAB_KEY = 'itswf_settings_tab';
const VALID_SETTINGS_TABS: SettingsSubTab[] = ['general', 'targets', 'lists', 'formulas', 'guide'];

function loadInitialSettingsTab(): SettingsSubTab {
  try {
    const saved = sessionStorage.getItem(SETTINGS_TAB_KEY) as SettingsSubTab | null;
    if (saved && VALID_SETTINGS_TABS.includes(saved)) return saved;
  } catch {
    // Ignore
  }
  return 'general';
}

const OVERRIDABLE_CORE_KPIS: {
  id: 'KPI-05' | 'KPI-06' | 'KPI-07' | 'KPI-08';
  defaultName: string;
  defaultUnit: string;
  defaultExpr: string;
}[] = [
  { id: 'KPI-05', defaultName: 'LTIFR', defaultUnit: 'Rate / LTIFR Basis', defaultExpr: 'LTI * LTIFRBasis / ManHours' },
  { id: 'KPI-06', defaultName: 'TRIR (Total Recordable Rate)', defaultUnit: 'Rate / Basis', defaultExpr: 'Recordable * Basis / ManHours' },
  { id: 'KPI-07', defaultName: 'DART Rate', defaultUnit: 'Rate / Basis', defaultExpr: 'DART * Basis / ManHours' },
  { id: 'KPI-08', defaultName: 'Severity Rate', defaultUnit: 'Days / Basis', defaultExpr: 'LostDays * Basis / ManHours' },
];

const LIST_META: { key: keyof CustomLookupLists; title: string; placeholder: string }[] = [
  { key: 'departments', title: 'Departments', placeholder: 'e.g. R&D Lab' },
  { key: 'owners', title: 'CAPA Owners', placeholder: 'e.g. A. Khan' },
  { key: 'rootCauses', title: 'Root Cause Categories', placeholder: 'e.g. Contractor Control' },
  { key: 'capaSources', title: 'CAPA Sources', placeholder: 'e.g. Gemba Walk' },
];

export function SettingsAndDefinitionsView({
  currentUser,
  dataset,
  verification,
  verifying,
  onUpdateDataset,
  onRunVerify,
  onLogout,
}: {
  currentUser: PublicUser;
  dataset: WorkbookDataset;
  verification: VerificationResult | null;
  verifying: boolean;
  onUpdateDataset: (next: WorkbookDataset) => void;
  onRunVerify: () => void;
  onLogout?: () => void;
}) {
  const isAdmin = currentUser.role === 'admin';
  const { settings } = dataset;
  const snapshot = useMemo(() => computeDashboardSnapshot(dataset), [dataset]);
  const basis = settings.standardHoursBasis || 200000;
  const ltifrBasis = settings.ltifrBasis || 1000000;

  const [subTab, setSubTab] = useState<SettingsSubTab>(loadInitialSettingsTab);
  const [showAllTargets, setShowAllTargets] = useState(true);
  const [newListValue, setNewListValue] = useState<Record<keyof CustomLookupLists, string>>({
    departments: '',
    owners: '',
    rootCauses: '',
    capaSources: '',
  });

  const [editingKpiIdx, setEditingKpiIdx] = useState<number | null>(null);
  const [ckName, setCkName] = useState('');
  const [ckCategory, setCkCategory] = useState<CustomKpiDef['category']>('Custom');
  const [ckUnit, setCkUnit] = useState('%');
  const [ckNumFmt, setCkNumFmt] = useState<CustomKpiDef['numFmt']>('0.0%');
  const [ckTarget, setCkTarget] = useState<string>('0.10');
  const [ckDirection, setCkDirection] = useState<CustomKpiDef['direction']>('Lower is better');
  const [ckFormulaExpr, setCkFormulaExpr] = useState('OvertimeHours / ManHours');
  const [activeFormulaTarget, setActiveFormulaTarget] = useState<'new_custom' | string>('new_custom');

  useEffect(() => {
    try {
      sessionStorage.setItem(SETTINGS_TAB_KEY, subTab);
    } catch {
      // Ignore
    }
  }, [subTab]);

  const updateSettings = (patch: Partial<typeof settings>) => {
    if (!isAdmin) return;
    onUpdateDataset({
      ...dataset,
      settings: { ...settings, ...patch, uiTheme: 'navy' },
    });
  };

  const updateTarget = (key: keyof WorkbookTargets, val: number) => {
    if (!isAdmin) return;
    onUpdateDataset({
      ...dataset,
      settings: {
        ...settings,
        uiTheme: 'navy',
        targets: { ...settings.targets, [key]: Number.isFinite(val) ? val : 0 },
      },
    });
  };

  const addListItem = (listKey: keyof CustomLookupLists) => {
    if (!isAdmin) return;
    const raw = (newListValue[listKey] || '').trim();
    if (!raw) return;
    const currentList = settings.customLists?.[listKey] || [];
    if (currentList.some((x) => x.toLowerCase() === raw.toLowerCase())) {
      setNewListValue((p) => ({ ...p, [listKey]: '' }));
      return;
    }
    updateSettings({
      customLists: {
        ...settings.customLists,
        [listKey]: [...currentList, raw],
      },
    });
    setNewListValue((p) => ({ ...p, [listKey]: '' }));
  };

  const removeListItem = (listKey: keyof CustomLookupLists, idx: number) => {
    if (!isAdmin) return;
    const currentList = settings.customLists?.[listKey] || [];
    if (currentList.length <= 1) return;
    updateSettings({
      customLists: {
        ...settings.customLists,
        [listKey]: currentList.filter((_, i) => i !== idx),
      },
    });
  };

  const updateCoreOverride = (
    kpiId: string,
    patch: { name?: string; unit?: string; formulaExpr?: string } | null
  ) => {
    if (!isAdmin) return;
    const nextOverrides = { ...(settings.kpiFormulaOverrides || {}) };
    if (patch === null) {
      delete nextOverrides[kpiId];
    } else {
      nextOverrides[kpiId] = { ...(nextOverrides[kpiId] || {}), ...patch };
    }
    updateSettings({ kpiFormulaOverrides: nextOverrides });
  };

  const insertToken = (token: string) => {
    if (!isAdmin) return;
    if (activeFormulaTarget === 'new_custom') {
      setCkFormulaExpr((prev) => (prev.trim() ? `${prev.trim()} ${token}` : token));
    } else {
      const cur = settings.kpiFormulaOverrides?.[activeFormulaTarget]?.formulaExpr || '';
      updateCoreOverride(activeFormulaTarget, {
        formulaExpr: cur.trim() ? `${cur.trim()} ${token}` : token,
      });
    }
  };

  const startEditCustomKpi = (idx: number) => {
    if (!isAdmin) return;
    const ck = settings.customKpis[idx];
    if (!ck) return;
    setEditingKpiIdx(idx);
    setCkName(ck.name);
    setCkCategory(ck.category);
    setCkUnit(ck.unit);
    setCkNumFmt(ck.numFmt);
    setCkTarget(ck.target === null ? '' : String(ck.target));
    setCkDirection(ck.direction);
    setCkFormulaExpr(ck.formulaExpr);
    setActiveFormulaTarget('new_custom');
  };

  const handleSaveCustomKpi = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!ckName.trim() || !ckFormulaExpr.trim()) return;
    const list = [...(settings.customKpis || [])];
    const parsedTarget = ckTarget.trim() === '' ? null : Number(ckTarget);
    const id =
      editingKpiIdx !== null && list[editingKpiIdx]
        ? list[editingKpiIdx].id
        : `CUST-${String(list.length + 1).padStart(2, '0')}`;
    const def: CustomKpiDef = {
      id,
      name: ckName.trim(),
      category: ckCategory,
      unit: ckUnit.trim() || 'Rate',
      numFmt: ckNumFmt,
      target: parsedTarget !== null && Number.isFinite(parsedTarget) ? parsedTarget : null,
      direction: ckDirection,
      formulaExpr: ckFormulaExpr.trim(),
    };
    if (editingKpiIdx !== null && list[editingKpiIdx]) {
      list[editingKpiIdx] = def;
    } else {
      list.push(def);
    }
    updateSettings({ customKpis: list });
    setEditingKpiIdx(null);
    setCkName('');
    setCkFormulaExpr('OvertimeHours / ManHours');
  };

  const deleteCustomKpi = (idx: number) => {
    if (!isAdmin) return;
    const next = (settings.customKpis || []).filter((_, i) => i !== idx);
    updateSettings({ customKpis: next });
    if (editingKpiIdx === idx) {
      setEditingKpiIdx(null);
      setCkName('');
    }
  };

  const previewMonthVal = evaluateCustomFormula(ckFormulaExpr, snapshot.current, basis, ltifrBasis);
  const previewYtdVal = evaluateCustomFormula(ckFormulaExpr, snapshot.ytd, basis, ltifrBasis);
  const previewExcelFormula = `=${translateCustomFormulaToExcel(ckFormulaExpr, 'L', ltifrBasis, DEFAULT_EXCEL_HELPER_ROWS)}`;
  const customKpis = settings.customKpis || [];

  const subTabs: { id: SettingsSubTab; label: string }[] = [
    { id: 'general', label: 'General & Account' },
    { id: 'targets', label: 'Targets & Audit' },
    { id: 'lists', label: 'Dropdown Lists' },
    { id: 'formulas', label: 'Formulas & Custom KPIs' },
    { id: 'guide', label: 'KPI Guide' },
  ];

  const inputCls =
    'w-full rounded-lg border border-slate-300 bg-slate-50 text-slate-900 px-3 py-2 text-xs focus:outline-none focus:bg-white focus:border-[#1F2A44] disabled:opacity-70 transition-colors';
  const labelCls = 'block font-semibold text-slate-700 mb-1.5 text-xs';

  return (
    <div className="space-y-5">
      {!isAdmin && (
        <div className="rounded-xl border border-slate-200 bg-[#EEF2F7] px-4 py-3 text-xs font-medium text-[#1F2A44]">
          Read-only view: Only the Admin account can modify master company settings, targets, dropdown lists, or KPI formulas.
        </div>
      )}

      {/* Clean Light Header & Sub-Tabs */}
      <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#1F2A44]">
              Settings, KPI Targets &amp; Formula Engine
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Executive Navy workspace configuration, KPI targets, Excel dropdown lists, custom formulas, and account access.
            </p>
          </div>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold border border-slate-200 text-[#1F2A44] hover:bg-slate-50 min-h-[38px]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out ({currentUser.userId})</span>
            </button>
          )}
        </div>

        {/* Clean wrapped sub-tabs */}
        <div className="px-5 py-2.5 bg-slate-50/70 grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5">
          {subTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                subTab === t.id
                  ? 'bg-[#1F2A44] text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={subTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16 }}
        >
          {/* TAB 1: General & Theme */}
          {subTab === 'general' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
                  <h2 className="text-sm font-bold text-[#1F2A44]">
                    Company, Branding &amp; Excel Editability
                  </h2>
                </div>
                <fieldset disabled={!isAdmin} className="p-5 space-y-4 border-0 m-0">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Dashboard Main Title</label>
                      <input
                        type="text"
                        value={settings.dashboardTitle || 'ITSWF Dashboard'}
                        onChange={(e) => updateSettings({ dashboardTitle: e.target.value })}
                        className={`${inputCls} font-semibold`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Company Name</label>
                      <input
                        type="text"
                        value={settings.companyName}
                        onChange={(e) => updateSettings({ companyName: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Site Name</label>
                      <input
                        type="text"
                        value={settings.siteName}
                        onChange={(e) => updateSettings({ siteName: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Reporting Year</label>
                      <input
                        type="number"
                        value={settings.reportingYear}
                        onChange={(e) => updateSettings({ reportingYear: Number(e.target.value) || 2026 })}
                        className={`${inputCls} font-mono-num`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Active Reporting Month</label>
                      <select
                        value={settings.reportingMonth}
                        onChange={(e) => updateSettings({ reportingMonth: e.target.value as MonthCode })}
                        className={inputCls}
                      >
                        {MONTHS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Standard Hours Basis (TRIR / DART)</label>
                      <select
                        value={settings.standardHoursBasis}
                        onChange={(e) =>
                          updateSettings({
                            standardHoursBasis: Number(e.target.value) as 200000 | 1000000,
                          })
                        }
                        className={`${inputCls} font-mono-num`}
                      >
                        <option value={200000}>200,000 (OSHA)</option>
                        <option value={1000000}>1,000,000 (IOGP / ISO)</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>LTIFR Hours Basis</label>
                      <select
                        value={ltifrBasis}
                        onChange={(e) =>
                          updateSettings({
                            ltifrBasis: Number(e.target.value) as 1000000 | 200000,
                          })
                        }
                        className={`${inputCls} font-mono-num`}
                      >
                        <option value={1000000}>1,000,000 (Standard LTIFR)</option>
                        <option value={200000}>200,000 (OSHA LTIFR)</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Warning Threshold (%)</label>
                      <input
                        type="number"
                        step="1"
                        min="1"
                        max="50"
                        value={Math.round(settings.warningThresholdPct * 100)}
                        onChange={(e) =>
                          updateSettings({ warningThresholdPct: (Number(e.target.value) || 10) / 100 })
                        }
                        className={`${inputCls} font-mono-num`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Prepared By</label>
                      <input
                        type="text"
                        value={settings.preparedBy}
                        onChange={(e) => updateSettings({ preparedBy: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Approved By</label>
                      <input
                        type="text"
                        value={settings.approvedBy}
                        onChange={(e) => updateSettings({ approvedBy: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Currency</label>
                      <input
                        type="text"
                        value={settings.currency}
                        onChange={(e) => updateSettings({ currency: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="sm:col-span-2 pt-3 border-t border-slate-100">
                      <label className={labelCls}>Excel (.xlsx) Export Editability Mode</label>
                      <select
                        value={settings.excelProtectionEnabled ? 'locked' : 'unlocked'}
                        onChange={(e) =>
                          updateSettings({ excelProtectionEnabled: e.target.value === 'locked' })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white text-[#1F2A44] px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#1F2A44]"
                      >
                        <option value="unlocked">
                          Unlocked (Recommended) — Edit Charts, Dashboard Cards &amp; All Records in Excel
                        </option>
                        <option value="locked">
                          Protected — Lock Dashboards &amp; Formulas with Password (hse2026)
                        </option>
                      </select>
                    </div>
                  </div>
                </fieldset>
              </div>

              {/* Locked Executive Navy & Account Summary */}
              <div className="border border-slate-200 bg-white rounded-xl overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
                    <h2 className="text-sm font-bold text-[#1F2A44]">
                      Account Session &amp; Design Standard
                    </h2>
                  </div>
                  <div className="p-5 space-y-4 text-xs">
                    <div className="rounded-xl border border-slate-200 bg-[#EEF2F7]/70 p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-[#1F2A44]">Executive Navy (Corporate Default)</div>
                        <div className="text-[11px] text-slate-600 mt-1">
                          Locked Executive Navy (#1F2A44) palette across web dashboards and exported Excel workbooks.
                        </div>
                      </div>
                      <span className="w-7 h-7 rounded-lg shrink-0 bg-[#1F2A44]" />
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                      <div className="font-bold text-[#1F2A44]">Signed-In Account Details</div>
                      <div className="text-slate-700">
                        Name: <strong>{currentUser.name}</strong>
                      </div>
                      <div className="text-slate-700 font-mono-num">
                        User ID: <strong>{currentUser.userId}</strong> · Role:{' '}
                        <strong className="uppercase">{currentUser.role}</strong>
                      </div>
                      <div className="text-[11px] text-slate-500 pt-1 leading-relaxed">
                        {isAdmin
                          ? 'Admin privileges: Approve & merge user submissions, manage user accounts, edit master registers, and download merged .xlsx workbooks.'
                          : 'Team Member privileges: Stage register entries & hazard pictures in sessionStorage, submit for Admin approval, and track read receipts.'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/60 text-xs text-slate-500">
                  Draft Staging Key:{' '}
                  <span className="font-mono-num text-slate-700">itswf_user_draft_{currentUser.userId}</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Targets & Audit */}
          {subTab === 'targets' && (
            <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#1F2A44]">KPI Targets &amp; Workbook Verification</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAllTargets(!showAllTargets)}
                    className="rounded-lg border border-slate-200 bg-white text-[#1F2A44] px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
                  >
                    {showAllTargets ? 'Show Core 4' : 'Show All 19'}
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={onRunVerify}
                      disabled={verifying}
                      className="rounded-lg bg-[#1F2A44] text-white px-3.5 py-1.5 text-xs font-semibold hover:bg-[#2A385B] disabled:opacity-50"
                    >
                      {verifying ? 'Verifying...' : 'Run Formula & OOXML Audit'}
                    </button>
                  )}
                </div>
              </div>

              <fieldset disabled={!isAdmin} className="p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3.5 text-xs border-0 m-0">
                <div>
                  <label className={labelCls}>TRIR Target</label>
                  <input type="number" step="0.05" value={settings.targets.trir} onChange={(e) => updateTarget('trir', Number(e.target.value))} className={`${inputCls} font-mono-num`} />
                </div>
                <div>
                  <label className={labelCls}>LTIFR Target</label>
                  <input type="number" step="0.05" value={settings.targets.ltifr} onChange={(e) => updateTarget('ltifr', Number(e.target.value))} className={`${inputCls} font-mono-num`} />
                </div>
                <div>
                  <label className={labelCls}>Training %</label>
                  <input type="number" step="1" value={Math.round(settings.targets.trainingCompliancePct * 100)} onChange={(e) => updateTarget('trainingCompliancePct', Number(e.target.value) / 100)} className={`${inputCls} font-mono-num`} />
                </div>
                <div>
                  <label className={labelCls}>CAPA Closure %</label>
                  <input type="number" step="1" value={Math.round(settings.targets.capaClosureRatePct * 100)} onChange={(e) => updateTarget('capaClosureRatePct', Number(e.target.value) / 100)} className={`${inputCls} font-mono-num`} />
                </div>

                {showAllTargets && (
                  <>
                    <div>
                      <label className={labelCls}>Fatalities</label>
                      <input type="number" step="1" value={settings.targets.fatalities} onChange={(e) => updateTarget('fatalities', Number(e.target.value))} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>LTI Count</label>
                      <input type="number" step="1" value={settings.targets.ltiCount} onChange={(e) => updateTarget('ltiCount', Number(e.target.value))} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>DART Rate</label>
                      <input type="number" step="0.05" value={settings.targets.dartRate} onChange={(e) => updateTarget('dartRate', Number(e.target.value))} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>Severity Rate</label>
                      <input type="number" step="0.5" value={settings.targets.severityRate} onChange={(e) => updateTarget('severityRate', Number(e.target.value))} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>Days Since LTI</label>
                      <input type="number" step="1" value={settings.targets.daysSinceLastLti} onChange={(e) => updateTarget('daysSinceLastLti', Number(e.target.value))} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>Near Miss Ratio</label>
                      <input type="number" step="0.5" value={settings.targets.nearMissRatio} onChange={(e) => updateTarget('nearMissRatio', Number(e.target.value))} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>Obs / 100 Emp</label>
                      <input type="number" step="1" value={settings.targets.obsPer100} onChange={(e) => updateTarget('obsPer100', Number(e.target.value))} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>Inspection %</label>
                      <input type="number" step="1" value={Math.round(settings.targets.inspectionCompletionPct * 100)} onChange={(e) => updateTarget('inspectionCompletionPct', Number(e.target.value) / 100)} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>Findings Closure %</label>
                      <input type="number" step="1" value={Math.round(settings.targets.findingsClosurePct * 100)} onChange={(e) => updateTarget('findingsClosurePct', Number(e.target.value) / 100)} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>PPE Compliance %</label>
                      <input type="number" step="1" value={Math.round(settings.targets.ppeCompliancePct * 100)} onChange={(e) => updateTarget('ppeCompliancePct', Number(e.target.value) / 100)} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>On-Time CAPA %</label>
                      <input type="number" step="1" value={Math.round(settings.targets.capaOnTimeRatePct * 100)} onChange={(e) => updateTarget('capaOnTimeRatePct', Number(e.target.value) / 100)} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>Overdue CAPA %</label>
                      <input type="number" step="1" value={Math.round(settings.targets.overdueCapaPct * 100)} onChange={(e) => updateTarget('overdueCapaPct', Number(e.target.value) / 100)} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>Avg Closure Days</label>
                      <input type="number" step="1" value={settings.targets.avgClosureDays} onChange={(e) => updateTarget('avgClosureDays', Number(e.target.value))} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>CAPA Effectiveness %</label>
                      <input type="number" step="1" value={Math.round(settings.targets.capaEffectivenessPct * 100)} onChange={(e) => updateTarget('capaEffectivenessPct', Number(e.target.value) / 100)} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>Repeat Incident %</label>
                      <input type="number" step="0.5" value={Number((settings.targets.repeatIncidentRatePct * 100).toFixed(1))} onChange={(e) => updateTarget('repeatIncidentRatePct', Number(e.target.value) / 100)} className={`${inputCls} font-mono-num`} />
                    </div>
                  </>
                )}
              </fieldset>

              {verification && (
                <div className="p-5 border-t border-slate-200 text-xs space-y-2 bg-slate-50/70">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[#1F2A44]">
                    <span>Workbook Audit Result: {verification.passed ? 'PASSED' : 'CHECK ERRORS'}</span>
                    <span className="font-mono-num">
                      12 Sheets · {verification.tablesCount} Tables · {verification.chartsCount} Charts · {verification.sparklinesCount} Sparklines
                    </span>
                  </div>
                  <ul className="space-y-1 text-slate-600">
                    {verification.summaryLines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Dropdown Lists */}
          {subTab === 'lists' && (
            <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
                <h2 className="text-sm font-bold text-[#1F2A44]">
                  Custom Dropdown Lists Manager
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">Applies to data registers, charts, and Excel validations.</p>
              </div>
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                {LIST_META.map(({ key, title, placeholder }) => {
                  const items = settings.customLists?.[key] || [];
                  return (
                    <div key={key} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 flex flex-col justify-between gap-3">
                      <div>
                        <div className="font-bold text-[#1F2A44] mb-2.5">
                          {title} ({items.length})
                        </div>
                        <div className="space-y-1.5 max-h-52 overflow-y-auto clean-scroll">
                          {items.map((item, idx) => (
                            <div key={item} className="flex items-center justify-between rounded-lg bg-white border border-slate-200 px-2.5 py-1.5">
                              <span className="truncate pr-2 text-slate-800">{item}</span>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => removeListItem(key, idx)}
                                  disabled={items.length <= 1}
                                  className="text-[11px] font-semibold text-[#DC2626] hover:underline disabled:opacity-30 shrink-0"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                      {isAdmin && (
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={newListValue[key]}
                            onChange={(e) => setNewListValue((p) => ({ ...p, [key]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                addListItem(key);
                              }
                            }}
                            placeholder={placeholder}
                            className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white text-slate-900 px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#1F2A44]"
                          />
                          <button
                            type="button"
                            onClick={() => addListItem(key)}
                            className="rounded-lg bg-[#1F2A44] hover:bg-[#2A385B] text-white px-3 py-1.5 text-xs font-semibold shrink-0"
                          >
                            + Add
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: Formulas & Custom KPIs */}
          {subTab === 'formulas' && (
            <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#1F2A44]">
                    Formula Customizer &amp; Custom KPI Builder
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Click any variable token to insert into the focused formula expression. Syncs directly to Excel formulas.
                  </p>
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-50/40 border-b border-slate-200">
                <div className="text-[11px] font-semibold text-[#1F2A44] mb-2">
                  Available Variables (Active target:{' '}
                  <span className="underline">
                    {activeFormulaTarget === 'new_custom' ? 'New / Edited Custom KPI' : activeFormulaTarget}
                  </span>
                  ):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {FORMULA_VARIABLES.map((v) => (
                    <button
                      key={v.token}
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => insertToken(v.token)}
                      title={v.label}
                      className="rounded-md px-2.5 py-1 text-[11px] font-mono-num bg-white border border-slate-200 text-[#1F2A44] hover:border-[#1F2A44] disabled:opacity-60"
                    >
                      {v.token}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
                <div className="space-y-3">
                  <h3 className="font-bold text-[#1F2A44] text-sm">
                    1. Customize Core Rate KPIs (KPI-05 to KPI-08)
                  </h3>
                  <div className="space-y-3">
                    {OVERRIDABLE_CORE_KPIS.map((k) => {
                      const ov = settings.kpiFormulaOverrides?.[k.id];
                      const curName = ov?.name ?? k.defaultName;
                      const curUnit = ov?.unit ?? k.defaultUnit;
                      const curExpr = ov?.formulaExpr ?? k.defaultExpr;
                      const curMonthVal = evaluateCustomFormula(curExpr, snapshot.current, basis, ltifrBasis);
                      return (
                        <div key={k.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-[#1F2A44]">{k.id}</span>
                            <div className="flex items-center gap-3">
                              <span className="font-mono-num text-slate-600">
                                Preview: <strong className="text-[#1F2A44]">{curMonthVal.toFixed(2)}</strong>
                              </span>
                              {ov && isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => updateCoreOverride(k.id, null)}
                                  className="text-[11px] font-semibold text-[#DC2626] hover:underline"
                                >
                                  Reset Default
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              disabled={!isAdmin}
                              value={curName}
                              onChange={(e) => updateCoreOverride(k.id, { name: e.target.value })}
                              placeholder="Label"
                              className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              disabled={!isAdmin}
                              value={curUnit}
                              onChange={(e) => updateCoreOverride(k.id, { unit: e.target.value })}
                              placeholder="Unit"
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <input
                              type="text"
                              disabled={!isAdmin}
                              value={curExpr}
                              onFocus={() => setActiveFormulaTarget(k.id)}
                              onChange={(e) => updateCoreOverride(k.id, { formulaExpr: e.target.value })}
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono-num"
                            />
                            <div className="text-[10px] text-slate-500 font-mono-num mt-1 truncate">
                              Excel: ={translateCustomFormulaToExcel(curExpr, 'L', ltifrBasis, DEFAULT_EXCEL_HELPER_ROWS)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-bold text-[#1F2A44] text-sm">
                    2. Add / Edit Custom Formula KPIs ({customKpis.length} Active)
                  </h3>

                  <form onSubmit={handleSaveCustomKpi} className="rounded-xl border border-slate-300 bg-slate-50/70 p-4 space-y-3">
                    <div className="font-semibold text-[#1F2A44]">
                      {editingKpiIdx !== null ? `Editing ${customKpis[editingKpiIdx]?.id}` : 'Create New Custom KPI'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2">
                        <label className={labelCls}>KPI Name</label>
                        <input
                          type="text"
                          disabled={!isAdmin}
                          value={ckName}
                          onChange={(e) => setCkName(e.target.value)}
                          placeholder="e.g. CAPA Risk Closure Index"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                          required
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Category</label>
                        <select disabled={!isAdmin} value={ckCategory} onChange={(e) => setCkCategory(e.target.value as CustomKpiDef['category'])} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="Custom">Custom</option>
                          <option value="Lagging">Lagging</option>
                          <option value="Leading">Leading</option>
                          <option value="CAPA">CAPA</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>Direction</label>
                        <select disabled={!isAdmin} value={ckDirection} onChange={(e) => setCkDirection(e.target.value as CustomKpiDef['direction'])} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="Lower is better">Lower is better</option>
                          <option value="Higher is better">Higher is better</option>
                          <option value="Informational">Informational</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>Format &amp; Unit</label>
                        <div className="flex gap-1.5">
                          <select disabled={!isAdmin} value={ckNumFmt} onChange={(e) => setCkNumFmt(e.target.value as CustomKpiDef['numFmt'])} className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-mono-num">
                            <option value="0.0%">0.0% (Pct)</option>
                            <option value="0.00">0.00</option>
                            <option value="0.0">0.0</option>
                            <option value="0">0 (Integer)</option>
                            <option value="#,##0">#,##0</option>
                          </select>
                          <input disabled={!isAdmin} type="text" value={ckUnit} onChange={(e) => setCkUnit(e.target.value)} placeholder="Unit" className="w-1/2 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs" />
                        </div>
                      </div>
                      <div>
                        <label className={labelCls}>Target (Optional)</label>
                        <input
                          disabled={!isAdmin}
                          type="number"
                          step="0.01"
                          value={ckTarget}
                          onChange={(e) => setCkTarget(e.target.value)}
                          placeholder="e.g. 0.10 or blank"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono-num"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className={labelCls}>
                          Formula Expression (+, -, *, /, parentheses &amp; tokens)
                        </label>
                        <input
                          disabled={!isAdmin}
                          type="text"
                          value={ckFormulaExpr}
                          onFocus={() => setActiveFormulaTarget('new_custom')}
                          onChange={(e) => setCkFormulaExpr(e.target.value)}
                          placeholder="e.g. (OvertimeHours + ContractorHours) / ManHours"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono-num"
                          required
                        />
                      </div>
                    </div>

                    <div className="rounded-lg bg-white border border-slate-200 p-2.5 text-[11px] space-y-1 font-mono-num">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span>Month Preview: <strong className="text-[#1F2A44]">{formatCustomKpiValue(previewMonthVal, ckNumFmt)}</strong></span>
                        <span>YTD Preview: <strong className="text-[#1F2A44]">{formatCustomKpiValue(previewYtdVal, ckNumFmt)}</strong></span>
                      </div>
                      <div className="text-slate-500 break-all">Excel: {previewExcelFormula}</div>
                    </div>

                    {isAdmin && (
                      <div className="flex gap-2">
                        <button type="submit" className="flex-1 rounded-lg bg-[#1F2A44] hover:bg-[#2A385B] text-white px-3 py-2 text-xs font-semibold min-h-[38px]">
                          {editingKpiIdx !== null ? 'Update Custom KPI' : '+ Add Custom KPI to Dashboard & Excel'}
                        </button>
                        {editingKpiIdx !== null && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingKpiIdx(null);
                              setCkName('');
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    )}
                  </form>

                  <div className="space-y-2">
                    {customKpis.map((ck, idx) => {
                      const mVal = evaluateCustomFormula(ck.formulaExpr, snapshot.current, basis, ltifrBasis);
                      return (
                        <div key={ck.id} className="rounded-xl border border-slate-200 bg-white p-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-[#1F2A44]">
                              {ck.id} · {ck.name}{' '}
                              <span className="font-mono-num font-normal text-slate-600">
                                ({formatCustomKpiValue(mVal, ck.numFmt)})
                              </span>
                            </div>
                            <div className="text-[11px] font-mono-num text-slate-500 truncate">{ck.formulaExpr}</div>
                          </div>
                          {isAdmin && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => startEditCustomKpi(idx)}
                                className="rounded-lg px-2.5 py-1 text-[11px] font-semibold border border-slate-200 text-[#1F2A44] hover:bg-slate-50"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteCustomKpi(idx)}
                                className="rounded-lg px-2.5 py-1 text-[11px] font-semibold border border-red-200 text-[#DC2626] hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: KPI Guide */}
          {subTab === 'guide' && (
            <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
                <h2 className="text-sm font-bold text-[#1F2A44]">
                  KPI Definitions — Formula Guide &amp; Worked Examples
                </h2>
              </div>

              {/* Mobile Single-Column Definition Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {KPI_DEFINITIONS.map((d) => {
                  const ov = settings.kpiFormulaOverrides?.[d.kpiId];
                  const dispName = ov?.name || d.name;
                  const dispUnit = ov?.unit || d.unit;
                  const dispPlain = ov?.formulaExpr ? `${ov.formulaExpr} (Custom)` : d.formulaPlain;
                  return (
                    <div key={d.kpiId} className="p-4 space-y-2 text-xs">
                      <div className="font-bold text-[#1F2A44] text-sm">
                        {dispName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {d.category} · {dispUnit} · {d.direction} · {d.dataSource}
                      </div>
                      <div className="text-slate-700 leading-relaxed">{d.definition}</div>
                      <div className="rounded-lg font-mono-num text-[11px] bg-slate-50 border border-slate-200 p-2.5 text-slate-800">
                        {dispPlain}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Example: {d.workedExample}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto clean-scroll">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="px-3 py-2.5 text-left min-w-[160px]">KPI Name</th>
                      <th className="px-2 py-2.5 text-center">Category</th>
                      <th className="px-3 py-2.5 text-left min-w-[220px]">Definition</th>
                      <th className="px-3 py-2.5 text-left min-w-[220px]">Formula (Plain &amp; Excel)</th>
                      <th className="px-2 py-2.5 text-center">Unit</th>
                      <th className="px-2 py-2.5 text-left">Source</th>
                      <th className="px-2 py-2.5 text-center">Direction</th>
                      <th className="px-3 py-2.5 text-left min-w-[220px]">Interpretation &amp; Worked Example</th>
                    </tr>
                  </thead>
                  <tbody>
                    {KPI_DEFINITIONS.map((d, idx) => {
                      const ov = settings.kpiFormulaOverrides?.[d.kpiId];
                      const dispName = ov?.name || d.name;
                      const dispUnit = ov?.unit || d.unit;
                      const dispPlain = ov?.formulaExpr ? `${ov.formulaExpr} (Custom)` : d.formulaPlain;
                      const dispExcel = ov?.formulaExpr
                        ? `=${translateCustomFormulaToExcel(ov.formulaExpr, 'L', ltifrBasis, DEFAULT_EXCEL_HELPER_ROWS)}`
                        : d.excelFormula;

                      return (
                        <tr key={d.kpiId} className={`border-b border-slate-100 ${idx % 2 === 1 ? 'bg-slate-50/40' : ''}`}>
                          <td className="px-3 py-2.5 font-semibold text-[#1F2A44]">{dispName}</td>
                          <td className="px-2 py-2.5 text-center text-slate-500">{d.category}</td>
                          <td className="px-3 py-2.5 text-slate-700">{d.definition}</td>
                          <td className="px-3 py-2.5 font-mono-num text-[11px] text-slate-800">
                            <div className="font-semibold">{dispPlain}</div>
                            <div className="text-slate-500 mt-0.5 break-all">{dispExcel}</div>
                          </td>
                          <td className="px-2 py-2.5 text-center whitespace-nowrap">{dispUnit}</td>
                          <td className="px-2 py-2.5 whitespace-nowrap">{d.dataSource}</td>
                          <td className="px-2 py-2.5 text-center whitespace-nowrap">{d.direction}</td>
                          <td className="px-3 py-2.5 text-slate-700">
                            <div>{d.interpretation}</div>
                            <div className="text-slate-500 mt-0.5">Example: {d.workedExample}</div>
                          </td>
                        </tr>
                      );
                    })}
                    {customKpis.map((ck, idx) => (
                      <tr key={ck.id} className={`border-b border-slate-100 ${(KPI_DEFINITIONS.length + idx) % 2 === 1 ? 'bg-slate-50/40' : ''}`}>
                        <td className="px-3 py-2.5 font-semibold text-[#1F2A44]">{ck.id} · {ck.name}</td>
                        <td className="px-2 py-2.5 text-center text-slate-500">{ck.category}</td>
                        <td className="px-3 py-2.5 text-slate-700">User-defined custom KPI configured in ITSWF Settings.</td>
                        <td className="px-3 py-2.5 font-mono-num text-[11px] text-slate-800">
                          <div className="font-semibold">{ck.formulaExpr}</div>
                          <div className="text-slate-500 mt-0.5 break-all">
                            ={translateCustomFormulaToExcel(ck.formulaExpr, 'L', ltifrBasis, DEFAULT_EXCEL_HELPER_ROWS)}
                          </div>
                        </td>
                        <td className="px-2 py-2.5 text-center whitespace-nowrap">{ck.unit}</td>
                        <td className="px-2 py-2.5 whitespace-nowrap">Custom Formula</td>
                        <td className="px-2 py-2.5 text-center whitespace-nowrap">{ck.direction}</td>
                        <td className="px-3 py-2.5 text-slate-700">
                          Evaluated dynamically across all 12 months, YTD column, KPI Summary sparklines, and Excel export.
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
