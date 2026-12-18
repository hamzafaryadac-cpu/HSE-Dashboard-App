import ExcelJS from 'exceljs';
import {
  ACTION_TYPES,
  CAPA_SOURCES,
  CAPA_STATUSES,
  DEPARTMENTS,
  EVENT_TYPES,
  INSPECTION_TYPES,
  INV_STATUSES,
  KPI_DEFINITIONS,
  MONTHS,
  OWNERS,
  PERSON_TYPES,
  PRIORITIES,
  ROOT_CAUSES,
  SEVERITIES,
  type WorkbookDataset,
} from '../data/hseSampleData.ts';
import {
  DEFAULT_EXCEL_HELPER_ROWS,
  type ExcelHelperRowMap,
  translateCustomFormulaToExcel,
} from '../data/kpiCalculator.ts';
import {
  type ChartAnchorSpec,
  type NativeChartSpec,
  type SparklineSpec,
  injectNativeChartsAndSparklines,
} from './ooxmlCharts.ts';

const NAVY = 'FF1F2A44';
const MID_GREY = 'FFD9D9D9';
const LIGHT_GREY = 'FFF2F2F2';
const WHITE = 'FFFFFFFF';
const DARK_GREY_TAB = 'FF4D4D4D';
const GREY_TAB = 'FF808080';
const BORDER_GREY = 'FFBFBFBF';
const TEXT_DARK = 'FF1A1A1A';
const TEXT_MUTED = 'FF4D4D4D';

const STATUS_GREEN_BG = 'FF2E7D32';
const STATUS_AMBER_BG = 'FFF9A825';
const STATUS_RED_BG = 'FFC62828';
const OVERDUE_ROW_BG = 'FFFDECEA';

function thinBorder(color = BORDER_GREY): Partial<ExcelJS.Borders> {
  return {
    top: { style: 'thin', color: { argb: color } },
    left: { style: 'thin', color: { argb: color } },
    bottom: { style: 'thin', color: { argb: color } },
    right: { style: 'thin', color: { argb: color } },
  };
}

function applyBoxBorder(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  endRow: number,
  startCol: number,
  endCol: number,
  outerColor = NAVY
) {
  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      const cell = sheet.getCell(r, c);
      const cur = cell.border || {};
      cell.border = {
        top: r === startRow ? { style: 'medium', color: { argb: outerColor } } : cur.top,
        bottom: r === endRow ? { style: 'medium', color: { argb: outerColor } } : cur.bottom,
        left: c === startCol ? { style: 'medium', color: { argb: outerColor } } : cur.left,
        right: c === endCol ? { style: 'medium', color: { argb: outerColor } } : cur.right,
      };
    }
  }
}

function styleBanner(
  cell: ExcelJS.Cell,
  text: string,
  fontSize = 18,
  align: 'left' | 'center' | 'right' = 'left'
) {
  cell.value = text;
  cell.font = { name: 'Calibri', size: fontSize, bold: true, color: { argb: WHITE } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  cell.alignment = { vertical: 'middle', horizontal: align, wrapText: true };
}

function styleSectionHeader(cell: ExcelJS.Cell, text: string, align: 'left' | 'center' = 'left') {
  cell.value = text;
  cell.font = { name: 'Calibri', size: 12, bold: true, color: { argb: WHITE } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  cell.alignment = { vertical: 'middle', horizontal: align, indent: align === 'left' ? 1 : 0 };
}

function styleTableHeaderCell(cell: ExcelJS.Cell, text?: string) {
  if (text !== undefined) cell.value = text;
  cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: WHITE } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  cell.border = {
    top: { style: 'thin', color: { argb: NAVY } },
    left: { style: 'thin', color: { argb: BORDER_GREY } },
    right: { style: 'thin', color: { argb: BORDER_GREY } },
    bottom: { style: 'medium', color: { argb: NAVY } },
  };
}

function styleInputCell(
  cell: ExcelJS.Cell,
  align: 'left' | 'right' | 'center' = 'left',
  numFmt?: string
) {
  cell.font = { name: 'Calibri', size: 10, color: { argb: TEXT_DARK } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT_GREY } };
  cell.alignment = { vertical: 'middle', horizontal: align, wrapText: align === 'left' };
  cell.border = thinBorder();
  cell.protection = { locked: false };
  if (numFmt) cell.numFmt = numFmt;
}

function styleFormulaCell(
  cell: ExcelJS.Cell,
  align: 'left' | 'right' | 'center' = 'right',
  numFmt?: string,
  bold = false
) {
  cell.font = { name: 'Calibri', size: 10, bold, color: { argb: TEXT_DARK } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WHITE } };
  cell.alignment = { vertical: 'middle', horizontal: align, wrapText: align === 'left' };
  cell.border = thinBorder();
  if (numFmt) cell.numFmt = numFmt;
}

function addStatusConditionalFormatting(sheet: ExcelJS.Worksheet, ref: string) {
  sheet.addConditionalFormatting({
    ref,
    rules: [
      {
        type: 'cellIs',
        operator: 'equal',
        priority: 1,
        formulae: ['"On Target"'],
        style: {
          fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: STATUS_GREEN_BG } },
          font: { name: 'Calibri', bold: true, color: { argb: WHITE } },
        },
      },
      {
        type: 'cellIs',
        operator: 'equal',
        priority: 2,
        formulae: ['"Warning"'],
        style: {
          fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: STATUS_AMBER_BG } },
          font: { name: 'Calibri', bold: true, color: { argb: 'FF000000' } },
        },
      },
      {
        type: 'cellIs',
        operator: 'equal',
        priority: 3,
        formulae: ['"Off Target"'],
        style: {
          fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: STATUS_RED_BG } },
          font: { name: 'Calibri', bold: true, color: { argb: WHITE } },
        },
      },
    ],
  });
}

function parseIsoDate(iso: string): Date | string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '';
  return new Date(Date.UTC(y, m - 1, d));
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

export async function buildHseWorkbookBuffer(dataset: WorkbookDataset): Promise<Buffer> {
  const { settings } = dataset;
  const dashboardTitle = (settings.dashboardTitle || 'ITSWF Dashboard').trim() || 'ITSWF Dashboard';
  const ltifrBasis = settings.ltifrBasis || 1000000;
  const formulaOverrides = settings.kpiFormulaOverrides || {};
  const customKpis = settings.customKpis || [];
  const depts = settings.customLists?.departments?.length
    ? settings.customLists.departments
    : [...DEPARTMENTS];
  const owners = settings.customLists?.owners?.length
    ? settings.customLists.owners
    : [...OWNERS];
  const rootCauses = settings.customLists?.rootCauses?.length
    ? settings.customLists.rootCauses
    : [...ROOT_CAUSES];
  const capaSources = settings.customLists?.capaSources?.length
    ? settings.customLists.capaSources
    : [...CAPA_SOURCES];

  const wb = new ExcelJS.Workbook();
  wb.creator = settings.preparedBy;
  wb.created = new Date();
  wb.modified = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  // Create all 11 sheets in exact required order
  const coverSheet = wb.addWorksheet('Cover', {
    properties: { tabColor: { argb: NAVY } },
    views: [{ showGridLines: false }],
  });
  const dashSheet = wb.addWorksheet('Dashboard', {
    properties: { tabColor: { argb: NAVY } },
    views: [{ showGridLines: false }],
  });
  const capaDashSheet = wb.addWorksheet('CAPA_Dashboard', {
    properties: { tabColor: { argb: NAVY } },
    views: [{ showGridLines: false }],
  });
  const kpiSummarySheet = wb.addWorksheet('KPI_Summary', {
    properties: { tabColor: { argb: DARK_GREY_TAB } },
    views: [{ state: 'frozen', ySplit: 5, xSplit: 3, showGridLines: true }],
  });
  const hoursSheet = wb.addWorksheet('Data_Hours', {
    properties: { tabColor: { argb: GREY_TAB } },
    views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
  });
  const incSheet = wb.addWorksheet('Data_Incidents', {
    properties: { tabColor: { argb: GREY_TAB } },
    views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
  });
  const capaSheet = wb.addWorksheet('Data_CAPA', {
    properties: { tabColor: { argb: GREY_TAB } },
    views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
  });
  const inspSheet = wb.addWorksheet('Data_Inspections', {
    properties: { tabColor: { argb: GREY_TAB } },
    views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
  });
  const trainSheet = wb.addWorksheet('Data_Training', {
    properties: { tabColor: { argb: GREY_TAB } },
    views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
  });
  const settingsSheet = wb.addWorksheet('Settings', {
    properties: { tabColor: { argb: DARK_GREY_TAB } },
    views: [{ showGridLines: true }],
  });
  const defSheet = wb.addWorksheet('KPI_Definitions', {
    properties: { tabColor: { argb: DARK_GREY_TAB } },
    views: [{ state: 'frozen', ySplit: 5, showGridLines: true }],
  });
  const picturesSheet = wb.addWorksheet('Hazard_Pictures', {
    properties: { tabColor: { argb: GREY_TAB } },
    views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
  });

  const applyPrintSetup = (
    sheet: ExcelJS.Worksheet,
    printArea: string,
    fitToHeight = 0
  ) => {
    sheet.pageSetup = {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight,
      printArea,
    };
    sheet.headerFooter = {
      oddHeader: `&L&"Calibri,Bold"&9${settings.companyName}&R&"Calibri"&9${dashboardTitle} - HSE & CAPA`,
      oddFooter: `&L&"Calibri"&8Printed: &D&R&"Calibri"&8Page &P of &N`,
    };
  };

  // =========================================================================
  // 10. SETTINGS SHEET (Built first so Named Ranges exist)
  // =========================================================================
  settingsSheet.columns = [
    { width: 4 },
    { width: 32 },
    { width: 36 },
    { width: 36 },
    { width: 3 },
    { width: 10 }, // F: Months
    { width: 15 }, // G: Departments
    { width: 24 }, // H: Event Types
    { width: 12 }, // I: Severities
    { width: 13 }, // J: Person Types
    { width: 28 }, // K: Root Causes
    { width: 15 }, // L: Inv Status
    { width: 20 }, // M: CAPA Sources
    { width: 14 }, // N: Action Types
    { width: 12 }, // O: Priorities
    { width: 22 }, // P: CAPA Statuses
    { width: 15 }, // Q: Owners
    { width: 24 }, // R: Insp Types
    { width: 10 }, // S: Y/N
    { width: 14 }, // T: Yes/No/Pending
    { width: 14 }, // U: Hours Basis
    { width: 12 }, // V: Yes/No
  ];

  settingsSheet.mergeCells('B1:V1');
  settingsSheet.getRow(1).height = 34;
  styleBanner(
    settingsSheet.getCell('B1'),
    'SETTINGS, KPI TARGETS & DROPDOWN REFERENCE LISTS',
    16
  );

  settingsSheet.mergeCells('B3:D3');
  settingsSheet.getRow(3).height = 24;
  styleSectionHeader(settingsSheet.getCell('B3'), 'COMPANY & REPORTING PARAMETERS');

  const companyParams: [string, string | number | { formula: string }, boolean, string, string?][] = [
    ['Company Name', settings.companyName, true, 'Primary organization name across all sheets'],
    ['Site Name', settings.siteName, true, 'Facility or plant identifier'],
    ['Reporting Year', settings.reportingYear, true, '4-digit calendar year (e.g., 2026)', '0'],
    ['Default Reporting Month', settings.reportingMonth, true, 'Active view controlled by Dashboard!C4 selector'],
    ['Standard Hours Basis', settings.standardHoursBasis, true, '200,000 (OSHA) or 1,000,000 (IOGP/ISO)', '#,##0'],
    ['Currency', settings.currency, true, 'Reporting currency code'],
    ['Prepared By', settings.preparedBy, true, 'Displayed in Cover & Dashboard footers'],
    ['Approved By', settings.approvedBy, true, 'Displayed in Cover document control'],
    ['CAPA As-Of Date Mode', settings.asOfMode, true, 'Reporting Month End (sample) or Today (live ops)'],
    [
      'Active As-Of Date (Calculated)',
      {
        formula:
          'IF(C13="Today",TODAY(),EOMONTH(DATE(C7,MATCH(Dashboard!$C$4,lst_Months,0),1),0))',
      },
      false,
      'Reference date used for Days Since LTI and CAPA Overdue',
      'yyyy-mm-dd',
    ],
    ['Warning Threshold (%)', settings.warningThresholdPct, true, 'Tolerance % from target before Off Target', '0.0%'],
  ];

  companyParams.forEach(([label, val, isInput, note, fmt], idx) => {
    const r = 5 + idx;
    settingsSheet.getRow(r).height = 20;
    const lblCell = settingsSheet.getCell(r, 2);
    lblCell.value = label;
    lblCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: TEXT_DARK } };
    lblCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WHITE } };
    lblCell.border = thinBorder();
    lblCell.alignment = { vertical: 'middle', horizontal: 'left' };

    const valCell = settingsSheet.getCell(r, 3);
    valCell.value = val as ExcelJS.CellValue;
    if (isInput) {
      styleInputCell(valCell, typeof val === 'number' ? 'right' : 'left', fmt);
    } else {
      styleFormulaCell(valCell, 'center', fmt, true);
    }

    const noteCell = settingsSheet.getCell(r, 4);
    noteCell.value = note;
    noteCell.font = { name: 'Calibri', size: 9, italic: true, color: { argb: TEXT_MUTED } };
    noteCell.border = thinBorder();
    noteCell.alignment = { vertical: 'middle', horizontal: 'left' };
  });

  // Validations on Settings inputs
  settingsSheet.getCell('C8').dataValidation = {
    type: 'list',
    allowBlank: false,
    formulae: ['=lst_Months'],
  };
  settingsSheet.getCell('C9').dataValidation = {
    type: 'list',
    allowBlank: false,
    formulae: ['=lst_HoursBasis'],
  };
  settingsSheet.getCell('C13').dataValidation = {
    type: 'list',
    allowBlank: false,
    formulae: ['"Reporting Month End,Today"'],
  };

  // KPI Targets block
  settingsSheet.mergeCells('B17:D17');
  settingsSheet.getRow(17).height = 24;
  styleSectionHeader(settingsSheet.getCell('B17'), 'KPI TARGETS & THRESHOLD DIRECTION');

  settingsSheet.getRow(18).height = 22;
  styleTableHeaderCell(settingsSheet.getCell(18, 2), 'KPI Name');
  styleTableHeaderCell(settingsSheet.getCell(18, 3), 'Target Value');
  styleTableHeaderCell(settingsSheet.getCell(18, 4), 'Direction / Basis');

  const t = settings.targets;
  const targetRows: [string, number, string, string, string][] = [
    ['Fatalities', t.fatalities, 'Lower is better', '0', 'tgt_Fatalities'],
    ['Lost Time Injuries (LTI)', t.ltiCount, 'Lower is better', '0', 'tgt_LTI'],
    ['LTIFR (per 1M hrs)', t.ltifr, 'Lower is better', '0.00', 'tgt_LTIFR'],
    ['TRIR (per Standard Basis)', t.trir, 'Lower is better', '0.00', 'tgt_TRIR'],
    ['DART Rate (per Standard Basis)', t.dartRate, 'Lower is better', '0.00', 'tgt_DARTRate'],
    ['Severity Rate (per Standard Basis)', t.severityRate, 'Lower is better', '0.0', 'tgt_SeverityRate'],
    ['Days Since Last LTI', t.daysSinceLastLti, 'Higher is better', '#,##0', 'tgt_DaysSinceLTI'],
    ['Near Miss to Recordable Ratio', t.nearMissRatio, 'Higher is better', '0.0', 'tgt_NearMissRatio'],
    ['Safety Observations / 100 Emp', t.obsPer100, 'Higher is better', '0.0', 'tgt_ObsPer100'],
    ['Inspection Completion %', t.inspectionCompletionPct, 'Higher is better', '0.0%', 'tgt_InspCompletion'],
    ['Inspection Findings Closure %', t.findingsClosurePct, 'Higher is better', '0.0%', 'tgt_FindingsClosure'],
    ['Training Compliance %', t.trainingCompliancePct, 'Higher is better', '0.0%', 'tgt_TrainingComp'],
    ['PPE Compliance %', t.ppeCompliancePct, 'Higher is better', '0.0%', 'tgt_PPEComp'],
    ['CAPA Closure Rate %', t.capaClosureRatePct, 'Higher is better', '0.0%', 'tgt_CAPAClosure'],
    ['On-Time CAPA Closure Rate %', t.capaOnTimeRatePct, 'Higher is better', '0.0%', 'tgt_CAPAOnTime'],
    ['Overdue CAPA %', t.overdueCapaPct, 'Lower is better', '0.0%', 'tgt_OverdueCAPAPct'],
    ['Average CAPA Closure Time (Days)', t.avgClosureDays, 'Lower is better', '0.0', 'tgt_AvgClosureDays'],
    ['CAPA Effectiveness Rate %', t.capaEffectivenessPct, 'Higher is better', '0.0%', 'tgt_CAPAEffectiveness'],
    ['Repeat Incident Rate %', t.repeatIncidentRatePct, 'Lower is better', '0.0%', 'tgt_RepeatRate'],
  ];

  targetRows.forEach(([name, val, dir, fmt, definedName], idx) => {
    const r = 19 + idx;
    settingsSheet.getRow(r).height = 20;
    const cName = settingsSheet.getCell(r, 2);
    cName.value = name;
    cName.font = { name: 'Calibri', size: 10, color: { argb: TEXT_DARK } };
    cName.border = thinBorder();
    cName.alignment = { vertical: 'middle', horizontal: 'left' };

    const cVal = settingsSheet.getCell(r, 3);
    cVal.value = val;
    styleInputCell(cVal, 'right', fmt);

    const cDir = settingsSheet.getCell(r, 4);
    cDir.value = dir;
    cDir.font = { name: 'Calibri', size: 10, color: { argb: TEXT_MUTED } };
    cDir.border = thinBorder();
    cDir.alignment = { vertical: 'middle', horizontal: 'center' };

    wb.definedNames.add(`Settings!$C$${r}`, definedName);
  });

  // Dropdown lists on Settings columns F..V
  settingsSheet.mergeCells('F3:V3');
  settingsSheet.getRow(3).height = 24;
  styleSectionHeader(settingsSheet.getCell('F3'), 'VALIDATION DROPDOWN LISTS (EDITABLE)');

  const lists: { col: number; header: string; values: readonly (string | number)[]; rangeName: string }[] = [
    { col: 6, header: 'Months', values: MONTHS, rangeName: 'lst_Months' },
    { col: 7, header: 'Departments', values: depts, rangeName: 'lst_Departments' },
    { col: 8, header: 'Event Types', values: EVENT_TYPES, rangeName: 'lst_EventTypes' },
    { col: 9, header: 'Severities', values: SEVERITIES, rangeName: 'lst_Severities' },
    { col: 10, header: 'Person Types', values: PERSON_TYPES, rangeName: 'lst_PersonTypes' },
    { col: 11, header: 'Root Causes', values: rootCauses, rangeName: 'lst_RootCauses' },
    { col: 12, header: 'Inv Statuses', values: INV_STATUSES, rangeName: 'lst_InvStatuses' },
    { col: 13, header: 'CAPA Sources', values: capaSources, rangeName: 'lst_CAPASources' },
    { col: 14, header: 'Action Types', values: ACTION_TYPES, rangeName: 'lst_ActionTypes' },
    { col: 15, header: 'Priorities', values: PRIORITIES, rangeName: 'lst_Priorities' },
    { col: 16, header: 'CAPA Statuses', values: CAPA_STATUSES, rangeName: 'lst_CAPAStatuses' },
    { col: 17, header: 'Owners', values: owners, rangeName: 'lst_Owners' },
    { col: 18, header: 'Inspection Types', values: INSPECTION_TYPES, rangeName: 'lst_InspTypes' },
    { col: 19, header: 'Y/N', values: ['Y', 'N'], rangeName: 'lst_YesNo' },
    { col: 20, header: 'Yes/No/Pending', values: ['Yes', 'No', 'Pending'], rangeName: 'lst_YesNoPending' },
    { col: 21, header: 'Hours Basis', values: [200000, 1000000], rangeName: 'lst_HoursBasis' },
    { col: 22, header: 'Yes/No', values: ['Yes', 'No'], rangeName: 'lst_YesNoFull' },
  ];

  settingsSheet.getRow(4).height = 22;
  let maxListRow = 37;
  lists.forEach((lst) => {
    styleTableHeaderCell(settingsSheet.getCell(4, lst.col), lst.header);
    lst.values.forEach((v, idx) => {
      const r = 5 + idx;
      if (r > maxListRow) maxListRow = r;
      const cell = settingsSheet.getCell(r, lst.col);
      cell.value = v;
      styleInputCell(cell, typeof v === 'number' ? 'right' : 'left');
    });
    const colL = colLetter(lst.col);
    wb.definedNames.add(
      `Settings!$${colL}$5:$${colL}$${4 + Math.max(1, lst.values.length)}`,
      lst.rangeName
    );
  });

  // Customization & Editability parameters (Rows 39..43)
  settingsSheet.mergeCells('B39:D39');
  settingsSheet.getRow(39).height = 22;
  styleSectionHeader(settingsSheet.getCell('B39'), 'DASHBOARD BRANDING & FORMULA CONFIGURATION');
  const customConfigRows: [string, string | number, string][] = [
    ['Dashboard Title', dashboardTitle, 'Displayed on Cover, Dashboard & Print Headers'],
    ['LTIFR Hours Basis', ltifrBasis, 'Denominator basis used for LTIFR (1,000,000 or 200,000)'],
    ['Excel Sheet Protection', settings.excelProtectionEnabled ? 'Locked (hse2026)' : 'Unlocked (Fully Editable)', 'Charts, cards & records editable directly in Excel when unlocked'],
  ];
  customConfigRows.forEach(([lbl, val, note], idx) => {
    const r = 40 + idx;
    settingsSheet.getRow(r).height = 20;
    const cl = settingsSheet.getCell(r, 2);
    cl.value = lbl;
    cl.font = { name: 'Calibri', size: 10, bold: true, color: { argb: TEXT_DARK } };
    cl.border = thinBorder();
    const cv = settingsSheet.getCell(r, 3);
    cv.value = val;
    styleInputCell(cv, typeof val === 'number' ? 'right' : 'left', typeof val === 'number' ? '#,##0' : undefined);
    const cn = settingsSheet.getCell(r, 4);
    cn.value = note;
    cn.font = { name: 'Calibri', size: 9, italic: true, color: { argb: TEXT_MUTED } };
    cn.border = thinBorder();
  });

  // Named ranges for company parameters
  wb.definedNames.add('Settings!$C$5', 'cfg_CompanyName');
  wb.definedNames.add('Settings!$C$6', 'cfg_SiteName');
  wb.definedNames.add('Settings!$C$7', 'cfg_Year');
  wb.definedNames.add('Dashboard!$C$4', 'cfg_Month');
  wb.definedNames.add('Settings!$C$9', 'cfg_HoursBasis');
  wb.definedNames.add('Settings!$C$10', 'cfg_Currency');
  wb.definedNames.add('Settings!$C$11', 'cfg_PreparedBy');
  wb.definedNames.add('Settings!$C$12', 'cfg_ApprovedBy');
  wb.definedNames.add('Settings!$C$14', 'cfg_AsOfDate');
  wb.definedNames.add('Settings!$C$15', 'cfg_WarnPct');

  applyPrintSetup(settingsSheet, `B1:V${Math.max(42, maxListRow)}`, 0);

  // =========================================================================
  // 5. DATA_HOURS (tblHours)
  // =========================================================================
  const setupDataBanner = (sheet: ExcelJS.Worksheet, title: string, lastCol: string) => {
    sheet.mergeCells(`A1:${lastCol}1`);
    sheet.getRow(1).height = 30;
    styleBanner(sheet.getCell('A1'), title, 15);
    sheet.mergeCells(`A2:${lastCol}2`);
    sheet.getRow(2).height = 20;
    const note = sheet.getCell('A2');
    note.value =
      'Input cells are shaded light grey. Formula cells are white (do not overwrite). To clear sample data: select rows 5 downward -> Right-click -> Delete -> Table Rows.';
    note.font = { name: 'Calibri', size: 9, italic: true, color: { argb: TEXT_MUTED } };
    note.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT_GREY } };
    note.alignment = { vertical: 'middle', horizontal: 'left' };
    sheet.getRow(3).height = 8;
  };

  setupDataBanner(hoursSheet, 'DATA REGISTER: MONTHLY MAN-HOURS & HEADCOUNT', 'G');
  hoursSheet.columns = [
    { width: 12 },
    { width: 18 },
    { width: 20 },
    { width: 24 },
    { width: 18 },
    { width: 22 },
    { width: 32 },
  ];
  hoursSheet.getRow(4).height = 26;
  const hoursHeaders = [
    'Month',
    'Department',
    'Average Headcount',
    'Total Man-Hours Worked',
    'Overtime Hours',
    'Contractor Man-Hours',
    'Assigned Responsibility (Individual / Section)',
  ];
  const hoursRows = dataset.hours.map((r) => [
    r.month,
    r.department,
    r.averageHeadcount,
    r.totalManHours,
    r.overtimeHours,
    r.contractorManHours,
    r.responsibility || `${r.department} Section Lead`,
  ]);

  hoursSheet.addTable({
    name: 'tblHours',
    ref: 'A4',
    headerRow: true,
    totalsRow: false,
    style: { theme: 'TableStyleLight1', showRowStripes: false },
    columns: hoursHeaders.map((name) => ({ name, filterButton: true })),
    rows: hoursRows.length > 0 ? hoursRows : [['', '', 0, 0, 0, 0, '']],
  });

  hoursHeaders.forEach((_, idx) => styleTableHeaderCell(hoursSheet.getCell(4, idx + 1)));
  const hoursEndRow = 4 + Math.max(1, hoursRows.length);
  for (let r = 5; r <= hoursEndRow; r++) {
    hoursSheet.getRow(r).height = 19;
    styleInputCell(hoursSheet.getCell(r, 1), 'center');
    styleInputCell(hoursSheet.getCell(r, 2), 'left');
    styleInputCell(hoursSheet.getCell(r, 3), 'right', '#,##0');
    styleInputCell(hoursSheet.getCell(r, 4), 'right', '#,##0');
    styleInputCell(hoursSheet.getCell(r, 5), 'right', '#,##0');
    styleInputCell(hoursSheet.getCell(r, 6), 'right', '#,##0');
    styleInputCell(hoursSheet.getCell(r, 7), 'left');
    hoursSheet.getCell(r, 1).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_Months'] };
    hoursSheet.getCell(r, 2).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_Departments'] };
    for (let c = 3; c <= 6; c++) {
      hoursSheet.getCell(r, c).dataValidation = {
        type: 'decimal',
        operator: 'greaterThanOrEqual',
        allowBlank: true,
        formulae: [0],
      };
    }
  }
  applyPrintSetup(hoursSheet, `A1:G${hoursEndRow}`, 0);

  // =========================================================================
  // 6. DATA_INCIDENTS (tblIncidents)
  // =========================================================================
  setupDataBanner(incSheet, 'DATA REGISTER: INCIDENT & NEAR-MISS LOG', 'Q');
  incSheet.columns = [
    { width: 15 }, // ID
    { width: 13 }, // Date
    { width: 10 }, // Month (F)
    { width: 15 }, // Dept
    { width: 22 }, // Location
    { width: 24 }, // Event Type
    { width: 11 }, // Severity
    { width: 13 }, // Person Type
    { width: 11 }, // Lost Days
    { width: 14 }, // Restricted Days
    { width: 13 }, // Recordable? (F)
    { width: 9 },  // LTI? (F)
    { width: 10 }, // DART? (F)
    { width: 26 }, // Root Cause
    { width: 18 }, // Inv Status
    { width: 15 }, // Linked CAPA
    { width: 32 }, // Assigned Responsibility
  ];
  incSheet.getRow(4).height = 28;
  const incHeaders = [
    'Incident ID',
    'Date',
    'Month',
    'Department',
    'Location',
    'Event Type',
    'Severity',
    'Person Type',
    'Lost Days',
    'Restricted Days',
    'Recordable?',
    'LTI?',
    'DART?',
    'Root Cause Category',
    'Investigation Status',
    'Linked CAPA ID',
    'Assigned Responsibility (Individual / Section)',
  ];
  const incRows = dataset.incidents.map((r) => [
    r.id,
    parseIsoDate(r.date),
    '',
    r.department,
    r.location,
    r.eventType,
    r.severity,
    r.personType,
    r.lostDays,
    r.restrictedDays,
    '',
    '',
    '',
    r.rootCauseCategory,
    r.investigationStatus,
    r.linkedCapaId,
    r.responsibility || `${r.department} Section Lead`,
  ]);

  incSheet.addTable({
    name: 'tblIncidents',
    ref: 'A4',
    headerRow: true,
    totalsRow: false,
    style: { theme: 'TableStyleLight1', showRowStripes: false },
    columns: incHeaders.map((name) => ({ name, filterButton: true })),
    rows:
      incRows.length > 0
        ? incRows
        : [['', '', '', '', '', '', '', '', 0, 0, '', '', '', '', '', '', '']],
  });

  incHeaders.forEach((_, idx) => styleTableHeaderCell(incSheet.getCell(4, idx + 1)));
  const incEndRow = 4 + Math.max(1, incRows.length);
  for (let r = 5; r <= incEndRow; r++) {
    incSheet.getRow(r).height = 20;
    styleInputCell(incSheet.getCell(r, 1), 'left');
    styleInputCell(incSheet.getCell(r, 2), 'center', 'yyyy-mm-dd');
    // Month formula
    const cMonth = incSheet.getCell(r, 3);
    cMonth.value = { formula: `IF([@Date]="","",INDEX(lst_Months,MONTH([@Date])))` };
    styleFormulaCell(cMonth, 'center');

    styleInputCell(incSheet.getCell(r, 4), 'left');
    styleInputCell(incSheet.getCell(r, 5), 'left');
    styleInputCell(incSheet.getCell(r, 6), 'left');
    styleInputCell(incSheet.getCell(r, 7), 'center');
    styleInputCell(incSheet.getCell(r, 8), 'center');
    styleInputCell(incSheet.getCell(r, 9), 'right', '0');
    styleInputCell(incSheet.getCell(r, 10), 'right', '0');

    // Recordable?, LTI?, DART? formulas
    const cRec = incSheet.getCell(r, 11);
    cRec.value = {
      formula: `IF([@[Event Type]]="","",IF(OR([@[Event Type]]="Fatality",[@[Event Type]]="Lost Time Injury",[@[Event Type]]="Restricted Work Case",[@[Event Type]]="Medical Treatment Case"),"Yes","No"))`,
    };
    styleFormulaCell(cRec, 'center');

    const cLti = incSheet.getCell(r, 12);
    cLti.value = {
      formula: `IF([@[Event Type]]="","",IF(OR([@[Event Type]]="Fatality",[@[Event Type]]="Lost Time Injury"),"Yes","No"))`,
    };
    styleFormulaCell(cLti, 'center');

    const cDart = incSheet.getCell(r, 13);
    cDart.value = {
      formula: `IF([@[Event Type]]="","",IF(OR([@[Event Type]]="Fatality",[@[Event Type]]="Lost Time Injury",[@[Event Type]]="Restricted Work Case"),"Yes","No"))`,
    };
    styleFormulaCell(cDart, 'center');

    styleInputCell(incSheet.getCell(r, 14), 'left');
    styleInputCell(incSheet.getCell(r, 15), 'center');
    styleInputCell(incSheet.getCell(r, 16), 'center');
    styleInputCell(incSheet.getCell(r, 17), 'left');

    // Validations
    incSheet.getCell(r, 2).dataValidation = {
      type: 'date',
      operator: 'greaterThanOrEqual',
      allowBlank: true,
      formulae: [new Date(Date.UTC(2020, 0, 1))],
    };
    incSheet.getCell(r, 4).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_Departments'] };
    incSheet.getCell(r, 6).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_EventTypes'] };
    incSheet.getCell(r, 7).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_Severities'] };
    incSheet.getCell(r, 8).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_PersonTypes'] };
    incSheet.getCell(r, 9).dataValidation = { type: 'whole', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [0] };
    incSheet.getCell(r, 10).dataValidation = { type: 'whole', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [0] };
    incSheet.getCell(r, 14).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_RootCauses'] };
    incSheet.getCell(r, 15).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_InvStatuses'] };
  }
  applyPrintSetup(incSheet, `A1:Q${incEndRow}`, 0);

  // =========================================================================
  // 7. DATA_CAPA (tblCAPA)
  // =========================================================================
  setupDataBanner(capaSheet, 'DATA REGISTER: CORRECTIVE & PREVENTIVE ACTION (CAPA) LOG', 'T');
  capaSheet.columns = [
    { width: 15 }, // CAPA ID
    { width: 18 }, // Source
    { width: 15 }, // Source Ref
    { width: 14 }, // Dept
    { width: 13 }, // Action Type
    { width: 42 }, // Description
    { width: 11 }, // Priority
    { width: 13 }, // Owner
    { width: 13 }, // Date Raised
    { width: 13 }, // Target Date
    { width: 15 }, // Actual Closure
    { width: 20 }, // Status (F)
    { width: 11 }, // Days Open (F)
    { width: 13 }, // Days Overdue (F)
    { width: 14 }, // Closed On Time (F)
    { width: 18 }, // Eff Verified
    { width: 18 }, // Eff Ver Date
    { width: 12 }, // Recurrence?
    { width: 13 }, // Overdue Rank (F)
    { width: 30 }, // Assigned Section / Responsibility
  ];
  capaSheet.getRow(4).height = 28;
  const capaHeaders = [
    'CAPA ID',
    'Source',
    'Source Reference',
    'Department',
    'Action Type',
    'Description',
    'Priority',
    'Owner',
    'Date Raised',
    'Target Date',
    'Actual Closure Date',
    'Status',
    'Days Open',
    'Days Overdue',
    'Closed On Time?',
    'Effectiveness Verified',
    'Effectiveness Verification Date',
    'Recurrence?',
    'Overdue Rank',
    'Assigned Section / Responsibility',
  ];
  const capaRows = dataset.capas.map((r) => [
    r.id,
    r.source,
    r.sourceReference,
    r.department,
    r.actionType,
    r.description,
    r.priority,
    r.owner,
    parseIsoDate(r.dateRaised),
    parseIsoDate(r.targetDate),
    parseIsoDate(r.actualClosureDate),
    '',
    '',
    '',
    '',
    r.effectivenessVerified,
    parseIsoDate(r.effectivenessVerificationDate),
    r.recurrence,
    '',
    r.responsibility || `${r.owner} (${r.department} Section)`,
  ]);

  capaSheet.addTable({
    name: 'tblCAPA',
    ref: 'A4',
    headerRow: true,
    totalsRow: false,
    style: { theme: 'TableStyleLight1', showRowStripes: false },
    columns: capaHeaders.map((name) => ({ name, filterButton: true })),
    rows:
      capaRows.length > 0
        ? capaRows
        : [['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']],
  });

  capaHeaders.forEach((_, idx) => styleTableHeaderCell(capaSheet.getCell(4, idx + 1)));
  const capaEndRow = 4 + Math.max(1, capaRows.length);
  for (let r = 5; r <= capaEndRow; r++) {
    capaSheet.getRow(r).height = 26;
    styleInputCell(capaSheet.getCell(r, 1), 'left');
    styleInputCell(capaSheet.getCell(r, 2), 'left');
    styleInputCell(capaSheet.getCell(r, 3), 'left');
    styleInputCell(capaSheet.getCell(r, 4), 'left');
    styleInputCell(capaSheet.getCell(r, 5), 'center');
    styleInputCell(capaSheet.getCell(r, 6), 'left');
    styleInputCell(capaSheet.getCell(r, 7), 'center');
    styleInputCell(capaSheet.getCell(r, 8), 'left');
    styleInputCell(capaSheet.getCell(r, 9), 'center', 'yyyy-mm-dd');
    styleInputCell(capaSheet.getCell(r, 10), 'center', 'yyyy-mm-dd');
    styleInputCell(capaSheet.getCell(r, 11), 'center', 'yyyy-mm-dd');

    // Status (L)
    const cStatus = capaSheet.getCell(r, 12);
    cStatus.value = {
      formula: `IF([@[CAPA ID]]="","",IF(AND([@[Actual Closure Date]]<>"",[@[Actual Closure Date]]<=cfg_AsOfDate),"Closed",IF([@[Target Date]]<cfg_AsOfDate,"Overdue",IF([@[Effectiveness Verified]]="Pending","Pending Verification",IF((cfg_AsOfDate-[@[Date Raised]])>7,"In Progress","Open")))))`,
    };
    styleFormulaCell(cStatus, 'center', undefined, true);

    // Days Open (M)
    const cDaysOpen = capaSheet.getCell(r, 13);
    cDaysOpen.value = {
      formula: `IF([@[Date Raised]]="","",MAX(0,IF(AND([@[Actual Closure Date]]<>"",[@[Actual Closure Date]]<=cfg_AsOfDate),[@[Actual Closure Date]],cfg_AsOfDate)-[@[Date Raised]]))`,
    };
    styleFormulaCell(cDaysOpen, 'right', '0');

    // Days Overdue (N)
    const cOverdue = capaSheet.getCell(r, 14);
    cOverdue.value = {
      formula: `IF([@[Target Date]]="","",IF(AND([@[Actual Closure Date]]<>"",[@[Actual Closure Date]]<=cfg_AsOfDate),0,MAX(0,cfg_AsOfDate-[@[Target Date]])))`,
    };
    styleFormulaCell(cOverdue, 'right', '0');

    // Closed On Time? (O)
    const cOnTime = capaSheet.getCell(r, 15);
    cOnTime.value = {
      formula: `IF([@[CAPA ID]]="","",IF([@[Actual Closure Date]]="","-",IF([@[Actual Closure Date]]<=[@[Target Date]],"Yes","No")))`,
    };
    styleFormulaCell(cOnTime, 'center');

    styleInputCell(capaSheet.getCell(r, 16), 'center');
    styleInputCell(capaSheet.getCell(r, 17), 'center', 'yyyy-mm-dd');
    styleInputCell(capaSheet.getCell(r, 18), 'center');

    // Overdue Rank (S) - unique deterministic integer rank for auto-sorting Watchlist
    const cRank = capaSheet.getCell(r, 19);
    cRank.value = {
      formula: `IF([@[CAPA ID]]="","",IF([@[Days Overdue]]>0,COUNTIFS(tblCAPA[Days Overdue],">"&[@[Days Overdue]])+COUNTIFS($N$5:N${r},[@[Days Overdue]]),""))`,
    };
    styleFormulaCell(cRank, 'center', '0');

    // Assigned Section / Responsibility (T)
    styleInputCell(capaSheet.getCell(r, 20), 'left');

    // Data validations
    capaSheet.getCell(r, 2).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_CAPASources'] };
    capaSheet.getCell(r, 4).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_Departments'] };
    capaSheet.getCell(r, 5).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_ActionTypes'] };
    capaSheet.getCell(r, 7).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_Priorities'] };
    capaSheet.getCell(r, 8).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_Owners'] };
    capaSheet.getCell(r, 9).dataValidation = { type: 'date', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [new Date(Date.UTC(2020, 0, 1))] };
    capaSheet.getCell(r, 10).dataValidation = { type: 'date', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [new Date(Date.UTC(2020, 0, 1))] };
    capaSheet.getCell(r, 11).dataValidation = { type: 'date', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [new Date(Date.UTC(2020, 0, 1))] };
    capaSheet.getCell(r, 16).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_YesNoPending'] };
    capaSheet.getCell(r, 18).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_YesNoFull'] };
  }

  // Conditional Formatting on Data_CAPA
  capaSheet.addConditionalFormatting({
    ref: `N5:N${capaEndRow}`,
    rules: [
      {
        type: 'expression',
        priority: 1,
        formulae: [`AND($A5<>"",$N5>0)`],
        style: { font: { name: 'Calibri', bold: true, color: { argb: STATUS_RED_BG } } },
      },
    ],
  });
  capaSheet.addConditionalFormatting({
    ref: `A5:T${capaEndRow}`,
    rules: [
      {
        type: 'expression',
        priority: 2,
        formulae: [`AND($A5<>"",$J5<cfg_AsOfDate,$J5<>"",$L5<>"Closed")`],
        style: {
          fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: OVERDUE_ROW_BG } },
        },
      },
    ],
  });
  applyPrintSetup(capaSheet, `A1:T${capaEndRow}`, 0);

  // =========================================================================
  // 8. DATA_INSPECTIONS (tblInspections)
  // =========================================================================
  setupDataBanner(inspSheet, 'DATA REGISTER: INSPECTIONS, AUDITS & SAFETY OBSERVATIONS', 'L');
  inspSheet.columns = [
    { width: 13 }, // Date
    { width: 10 }, // Month (F)
    { width: 15 }, // Dept
    { width: 24 }, // Type
    { width: 10 }, // Planned
    { width: 12 }, // Completed
    { width: 15 }, // Findings Raised
    { width: 15 }, // Findings Closed
    { width: 22 }, // PPE Compliant Obs
    { width: 18 }, // Total Obs
    { width: 12 }, // Risk Level
    { width: 32 }, // Assigned Responsibility
  ];
  inspSheet.getRow(4).height = 28;
  const inspHeaders = [
    'Date',
    'Month',
    'Department',
    'Type',
    'Planned',
    'Completed',
    'Findings Raised',
    'Findings Closed',
    'PPE Compliant Observations',
    'Total Observations',
    'Risk Level',
    'Assigned Responsibility (Individual / Section)',
  ];
  const inspRows = dataset.inspections.map((r) => [
    parseIsoDate(r.date),
    '',
    r.department,
    r.type,
    r.planned,
    r.completed,
    r.findingsRaised,
    r.findingsClosed,
    r.ppeCompliantObservations,
    r.totalObservations,
    r.riskLevel,
    r.responsibility || `${r.department} Section Lead`,
  ]);

  inspSheet.addTable({
    name: 'tblInspections',
    ref: 'A4',
    headerRow: true,
    totalsRow: false,
    style: { theme: 'TableStyleLight1', showRowStripes: false },
    columns: inspHeaders.map((name) => ({ name, filterButton: true })),
    rows:
      inspRows.length > 0
        ? inspRows
        : [['', '', '', '', '', '', 0, 0, 0, 0, '', '']],
  });

  inspHeaders.forEach((_, idx) => styleTableHeaderCell(inspSheet.getCell(4, idx + 1)));
  const inspEndRow = 4 + Math.max(1, inspRows.length);
  for (let r = 5; r <= inspEndRow; r++) {
    inspSheet.getRow(r).height = 19;
    styleInputCell(inspSheet.getCell(r, 1), 'center', 'yyyy-mm-dd');
    const cMonth = inspSheet.getCell(r, 2);
    cMonth.value = { formula: `IF([@Date]="","",INDEX(lst_Months,MONTH([@Date])))` };
    styleFormulaCell(cMonth, 'center');
    styleInputCell(inspSheet.getCell(r, 3), 'left');
    styleInputCell(inspSheet.getCell(r, 4), 'left');
    styleInputCell(inspSheet.getCell(r, 5), 'center');
    styleInputCell(inspSheet.getCell(r, 6), 'center');
    styleInputCell(inspSheet.getCell(r, 7), 'right', '0');
    styleInputCell(inspSheet.getCell(r, 8), 'right', '0');
    styleInputCell(inspSheet.getCell(r, 9), 'right', '0');
    styleInputCell(inspSheet.getCell(r, 10), 'right', '0');
    styleInputCell(inspSheet.getCell(r, 11), 'center');
    styleInputCell(inspSheet.getCell(r, 12), 'left');

    inspSheet.getCell(r, 1).dataValidation = { type: 'date', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [new Date(Date.UTC(2020, 0, 1))] };
    inspSheet.getCell(r, 3).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_Departments'] };
    inspSheet.getCell(r, 4).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_InspTypes'] };
    inspSheet.getCell(r, 5).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_YesNo'] };
    inspSheet.getCell(r, 6).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_YesNo'] };
    for (let c = 7; c <= 10; c++) {
      inspSheet.getCell(r, c).dataValidation = { type: 'whole', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [0] };
    }
    inspSheet.getCell(r, 11).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_Severities'] };
  }
  applyPrintSetup(inspSheet, `A1:L${inspEndRow}`, 0);

  // =========================================================================
  // 9. DATA_TRAINING (tblTraining)
  // =========================================================================
  setupDataBanner(trainSheet, 'DATA REGISTER: HSE TRAINING PLANNED VS COMPLETED', 'G');
  trainSheet.columns = [
    { width: 12 },
    { width: 18 },
    { width: 18 },
    { width: 20 },
    { width: 20 },
    { width: 18 },
    { width: 32 },
  ];
  trainSheet.getRow(4).height = 26;
  const trainHeaders = [
    'Month',
    'Department',
    'Trainings Planned',
    'Trainings Completed',
    'Employees Required',
    'Employees Trained',
    'Assigned Responsibility (Individual / Section)',
  ];
  const trainRows = dataset.training.map((r) => [
    r.month,
    r.department,
    r.trainingsPlanned,
    r.trainingsCompleted,
    r.employeesRequired,
    r.employeesTrained,
    r.responsibility || `${r.department} Section Lead`,
  ]);

  trainSheet.addTable({
    name: 'tblTraining',
    ref: 'A4',
    headerRow: true,
    totalsRow: false,
    style: { theme: 'TableStyleLight1', showRowStripes: false },
    columns: trainHeaders.map((name) => ({ name, filterButton: true })),
    rows: trainRows.length > 0 ? trainRows : [['', '', 0, 0, 0, 0, '']],
  });

  trainHeaders.forEach((_, idx) => styleTableHeaderCell(trainSheet.getCell(4, idx + 1)));
  const trainEndRow = 4 + Math.max(1, trainRows.length);
  for (let r = 5; r <= trainEndRow; r++) {
    trainSheet.getRow(r).height = 19;
    styleInputCell(trainSheet.getCell(r, 1), 'center');
    styleInputCell(trainSheet.getCell(r, 2), 'left');
    styleInputCell(trainSheet.getCell(r, 3), 'right', '0');
    styleInputCell(trainSheet.getCell(r, 4), 'right', '0');
    styleInputCell(trainSheet.getCell(r, 5), 'right', '0');
    styleInputCell(trainSheet.getCell(r, 6), 'right', '0');
    styleInputCell(trainSheet.getCell(r, 7), 'left');
    trainSheet.getCell(r, 1).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_Months'] };
    trainSheet.getCell(r, 2).dataValidation = { type: 'list', allowBlank: true, formulae: ['=lst_Departments'] };
    for (let c = 3; c <= 6; c++) {
      trainSheet.getCell(r, c).dataValidation = { type: 'whole', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [0] };
    }
  }
  applyPrintSetup(trainSheet, `A1:G${trainEndRow}`, 0);

  // =========================================================================
  // 4. KPI_SUMMARY (Monthly Table + YTD + Status + Sparklines + Chart Helper Tables)
  // =========================================================================
  kpiSummarySheet.columns = [
    { width: 9 },  // A: KPI ID
    { width: 10 }, // B: Category
    { width: 34 }, // C: KPI Name
    { width: 13 }, // D: Unit
    { width: 11 }, // E: Target
    { width: 13 }, // F: Actual
    { width: 13 }, // G: YTD
    { width: 11 }, // H: Variance
    { width: 13 }, // I: Status
    { width: 15 }, // J: Direction
    { width: 14 }, // K: Sparkline
    ...MONTHS.map(() => ({ width: 10 })), // L..W: Jan..Dec
  ];

  kpiSummarySheet.mergeCells('A1:W1');
  kpiSummarySheet.getRow(1).height = 32;
  styleBanner(kpiSummarySheet.getCell('A1'), 'HSE & CAPA KPI SUMMARY - MONTHLY & YTD PERFORMANCE', 16);

  kpiSummarySheet.mergeCells('A2:W2');
  kpiSummarySheet.getRow(2).height = 20;
  kpiSummarySheet.getCell('A2').value = {
    formula: `="Company: "&cfg_CompanyName&"  |  Site: "&cfg_SiteName&"  |  Year: "&cfg_Year&"  |  Selected Month: "&Dashboard!$C$4&"  |  Basis: "&TEXT(cfg_HoursBasis,"#,##0")&" hrs"`,
  };
  kpiSummarySheet.getCell('A2').font = { name: 'Calibri', size: 10, bold: true, color: { argb: NAVY } };
  kpiSummarySheet.getCell('A2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT_GREY } };
  kpiSummarySheet.getCell('A2').alignment = { vertical: 'middle', horizontal: 'left' };

  kpiSummarySheet.mergeCells('A4:W4');
  kpiSummarySheet.getRow(4).height = 22;
  styleSectionHeader(kpiSummarySheet.getCell('A4'), 'CORE HSE & CAPA PERFORMANCE INDICATORS');

  const kpiHeaders = [
    'KPI ID',
    'Category',
    'KPI Name',
    'Unit',
    'Target',
    'Actual (Month)',
    'YTD',
    'Variance',
    'Status',
    'Direction',
    '12-Mo Trend',
    ...MONTHS,
  ];
  kpiSummarySheet.getRow(5).height = 26;
  kpiHeaders.forEach((h, i) => styleTableHeaderCell(kpiSummarySheet.getCell(5, i + 1), h));

  // Row mapping for KPI_Summary rows 6..36
  // 6: Man-Hours Worked
  // 7: Safe Man-Hours Since Last LTI
  // 8: Fatalities
  // 9: LTI Count
  // 10: LTIFR
  // 11: TRIR
  // 12: DART Rate
  // 13: Severity Rate
  // 14: Days Since Last LTI
  // 15: First Aid Cases
  // 16: Medical Treatment Cases
  // 17: Restricted Work Cases
  // 18: Property Damage & Env Incidents
  // 19: Near Miss Reports
  // 20: Near Miss to Recordable Ratio
  // 21: Safety Obs / 100 Emp
  // 22: Inspection Completion %
  // 23: Inspection Findings Closure %
  // 24: Training Compliance %
  // 25: PPE Compliance %
  // 26: Total CAPAs Raised (Cum)
  // 27: Open (Active) CAPAs
  // 28: Closed CAPAs
  // 29: Overdue CAPAs
  // 30: CAPA Closure Rate %
  // 31: On-Time CAPA Closure Rate %
  // 32: Overdue CAPA %
  // 33: Average Closure Time (Days)
  // 34: Average Overdue Days
  // 35: CAPA Effectiveness Rate %
  // 36: Repeat Incident Rate %

  // Helper rows 38..40 (hidden or clearly labeled internal rate denominators on KPI_Summary so formulas are super clean & fast)
  // Actually let's put Recordable Count (row 77), DART Count (row 78), Lost Days (row 79), Avg Headcount (row 80), etc. in the helper section below!

  const helperBase = customKpis.length > 0 ? 39 + customKpis.length + 1 : 39;
  const rHelperBanner = helperBase;
  const rDeptIncHdr = rHelperBanner + 2;
  const rDeptIncStart = rDeptIncHdr + 1;
  const rSevHdr = rDeptIncStart + depts.length + 1;
  const rSevStart = rSevHdr + 1;
  const rRiskHdr = rSevStart + SEVERITIES.length + 1;
  const rRiskStart = rRiskHdr + 1;
  const rTrirTgt = rRiskStart + SEVERITIES.length + 1;
  const rLtifrTgt = rTrirTgt + 1;
  const rMonthlyRec = rTrirTgt + 2;
  const rMonthlyCapaRaised = rTrirTgt + 3;
  const rMonthlyCapaClosed = rTrirTgt + 4;
  const rAgingHdr = rTrirTgt + 6;
  const rAgingStart = rAgingHdr + 1;
  const rPriHdr = rAgingStart + 4;
  const rPriStart = rPriHdr + 1;
  const rDenomLostDays = rPriStart + PRIORITIES.length + 2;
  const rDenomHeadcount = rDenomLostDays + 1;
  const rDenomSafetyObs = rDenomLostDays + 2;
  const rDenomInspPlan = rDenomLostDays + 3;
  const rDenomInspComp = rDenomLostDays + 4;
  const rDenomFindingsRaised = rDenomLostDays + 5;
  const rDenomFindingsClosed = rDenomLostDays + 6;
  const rDenomEmpReq = rDenomLostDays + 7;
  const rDenomEmpTrained = rDenomLostDays + 8;
  const rDenomPpeTotal = rDenomLostDays + 9;
  const rDenomPpeOk = rDenomLostDays + 10;
  const rDenomOvertime = rDenomLostDays + 11;
  const rDenomContractor = rDenomLostDays + 12;
  const rSrcHdr = rDenomContractor + 2;
  const rSrcStart = rSrcHdr + 1;
  const rCapaDeptHdr = rSrcStart + capaSources.length + 1;
  const rCapaDeptStart = rCapaDeptHdr + 1;

  const helperRowMap: ExcelHelperRowMap = {
    lostDays: rDenomLostDays,
    headcount: rDenomHeadcount,
    safetyObs: rDenomSafetyObs,
    findingsRaised: rDenomFindingsRaised,
    findingsClosed: rDenomFindingsClosed,
    overtimeHours: rDenomOvertime,
    contractorHours: rDenomContractor,
  };

  interface KpiRowSpec {
    row: number;
    id: string;
    cat: 'Lagging' | 'Leading' | 'CAPA' | 'Custom';
    name: string;
    unit: string;
    numFmt: string;
    targetFormula: string;
    dir: 'Lower is better' | 'Higher is better' | 'Informational';
    monthFormula: (mCol: string, mIdx1: number) => string;
    ytdFormula: string;
  }

  const selIdxExpr = 'MATCH(Dashboard!$C$4,$L$5:$W$5,0)';
  const mEndExpr = (mCol: string) =>
    `EOMONTH(DATE(cfg_Year,MATCH(${mCol}$5,lst_Months,0),1),0)`;
  const mStartExpr = (mCol: string) =>
    `DATE(cfg_Year,MATCH(${mCol}$5,lst_Months,0),1)`;

  const coreKpiRows: KpiRowSpec[] = [
    {
      row: 6,
      id: 'KPI-01',
      cat: 'Lagging',
      name: 'Total Man-Hours Worked',
      unit: 'Hours',
      numFmt: '#,##0',
      targetFormula: '"-"',
      dir: 'Informational',
      monthFormula: (mc) => `SUMIFS(tblHours[Total Man-Hours Worked],tblHours[Month],${mc}$5)`,
      ytdFormula: `SUM(L6:INDEX(L6:W6,1,${selIdxExpr}))`,
    },
    {
      row: 7,
      id: 'KPI-02',
      cat: 'Lagging',
      name: 'Safe Man-Hours Since Last LTI',
      unit: 'Hours',
      numFmt: '#,##0',
      targetFormula: '"-"',
      dir: 'Higher is better',
      monthFormula: (mc, mIdx) => {
        const me = mEndExpr(mc);
        const lastLti = `AGGREGATE(14,6,tblIncidents[Date]/((tblIncidents[LTI?]="Yes")*(tblIncidents[Date]<=${me})),1)`;
        return `IFERROR(SUMPRODUCT((COLUMN($L$6:$W$6)-11>MONTH(${lastLti}))*(COLUMN($L$6:$W$6)-11<=${mIdx})*$L$6:$W$6)+INDEX($L$6:$W$6,1,MONTH(${lastLti}))*((DAY(EOMONTH(${lastLti},0))-DAY(${lastLti}))/DAY(EOMONTH(${lastLti},0))),SUM($L$6:${mc}6))`;
      },
      ytdFormula: `INDEX(L7:W7,1,${selIdxExpr})`,
    },
    {
      row: 8,
      id: 'KPI-03',
      cat: 'Lagging',
      name: 'Fatalities',
      unit: 'Count',
      numFmt: '0',
      targetFormula: 'tgt_Fatalities',
      dir: 'Lower is better',
      monthFormula: (mc) => `COUNTIFS(tblIncidents[Month],${mc}$5,tblIncidents[Event Type],"Fatality")`,
      ytdFormula: `SUM(L8:INDEX(L8:W8,1,${selIdxExpr}))`,
    },
    {
      row: 9,
      id: 'KPI-04',
      cat: 'Lagging',
      name: 'Lost Time Injuries (LTI)',
      unit: 'Count',
      numFmt: '0',
      targetFormula: 'tgt_LTI',
      dir: 'Lower is better',
      monthFormula: (mc) => `COUNTIFS(tblIncidents[Month],${mc}$5,tblIncidents[LTI?],"Yes")`,
      ytdFormula: `SUM(L9:INDEX(L9:W9,1,${selIdxExpr}))`,
    },
    {
      row: 10,
      id: 'KPI-05',
      cat: 'Lagging',
      name: `LTIFR (per ${ltifrBasis === 200000 ? '200k' : '1M'} hrs)`,
      unit: ltifrBasis === 200000 ? 'Rate / 200k' : 'Rate / 1M',
      numFmt: '0.00',
      targetFormula: 'tgt_LTIFR',
      dir: 'Lower is better',
      monthFormula: (mc) => `IFERROR((${mc}9*${ltifrBasis})/${mc}6,0)`,
      ytdFormula: `IFERROR((G9*${ltifrBasis})/G6,0)`,
    },
    {
      row: 11,
      id: 'KPI-06',
      cat: 'Lagging',
      name: 'TRIR (Total Recordable Rate)',
      unit: 'Rate / Basis',
      numFmt: '0.00',
      targetFormula: 'tgt_TRIR',
      dir: 'Lower is better',
      monthFormula: (mc) => `IFERROR((COUNTIFS(tblIncidents[Month],${mc}$5,tblIncidents[Recordable?],"Yes")*cfg_HoursBasis)/${mc}6,0)`,
      ytdFormula: `IFERROR(((G8+G9+G16+G17)*cfg_HoursBasis)/G6,0)`,
    },
    {
      row: 12,
      id: 'KPI-07',
      cat: 'Lagging',
      name: 'DART Rate',
      unit: 'Rate / Basis',
      numFmt: '0.00',
      targetFormula: 'tgt_DARTRate',
      dir: 'Lower is better',
      monthFormula: (mc) => `IFERROR((COUNTIFS(tblIncidents[Month],${mc}$5,tblIncidents[DART?],"Yes")*cfg_HoursBasis)/${mc}6,0)`,
      ytdFormula: `IFERROR(((G9+G17)*cfg_HoursBasis)/G6,0)`,
    },
    {
      row: 13,
      id: 'KPI-08',
      cat: 'Lagging',
      name: 'Severity Rate',
      unit: 'Days / Basis',
      numFmt: '0.0',
      targetFormula: 'tgt_SeverityRate',
      dir: 'Lower is better',
      monthFormula: (mc) => `IFERROR((SUMIFS(tblIncidents[Lost Days],tblIncidents[Month],${mc}$5)*cfg_HoursBasis)/${mc}6,0)`,
      ytdFormula: `IFERROR((SUM(L${rDenomLostDays}:INDEX(L${rDenomLostDays}:W${rDenomLostDays},1,${selIdxExpr}))*cfg_HoursBasis)/G6,0)`,
    },
    {
      row: 14,
      id: 'KPI-09',
      cat: 'Lagging',
      name: 'Days Since Last LTI',
      unit: 'Days',
      numFmt: '#,##0',
      targetFormula: 'tgt_DaysSinceLTI',
      dir: 'Higher is better',
      monthFormula: (mc) => {
        const me = mEndExpr(mc);
        return `MAX(0,IFERROR(${me}-AGGREGATE(14,6,tblIncidents[Date]/((tblIncidents[LTI?]="Yes")*(tblIncidents[Date]<=${me})),1),${me}-DATE(cfg_Year,1,1)))`;
      },
      ytdFormula: `INDEX(L14:W14,1,${selIdxExpr})`,
    },
    {
      row: 15,
      id: 'KPI-10',
      cat: 'Lagging',
      name: 'First Aid Cases (FAC)',
      unit: 'Count',
      numFmt: '0',
      targetFormula: '"-"',
      dir: 'Informational',
      monthFormula: (mc) => `COUNTIFS(tblIncidents[Month],${mc}$5,tblIncidents[Event Type],"First Aid Case")`,
      ytdFormula: `SUM(L15:INDEX(L15:W15,1,${selIdxExpr}))`,
    },
    {
      row: 16,
      id: 'KPI-11',
      cat: 'Lagging',
      name: 'Medical Treatment Cases (MTC)',
      unit: 'Count',
      numFmt: '0',
      targetFormula: '"-"',
      dir: 'Informational',
      monthFormula: (mc) => `COUNTIFS(tblIncidents[Month],${mc}$5,tblIncidents[Event Type],"Medical Treatment Case")`,
      ytdFormula: `SUM(L16:INDEX(L16:W16,1,${selIdxExpr}))`,
    },
    {
      row: 17,
      id: 'KPI-12',
      cat: 'Lagging',
      name: 'Restricted Work Cases (RWC)',
      unit: 'Count',
      numFmt: '0',
      targetFormula: '"-"',
      dir: 'Informational',
      monthFormula: (mc) => `COUNTIFS(tblIncidents[Month],${mc}$5,tblIncidents[Event Type],"Restricted Work Case")`,
      ytdFormula: `SUM(L17:INDEX(L17:W17,1,${selIdxExpr}))`,
    },
    {
      row: 18,
      id: 'KPI-13',
      cat: 'Lagging',
      name: 'Property Damage & Env Incidents',
      unit: 'Count',
      numFmt: '0',
      targetFormula: '"-"',
      dir: 'Informational',
      monthFormula: (mc) =>
        `COUNTIFS(tblIncidents[Month],${mc}$5,tblIncidents[Event Type],"Property Damage")+COUNTIFS(tblIncidents[Month],${mc}$5,tblIncidents[Event Type],"Environmental Spill")+COUNTIFS(tblIncidents[Month],${mc}$5,tblIncidents[Event Type],"Fire")`,
      ytdFormula: `SUM(L18:INDEX(L18:W18,1,${selIdxExpr}))`,
    },
    {
      row: 19,
      id: 'KPI-14',
      cat: 'Leading',
      name: 'Near Miss Reports',
      unit: 'Count',
      numFmt: '0',
      targetFormula: '"-"',
      dir: 'Informational',
      monthFormula: (mc) => `COUNTIFS(tblIncidents[Month],${mc}$5,tblIncidents[Event Type],"Near Miss")`,
      ytdFormula: `SUM(L19:INDEX(L19:W19,1,${selIdxExpr}))`,
    },
    {
      row: 20,
      id: 'KPI-15',
      cat: 'Leading',
      name: 'Near Miss to Recordable Ratio',
      unit: 'Ratio',
      numFmt: '0.0',
      targetFormula: 'tgt_NearMissRatio',
      dir: 'Higher is better',
      monthFormula: (mc) =>
        `IF((${mc}9+${mc}16+${mc}17)=0,${mc}19,${mc}19/(${mc}9+${mc}16+${mc}17))`,
      ytdFormula: `IF((G9+G16+G17)=0,G19,G19/(G9+G16+G17))`,
    },
    {
      row: 21,
      id: 'KPI-16',
      cat: 'Leading',
      name: 'Safety Observations / 100 Emp',
      unit: 'Obs / 100',
      numFmt: '0.0',
      targetFormula: 'tgt_ObsPer100',
      dir: 'Higher is better',
      monthFormula: (mc) =>
        `IFERROR((SUMIFS(tblInspections[Total Observations],tblInspections[Month],${mc}$5,tblInspections[Type],"Safety Observation")*100)/SUMIFS(tblHours[Average Headcount],tblHours[Month],${mc}$5),0)`,
      ytdFormula: `IFERROR((SUM(L${rDenomSafetyObs}:INDEX(L${rDenomSafetyObs}:W${rDenomSafetyObs},1,${selIdxExpr}))*100)/AVERAGE(L${rDenomHeadcount}:INDEX(L${rDenomHeadcount}:W${rDenomHeadcount},1,${selIdxExpr})),0)`,
    },
    {
      row: 22,
      id: 'KPI-17',
      cat: 'Leading',
      name: 'Inspection Completion %',
      unit: '%',
      numFmt: '0.0%',
      targetFormula: 'tgt_InspCompletion',
      dir: 'Higher is better',
      monthFormula: (mc) =>
        `IFERROR(COUNTIFS(tblInspections[Month],${mc}$5,tblInspections[Planned],"Y",tblInspections[Completed],"Y")/COUNTIFS(tblInspections[Month],${mc}$5,tblInspections[Planned],"Y"),1)`,
      ytdFormula: `IFERROR(SUM(L${rDenomInspComp}:INDEX(L${rDenomInspComp}:W${rDenomInspComp},1,${selIdxExpr}))/SUM(L${rDenomInspPlan}:INDEX(L${rDenomInspPlan}:W${rDenomInspPlan},1,${selIdxExpr})),1)`,
    },
    {
      row: 23,
      id: 'KPI-18',
      cat: 'Leading',
      name: 'Inspection Findings Closure %',
      unit: '%',
      numFmt: '0.0%',
      targetFormula: 'tgt_FindingsClosure',
      dir: 'Higher is better',
      monthFormula: (mc) =>
        `IFERROR(SUMIFS(tblInspections[Findings Closed],tblInspections[Month],${mc}$5)/SUMIFS(tblInspections[Findings Raised],tblInspections[Month],${mc}$5),1)`,
      ytdFormula: `IFERROR(SUM(L${rDenomFindingsClosed}:INDEX(L${rDenomFindingsClosed}:W${rDenomFindingsClosed},1,${selIdxExpr}))/SUM(L${rDenomFindingsRaised}:INDEX(L${rDenomFindingsRaised}:W${rDenomFindingsRaised},1,${selIdxExpr})),1)`,
    },
    {
      row: 24,
      id: 'KPI-19',
      cat: 'Leading',
      name: 'Training Compliance %',
      unit: '%',
      numFmt: '0.0%',
      targetFormula: 'tgt_TrainingComp',
      dir: 'Higher is better',
      monthFormula: (mc) =>
        `IFERROR(SUMIFS(tblTraining[Employees Trained],tblTraining[Month],${mc}$5)/SUMIFS(tblTraining[Employees Required],tblTraining[Month],${mc}$5),1)`,
      ytdFormula: `IFERROR(SUM(L${rDenomEmpTrained}:INDEX(L${rDenomEmpTrained}:W${rDenomEmpTrained},1,${selIdxExpr}))/SUM(L${rDenomEmpReq}:INDEX(L${rDenomEmpReq}:W${rDenomEmpReq},1,${selIdxExpr})),1)`,
    },
    {
      row: 25,
      id: 'KPI-20',
      cat: 'Leading',
      name: 'PPE Compliance %',
      unit: '%',
      numFmt: '0.0%',
      targetFormula: 'tgt_PPEComp',
      dir: 'Higher is better',
      monthFormula: (mc) =>
        `IFERROR(SUMIFS(tblInspections[PPE Compliant Observations],tblInspections[Month],${mc}$5)/SUMIFS(tblInspections[Total Observations],tblInspections[Month],${mc}$5),1)`,
      ytdFormula: `IFERROR(SUM(L${rDenomPpeOk}:INDEX(L${rDenomPpeOk}:W${rDenomPpeOk},1,${selIdxExpr}))/SUM(L${rDenomPpeTotal}:INDEX(L${rDenomPpeTotal}:W${rDenomPpeTotal},1,${selIdxExpr})),1)`,
    },
    // CAPA KPIs (rows 26..36)
    {
      row: 26,
      id: 'KPI-21',
      cat: 'CAPA',
      name: 'Total CAPAs Raised (Cumulative)',
      unit: 'Count',
      numFmt: '0',
      targetFormula: '"-"',
      dir: 'Informational',
      monthFormula: (mc) =>
        `COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],"<="&${mEndExpr(mc)})`,
      ytdFormula: `INDEX(L26:W26,1,${selIdxExpr})`,
    },
    {
      row: 27,
      id: 'KPI-22',
      cat: 'CAPA',
      name: 'Open (Active) CAPAs',
      unit: 'Count',
      numFmt: '0',
      targetFormula: '"-"',
      dir: 'Informational',
      monthFormula: (mc) => `${mc}26-${mc}28`,
      ytdFormula: `INDEX(L27:W27,1,${selIdxExpr})`,
    },
    {
      row: 28,
      id: 'KPI-23',
      cat: 'CAPA',
      name: 'Closed CAPAs (Cumulative)',
      unit: 'Count',
      numFmt: '0',
      targetFormula: '"-"',
      dir: 'Informational',
      monthFormula: (mc) =>
        `COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],"<="&${mEndExpr(mc)},tblCAPA[Actual Closure Date],"<>",tblCAPA[Actual Closure Date],"<="&${mEndExpr(mc)})`,
      ytdFormula: `INDEX(L28:W28,1,${selIdxExpr})`,
    },
    {
      row: 29,
      id: 'KPI-24',
      cat: 'CAPA',
      name: 'Overdue CAPAs',
      unit: 'Count',
      numFmt: '0',
      targetFormula: '0',
      dir: 'Lower is better',
      monthFormula: (mc) => {
        const me = mEndExpr(mc);
        return `COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],"<="&${me},tblCAPA[Target Date],"<"&${me},tblCAPA[Actual Closure Date],"")+COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],"<="&${me},tblCAPA[Target Date],"<"&${me},tblCAPA[Actual Closure Date],">"&${me})`;
      },
      ytdFormula: `INDEX(L29:W29,1,${selIdxExpr})`,
    },
    {
      row: 30,
      id: 'KPI-25',
      cat: 'CAPA',
      name: 'CAPA Closure Rate %',
      unit: '%',
      numFmt: '0.0%',
      targetFormula: 'tgt_CAPAClosure',
      dir: 'Higher is better',
      monthFormula: (mc) => `IFERROR(${mc}28/${mc}26,0)`,
      ytdFormula: `INDEX(L30:W30,1,${selIdxExpr})`,
    },
    {
      row: 31,
      id: 'KPI-26',
      cat: 'CAPA',
      name: 'On-Time CAPA Closure Rate %',
      unit: '%',
      numFmt: '0.0%',
      targetFormula: 'tgt_CAPAOnTime',
      dir: 'Higher is better',
      monthFormula: (mc) => {
        const me = mEndExpr(mc);
        return `IFERROR(COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],"<="&${me},tblCAPA[Actual Closure Date],"<>",tblCAPA[Actual Closure Date],"<="&${me},tblCAPA[Closed On Time?],"Yes")/${mc}28,0)`;
      },
      ytdFormula: `INDEX(L31:W31,1,${selIdxExpr})`,
    },
    {
      row: 32,
      id: 'KPI-27',
      cat: 'CAPA',
      name: 'Overdue CAPA %',
      unit: '%',
      numFmt: '0.0%',
      targetFormula: 'tgt_OverdueCAPAPct',
      dir: 'Lower is better',
      monthFormula: (mc) => `IFERROR(${mc}29/${mc}27,0)`,
      ytdFormula: `INDEX(L32:W32,1,${selIdxExpr})`,
    },
    {
      row: 33,
      id: 'KPI-28',
      cat: 'CAPA',
      name: 'Average Closure Time (Days)',
      unit: 'Days',
      numFmt: '0.0',
      targetFormula: 'tgt_AvgClosureDays',
      dir: 'Lower is better',
      monthFormula: (mc) => {
        const me = mEndExpr(mc);
        return `IFERROR(SUMIFS(tblCAPA[Days Open],tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],"<="&${me},tblCAPA[Actual Closure Date],"<>",tblCAPA[Actual Closure Date],"<="&${me})/${mc}28,0)`;
      },
      ytdFormula: `INDEX(L33:W33,1,${selIdxExpr})`,
    },
    {
      row: 34,
      id: 'KPI-29',
      cat: 'CAPA',
      name: 'Average Overdue Days',
      unit: 'Days',
      numFmt: '0.0',
      targetFormula: '"-"',
      dir: 'Lower is better',
      monthFormula: (mc) => {
        const me = mEndExpr(mc);
        const partUnclosed = `(${me}*COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],"<="&${me},tblCAPA[Target Date],"<"&${me},tblCAPA[Actual Closure Date],"")-SUMIFS(tblCAPA[Target Date],tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],"<="&${me},tblCAPA[Target Date],"<"&${me},tblCAPA[Actual Closure Date],""))`;
        const partClosedLater = `(${me}*COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],"<="&${me},tblCAPA[Target Date],"<"&${me},tblCAPA[Actual Closure Date],">"&${me})-SUMIFS(tblCAPA[Target Date],tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],"<="&${me},tblCAPA[Target Date],"<"&${me},tblCAPA[Actual Closure Date],">"&${me}))`;
        return `IFERROR((${partUnclosed}+${partClosedLater})/${mc}29,0)`;
      },
      ytdFormula: `INDEX(L34:W34,1,${selIdxExpr})`,
    },
    {
      row: 35,
      id: 'KPI-30',
      cat: 'CAPA',
      name: 'CAPA Effectiveness Rate %',
      unit: '%',
      numFmt: '0.0%',
      targetFormula: 'tgt_CAPAEffectiveness',
      dir: 'Higher is better',
      monthFormula: (mc) => {
        const me = mEndExpr(mc);
        return `IFERROR(COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],"<="&${me},tblCAPA[Actual Closure Date],"<>",tblCAPA[Actual Closure Date],"<="&${me},tblCAPA[Effectiveness Verified],"Yes")/${mc}28,0)`;
      },
      ytdFormula: `INDEX(L35:W35,1,${selIdxExpr})`,
    },
    {
      row: 36,
      id: 'KPI-31',
      cat: 'CAPA',
      name: 'Repeat Incident Rate %',
      unit: '%',
      numFmt: '0.0%',
      targetFormula: 'tgt_RepeatRate',
      dir: 'Lower is better',
      monthFormula: (mc) => {
        const me = mEndExpr(mc);
        return `IFERROR(COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],"<="&${me},tblCAPA[Actual Closure Date],"<>",tblCAPA[Actual Closure Date],"<="&${me},tblCAPA[Recurrence?],"Yes")/${mc}28,0)`;
      },
      ytdFormula: `INDEX(L36:W36,1,${selIdxExpr})`,
    },
  ];

  // Apply formula/label overrides from Settings
  const kpiRows: KpiRowSpec[] = coreKpiRows.map((spec) => {
    const ov = formulaOverrides[spec.id];
    if (!ov) return spec;
    const expr = ov.formulaExpr?.trim();
    return {
      ...spec,
      name: ov.name?.trim() || spec.name,
      unit: ov.unit?.trim() || spec.unit,
      monthFormula: expr
        ? (mc) => translateCustomFormulaToExcel(expr, mc, ltifrBasis, helperRowMap)
        : spec.monthFormula,
      ytdFormula: expr
        ? translateCustomFormulaToExcel(expr, 'G', ltifrBasis, helperRowMap)
        : spec.ytdFormula,
    };
  });

  // Custom KPIs appended at rows 39..39+N-1
  const customKpiRowSpecs: KpiRowSpec[] = customKpis.map((ck, idx) => ({
    row: 39 + idx,
    id: ck.id,
    cat: ck.category,
    name: ck.name,
    unit: ck.unit,
    numFmt: ck.numFmt || '0.0',
    targetFormula: ck.target === null || ck.target === undefined ? '"-"' : String(ck.target),
    dir: ck.direction,
    monthFormula: (mc) => translateCustomFormulaToExcel(ck.formulaExpr, mc, ltifrBasis, helperRowMap),
    ytdFormula: translateCustomFormulaToExcel(ck.formulaExpr, 'G', ltifrBasis, helperRowMap),
  }));

  const sparklines: SparklineSpec[] = [];

  const writeKpiRowSpec = (spec: KpiRowSpec) => {
    const r = spec.row;
    kpiSummarySheet.getRow(r).height = 20;

    const cId = kpiSummarySheet.getCell(r, 1);
    cId.value = spec.id;
    styleFormulaCell(cId, 'center');

    const cCat = kpiSummarySheet.getCell(r, 2);
    cCat.value = spec.cat;
    styleFormulaCell(cCat, 'center');

    const cName = kpiSummarySheet.getCell(r, 3);
    cName.value = spec.name;
    styleFormulaCell(cName, 'left', undefined, true);

    const cUnit = kpiSummarySheet.getCell(r, 4);
    cUnit.value = spec.unit;
    styleFormulaCell(cUnit, 'center');

    const cTgt = kpiSummarySheet.getCell(r, 5);
    cTgt.value = { formula: spec.targetFormula };
    styleFormulaCell(cTgt, 'right', spec.numFmt);

    const cAct = kpiSummarySheet.getCell(r, 6);
    cAct.value = { formula: `INDEX(L${r}:W${r},1,${selIdxExpr})` };
    styleFormulaCell(cAct, 'right', spec.numFmt, true);

    const cYtd = kpiSummarySheet.getCell(r, 7);
    cYtd.value = { formula: spec.ytdFormula };
    styleFormulaCell(cYtd, 'right', spec.numFmt, true);

    const cVar = kpiSummarySheet.getCell(r, 8);
    cVar.value = { formula: `IF(E${r}="-","-",F${r}-E${r})` };
    styleFormulaCell(cVar, 'right', spec.numFmt);

    const cStat = kpiSummarySheet.getCell(r, 9);
    if (spec.targetFormula === '"-"' || spec.dir === 'Informational') {
      cStat.value = 'Info';
    } else if (spec.dir === 'Lower is better') {
      cStat.value = {
        formula: `IF(E${r}="-","Info",IF(F${r}<=E${r},"On Target",IF(AND(E${r}>0,F${r}<=E${r}*(1+cfg_WarnPct)),"Warning","Off Target")))`,
      };
    } else {
      cStat.value = {
        formula: `IF(E${r}="-","Info",IF(F${r}>=E${r},"On Target",IF(F${r}>=E${r}*(1-cfg_WarnPct),"Warning","Off Target")))`,
      };
    }
    styleFormulaCell(cStat, 'center', undefined, true);

    const cDir = kpiSummarySheet.getCell(r, 10);
    cDir.value = spec.dir;
    styleFormulaCell(cDir, 'center');

    const cSpark = kpiSummarySheet.getCell(r, 11);
    cSpark.value = '';
    styleFormulaCell(cSpark, 'center');
    sparklines.push({ dataRange: `KPI_Summary!L${r}:W${r}`, sqref: `K${r}` });

    MONTHS.forEach((_, mIdx) => {
      const col = 12 + mIdx;
      const mc = colLetter(col);
      const cell = kpiSummarySheet.getCell(r, col);
      cell.value = { formula: spec.monthFormula(mc, mIdx + 1) };
      styleFormulaCell(cell, 'right', spec.numFmt);
    });
  };

  kpiRows.forEach(writeKpiRowSpec);
  addStatusConditionalFormatting(kpiSummarySheet, 'I6:I36');

  if (customKpiRowSpecs.length > 0) {
    kpiSummarySheet.mergeCells('A38:W38');
    kpiSummarySheet.getRow(38).height = 22;
    styleSectionHeader(kpiSummarySheet.getCell('A38'), 'CUSTOM USER-DEFINED KPIs (LIVE EXCEL FORMULAS)');
    customKpiRowSpecs.forEach(writeKpiRowSpec);
    addStatusConditionalFormatting(
      kpiSummarySheet,
      `I39:I${38 + customKpiRowSpecs.length}`
    );
  }

  // Helper Calculation Section on KPI_Summary for Charts & YTD Rates
  kpiSummarySheet.mergeCells(`A${rHelperBanner}:W${rHelperBanner}`);
  kpiSummarySheet.getRow(rHelperBanner).height = 22;
  styleSectionHeader(
    kpiSummarySheet.getCell(rHelperBanner, 1),
    'CHART SERIES & SUPPORTING CALCULATION TABLES (LIVE FORMULAS)'
  );

  // Monthly Denominators for YTD calculations
  const denomRows: [number, string, (mc: string) => string, 'sum' | 'avg'][] = [
    [rDenomLostDays, 'Lost Days (Monthly)', (mc) => `SUMIFS(tblIncidents[Lost Days],tblIncidents[Month],${mc}$5)`, 'sum'],
    [rDenomHeadcount, 'Average Headcount', (mc) => `SUMIFS(tblHours[Average Headcount],tblHours[Month],${mc}$5)`, 'avg'],
    [rDenomSafetyObs, 'Safety Observations Count', (mc) => `SUMIFS(tblInspections[Total Observations],tblInspections[Month],${mc}$5,tblInspections[Type],"Safety Observation")`, 'sum'],
    [rDenomInspPlan, 'Planned Inspections', (mc) => `COUNTIFS(tblInspections[Month],${mc}$5,tblInspections[Planned],"Y")`, 'sum'],
    [rDenomInspComp, 'Completed Planned Inspections', (mc) => `COUNTIFS(tblInspections[Month],${mc}$5,tblInspections[Planned],"Y",tblInspections[Completed],"Y")`, 'sum'],
    [rDenomFindingsRaised, 'Findings Raised', (mc) => `SUMIFS(tblInspections[Findings Raised],tblInspections[Month],${mc}$5)`, 'sum'],
    [rDenomFindingsClosed, 'Findings Closed', (mc) => `SUMIFS(tblInspections[Findings Closed],tblInspections[Month],${mc}$5)`, 'sum'],
    [rDenomEmpReq, 'Employees Required (Training)', (mc) => `SUMIFS(tblTraining[Employees Required],tblTraining[Month],${mc}$5)`, 'sum'],
    [rDenomEmpTrained, 'Employees Trained', (mc) => `SUMIFS(tblTraining[Employees Trained],tblTraining[Month],${mc}$5)`, 'sum'],
    [rDenomPpeTotal, 'Total PPE Observations', (mc) => `SUMIFS(tblInspections[Total Observations],tblInspections[Month],${mc}$5)`, 'sum'],
    [rDenomPpeOk, 'PPE Compliant Observations', (mc) => `SUMIFS(tblInspections[PPE Compliant Observations],tblInspections[Month],${mc}$5)`, 'sum'],
    [rDenomOvertime, 'Overtime Hours (Monthly)', (mc) => `SUMIFS(tblHours[Overtime Hours],tblHours[Month],${mc}$5)`, 'sum'],
    [rDenomContractor, 'Contractor Man-Hours (Monthly)', (mc) => `SUMIFS(tblHours[Contractor Man-Hours],tblHours[Month],${mc}$5)`, 'sum'],
  ];

  denomRows.forEach(([row, label, fn, agg]) => {
    kpiSummarySheet.getRow(row).height = 18;
    const c = kpiSummarySheet.getCell(row, 3);
    c.value = label;
    styleFormulaCell(c, 'left');
    // YTD aggregate in col G so translateCustomFormulaToExcel('G') works for every variable
    const gCell = kpiSummarySheet.getCell(row, 7);
    gCell.value = {
      formula:
        agg === 'avg'
          ? `AVERAGE(L${row}:INDEX(L${row}:W${row},1,${selIdxExpr}))`
          : `SUM(L${row}:INDEX(L${row}:W${row},1,${selIdxExpr}))`,
    };
    styleFormulaCell(gCell, 'right', '#,##0');
    MONTHS.forEach((_, idx) => {
      const mc = colLetter(12 + idx);
      const cell = kpiSummarySheet.getCell(row, 12 + idx);
      cell.value = { formula: fn(mc) };
      styleFormulaCell(cell, 'right', '#,##0');
    });
  });

  // Table 1: Incidents by Department (Selected Month & YTD)
  styleTableHeaderCell(kpiSummarySheet.getCell(rDeptIncHdr, 3), 'Department');
  styleTableHeaderCell(kpiSummarySheet.getCell(rDeptIncHdr, 4), 'Month Incidents');
  styleTableHeaderCell(kpiSummarySheet.getCell(rDeptIncHdr, 5), 'YTD Incidents');
  styleTableHeaderCell(kpiSummarySheet.getCell(rDeptIncHdr, 6), 'YTD Recordables');
  depts.forEach((dept, idx) => {
    const r = rDeptIncStart + idx;
    kpiSummarySheet.getCell(r, 3).value = dept;
    styleFormulaCell(kpiSummarySheet.getCell(r, 3), 'left');
    kpiSummarySheet.getCell(r, 4).value = {
      formula: `COUNTIFS(tblIncidents[Department],C${r},tblIncidents[Month],Dashboard!$C$4)`,
    };
    styleFormulaCell(kpiSummarySheet.getCell(r, 4), 'right', '0');
    kpiSummarySheet.getCell(r, 5).value = {
      formula: `COUNTIFS(tblIncidents[Department],C${r},tblIncidents[Date],"<="&cfg_AsOfDate)`,
    };
    styleFormulaCell(kpiSummarySheet.getCell(r, 5), 'right', '0');
    kpiSummarySheet.getCell(r, 6).value = {
      formula: `COUNTIFS(tblIncidents[Department],C${r},tblIncidents[Recordable?],"Yes",tblIncidents[Date],"<="&cfg_AsOfDate)`,
    };
    styleFormulaCell(kpiSummarySheet.getCell(r, 6), 'right', '0');
  });

  // Table 2: Incidents by Severity (YTD)
  styleTableHeaderCell(kpiSummarySheet.getCell(rSevHdr, 3), 'Severity');
  styleTableHeaderCell(kpiSummarySheet.getCell(rSevHdr, 4), 'YTD Incidents');
  SEVERITIES.forEach((sev, idx) => {
    const r = rSevStart + idx;
    kpiSummarySheet.getCell(r, 3).value = sev;
    styleFormulaCell(kpiSummarySheet.getCell(r, 3), 'left');
    kpiSummarySheet.getCell(r, 4).value = {
      formula: `COUNTIFS(tblIncidents[Severity],C${r},tblIncidents[Date],"<="&cfg_AsOfDate)`,
    };
    styleFormulaCell(kpiSummarySheet.getCell(r, 4), 'right', '0');
  });

  // Table 3: Audit & Inspection Findings by Risk Level (YTD)
  styleTableHeaderCell(kpiSummarySheet.getCell(rRiskHdr, 3), 'Risk Level');
  styleTableHeaderCell(kpiSummarySheet.getCell(rRiskHdr, 4), 'Findings Raised');
  styleTableHeaderCell(kpiSummarySheet.getCell(rRiskHdr, 5), 'Findings Closed');
  SEVERITIES.forEach((sev, idx) => {
    const r = rRiskStart + idx;
    kpiSummarySheet.getCell(r, 3).value = sev;
    styleFormulaCell(kpiSummarySheet.getCell(r, 3), 'left');
    kpiSummarySheet.getCell(r, 4).value = {
      formula: `SUMIFS(tblInspections[Findings Raised],tblInspections[Risk Level],C${r},tblInspections[Date],"<="&cfg_AsOfDate)`,
    };
    styleFormulaCell(kpiSummarySheet.getCell(r, 4), 'right', '0');
    kpiSummarySheet.getCell(r, 5).value = {
      formula: `SUMIFS(tblInspections[Findings Closed],tblInspections[Risk Level],C${r},tblInspections[Date],"<="&cfg_AsOfDate)`,
    };
    styleFormulaCell(kpiSummarySheet.getCell(r, 5), 'right', '0');
  });

  // Table 4: Monthly Chart Series (L..W)
  const chartHelperMonthly: [number, string, (mc: string) => string, string][] = [
    [rTrirTgt, 'TRIR Target Line', () => 'tgt_TRIR', '0.00'],
    [rLtifrTgt, 'LTIFR Target Line', () => 'tgt_LTIFR', '0.00'],
    [rMonthlyRec, 'Monthly Recordables', (mc) => `${mc}8+${mc}9+${mc}16+${mc}17`, '0'],
    [rMonthlyCapaRaised, 'Monthly Raised CAPAs', (mc) => `COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],">="&${mStartExpr(mc)},tblCAPA[Date Raised],"<="&${mEndExpr(mc)})`, '0'],
    [rMonthlyCapaClosed, 'Monthly Closed CAPAs', (mc) => `COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Actual Closure Date],">="&${mStartExpr(mc)},tblCAPA[Actual Closure Date],"<="&${mEndExpr(mc)})`, '0'],
  ];
  chartHelperMonthly.forEach(([row, label, fn, fmt]) => {
    kpiSummarySheet.getCell(row, 3).value = label;
    styleFormulaCell(kpiSummarySheet.getCell(row, 3), 'left');
    MONTHS.forEach((_, idx) => {
      const mc = colLetter(12 + idx);
      const cell = kpiSummarySheet.getCell(row, 12 + idx);
      cell.value = { formula: fn(mc) };
      styleFormulaCell(cell, 'right', fmt);
    });
  });

  // Aging buckets
  styleTableHeaderCell(kpiSummarySheet.getCell(rAgingHdr, 3), 'Aging Bucket');
  styleTableHeaderCell(kpiSummarySheet.getCell(rAgingHdr, 4), 'Active CAPAs');
  const agingSpecs: [string, string][] = [
    ['0-30 Days', `COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Status],"<>Closed",tblCAPA[Days Open],"<=30")`],
    ['31-60 Days', `COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Status],"<>Closed",tblCAPA[Days Open],">=31",tblCAPA[Days Open],"<=60")`],
    ['61-90 Days', `COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Status],"<>Closed",tblCAPA[Days Open],">=61",tblCAPA[Days Open],"<=90")`],
    ['90+ Days', `COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Status],"<>Closed",tblCAPA[Days Open],">90")`],
  ];
  agingSpecs.forEach(([label, f], idx) => {
    const r = rAgingStart + idx;
    kpiSummarySheet.getCell(r, 3).value = label;
    styleFormulaCell(kpiSummarySheet.getCell(r, 3), 'left');
    kpiSummarySheet.getCell(r, 4).value = { formula: f };
    styleFormulaCell(kpiSummarySheet.getCell(r, 4), 'right', '0');
  });

  // CAPAs by Priority
  styleTableHeaderCell(kpiSummarySheet.getCell(rPriHdr, 3), 'CAPA Priority');
  styleTableHeaderCell(kpiSummarySheet.getCell(rPriHdr, 4), 'Total CAPAs');
  PRIORITIES.forEach((p, idx) => {
    const r = rPriStart + idx;
    kpiSummarySheet.getCell(r, 3).value = p;
    styleFormulaCell(kpiSummarySheet.getCell(r, 3), 'left');
    kpiSummarySheet.getCell(r, 4).value = { formula: `COUNTIFS(tblCAPA[Priority],C${r})` };
    styleFormulaCell(kpiSummarySheet.getCell(r, 4), 'right', '0');
  });

  // CAPAs by Source
  styleTableHeaderCell(kpiSummarySheet.getCell(rSrcHdr, 3), 'CAPA Source');
  styleTableHeaderCell(kpiSummarySheet.getCell(rSrcHdr, 4), 'Total CAPAs');
  capaSources.forEach((src, idx) => {
    const r = rSrcStart + idx;
    kpiSummarySheet.getCell(r, 3).value = src;
    styleFormulaCell(kpiSummarySheet.getCell(r, 3), 'left');
    kpiSummarySheet.getCell(r, 4).value = { formula: `COUNTIFS(tblCAPA[Source],C${r})` };
    styleFormulaCell(kpiSummarySheet.getCell(r, 4), 'right', '0');
  });

  // CAPA Open vs Overdue by Department
  styleTableHeaderCell(kpiSummarySheet.getCell(rCapaDeptHdr, 3), 'Department');
  styleTableHeaderCell(kpiSummarySheet.getCell(rCapaDeptHdr, 4), 'Open (Active)');
  styleTableHeaderCell(kpiSummarySheet.getCell(rCapaDeptHdr, 5), 'Overdue');
  depts.forEach((dept, idx) => {
    const r = rCapaDeptStart + idx;
    kpiSummarySheet.getCell(r, 3).value = dept;
    styleFormulaCell(kpiSummarySheet.getCell(r, 3), 'left');
    kpiSummarySheet.getCell(r, 4).value = {
      formula: `COUNTIFS(tblCAPA[Department],C${r},tblCAPA[Status],"<>Closed")`,
    };
    styleFormulaCell(kpiSummarySheet.getCell(r, 4), 'right', '0');
    kpiSummarySheet.getCell(r, 5).value = {
      formula: `COUNTIFS(tblCAPA[Department],C${r},tblCAPA[Status],"Overdue")`,
    };
    styleFormulaCell(kpiSummarySheet.getCell(r, 5), 'right', '0');
  });

  applyPrintSetup(
    kpiSummarySheet,
    `A1:W${customKpiRowSpecs.length > 0 ? 38 + customKpiRowSpecs.length : 36}`,
    0
  );

  // =========================================================================
  // 2. DASHBOARD SHEET
  // =========================================================================
  for (let c = 1; c <= 18; c++) {
    dashSheet.getColumn(c).width = 11.2;
  }

  dashSheet.mergeCells('A1:M1');
  dashSheet.mergeCells('N1:R1');
  dashSheet.getRow(1).height = 30;
  styleBanner(dashSheet.getCell('A1'), dashboardTitle, 18, 'left');
  dashSheet.getCell('N1').value = { formula: 'cfg_CompanyName' };
  dashSheet.getCell('N1').font = { name: 'Calibri', size: 11, bold: true, color: { argb: WHITE } };
  dashSheet.getCell('N1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  dashSheet.getCell('N1').alignment = { vertical: 'middle', horizontal: 'right' };

  dashSheet.mergeCells('A2:M2');
  dashSheet.mergeCells('N2:R2');
  dashSheet.getRow(2).height = 20;
  dashSheet.getCell('A2').value = {
    formula: `="Site: "&cfg_SiteName&"  |  Year: "&cfg_Year&"  |  Standard Basis: "&TEXT(cfg_HoursBasis,"#,##0")&" hrs"`,
  };
  dashSheet.getCell('A2').font = { name: 'Calibri', size: 10, color: { argb: MID_GREY } };
  dashSheet.getCell('A2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  dashSheet.getCell('A2').alignment = { vertical: 'middle', horizontal: 'left' };

  dashSheet.getCell('N2').value = { formula: `="As-Of: "&TEXT(cfg_AsOfDate,"yyyy-mm-dd")` };
  dashSheet.getCell('N2').font = { name: 'Calibri', size: 10, color: { argb: MID_GREY } };
  dashSheet.getCell('N2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  dashSheet.getCell('N2').alignment = { vertical: 'middle', horizontal: 'right' };

  dashSheet.getRow(3).height = 8;

  // Month Selector Row 4
  dashSheet.getRow(4).height = 24;
  dashSheet.mergeCells('A4:B4');
  dashSheet.getCell('A4').value = 'Reporting Month:';
  dashSheet.getCell('A4').font = { name: 'Calibri', size: 10, bold: true, color: { argb: NAVY } };
  dashSheet.getCell('A4').alignment = { vertical: 'middle', horizontal: 'left' };

  const monthSelectorCell = dashSheet.getCell('C4');
  monthSelectorCell.value = settings.reportingMonth;
  styleInputCell(monthSelectorCell, 'center');
  monthSelectorCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: NAVY } };
  monthSelectorCell.border = {
    top: { style: 'medium', color: { argb: NAVY } },
    bottom: { style: 'medium', color: { argb: NAVY } },
    left: { style: 'medium', color: { argb: NAVY } },
    right: { style: 'medium', color: { argb: NAVY } },
  };
  monthSelectorCell.dataValidation = {
    type: 'list',
    allowBlank: false,
    formulae: ['=lst_Months'],
  };

  dashSheet.mergeCells('D4:R4');
  dashSheet.getCell('D4').value = {
    formula: `="   Active Period: "&C4&" "&cfg_Year&"   |   Month Man-Hours: "&TEXT(KPI_Summary!F6,"#,##0")&"   |   YTD Man-Hours: "&TEXT(KPI_Summary!G6,"#,##0")&"   |   YTD Safe Man-Hours: "&TEXT(KPI_Summary!G7,"#,##0")`,
  };
  dashSheet.getCell('D4').font = { name: 'Calibri', size: 10, bold: true, color: { argb: TEXT_DARK } };
  dashSheet.getCell('D4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT_GREY } };
  dashSheet.getCell('D4').alignment = { vertical: 'middle', horizontal: 'left' };
  dashSheet.getCell('D4').border = thinBorder();

  dashSheet.getRow(5).height = 8;

  const renderKpiCard = (
    sheet: ExcelJS.Worksheet,
    startRow: number,
    startCol: number,
    spanCols: number,
    title: string,
    valFormula: string,
    valFmt: string,
    targetFormula: string,
    ytdFormula: string,
    statusFormula: string | null
  ) => {
    const endCol = startCol + spanCols - 1;
    const c1 = colLetter(startCol);
    const c2 = colLetter(endCol);

    sheet.mergeCells(`${c1}${startRow}:${c2}${startRow}`);
    sheet.getRow(startRow).height = 20;
    const hCell = sheet.getCell(startRow, startCol);
    hCell.value = title;
    hCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: WHITE } };
    hCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    hCell.alignment = { vertical: 'middle', horizontal: 'center' };

    sheet.mergeCells(`${c1}${startRow + 1}:${c2}${startRow + 1}`);
    sheet.getRow(startRow + 1).height = 28;
    const vCell = sheet.getCell(startRow + 1, startCol);
    vCell.value = { formula: valFormula };
    vCell.font = { name: 'Calibri', size: 20, bold: true, color: { argb: NAVY } };
    vCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WHITE } };
    vCell.alignment = { vertical: 'middle', horizontal: 'center' };
    vCell.numFmt = valFmt;

    sheet.mergeCells(`${c1}${startRow + 2}:${c2}${startRow + 2}`);
    sheet.getRow(startRow + 2).height = 17;
    const tCell = sheet.getCell(startRow + 2, startCol);
    tCell.value = { formula: targetFormula };
    tCell.font = { name: 'Calibri', size: 9, color: { argb: TEXT_MUTED } };
    tCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WHITE } };
    tCell.alignment = { vertical: 'middle', horizontal: 'center' };

    sheet.mergeCells(`${c1}${startRow + 3}:${c2}${startRow + 3}`);
    sheet.getRow(startRow + 3).height = 17;
    const yCell = sheet.getCell(startRow + 3, startCol);
    yCell.value = { formula: ytdFormula };
    yCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: TEXT_DARK } };
    yCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT_GREY } };
    yCell.alignment = { vertical: 'middle', horizontal: 'center' };

    sheet.mergeCells(`${c1}${startRow + 4}:${c2}${startRow + 4}`);
    sheet.getRow(startRow + 4).height = 19;
    const sCell = sheet.getCell(startRow + 4, startCol);
    if (statusFormula) {
      sCell.value = { formula: statusFormula };
    } else {
      sCell.value = 'Tracked';
    }
    sCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: TEXT_DARK } };
    sCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WHITE } };
    sCell.alignment = { vertical: 'middle', horizontal: 'center' };

    applyBoxBorder(sheet, startRow, startRow + 4, startCol, endCol, NAVY);
    if (statusFormula) {
      addStatusConditionalFormatting(sheet, `${c1}${startRow + 4}:${c2}${startRow + 4}`);
    }
  };

  // Row 1 of KPI Cards (Rows 6..10)
  const cardRow1 = [
    { title: `LTIFR (per ${ltifrBasis === 200000 ? '200k' : '1M'} hrs)`, row: 10, fmt: '0.00' },
    { title: 'TRIR (per Basis)', row: 11, fmt: '0.00' },
    { title: 'DART Rate', row: 12, fmt: '0.00' },
    { title: 'Severity Rate', row: 13, fmt: '0.0' },
    { title: 'Days Since Last LTI', row: 14, fmt: '#,##0' },
    { title: 'Near Miss Ratio', row: 20, fmt: '0.0' },
  ];
  cardRow1.forEach((c, idx) => {
    renderKpiCard(
      dashSheet,
      6,
      1 + idx * 3,
      3,
      c.title,
      `KPI_Summary!F${c.row}`,
      c.fmt,
      `="Target: "&TEXT(KPI_Summary!E${c.row},"${c.fmt}")`,
      `="YTD: "&TEXT(KPI_Summary!G${c.row},"${c.fmt}")`,
      `KPI_Summary!I${c.row}`
    );
  });

  dashSheet.getRow(11).height = 8;

  // Row 2 of KPI Cards (Rows 12..16)
  const cardRow2 = [
    { title: 'Inspection Completion %', row: 22, fmt: '0.0%' },
    { title: 'Training Compliance %', row: 24, fmt: '0.0%' },
    { title: 'PPE Compliance %', row: 25, fmt: '0.0%' },
    { title: 'CAPA Closure Rate %', row: 30, fmt: '0.0%' },
    { title: 'On-Time CAPA Closure %', row: 31, fmt: '0.0%' },
    { title: 'Overdue CAPAs', row: 29, fmt: '0' },
  ];
  cardRow2.forEach((c, idx) => {
    renderKpiCard(
      dashSheet,
      12,
      1 + idx * 3,
      3,
      c.title,
      `KPI_Summary!F${c.row}`,
      c.fmt,
      `="Target: "&TEXT(KPI_Summary!E${c.row},"${c.fmt}")`,
      `="YTD: "&TEXT(KPI_Summary!G${c.row},"${c.fmt}")`,
      `KPI_Summary!I${c.row}`
    );
  });

  dashSheet.getRow(17).height = 8;

  // Charts Section Frame (Rows 18..57)
  dashSheet.mergeCells('A18:R18');
  dashSheet.getRow(18).height = 22;
  styleSectionHeader(dashSheet.getCell('A18'), 'PERFORMANCE TRENDS & INCIDENT ANALYTICS');
  for (let r = 19; r <= 57; r++) {
    dashSheet.getRow(r).height = 17;
  }
  // Thick outer borders around each of the 6 chart frames
  const dashChartBoxes: [number, number, number, number][] = [
    [19, 31, 1, 9],
    [19, 31, 10, 18],
    [32, 44, 1, 9],
    [32, 44, 10, 18],
    [45, 57, 1, 9],
    [45, 57, 10, 18],
  ];
  dashChartBoxes.forEach(([sr, er, sc, ec]) => applyBoxBorder(dashSheet, sr, er, sc, ec, NAVY));

  dashSheet.getRow(58).height = 8;

  // YTD Summary Table (Rows 59..69)
  dashSheet.mergeCells('A59:R59');
  dashSheet.getRow(59).height = 22;
  styleSectionHeader(dashSheet.getCell('A59'), 'YTD EXECUTIVE PERFORMANCE SUMMARY');

  dashSheet.getRow(60).height = 22;
  const ytdCols: [number, number, string][] = [
    [1, 5, 'Key Performance Indicator'],
    [6, 7, 'Category'],
    [8, 9, 'Selected Month'],
    [10, 11, 'YTD Actual'],
    [12, 13, 'Annual Target'],
    [14, 15, 'Variance'],
    [16, 18, 'Status'],
  ];
  // Wait: prompt says "Use merged cells only for titles and KPI cards, never inside data tables."
  // Let's keep the YTD Summary table unmerged inside its rows OR place each column cleanly in columns A..G?
  // Look: if we use columns A..G directly or avoid merging inside data rows: wait, columns A..R are width 11.2.
  // If we place Indicator name in A (or wrap text in A:B? No, no merged cells inside data tables!).
  // Even cleaner: we can make Column A width 11.2, OR in the YTD Summary Table use 7 columns across A..G? No, that leaves H..R blank!
  // Wait: what if we put TWO clean unmerged tables side-by-side in rows 60..68:
  // Left (Cols A..I): YTD Lagging & Leading Summary (7 unmerged cols? Wait: 9 cols A..I -> Cols A-C? No, A..G can hold 7 cols if we size cols smartly, OR use 9 cols: KPI Name in wide col? No, all 18 cols are 11.2).
  // Wait: if KPI Name is 25 chars and col width is 11.2, wrapText=true wraps it to 2 lines cleanly in a 26pt row! Let's check:
  // What if we have 9 columns in Left Table (A..I) and 9 columns in Right Table (J..R) OR one 9-column table across A..I and Incident/CAPA Reconciliation Summary across J..R?
  // Let's check! That uses the FULL A..R width with ZERO merged cells inside data tables!
  // Left Table (A60:I69): YTD KPI Summary (A=KPI, B=Cat, C=Unit, D=Month, E=YTD, F=Target, G=Var, H=Status, I=YTD Trend Note) -> Wait, KPI names fit nicely if wrapText=true and row height=26, or we make cols A, J slightly wider (say 14) and others 10.5!
  // Let's check: 18 columns: Cols 1, 10 width 16 (for names), others 10.6 -> total width fits 1 landscape page cleanly AND KPI cards (3 cols each: 16+10.6+10.6 = 37.2, 10.6*3 = 31.8) still look super balanced!
  dashSheet.getColumn(1).width = 18;
  dashSheet.getColumn(10).width = 18;

  // Left Table (A60:I69) - YTD HSE Indicators
  const leftHeaders = ['Indicator', 'Category', 'Unit', 'Month', 'YTD', 'Target', 'Variance', 'Status', 'Direction'];
  leftHeaders.forEach((h, i) => styleTableHeaderCell(dashSheet.getCell(60, 1 + i), h));

  const ytdSummaryRows = [
    { row: 6, fmt: '#,##0' },
    { row: 8, fmt: '0' },
    { row: 9, fmt: '0' },
    { row: 10, fmt: '0.00' },
    { row: 11, fmt: '0.00' },
    { row: 12, fmt: '0.00' },
    { row: 19, fmt: '0' },
    { row: 22, fmt: '0.0%' },
    { row: 24, fmt: '0.0%' },
  ];

  ytdSummaryRows.forEach((item, idx) => {
    const r = 61 + idx;
    const kr = item.row;
    dashSheet.getRow(r).height = 24;
    const c1 = dashSheet.getCell(r, 1);
    c1.value = { formula: `KPI_Summary!C${kr}` };
    styleFormulaCell(c1, 'left', undefined, true);
    const c2 = dashSheet.getCell(r, 2);
    c2.value = { formula: `KPI_Summary!B${kr}` };
    styleFormulaCell(c2, 'center');
    const c3 = dashSheet.getCell(r, 3);
    c3.value = { formula: `KPI_Summary!D${kr}` };
    styleFormulaCell(c3, 'center');
    const c4 = dashSheet.getCell(r, 4);
    c4.value = { formula: `KPI_Summary!F${kr}` };
    styleFormulaCell(c4, 'right', item.fmt);
    const c5 = dashSheet.getCell(r, 5);
    c5.value = { formula: `KPI_Summary!G${kr}` };
    styleFormulaCell(c5, 'right', item.fmt, true);
    const c6 = dashSheet.getCell(r, 6);
    c6.value = { formula: `KPI_Summary!E${kr}` };
    styleFormulaCell(c6, 'right', item.fmt);
    const c7 = dashSheet.getCell(r, 7);
    c7.value = { formula: `KPI_Summary!H${kr}` };
    styleFormulaCell(c7, 'right', item.fmt);
    const c8 = dashSheet.getCell(r, 8);
    c8.value = { formula: `KPI_Summary!I${kr}` };
    styleFormulaCell(c8, 'center', undefined, true);
    const c9 = dashSheet.getCell(r, 9);
    c9.value = { formula: `KPI_Summary!J${kr}` };
    styleFormulaCell(c9, 'center');
  });
  addStatusConditionalFormatting(dashSheet, 'H61:H69');
  applyBoxBorder(dashSheet, 60, 69, 1, 9, NAVY);

  // Right Table (J60:R69) - Incident Breakdown & Audit Findings by Risk Level
  const rightHeaders = ['Department', 'Month Inc', 'YTD Inc', 'YTD Rec', 'CAPA Open', 'CAPA Overdue', 'Risk Level', 'Findings Raised', 'Findings Closed'];
  rightHeaders.forEach((h, i) => styleTableHeaderCell(dashSheet.getCell(60, 10 + i), h));

  depts.forEach((dept, idx) => {
    const r = 61 + idx;
    const kr = rDeptIncStart + idx;
    const cr = rCapaDeptStart + idx;
    dashSheet.getCell(r, 10).value = dept;
    styleFormulaCell(dashSheet.getCell(r, 10), 'left', undefined, true);
    dashSheet.getCell(r, 11).value = { formula: `KPI_Summary!D${kr}` };
    styleFormulaCell(dashSheet.getCell(r, 11), 'right', '0');
    dashSheet.getCell(r, 12).value = { formula: `KPI_Summary!E${kr}` };
    styleFormulaCell(dashSheet.getCell(r, 12), 'right', '0');
    dashSheet.getCell(r, 13).value = { formula: `KPI_Summary!F${kr}` };
    styleFormulaCell(dashSheet.getCell(r, 13), 'right', '0');
    dashSheet.getCell(r, 14).value = { formula: `KPI_Summary!D${cr}` };
    styleFormulaCell(dashSheet.getCell(r, 14), 'right', '0');
    dashSheet.getCell(r, 15).value = { formula: `KPI_Summary!E${cr}` };
    styleFormulaCell(dashSheet.getCell(r, 15), 'right', '0');

    if (idx < SEVERITIES.length) {
      const sr = rRiskStart + idx;
      dashSheet.getCell(r, 16).value = { formula: `KPI_Summary!C${sr}` };
      styleFormulaCell(dashSheet.getCell(r, 16), 'center');
      dashSheet.getCell(r, 17).value = { formula: `KPI_Summary!D${sr}` };
      styleFormulaCell(dashSheet.getCell(r, 17), 'right', '0');
      dashSheet.getCell(r, 18).value = { formula: `KPI_Summary!E${sr}` };
      styleFormulaCell(dashSheet.getCell(r, 18), 'right', '0');
    } else {
      for (let c = 16; c <= 18; c++) {
        dashSheet.getCell(r, c).value = '';
        styleFormulaCell(dashSheet.getCell(r, c), 'center');
      }
    }
  });
  const deptEndDashRow = 60 + depts.length;
  // Reconciliation rows placed right after department rows (rows 66..69 when 5 depts)
  const reconRows: [string, string][] = [
    ['Total Department Incidents (YTD)', `SUM(L61:L${deptEndDashRow})`],
    ['Total Register Incidents (YTD)', 'COUNTIFS(tblIncidents[Date],"<="&cfg_AsOfDate)'],
    ['PPE Compliance % (YTD)', 'KPI_Summary!G25'],
    ['Inspection Findings Closure % (YTD)', 'KPI_Summary!G23'],
  ];
  reconRows.forEach(([lbl, f], idx) => {
    const r = deptEndDashRow + 1 + idx;
    dashSheet.getCell(r, 10).value = lbl;
    styleFormulaCell(dashSheet.getCell(r, 10), 'left', undefined, true);
    for (let c = 11; c <= 17; c++) {
      dashSheet.getCell(r, c).value = '';
      styleFormulaCell(dashSheet.getCell(r, c), 'center');
    }
    const vCell = dashSheet.getCell(r, 18);
    vCell.value = { formula: f };
    styleFormulaCell(vCell, 'right', idx >= 2 ? '0.0%' : '0', true);
  });
  const rightTableEndRow = deptEndDashRow + reconRows.length;
  applyBoxBorder(dashSheet, 60, rightTableEndRow, 10, 18, NAVY);

  // Optional Custom KPI Cards row below Summary Tables
  let dashBottomRow = Math.max(69, rightTableEndRow);
  const displayedCustomCards = customKpiRowSpecs.slice(0, 6);
  if (displayedCustomCards.length > 0) {
    dashBottomRow += 1;
    dashSheet.getRow(dashBottomRow).height = 8;
    const hdrRow = dashBottomRow + 1;
    dashSheet.mergeCells(`A${hdrRow}:R${hdrRow}`);
    dashSheet.getRow(hdrRow).height = 22;
    styleSectionHeader(dashSheet.getCell(hdrRow, 1), 'CUSTOM FORMULA KPIs (CONFIGURED IN SETTINGS)');
    const cardStart = hdrRow + 1;
    displayedCustomCards.forEach((ck, idx) => {
      renderKpiCard(
        dashSheet,
        cardStart,
        1 + idx * 3,
        3,
        ck.name,
        `KPI_Summary!F${ck.row}`,
        ck.numFmt,
        ck.targetFormula === '"-"' ? '="Target: Info"' : `="Target: "&TEXT(KPI_Summary!E${ck.row},"${ck.numFmt}")`,
        `="YTD: "&TEXT(KPI_Summary!G${ck.row},"${ck.numFmt}")`,
        ck.targetFormula === '"-"' || ck.dir === 'Informational' ? null : `KPI_Summary!I${ck.row}`
      );
    });
    dashBottomRow = cardStart + 4;
  }

  // Footer Row
  const dashFooterSepRow = dashBottomRow + 1;
  const dashFooterRow = dashBottomRow + 2;
  dashSheet.getRow(dashFooterSepRow).height = 6;
  dashSheet.getRow(dashFooterRow).height = 20;
  dashSheet.mergeCells(`A${dashFooterRow}:I${dashFooterRow}`);
  dashSheet.getCell(`A${dashFooterRow}`).value =
    'Data Sources: Data_Hours, Data_Incidents, Data_CAPA, Data_Inspections, Data_Training';
  dashSheet.getCell(`A${dashFooterRow}`).font = { name: 'Calibri', size: 9, italic: true, color: { argb: TEXT_MUTED } };
  dashSheet.mergeCells(`J${dashFooterRow}:N${dashFooterRow}`);
  dashSheet.getCell(`J${dashFooterRow}`).value = {
    formula: `="Last Updated: "&IF(MAX(tblIncidents[Date],tblCAPA[Date Raised],tblInspections[Date])=0,"-",TEXT(MAX(tblIncidents[Date],tblCAPA[Date Raised],tblInspections[Date]),"yyyy-mm-dd"))`,
  };
  dashSheet.getCell(`J${dashFooterRow}`).font = { name: 'Calibri', size: 9, bold: true, color: { argb: TEXT_MUTED } };
  dashSheet.getCell(`J${dashFooterRow}`).alignment = { vertical: 'middle', horizontal: 'center' };
  dashSheet.mergeCells(`O${dashFooterRow}:R${dashFooterRow}`);
  dashSheet.getCell(`O${dashFooterRow}`).value = { formula: `="Prepared by: "&cfg_PreparedBy` };
  dashSheet.getCell(`O${dashFooterRow}`).font = { name: 'Calibri', size: 9, color: { argb: TEXT_MUTED } };
  dashSheet.getCell(`O${dashFooterRow}`).alignment = { vertical: 'middle', horizontal: 'right' };

  applyPrintSetup(dashSheet, `A1:R${dashFooterRow}`, 1);

  // =========================================================================
  // 3. CAPA_DASHBOARD SHEET
  // =========================================================================
  for (let c = 1; c <= 16; c++) {
    capaDashSheet.getColumn(c).width = c === 3 ? 28 : c === 4 ? 14 : 11.5;
  }

  capaDashSheet.mergeCells('A1:K1');
  capaDashSheet.mergeCells('L1:P1');
  capaDashSheet.getRow(1).height = 30;
  styleBanner(capaDashSheet.getCell('A1'), `${dashboardTitle.toUpperCase()} — CAPA PERFORMANCE`, 18, 'left');
  capaDashSheet.getCell('L1').value = { formula: 'cfg_CompanyName' };
  capaDashSheet.getCell('L1').font = { name: 'Calibri', size: 11, bold: true, color: { argb: WHITE } };
  capaDashSheet.getCell('L1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  capaDashSheet.getCell('L1').alignment = { vertical: 'middle', horizontal: 'right' };

  capaDashSheet.mergeCells('A2:P2');
  capaDashSheet.getRow(2).height = 20;
  capaDashSheet.getCell('A2').value = {
    formula: `="Site: "&cfg_SiteName&"  |  Active Reporting Month: "&Dashboard!$C$4&" "&cfg_Year&"  |  As-Of Date: "&TEXT(cfg_AsOfDate,"yyyy-mm-dd")&"  |  Reconciliation: Open ("&KPI_Summary!F27&") + Closed ("&KPI_Summary!F28&") = Total ("&KPI_Summary!F26&")"`,
  };
  capaDashSheet.getCell('A2').font = { name: 'Calibri', size: 10, color: { argb: MID_GREY } };
  capaDashSheet.getCell('A2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  capaDashSheet.getCell('A2').alignment = { vertical: 'middle', horizontal: 'left' };

  capaDashSheet.getRow(3).height = 8;

  // 8 CAPA KPI Cards (Rows 4..8, 2 cols each across A..P)
  const capaCards = [
    { title: 'Total CAPAs', row: 26, fmt: '0', hasStatus: false },
    { title: 'Open (Active)', row: 27, fmt: '0', hasStatus: false },
    { title: 'Closed CAPAs', row: 28, fmt: '0', hasStatus: false },
    { title: 'Overdue CAPAs', row: 29, fmt: '0', hasStatus: true },
    { title: 'Closure Rate %', row: 30, fmt: '0.0%', hasStatus: true },
    { title: 'On-Time Closure %', row: 31, fmt: '0.0%', hasStatus: true },
    { title: 'Avg Closure Days', row: 33, fmt: '0.0', hasStatus: true },
    { title: 'Effectiveness Rate %', row: 35, fmt: '0.0%', hasStatus: true },
  ];
  capaCards.forEach((c, idx) => {
    renderKpiCard(
      capaDashSheet,
      4,
      1 + idx * 2,
      2,
      c.title,
      `KPI_Summary!F${c.row}`,
      c.fmt,
      c.hasStatus ? `="Target: "&TEXT(KPI_Summary!E${c.row},"${c.fmt}")` : '="Cumulative YTD"',
      `="Year-End: "&TEXT(KPI_Summary!W${c.row},"${c.fmt}")`,
      c.hasStatus ? `KPI_Summary!I${c.row}` : null
    );
  });

  capaDashSheet.getRow(9).height = 8;
  capaDashSheet.mergeCells('A10:P10');
  capaDashSheet.getRow(10).height = 22;
  styleSectionHeader(capaDashSheet.getCell('A10'), 'CAPA PORTFOLIO CHARTS & TREND ANALYTICS');

  for (let r = 11; r <= 46; r++) {
    capaDashSheet.getRow(r).height = 17;
  }
  const capaChartBoxes: [number, number, number, number][] = [
    [11, 22, 1, 8],
    [11, 22, 9, 16],
    [23, 34, 1, 8],
    [23, 34, 9, 16],
    [35, 46, 1, 8],
    [35, 46, 9, 16],
  ];
  capaChartBoxes.forEach(([sr, er, sc, ec]) => applyBoxBorder(capaDashSheet, sr, er, sc, ec, NAVY));

  capaDashSheet.getRow(47).height = 8;

  // Top 10 Overdue CAPA Watchlist (Rows 48..59)
  capaDashSheet.mergeCells('A48:P48');
  capaDashSheet.getRow(48).height = 22;
  styleSectionHeader(capaDashSheet.getCell('A48'), 'TOP 10 MOST OVERDUE CAPA WATCHLIST (AUTO-SORTED)');

  capaDashSheet.getRow(49).height = 22;
  // Unmerged clean columns inside Watchlist table (Cols A..I? Let's span cleanly across A..P? No, keep unmerged columns!)
  // Wait: if we have 8 columns in Watchlist, we can put them in A..H and Priority Matrix in J..P, OR put Watchlist in A..I (with Description in C) and Action Type summary in K..P!
  // Let's check! Col C is width 28! Let's place Watchlist in A..I (Rows 49..59) and Priority x Status Matrix + Action Type Summary in J..P (Rows 49..59)!
  //Wait: check if 9 cols (A..I) fits Watchlist:
  // A: Rank, B: CAPA ID, C: Description (width 28!), D: Owner, E: Department, F: Priority, G: Target Date, H: Days Overdue, I: Action Type
  // AND J..P (7 cols): Priority x Status Matrix (J=Priority, K=Open, L=In Progress, M=Pending Ver, N=Overdue, O=Closed, P=Total)!
  // THAT FITS ALL 16 COLUMNS (A..P) SIDE-BY-SIDE WITH ZERO MERGED CELLS INSIDE TABLES!
  const watchlistHeaders = [
    'Rank',
    'CAPA ID',
    'Action Description',
    'Owner',
    'Department',
    'Priority',
    'Target Date',
    'Days Overdue',
    'Action Type',
  ];
  watchlistHeaders.forEach((h, i) => styleTableHeaderCell(capaDashSheet.getCell(49, 1 + i), h));

  for (let rank = 1; rank <= 10; rank++) {
    const r = 49 + rank;
    capaDashSheet.getRow(r).height = 24;
    const cRank = capaDashSheet.getCell(r, 1);
    cRank.value = rank;
    styleFormulaCell(cRank, 'center', '0', true);

    const lookup = (colName: string) =>
      `IFERROR(INDEX(tblCAPA[${colName}],MATCH(A${r},tblCAPA[Overdue Rank],0)),"-")`;

    const cId = capaDashSheet.getCell(r, 2);
    cId.value = { formula: lookup('CAPA ID') };
    styleFormulaCell(cId, 'center', undefined, true);

    const cDesc = capaDashSheet.getCell(r, 3);
    cDesc.value = { formula: lookup('Description') };
    styleFormulaCell(cDesc, 'left');

    const cOwn = capaDashSheet.getCell(r, 4);
    cOwn.value = { formula: lookup('Owner') };
    styleFormulaCell(cOwn, 'left');

    const cDept = capaDashSheet.getCell(r, 5);
    cDept.value = { formula: lookup('Department') };
    styleFormulaCell(cDept, 'left');

    const cPri = capaDashSheet.getCell(r, 6);
    cPri.value = { formula: lookup('Priority') };
    styleFormulaCell(cPri, 'center');

    const cTgt = capaDashSheet.getCell(r, 7);
    cTgt.value = { formula: lookup('Target Date') };
    styleFormulaCell(cTgt, 'center', 'yyyy-mm-dd');

    const cDays = capaDashSheet.getCell(r, 8);
    cDays.value = { formula: `IFERROR(INDEX(tblCAPA[Days Overdue],MATCH(A${r},tblCAPA[Overdue Rank],0)),0)` };
    styleFormulaCell(cDays, 'right', '0', true);

    const cType = capaDashSheet.getCell(r, 9);
    cType.value = { formula: lookup('Action Type') };
    styleFormulaCell(cType, 'center');
  }
  capaDashSheet.addConditionalFormatting({
    ref: 'H50:H59',
    rules: [
      {
        type: 'cellIs',
        operator: 'greaterThan',
        priority: 1,
        formulae: [0],
        style: { font: { name: 'Calibri', bold: true, color: { argb: STATUS_RED_BG } } },
      },
    ],
  });
  applyBoxBorder(capaDashSheet, 49, 59, 1, 9, NAVY);

  // Priority x Status Matrix (J49:P54) + Action Type Breakdown (J56:P59)
  const matrixHeaders = ['Priority', 'Open', 'In Prog', 'Pending', 'Overdue', 'Closed', 'Total'];
  matrixHeaders.forEach((h, i) => styleTableHeaderCell(capaDashSheet.getCell(49, 10 + i), h));

  PRIORITIES.forEach((pri, idx) => {
    const r = 50 + idx;
    capaDashSheet.getCell(r, 10).value = pri;
    styleFormulaCell(capaDashSheet.getCell(r, 10), 'left', undefined, true);
    CAPA_STATUSES.forEach((st, sIdx) => {
      const cell = capaDashSheet.getCell(r, 11 + sIdx);
      cell.value = { formula: `COUNTIFS(tblCAPA[Priority],$J${r},tblCAPA[Status],"${st}")` };
      styleFormulaCell(cell, 'right', '0');
    });
    const totCell = capaDashSheet.getCell(r, 16);
    totCell.value = { formula: `SUM(K${r}:O${r})` };
    styleFormulaCell(totCell, 'right', '0', true);
  });

  // Matrix Totals Row 54
  capaDashSheet.getCell(54, 10).value = 'Total';
  styleFormulaCell(capaDashSheet.getCell(54, 10), 'left', undefined, true);
  for (let c = 11; c <= 16; c++) {
    const cl = colLetter(c);
    const cell = capaDashSheet.getCell(54, c);
    cell.value = { formula: `SUM(${cl}50:${cl}53)` };
    styleFormulaCell(cell, 'right', '0', true);
  }
  applyBoxBorder(capaDashSheet, 49, 54, 10, 16, NAVY);

  // Action Type & Effectiveness Summary (Rows 56..59, J..P)
  styleTableHeaderCell(capaDashSheet.getCell(56, 10), 'Action Type');
  styleTableHeaderCell(capaDashSheet.getCell(56, 11), 'Total');
  styleTableHeaderCell(capaDashSheet.getCell(56, 12), 'Closed');
  styleTableHeaderCell(capaDashSheet.getCell(56, 13), 'Overdue');
  styleTableHeaderCell(capaDashSheet.getCell(56, 14), 'Avg Days');
  styleTableHeaderCell(capaDashSheet.getCell(56, 15), 'Eff. Yes');
  styleTableHeaderCell(capaDashSheet.getCell(56, 16), 'Recurrence');

  ACTION_TYPES.forEach((at, idx) => {
    const r = 57 + idx;
    capaDashSheet.getCell(r, 10).value = at;
    styleFormulaCell(capaDashSheet.getCell(r, 10), 'left', undefined, true);
    capaDashSheet.getCell(r, 11).value = { formula: `COUNTIFS(tblCAPA[Action Type],$J${r})` };
    styleFormulaCell(capaDashSheet.getCell(r, 11), 'right', '0');
    capaDashSheet.getCell(r, 12).value = { formula: `COUNTIFS(tblCAPA[Action Type],$J${r},tblCAPA[Status],"Closed")` };
    styleFormulaCell(capaDashSheet.getCell(r, 12), 'right', '0');
    capaDashSheet.getCell(r, 13).value = { formula: `COUNTIFS(tblCAPA[Action Type],$J${r},tblCAPA[Status],"Overdue")` };
    styleFormulaCell(capaDashSheet.getCell(r, 13), 'right', '0');
    capaDashSheet.getCell(r, 14).value = { formula: `IFERROR(AVERAGEIFS(tblCAPA[Days Open],tblCAPA[Action Type],$J${r},tblCAPA[Status],"Closed"),0)` };
    styleFormulaCell(capaDashSheet.getCell(r, 14), 'right', '0.0');
    capaDashSheet.getCell(r, 15).value = { formula: `COUNTIFS(tblCAPA[Action Type],$J${r},tblCAPA[Effectiveness Verified],"Yes")` };
    styleFormulaCell(capaDashSheet.getCell(r, 15), 'right', '0');
    capaDashSheet.getCell(r, 16).value = { formula: `COUNTIFS(tblCAPA[Action Type],$J${r},tblCAPA[Recurrence?],"Yes")` };
    styleFormulaCell(capaDashSheet.getCell(r, 16), 'right', '0');
  });
  capaDashSheet.getCell(59, 10).value = 'All CAPAs';
  styleFormulaCell(capaDashSheet.getCell(59, 10), 'left', undefined, true);
  capaDashSheet.getCell(59, 11).value = { formula: 'SUM(K57:K58)' };
  styleFormulaCell(capaDashSheet.getCell(59, 11), 'right', '0', true);
  capaDashSheet.getCell(59, 12).value = { formula: 'SUM(L57:L58)' };
  styleFormulaCell(capaDashSheet.getCell(59, 12), 'right', '0', true);
  capaDashSheet.getCell(59, 13).value = { formula: 'SUM(M57:M58)' };
  styleFormulaCell(capaDashSheet.getCell(59, 13), 'right', '0', true);
  capaDashSheet.getCell(59, 14).value = { formula: 'KPI_Summary!F33' };
  styleFormulaCell(capaDashSheet.getCell(59, 14), 'right', '0.0', true);
  capaDashSheet.getCell(59, 15).value = { formula: 'SUM(O57:O58)' };
  styleFormulaCell(capaDashSheet.getCell(59, 15), 'right', '0', true);
  capaDashSheet.getCell(59, 16).value = { formula: 'SUM(P57:P58)' };
  styleFormulaCell(capaDashSheet.getCell(59, 16), 'right', '0', true);
  applyBoxBorder(capaDashSheet, 56, 59, 10, 16, NAVY);

  applyPrintSetup(capaDashSheet, 'A1:P59', 1);

  // =========================================================================
  // 1. COVER SHEET
  // =========================================================================
  coverSheet.columns = [
    { width: 4 },
    { width: 26 },
    { width: 32 },
    { width: 3 },
    { width: 28 },
    { width: 44 },
  ];

  coverSheet.mergeCells('B2:F2');
  coverSheet.getRow(2).height = 42;
  styleBanner(coverSheet.getCell('B2'), `${dashboardTitle.toUpperCase()} — HSE KPI & CAPA WORKBOOK`, 18, 'left');

  coverSheet.mergeCells('B3:F3');
  coverSheet.getRow(3).height = 24;
  coverSheet.getCell('B3').value = {
    formula: `=cfg_CompanyName&"  —  "&cfg_SiteName&"  |  Reporting Year: "&cfg_Year`,
  };
  coverSheet.getCell('B3').font = { name: 'Calibri', size: 11, bold: true, color: { argb: MID_GREY } };
  coverSheet.getCell('B3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  coverSheet.getCell('B3').alignment = { vertical: 'middle', horizontal: 'left' };

  coverSheet.getRow(4).height = 10;

  // Document Control (B5:C11)
  coverSheet.mergeCells('B5:C5');
  coverSheet.getRow(5).height = 24;
  styleSectionHeader(coverSheet.getCell('B5'), 'DOCUMENT CONTROL');
  const docCtrl: [string, string | { formula: string }][] = [
    ['Workbook Title', dashboardTitle],
    ['Reporting Period', { formula: `=Dashboard!$C$4&" "&cfg_Year` }],
    ['Standard Hours Basis', { formula: `=TEXT(cfg_HoursBasis,"#,##0")&" Hours"` }],
    ['Prepared By', { formula: '=cfg_PreparedBy' }],
    ['Approved By', { formula: '=cfg_ApprovedBy' }],
    [
      'Excel Editability',
      settings.excelProtectionEnabled
        ? 'Protected (password: hse2026)'
        : 'Unlocked (Charts, Cards & Records Editable)',
    ],
  ];
  docCtrl.forEach(([k, v], idx) => {
    const r = 6 + idx;
    coverSheet.getRow(r).height = 20;
    const ck = coverSheet.getCell(r, 2);
    ck.value = k;
    ck.font = { name: 'Calibri', size: 10, bold: true, color: { argb: TEXT_DARK } };
    ck.border = thinBorder();
    const cv = coverSheet.getCell(r, 3);
    cv.value = v;
    styleFormulaCell(cv, 'left');
  });
  applyBoxBorder(coverSheet, 5, 11, 2, 3, NAVY);

  // Legend & How To Use (E5:F11)
  coverSheet.mergeCells('E5:F5');
  styleSectionHeader(coverSheet.getCell('E5'), 'CELL COLOR LEGEND & QUICK START');
  const legendItems: [string, string, string, string][] = [
    ['Manual Input Cell', 'Light Grey (#F2F2F2) — Safe for data entry', LIGHT_GREY, TEXT_DARK],
    ['Automated Formula Cell', 'White (#FFFFFF) — Do not overwrite formulas', WHITE, TEXT_DARK],
    ['On Target Status', 'Green (#2E7D32) — Meets or exceeds target', STATUS_GREEN_BG, WHITE],
    ['Warning Status', 'Amber (#F9A825) — Within threshold tolerance', STATUS_AMBER_BG, 'FF000000'],
    ['Off Target / Overdue', 'Red (#C62828) — Action required', STATUS_RED_BG, WHITE],
    ['How to Reset Sample Data', 'Delete rows 5+ in Data_* tables & enter live rows', WHITE, TEXT_DARK],
  ];
  legendItems.forEach(([lbl, desc, bg, fg], idx) => {
    const r = 6 + idx;
    const cl = coverSheet.getCell(r, 5);
    cl.value = lbl;
    cl.font = { name: 'Calibri', size: 10, bold: true, color: { argb: fg } };
    cl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    cl.border = thinBorder();
    cl.alignment = { vertical: 'middle', horizontal: 'left' };

    const cd = coverSheet.getCell(r, 6);
    cd.value = desc;
    cd.font = { name: 'Calibri', size: 10, color: { argb: TEXT_DARK } };
    cd.border = thinBorder();
    cd.alignment = { vertical: 'middle', horizontal: 'left' };
  });
  applyBoxBorder(coverSheet, 5, 11, 5, 6, NAVY);

  coverSheet.getRow(12).height = 12;

  // Table of Contents (B13:C24) with internal hyperlinks
  coverSheet.mergeCells('B13:C13');
  coverSheet.getRow(13).height = 24;
  styleSectionHeader(coverSheet.getCell('B13'), 'TABLE OF CONTENTS (CLICK TO NAVIGATE)');

  const tocSheets: [string, string][] = [
    ['Dashboard', 'Executive HSE Performance Dashboard'],
    ['CAPA_Dashboard', 'CAPA Analytics & Overdue Watchlist'],
    ['KPI_Summary', 'Monthly & YTD KPI Table + Sparklines'],
    ['Data_Hours', 'Man-Hours & Headcount Register'],
    ['Data_Incidents', 'Incident & Near-Miss Register'],
    ['Data_CAPA', 'Corrective & Preventive Action Register'],
    ['Data_Inspections', 'Inspections, Audits & PPE Observations'],
    ['Data_Training', 'HSE Training Planned vs Completed'],
    ['Settings', 'Company Setup, Targets & Lookup Lists'],
    ['KPI_Definitions', 'Formula Guide, Worked Examples & OSHA Rules'],
    ['Hazard_Pictures', 'Approved Hazard & Safety Evidence Photos'],
  ];

  tocSheets.forEach(([sheetName, desc], idx) => {
    const r = 14 + idx;
    coverSheet.getRow(r).height = 21;
    const cLink = coverSheet.getCell(r, 2);
    cLink.value = { text: sheetName, hyperlink: `#'${sheetName}'!A1` };
    cLink.font = { name: 'Calibri', size: 10, bold: true, underline: true, color: { argb: NAVY } };
    cLink.border = thinBorder();
    cLink.alignment = { vertical: 'middle', horizontal: 'left' };

    const cDesc = coverSheet.getCell(r, 3);
    cDesc.value = desc;
    cDesc.font = { name: 'Calibri', size: 10, color: { argb: TEXT_DARK } };
    cDesc.border = thinBorder();
    cDesc.alignment = { vertical: 'middle', horizontal: 'left' };
  });
  applyBoxBorder(coverSheet, 13, 24, 2, 3, NAVY);

  // 5-Step How to Use Block (E13:F19)
  coverSheet.mergeCells('E13:F13');
  styleSectionHeader(coverSheet.getCell('E13'), 'HOW TO USE THIS WORKBOOK (5 STEPS)');
  const stepsText: [string, string][] = [
    ['Step 1: Configure Settings', 'Open Settings to update Company Name, Site, Year, Hours Basis, and KPI Targets.'],
    ['Step 2: Clear Sample Data', 'In each Data_* sheet, select table rows (row 5+) -> Delete Table Rows.'],
    ['Step 3: Enter Live Records', 'Add rows to Data_* tables (grey cells). Formula columns auto-populate.'],
    ['Step 4: Select Active Month', 'On Dashboard (cell C4), choose the Reporting Month to update all cards & tables.'],
    ['Step 5: Review Overdue CAPAs', 'Use CAPA_Dashboard Watchlist to escalate overdue actions and verify closure.'],
  ];
  stepsText.forEach(([st, desc], idx) => {
    const r = 14 + idx;
    const cs = coverSheet.getCell(r, 5);
    cs.value = st;
    cs.font = { name: 'Calibri', size: 10, bold: true, color: { argb: NAVY } };
    cs.border = thinBorder();
    cs.alignment = { vertical: 'middle', horizontal: 'left' };

    const cd = coverSheet.getCell(r, 6);
    cd.value = desc;
    cd.font = { name: 'Calibri', size: 10, color: { argb: TEXT_DARK } };
    cd.border = thinBorder();
    cd.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  });
  applyBoxBorder(coverSheet, 13, 18, 5, 6, NAVY);

  applyPrintSetup(coverSheet, 'B2:F24', 1);

  // =========================================================================
  // 11. KPI_DEFINITIONS SHEET
  // =========================================================================
  defSheet.columns = [
    { width: 28 }, // KPI Name
    { width: 11 }, // Category
    { width: 38 }, // Definition
    { width: 36 }, // Plain Formula
    { width: 42 }, // Excel Formula
    { width: 13 }, // Unit
    { width: 11 }, // Freq
    { width: 20 }, // Source
    { width: 16 }, // Direction
    { width: 18 }, // Owner
    { width: 40 }, // Interpretation
  ];
  defSheet.mergeCells('A1:K1');
  defSheet.getRow(1).height = 32;
  styleBanner(defSheet.getCell('A1'), 'KPI DEFINITIONS, FORMULAS & OSHA CLASSIFICATION GUIDE', 16);

  defSheet.mergeCells('A3:K3');
  defSheet.getRow(3).height = 22;
  styleSectionHeader(defSheet.getCell('A3'), 'MASTER KPI FORMULA REFERENCE');

  const defHeaders = [
    'KPI Name',
    'Category',
    'Definition',
    'Formula (Plain Text)',
    'Excel Formula Used',
    'Unit',
    'Frequency',
    'Data Source Sheet',
    'Target Direction',
    'Owner',
    'Interpretation Guide',
  ];
  defSheet.getRow(5).height = 26;
  defHeaders.forEach((h, i) => styleTableHeaderCell(defSheet.getCell(5, i + 1), h));

  const allDefRows = [
    ...KPI_DEFINITIONS.map((def) => {
      const ov = formulaOverrides[def.kpiId];
      return {
        name: ov?.name?.trim() || def.name,
        category: def.category,
        definition: def.definition,
        formulaPlain: ov?.formulaExpr?.trim() || def.formulaPlain,
        excelFormula: ov?.formulaExpr?.trim()
          ? translateCustomFormulaToExcel(ov.formulaExpr, 'L', ltifrBasis, helperRowMap)
          : def.excelFormula,
        unit: ov?.unit?.trim() || def.unit,
        frequency: def.frequency,
        dataSource: def.dataSource,
        direction: def.direction,
        owner: def.owner,
        interpretation: def.interpretation,
      };
    }),
    ...customKpis.map((ck) => ({
      name: ck.name,
      category: ck.category,
      definition: `User-defined custom KPI (${ck.id})`,
      formulaPlain: ck.formulaExpr,
      excelFormula: translateCustomFormulaToExcel(ck.formulaExpr, 'L', ltifrBasis, helperRowMap),
      unit: ck.unit,
      frequency: 'Monthly / YTD',
      dataSource: 'Custom Formula',
      direction: ck.direction,
      owner: settings.preparedBy,
      interpretation: 'Custom formula created in Settings & Guide.',
    })),
  ];

  allDefRows.forEach((def, idx) => {
    const r = 6 + idx;
    defSheet.getRow(r).height = 38;
    const vals = [
      def.name,
      def.category,
      def.definition,
      def.formulaPlain,
      def.excelFormula,
      def.unit,
      def.frequency,
      def.dataSource,
      def.direction,
      def.owner,
      def.interpretation,
    ];
    vals.forEach((v, cIdx) => {
      const cell = defSheet.getCell(r, cIdx + 1);
      cell.value = v;
      const align = cIdx === 1 || cIdx === 5 || cIdx === 6 || cIdx === 8 ? 'center' : 'left';
      styleFormulaCell(cell, align, undefined, cIdx === 0);
      cell.alignment = { vertical: 'middle', horizontal: align, wrapText: true };
    });
  });

  // Worked Examples Table
  const exStart = 6 + allDefRows.length + 2;
  defSheet.mergeCells(`A${exStart}:K${exStart}`);
  defSheet.getRow(exStart).height = 22;
  styleSectionHeader(defSheet.getCell(exStart, 1), 'WORKED CALCULATION EXAMPLES');

  defSheet.getRow(exStart + 1).height = 22;
  styleTableHeaderCell(defSheet.getCell(exStart + 1, 1), 'KPI Name');
  styleTableHeaderCell(defSheet.getCell(exStart + 1, 2), 'Category');
  styleTableHeaderCell(defSheet.getCell(exStart + 1, 3), 'Worked Example with Numbers');
  const workedIds = ['KPI-06', 'KPI-05', 'KPI-07', 'KPI-08', 'KPI-25', 'KPI-26', 'KPI-28'];
  workedIds.forEach((id, idx) => {
    const found = KPI_DEFINITIONS.find((d) => d.kpiId === id)!;
    const r = exStart + 2 + idx;
    defSheet.getRow(r).height = 24;
    defSheet.getCell(r, 1).value = found.name;
    styleFormulaCell(defSheet.getCell(r, 1), 'left', undefined, true);
    defSheet.getCell(r, 2).value = found.category;
    styleFormulaCell(defSheet.getCell(r, 2), 'center');
    defSheet.getCell(r, 3).value = found.workedExample;
    styleFormulaCell(defSheet.getCell(r, 3), 'left');
  });

  // OSHA-style Classification Guide
  const oshaStart = exStart + workedIds.length + 3;
  defSheet.mergeCells(`A${oshaStart}:K${oshaStart}`);
  defSheet.getRow(oshaStart).height = 22;
  styleSectionHeader(defSheet.getCell(oshaStart, 1), 'OSHA-STYLE RECORDABLE CASE CLASSIFICATION RULES');
  defSheet.getRow(oshaStart + 1).height = 22;
  styleTableHeaderCell(defSheet.getCell(oshaStart + 1, 1), 'Event Type');
  styleTableHeaderCell(defSheet.getCell(oshaStart + 1, 2), 'Recordable?');
  styleTableHeaderCell(defSheet.getCell(oshaStart + 1, 3), 'LTI?');
  styleTableHeaderCell(defSheet.getCell(oshaStart + 1, 4), 'DART?');
  styleTableHeaderCell(defSheet.getCell(oshaStart + 1, 5), 'Classification Notes');

  const classRules: [string, string, string, string, string][] = [
    ['Fatality', 'Yes', 'Yes', 'Yes', 'Work-related death; counts in TRIR, LTIFR, and DART.'],
    ['Lost Time Injury', 'Yes', 'Yes', 'Yes', 'Days away from work beyond day of injury; counts in TRIR, LTIFR, DART.'],
    ['Restricted Work Case', 'Yes', 'No', 'Yes', 'Restricted duty or job transfer; counts in TRIR and DART.'],
    ['Medical Treatment Case', 'Yes', 'No', 'No', 'Medical care beyond first aid; counts in TRIR only.'],
    ['First Aid Case', 'No', 'No', 'No', 'Minor first aid only; non-recordable.'],
    ['Near Miss', 'No', 'No', 'No', 'Leading indicator; hazard without injury/damage.'],
    ['Property Damage / Spill / Fire', 'No', 'No', 'No', 'Asset/environmental event unless accompanied by an injury row.'],
  ];
  classRules.forEach(([et, rec, lti, dart, note], idx) => {
    const r = oshaStart + 2 + idx;
    defSheet.getRow(r).height = 22;
    [et, rec, lti, dart, note].forEach((v, ci) => {
      const cell = defSheet.getCell(r, ci + 1);
      cell.value = v;
      styleFormulaCell(cell, ci >= 1 && ci <= 3 ? 'center' : 'left', undefined, ci === 0);
    });
  });

  applyPrintSetup(defSheet, `A1:K${oshaStart + classRules.length + 1}`, 0);

  // =========================================================================
  // 12. HAZARD_PICTURES SHEET (Approved Evidence Photos Embedded in Excel)
  // =========================================================================
  picturesSheet.columns = [
    { width: 15 }, // A: Pic ID
    { width: 20 }, // B: Category
    { width: 16 }, // C: Department
    { width: 16 }, // D: Linked Ref
    { width: 26 }, // E: Title / Caption
    { width: 18 }, // F: Uploaded By
    { width: 18 }, // G: Approved By
    { width: 13 }, // H: Date
    { width: 32 }, // I: Notes / Observations
    { width: 28 }, // J: Embedded Evidence Photo
  ];

  picturesSheet.mergeCells('A1:J1');
  picturesSheet.getRow(1).height = 32;
  styleBanner(
    picturesSheet.getCell('A1'),
    'APPROVED HAZARD REPORTING & HSE EVIDENCE PICTURES',
    16
  );

  picturesSheet.mergeCells('A2:J2');
  picturesSheet.getRow(2).height = 20;
  const picSub = picturesSheet.getCell('A2');
  picSub.value =
    'Only Admin-approved field photos merged into the master register are embedded below.';
  picSub.font = { name: 'Calibri', size: 10, italic: true, color: { argb: TEXT_MUTED } };
  picSub.alignment = { vertical: 'middle', horizontal: 'left' };

  const picHeaders = [
    'Pic ID',
    'Category',
    'Department',
    'Linked Ref',
    'Title / Caption',
    'Uploaded By',
    'Approved By',
    'Date',
    'Notes / Observations',
    'Embedded Evidence Photo',
  ];
  picturesSheet.getRow(4).height = 26;
  picHeaders.forEach((h, i) => styleTableHeaderCell(picturesSheet.getCell(4, i + 1), h));

  const approvedPics = Array.isArray(dataset.pictures) ? dataset.pictures : [];
  if (approvedPics.length === 0) {
    picturesSheet.mergeCells('A5:J5');
    picturesSheet.getRow(5).height = 28;
    const emptyCell = picturesSheet.getCell('A5');
    emptyCell.value =
      'No approved hazard or evidence photos attached yet. Upload photos in the Pictures tab and approve via Admin to include them in this sheet.';
    styleFormulaCell(emptyCell, 'center');
    applyPrintSetup(picturesSheet, 'A1:J6', 0);
  } else {
    approvedPics.forEach((pic, idx) => {
      const r = 5 + idx;
      picturesSheet.getRow(r).height = 105;
      const vals = [
        pic.id,
        pic.category,
        pic.department,
        pic.linkedRef || '-',
        pic.title || pic.id,
        `${pic.uploadedByName} (${pic.uploadedByUserId})`,
        pic.approvedBy || 'Admin',
        (pic.approvedAt || pic.createdAt || '').slice(0, 10),
        pic.notes || '-',
        '',
      ];
      vals.forEach((val, ci) => {
        const cell = picturesSheet.getCell(r, ci + 1);
        cell.value = val;
        const align: 'left' | 'center' =
          ci === 0 || ci === 3 || ci === 7 ? 'center' : 'left';
        styleFormulaCell(cell, align, undefined, ci === 0);
        cell.alignment = { vertical: 'middle', horizontal: align, wrapText: true };
      });

      const dataUrl = pic.dataUrl || '';
      const imgMatch = /^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
      if (imgMatch) {
        try {
          const ext = imgMatch[1].toLowerCase() === 'png' ? 'png' : 'jpeg';
          const imageId = wb.addImage({
            base64: imgMatch[2],
            extension: ext,
          });
          picturesSheet.addImage(imageId, {
            tl: { col: 9, row: r - 1 },
            ext: { width: 175, height: 125 },
            editAs: 'oneCell',
          });
        } catch {
          const fallbackCell = picturesSheet.getCell(r, 10);
          fallbackCell.value = pic.blobUrl || pic.title || 'Image unavailable';
          styleFormulaCell(fallbackCell, 'center');
        }
      } else {
        const linkCell = picturesSheet.getCell(r, 10);
        linkCell.value = pic.blobUrl || pic.title || 'Attached in web portal';
        styleFormulaCell(linkCell, 'center');
      }
    });
    applyPrintSetup(picturesSheet, `A1:J${5 + approvedPics.length - 1}`, 0);
  }

  // =========================================================================
  // SHEET PROTECTION (Optional — unlocked by default so charts/records edit freely)
  // =========================================================================
  if (settings.excelProtectionEnabled) {
    await dashSheet.protect('hse2026', {
      selectLockedCells: true,
      selectUnlockedCells: true,
    });
    await capaDashSheet.protect('hse2026', {
      selectLockedCells: true,
      selectUnlockedCells: true,
    });
    await kpiSummarySheet.protect('hse2026', {
      selectLockedCells: true,
      selectUnlockedCells: true,
      autoFilter: true,
      sort: true,
    });
    await defSheet.protect('hse2026', {
      selectLockedCells: true,
      selectUnlockedCells: true,
      autoFilter: true,
      sort: true,
    });
  }

  // Write raw ExcelJS buffer
  const rawBuffer = await wb.xlsx.writeBuffer();

  // =========================================================================
  // NATIVE EXCEL CHARTS & SPARKLINES INJECTION
  // =========================================================================
  const rDeptIncEnd = rDeptIncStart + depts.length - 1;
  const rSevEnd = rSevStart + SEVERITIES.length - 1;
  const rAgingEnd = rAgingStart + 3;
  const rPriEnd = rPriStart + PRIORITIES.length - 1;
  const rSrcEnd = rSrcStart + capaSources.length - 1;
  const rCapaDeptEnd = rCapaDeptStart + depts.length - 1;

  const charts: NativeChartSpec[] = [
    // Dashboard (6 charts)
    {
      sheetName: 'Dashboard',
      title: 'Monthly TRIR & LTIFR vs Target',
      type: 'line',
      xAxisTitle: 'Month',
      yAxisTitle: 'Rate',
      numFormat: '0.00',
      showLegend: true,
      series: [
        {
          name: 'TRIR',
          catFormula: 'KPI_Summary!$L$5:$W$5',
          valFormula: 'KPI_Summary!$L$11:$W$11',
          colorHex: '1F2A44',
        },
        {
          name: 'LTIFR',
          catFormula: 'KPI_Summary!$L$5:$W$5',
          valFormula: 'KPI_Summary!$L$10:$W$10',
          colorHex: '7F7F7F',
        },
        {
          name: 'TRIR Target',
          catFormula: 'KPI_Summary!$L$5:$W$5',
          valFormula: `KPI_Summary!$L$${rTrirTgt}:$W$${rTrirTgt}`,
          colorHex: '595959',
          dashed: true,
        },
      ],
      anchor: { fromCol: 0, fromRow: 18, toCol: 9, toRow: 31 },
    },
    {
      sheetName: 'Dashboard',
      title: 'Incidents by Type (Monthly)',
      type: 'col',
      xAxisTitle: 'Month',
      yAxisTitle: 'Count',
      numFormat: '0',
      showLegend: true,
      series: [
        {
          name: 'Recordables',
          catFormula: 'KPI_Summary!$L$5:$W$5',
          valFormula: `KPI_Summary!$L$${rMonthlyRec}:$W$${rMonthlyRec}`,
          colorHex: '1F2A44',
        },
        {
          name: 'First Aid',
          catFormula: 'KPI_Summary!$L$5:$W$5',
          valFormula: 'KPI_Summary!$L$15:$W$15',
          colorHex: '595959',
        },
        {
          name: 'Near Miss',
          catFormula: 'KPI_Summary!$L$5:$W$5',
          valFormula: 'KPI_Summary!$L$19:$W$19',
          colorHex: 'A6A6A6',
        },
      ],
      anchor: { fromCol: 9, fromRow: 18, toCol: 18, toRow: 31 },
    },
    {
      sheetName: 'Dashboard',
      title: 'Incidents by Department (YTD)',
      type: 'bar',
      xAxisTitle: 'Department',
      yAxisTitle: 'YTD Count',
      numFormat: '0',
      showDataLabels: true,
      showLegend: true,
      series: [
        {
          name: 'All Incidents',
          catFormula: `KPI_Summary!$C$${rDeptIncStart}:$C$${rDeptIncEnd}`,
          valFormula: `KPI_Summary!$E$${rDeptIncStart}:$E$${rDeptIncEnd}`,
          colorHex: '1F2A44',
        },
        {
          name: 'Recordables',
          catFormula: `KPI_Summary!$C$${rDeptIncStart}:$C$${rDeptIncEnd}`,
          valFormula: `KPI_Summary!$F$${rDeptIncStart}:$F$${rDeptIncEnd}`,
          colorHex: '8C8C8C',
        },
      ],
      anchor: { fromCol: 0, fromRow: 31, toCol: 9, toRow: 44 },
    },
    {
      sheetName: 'Dashboard',
      title: 'Total Man-Hours Worked by Month',
      type: 'col',
      xAxisTitle: 'Month',
      yAxisTitle: 'Hours',
      numFormat: '#,##0',
      showLegend: false,
      series: [
        {
          name: 'Man-Hours',
          catFormula: 'KPI_Summary!$L$5:$W$5',
          valFormula: 'KPI_Summary!$L$6:$W$6',
          colorHex: '1F2A44',
        },
      ],
      anchor: { fromCol: 9, fromRow: 31, toCol: 18, toRow: 44 },
    },
    {
      sheetName: 'Dashboard',
      title: 'Leading vs Lagging Trend (Near Misses vs Recordables)',
      type: 'line',
      xAxisTitle: 'Month',
      yAxisTitle: 'Count',
      numFormat: '0',
      showLegend: true,
      series: [
        {
          name: 'Near Misses (Leading)',
          catFormula: 'KPI_Summary!$L$5:$W$5',
          valFormula: 'KPI_Summary!$L$19:$W$19',
          colorHex: '1F2A44',
        },
        {
          name: 'Recordables (Lagging)',
          catFormula: 'KPI_Summary!$L$5:$W$5',
          valFormula: `KPI_Summary!$L$${rMonthlyRec}:$W$${rMonthlyRec}`,
          colorHex: '7F7F7F',
        },
      ],
      anchor: { fromCol: 0, fromRow: 44, toCol: 9, toRow: 57 },
    },
    {
      sheetName: 'Dashboard',
      title: 'Incident Severity Distribution (YTD)',
      type: 'bar',
      xAxisTitle: 'Severity',
      yAxisTitle: 'Count',
      numFormat: '0',
      showDataLabels: true,
      showLegend: false,
      series: [
        {
          name: 'YTD Count',
          catFormula: `KPI_Summary!$C$${rSevStart}:$C$${rSevEnd}`,
          valFormula: `KPI_Summary!$D$${rSevStart}:$D$${rSevEnd}`,
          colorHex: '595959',
        },
      ],
      anchor: { fromCol: 9, fromRow: 44, toCol: 18, toRow: 57 },
    },

    // CAPA_Dashboard (6 charts)
    {
      sheetName: 'CAPA_Dashboard',
      title: 'Cumulative CAPA Status by Month (Closed vs Active)',
      type: 'stackedCol',
      xAxisTitle: 'Month',
      yAxisTitle: 'CAPAs',
      numFormat: '0',
      showLegend: true,
      series: [
        {
          name: 'Closed',
          catFormula: 'KPI_Summary!$L$5:$W$5',
          valFormula: 'KPI_Summary!$L$28:$W$28',
          colorHex: '1F2A44',
        },
        {
          name: 'Active (Open)',
          catFormula: 'KPI_Summary!$L$5:$W$5',
          valFormula: 'KPI_Summary!$L$27:$W$27',
          colorHex: 'A6A6A6',
        },
      ],
      anchor: { fromCol: 0, fromRow: 10, toCol: 8, toRow: 22 },
    },
    {
      sheetName: 'CAPA_Dashboard',
      title: 'CAPA Aging Buckets (Active CAPAs)',
      type: 'col',
      xAxisTitle: 'Days Open',
      yAxisTitle: 'Count',
      numFormat: '0',
      showDataLabels: true,
      showLegend: false,
      series: [
        {
          name: 'Active CAPAs',
          catFormula: `KPI_Summary!$C$${rAgingStart}:$C$${rAgingEnd}`,
          valFormula: `KPI_Summary!$D$${rAgingStart}:$D$${rAgingEnd}`,
          colorHex: '1F2A44',
        },
      ],
      anchor: { fromCol: 8, fromRow: 10, toCol: 16, toRow: 22 },
    },
    {
      sheetName: 'CAPA_Dashboard',
      title: 'CAPAs by Priority',
      type: 'bar',
      xAxisTitle: 'Priority',
      yAxisTitle: 'Count',
      numFormat: '0',
      showDataLabels: true,
      showLegend: false,
      series: [
        {
          name: 'CAPAs',
          catFormula: `KPI_Summary!$C$${rPriStart}:$C$${rPriEnd}`,
          valFormula: `KPI_Summary!$D$${rPriStart}:$D$${rPriEnd}`,
          colorHex: '1F2A44',
        },
      ],
      anchor: { fromCol: 0, fromRow: 22, toCol: 8, toRow: 34 },
    },
    {
      sheetName: 'CAPA_Dashboard',
      title: 'CAPAs by Source',
      type: 'bar',
      xAxisTitle: 'Source',
      yAxisTitle: 'Count',
      numFormat: '0',
      showDataLabels: true,
      showLegend: false,
      series: [
        {
          name: 'CAPAs',
          catFormula: `KPI_Summary!$C$${rSrcStart}:$C$${rSrcEnd}`,
          valFormula: `KPI_Summary!$D$${rSrcStart}:$D$${rSrcEnd}`,
          colorHex: '595959',
        },
      ],
      anchor: { fromCol: 8, fromRow: 22, toCol: 16, toRow: 34 },
    },
    {
      sheetName: 'CAPA_Dashboard',
      title: 'Open vs Overdue CAPAs by Department',
      type: 'bar',
      xAxisTitle: 'Department',
      yAxisTitle: 'Count',
      numFormat: '0',
      showDataLabels: true,
      showLegend: true,
      series: [
        {
          name: 'Open (Active)',
          catFormula: `KPI_Summary!$C$${rCapaDeptStart}:$C$${rCapaDeptEnd}`,
          valFormula: `KPI_Summary!$D$${rCapaDeptStart}:$D$${rCapaDeptEnd}`,
          colorHex: '1F2A44',
        },
        {
          name: 'Overdue',
          catFormula: `KPI_Summary!$C$${rCapaDeptStart}:$C$${rCapaDeptEnd}`,
          valFormula: `KPI_Summary!$E$${rCapaDeptStart}:$E$${rCapaDeptEnd}`,
          colorHex: '8C8C8C',
        },
      ],
      anchor: { fromCol: 0, fromRow: 34, toCol: 8, toRow: 46 },
    },
    {
      sheetName: 'CAPA_Dashboard',
      title: 'Monthly CAPAs Raised vs Closed',
      type: 'line',
      xAxisTitle: 'Month',
      yAxisTitle: 'CAPAs',
      numFormat: '0',
      showLegend: true,
      series: [
        {
          name: 'Raised',
          catFormula: 'KPI_Summary!$L$5:$W$5',
          valFormula: `KPI_Summary!$L$${rMonthlyCapaRaised}:$W$${rMonthlyCapaRaised}`,
          colorHex: '1F2A44',
        },
        {
          name: 'Closed',
          catFormula: 'KPI_Summary!$L$5:$W$5',
          valFormula: `KPI_Summary!$L$${rMonthlyCapaClosed}:$W$${rMonthlyCapaClosed}`,
          colorHex: '7F7F7F',
        },
      ],
      anchor: { fromCol: 8, fromRow: 34, toCol: 16, toRow: 46 },
    },
  ];

  // Fix 0-based anchor row offsets cleanly so charts sit inside bordered boxes
  const alignedCharts: NativeChartSpec[] = charts.map((ch) => ({
    ...ch,
    anchor: {
      ...ch.anchor,
      fromRow: ch.anchor.fromRow,
      toRow: ch.anchor.toRow,
    },
  }));

  return injectNativeChartsAndSparklines(
    Buffer.from(rawBuffer),
    alignedCharts,
    'KPI_Summary',
    sparklines
  );
}
