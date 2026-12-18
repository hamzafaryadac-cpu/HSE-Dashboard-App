import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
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

export function SemanticStatusTag({ status }: { status: KpiStatus }) {
  if (status === 'On Target') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-[#16A34A] border border-emerald-200 whitespace-nowrap">
        On Target
      </span>
    );
  }
  if (status === 'Warning') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-[#D97706] border border-amber-200 whitespace-nowrap">
        Warning
      </span>
    );
  }
  if (status === 'Off Target') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-red-50 text-[#DC2626] border border-red-200 whitespace-nowrap">
        Off Target
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
      Info
    </span>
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
      transition={{ duration: 0.2, delay: Math.min(index * 0.025, 0.22), ease: [0.16, 1, 0.3, 1] }}
      className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-slate-600 leading-snug line-clamp-2" title={title}>
          {title}
        </span>
        <SemanticStatusTag status={status} />
      </div>

      <div className="text-2xl font-bold text-[#1F2A44] font-mono-num tracking-tight">
        {valueStr}
      </div>

      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-mono-num">
        <span>Target {targetStr}</span>
        <span className="font-semibold text-[#1F2A44]">YTD {ytdStr}</span>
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
      {/* Light Executive Overview Header & Month Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#1F2A44] tracking-tight">
              {settings.dashboardTitle || 'ITSWF Dashboard'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {settings.companyName} · {settings.siteName} · Basis {basis.toLocaleString()} hrs · LTIFR {ltifrBasis.toLocaleString()} hrs
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="month-selector" className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                Reporting Month
              </label>
              <select
                id="month-selector"
                value={settings.reportingMonth}
                onChange={(e) => onSelectMonth(e.target.value as MonthCode)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#1F2A44] focus:outline-none focus:border-[#1F2A44] min-h-[38px]"
              >
                {MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m} {settings.reportingYear}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Clean Unboxed Exposure Summary Strip */}
        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="flex items-baseline justify-between sm:block">
            <span className="text-slate-500">Month Man-Hours</span>
            <div className="text-base font-bold text-[#1F2A44] font-mono-num sm:mt-0.5">
              {current.manHours.toLocaleString()}
            </div>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <span className="text-slate-500">YTD Man-Hours ({settings.reportingYear})</span>
            <div className="text-base font-bold text-[#1F2A44] font-mono-num sm:mt-0.5">
              {ytd.manHours.toLocaleString()}
            </div>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <span className="text-slate-500">Safe Hours Since Last LTI (As of {snapshot.asOfDate})</span>
            <div className="text-base font-bold text-[#16A34A] font-mono-num sm:mt-0.5">
              {current.safeManHoursSinceLti.toLocaleString()}
            </div>
          </div>
        </div>
      </section>

      {/* Graphical Command Map — Single-column mobile, clean interactive jump cards */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1F2A44] uppercase tracking-wider">
            Command Map
          </h2>
          <span className="text-xs text-slate-500">Tap any module to inspect</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <button
            type="button"
            onClick={() => jumpToSection('sec-hse-kpis')}
            className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-[#1F2A44] transition-colors flex flex-col justify-between gap-3 min-h-[88px] group"
          >
            <div>
              <div className="flex items-center justify-between gap-1 text-xs font-semibold text-[#1F2A44]">
                <span>HSE Rates</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1F2A44]" />
              </div>
              <div className="text-xs font-mono-num text-slate-600 mt-1.5">
                TRIR <strong className="text-[#1F2A44]">{current.trir.toFixed(2)}</strong> · LTIFR <strong className="text-[#1F2A44]">{current.ltifr.toFixed(2)}</strong>
              </div>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full ${current.trir <= tgt.trir ? 'bg-[#16A34A]' : 'bg-[#DC2626]'}`}
                style={{ width: `${Math.min(100, Math.round((current.trir / Math.max(0.1, tgt.trir * 2)) * 100))}%` }}
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('capa') : jumpToSection('sec-capa-overview'))}
            className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-[#1F2A44] transition-colors flex flex-col justify-between gap-3 min-h-[88px] group"
          >
            <div>
              <div className="flex items-center justify-between gap-1 text-xs font-semibold text-[#1F2A44]">
                <span>CAPA Tracker</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1F2A44]" />
              </div>
              <div className="text-xs font-mono-num text-slate-600 mt-1.5">
                Open <strong className="text-[#1F2A44]">{current.capaOpenCum}</strong> · Overdue{' '}
                <strong className={current.capaOverdueCum > 0 ? 'text-[#DC2626]' : 'text-[#1F2A44]'}>
                  {current.capaOverdueCum}
                </strong>
              </div>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-[#1F2A44]" style={{ width: `${capaClosurePctNum}%` }} />
            </div>
          </button>

          <button
            type="button"
            onClick={() => jumpToSection('sec-hse-charts')}
            className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-[#1F2A44] transition-colors flex flex-col justify-between gap-3 min-h-[88px] group"
          >
            <div>
              <div className="flex items-center justify-between gap-1 text-xs font-semibold text-[#1F2A44]">
                <span>Compliance</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1F2A44]" />
              </div>
              <div className="text-xs font-mono-num text-slate-600 mt-1.5">
                Insp <strong className="text-[#1F2A44]">{inspPctNum}%</strong> · Train <strong className="text-[#1F2A44]">{trainPctNum}%</strong>
              </div>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-[#16A34A]" style={{ width: `${Math.round((inspPctNum + trainPctNum) / 2)}%` }} />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate?.('summary')}
            className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-[#1F2A44] transition-colors flex flex-col justify-between gap-3 min-h-[88px] group"
          >
            <div>
              <div className="flex items-center justify-between gap-1 text-xs font-semibold text-[#1F2A44]">
                <span>KPI Matrix</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1F2A44]" />
              </div>
              <div className="text-xs font-mono-num text-slate-600 mt-1.5">
                <strong className="text-[#1F2A44]">{31 + customKpis.length}</strong> KPIs · 12-Mo Trend
              </div>
            </div>
            <div className="text-[11px] font-semibold text-[#1F2A44]">Open Matrix</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate?.('data')}
            className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-[#1F2A44] transition-colors flex flex-col justify-between gap-3 min-h-[88px] group"
          >
            <div>
              <div className="flex items-center justify-between gap-1 text-xs font-semibold text-[#1F2A44]">
                <span>Data Registers</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1F2A44]" />
              </div>
              <div className="text-xs font-mono-num text-slate-600 mt-1.5">
                <strong className="text-[#1F2A44]">{totalRegisterRows}</strong> Rows · 5 Tables
              </div>
            </div>
            <div className="text-[11px] font-semibold text-[#1F2A44]">Add / Edit Rows</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate?.('settings')}
            className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-[#1F2A44] transition-colors flex flex-col justify-between gap-3 min-h-[88px] group"
          >
            <div>
              <div className="flex items-center justify-between gap-1 text-xs font-semibold text-[#1F2A44]">
                <span>Formulas &amp; Rules</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1F2A44]" />
              </div>
              <div className="text-xs font-mono-num text-slate-600 mt-1.5">
                <strong className="text-[#1F2A44]">{customKpis.length}</strong> Custom · {settings.excelProtectionEnabled ? 'Locked' : 'Editable'}
              </div>
            </div>
            <div className="text-[11px] font-semibold text-[#1F2A44]">Customize App</div>
          </button>
        </div>
      </section>

      {/* Core HSE & Compliance KPI Grid */}
      <section id="sec-hse-kpis" className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1F2A44] uppercase tracking-wider">
            Key Safety &amp; Compliance Indicators ({settings.reportingMonth})
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {row1Cards.map((c, idx) => (
            <KpiCard key={c.title} {...c} index={idx} />
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {row2Cards.map((c, idx) => (
            <KpiCard key={c.title} {...c} index={idx + 6} />
          ))}
        </div>
      </section>

      {/* Custom Formula KPI Cards */}
      {customCards.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#1F2A44] uppercase tracking-wider">
              Custom Formula KPIs
            </h2>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="text-xs font-semibold text-[#1F2A44] hover:underline"
              >
                Edit / Add Formulas
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            {customCards.map((c, idx) => (
              <KpiCard key={c.title} {...c} index={idx} />
            ))}
          </div>
        </section>
      )}

      {/* Clean View Switcher for Graphical Analytics */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-b border-slate-200 pb-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#1F2A44]">
          Graphical Analytics
        </h2>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 gap-1">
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
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                chartTab === id
                  ? 'bg-[#1F2A44] text-white'
                  : 'text-slate-600 hover:text-[#1F2A44]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Integrated CAPA Graphical Overview */}
      {(chartTab === 'all' || chartTab === 'capa') && (
        <section id="sec-capa-overview" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#1F2A44]">CAPA Overview &amp; Closure Velocity</h3>
              <p className="text-xs text-slate-500">
                Total {current.capaTotalCum} · Open {current.capaOpenCum} · Closed {current.capaClosedCum} · Overdue{' '}
                <strong className={current.capaOverdueCum > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'}>
                  {current.capaOverdueCum}
                </strong>
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('capa')}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-[#1F2A44] hover:border-[#1F2A44] transition-colors"
              >
                Open Full CAPA Dashboard
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CorporateColumnChart
              title="Cumulative CAPA Status by Month"
              subtitle="Hover or tap a month bar to inspect Closed vs Active totals"
              categories={MONTHS}
              yLabel="CAPAs"
              stacked
              series={[
                { name: 'Closed', values: monthly.map((m) => m.capaClosedCum), color: '#1F2A44' },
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
        </section>
      )}

      {/* HSE Performance Charts */}
      {(chartTab === 'all' || chartTab === 'rates') && (
        <section id="sec-hse-charts" className="space-y-4">
          <h3 className="text-sm font-bold text-[#1F2A44]">Performance Trends &amp; Incident Analytics</h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CorporateLineChart
              title="Monthly TRIR & LTIFR vs Target"
              subtitle="Tap any month point for exact rate values"
              categories={MONTHS}
              yLabel="Rate"
              series={[
                { name: 'TRIR', values: monthly.map((m) => m.trir), color: '#1F2A44' },
                { name: 'LTIFR', values: monthly.map((m) => m.ltifr), color: '#64748B' },
                { name: 'TRIR Target', values: monthly.map(() => tgt.trir), color: '#DC2626', dashed: true },
              ]}
            />
            <CorporateColumnChart
              title="Incidents by Type (Monthly)"
              subtitle="Recordables, First Aid, and Near Miss counts"
              categories={MONTHS}
              yLabel="Count"
              series={[
                { name: 'Recordables', values: monthly.map((m) => m.recordableCount), color: '#1F2A44' },
                { name: 'First Aid', values: monthly.map((m) => m.facCount), color: '#64748B' },
                { name: 'Near Miss', values: monthly.map((m) => m.nearMissCount), color: '#CBD5E1' },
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
                { name: 'Man-Hours', values: monthly.map((m) => m.manHours), color: '#1F2A44' },
              ]}
            />
            <CorporateLineChart
              title="Leading vs Lagging Trend"
              subtitle="Near Misses (Leading) compared against Recordables (Lagging)"
              categories={MONTHS}
              yLabel="Count"
              formatVal={(v) => String(Math.round(v))}
              series={[
                { name: 'Near Misses (Leading)', values: monthly.map((m) => m.nearMissCount), color: '#16A34A' },
                { name: 'Recordables (Lagging)', values: monthly.map((m) => m.recordableCount), color: '#DC2626' },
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
        </section>
      )}

      {/* YTD Summary & Audit Findings — Mobile single-column cards + Desktop tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
            <h3 className="text-sm font-bold text-[#1F2A44]">YTD Executive Performance Summary</h3>
          </div>

          {/* Mobile Single-Column Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {ytdSummaryRows.map((row) => (
              <div key={row.name} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#1F2A44]">{row.name}</div>
                    <div className="text-[11px] text-slate-500">{row.cat}</div>
                  </div>
                  <SemanticStatusTag status={row.status} />
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono-num bg-slate-50 rounded-lg p-2.5">
                  <div>
                    <div className="text-slate-500">{settings.reportingMonth}</div>
                    <div className="font-semibold text-slate-900">{row.mVal}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">YTD</div>
                    <div className="font-bold text-[#1F2A44]">{row.yVal}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Target</div>
                    <div className="font-semibold text-slate-700">{row.tgtStr}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto clean-scroll">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <th className="text-left px-4 py-2.5 font-semibold">Indicator</th>
                  <th className="text-center px-2 py-2.5 font-semibold">Category</th>
                  <th className="text-right px-3 py-2.5 font-semibold">{settings.reportingMonth}</th>
                  <th className="text-right px-3 py-2.5 font-semibold">YTD</th>
                  <th className="text-right px-3 py-2.5 font-semibold">Target</th>
                  <th className="text-center px-4 py-2.5 font-semibold">YTD Status</th>
                </tr>
              </thead>
              <tbody>
                {ytdSummaryRows.map((row) => (
                  <tr key={row.name} className="border-b border-slate-100 hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{row.name}</td>
                    <td className="px-2 py-2.5 text-center text-slate-500">{row.cat}</td>
                    <td className="px-3 py-2.5 text-right font-mono-num">{row.mVal}</td>
                    <td className="px-3 py-2.5 text-right font-mono-num font-semibold text-[#1F2A44]">{row.yVal}</td>
                    <td className="px-3 py-2.5 text-right font-mono-num text-slate-500">{row.tgtStr}</td>
                    <td className="px-4 py-2 text-center">
                      <SemanticStatusTag status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
              <h3 className="text-sm font-bold text-[#1F2A44]">Audit &amp; Inspection Findings by Risk Level (YTD)</h3>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {snapshot.auditFindingsByRisk.map((r) => {
                const pct = r.raised > 0 ? (r.closed / r.raised) * 100 : 100;
                return (
                  <div key={r.riskLevel} className="p-4 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-[#1F2A44]">{r.riskLevel} Risk</div>
                      <div className="text-[11px] font-mono-num text-slate-500 mt-0.5">
                        Raised: {r.raised} · Closed: {r.closed}
                      </div>
                    </div>
                    <div className="font-mono-num font-bold text-sm text-[#1F2A44]">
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
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th className="text-left px-4 py-2.5 font-semibold">Risk Level</th>
                    <th className="text-right px-3 py-2.5 font-semibold">Findings Raised</th>
                    <th className="text-right px-3 py-2.5 font-semibold">Findings Closed</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Closure %</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.auditFindingsByRisk.map((r) => {
                    const pct = r.raised > 0 ? (r.closed / r.raised) * 100 : 100;
                    return (
                      <tr key={r.riskLevel} className="border-b border-slate-100 hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-medium text-slate-900">{r.riskLevel}</td>
                        <td className="px-3 py-2.5 text-right font-mono-num">{r.raised}</td>
                        <td className="px-3 py-2.5 text-right font-mono-num">{r.closed}</td>
                        <td className="px-4 py-2.5 text-right font-mono-num font-semibold text-[#1F2A44]">
                          {pct.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-slate-50/80 font-semibold border-t border-slate-200">
                    <td className="px-4 py-2.5 text-[#1F2A44]">YTD Incident Reconciliation</td>
                    <td className="px-3 py-2.5 text-right font-mono-num text-slate-600" colSpan={2}>
                      Dept Sum ({snapshot.incidentsByDept.reduce((s, d) => s + d.count, 0)}) vs Register
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-num text-[#1F2A44]">
                      {snapshot.incidentsByDept.reduce((s, d) => s + d.count, 0)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="px-5 py-3 border-t border-slate-200 text-xs text-slate-500 flex flex-wrap justify-between gap-2 bg-slate-50/50">
            <span>Latest Data Date: <strong className="font-mono-num text-slate-700">{snapshot.latestDataDate}</strong></span>
            <span>Prepared by: <strong className="text-slate-700">{settings.preparedBy}</strong></span>
          </div>
        </div>
      </div>
    </div>
  );
}
