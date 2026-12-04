import React, { useState } from 'react';
import { motion } from 'motion/react';

const PRIMARY = 'var(--brand-primary, #1F2A44)';
const GREY_DARK = '#64748B';
const GREY_MID = '#94A3B8';
const GREY_LIGHT = '#CBD5E1';

export interface LineSeries {
  name: string;
  values: number[];
  color?: string;
  dashed?: boolean;
}

export function CorporateLineChart({
  title,
  subtitle,
  categories,
  series,
  yLabel,
  formatVal = (v) => v.toFixed(2),
}: {
  title: string;
  subtitle?: string;
  categories: string[];
  series: LineSeries[];
  yLabel: string;
  formatVal?: (v: number) => string;
}) {
  const [activeIdx, setActiveIdx] = useState<number>(Math.max(0, categories.length - 1));

  const width = 540;
  const height = 240;
  const pad = { top: 22, right: 20, bottom: 34, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allVals = series.flatMap((s) => s.values);
  const rawMax = Math.max(...allVals, 1);
  const yMax = rawMax * 1.18;
  const ticks = 4;

  const getX = (i: number) =>
    categories.length <= 1
      ? pad.left + plotW / 2
      : pad.left + (i / (categories.length - 1)) * plotW;
  const getY = (v: number) => pad.top + plotH - (v / yMax) * plotH;

  const safeIdx = Math.min(activeIdx, Math.max(0, categories.length - 1));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg p-4 sm:p-5 flex flex-col justify-between"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{yLabel}</span>
      </div>

      {/* Clear readable active readout */}
      <div className="mb-3 px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="font-bold text-slate-900 dark:text-white font-mono-num">
          {categories[safeIdx] || '-'}:
        </span>
        {series.map((s, idx) => (
          <span key={s.name} className="font-mono-num text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <span
              className="inline-block w-2.5 h-2.5 rounded-xs shrink-0"
              style={{ backgroundColor: s.color || (idx === 0 ? PRIMARY : GREY_DARK) }}
            />
            <span>{s.name}:</span>
            <strong className="text-slate-900 dark:text-white">
              {formatVal(s.values[safeIdx] ?? 0)}
            </strong>
          </span>
        ))}
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none" role="img" aria-label={title}>
        {Array.from({ length: ticks + 1 }).map((_, idx) => {
          const val = (yMax * idx) / ticks;
          const y = getY(val);
          return (
            <g key={idx}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeDasharray={idx > 0 ? '3 3' : undefined}
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                className="fill-slate-600 dark:fill-slate-400"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatVal(val)}
              </text>
            </g>
          );
        })}

        {/* Vertical guide on selected index */}
        {categories.length > 0 && (
          <line
            x1={getX(safeIdx)}
            x2={getX(safeIdx)}
            y1={pad.top}
            y2={pad.top + plotH}
            stroke="currentColor"
            className="text-slate-300 dark:text-slate-600"
            strokeDasharray="3 3"
            strokeWidth="1.25"
          />
        )}

        {categories.map((cat, idx) => (
          <text
            key={cat}
            x={getX(idx)}
            y={height - 10}
            textAnchor="middle"
            fontSize="11"
            fontWeight={idx === safeIdx ? '700' : '500'}
            className={
              idx === safeIdx
                ? 'fill-slate-900 dark:fill-white'
                : 'fill-slate-500 dark:fill-slate-400'
            }
          >
            {cat}
          </text>
        ))}

        {series.map((s, sIdx) => {
          const color = s.color || (sIdx === 0 ? PRIMARY : GREY_DARK);
          const pts = s.values.map((v, i) => `${getX(i)},${getY(v)}`).join(' ');
          return (
            <g key={s.name}>
              <polyline
                fill="none"
                stroke={color}
                strokeWidth={s.dashed ? '2' : '2.75'}
                strokeDasharray={s.dashed ? '6 4' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={pts}
              />
              {!s.dashed &&
                s.values.map((v, i) => {
                  const isSel = i === safeIdx;
                  return (
                    <circle
                      key={i}
                      cx={getX(i)}
                      cy={getY(v)}
                      r={isSel ? '5.5' : '3.2'}
                      fill={isSel ? '#FFFFFF' : color}
                      stroke={color}
                      strokeWidth={isSel ? '2.5' : '0'}
                    />
                  );
                })}
            </g>
          );
        })}

        {/* Interactive invisible hit columns for easy mouse hover & mobile tap */}
        {categories.map((cat, i) => {
          const colW = plotW / Math.max(categories.length, 1);
          const x = getX(i) - colW / 2;
          return (
            <rect
              key={`hit-${cat}`}
              x={Math.max(pad.left, x)}
              y={pad.top}
              width={colW}
              height={plotH + 24}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setActiveIdx(i)}
              onClick={() => setActiveIdx(i)}
            />
          );
        })}
      </svg>

      {series.length > 1 && (
        <div className="flex flex-wrap items-center gap-4 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
          {series.map((s, idx) => (
            <div key={s.name} className="flex items-center gap-1.5">
              <span
                className="inline-block w-4 h-0.5"
                style={{
                  backgroundColor: s.dashed ? 'transparent' : s.color || (idx === 0 ? PRIMARY : GREY_DARK),
                  borderTop: s.dashed ? `2px dashed ${s.color || GREY_DARK}` : undefined,
                }}
              />
              <span>{s.name}</span>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

export interface ColumnSeries {
  name: string;
  values: number[];
  color?: string;
}

export function CorporateColumnChart({
  title,
  subtitle,
  categories,
  series,
  yLabel,
  stacked = false,
  formatVal = (v) => String(Math.round(v)),
}: {
  title: string;
  subtitle?: string;
  categories: string[];
  series: ColumnSeries[];
  yLabel: string;
  stacked?: boolean;
  formatVal?: (v: number) => string;
}) {
  const [activeIdx, setActiveIdx] = useState<number>(Math.max(0, categories.length - 1));

  const width = 540;
  const height = 240;
  const pad = { top: 24, right: 20, bottom: 34, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  let maxVal = 1;
  if (stacked) {
    maxVal = Math.max(
      ...categories.map((_, i) => series.reduce((s, sr) => s + (sr.values[i] || 0), 0)),
      1
    );
  } else {
    maxVal = Math.max(...series.flatMap((s) => s.values), 1);
  }
  const yMax = maxVal * 1.18;
  const ticks = 4;
  const groupW = plotW / Math.max(categories.length, 1);
  const colors = [PRIMARY, GREY_DARK, GREY_LIGHT, GREY_MID];
  const safeIdx = Math.min(activeIdx, Math.max(0, categories.length - 1));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg p-4 sm:p-5 flex flex-col justify-between"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{yLabel}</span>
      </div>

      {/* Clear active readout bar */}
      <div className="mb-3 px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="font-bold text-slate-900 dark:text-white font-mono-num">
          {categories[safeIdx] || '-'}:
        </span>
        {series.map((s, idx) => (
          <span key={s.name} className="font-mono-num text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <span
              className="inline-block w-2.5 h-2.5 rounded-xs shrink-0"
              style={{ backgroundColor: s.color || colors[idx % colors.length] }}
            />
            <span>{s.name}:</span>
            <strong className="text-slate-900 dark:text-white">
              {formatVal(s.values[safeIdx] ?? 0)}
            </strong>
          </span>
        ))}
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none" role="img" aria-label={title}>
        {Array.from({ length: ticks + 1 }).map((_, idx) => {
          const val = (yMax * idx) / ticks;
          const y = pad.top + plotH - (val / yMax) * plotH;
          return (
            <g key={idx}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeDasharray={idx > 0 ? '3 3' : undefined}
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                className="fill-slate-600 dark:fill-slate-400"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatVal(val)}
              </text>
            </g>
          );
        })}

        {categories.map((cat, cIdx) => {
          const cx = pad.left + cIdx * groupW;
          const isSel = cIdx === safeIdx;
          let cumH = 0;
          const totalGroupVal = series.reduce((s, sr) => s + (sr.values[cIdx] || 0), 0);

          return (
            <g
              key={cat}
              className="cursor-pointer"
              onMouseEnter={() => setActiveIdx(cIdx)}
              onClick={() => setActiveIdx(cIdx)}
            >
              {isSel && (
                <rect
                  x={cx + 2}
                  y={pad.top}
                  width={Math.max(4, groupW - 4)}
                  height={plotH}
                  fill="currentColor"
                  className="text-slate-100/80 dark:text-slate-800/50"
                  rx="3"
                />
              )}
              <text
                x={cx + groupW / 2}
                y={height - 10}
                textAnchor="middle"
                fontSize="11"
                fontWeight={isSel ? '700' : '500'}
                className={
                  isSel
                    ? 'fill-slate-900 dark:fill-white'
                    : 'fill-slate-500 dark:fill-slate-400'
                }
              >
                {cat}
              </text>
              {series.map((s, sIdx) => {
                const v = s.values[cIdx] || 0;
                const h = (v / yMax) * plotH;
                const fill = s.color || colors[sIdx % colors.length];
                if (stacked) {
                  const barW = Math.min(28, groupW * 0.62);
                  const x = cx + (groupW - barW) / 2;
                  const y = pad.top + plotH - cumH - h;
                  cumH += h;
                  return (
                    <rect
                      key={s.name}
                      x={x}
                      y={y}
                      width={barW}
                      height={Math.max(0, h)}
                      fill={fill}
                      opacity={isSel ? 1 : 0.88}
                    />
                  );
                } else {
                  const innerPad = groupW * 0.14;
                  const barW = (groupW - innerPad * 2) / series.length;
                  const x = cx + innerPad + sIdx * barW;
                  const y = pad.top + plotH - h;
                  return (
                    <rect
                      key={s.name}
                      x={x}
                      y={y}
                      width={Math.max(3, barW - 1.5)}
                      height={Math.max(0, h)}
                      fill={fill}
                      opacity={isSel ? 1 : 0.88}
                      rx="1.5"
                    />
                  );
                }
              })}
              {/* Direct value label above selected bar or single-series bar */}
              {(series.length === 1 || isSel) && (
                <text
                  x={cx + groupW / 2}
                  y={Math.max(14, pad.top + plotH - (stacked ? cumH : ((Math.max(...series.map((sr) => sr.values[cIdx] || 0))) / yMax) * plotH) - 5)}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  className="fill-slate-800 dark:fill-slate-200"
                >
                  {stacked ? formatVal(totalGroupVal) : series.length === 1 ? formatVal(series[0].values[cIdx] || 0) : ''}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {series.length > 1 && (
        <div className="flex flex-wrap items-center gap-4 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
          {series.map((s, idx) => (
            <div key={s.name} className="flex items-center gap-1.5">
              <span
                className="inline-block w-3 h-2.5 rounded-xs"
                style={{ backgroundColor: s.color || colors[idx % colors.length] }}
              />
              <span>{s.name}</span>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

export function CorporateHorizontalBarChart({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle?: string;
  items: { label: string; primary: number; secondary?: number; primaryName?: string; secondaryName?: string }[];
}) {
  const maxVal = Math.max(
    ...items.flatMap((i) => [i.primary, i.secondary ?? 0]),
    1
  );
  const totalPrimary = items.reduce((s, i) => s + i.primary, 0);
  const hasSecondary = items.some((i) => i.secondary !== undefined);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg p-4 sm:p-5 flex flex-col justify-between"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>
        <span className="text-xs font-mono-num font-medium text-slate-500 dark:text-slate-400">
          Total: {totalPrimary}
        </span>
      </div>

      <div className="space-y-3">
        {items.map((item) => {
          const sharePct = totalPrimary > 0 ? Math.round((item.primary / totalPrimary) * 100) : 0;
          return (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {item.label}
                </span>
                <span className="font-mono-num text-slate-900 dark:text-white font-semibold shrink-0">
                  {hasSecondary
                    ? `${item.primary} ${items[0]?.primaryName ? '' : ''} / ${item.secondary ?? 0}`
                    : `${item.primary} (${sharePct}%)`}
                </span>
              </div>
              <div className="space-y-1">
                <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden w-full">
                  <div
                    className="h-3 rounded-sm transition-all duration-300"
                    style={{
                      width: `${Math.max(item.primary > 0 ? 3 : 0, (item.primary / maxVal) * 100)}%`,
                      backgroundColor: PRIMARY,
                    }}
                  />
                </div>
                {hasSecondary && (
                  <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden w-full">
                    <div
                      className="h-2.5 bg-slate-400 dark:bg-slate-500 rounded-sm transition-all duration-300"
                      style={{
                        width: `${Math.max((item.secondary ?? 0) > 0 ? 3 : 0, ((item.secondary ?? 0) / maxVal) * 100)}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {hasSecondary && (
        <div className="flex flex-wrap items-center gap-4 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-2.5 rounded-xs" style={{ backgroundColor: PRIMARY }} />
            <span>{items[0]?.primaryName || 'Primary'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-2.5 rounded-xs bg-slate-400 dark:bg-slate-500" />
            <span>{items[0]?.secondaryName || 'Secondary'}</span>
          </div>
        </div>
      )}
    </motion.div>
  );
}

export function MiniSparkline({ values }: { values: number[] }) {
  const w = 84;
  const h = 22;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => {
      const x = values.length <= 1 ? w / 2 : 2 + (i / (values.length - 1)) * (w - 4);
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} className="inline-block align-middle">
      <polyline fill="none" stroke="var(--brand-primary, #1F2A44)" strokeWidth="1.75" points={pts} />
    </svg>
  );
}
