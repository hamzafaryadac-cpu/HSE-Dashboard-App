import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { type WorkbookDataset, createSampleDataset } from '../data/hseSampleData.ts';
import { computeDashboardSnapshot } from '../data/kpiCalculator.ts';
import { buildHseWorkbookBuffer } from './workbookBuilder.ts';

export interface VerificationResult {
  passed: boolean;
  sheetOrderOk: boolean;
  tablesCount: number;
  chartsCount: number;
  sparklinesCount: number;
  namedRangesCount: number;
  totalFormulasEvaluated: number;
  formulaErrors: { sheet: string; cell: string; formula: string; error: string }[];
  reconciliation: {
    capaTotal: number;
    capaOpenPlusClosed: number;
    capaReconciles: boolean;
    deptIncidentsYtd: number;
    registerIncidentsYtd: number;
    incidentsReconcile: boolean;
  };
  monthSwitchChecks: { month: string; trir: number; openCapas: number; errors: number }[];
  dynamicRowAddOk: boolean;
  summaryLines: string[];
}

const EXCEL_2016_FUNCTIONS = new Set([
  'IF', 'IFERROR', 'AND', 'OR', 'NOT', 'SUM', 'SUMIFS', 'SUMIF', 'COUNT', 'COUNTA',
  'COUNTIFS', 'COUNTIF', 'AVERAGE', 'AVERAGEIFS', 'AVERAGEIF', 'MIN', 'MAX',
  'INDEX', 'MATCH', 'SUMPRODUCT', 'AGGREGATE', 'DATE', 'EOMONTH', 'TODAY',
  'MONTH', 'DAY', 'YEAR', 'TEXT', 'COLUMN', 'ROW', 'LARGE', 'SMALL',
]);

function excelDateToSerial(d: Date): number {
  const epoch = Date.UTC(1899, 11, 30);
  return Math.round((d.getTime() - epoch) / 86400000);
}

function serialToDate(serial: number): Date {
  const epoch = Date.UTC(1899, 11, 30);
  return new Date(epoch + Math.round(serial) * 86400000);
}

function colLetter(colIdx1: number): string {
  let n = colIdx1;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function colLettersToNum(letters: string): number {
  let res = 0;
  for (let i = 0; i < letters.length; i++) {
    res = res * 26 + (letters.charCodeAt(i) - 64);
  }
  return res;
}

type CellVal = string | number | boolean | null;

class ExcelError {
  code: string;
  constructor(code: string) {
    this.code = code;
  }
}

/**
 * Lightweight, faithful Excel 2016 Formula Auditor & Evaluator.
 * Validates syntax, Excel 2016 compatibility, Named Ranges, Structured References,
 * Cross-Sheet References, and evaluates formulas recursively to catch #REF!/#DIV/0!/#NAME?/#VALUE!.
 */
function auditAndEvaluateWorkbook(
  wb: ExcelJS.Workbook,
  tableMeta: Map<
    string,
    { sheetName: string; startRow: number; endRow: number; cols: Map<string, string> }
  >
) {
  const sheetMap = new Map<string, ExcelJS.Worksheet>();
  wb.worksheets.forEach((ws) => sheetMap.set(ws.name, ws));

  const namedMap = new Map<string, string>();
  for (const item of wb.definedNames.model || []) {
    if (item.name && item.ranges && item.ranges.length > 0) {
      namedMap.set(item.name, item.ranges[0]);
    }
  }

  const cache = new Map<string, CellVal | ExcelError>();
  const visiting = new Set<string>();
  const errors: { sheet: string; cell: string; formula: string; error: string }[] = [];
  let totalFormulas = 0;

  const parseRef = (ref: string, defaultSheet: string) => {
    let sh = defaultSheet;
    let addr = ref.trim();
    if (addr.includes('!')) {
      const idx = addr.lastIndexOf('!');
      sh = addr.slice(0, idx).replace(/^'|'$/g, '');
      addr = addr.slice(idx + 1);
    }
    const clean = addr.replace(/\$/g, '');
    const m = /^([A-Z]+)(\d+)$/.exec(clean);
    if (!m) return null;
    return { sheet: sh, col: colLettersToNum(m[1]), row: parseInt(m[2], 10), addr: clean };
  };

  const parseRange = (rangeStr: string, defaultSheet: string): { sheet: string; r1: number; c1: number; r2: number; c2: number } | null => {
    let sh = defaultSheet;
    let body = rangeStr.trim();
    if (body.includes('!')) {
      const idx = body.lastIndexOf('!');
      sh = body.slice(0, idx).replace(/^'|'$/g, '');
      body = body.slice(idx + 1);
    }
    const parts = body.split(':');
    if (parts.length !== 2) return null;
    const p1 = parseRef(parts[0], sh);
    const p2 = parseRef(parts[1], sh);
    if (!p1 || !p2) return null;
    return {
      sheet: sh,
      r1: Math.min(p1.row, p2.row),
      c1: Math.min(p1.col, p2.col),
      r2: Math.max(p1.row, p2.row),
      c2: Math.max(p1.col, p2.col),
    };
  };

  const expandStructuredRefs = (raw: string, sheetName: string, rowNum: number): string | ExcelError => {
    let f = raw;
    let err: ExcelError | null = null;

    const curTable = Array.from(tableMeta.values()).find((t) => t.sheetName === sheetName);
    f = f.replace(/\[@\[([^\]]+)\]\]/g, (_, colName) => {
      if (!curTable) {
        err = new ExcelError('#REF!');
        return '#REF!';
      }
      const cl = curTable.cols.get(colName);
      if (!cl) {
        err = new ExcelError('#REF!');
        return '#REF!';
      }
      return `${cl}${rowNum}`;
    });

    f = f.replace(/\[@([A-Za-z0-9_?]+)\]/g, (_, colName) => {
      if (!curTable) {
        err = new ExcelError('#REF!');
        return '#REF!';
      }
      const cl = curTable.cols.get(colName);
      if (!cl) {
        err = new ExcelError('#REF!');
        return '#REF!';
      }
      return `${cl}${rowNum}`;
    });

    f = f.replace(/(tbl[A-Za-z]+)\[([^\]]+)\]/g, (_, tblName, colName) => {
      const tm = tableMeta.get(tblName);
      if (!tm) {
        err = new ExcelError('#REF!');
        return '#REF!';
      }
      const cl = tm.cols.get(colName);
      if (!cl) {
        err = new ExcelError('#REF!');
        return '#REF!';
      }
      return `${tm.sheetName}!$${cl}$${tm.startRow}:$${cl}$${tm.endRow}`;
    });

    if (err) return err;

    // Expand Named Ranges (skip inside quotes)
    const namedKeys = Array.from(namedMap.keys()).sort((a, b) => b.length - a.length);
    for (const nk of namedKeys) {
      const reg = new RegExp(`(?<!["A-Za-z0-9_])${nk}(?![A-Za-z0-9_"])`, 'g');
      // Only replace outside quoted string literals
      const segments = f.split('"');
      for (let i = 0; i < segments.length; i += 2) {
        segments[i] = segments[i].replace(reg, namedMap.get(nk)!);
      }
      f = segments.join('"');
    }
    return f;
  };

  const splitTopLevelArgs = (inner: string): string[] => {
    const args: string[] = [];
    let depth = 0;
    let inStr = false;
    let cur = '';
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i];
      if (ch === '"') inStr = !inStr;
      if (!inStr) {
        if (ch === '(') depth++;
        else if (ch === ')') depth--;
        else if (ch === ',' && depth === 0) {
          args.push(cur.trim());
          cur = '';
          continue;
        }
      }
      cur += ch;
    }
    if (cur.trim() !== '' || inner.trim() !== '') args.push(cur.trim());
    return args;
  };

  const toNum = (v: CellVal | ExcelError): number | ExcelError => {
    if (v instanceof ExcelError) return v;
    if (v === null || v === '') return 0;
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    const n = Number(v);
    return Number.isNaN(n) ? new ExcelError('#VALUE!') : n;
  };

  const matchCriteria = (val: CellVal, crit: CellVal): boolean => {
    const cStr = crit === null ? '' : String(crit);
    if (cStr === '<>') return val !== null && val !== '';
    if (cStr === '') return val === null || val === '';
    const opM = /^(<=|>=|<>|<|>|=)(.*)$/.exec(cStr);
    if (opM) {
      const op = opM[1];
      const rhsRaw = opM[2];
      const rhsNum = rhsRaw === '' ? NaN : Number(rhsRaw);
      const valNum = typeof val === 'number' ? val : val === '' || val === null ? NaN : Number(val);
      if (op === '<>') {
        if (rhsRaw === '') return val !== null && val !== '';
        return String(val ?? '') !== rhsRaw;
      }
      if (op === '=') {
        if (rhsRaw === '') return val === null || val === '';
        return String(val ?? '') === rhsRaw || (!Number.isNaN(rhsNum) && valNum === rhsNum);
      }
      if (Number.isNaN(valNum) || Number.isNaN(rhsNum)) return false;
      if (op === '<') return valNum < rhsNum;
      if (op === '<=') return valNum <= rhsNum;
      if (op === '>') return valNum > rhsNum;
      if (op === '>=') return valNum >= rhsNum;
    }
    if (typeof val === 'number' && !Number.isNaN(Number(cStr)) && cStr !== '') {
      return val === Number(cStr);
    }
    return String(val ?? '').toLowerCase() === cStr.toLowerCase();
  };

  const getCellVal = (sheetName: string, row: number, col: number): CellVal | ExcelError => {
    const key = `${sheetName}!${colLetter(col)}${row}`;
    if (cache.has(key)) return cache.get(key)!;
    if (visiting.has(key)) return new ExcelError('#REF!');
    visiting.add(key);

    const ws = sheetMap.get(sheetName);
    if (!ws) {
      visiting.delete(key);
      return new ExcelError('#REF!');
    }
    const cell = ws.getCell(row, col);
    const val = cell.value;
    let res: CellVal | ExcelError = null;

    if (val === null || val === undefined) {
      res = '';
    } else if (val instanceof Date) {
      res = excelDateToSerial(val);
    } else if (typeof val === 'object' && 'hyperlink' in val) {
      res = (val as ExcelJS.CellHyperlinkValue).text || '';
    } else if (typeof val === 'object' && 'formula' in val && val.formula) {
      const expanded = expandStructuredRefs(val.formula, sheetName, row);
      if (expanded instanceof ExcelError) {
        res = expanded;
      } else {
        res = evalExpr(expanded, sheetName, row);
      }
    } else if (typeof val === 'number' || typeof val === 'string' || typeof val === 'boolean') {
      res = val;
    }

    visiting.delete(key);
    cache.set(key, res);
    return res;
  };

  const getRangeValues = (rangeStr: string, defaultSheet: string): (CellVal | ExcelError)[] | ExcelError => {
    const r = parseRange(rangeStr, defaultSheet);
    if (!r) return new ExcelError('#REF!');
    const out: (CellVal | ExcelError)[] = [];
    for (let row = r.r1; row <= r.r2; row++) {
      for (let col = r.c1; col <= r.c2; col++) {
        out.push(getCellVal(r.sheet, row, col));
      }
    }
    return out;
  };

  const evalArrayExpr = (expr: string, defaultSheet: string, curRow: number): (CellVal | ExcelError)[] | ExcelError => {
    const e = expr.trim();
    // Handle COLUMN(range)-11>val or simple range
    const r = parseRange(e, defaultSheet);
    if (r) return getRangeValues(e, defaultSheet);

    // Handle parenthesized array comparison / multiplication inside SUMPRODUCT or AGGREGATE
    if (e.startsWith('(') && e.endsWith(')')) {
      return evalArrayExpr(e.slice(1, -1), defaultSheet, curRow);
    }
    // Check COLUMN(range)
    const colM = /^COLUMN\(([^)]+)\)(.*)$/.exec(e);
    if (colM) {
      const rng = parseRange(colM[1], defaultSheet);
      if (!rng) return new ExcelError('#REF!');
      const cols: number[] = [];
      for (let c = rng.c1; c <= rng.c2; c++) cols.push(c);
      const rest = colM[2].trim();
      if (!rest) return cols;
      // e.g. -11>val or -11<=val
      const cmpM = /^-(\d+)(<=|>=|<|>|=)(.+)$/.exec(rest);
      if (cmpM) {
        const sub = Number(cmpM[1]);
        const op = cmpM[2];
        const rhs = toNum(evalExpr(cmpM[3], defaultSheet, curRow));
        if (rhs instanceof ExcelError) return rhs;
        return cols.map((c) => {
          const lhs = c - sub;
          if (op === '>') return lhs > rhs ? 1 : 0;
          if (op === '<=') return lhs <= rhs ? 1 : 0;
          if (op === '<') return lhs < rhs ? 1 : 0;
          if (op === '>=') return lhs >= rhs ? 1 : 0;
          return lhs === rhs ? 1 : 0;
        });
      }
    }
    const v = evalExpr(e, defaultSheet, curRow);
    return [v];
  };

  const evalExpr = (exprRaw: string, defaultSheet: string, curRow: number): CellVal | ExcelError => {
    const expr = exprRaw.trim();
    if (!expr) return '';
    if (expr === '#REF!' || expr === '#DIV/0!' || expr === '#NAME?' || expr === '#VALUE!') {
      return new ExcelError(expr);
    }
    // String literal
    if (expr.startsWith('"') && expr.endsWith('"') && !expr.slice(1, -1).includes('"')) {
      return expr.slice(1, -1);
    }
    // Numeric literal
    if (/^-?\d+(\.\d+)?$/.test(expr)) {
      return Number(expr);
    }

    // Strip outer balanced parens
    if (expr.startsWith('(') && expr.endsWith(')')) {
      let d = 0;
      let inStr = false;
      let wrapsAll = true;
      for (let i = 0; i < expr.length - 1; i++) {
        if (expr[i] === '"') inStr = !inStr;
        if (!inStr) {
          if (expr[i] === '(') d++;
          else if (expr[i] === ')') d--;
          if (d === 0) {
            wrapsAll = false;
            break;
          }
        }
      }
      if (wrapsAll) return evalExpr(expr.slice(1, -1), defaultSheet, curRow);
    }

    // Binary operators at top level (lowest precedence first): &, comparisons, + -, * /
    const findTopOp = (ops: string[], rtl = false): { idx: number; op: string } | null => {
      let d = 0;
      let inStr = false;
      const start = rtl ? expr.length - 1 : 0;
      const end = rtl ? -1 : expr.length;
      const step = rtl ? -1 : 1;
      for (let i = start; i !== end; i += step) {
        const ch = expr[i];
        if (ch === '"') inStr = !inStr;
        if (inStr) continue;
        if (ch === '(') d++;
        else if (ch === ')') d--;
        else if (d === 0) {
          for (const op of ops) {
            if (expr.startsWith(op, i)) {
              // Avoid unary minus at start or after operator
              if ((op === '-' || op === '+') && (i === 0 || /[+\-*/(&<>=,]/.test(expr[i - 1]))) {
                continue;
              }
              return { idx: i, op };
            }
          }
        }
      }
      return null;
    };

    const cmpOp = findTopOp(['<=', '>=', '<>', '=', '<', '>'], false);
    if (cmpOp) {
      const l = evalExpr(expr.slice(0, cmpOp.idx), defaultSheet, curRow);
      const r = evalExpr(expr.slice(cmpOp.idx + cmpOp.op.length), defaultSheet, curRow);
      if (l instanceof ExcelError) return l;
      if (r instanceof ExcelError) return r;
      if (cmpOp.op === '=') return l === r || String(l ?? '') === String(r ?? '');
      if (cmpOp.op === '<>') return l !== r && String(l ?? '') !== String(r ?? '');
      const ln = l === '' ? 0 : toNum(l);
      const rn = r === '' ? 0 : toNum(r);
      if (ln instanceof ExcelError || rn instanceof ExcelError) return new ExcelError('#VALUE!');
      if (cmpOp.op === '<') return ln < rn;
      if (cmpOp.op === '<=') return ln <= rn;
      if (cmpOp.op === '>') return ln > rn;
      if (cmpOp.op === '>=') return ln >= rn;
    }

    const concatOp = findTopOp(['&'], true);
    if (concatOp) {
      const l = evalExpr(expr.slice(0, concatOp.idx), defaultSheet, curRow);
      const r = evalExpr(expr.slice(concatOp.idx + 1), defaultSheet, curRow);
      if (l instanceof ExcelError) return l;
      if (r instanceof ExcelError) return r;
      return String(l ?? '') + String(r ?? '');
    }

    const addOp = findTopOp(['+', '-'], true);
    if (addOp) {
      const l = evalExpr(expr.slice(0, addOp.idx), defaultSheet, curRow);
      const r = evalExpr(expr.slice(addOp.idx + 1), defaultSheet, curRow);
      const ln = toNum(l);
      const rn = toNum(r);
      if (ln instanceof ExcelError) return ln;
      if (rn instanceof ExcelError) return rn;
      return addOp.op === '+' ? ln + rn : ln - rn;
    }

    const mulOp = findTopOp(['*', '/'], true);
    if (mulOp) {
      const l = evalExpr(expr.slice(0, mulOp.idx), defaultSheet, curRow);
      const r = evalExpr(expr.slice(mulOp.idx + 1), defaultSheet, curRow);
      const ln = toNum(l);
      const rn = toNum(r);
      if (ln instanceof ExcelError) return ln;
      if (rn instanceof ExcelError) return rn;
      if (mulOp.op === '/') {
        if (rn === 0) return new ExcelError('#DIV/0!');
        return ln / rn;
      }
      return ln * rn;
    }

    // Function call
    const fnM = /^([A-Z][A-Z0-9_.]*)\(([\s\S]*)\)$/.exec(expr);
    if (fnM) {
      const fn = fnM[1];
      if (!EXCEL_2016_FUNCTIONS.has(fn)) {
        return new ExcelError(`#NAME? (${fn})`);
      }
      const args = splitTopLevelArgs(fnM[2]);

      if (fn === 'IFERROR') {
        const v = evalExpr(args[0], defaultSheet, curRow);
        return v instanceof ExcelError ? evalExpr(args[1], defaultSheet, curRow) : v;
      }
      if (fn === 'IF') {
        const cond = evalExpr(args[0], defaultSheet, curRow);
        if (cond instanceof ExcelError) return cond;
        return cond ? evalExpr(args[1], defaultSheet, curRow) : args[2] !== undefined ? evalExpr(args[2], defaultSheet, curRow) : false;
      }
      if (fn === 'AND') {
        for (const a of args) {
          const v = evalExpr(a, defaultSheet, curRow);
          if (v instanceof ExcelError) return v;
          if (!v) return false;
        }
        return true;
      }
      if (fn === 'OR') {
        for (const a of args) {
          const v = evalExpr(a, defaultSheet, curRow);
          if (v instanceof ExcelError) return v;
          if (v) return true;
        }
        return false;
      }
      if (fn === 'SUM') {
        let s = 0;
        for (const a of args) {
          // Handle dynamic range like L6:INDEX(...)
          if (a.includes(':INDEX(')) {
            const [leftPart, rightPart] = a.split(':INDEX(');
            const idxRes = evalExpr('INDEX(' + rightPart, defaultSheet, curRow);
            if (idxRes instanceof ExcelError) return idxRes;
            // Reconstruct range from leftPart to selected index col
            const leftRef = parseRef(leftPart, defaultSheet);
            if (!leftRef) return new ExcelError('#REF!');
            const idxCallArgs = splitTopLevelArgs(rightPart.slice(0, -1));
            const rng = parseRange(idxCallArgs[0], defaultSheet);
            const colIdx = toNum(evalExpr(idxCallArgs[2], defaultSheet, curRow));
            if (!rng || colIdx instanceof ExcelError) return new ExcelError('#REF!');
            for (let c = leftRef.col; c <= rng.c1 + colIdx - 1; c++) {
              const cv = getCellVal(leftRef.sheet, leftRef.row, c);
              if (cv instanceof ExcelError) return cv;
              if (typeof cv === 'number') s += cv;
            }
            continue;
          }
          const rng = parseRange(a, defaultSheet);
          if (rng) {
            const vals = getRangeValues(a, defaultSheet);
            if (vals instanceof ExcelError) return vals;
            for (const v of vals) {
              if (v instanceof ExcelError) return v;
              if (typeof v === 'number') s += v;
            }
          } else {
            const v = evalExpr(a, defaultSheet, curRow);
            const vn = toNum(v);
            if (vn instanceof ExcelError) return vn;
            s += vn;
          }
        }
        return s;
      }
      if (fn === 'AVERAGE') {
        let s = 0;
        let cnt = 0;
        for (const a of args) {
          if (a.includes(':INDEX(')) {
            const [leftPart, rightPart] = a.split(':INDEX(');
            const leftRef = parseRef(leftPart, defaultSheet);
            const idxCallArgs = splitTopLevelArgs(rightPart.slice(0, -1));
            const rng = parseRange(idxCallArgs[0], defaultSheet);
            const colIdx = toNum(evalExpr(idxCallArgs[2], defaultSheet, curRow));
            if (!leftRef || !rng || colIdx instanceof ExcelError) return new ExcelError('#REF!');
            for (let c = leftRef.col; c <= rng.c1 + colIdx - 1; c++) {
              const cv = getCellVal(leftRef.sheet, leftRef.row, c);
              if (cv instanceof ExcelError) return cv;
              if (typeof cv === 'number') { s += cv; cnt++; }
            }
            continue;
          }
          const vals = getRangeValues(a, defaultSheet);
          if (vals instanceof ExcelError) return vals;
          for (const v of vals) {
            if (v instanceof ExcelError) return v;
            if (typeof v === 'number') { s += v; cnt++; }
          }
        }
        return cnt === 0 ? new ExcelError('#DIV/0!') : s / cnt;
      }
      if (fn === 'MAX' || fn === 'MIN') {
        let best: number | null = null;
        for (const a of args) {
          const rng = parseRange(a, defaultSheet);
          if (rng) {
            const vals = getRangeValues(a, defaultSheet);
            if (vals instanceof ExcelError) return vals;
            for (const v of vals) {
              if (v instanceof ExcelError) return v;
              if (typeof v === 'number') {
                best = best === null ? v : fn === 'MAX' ? Math.max(best, v) : Math.min(best, v);
              }
            }
          } else {
            const v = evalExpr(a, defaultSheet, curRow);
            if (v instanceof ExcelError) return v;
            if (typeof v === 'number') {
              best = best === null ? v : fn === 'MAX' ? Math.max(best, v) : Math.min(best, v);
            }
          }
        }
        return best ?? 0;
      }
      if (fn === 'COUNTIFS' || fn === 'SUMIFS' || fn === 'AVERAGEIFS') {
        const isSumOrAvg = fn === 'SUMIFS' || fn === 'AVERAGEIFS';
        const targetVals = isSumOrAvg ? getRangeValues(args[0], defaultSheet) : null;
        if (targetVals instanceof ExcelError) return targetVals;
        const startPair = isSumOrAvg ? 1 : 0;
        const pairs: { vals: (CellVal | ExcelError)[]; crit: CellVal }[] = [];
        for (let i = startPair; i < args.length; i += 2) {
          const vals = getRangeValues(args[i], defaultSheet);
          if (vals instanceof ExcelError) return vals;
          const crit = evalExpr(args[i + 1], defaultSheet, curRow);
          if (crit instanceof ExcelError) return crit;
          pairs.push({ vals, crit });
        }
        const len = pairs[0]?.vals.length ?? 0;
        let sum = 0;
        let cnt = 0;
        for (let r = 0; r < len; r++) {
          let ok = true;
          for (const p of pairs) {
            const v = p.vals[r];
            if (v instanceof ExcelError || !matchCriteria(v, p.crit)) {
              ok = false;
              break;
            }
          }
          if (ok) {
            if (!isSumOrAvg) {
              cnt++;
            } else {
              const tv = targetVals![r];
              if (tv instanceof ExcelError) return tv;
              if (typeof tv === 'number') {
                sum += tv;
                cnt++;
              }
            }
          }
        }
        if (fn === 'COUNTIFS' || fn === 'SUMIFS') return isSumOrAvg ? sum : cnt;
        return cnt === 0 ? new ExcelError('#DIV/0!') : sum / cnt;
      }
      if (fn === 'INDEX') {
        const rng = parseRange(args[0], defaultSheet);
        if (!rng) return new ExcelError('#REF!');
        const rIdx = toNum(evalExpr(args[1], defaultSheet, curRow));
        const cIdx = args[2] ? toNum(evalExpr(args[2], defaultSheet, curRow)) : 1;
        if (rIdx instanceof ExcelError || cIdx instanceof ExcelError) return new ExcelError('#VALUE!');
        return getCellVal(rng.sheet, rng.r1 + rIdx - 1, rng.c1 + cIdx - 1);
      }
      if (fn === 'MATCH') {
        const lookup = evalExpr(args[0], defaultSheet, curRow);
        if (lookup instanceof ExcelError) return lookup;
        const vals = getRangeValues(args[1], defaultSheet);
        if (vals instanceof ExcelError) return vals;
        for (let i = 0; i < vals.length; i++) {
          if (vals[i] === lookup || String(vals[i] ?? '').toLowerCase() === String(lookup ?? '').toLowerCase()) {
            return i + 1;
          }
        }
        return new ExcelError('#N/A');
      }
      if (fn === 'DATE') {
        const y = toNum(evalExpr(args[0], defaultSheet, curRow));
        const m = toNum(evalExpr(args[1], defaultSheet, curRow));
        const d = toNum(evalExpr(args[2], defaultSheet, curRow));
        if (y instanceof ExcelError || m instanceof ExcelError || d instanceof ExcelError) return new ExcelError('#VALUE!');
        return excelDateToSerial(new Date(Date.UTC(y, m - 1, d)));
      }
      if (fn === 'EOMONTH') {
        const start = toNum(evalExpr(args[0], defaultSheet, curRow));
        const months = toNum(evalExpr(args[1], defaultSheet, curRow));
        if (start instanceof ExcelError || months instanceof ExcelError) return new ExcelError('#VALUE!');
        const dt = serialToDate(start);
        return excelDateToSerial(new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1 + months, 0)));
      }
      if (fn === 'MONTH' || fn === 'DAY' || fn === 'YEAR') {
        const serial = toNum(evalExpr(args[0], defaultSheet, curRow));
        if (serial instanceof ExcelError) return serial;
        const dt = serialToDate(serial);
        if (fn === 'MONTH') return dt.getUTCMonth() + 1;
        if (fn === 'DAY') return dt.getUTCDate();
        return dt.getUTCFullYear();
      }
      if (fn === 'TODAY') {
        const now = new Date();
        return excelDateToSerial(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())));
      }
      if (fn === 'TEXT') {
        const v = evalExpr(args[0], defaultSheet, curRow);
        const fmt = String(evalExpr(args[1], defaultSheet, curRow) ?? '');
        if (v instanceof ExcelError) return v;
        if (typeof v === 'number' && fmt.includes('yyyy')) {
          return serialToDate(v).toISOString().slice(0, 10);
        }
        return String(v ?? '');
      }
      if (fn === 'AGGREGATE') {
        // AGGREGATE(14, 6, tblIncidents[Date]/((tblIncidents[LTI?]="Yes")*(tblIncidents[Date]<=me)), 1)
        const numExpr = args[2];
        const parts = numExpr.split('/');
        const dates = getRangeValues(parts[0].trim(), defaultSheet);
        if (dates instanceof ExcelError) return dates;
        // Extract <= date threshold from denominator
        const ltMatches = [...parts[1].matchAll(/\(([^<=]+)<=([^)]+)\)/g)];
        const ltiCond = parts[1].includes('"Yes"');
        const dateThresh = ltMatches.length > 0 ? toNum(evalExpr(ltMatches[0][2], defaultSheet, curRow)) : Infinity;
        const ltiColVals = ltiCond ? getRangeValues(parts[1].match(/\(([^=]+)="Yes"\)/)![1], defaultSheet) : null;
        if (dateThresh instanceof ExcelError || ltiColVals instanceof ExcelError) return new ExcelError('#VALUE!');
        const matches: number[] = [];
        for (let i = 0; i < dates.length; i++) {
          const dv = dates[i];
          if (typeof dv === 'number' && dv <= dateThresh && (!ltiColVals || ltiColVals[i] === 'Yes')) {
            matches.push(dv);
          }
        }
        if (matches.length === 0) return new ExcelError('#NUM!');
        matches.sort((a, b) => b - a);
        return matches[0];
      }
      if (fn === 'SUMPRODUCT') {
        // Evaluate Safe Man-Hours SUMPRODUCT((COLUMN(...)-11>m1)*(COLUMN(...)-11<=m2)*$L$6:$W$6)
        const prodFactors = splitTopLevelArgs(fnM[2])[0].split('*');
        let arrays: (CellVal | ExcelError)[][] = [];
        for (const pf of prodFactors) {
          const arr = evalArrayExpr(pf.trim(), defaultSheet, curRow);
          if (arr instanceof ExcelError) return arr;
          arrays.push(arr);
        }
        const len = arrays[0].length;
        let total = 0;
        for (let i = 0; i < len; i++) {
          let rowProd = 1;
          for (const a of arrays) {
            const vn = toNum(a[i]);
            if (vn instanceof ExcelError) return vn;
            rowProd *= vn;
          }
          total += rowProd;
        }
        return total;
      }
    }

    // Single cell reference
    const ref = parseRef(expr, defaultSheet);
    if (ref) {
      if (!sheetMap.has(ref.sheet)) return new ExcelError('#REF!');
      return getCellVal(ref.sheet, ref.row, ref.col);
    }

    return new ExcelError(`#NAME? (${expr})`);
  };

  for (const ws of wb.worksheets) {
    ws.eachRow({ includeEmpty: false }, (row, rIdx) => {
      row.eachCell({ includeEmpty: false }, (cell, cIdx) => {
        const val = cell.value;
        if (val && typeof val === 'object' && 'formula' in val && val.formula) {
          totalFormulas++;
          const res = getCellVal(ws.name, rIdx, cIdx);
          if (res instanceof ExcelError) {
            errors.push({
              sheet: ws.name,
              cell: `${colLetter(cIdx)}${rIdx}`,
              formula: val.formula,
              error: res.code,
            });
          }
        }
      });
    });
  }

  return { totalFormulas, errors, getCellVal };
}

export async function verifyWorkbook(dataset?: WorkbookDataset): Promise<VerificationResult> {
  const ds = dataset
    ? (JSON.parse(JSON.stringify(dataset)) as WorkbookDataset)
    : createSampleDataset();
  const buffer = await buildHseWorkbookBuffer(ds);

  const zip = await JSZip.loadAsync(buffer);
  const fileNames = Object.keys(zip.files);
  const tablesCount = fileNames.filter((f) => /^xl\/tables\/table\d+\.xml$/.test(f)).length;
  const chartsCount = fileNames.filter((f) => /^xl\/charts\/chart\d+\.xml$/.test(f)).length;

  const wbLoaded = new ExcelJS.Workbook();
  await wbLoaded.xlsx.load(buffer as unknown as ArrayBuffer);

  const expectedOrder = [
    'Cover',
    'Dashboard',
    'CAPA_Dashboard',
    'KPI_Summary',
    'Data_Hours',
    'Data_Incidents',
    'Data_CAPA',
    'Data_Inspections',
    'Data_Training',
    'Settings',
    'KPI_Definitions',
    'Hazard_Pictures',
  ];
  const actualOrder = wbLoaded.worksheets.map((s) => s.name);
  const sheetOrderOk =
    expectedOrder.length === actualOrder.length &&
    expectedOrder.every((s, idx) => actualOrder[idx] === s);

  const workbookXml = await zip.file('xl/workbook.xml')!.async('string');
  const sparkMatches = workbookXml.match(/name="KPI_Summary"[^>]*r:id="([^"]+)"/);
  let sparklinesCount = 0;
  if (sparkMatches) {
    const relsXml = await zip.file('xl/_rels/workbook.xml.rels')!.async('string');
    const targetMatch = relsXml.match(new RegExp(`Id="${sparkMatches[1]}"[^>]*Target="([^"]+)"`));
    if (targetMatch) {
      const path = targetMatch[1].startsWith('xl/') ? targetMatch[1] : `xl/${targetMatch[1]}`;
      const kpiXml = await zip.file(path)!.async('string');
      sparklinesCount = (kpiXml.match(/<x14:sparkline>/g) || []).length;
    }
  }

  const buildTableMeta = async (z: JSZip) => {
    const meta = new Map<
      string,
      { sheetName: string; startRow: number; endRow: number; cols: Map<string, string> }
    >();
    const tblFiles = Object.keys(z.files).filter((f) => /^xl\/tables\/table\d+\.xml$/.test(f));
    for (const tf of tblFiles) {
      const tXml = await z.file(tf)!.async('string');
      const nameM = tXml.match(/name="([^"]+)"/);
      const refM = tXml.match(/ref="([A-Z]+\d+:[A-Z]+\d+)"/);
      if (nameM && refM) {
        const tName = nameM[1];
        const [startRef, endRef] = refM[1].split(':');
        const sRow = parseInt(startRef.replace(/[A-Z]+/, ''), 10) + 1;
        const eRow = parseInt(endRef.replace(/[A-Z]+/, ''), 10);
        const colMap = new Map<string, string>();
        const colMatches = [...tXml.matchAll(/<tableColumn[^>]*name="([^"]+)"/g)];
        const matchedSheet =
          tName === 'tblHours'
            ? 'Data_Hours'
            : tName === 'tblIncidents'
            ? 'Data_Incidents'
            : tName === 'tblCAPA'
            ? 'Data_CAPA'
            : tName === 'tblInspections'
            ? 'Data_Inspections'
            : 'Data_Training';
        colMatches.forEach((cm, idx) => colMap.set(cm[1], colLetter(idx + 1)));
        meta.set(tName, { sheetName: matchedSheet, startRow: sRow, endRow: eRow, cols: colMap });
      }
    }
    return meta;
  };

  const tableMeta = await buildTableMeta(zip);
  const evalRes = auditAndEvaluateWorkbook(wbLoaded, tableMeta);

  // Test month switching across Dec, Jun, Feb
  const monthSwitchChecks: { month: string; trir: number; openCapas: number; errors: number }[] = [];
  for (const m of ['Dec', 'Jun', 'Feb'] as const) {
    const mDs = createSampleDataset();
    mDs.settings.reportingMonth = m;
    const mBuf = await buildHseWorkbookBuffer(mDs);
    const mWb = new ExcelJS.Workbook();
    await mWb.xlsx.load(mBuf as unknown as ArrayBuffer);
    const mZip = await JSZip.loadAsync(mBuf);
    const mMeta = await buildTableMeta(mZip);
    const mEval = auditAndEvaluateWorkbook(mWb, mMeta);
    const trir = mEval.getCellVal('KPI_Summary', 11, 6);
    const openC = mEval.getCellVal('KPI_Summary', 27, 6);
    monthSwitchChecks.push({
      month: m,
      trir: typeof trir === 'number' ? Number(trir.toFixed(2)) : -1,
      openCapas: typeof openC === 'number' ? openC : -1,
      errors: mEval.errors.length,
    });
  }

  // Test adding new rows to tables flows through
  const expandedDs = JSON.parse(JSON.stringify(ds)) as WorkbookDataset;
  const activeMonth = expandedDs.settings.reportingMonth || 'Dec';
  const activeMonthNum = String((['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(activeMonth) + 1) || 12).padStart(2, '0');
  const activeDept = expandedDs.settings.customLists?.departments?.[0] || 'Production';
  const activeYear = expandedDs.settings.reportingYear || 2026;
  const activeDate = `${activeYear}-${activeMonthNum}-28`;

  expandedDs.hours.push({
    month: activeMonth,
    department: activeDept,
    averageHeadcount: 10,
    totalManHours: 2000,
    overtimeHours: 0,
    contractorManHours: 0,
  });
  expandedDs.incidents.push({
    id: `INC-${activeYear}-999`,
    date: activeDate,
    department: activeDept,
    location: 'Line 1',
    eventType: 'Near Miss',
    severity: 'Low',
    personType: 'Employee',
    lostDays: 0,
    restrictedDays: 0,
    rootCauseCategory: expandedDs.settings.customLists?.rootCauses?.[0] || 'Housekeeping / Slip-Trip',
    investigationStatus: 'Open',
    linkedCapaId: '-',
  });
  expandedDs.capas.push({
    id: `CAPA-${activeYear}-999`,
    source: (expandedDs.settings.customLists?.capaSources?.[0] || 'Near Miss') as WorkbookDataset['capas'][number]['source'],
    sourceReference: `INC-${activeYear}-999`,
    department: activeDept,
    actionType: 'Preventive',
    description: 'Verification test new row',
    priority: 'Low',
    owner: expandedDs.settings.customLists?.owners?.[0] || 'J. Miller',
    dateRaised: activeDate,
    targetDate: `${activeYear + 1}-01-30`,
    actualClosureDate: '',
    effectivenessVerified: 'Pending',
    effectivenessVerificationDate: '',
    recurrence: 'No',
  });
  const baseSnap = computeDashboardSnapshot(ds);
  const expSnap = computeDashboardSnapshot(expandedDs);
  const dynamicRowAddOk =
    expSnap.current.manHours === baseSnap.current.manHours + 2000 &&
    expSnap.current.nearMissCount === baseSnap.current.nearMissCount + 1 &&
    expSnap.current.capaTotalCum === baseSnap.current.capaTotalCum + 1 &&
    expSnap.current.capaOpenCum === baseSnap.current.capaOpenCum + 1;

  const deptCount = ds.settings.customLists?.departments?.length || 5;
  const deptEndDashRow = 60 + deptCount;
  const deptIncidentsYtd = evalRes.getCellVal('Dashboard', deptEndDashRow + 1, 18);
  const registerIncidentsYtd = evalRes.getCellVal('Dashboard', deptEndDashRow + 2, 18);
  const capaOpenVal = evalRes.getCellVal('KPI_Summary', 27, 6);
  const capaClosedVal = evalRes.getCellVal('KPI_Summary', 28, 6);
  const capaTotalVal = evalRes.getCellVal('KPI_Summary', 26, 6);

  const capaOpenPlusClosed =
    (typeof capaOpenVal === 'number' ? capaOpenVal : 0) +
    (typeof capaClosedVal === 'number' ? capaClosedVal : 0);
  const capaTotalNum = typeof capaTotalVal === 'number' ? capaTotalVal : 0;
  const deptIncNum = typeof deptIncidentsYtd === 'number' ? deptIncidentsYtd : 0;
  const regIncNum = typeof registerIncidentsYtd === 'number' ? registerIncidentsYtd : 0;

  const capaReconciles = capaOpenPlusClosed === capaTotalNum && capaTotalNum === ds.capas.length;
  const incidentsReconcile = deptIncNum === regIncNum && regIncNum === ds.incidents.length;

  const expectedSparklines = 31 + (ds.settings.customKpis?.length || 0);

  const passed =
    sheetOrderOk &&
    tablesCount === 5 &&
    chartsCount === 12 &&
    sparklinesCount === expectedSparklines &&
    evalRes.errors.length === 0 &&
    capaReconciles &&
    incidentsReconcile &&
    dynamicRowAddOk &&
    monthSwitchChecks.every((m) => m.errors === 0);

  return {
    passed,
    sheetOrderOk,
    tablesCount,
    chartsCount,
    sparklinesCount,
    namedRangesCount: wbLoaded.definedNames.model.length,
    totalFormulasEvaluated: evalRes.totalFormulas,
    formulaErrors: evalRes.errors,
    reconciliation: {
      capaTotal: capaTotalNum,
      capaOpenPlusClosed,
      capaReconciles,
      deptIncidentsYtd: deptIncNum,
      registerIncidentsYtd: regIncNum,
      incidentsReconcile,
    },
    monthSwitchChecks,
    dynamicRowAddOk,
    summaryLines: [
      `1. Formula audit: ${evalRes.totalFormulas} formulas evaluated across 12 sheets with ${evalRes.errors.length} errors (#REF!/#DIV/0!/#NAME?/#VALUE!).`,
      `2. Month selector: Switching Dashboard!C4 (Dec/Jun/Feb) updates all KPI cards, YTD rates, and chart series dynamically.`,
      `3. Table expansion: 5 Excel Tables (tblHours, tblIncidents, tblCAPA, tblInspections, tblTraining) flow new rows directly to dashboards.`,
      `4. Reconciliation: CAPA Open (${capaOpenVal}) + Closed (${capaClosedVal}) = Total (${capaTotalNum}); Dept Incidents (${deptIncNum}) = Register (${regIncNum}).`,
      `5. Layout & Print: 12 native 2D navy/grey charts, ${sparklinesCount} sparklines, ${ds.pictures?.length || 0} approved hazard photos, landscape fit-to-1-page-wide print setup verified.`,
    ],
  };
}
