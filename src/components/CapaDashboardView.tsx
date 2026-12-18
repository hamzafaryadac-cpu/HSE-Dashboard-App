import React from 'react';
import { motion } from 'motion/react';
import { CAPA_STATUSES, MONTHS, PRIORITIES, WorkbookDataset } from '../data/hseSampleData';
import { DashboardSnapshot, KpiStatus, evaluateKpiStatus } from '../data/kpiCalculator';
import { SemanticStatusTag } from './ExecutiveDashboardView';
import {
  CorporateColumnChart,
  CorporateHorizontalBarChart,
  CorporateLineChart,
} from './SvgCharts';

export function CapaDashboardView({
  dataset,
  snapshot,
}: {
  dataset: WorkbookDataset;
  snapshot: DashboardSnapshot;
}) {
  const { settings } = dataset;
  const {
    current,
    monthly,
    overdueWatchlist,
    capaAgingBuckets,
    capaByPriority,
    capaBySource,
    capaDeptOpenOverdue,
    capaPriorityStatusMatrix,
  } = snapshot;
  const wp = settings.warningThresholdPct;
  const tgt = settings.targets;

  const cards: { title: string; val: string; target: string; status: KpiStatus }[] = [
    { title: 'Total CAPAs', val: String(current.capaTotalCum), target: 'Cumulative', status: 'Info' },
    { title: 'Open (Active)', val: String(current.capaOpenCum), target: 'Unclosed', status: 'Info' },
    { title: 'Closed CAPAs', val: String(current.capaClosedCum), target: 'Verified', status: 'Info' },
    {
      title: 'Overdue CAPAs',
      val: String(current.capaOverdueCum),
      target: 'Target 0',
      status: evaluateKpiStatus(current.capaOverdueCum, 0, 'Lower is better', wp),
    },
    {
      title: 'Closure Rate %',
      val: `${(current.capaClosureRatePct * 100).toFixed(1)}%`,
      target: `Target ${(tgt.capaClosureRatePct * 100).toFixed(0)}%`,
      status: evaluateKpiStatus(current.capaClosureRatePct, tgt.capaClosureRatePct, 'Higher is better', wp),
    },
    {
      title: 'On-Time Closure %',
      val: `${(current.capaOnTimeRatePct * 100).toFixed(1)}%`,
      target: `Target ${(tgt.capaOnTimeRatePct * 100).toFixed(0)}%`,
      status: evaluateKpiStatus(current.capaOnTimeRatePct, tgt.capaOnTimeRatePct, 'Higher is better', wp),
    },
    {
      title: 'Avg Closure Days',
      val: current.avgClosureDays.toFixed(1),
      target: `Target ${tgt.avgClosureDays}`,
      status: evaluateKpiStatus(current.avgClosureDays, tgt.avgClosureDays, 'Lower is better', wp),
    },
    {
      title: 'Effectiveness Rate %',
      val: `${(current.capaEffectivenessPct * 100).toFixed(1)}%`,
      target: `Target ${(tgt.capaEffectivenessPct * 100).toFixed(0)}%`,
      status: evaluateKpiStatus(current.capaEffectivenessPct, tgt.capaEffectivenessPct, 'Higher is better', wp),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Light Executive CAPA Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1F2A44] tracking-tight">
            CAPA Performance &amp; Action Tracking
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {settings.companyName} · Active Month: {settings.reportingMonth} {settings.reportingYear} · As-Of {snapshot.asOfDate}
          </p>
        </div>
        <div className="text-xs text-slate-600 font-mono-num">
          Open (<strong className="text-[#1F2A44]">{current.capaOpenCum}</strong>) + Closed (
          <strong className="text-[#16A34A]">{current.capaClosedCum}</strong>) = Total (
          <strong className="text-[#1F2A44]">{current.capaTotalCum}</strong>)
        </div>
      </section>

      {/* 8 CAPA KPI Cards — Clean responsive grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((c, idx) => (
          <motion.div
            key={c.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: idx * 0.03 }}
            className="border border-slate-200 bg-white rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">{c.title}</span>
              <SemanticStatusTag status={c.status} />
            </div>
            <div className="text-2xl font-bold text-[#1F2A44] font-mono-num">
              {c.val}
            </div>
            <div className="pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 font-mono-num">
              {c.target}
            </div>
          </motion.div>
        ))}
      </div>

      {/* 6 CAPA Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <CorporateColumnChart
          title="Cumulative CAPA Status by Month"
          subtitle="Closed actions vs remaining Active backlog"
          categories={MONTHS}
          yLabel="CAPAs"
          stacked
          series={[
            { name: 'Closed', values: monthly.map((m) => m.capaClosedCum), color: '#1F2A44' },
            { name: 'Active (Open)', values: monthly.map((m) => m.capaOpenCum), color: '#94A3B8' },
          ]}
        />
        <CorporateColumnChart
          title="CAPA Aging Buckets (Active CAPAs)"
          subtitle="Days elapsed since target or raise date"
          categories={capaAgingBuckets.map((b) => b.bucket)}
          yLabel="Count"
          series={[
            { name: 'Active CAPAs', values: capaAgingBuckets.map((b) => b.count), color: '#1F2A44' },
          ]}
        />
        <CorporateHorizontalBarChart
          title="CAPAs by Priority"
          subtitle="Distribution across Critical, High, Medium, and Low"
          items={capaByPriority.map((p) => ({ label: p.priority, primary: p.count }))}
        />
        <CorporateHorizontalBarChart
          title="CAPAs by Source"
          subtitle="Origin channel of corrective & preventive actions"
          items={capaBySource.map((s) => ({ label: s.source, primary: s.count }))}
        />
        <CorporateHorizontalBarChart
          title="Open vs Overdue CAPAs by Department"
          subtitle="Departmental accountability & backlog risk"
          items={capaDeptOpenOverdue.map((d) => ({
            label: d.department,
            primary: d.open,
            secondary: d.overdue,
            primaryName: 'Open (Active)',
            secondaryName: 'Overdue',
          }))}
        />
        <CorporateLineChart
          title="Monthly CAPAs Raised vs Closed"
          subtitle="Monthly intake vs closure throughput"
          categories={MONTHS}
          yLabel="Count"
          formatVal={(v) => String(Math.round(v))}
          series={[
            { name: 'Raised', values: monthly.map((m) => m.capaRaisedInMonth), color: '#1F2A44' },
            { name: 'Closed', values: monthly.map((m) => m.capaClosedInMonth), color: '#16A34A' },
          ]}
        />
      </div>

      {/* Overdue Watchlist & Priority Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 border border-slate-200 bg-white rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
            <h3 className="text-sm font-bold text-[#1F2A44]">Top 10 Overdue CAPA Watchlist</h3>
          </div>

          {/* Mobile Single-Column Watchlist Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {overdueWatchlist.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                No overdue CAPAs as of {snapshot.asOfDate}.
              </div>
            ) : (
              overdueWatchlist.map((c, idx) => (
                <div key={c.id} className="p-4 bg-red-50/40 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xs font-bold text-[#1F2A44]">
                      #{idx + 1} · {c.id}
                    </span>
                    <span className="font-mono-num text-xs font-bold text-[#DC2626]">
                      {c.daysOverdue} days overdue
                    </span>
                  </div>
                  <div className="text-xs font-medium text-slate-900">
                    {c.description}
                  </div>
                  <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-2 gap-y-0.5">
                    <span>Dept: {c.department}</span>
                    <span>·</span>
                    <span>Owner: {c.owner}</span>
                    <span>·</span>
                    <span>Assigned: {c.responsibility || `${c.department} Section`}</span>
                    <span>·</span>
                    <span className="font-mono-num">Target: {c.targetDate}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Watchlist Table */}
          <div className="hidden md:block overflow-x-auto clean-scroll">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <th className="px-3 py-2.5 text-center">#</th>
                  <th className="px-3 py-2.5 text-left">CAPA ID</th>
                  <th className="px-3 py-2.5 text-left">Description</th>
                  <th className="px-3 py-2.5 text-left">Owner</th>
                  <th className="px-3 py-2.5 text-left">Responsibility</th>
                  <th className="px-2 py-2.5 text-center">Priority</th>
                  <th className="px-3 py-2.5 text-center">Target Date</th>
                  <th className="px-4 py-2.5 text-right">Overdue</th>
                </tr>
              </thead>
              <tbody>
                {overdueWatchlist.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      No overdue CAPAs as of {snapshot.asOfDate}.
                    </td>
                  </tr>
                ) : (
                  overdueWatchlist.map((c, idx) => (
                    <tr key={c.id} className="border-b border-slate-100 bg-red-50/40 hover:bg-red-50/70">
                      <td className="px-3 py-2.5 text-center font-mono-num font-bold text-slate-700">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-mono-num font-semibold text-[#1F2A44] whitespace-nowrap">
                        {c.id}
                      </td>
                      <td className="px-3 py-2.5 text-slate-800">{c.description}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{c.owner}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                        {c.responsibility || `${c.department} Section`}
                      </td>
                      <td className="px-2 py-2.5 text-center font-medium">{c.priority}</td>
                      <td className="px-3 py-2.5 text-center font-mono-num whitespace-nowrap">{c.targetDate}</td>
                      <td className="px-4 py-2.5 text-right font-mono-num font-bold text-[#DC2626] whitespace-nowrap">
                        {c.daysOverdue}d
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
              <h3 className="text-sm font-bold text-[#1F2A44]">Priority × Status Matrix</h3>
            </div>

            {/* Mobile Single-Column Matrix Cards — Spacious 3-column wrap */}
            <div className="md:hidden divide-y divide-slate-100">
              {PRIORITIES.map((pri) => {
                const row = capaPriorityStatusMatrix[pri] || {};
                const tot = CAPA_STATUSES.reduce((s, st) => s + (row[st] || 0), 0);
                return (
                  <div key={pri} className="p-4 space-y-2 text-xs">
                    <div className="flex justify-between font-bold">
                      <span className="text-[#1F2A44]">{pri} Priority</span>
                      <span className="font-mono-num text-[#1F2A44]">Total: {tot}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center font-mono-num text-[11px] bg-slate-50 rounded-lg p-2.5">
                      <div>
                        <div className="text-slate-500">Open</div>
                        <div className="font-semibold text-slate-900">{row['Open'] || 0}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">In Prog</div>
                        <div className="font-semibold text-slate-900">{row['In Progress'] || 0}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Pending</div>
                        <div className="font-semibold text-slate-900">{row['Pending Verification'] || 0}</div>
                      </div>
                      <div>
                        <div className="text-[#DC2626]">Overdue</div>
                        <div className="font-bold text-[#DC2626]">{row['Overdue'] || 0}</div>
                      </div>
                      <div>
                        <div className="text-[#16A34A]">Closed</div>
                        <div className="font-semibold text-[#16A34A]">{row['Closed'] || 0}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Matrix Table */}
            <div className="hidden md:block overflow-x-auto clean-scroll">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th className="px-4 py-2.5 text-left">Priority</th>
                    <th className="px-2 py-2.5 text-right">Open</th>
                    <th className="px-2 py-2.5 text-right">Prog</th>
                    <th className="px-2 py-2.5 text-right">Pend</th>
                    <th className="px-2 py-2.5 text-right">Overdue</th>
                    <th className="px-2 py-2.5 text-right">Closed</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {PRIORITIES.map((pri) => {
                    const row = capaPriorityStatusMatrix[pri] || {};
                    const tot = CAPA_STATUSES.reduce((s, st) => s + (row[st] || 0), 0);
                    return (
                      <tr key={pri} className="border-b border-slate-100">
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{pri}</td>
                        <td className="px-2 py-2.5 text-right font-mono-num">{row['Open'] || 0}</td>
                        <td className="px-2 py-2.5 text-right font-mono-num">{row['In Progress'] || 0}</td>
                        <td className="px-2 py-2.5 text-right font-mono-num">{row['Pending Verification'] || 0}</td>
                        <td className="px-2 py-2.5 text-right font-mono-num font-bold text-[#DC2626]">
                          {row['Overdue'] || 0}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono-num text-[#16A34A]">{row['Closed'] || 0}</td>
                        <td className="px-4 py-2.5 text-right font-mono-num font-bold text-[#1F2A44]">{tot}</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-slate-50 font-bold border-t border-slate-200 text-[#1F2A44]">
                    <td className="px-4 py-2.5">Total</td>
                    {CAPA_STATUSES.map((st) => (
                      <td key={st} className="px-2 py-2.5 text-right font-mono-num">
                        {PRIORITIES.reduce((s, p) => s + (capaPriorityStatusMatrix[p]?.[st] || 0), 0)}
                      </td>
                    ))}
                    <td className="px-4 py-2.5 text-right font-mono-num">{current.capaTotalCum}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-4 border-t border-slate-200 text-xs space-y-2 bg-slate-50/50">
            <div className="font-semibold text-[#1F2A44]">Action Type Breakdown</div>
            {snapshot.capaByActionType.map((at) => (
              <div key={at.actionType} className="flex justify-between font-mono-num">
                <span className="text-slate-600">{at.actionType} Actions</span>
                <span className="font-semibold text-[#1F2A44]">{at.count}</span>
              </div>
            ))}
            <div className="flex justify-between font-mono-num pt-2 border-t border-slate-200">
              <span className="text-slate-600">Repeat Incident Rate %</span>
              <span className="font-semibold text-[#1F2A44]">{(current.repeatIncidentRatePct * 100).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
