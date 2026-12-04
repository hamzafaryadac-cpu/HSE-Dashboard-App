import React, { useState } from 'react';
import { motion } from 'motion/react';
import { CustomKpiDef, MONTHS, MonthCode, WorkbookDataset } from '../data/hseSampleData';
import {
  DashboardSnapshot,
  KpiStatus,
  evaluateCustomFormula,
  evaluateKpiStatus,
} from '../data/kpiCalculator';
import {
  CorporateColumnChart,
  CorporateHorizontalBarChart,
  CorporateLineChart,
} from './SvgCharts';

export type NavTarget =
  | 'dashboard'
  | 'capa'
  | 'summary'
  | 'data'
  | 'pictures'
  | 'approvals'
  | 'settings';

function StatusBox({ status }: { status: KpiStatus }) {
  const cls =
    status === 'On Target'
      ? 'bg-[#2E7D32] text-white'
      : status === 'Warning'
      ? 'bg-[#F9A825] text-black'
      : status === 'Off Target'
      ? 'bg-[#C62828] text-white'
      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300';
  return (
    <div className={`px-2 py-1 text-center text-xs font-semibold ${cls}`}>
      {status}
    </div>
  );
}

interface KpiCardProps {
  title: string;
  valueStr: string;
  targetStr: string;
  ytdStr: string;
  status: KpiStatus;
  index?: number;
}

function KpiCard({ title, valueStr, targetStr, ytdStr, status, index = 0 }: KpiCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.25), ease: [0.16, 1, 0.3, 1] }}
      className="border border-[var(--border-color)] bg-white dark:bg-slate-900 flex flex-col justify-between shadow-xs"
    >
      <div
        className="bg-[var(--brand-primary)] text-white px-3 py-1.5 text-xs font-semibold text-center truncate"
        title={title}
      >
        {title}
      </div>
      <div className="px-3 py-3 text-center">
        <div className="text-2xl font-bold text-[var(--brand-primary)] dark:text-white font-mono-num leading-tight">
          {valueStr}
        </div>
      </div>
      <div className="px-3 py-1 text-center text-[11px] text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 font-mono-num">
        Target: {targetStr}
      </div>
      <div className="px-3 py-1 text-center text-[11px] font-semibold text-slate-800 dark:text-slate-200 bg-[var(--surface-muted)] dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 font-mono-num">
        YTD: {ytdStr}
      </div>
      <div className="border-t border-slate-300 dark:border-slate-700">
        <StatusBox status={status} />
      </div>
    </motion.div>
  );
}

export function formatCustomKpiValue(val: number, numFmt: CustomKpiDef['numFmt']): string {
  if (!Number.isFinite(val)) return '0';
  if (numFmt === '0.0%') return `${(val * 100).toFixed(1)}%`;
  if (numFmt === '0.00') return val.toFixed(2);
  if (numFmt === '0.0') return val.toFixed(1);
  if (numFmt === '#,##0') return Math.round(val).toLocaleString();
  return String(Math.round(val));
}

export function ExecutiveDashboardView({
  dataset,
  snapshot,
  onSelectMonth,
  onNavigate,
}: {
  dataset: WorkbookDataset;
  snapshot: DashboardSnapshot;
  onSelectMonth: (m: MonthCode) => void;
  onNavigate?: (view: NavTarget) => void;
}) {
  const { settings } = dataset;
  const { current, ytd, monthly } = snapshot;
  const wp = settings.warningThresholdPct;
  const tgt = settings.targets;
  const basis = settings.standardHoursBasis || 200000;
  const ltifrBasis = settings.ltifrBasis || 1000000;
  const overrides = settings.kpiFormulaOverrides || {};
  const customKpis = settings.customKpis || [];
  const [chartTab, setChartTab] = useState<'all' | 'rates' | 'capa'>('all');

  const ltifrTitle =
    overrides['KPI-05']?.name ||
    (ltifrBasis === 200000 ? 'LTIFR (per 200k hrs)' : 'LTIFR (per 1M hrs)');
  const trirTitle = overrides['KPI-06']?.name || 'TRIR (per Basis)';
  const dartTitle = overrides['KPI-07']?.name || 'DART Rate';
  const sevTitle = overrides['KPI-08']?.name || 'Severity Rate';

  const row1Cards: KpiCardProps[] = [
    {
      title: ltifrTitle,
      valueStr: current.ltifr.toFixed(2),
      targetStr: tgt.ltifr.toFixed(2),
      ytdStr: ytd.ltifr.toFixed(2),
      status: evaluateKpiStatus(current.ltifr, tgt.ltifr, 'Lower is better', wp),
    },
    {
      title: trirTitle,
      valueStr: current.trir.toFixed(2),
      targetStr: tgt.trir.toFixed(2),
      ytdStr: ytd.trir.toFixed(2),
      status: evaluateKpiStatus(current.trir, tgt.trir, 'Lower is better', wp),
    },
    {
      title: dartTitle,
      valueStr: current.dartRate.toFixed(2),
      targetStr: tgt.dartRate.toFixed(2),
      ytdStr: ytd.dartRate.toFixed(2),
      status: evaluateKpiStatus(current.dartRate, tgt.dartRate, 'Lower is better', wp),
    },
    {
      title: sevTitle,
      valueStr: current.severityRate.toFixed(1),
      targetStr: tgt.severityRate.toFixed(1),
      ytdStr: ytd.severityRate.toFixed(1),
      status: evaluateKpiStatus(current.severityRate, tgt.severityRate, 'Lower is better', wp),
    },
    {
      title: 'Days Since Last LTI',
      valueStr: current.daysSinceLastLti.toLocaleString(),
      targetStr: tgt.daysSinceLastLti.toLocaleString(),
      ytdStr: ytd.daysSinceLastLti.toLocaleString(),
      status: evaluateKpiStatus(current.daysSinceLastLti, tgt.daysSinceLastLti, 'Higher is better', wp),
    },
    {
      title: 'Near Miss Ratio',
      valueStr: current.nearMissRatio.toFixed(1),
      targetStr: tgt.nearMissRatio.toFixed(1),
      ytdStr: ytd.nearMissRatio.toFixed(1),
      status: evaluateKpiStatus(current.nearMissRatio, tgt.nearMissRatio, 'Higher is better', wp),
    },
  ];

  const row2Cards: KpiCardProps[] = [
    {
      title: 'Inspection Completion %',
      valueStr: `${(current.inspectionCompletionPct * 100).toFixed(1)}%`,
      targetStr: `${(tgt.inspectionCompletionPct * 100).toFixed(1)}%`,
      ytdStr: `${(ytd.inspectionCompletionPct * 100).toFixed(1)}%`,
      status: evaluateKpiStatus(current.inspectionCompletionPct, tgt.inspectionCompletionPct, 'Higher is better', wp),
    },
    {
      title: 'Training Compliance %',
      valueStr: `${(current.trainingCompliancePct * 100).toFixed(1)}%`,
      targetStr: `${(tgt.trainingCompliancePct * 100).toFixed(1)}%`,
      ytdStr: `${(ytd.trainingCompliancePct * 100).toFixed(1)}%`,
      status: evaluateKpiStatus(current.trainingCompliancePct, tgt.trainingCompliancePct, 'Higher is better', wp),
    },
    {
      title: 'PPE Compliance %',
      valueStr: `${(current.ppeCompliancePct * 100).toFixed(1)}%`,
      targetStr: `${(tgt.ppeCompliancePct * 100).toFixed(1)}%`,
      ytdStr: `${(ytd.ppeCompliancePct * 100).toFixed(1)}%`,
      status: evaluateKpiStatus(current.ppeCompliancePct, tgt.ppeCompliancePct, 'Higher is better', wp),
    },
    {
      title: 'CAPA Closure Rate %',
      valueStr: `${(current.capaClosureRatePct * 100).toFixed(1)}%`,
      targetStr: `${(tgt.capaClosureRatePct * 100).toFixed(1)}%`,
      ytdStr: `${(ytd.capaClosureRatePct * 100).toFixed(1)}%`,
      status: evaluateKpiStatus(current.capaClosureRatePct, tgt.capaClosureRatePct, 'Higher is better', wp),
    },
    {
      title: 'On-Time CAPA Closure %',
      valueStr: `${(current.capaOnTimeRatePct * 100).toFixed(1)}%`,
      targetStr: `${(tgt.capaOnTimeRatePct * 100).toFixed(1)}%`,
      ytdStr: `${(ytd.capaOnTimeRatePct * 100).toFixed(1)}%`,
      status: evaluateKpiStatus(current.capaOnTimeRatePct, tgt.capaOnTimeRatePct, 'Higher is better', wp),
    },
    {
      title: 'Overdue CAPAs',
      valueStr: String(current.capaOverdueCum),
      targetStr: '0',
      ytdStr: String(ytd.capaOverdueCum),
      status: evaluateKpiStatus(current.capaOverdueCum, 0, 'Lower is better', wp),
    },
  ];

  const customCards: KpiCardProps[] = customKpis.map((ck) => {
    const mVal = evaluateCustomFormula(ck.formulaExpr, current, basis, ltifrBasis);
    const yVal = evaluateCustomFormula(ck.formulaExpr, ytd, basis, ltifrBasis);
    const status =
      ck.target === null
        ? 'Info'
        : evaluateKpiStatus(mVal, ck.target, ck.direction, wp);
    return {
      title: ck.name,
      valueStr: formatCustomKpiValue(mVal, ck.numFmt),
      targetStr: ck.target === null ? '-' : formatCustomKpiValue(ck.target, ck.numFmt),
      ytdStr: formatCustomKpiValue(yVal, ck.numFmt),
      status,
    };
  });

  const ytdSummaryRows = [
    { name: 'Total Man-Hours Worked', cat: 'Lagging', mVal: current.manHours.toLocaleString(), yVal: ytd.manHours.toLocaleString(), tgtStr: '-', status: 'Info' as KpiStatus },
    { name: 'Fatalities', cat: 'Lagging', mVal: String(current.fatalities), yVal: String(ytd.fatalities), tgtStr: String(tgt.fatalities), status: evaluateKpiStatus(ytd.fatalities, tgt.fatalities, 'Lower is better', wp) },
    { name: 'Lost Time Injuries (LTI)', cat: 'Lagging', mVal: String(current.ltiCount), yVal: String(ytd.ltiCount), tgtStr: String(tgt.ltiCount), status: evaluateKpiStatus(ytd.ltiCount, tgt.ltiCount, 'Lower is better', wp) },
    { name: ltifrTitle, cat: 'Lagging', mVal: current.ltifr.toFixed(2), yVal: ytd.ltifr.toFixed(2), tgtStr: tgt.ltifr.toFixed(2), status: evaluateKpiStatus(ytd.ltifr, tgt.ltifr, 'Lower is better', wp) },
    { name: trirTitle, cat: 'Lagging', mVal: current.trir.toFixed(2), yVal: ytd.trir.toFixed(2), tgtStr: tgt.trir.toFixed(2), status: evaluateKpiStatus(ytd.trir, tgt.trir, 'Lower is better', wp) },
    { name: dartTitle, cat: 'Lagging', mVal: current.dartRate.toFixed(2), yVal: ytd.dartRate.toFixed(2), tgtStr: tgt.dartRate.toFixed(2), status: evaluateKpiStatus(ytd.dartRate, tgt.dartRate, 'Lower is better', wp) },
    { name: 'Near Miss Reports', cat: 'Leading', mVal: String(current.nearMissCount), yVal: String(ytd.nearMissCount), tgtStr: '-', status: 'Info' as KpiStatus },
    { name: 'Inspection Completion %', cat: 'Leading', mVal: `${(current.inspectionCompletionPct * 100).toFixed(1)}%`, yVal: `${(ytd.inspectionCompletionPct * 100).toFixed(1)}%`, tgtStr: `${(tgt.inspectionCompletionPct * 100).toFixed(1)}%`, status: evaluateKpiStatus(ytd.inspectionCompletionPct, tgt.inspectionCompletionPct, 'Higher is better', wp) },
    { name: 'Training Compliance %', cat: 'Leading', mVal: `${(current.trainingCompliancePct * 100).toFixed(1)}%`, yVal: `${(ytd.trainingCompliancePct * 100).toFixed(1)}%`, tgtStr: `${(tgt.trainingCompliancePct * 100).toFixed(1)}%`, status: evaluateKpiStatus(ytd.trainingCompliancePct, tgt.trainingCompliancePct, 'Higher is better', wp) },
  ];

  const totalRegisterRows =
    dataset.incidents.length +
    dataset.capas.length +
    dataset.hours.length +
    dataset.inspections.length +
    dataset.training.length;

  const capaClosurePctNum = Math.min(100, Math.max(0, Math.round(current.capaClosureRatePct * 100)));
  const trainPctNum = Math.min(100, Math.max(0, Math.round(current.trainingCompliancePct * 100)));
  const inspPctNum = Math.min(100, Math.max(0, Math.round(current.inspectionCompletionPct * 100)));

  const jumpToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      {/* Top Executive Header & Month Selector */}
      <div className="border border-[var(--border-color)] bg-white dark:bg-slate-900">
        <div className="bg-[var(--brand-primary)] text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {settings.dashboardTitle || 'ITSWF Dashboard'}
            </h1>
            <p className="text-xs text-slate-200 mt-0.5">
              {settings.companyName} · {settings.siteName} · Basis: {basis.toLocaleString()} hrs · LTIFR: {ltifrBasis.toLocaleString()} hrs
            </p>
          </div>
          <div className="text-left sm:text-right text-xs text-slate-200 font-mono-num">
            <div>Reporting Year: {settings.reportingYear}</div>
            <div>As-Of: {snapshot.asOfDate}</div>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3 bg-[var(--surface-muted)] dark:bg-slate-800 border-t border-[var(--border-color)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="month-selector" className="text-xs font-semibold text-[var(--brand-primary)] dark:text-slate-200">
              Reporting Month (Dashboard!C4):
            </label>
            <select
              id="month-selector"
              value={settings.reportingMonth}
              onChange={(e) => onSelectMonth(e.target.value as MonthCode)}
              className="border border-[var(--brand-primary)] dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-[var(--brand-primary)] dark:text-white focus:outline-none min-h-[36px]"
            >
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m} {settings.reportingYear}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-700 dark:text-slate-300 font-mono-num">
            <span>Month Hours: <strong>{current.manHours.toLocaleString()}</strong></span>
            <span aria-hidden="true">·</span>
            <span>YTD Hours: <strong>{ytd.manHours.toLocaleString()}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Safe Hours Since LTI: <strong>{current.safeManHoursSinceLti.toLocaleString()}</strong></span>
          </div>
        </div>
      </div>

      {/* Graphical Command Map — Single-column mobile, multi-column desktop */}
      <div className="border border-[var(--border-color)] bg-white dark:bg-slate-900">
        <div className="bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
          <span>ITSWF GRAPHICAL COMMAND MAP</span>
          <span className="text-[11px] font-normal text-slate-200">
            Tap any module tile to jump or open
          </span>
        </div>
        <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 bg-[var(--canvas-bg)] dark:bg-slate-950/60">
          <button
            type="button"
            onClick={() => jumpToSection('sec-hse-kpis')}
            className="text-left border border-[var(--border-color)] bg-white dark:bg-slate-900 p-3 hover:border-[var(--brand-primary)] transition-colors flex flex-col justify-between gap-2 min-h-[76px]"
          >
            <div>
              <div className="text-[11px] font-bold text-[var(--brand-primary)] dark:text-blue-400 uppercase tracking-wide">
                1. HSE Rates
              </div>
              <div className="text-xs font-mono-num text-slate-700 dark:text-slate-300 mt-1">
                TRIR: <strong>{current.trir.toFixed(2)}</strong> · LTIFR: <strong>{current.ltifr.toFixed(2)}</strong>
              </div>
            </div>
            <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800">
              <div
                className={`h-full ${current.trir <= tgt.trir ? 'bg-[#2E7D32]' : 'bg-[#C62828]'}`}
                style={{ width: `${Math.min(100, Math.round((current.trir / Math.max(0.1, tgt.trir * 2)) * 100))}%` }}
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('capa') : jumpToSection('sec-capa-overview'))}
            className="text-left border border-[var(--border-color)] bg-white dark:bg-slate-900 p-3 hover:border-[var(--brand-primary)] transition-colors flex flex-col justify-between gap-2 min-h-[76px]"
          >
            <div>
              <div className="text-[11px] font-bold text-[var(--brand-primary)] dark:text-blue-400 uppercase tracking-wide">
                2. CAPA Tracker
              </div>
              <div className="text-xs font-mono-num text-slate-700 dark:text-slate-300 mt-1">
                Open: <strong>{current.capaOpenCum}</strong> · Overdue:{' '}
                <strong className={current.capaOverdueCum > 0 ? 'text-[#C62828] dark:text-red-400' : ''}>
                  {current.capaOverdueCum}
                </strong>
              </div>
            </div>
            <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800">
              <div className="h-full bg-[var(--brand-primary)]" style={{ width: `${capaClosurePctNum}%` }} />
            </div>
          </button>

          <button
            type="button"
            onClick={() => jumpToSection('sec-hse-charts')}
            className="text-left border border-[var(--border-color)] bg-white dark:bg-slate-900 p-3 hover:border-[var(--brand-primary)] transition-colors flex flex-col justify-between gap-2 min-h-[76px]"
          >
            <div>
              <div className="text-[11px] font-bold text-[var(--brand-primary)] dark:text-blue-400 uppercase tracking-wide">
                3. Compliance
              </div>
              <div className="text-xs font-mono-num text-slate-700 dark:text-slate-300 mt-1">
                Insp: <strong>{inspPctNum}%</strong> · Train: <strong>{trainPctNum}%</strong>
              </div>
            </div>
            <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800">
              <div className="h-full bg-[#2E7D32]" style={{ width: `${Math.round((inspPctNum + trainPctNum) / 2)}%` }} />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate?.('summary')}
            className="text-left border border-[var(--border-color)] bg-white dark:bg-slate-900 p-3 hover:border-[var(--brand-primary)] transition-colors flex flex-col justify-between gap-2 min-h-[76px]"
          >
            <div>
              <div className="text-[11px] font-bold text-[var(--brand-primary)] dark:text-blue-400 uppercase tracking-wide">
                4. KPI Summary
              </div>
              <div className="text-xs font-mono-num text-slate-700 dark:text-slate-300 mt-1">
                <strong>{31 + customKpis.length}</strong> KPIs · 12-Mo Trend
              </div>
            </div>
            <div className="text-[11px] font-semibold text-[var(--brand-primary)] dark:text-blue-400">Open Matrix &rarr;</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate?.('data')}
            className="text-left border border-[var(--border-color)] bg-white dark:bg-slate-900 p-3 hover:border-[var(--brand-primary)] transition-colors flex flex-col justify-between gap-2 min-h-[76px]"
          >
            <div>
              <div className="text-[11px] font-bold text-[var(--brand-primary)] dark:text-blue-400 uppercase tracking-wide">
                5. Data Registers
              </div>
              <div className="text-xs font-mono-num text-slate-700 dark:text-slate-300 mt-1">
                <strong>{totalRegisterRows}</strong> Rows · 5 Tables
              </div>
            </div>
            <div className="text-[11px] font-semibold text-[var(--brand-primary)] dark:text-blue-400">Add / Edit Rows &rarr;</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate?.('settings')}
            className="text-left border border-[var(--border-color)] bg-white dark:bg-slate-900 p-3 hover:border-[var(--brand-primary)] transition-colors flex flex-col justify-between gap-2 min-h-[76px]"
          >
            <div>
              <div className="text-[11px] font-bold text-[var(--brand-primary)] dark:text-blue-400 uppercase tracking-wide">
                6. Settings &amp; Formulas
              </div>
              <div className="text-xs font-mono-num text-slate-700 dark:text-slate-300 mt-1">
                <strong>{customKpis.length}</strong> Custom · {settings.excelProtectionEnabled ? 'Locked' : 'Editable .xlsx'}
              </div>
            </div>
            <div className="text-[11px] font-semibold text-[var(--brand-primary)] dark:text-blue-400">Customize App &rarr;</div>
          </button>
        </div>
      </div>

      {/* KPI Card Row 1 — Single column mobile */}
      <div id="sec-hse-kpis" className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {row1Cards.map((c, idx) => (
          <KpiCard key={c.title} {...c} index={idx} />
        ))}
      </div>

      {/* KPI Card Row 2 — Single column mobile */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {row2Cards.map((c, idx) => (
          <KpiCard key={c.title} {...c} index={idx + 6} />
        ))}
      </div>

      {/* Custom Formula KPI Cards */}
      {customCards.length > 0 && (
        <div>
          <div className="bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-semibold mb-3 flex flex-wrap items-center justify-between gap-2">
            <span>CUSTOM FORMULA KPIs (USER-DEFINED)</span>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="bg-white text-[var(--brand-primary)] px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100"
              >
                Edit / Add Formulas
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {customCards.map((c, idx) => (
              <KpiCard key={c.title} {...c} index={idx} />
            ))}
          </div>
        </div>
      )}

      {/* Clean View Switcher for Charts to keep Mobile Clean & Uncluttered */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] pb-2">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Interactive Graphical Analytics
        </div>
        <div className="flex items-center gap-1.5">
          {(
            [
              ['all', 'All Charts'],
              ['capa', 'CAPA Charts'],
              ['rates', 'HSE Trends'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setChartTab(id)}
              className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
                chartTab === id
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-[var(--border-color)] hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Integrated CAPA Graphical Overview */}
      {(chartTab === 'all' || chartTab === 'capa') && (
        <div id="sec-capa-overview" className="space-y-3">
          <div className="bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
            <span>CAPA GRAPHICAL OVERVIEW — ACTIVE ACTIONS &amp; CLOSURE VELOCITY</span>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('capa')}
                className="bg-white text-[var(--brand-primary)] px-2.5 py-0.5 text-[11px] font-semibold hover:bg-slate-100"
              >
                Open Full CAPA Dashboard &rarr;
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div className="border border-[var(--border-color)] bg-white dark:bg-slate-900 p-3 text-center">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Total CAPAs (Cum)</div>
              <div className="text-xl font-bold text-[var(--brand-primary)] dark:text-white font-mono-num mt-1">{current.capaTotalCum}</div>
            </div>
            <div className="border border-[var(--border-color)] bg-white dark:bg-slate-900 p-3 text-center">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Open (Active)</div>
              <div className="text-xl font-bold text-[var(--brand-primary)] dark:text-white font-mono-num mt-1">{current.capaOpenCum}</div>
            </div>
            <div className="border border-[var(--border-color)] bg-white dark:bg-slate-900 p-3 text-center">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Closed CAPAs</div>
              <div className="text-xl font-bold text-[#2E7D32] dark:text-emerald-400 font-mono-num mt-1">{current.capaClosedCum}</div>
            </div>
            <div className="border border-[var(--border-color)] bg-white dark:bg-slate-900 p-3 text-center">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Overdue CAPAs</div>
              <div className={`text-xl font-bold font-mono-num mt-1 ${current.capaOverdueCum > 0 ? 'text-[#C62828] dark:text-red-400' : 'text-[#2E7D32] dark:text-emerald-400'}`}>
                {current.capaOverdueCum}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CorporateColumnChart
              title="Cumulative CAPA Status by Month"
              subtitle="Hover or tap a month bar to inspect Closed vs Active totals"
              categories={MONTHS}
              yLabel="CAPAs"
              stacked
              series={[
                { name: 'Closed', values: monthly.map((m) => m.capaClosedCum), color: 'var(--brand-primary)' },
                { name: 'Active (Open)', values: monthly.map((m) => m.capaOpenCum), color: '#94A3B8' },
              ]}
            />
            <CorporateHorizontalBarChart
              title="Open vs Overdue CAPAs by Department"
              subtitle="Departmental backlog comparison"
              items={snapshot.capaDeptOpenOverdue.map((d) => ({
                label: d.department,
                primary: d.open,
                secondary: d.overdue,
                primaryName: 'Open (Active)',
                secondaryName: 'Overdue',
              }))}
            />
          </div>
        </div>
      )}

      {/* HSE Performance Charts */}
      {(chartTab === 'all' || chartTab === 'rates') && (
        <div id="sec-hse-charts">
          <div className="bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-semibold mb-3">
            PERFORMANCE TRENDS &amp; INCIDENT ANALYTICS
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CorporateLineChart
              title="Monthly TRIR & LTIFR vs Target"
              subtitle="Tap any month point for exact rate values"
              categories={MONTHS}
              yLabel="Rate"
              series={[
                { name: 'TRIR', values: monthly.map((m) => m.trir), color: 'var(--brand-primary)' },
                { name: 'LTIFR', values: monthly.map((m) => m.ltifr), color: '#64748B' },
                { name: 'TRIR Target', values: monthly.map(() => tgt.trir), color: '#C62828', dashed: true },
              ]}
            />
            <CorporateColumnChart
              title="Incidents by Type (Monthly)"
              subtitle="Recordables, First Aid, and Near Miss counts"
              categories={MONTHS}
              yLabel="Count"
              series={[
                { name: 'Recordables', values: monthly.map((m) => m.recordableCount), color: 'var(--brand-primary)' },
                { name: 'First Aid', values: monthly.map((m) => m.facCount), color: '#64748B' },
                { name: 'Near Miss', values: monthly.map((m) => m.nearMissCount), color: '#94A3B8' },
              ]}
            />
            <CorporateHorizontalBarChart
              title={`Incidents by Department (YTD through ${settings.reportingMonth})`}
              subtitle="All incidents vs recordable injuries"
              items={snapshot.incidentsByDept.map((d) => ({
                label: d.department,
                primary: d.count,
                secondary: d.recordable,
                primaryName: 'All Incidents',
                secondaryName: 'Recordables',
              }))}
            />
            <CorporateColumnChart
              title="Total Man-Hours Worked by Month"
              subtitle="Workforce exposure hours across all sites"
              categories={MONTHS}
              yLabel="Hours"
              formatVal={(v) => `${Math.round(v / 1000)}k`}
              series={[
                { name: 'Man-Hours', values: monthly.map((m) => m.manHours), color: 'var(--brand-primary)' },
              ]}
            />
            <CorporateLineChart
              title="Leading vs Lagging Trend"
              subtitle="Near Misses (Leading) compared against Recordables (Lagging)"
              categories={MONTHS}
              yLabel="Count"
              formatVal={(v) => String(Math.round(v))}
              series={[
                { name: 'Near Misses (Leading)', values: monthly.map((m) => m.nearMissCount), color: '#2E7D32' },
                { name: 'Recordables (Lagging)', values: monthly.map((m) => m.recordableCount), color: '#C62828' },
              ]}
            />
            <CorporateHorizontalBarChart
              title={`Incident Severity Distribution (YTD through ${settings.reportingMonth})`}
              subtitle="Share of events by risk severity"
              items={snapshot.incidentsBySeverity.map((s) => ({
                label: s.severity,
                primary: s.count,
              }))}
            />
          </div>
        </div>
      )}

      {/* YTD Summary & Audit Findings — Mobile single-column cards + Desktop tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border border-[var(--border-color)] bg-white dark:bg-slate-900">
          <div className="bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-semibold">
            YTD EXECUTIVE PERFORMANCE SUMMARY
          </div>

          {/* Mobile Single-Column Cards */}
          <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
            {ytdSummaryRows.map((row) => (
              <div key={row.name} className="p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{row.name}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{row.cat}</div>
                  </div>
                  <div className="w-24 shrink-0">
                    <StatusBox status={row.status} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono-num bg-[var(--surface-muted)] dark:bg-slate-800 p-2">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">{settings.reportingMonth}</div>
                    <div className="font-semibold text-slate-900 dark:text-white">{row.mVal}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">YTD</div>
                    <div className="font-bold text-[var(--brand-primary)] dark:text-blue-400">{row.yVal}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Target</div>
                    <div className="font-semibold text-slate-700 dark:text-slate-300">{row.tgtStr}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto clean-scroll">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[var(--brand-primary)] text-white border-b border-slate-700">
                  <th className="text-left px-3 py-2 font-semibold">Indicator</th>
                  <th className="text-center px-2 py-2 font-semibold">Category</th>
                  <th className="text-right px-3 py-2 font-semibold">{settings.reportingMonth}</th>
                  <th className="text-right px-3 py-2 font-semibold">YTD</th>
                  <th className="text-right px-3 py-2 font-semibold">Target</th>
                  <th className="text-center px-3 py-2 font-semibold">YTD Status</th>
                </tr>
              </thead>
              <tbody>
                {ytdSummaryRows.map((row) => (
                  <tr key={row.name} className="border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-100">{row.name}</td>
                    <td className="px-2 py-2 text-center text-slate-600 dark:text-slate-400">{row.cat}</td>
                    <td className="px-3 py-2 text-right font-mono-num">{row.mVal}</td>
                    <td className="px-3 py-2 text-right font-mono-num font-semibold">{row.yVal}</td>
                    <td className="px-3 py-2 text-right font-mono-num text-slate-600 dark:text-slate-400">{row.tgtStr}</td>
                    <td className="px-2 py-1">
                      <StatusBox status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border border-[var(--border-color)] bg-white dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-semibold">
              AUDIT &amp; INSPECTION FINDINGS BY RISK LEVEL (YTD)
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
              {snapshot.auditFindingsByRisk.map((r) => {
                const pct = r.raised > 0 ? (r.closed / r.raised) * 100 : 100;
                return (
                  <div key={r.riskLevel} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{r.riskLevel} Risk</div>
                      <div className="text-[11px] font-mono-num text-slate-600 dark:text-slate-400">
                        Raised: {r.raised} · Closed: {r.closed}
                      </div>
                    </div>
                    <div className="font-mono-num font-bold text-sm text-[var(--brand-primary)] dark:text-blue-400">
                      {pct.toFixed(1)}%
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto clean-scroll">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[var(--brand-primary)] text-white border-b border-slate-700">
                    <th className="text-left px-3 py-2 font-semibold">Risk Level</th>
                    <th className="text-right px-3 py-2 font-semibold">Findings Raised</th>
                    <th className="text-right px-3 py-2 font-semibold">Findings Closed</th>
                    <th className="text-right px-3 py-2 font-semibold">Closure %</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.auditFindingsByRisk.map((r) => {
                    const pct = r.raised > 0 ? (r.closed / r.raised) * 100 : 100;
                    return (
                      <tr key={r.riskLevel} className="border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                        <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-100">{r.riskLevel}</td>
                        <td className="px-3 py-2 text-right font-mono-num">{r.raised}</td>
                        <td className="px-3 py-2 text-right font-mono-num">{r.closed}</td>
                        <td className="px-3 py-2 text-right font-mono-num font-semibold">
                          {pct.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-[var(--surface-muted)] dark:bg-slate-800 font-semibold border-t border-slate-300 dark:border-slate-700">
                    <td className="px-3 py-2">YTD Incident Breakdown Reconciliation</td>
                    <td className="px-3 py-2 text-right font-mono-num" colSpan={2}>
                      Dept Sum ({snapshot.incidentsByDept.reduce((s, d) => s + d.count, 0)}) vs Register
                    </td>
                    <td className="px-3 py-2 text-right font-mono-num">
                      {snapshot.incidentsByDept.reduce((s, d) => s + d.count, 0)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="px-4 py-3 border-t border-[var(--border-color)] text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap justify-between gap-2">
            <span>Latest Data Date: {snapshot.latestDataDate}</span>
            <span>Prepared by: {settings.preparedBy}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
