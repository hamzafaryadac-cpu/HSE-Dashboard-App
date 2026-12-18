import React, { useState } from 'react';
import { motion } from 'motion/react';
import { MONTHS, WorkbookDataset } from '../data/hseSampleData';
import {
  DashboardSnapshot,
  KpiStatus,
  MonthlyMetrics,
  evaluateCustomFormula,
  evaluateKpiStatus,
} from '../data/kpiCalculator';
import { SemanticStatusTag, formatCustomKpiValue } from './ExecutiveDashboardView';
import { MiniSparkline } from './SvgCharts';

interface SummaryRowSpec {
  id: string;
  cat: 'Lagging' | 'Leading' | 'CAPA' | 'Custom';
  name: string;
  unit: string;
  target: number | null;
  dir: 'Lower is better' | 'Higher is better' | 'Informational';
  getVal: (m: Omit<MonthlyMetrics, 'month'>) => number;
  fmt: (v: number) => string;
}

type CategoryFilter = 'All' | 'Lagging' | 'Leading' | 'CAPA' | 'Custom';

export function KpiSummaryView({
  dataset,
  snapshot,
}: {
  dataset: WorkbookDataset;
  snapshot: DashboardSnapshot;
}) {
  const { settings } = dataset;
  const { monthly, current, ytd } = snapshot;
  const t = settings.targets;
  const wp = settings.warningThresholdPct;
  const basis = settings.standardHoursBasis || 200000;
  const ltifrBasis = settings.ltifrBasis || 1000000;
  const ov = settings.kpiFormulaOverrides || {};
  const customKpis = settings.customKpis || [];

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');
  const [search, setSearch] = useState('');

  const rows: SummaryRowSpec[] = [
    { id: 'KPI-01', cat: 'Lagging', name: 'Total Man-Hours Worked', unit: 'Hours', target: null, dir: 'Informational', getVal: (m) => m.manHours, fmt: (v) => Math.round(v).toLocaleString() },
    { id: 'KPI-02', cat: 'Lagging', name: 'Safe Man-Hours Since Last LTI', unit: 'Hours', target: null, dir: 'Higher is better', getVal: (m) => m.safeManHoursSinceLti, fmt: (v) => Math.round(v).toLocaleString() },
    { id: 'KPI-03', cat: 'Lagging', name: 'Fatalities', unit: 'Count', target: t.fatalities, dir: 'Lower is better', getVal: (m) => m.fatalities, fmt: (v) => String(Math.round(v)) },
    { id: 'KPI-04', cat: 'Lagging', name: 'Lost Time Injuries (LTI)', unit: 'Count', target: t.ltiCount, dir: 'Lower is better', getVal: (m) => m.ltiCount, fmt: (v) => String(Math.round(v)) },
    {
      id: 'KPI-05',
      cat: 'Lagging',
      name: ov['KPI-05']?.name || (ltifrBasis === 200000 ? 'LTIFR (per 200k hrs)' : 'LTIFR (per 1M hrs)'),
      unit: ov['KPI-05']?.unit || (ltifrBasis === 200000 ? 'Rate / 200k' : 'Rate / 1M'),
      target: t.ltifr,
      dir: 'Lower is better',
      getVal: (m) => m.ltifr,
      fmt: (v) => v.toFixed(2),
    },
    {
      id: 'KPI-06',
      cat: 'Lagging',
      name: ov['KPI-06']?.name || 'TRIR (Total Recordable Rate)',
      unit: ov['KPI-06']?.unit || 'Rate / Basis',
      target: t.trir,
      dir: 'Lower is better',
      getVal: (m) => m.trir,
      fmt: (v) => v.toFixed(2),
    },
    {
      id: 'KPI-07',
      cat: 'Lagging',
      name: ov['KPI-07']?.name || 'DART Rate',
      unit: ov['KPI-07']?.unit || 'Rate / Basis',
      target: t.dartRate,
      dir: 'Lower is better',
      getVal: (m) => m.dartRate,
      fmt: (v) => v.toFixed(2),
    },
    {
      id: 'KPI-08',
      cat: 'Lagging',
      name: ov['KPI-08']?.name || 'Severity Rate',
      unit: ov['KPI-08']?.unit || 'Days / Basis',
      target: t.severityRate,
      dir: 'Lower is better',
      getVal: (m) => m.severityRate,
      fmt: (v) => v.toFixed(1),
    },
    { id: 'KPI-09', cat: 'Lagging', name: 'Days Since Last LTI', unit: 'Days', target: t.daysSinceLastLti, dir: 'Higher is better', getVal: (m) => m.daysSinceLastLti, fmt: (v) => String(Math.round(v)) },
    { id: 'KPI-10', cat: 'Lagging', name: 'First Aid Cases (FAC)', unit: 'Count', target: null, dir: 'Informational', getVal: (m) => m.facCount, fmt: (v) => String(Math.round(v)) },
    { id: 'KPI-11', cat: 'Lagging', name: 'Medical Treatment Cases (MTC)', unit: 'Count', target: null, dir: 'Informational', getVal: (m) => m.mtcCount, fmt: (v) => String(Math.round(v)) },
    { id: 'KPI-12', cat: 'Lagging', name: 'Restricted Work Cases (RWC)', unit: 'Count', target: null, dir: 'Informational', getVal: (m) => m.rwcCount, fmt: (v) => String(Math.round(v)) },
    { id: 'KPI-13', cat: 'Lagging', name: 'Property Damage & Env Incidents', unit: 'Count', target: null, dir: 'Informational', getVal: (m) => m.propDamageEnvCount, fmt: (v) => String(Math.round(v)) },
    { id: 'KPI-14', cat: 'Leading', name: 'Near Miss Reports', unit: 'Count', target: null, dir: 'Informational', getVal: (m) => m.nearMissCount, fmt: (v) => String(Math.round(v)) },
    { id: 'KPI-15', cat: 'Leading', name: 'Near Miss to Recordable Ratio', unit: 'Ratio', target: t.nearMissRatio, dir: 'Higher is better', getVal: (m) => m.nearMissRatio, fmt: (v) => v.toFixed(1) },
    { id: 'KPI-16', cat: 'Leading', name: 'Safety Observations / 100 Emp', unit: 'Obs / 100', target: t.obsPer100, dir: 'Higher is better', getVal: (m) => m.obsPer100, fmt: (v) => v.toFixed(1) },
    { id: 'KPI-17', cat: 'Leading', name: 'Inspection Completion %', unit: '%', target: t.inspectionCompletionPct, dir: 'Higher is better', getVal: (m) => m.inspectionCompletionPct, fmt: (v) => `${(v * 100).toFixed(1)}%` },
    { id: 'KPI-18', cat: 'Leading', name: 'Inspection Findings Closure %', unit: '%', target: t.findingsClosurePct, dir: 'Higher is better', getVal: (m) => m.findingsClosurePct, fmt: (v) => `${(v * 100).toFixed(1)}%` },
    { id: 'KPI-19', cat: 'Leading', name: 'Training Compliance %', unit: '%', target: t.trainingCompliancePct, dir: 'Higher is better', getVal: (m) => m.trainingCompliancePct, fmt: (v) => `${(v * 100).toFixed(1)}%` },
    { id: 'KPI-20', cat: 'Leading', name: 'PPE Compliance %', unit: '%', target: t.ppeCompliancePct, dir: 'Higher is better', getVal: (m) => m.ppeCompliancePct, fmt: (v) => `${(v * 100).toFixed(1)}%` },
    { id: 'KPI-21', cat: 'CAPA', name: 'Total CAPAs Raised (Cumulative)', unit: 'Count', target: null, dir: 'Informational', getVal: (m) => m.capaTotalCum, fmt: (v) => String(Math.round(v)) },
    { id: 'KPI-22', cat: 'CAPA', name: 'Open (Active) CAPAs', unit: 'Count', target: null, dir: 'Informational', getVal: (m) => m.capaOpenCum, fmt: (v) => String(Math.round(v)) },
    { id: 'KPI-23', cat: 'CAPA', name: 'Closed CAPAs (Cumulative)', unit: 'Count', target: null, dir: 'Informational', getVal: (m) => m.capaClosedCum, fmt: (v) => String(Math.round(v)) },
    { id: 'KPI-24', cat: 'CAPA', name: 'Overdue CAPAs', unit: 'Count', target: 0, dir: 'Lower is better', getVal: (m) => m.capaOverdueCum, fmt: (v) => String(Math.round(v)) },
    { id: 'KPI-25', cat: 'CAPA', name: 'CAPA Closure Rate %', unit: '%', target: t.capaClosureRatePct, dir: 'Higher is better', getVal: (m) => m.capaClosureRatePct, fmt: (v) => `${(v * 100).toFixed(1)}%` },
    { id: 'KPI-26', cat: 'CAPA', name: 'On-Time CAPA Closure Rate %', unit: '%', target: t.capaOnTimeRatePct, dir: 'Higher is better', getVal: (m) => m.capaOnTimeRatePct, fmt: (v) => `${(v * 100).toFixed(1)}%` },
    { id: 'KPI-27', cat: 'CAPA', name: 'Overdue CAPA %', unit: '%', target: t.overdueCapaPct, dir: 'Lower is better', getVal: (m) => m.overdueCapaPct, fmt: (v) => `${(v * 100).toFixed(1)}%` },
    { id: 'KPI-28', cat: 'CAPA', name: 'Average Closure Time (Days)', unit: 'Days', target: t.avgClosureDays, dir: 'Lower is better', getVal: (m) => m.avgClosureDays, fmt: (v) => v.toFixed(1) },
    { id: 'KPI-29', cat: 'CAPA', name: 'Average Overdue Days', unit: 'Days', target: null, dir: 'Lower is better', getVal: (m) => m.avgOverdueDays, fmt: (v) => v.toFixed(1) },
    { id: 'KPI-30', cat: 'CAPA', name: 'CAPA Effectiveness Rate %', unit: '%', target: t.capaEffectivenessPct, dir: 'Higher is better', getVal: (m) => m.capaEffectivenessPct, fmt: (v) => `${(v * 100).toFixed(1)}%` },
    { id: 'KPI-31', cat: 'CAPA', name: 'Repeat Incident Rate %', unit: '%', target: t.repeatIncidentRatePct, dir: 'Lower is better', getVal: (m) => m.repeatIncidentRatePct, fmt: (v) => `${(v * 100).toFixed(1)}%` },
    ...customKpis.map((ck) => ({
      id: ck.id,
      cat: ck.category,
      name: ck.name,
      unit: ck.unit,
      target: ck.target,
      dir: ck.direction,
      getVal: (m: Omit<MonthlyMetrics, 'month'>) =>
        evaluateCustomFormula(ck.formulaExpr, m, basis, ltifrBasis),
      fmt: (v: number) => formatCustomKpiValue(v, ck.numFmt),
    })),
  ];

  const q = search.trim().toLowerCase();
  const filteredRows = rows.filter(
    (r) =>
      (categoryFilter === 'All' || r.cat === categoryFilter) &&
      (!q || r.name.toLowerCase().includes(q) || r.id.toLowerCase().includes(q))
  );

  return (
    <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-[#1F2A44]">
            KPI Summary Matrix &amp; 12-Month Sparklines
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Active Month: {settings.reportingMonth} {settings.reportingYear} · {rows.length} Live KPIs (31 Core + {customKpis.length} Custom)
          </p>
        </div>
      </div>

      {/* Category Tabs & Search */}
      <div className="px-5 py-3 bg-slate-50/70 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-3 sm:inline-flex rounded-lg border border-slate-200 bg-white p-1 gap-1">
          {(['All', 'Lagging', 'Leading', 'CAPA', 'Custom'] as CategoryFilter[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                categoryFilter === cat
                  ? 'bg-[#1F2A44] text-white'
                  : 'text-slate-600 hover:text-[#1F2A44]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search KPI name or ID..."
          className="rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 px-3 py-2 text-xs w-full sm:w-64 focus:outline-none focus:border-[#1F2A44]"
        />
      </div>

      {/* Mobile Single-Column KPI Cards — Spacious 2x2 grid */}
      <div className="md:hidden divide-y divide-slate-100">
        {filteredRows.map((r, idx) => {
          const act = r.getVal(current);
          const ytdVal = r.getVal(ytd);
          const variance = r.target !== null ? act - r.target : null;
          const status: KpiStatus =
            r.target === null ? 'Info' : evaluateKpiStatus(act, r.target, r.dir, wp);
          const series = monthly.map((m) => r.getVal(m));

          return (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, delay: Math.min(idx * 0.015, 0.2) }}
              className="p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono-num text-slate-500">
                    {r.id} · {r.cat} · {r.unit}
                  </div>
                  <div className="text-xs font-bold text-[#1F2A44] mt-0.5">{r.name}</div>
                </div>
                <SemanticStatusTag status={status} />
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-[11px] font-mono-num bg-slate-50 rounded-lg p-3">
                <div>
                  <div className="text-slate-500">{settings.reportingMonth}</div>
                  <div className="font-bold text-[#1F2A44] text-sm">{r.fmt(act)}</div>
                </div>
                <div>
                  <div className="text-slate-500">YTD</div>
                  <div className="font-semibold text-slate-900 text-sm">{r.fmt(ytdVal)}</div>
                </div>
                <div>
                  <div className="text-slate-500">Target</div>
                  <div className="text-slate-700">{r.target === null ? '-' : r.fmt(r.target)}</div>
                </div>
                <div>
                  <div className="text-slate-500">Variance</div>
                  <div className="text-slate-700">{variance === null ? '-' : r.fmt(variance)}</div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-slate-500">12-Month Trend</span>
                <MiniSparkline values={series} />
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Desktop Full 12-Month Matrix */}
      <div className="hidden md:block overflow-x-auto clean-scroll">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <th className="px-3 py-2.5 text-center whitespace-nowrap">ID</th>
              <th className="px-2 py-2.5 text-center whitespace-nowrap">Cat</th>
              <th className="px-3 py-2.5 text-left whitespace-nowrap">KPI Name</th>
              <th className="px-2 py-2.5 text-right whitespace-nowrap">Target</th>
              <th className="px-2 py-2.5 text-right whitespace-nowrap">Actual ({settings.reportingMonth})</th>
              <th className="px-2 py-2.5 text-right whitespace-nowrap">YTD</th>
              <th className="px-2 py-2.5 text-right whitespace-nowrap">Var</th>
              <th className="px-3 py-2.5 text-center whitespace-nowrap">Status</th>
              <th className="px-2 py-2.5 text-center whitespace-nowrap">12-Mo Trend</th>
              {MONTHS.map((m) => (
                <th
                  key={m}
                  className={`px-2 py-2.5 text-right whitespace-nowrap ${
                    m === settings.reportingMonth ? 'bg-[#EEF2F7] text-[#1F2A44] font-bold' : ''
                  }`}
                >
                  {m}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((r, idx) => {
              const act = r.getVal(current);
              const ytdVal = r.getVal(ytd);
              const variance = r.target !== null ? act - r.target : null;
              const status: KpiStatus =
                r.target === null
                  ? 'Info'
                  : evaluateKpiStatus(act, r.target, r.dir, wp);
              const series = monthly.map((m) => r.getVal(m));

              return (
                <tr
                  key={r.id}
                  className={`border-b border-slate-100 hover:bg-slate-50/80 ${
                    idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'
                  }`}
                >
                  <td className="px-3 py-2 text-center font-mono-num text-slate-500">{r.id}</td>
                  <td className="px-2 py-2 text-center text-slate-500">{r.cat}</td>
                  <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">{r.name}</td>
                  <td className="px-2 py-2 text-right font-mono-num text-slate-500">
                    {r.target === null ? '-' : r.fmt(r.target)}
                  </td>
                  <td className="px-2 py-2 text-right font-mono-num font-bold text-[#1F2A44]">
                    {r.fmt(act)}
                  </td>
                  <td className="px-2 py-2 text-right font-mono-num font-semibold text-slate-900">{r.fmt(ytdVal)}</td>
                  <td className="px-2 py-2 text-right font-mono-num text-slate-500">
                    {variance === null ? '-' : r.fmt(variance)}
                  </td>
                  <td className="px-3 py-1.5 text-center">
                    <SemanticStatusTag status={status} />
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <MiniSparkline values={series} />
                  </td>
                  {series.map((v, mIdx) => (
                    <td
                      key={MONTHS[mIdx]}
                      className={`px-2 py-2 text-right font-mono-num ${
                        MONTHS[mIdx] === settings.reportingMonth
                          ? 'bg-[#EEF2F7] font-semibold text-[#1F2A44]'
                          : 'text-slate-600'
                      }`}
                    >
                      {r.fmt(v)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
