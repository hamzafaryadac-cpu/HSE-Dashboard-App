import {
  CAPA_SOURCES,
  CAPA_STATUSES,
  DEPARTMENTS,
  EVENT_TYPES,
  MONTHS,
  type MonthCode,
  PRIORITIES,
  SEVERITIES,
  type WorkbookDataset,
} from './hseSampleData.ts';

export type KpiStatus = 'On Target' | 'Warning' | 'Off Target' | 'Info';

export interface ComputedCapaRow {
  id: string;
  source: string;
  sourceReference: string;
  department: string;
  actionType: string;
  description: string;
  priority: string;
  owner: string;
  dateRaised: string;
  targetDate: string;
  actualClosureDate: string;
  status: 'Open' | 'In Progress' | 'Pending Verification' | 'Closed' | 'Overdue';
  daysOpen: number;
  daysOverdue: number;
  closedOnTime: 'Yes' | 'No' | '-';
  effectivenessVerified: 'Yes' | 'No' | 'Pending';
  effectivenessVerificationDate: string;
  recurrence: 'Yes' | 'No';
  responsibility?: string;
}

export interface MonthlyMetrics {
  month: MonthCode;
  manHours: number;
  overtimeHours: number;
  contractorHours: number;
  avgHeadcount: number;
  safeManHoursSinceLti: number;
  fatalities: number;
  ltiCount: number;
  rwcCount: number;
  mtcCount: number;
  facCount: number;
  nearMissCount: number;
  propDamageEnvCount: number;
  recordableCount: number;
  dartCount: number;
  lostDays: number;
  ltifr: number;
  trir: number;
  dartRate: number;
  severityRate: number;
  daysSinceLastLti: number;
  nearMissRatio: number;
  obsPer100: number;
  safetyObsCount: number;
  findingsRaised: number;
  findingsClosed: number;
  trainingsPlanned: number;
  trainingsCompleted: number;
  inspectionCompletionPct: number;
  findingsClosurePct: number;
  trainingCompliancePct: number;
  ppeCompliancePct: number;
  capaRaisedInMonth: number;
  capaClosedInMonth: number;
  capaTotalCum: number;
  capaOpenCum: number;
  capaClosedCum: number;
  capaOverdueCum: number;
  capaInProgressCum: number;
  capaPendingVerCum: number;
  capaFreshOpenCum: number;
  capaClosureRatePct: number;
  capaOnTimeRatePct: number;
  overdueCapaPct: number;
  avgClosureDays: number;
  avgOverdueDays: number;
  capaEffectivenessPct: number;
  repeatIncidentRatePct: number;
}

export interface ExcelHelperRowMap {
  lostDays: number;
  headcount: number;
  safetyObs: number;
  findingsRaised: number;
  findingsClosed: number;
  overtimeHours: number;
  contractorHours: number;
}

export const DEFAULT_EXCEL_HELPER_ROWS: ExcelHelperRowMap = {
  lostDays: 79,
  headcount: 80,
  safetyObs: 81,
  findingsRaised: 84,
  findingsClosed: 85,
  overtimeHours: 90,
  contractorHours: 91,
};

export const FORMULA_VARIABLES: {
  token: string;
  label: string;
  excelColRow: (mc: string, rows: ExcelHelperRowMap) => string;
}[] = [
  { token: 'ManHours', label: 'Total Man-Hours Worked', excelColRow: (mc) => `${mc}6` },
  { token: 'OvertimeHours', label: 'Overtime Hours', excelColRow: (mc, r) => `${mc}${r.overtimeHours}` },
  { token: 'ContractorHours', label: 'Contractor Man-Hours', excelColRow: (mc, r) => `${mc}${r.contractorHours}` },
  { token: 'Headcount', label: 'Average Headcount', excelColRow: (mc, r) => `${mc}${r.headcount}` },
  { token: 'Fatalities', label: 'Fatalities', excelColRow: (mc) => `${mc}8` },
  { token: 'LTI', label: 'Lost Time Injuries', excelColRow: (mc) => `${mc}9` },
  { token: 'Recordable', label: 'Recordable Cases', excelColRow: (mc) => `(${mc}8+${mc}9+${mc}16+${mc}17)` },
  { token: 'DART', label: 'DART Cases', excelColRow: (mc) => `(${mc}9+${mc}17)` },
  { token: 'LostDays', label: 'Lost Days', excelColRow: (mc, r) => `${mc}${r.lostDays}` },
  { token: 'FirstAid', label: 'First Aid Cases', excelColRow: (mc) => `${mc}15` },
  { token: 'MTC', label: 'Medical Treatment Cases', excelColRow: (mc) => `${mc}16` },
  { token: 'RWC', label: 'Restricted Work Cases', excelColRow: (mc) => `${mc}17` },
  { token: 'PropEnv', label: 'Property Damage & Env', excelColRow: (mc) => `${mc}18` },
  { token: 'NearMiss', label: 'Near Miss Reports', excelColRow: (mc) => `${mc}19` },
  { token: 'CAPATotal', label: 'Total CAPAs Raised', excelColRow: (mc) => `${mc}26` },
  { token: 'CAPAOpen', label: 'Open (Active) CAPAs', excelColRow: (mc) => `${mc}27` },
  { token: 'CAPAClosed', label: 'Closed CAPAs', excelColRow: (mc) => `${mc}28` },
  { token: 'CAPAOverdue', label: 'Overdue CAPAs', excelColRow: (mc) => `${mc}29` },
  { token: 'FindingsRaised', label: 'Inspection Findings Raised', excelColRow: (mc, r) => `${mc}${r.findingsRaised}` },
  { token: 'FindingsClosed', label: 'Inspection Findings Closed', excelColRow: (mc, r) => `${mc}${r.findingsClosed}` },
  { token: 'SafetyObs', label: 'Safety Observations', excelColRow: (mc, r) => `${mc}${r.safetyObs}` },
  { token: 'Basis', label: 'Settings Standard Hours Basis', excelColRow: () => `cfg_HoursBasis` },
  { token: 'LTIFRBasis', label: 'LTIFR Basis (1,000,000 or 200,000)', excelColRow: () => `1000000` },
];

export function evaluateCustomFormula(
  expr: string,
  m: Omit<MonthlyMetrics, 'month'>,
  basis: number,
  ltifrBasis = 1000000
): number {
  const vars: Record<string, number> = {
    ManHours: m.manHours,
    OvertimeHours: m.overtimeHours,
    ContractorHours: m.contractorHours,
    Headcount: m.avgHeadcount,
    Fatalities: m.fatalities,
    LTI: m.ltiCount,
    Recordable: m.recordableCount,
    DART: m.dartCount,
    LostDays: m.lostDays,
    FirstAid: m.facCount,
    MTC: m.mtcCount,
    RWC: m.rwcCount,
    PropEnv: m.propDamageEnvCount,
    NearMiss: m.nearMissCount,
    CAPATotal: m.capaTotalCum,
    CAPAOpen: m.capaOpenCum,
    CAPAClosed: m.capaClosedCum,
    CAPAOverdue: m.capaOverdueCum,
    FindingsRaised: m.findingsRaised,
    FindingsClosed: m.findingsClosed,
    SafetyObs: m.safetyObsCount,
    Basis: basis,
    LTIFRBasis: ltifrBasis,
  };

  // Safe recursive-descent arithmetic parser (+, -, *, /, parentheses, numbers, variable tokens)
  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ('+-*/()'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        num += expr[i++];
      }
      tokens.push(num);
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let id = '';
      while (i < expr.length && /[A-Za-z0-9_]/.test(expr[i])) {
        id += expr[i++];
      }
      tokens.push(id);
      continue;
    }
    return 0;
  }

  let pos = 0;
  const parseExpr = (): number => {
    let left = parseTerm();
    while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseFactor();
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++];
      const right = parseFactor();
      if (op === '/') {
        left = right === 0 ? 0 : left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  };

  const parseFactor = (): number => {
    if (pos >= tokens.length) return 0;
    const tok = tokens[pos++];
    if (tok === '(') {
      const val = parseExpr();
      if (tokens[pos] === ')') pos++;
      return val;
    }
    if (tok === '-') return -parseFactor();
    if (tok === '+') return parseFactor();
    if (/^[0-9.]+$/.test(tok)) return Number(tok) || 0;
    if (tok in vars) return vars[tok];
    return 0;
  };

  const res = parseExpr();
  return Number.isFinite(res) ? res : 0;
}

export function translateCustomFormulaToExcel(
  expr: string,
  mc: string,
  ltifrBasis = 1000000,
  rowMap: ExcelHelperRowMap = DEFAULT_EXCEL_HELPER_ROWS
): string {
  let out = expr.trim();
  if (!out) return '0';
  const sorted = [...FORMULA_VARIABLES].sort((a, b) => b.token.length - a.token.length);
  for (const v of sorted) {
    const reg = new RegExp(`\\b${v.token}\\b`, 'g');
    const replacement = v.token === 'LTIFRBasis' ? String(ltifrBasis) : v.excelColRow(mc, rowMap);
    out = out.replace(reg, replacement);
  }
  return `IFERROR(${out},0)`;
}

export interface DashboardSnapshot {
  selectedMonth: MonthCode;
  asOfDate: string;
  monthly: MonthlyMetrics[];
  current: MonthlyMetrics;
  ytd: Omit<MonthlyMetrics, 'month'>;
  incidentsByDept: { department: string; count: number; recordable: number }[];
  incidentsBySeverity: { severity: string; count: number }[];
  auditFindingsByRisk: { riskLevel: string; raised: number; closed: number }[];
  computedCapas: ComputedCapaRow[];
  overdueWatchlist: ComputedCapaRow[];
  capaAgingBuckets: { bucket: string; count: number }[];
  capaByPriority: { priority: string; count: number }[];
  capaBySource: { source: string; count: number }[];
  capaByActionType: { actionType: string; count: number }[];
  capaDeptOpenOverdue: { department: string; open: number; overdue: number }[];
  capaPriorityStatusMatrix: Record<string, Record<string, number>>;
  latestDataDate: string;
}

export function getMonthFromDate(dateStr: string): MonthCode | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-');
  if (parts.length < 2) return null;
  const m = parseInt(parts[1], 10);
  if (m >= 1 && m <= 12) return MONTHS[m - 1];
  return null;
}

export function getMonthEndDate(year: number, month: MonthCode): string {
  const mIdx = MONTHS.indexOf(month);
  const d = new Date(Date.UTC(year, mIdx + 1, 0));
  return d.toISOString().slice(0, 10);
}

export function diffDays(startIso: string, endIso: string): number {
  const a = Date.parse(startIso + 'T00:00:00Z');
  const b = Date.parse(endIso + 'T00:00:00Z');
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86400000);
}

export function isRecordable(eventType: string): boolean {
  return (
    eventType === 'Fatality' ||
    eventType === 'Lost Time Injury' ||
    eventType === 'Restricted Work Case' ||
    eventType === 'Medical Treatment Case'
  );
}

export function isLti(eventType: string): boolean {
  return eventType === 'Fatality' || eventType === 'Lost Time Injury';
}

export function isDart(eventType: string): boolean {
  return (
    eventType === 'Fatality' ||
    eventType === 'Lost Time Injury' ||
    eventType === 'Restricted Work Case'
  );
}

export function evaluateKpiStatus(
  value: number,
  target: number,
  direction: 'Lower is better' | 'Higher is better' | 'Informational',
  warnPct: number
): KpiStatus {
  if (direction === 'Informational') return 'Info';
  if (direction === 'Lower is better') {
    if (value <= target) return 'On Target';
    const warnLimit = target === 0 ? 0 : target * (1 + warnPct);
    if (target > 0 && value <= warnLimit) return 'Warning';
    return 'Off Target';
  } else {
    if (value >= target) return 'On Target';
    const warnLimit = target * (1 - warnPct);
    if (value >= warnLimit) return 'Warning';
    return 'Off Target';
  }
}

export function computeDashboardSnapshot(dataset: WorkbookDataset): DashboardSnapshot {
  const { settings, hours, incidents, capas, inspections, training } = dataset;
  const selMonth = settings.reportingMonth;
  const selIdx = MONTHS.indexOf(selMonth);
  const year = settings.reportingYear;
  const basis = settings.standardHoursBasis;
  const ltifrBasis = settings.ltifrBasis || 1000000;
  const overrides = settings.kpiFormulaOverrides || {};

  const depts = settings.customLists?.departments?.length
    ? settings.customLists.departments
    : [...DEPARTMENTS];
  const sources = settings.customLists?.capaSources?.length
    ? settings.customLists.capaSources
    : [...CAPA_SOURCES];

  const asOfDate =
    settings.asOfMode === 'Today'
      ? new Date().toISOString().slice(0, 10)
      : getMonthEndDate(year, selMonth);

  const computeCapasAtDate = (refDate: string, upToRaisedDate?: string): ComputedCapaRow[] => {
    return capas
      .filter((c) => c.id && (!upToRaisedDate || c.dateRaised <= upToRaisedDate))
      .map((c) => {
        const isClosed = Boolean(c.actualClosureDate && c.actualClosureDate <= refDate);
        const daysOpen = Math.max(
          0,
          diffDays(c.dateRaised, isClosed ? c.actualClosureDate : refDate)
        );
        const daysOverdue = isClosed ? 0 : Math.max(0, diffDays(c.targetDate, refDate));
        let status: ComputedCapaRow['status'];
        if (isClosed) {
          status = 'Closed';
        } else if (c.targetDate < refDate) {
          status = 'Overdue';
        } else if (c.effectivenessVerified === 'Pending') {
          status = 'Pending Verification';
        } else if (daysOpen > 7) {
          status = 'In Progress';
        } else {
          status = 'Open';
        }
        const closedOnTime: 'Yes' | 'No' | '-' = !isClosed
          ? '-'
          : c.actualClosureDate <= c.targetDate
          ? 'Yes'
          : 'No';
        return {
          ...c,
          actualClosureDate: isClosed ? c.actualClosureDate : '',
          status,
          daysOpen,
          daysOverdue,
          closedOnTime,
        };
      });
  };

  const monthly: MonthlyMetrics[] = MONTHS.map((m, idx) => {
    const mEnd = getMonthEndDate(year, m);
    const mStart = `${year}-${String(idx + 1).padStart(2, '0')}-01`;

    const mHours = hours.filter((h) => h.month === m);
    const manHours = mHours.reduce((s, r) => s + r.totalManHours, 0);
    const overtimeHours = mHours.reduce((s, r) => s + r.overtimeHours, 0);
    const contractorHours = mHours.reduce((s, r) => s + r.contractorManHours, 0);
    const avgHeadcount = mHours.reduce((s, r) => s + r.averageHeadcount, 0);

    const mInc = incidents.filter((i) => getMonthFromDate(i.date) === m);
    const fatalities = mInc.filter((i) => i.eventType === 'Fatality').length;
    const ltiCount = mInc.filter((i) => isLti(i.eventType)).length;
    const rwcCount = mInc.filter((i) => i.eventType === 'Restricted Work Case').length;
    const mtcCount = mInc.filter((i) => i.eventType === 'Medical Treatment Case').length;
    const facCount = mInc.filter((i) => i.eventType === 'First Aid Case').length;
    const nearMissCount = mInc.filter((i) => i.eventType === 'Near Miss').length;
    const propDamageEnvCount = mInc.filter(
      (i) =>
        i.eventType === 'Property Damage' ||
        i.eventType === 'Environmental Spill' ||
        i.eventType === 'Fire'
    ).length;
    const recordableCount = mInc.filter((i) => isRecordable(i.eventType)).length;
    const dartCount = mInc.filter((i) => isDart(i.eventType)).length;
    const lostDays = mInc.reduce((s, i) => s + i.lostDays, 0);

    const ltisUpToM = incidents
      .filter((i) => isLti(i.eventType) && i.date <= mEnd)
      .sort((a, b) => b.date.localeCompare(a.date));
    const lastLtiDate = ltisUpToM.length > 0 ? ltisUpToM[0].date : '';
    const daysSinceLastLti = lastLtiDate
      ? Math.max(0, diffDays(lastLtiDate, mEnd))
      : Math.max(0, diffDays(`${year}-01-01`, mEnd));

    let safeManHoursSinceLti = 0;
    if (!lastLtiDate) {
      safeManHoursSinceLti = MONTHS.slice(0, idx + 1).reduce(
        (sum, mm) => sum + hours.filter((h) => h.month === mm).reduce((s, r) => s + r.totalManHours, 0),
        0
      );
    } else {
      const ltiMonthIdx = parseInt(lastLtiDate.slice(5, 7), 10) - 1;
      const ltiDay = parseInt(lastLtiDate.slice(8, 10), 10);
      const daysInLtiMonth = new Date(Date.UTC(year, ltiMonthIdx + 1, 0)).getUTCDate();
      for (let k = ltiMonthIdx; k <= idx; k++) {
        const mh = hours
          .filter((h) => h.month === MONTHS[k])
          .reduce((s, r) => s + r.totalManHours, 0);
        if (k === ltiMonthIdx) {
          safeManHoursSinceLti += Math.round(mh * Math.max(0, (daysInLtiMonth - ltiDay) / daysInLtiMonth));
        } else {
          safeManHoursSinceLti += mh;
        }
      }
    }

    const nearMissRatio =
      recordableCount === 0 ? nearMissCount : nearMissCount / recordableCount;

    const mInsp = inspections.filter((r) => getMonthFromDate(r.date) === m);
    const safetyObsCount = mInsp
      .filter((r) => r.type === 'Safety Observation')
      .reduce((s, r) => s + r.totalObservations, 0);
    const obsPer100 = avgHeadcount > 0 ? (safetyObsCount * 100) / avgHeadcount : 0;

    const plannedInsp = mInsp.filter((r) => r.planned === 'Y').length;
    const completedInsp = mInsp.filter((r) => r.planned === 'Y' && r.completed === 'Y').length;
    const inspectionCompletionPct = plannedInsp > 0 ? completedInsp / plannedInsp : 1;

    const findingsRaised = mInsp.reduce((s, r) => s + r.findingsRaised, 0);
    const findingsClosed = mInsp.reduce((s, r) => s + r.findingsClosed, 0);
    const findingsClosurePct = findingsRaised > 0 ? findingsClosed / findingsRaised : 1;

    const ppeOk = mInsp.reduce((s, r) => s + r.ppeCompliantObservations, 0);
    const obsTot = mInsp.reduce((s, r) => s + r.totalObservations, 0);
    const ppeCompliancePct = obsTot > 0 ? ppeOk / obsTot : 1;

    const mTrain = training.filter((t) => t.month === m);
    const trainingsPlanned = mTrain.reduce((s, t) => s + t.trainingsPlanned, 0);
    const trainingsCompleted = mTrain.reduce((s, t) => s + t.trainingsCompleted, 0);
    const empReq = mTrain.reduce((s, t) => s + t.employeesRequired, 0);
    const empTrained = mTrain.reduce((s, t) => s + t.employeesTrained, 0);
    const trainingCompliancePct = empReq > 0 ? empTrained / empReq : 1;

    const mCapas = computeCapasAtDate(mEnd, mEnd);
    const capaRaisedInMonth = capas.filter(
      (c) => c.dateRaised >= mStart && c.dateRaised <= mEnd
    ).length;
    const capaClosedInMonth = capas.filter(
      (c) => c.actualClosureDate >= mStart && c.actualClosureDate <= mEnd
    ).length;

    const capaTotalCum = mCapas.length;
    const capaClosedRows = mCapas.filter((c) => c.status === 'Closed');
    const capaClosedCum = capaClosedRows.length;
    const capaOpenCum = mCapas.filter((c) => c.status !== 'Closed').length;
    const capaOverdueRows = mCapas.filter((c) => c.status === 'Overdue');
    const capaOverdueCum = capaOverdueRows.length;
    const capaInProgressCum = mCapas.filter((c) => c.status === 'In Progress').length;
    const capaPendingVerCum = mCapas.filter((c) => c.status === 'Pending Verification').length;
    const capaFreshOpenCum = mCapas.filter((c) => c.status === 'Open').length;

    const capaClosureRatePct = capaTotalCum > 0 ? capaClosedCum / capaTotalCum : 0;
    const onTimeClosed = capaClosedRows.filter((c) => c.closedOnTime === 'Yes').length;
    const capaOnTimeRatePct = capaClosedCum > 0 ? onTimeClosed / capaClosedCum : 0;
    const overdueCapaPct = capaOpenCum > 0 ? capaOverdueCum / capaOpenCum : 0;
    const avgClosureDays =
      capaClosedCum > 0
        ? capaClosedRows.reduce((s, c) => s + c.daysOpen, 0) / capaClosedCum
        : 0;
    const avgOverdueDays =
      capaOverdueCum > 0
        ? capaOverdueRows.reduce((s, c) => s + c.daysOverdue, 0) / capaOverdueCum
        : 0;
    const verifiedEff = capaClosedRows.filter((c) => c.effectivenessVerified === 'Yes').length;
    const capaEffectivenessPct = capaClosedCum > 0 ? verifiedEff / capaClosedCum : 0;
    const recurrences = capaClosedRows.filter((c) => c.recurrence === 'Yes').length;
    const repeatIncidentRatePct = capaClosedCum > 0 ? recurrences / capaClosedCum : 0;

    const baseRow: MonthlyMetrics = {
      month: m,
      manHours,
      overtimeHours,
      contractorHours,
      avgHeadcount,
      safeManHoursSinceLti,
      fatalities,
      ltiCount,
      rwcCount,
      mtcCount,
      facCount,
      nearMissCount,
      propDamageEnvCount,
      recordableCount,
      dartCount,
      lostDays,
      ltifr: manHours > 0 ? (ltiCount * ltifrBasis) / manHours : 0,
      trir: manHours > 0 ? (recordableCount * basis) / manHours : 0,
      dartRate: manHours > 0 ? (dartCount * basis) / manHours : 0,
      severityRate: manHours > 0 ? (lostDays * basis) / manHours : 0,
      daysSinceLastLti,
      nearMissRatio,
      obsPer100,
      safetyObsCount,
      findingsRaised,
      findingsClosed,
      trainingsPlanned,
      trainingsCompleted,
      inspectionCompletionPct,
      findingsClosurePct,
      trainingCompliancePct,
      ppeCompliancePct,
      capaRaisedInMonth,
      capaClosedInMonth,
      capaTotalCum,
      capaOpenCum,
      capaClosedCum,
      capaOverdueCum,
      capaInProgressCum,
      capaPendingVerCum,
      capaFreshOpenCum,
      capaClosureRatePct,
      capaOnTimeRatePct,
      overdueCapaPct,
      avgClosureDays,
      avgOverdueDays,
      capaEffectivenessPct,
      repeatIncidentRatePct,
    };

    if (overrides['KPI-05']?.formulaExpr) {
      baseRow.ltifr = evaluateCustomFormula(overrides['KPI-05'].formulaExpr, baseRow, basis, ltifrBasis);
    }
    if (overrides['KPI-06']?.formulaExpr) {
      baseRow.trir = evaluateCustomFormula(overrides['KPI-06'].formulaExpr, baseRow, basis, ltifrBasis);
    }
    if (overrides['KPI-07']?.formulaExpr) {
      baseRow.dartRate = evaluateCustomFormula(overrides['KPI-07'].formulaExpr, baseRow, basis, ltifrBasis);
    }
    if (overrides['KPI-08']?.formulaExpr) {
      baseRow.severityRate = evaluateCustomFormula(overrides['KPI-08'].formulaExpr, baseRow, basis, ltifrBasis);
    }

    return baseRow;
  });

  const current = monthly[selIdx];

  const ytdSlice = monthly.slice(0, selIdx + 1);
  const ytdHours = ytdSlice.reduce((s, r) => s + r.manHours, 0);
  const ytdOvertime = ytdSlice.reduce((s, r) => s + r.overtimeHours, 0);
  const ytdContractor = ytdSlice.reduce((s, r) => s + r.contractorHours, 0);
  const ytdAvgHeadcount =
    ytdSlice.length > 0
      ? ytdSlice.reduce((s, r) => s + r.avgHeadcount, 0) / ytdSlice.length
      : 0;
  const ytdFatalities = ytdSlice.reduce((s, r) => s + r.fatalities, 0);
  const ytdLti = ytdSlice.reduce((s, r) => s + r.ltiCount, 0);
  const ytdRwc = ytdSlice.reduce((s, r) => s + r.rwcCount, 0);
  const ytdMtc = ytdSlice.reduce((s, r) => s + r.mtcCount, 0);
  const ytdFac = ytdSlice.reduce((s, r) => s + r.facCount, 0);
  const ytdNearMiss = ytdSlice.reduce((s, r) => s + r.nearMissCount, 0);
  const ytdPropEnv = ytdSlice.reduce((s, r) => s + r.propDamageEnvCount, 0);
  const ytdRecordable = ytdSlice.reduce((s, r) => s + r.recordableCount, 0);
  const ytdDart = ytdSlice.reduce((s, r) => s + r.dartCount, 0);
  const ytdLostDays = ytdSlice.reduce((s, r) => s + r.lostDays, 0);

  const ytdMonthsSet = new Set(MONTHS.slice(0, selIdx + 1));
  const ytdInsp = inspections.filter((r) => {
    const m = getMonthFromDate(r.date);
    return m !== null && ytdMonthsSet.has(m);
  });
  const ytdPlannedInsp = ytdInsp.filter((r) => r.planned === 'Y').length;
  const ytdCompletedInsp = ytdInsp.filter((r) => r.planned === 'Y' && r.completed === 'Y').length;
  const ytdFRaised = ytdInsp.reduce((s, r) => s + r.findingsRaised, 0);
  const ytdFClosed = ytdInsp.reduce((s, r) => s + r.findingsClosed, 0);
  const ytdPpeOk = ytdInsp.reduce((s, r) => s + r.ppeCompliantObservations, 0);
  const ytdObsTot = ytdInsp.reduce((s, r) => s + r.totalObservations, 0);
  const ytdSafetyObs = ytdInsp
    .filter((r) => r.type === 'Safety Observation')
    .reduce((s, r) => s + r.totalObservations, 0);

  const ytdTrain = training.filter((t) => ytdMonthsSet.has(t.month));
  const ytdTrainPlan = ytdTrain.reduce((s, t) => s + t.trainingsPlanned, 0);
  const ytdTrainComp = ytdTrain.reduce((s, t) => s + t.trainingsCompleted, 0);
  const ytdEmpReq = ytdTrain.reduce((s, t) => s + t.employeesRequired, 0);
  const ytdEmpTrained = ytdTrain.reduce((s, t) => s + t.employeesTrained, 0);

  const ytd: Omit<MonthlyMetrics, 'month'> = {
    manHours: ytdHours,
    overtimeHours: ytdOvertime,
    contractorHours: ytdContractor,
    avgHeadcount: Math.round(ytdAvgHeadcount),
    safeManHoursSinceLti: current.safeManHoursSinceLti,
    fatalities: ytdFatalities,
    ltiCount: ytdLti,
    rwcCount: ytdRwc,
    mtcCount: ytdMtc,
    facCount: ytdFac,
    nearMissCount: ytdNearMiss,
    propDamageEnvCount: ytdPropEnv,
    recordableCount: ytdRecordable,
    dartCount: ytdDart,
    lostDays: ytdLostDays,
    ltifr: ytdHours > 0 ? (ytdLti * ltifrBasis) / ytdHours : 0,
    trir: ytdHours > 0 ? (ytdRecordable * basis) / ytdHours : 0,
    dartRate: ytdHours > 0 ? (ytdDart * basis) / ytdHours : 0,
    severityRate: ytdHours > 0 ? (ytdLostDays * basis) / ytdHours : 0,
    daysSinceLastLti: current.daysSinceLastLti,
    nearMissRatio: ytdRecordable === 0 ? ytdNearMiss : ytdNearMiss / ytdRecordable,
    obsPer100: ytdAvgHeadcount > 0 ? (ytdSafetyObs * 100) / ytdAvgHeadcount : 0,
    safetyObsCount: ytdSafetyObs,
    findingsRaised: ytdFRaised,
    findingsClosed: ytdFClosed,
    trainingsPlanned: ytdTrainPlan,
    trainingsCompleted: ytdTrainComp,
    inspectionCompletionPct: ytdPlannedInsp > 0 ? ytdCompletedInsp / ytdPlannedInsp : 1,
    findingsClosurePct: ytdFRaised > 0 ? ytdFClosed / ytdFRaised : 1,
    trainingCompliancePct: ytdEmpReq > 0 ? ytdEmpTrained / ytdEmpReq : 1,
    ppeCompliancePct: ytdObsTot > 0 ? ytdPpeOk / ytdObsTot : 1,
    capaRaisedInMonth: ytdSlice.reduce((s, r) => s + r.capaRaisedInMonth, 0),
    capaClosedInMonth: ytdSlice.reduce((s, r) => s + r.capaClosedInMonth, 0),
    capaTotalCum: current.capaTotalCum,
    capaOpenCum: current.capaOpenCum,
    capaClosedCum: current.capaClosedCum,
    capaOverdueCum: current.capaOverdueCum,
    capaInProgressCum: current.capaInProgressCum,
    capaPendingVerCum: current.capaPendingVerCum,
    capaFreshOpenCum: current.capaFreshOpenCum,
    capaClosureRatePct: current.capaClosureRatePct,
    capaOnTimeRatePct: current.capaOnTimeRatePct,
    overdueCapaPct: current.overdueCapaPct,
    avgClosureDays: current.avgClosureDays,
    avgOverdueDays: current.avgOverdueDays,
    capaEffectivenessPct: current.capaEffectivenessPct,
    repeatIncidentRatePct: current.repeatIncidentRatePct,
  };

  if (overrides['KPI-05']?.formulaExpr) {
    ytd.ltifr = evaluateCustomFormula(overrides['KPI-05'].formulaExpr, ytd, basis, ltifrBasis);
  }
  if (overrides['KPI-06']?.formulaExpr) {
    ytd.trir = evaluateCustomFormula(overrides['KPI-06'].formulaExpr, ytd, basis, ltifrBasis);
  }
  if (overrides['KPI-07']?.formulaExpr) {
    ytd.dartRate = evaluateCustomFormula(overrides['KPI-07'].formulaExpr, ytd, basis, ltifrBasis);
  }
  if (overrides['KPI-08']?.formulaExpr) {
    ytd.severityRate = evaluateCustomFormula(overrides['KPI-08'].formulaExpr, ytd, basis, ltifrBasis);
  }

  const ytdIncidents = incidents.filter((i) => {
    const m = getMonthFromDate(i.date);
    return m !== null && ytdMonthsSet.has(m);
  });

  const incidentsByDept = depts.map((department) => {
    const rows = ytdIncidents.filter((i) => i.department === department);
    return {
      department,
      count: rows.length,
      recordable: rows.filter((i) => isRecordable(i.eventType)).length,
    };
  });

  const incidentsBySeverity = SEVERITIES.map((severity) => ({
    severity,
    count: ytdIncidents.filter((i) => i.severity === severity).length,
  }));

  const auditFindingsByRisk = SEVERITIES.map((riskLevel) => {
    const rows = ytdInsp.filter((r) => r.riskLevel === riskLevel);
    return {
      riskLevel,
      raised: rows.reduce((s, r) => s + r.findingsRaised, 0),
      closed: rows.reduce((s, r) => s + r.findingsClosed, 0),
    };
  });

  const computedCapas = computeCapasAtDate(asOfDate, getMonthEndDate(year, selMonth));
  const overdueWatchlist = computedCapas
    .filter((c) => c.daysOverdue > 0)
    .sort((a, b) => b.daysOverdue - a.daysOverdue)
    .slice(0, 10);

  const openCapas = computedCapas.filter((c) => c.status !== 'Closed');
  const capaAgingBuckets = [
    { bucket: '0-30 Days', count: openCapas.filter((c) => c.daysOpen <= 30).length },
    { bucket: '31-60 Days', count: openCapas.filter((c) => c.daysOpen >= 31 && c.daysOpen <= 60).length },
    { bucket: '61-90 Days', count: openCapas.filter((c) => c.daysOpen >= 61 && c.daysOpen <= 90).length },
    { bucket: '90+ Days', count: openCapas.filter((c) => c.daysOpen > 90).length },
  ];

  const capaByPriority = PRIORITIES.map((priority) => ({
    priority,
    count: computedCapas.filter((c) => c.priority === priority).length,
  }));

  const capaBySource = sources.map((source) => ({
    source,
    count: computedCapas.filter((c) => c.source === source).length,
  }));

  const capaByActionType = ['Corrective', 'Preventive'].map((actionType) => ({
    actionType,
    count: computedCapas.filter((c) => c.actionType === actionType).length,
  }));

  const capaDeptOpenOverdue = depts.map((department) => ({
    department,
    open: computedCapas.filter((c) => c.department === department && c.status !== 'Closed').length,
    overdue: computedCapas.filter((c) => c.department === department && c.status === 'Overdue').length,
  }));

  const capaPriorityStatusMatrix: Record<string, Record<string, number>> = {};
  PRIORITIES.forEach((p) => {
    capaPriorityStatusMatrix[p] = {};
    CAPA_STATUSES.forEach((st) => {
      capaPriorityStatusMatrix[p][st] = computedCapas.filter(
        (c) => c.priority === p && c.status === st
      ).length;
    });
  });

  const allDates = [
    ...incidents.map((i) => i.date),
    ...capas.map((c) => c.dateRaised),
    ...capas.map((c) => c.actualClosureDate).filter(Boolean),
    ...inspections.map((r) => r.date),
  ].sort();
  const latestDataDate = allDates.length > 0 ? allDates[allDates.length - 1] : asOfDate;

  return {
    selectedMonth: selMonth,
    asOfDate,
    monthly,
    current,
    ytd,
    incidentsByDept,
    incidentsBySeverity,
    auditFindingsByRisk,
    computedCapas,
    overdueWatchlist,
    capaAgingBuckets,
    capaByPriority,
    capaBySource,
    capaByActionType,
    capaDeptOpenOverdue,
    capaPriorityStatusMatrix,
    latestDataDate,
  };
}

export { EVENT_TYPES };
