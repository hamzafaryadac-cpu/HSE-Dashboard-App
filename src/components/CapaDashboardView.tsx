import React from 'react';
import { motion } from 'motion/react';
import { CAPA_STATUSES, MONTHS, PRIORITIES, WorkbookDataset } from '../data/hseSampleData';
import { DashboardSnapshot, KpiStatus, evaluateKpiStatus } from '../data/kpiCalculator';
import {
  CorporateColumnChart,
  CorporateHorizontalBarChart,
  CorporateLineChart,
} from './SvgCharts';

function StatusBox({ status }: { status: KpiStatus }) {
  const cls =
    status === 'On Target'
      ? 'bg-[#2E7D32] text-white'
      : status === 'Warning'
      ? 'bg-[#F9A825] text-black'
      : status === 'Off Target'
      ? 'bg-[#C62828] text-white'
      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300';
  return <div className={`px-2 py-1 text-center text-xs font-semibold ${cls}`}>{status}</div>;
}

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
      target: 'Target: 0',
      status: evaluateKpiStatus(current.capaOverdueCum, 0, 'Lower is better', wp),
    },
    {
      title: 'Closure Rate %',
      val: `${(current.capaClosureRatePct * 100).toFixed(1)}%`,
      target: `Target: ${(tgt.capaClosureRatePct * 100).toFixed(0)}%`,
      status: evaluateKpiStatus(current.capaClosureRatePct, tgt.capaClosureRatePct, 'Higher is better', wp),
    },
    {
      title: 'On-Time Closure %',
      val: `${(current.capaOnTimeRatePct * 100).toFixed(1)}%`,
      target: `Target: ${(tgt.capaOnTimeRatePct * 100).toFixed(0)}%`,
      status: evaluateKpiStatus(current.capaOnTimeRatePct, tgt.capaOnTimeRatePct, 'Higher is better', wp),
    },
    {
      title: 'Avg Closure Days',
      val: current.avgClosureDays.toFixed(1),
      target: `Target: ${tgt.avgClosureDays}`,
      status: evaluateKpiStatus(current.avgClosureDays, tgt.avgClosureDays, 'Lower is better', wp),
    },
    {
      title: 'Effectiveness Rate %',
      val: `${(current.capaEffectivenessPct * 100).toFixed(1)}%`,
      target: `Target: ${(tgt.capaEffectivenessPct * 100).toFixed(0)}%`,
      status: evaluateKpiStatus(current.capaEffectivenessPct, tgt.capaEffectivenessPct, 'Higher is better', wp),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="border border-[var(--border-color)] bg-white dark:bg-slate-900">
        <div className="bg-[var(--brand-primary)] text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold tracking-tight">CAPA Performance &amp; Action Tracking Dashboard</h1>
            <p className="text-xs text-slate-200 mt-0.5">
              {settings.companyName} · Active Month: {settings.reportingMonth} {settings.reportingYear} · As-Of: {snapshot.asOfDate}
            </p>
          </div>
          <div className="text-xs text-slate-200 font-mono-num">
            Reconciliation: Open ({current.capaOpenCum}) + Closed ({current.capaClosedCum}) = Total ({current.capaTotalCum})
          </div>
        </div>
      </div>

      {/* 8 CAPA KPI Cards — Single column mobile */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {cards.map((c, idx) => (
          <motion.div
            key={c.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: idx * 0.03 }}
            className="border border-[var(--border-color)] bg-white dark:bg-slate-900 flex flex-col justify-between shadow-xs"
          >
            <div className="bg-[var(--brand-primary)] text-white px-2 py-1.5 text-[11px] font-semibold text-center truncate">
              {c.title}
            </div>
            <div className="py-3 px-2 text-center text-xl font-bold text-[var(--brand-primary)] dark:text-white font-mono-num">
              {c.val}
            </div>
            <div className="px-2 py-1 text-center text-[11px] text-slate-600 dark:text-slate-400 bg-[var(--surface-muted)] dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 font-mono-num">
              {c.target}
            </div>
            <div className="border-t border-slate-300 dark:border-slate-700">
              <StatusBox status={c.status} />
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
            { name: 'Closed', values: monthly.map((m) => m.capaClosedCum), color: 'var(--brand-primary)' },
            { name: 'Active (Open)', values: monthly.map((m) => m.capaOpenCum), color: '#94A3B8' },
          ]}
        />
        <CorporateColumnChart
          title="CAPA Aging Buckets (Active CAPAs)"
          subtitle="Days elapsed since target or raise date"
          categories={capaAgingBuckets.map((b) => b.bucket)}
          yLabel="Count"
          series={[
            { name: 'Active CAPAs', values: capaAgingBuckets.map((b) => b.count), color: 'var(--brand-primary)' },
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
            { name: 'Raised', values: monthly.map((m) => m.capaRaisedInMonth), color: 'var(--brand-primary)' },
            { name: 'Closed', values: monthly.map((m) => m.capaClosedInMonth), color: '#2E7D32' },
          ]}
        />
      </div>

      {/* Overdue Watchlist & Priority Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 border border-[var(--border-color)] bg-white dark:bg-slate-900">
          <div className="bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-semibold">
            TOP 10 MOST OVERDUE CAPA WATCHLIST (AUTO-SORTED)
          </div>

          {/* Mobile Single-Column Watchlist Cards */}
          <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
            {overdueWatchlist.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No overdue CAPAs as of {snapshot.asOfDate}.
              </div>
            ) : (
              overdueWatchlist.map((c, idx) => (
                <div key={c.id} className="p-3.5 bg-[#FDECEA]/50 dark:bg-red-950/25 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xs font-bold text-[var(--brand-primary)] dark:text-white">
                      #{idx + 1} · {c.id}
                    </span>
                    <span className="font-mono-num text-xs font-bold text-[#C62828] dark:text-red-400">
                      {c.daysOverdue} days overdue
                    </span>
                  </div>
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                    {c.description}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap gap-x-2 gap-y-0.5">
                    <span>Dept: {c.department}</span>
                    <span>·</span>
                    <span>Owner: {c.owner}</span>
                    <span>·</span>
                    <span>Assigned: {c.responsibility || `${c.department} Section`}</span>
                    <span>·</span>
                    <span>Target: {c.targetDate}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Watchlist Table */}
          <div className="hidden md:block overflow-x-auto clean-scroll">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[var(--brand-primary)] text-white border-b border-slate-700">
                  <th className="px-2 py-2 text-center">#</th>
                  <th className="px-3 py-2 text-left">CAPA ID</th>
                  <th className="px-3 py-2 text-left">Description</th>
                  <th className="px-3 py-2 text-left">Owner</th>
                  <th className="px-3 py-2 text-left">Responsibility</th>
                  <th className="px-2 py-2 text-center">Priority</th>
                  <th className="px-3 py-2 text-center">Target Date</th>
                  <th className="px-3 py-2 text-right">Days Overdue</th>
                </tr>
              </thead>
              <tbody>
                {overdueWatchlist.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-slate-500 dark:text-slate-400">
                      No overdue CAPAs as of {snapshot.asOfDate}.
                    </td>
                  </tr>
                ) : (
                  overdueWatchlist.map((c, idx) => (
                    <tr key={c.id} className="border-b border-slate-200 dark:border-slate-800 bg-[#FDECEA]/60 dark:bg-red-950/25">
                      <td className="px-2 py-2 text-center font-mono-num font-bold">{idx + 1}</td>
                      <td className="px-3 py-2 font-mono-num font-semibold text-[var(--brand-primary)] dark:text-blue-400 whitespace-nowrap">
                        {c.id}
                      </td>
                      <td className="px-3 py-2 text-slate-800 dark:text-slate-200">{c.description}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{c.owner}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {c.responsibility || `${c.department} Section`}
                      </td>
                      <td className="px-2 py-2 text-center font-medium">{c.priority}</td>
                      <td className="px-3 py-2 text-center font-mono-num whitespace-nowrap">{c.targetDate}</td>
                      <td className="px-3 py-2 text-right font-mono-num font-bold text-[#C62828] dark:text-red-400">
                        {c.daysOverdue}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border border-[var(--border-color)] bg-white dark:bg-slate-900">
          <div className="bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-semibold">
            PRIORITY × STATUS MATRIX
          </div>

          {/* Mobile Single-Column Matrix Cards */}
          <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
            {PRIORITIES.map((pri) => {
              const row = capaPriorityStatusMatrix[pri] || {};
              const tot = CAPA_STATUSES.reduce((s, st) => s + (row[st] || 0), 0);
              return (
                <div key={pri} className="p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-900 dark:text-white">{pri} Priority</span>
                    <span className="font-mono-num text-[var(--brand-primary)] dark:text-blue-400">Total: {tot}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-center font-mono-num text-[11px] bg-[var(--surface-muted)] dark:bg-slate-800 p-1.5">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Open</div>
                      <div className="font-semibold">{row['Open'] || 0}</div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Prog</div>
                      <div className="font-semibold">{row['In Progress'] || 0}</div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Pend</div>
                      <div className="font-semibold">{row['Pending Verification'] || 0}</div>
                    </div>
                    <div>
                      <div className="text-[#C62828] dark:text-red-400">Over</div>
                      <div className="font-bold text-[#C62828] dark:text-red-400">{row['Overdue'] || 0}</div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Done</div>
                      <div className="font-semibold">{row['Closed'] || 0}</div>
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
                <tr className="bg-[var(--brand-primary)] text-white border-b border-slate-700">
                  <th className="px-3 py-2 text-left">Priority</th>
                  <th className="px-2 py-2 text-right">Open</th>
                  <th className="px-2 py-2 text-right">In Prog</th>
                  <th className="px-2 py-2 text-right">Pend</th>
                  <th className="px-2 py-2 text-right">Overdue</th>
                  <th className="px-2 py-2 text-right">Closed</th>
                  <th className="px-2 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {PRIORITIES.map((pri) => {
                  const row = capaPriorityStatusMatrix[pri] || {};
                  const tot = CAPA_STATUSES.reduce((s, st) => s + (row[st] || 0), 0);
                  return (
                    <tr key={pri} className="border-b border-slate-200 dark:border-slate-800">
                      <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100">{pri}</td>
                      <td className="px-2 py-2 text-right font-mono-num">{row['Open'] || 0}</td>
                      <td className="px-2 py-2 text-right font-mono-num">{row['In Progress'] || 0}</td>
                      <td className="px-2 py-2 text-right font-mono-num">{row['Pending Verification'] || 0}</td>
                      <td className="px-2 py-2 text-right font-mono-num font-bold text-[#C62828] dark:text-red-400">
                        {row['Overdue'] || 0}
                      </td>
                      <td className="px-2 py-2 text-right font-mono-num">{row['Closed'] || 0}</td>
                      <td className="px-2 py-2 text-right font-mono-num font-bold">{tot}</td>
                    </tr>
                  );
                })}
                <tr className="bg-[var(--surface-muted)] dark:bg-slate-800 font-bold border-t border-slate-300 dark:border-slate-700">
                  <td className="px-3 py-2">Total</td>
                  {CAPA_STATUSES.map((st) => (
                    <td key={st} className="px-2 py-2 text-right font-mono-num">
                      {PRIORITIES.reduce((s, p) => s + (capaPriorityStatusMatrix[p]?.[st] || 0), 0)}
                    </td>
                  ))}
                  <td className="px-2 py-2 text-right font-mono-num">{current.capaTotalCum}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="p-3 border-t border-[var(--border-color)] text-xs space-y-1.5">
            <div className="font-semibold text-[var(--brand-primary)] dark:text-blue-400">Action Type Breakdown</div>
            {snapshot.capaByActionType.map((at) => (
              <div key={at.actionType} className="flex justify-between font-mono-num">
                <span className="text-slate-700 dark:text-slate-300">{at.actionType} Actions</span>
                <span className="font-semibold">{at.count}</span>
              </div>
            ))}
            <div className="flex justify-between font-mono-num pt-1 border-t border-slate-200 dark:border-slate-800">
              <span className="text-slate-700 dark:text-slate-300">Repeat Incident Rate %</span>
              <span className="font-semibold">{(current.repeatIncidentRatePct * 100).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
