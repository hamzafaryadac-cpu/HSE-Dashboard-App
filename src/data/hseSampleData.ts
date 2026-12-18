import type { ApprovedPicture } from '../types/collaboration.ts';

export type MonthCode =
  | 'Jan'
  | 'Feb'
  | 'Mar'
  | 'Apr'
  | 'May'
  | 'Jun'
  | 'Jul'
  | 'Aug'
  | 'Sep'
  | 'Oct'
  | 'Nov'
  | 'Dec';

export const MONTHS: MonthCode[] = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const DEPARTMENTS = [
  'Production',
  'Maintenance',
  'Warehouse',
  'Quality',
  'Logistics',
] as const;

export const EVENT_TYPES = [
  'Fatality',
  'Lost Time Injury',
  'Restricted Work Case',
  'Medical Treatment Case',
  'First Aid Case',
  'Near Miss',
  'Property Damage',
  'Environmental Spill',
  'Fire',
] as const;

export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'] as const;
export const PERSON_TYPES = ['Employee', 'Contractor'] as const;
export const ROOT_CAUSES = [
  'Procedure Non-Compliance',
  'Equipment / Guarding Failure',
  'PPE / Ergonomics',
  'Housekeeping / Slip-Trip',
  'Training / Competency Gap',
  'Communication / Handover',
  'Environmental / Spill Control',
] as const;
export const INV_STATUSES = ['Open', 'In Progress', 'Completed', 'Closed'] as const;

export const CAPA_SOURCES = [
  'Incident',
  'Audit',
  'Inspection',
  'Near Miss',
  'Management Review',
  'Regulatory',
] as const;
export const ACTION_TYPES = ['Corrective', 'Preventive'] as const;
export const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'] as const;
export const CAPA_STATUSES = [
  'Open',
  'In Progress',
  'Pending Verification',
  'Closed',
  'Overdue',
] as const;
export const OWNERS = [
  'J. Miller',
  'S. Patel',
  'R. Chen',
  'M. Alvarez',
  'K. Brooks',
  'D. Kowalski',
] as const;
export const INSPECTION_TYPES = [
  'Planned Inspection',
  'Audit',
  'Safety Observation',
  'Management Walkthrough',
] as const;

export interface HoursRow {
  month: MonthCode;
  department: string;
  averageHeadcount: number;
  totalManHours: number;
  overtimeHours: number;
  contractorManHours: number;
  responsibility?: string;
}

export interface IncidentRow {
  id: string;
  date: string; // YYYY-MM-DD
  department: string;
  location: string;
  eventType: (typeof EVENT_TYPES)[number];
  severity: (typeof SEVERITIES)[number];
  personType: (typeof PERSON_TYPES)[number];
  lostDays: number;
  restrictedDays: number;
  rootCauseCategory: string;
  investigationStatus: (typeof INV_STATUSES)[number];
  linkedCapaId: string;
  responsibility?: string;
}

export interface CapaRow {
  id: string;
  source: (typeof CAPA_SOURCES)[number];
  sourceReference: string;
  department: string;
  actionType: (typeof ACTION_TYPES)[number];
  description: string;
  priority: (typeof PRIORITIES)[number];
  owner: string;
  dateRaised: string; // YYYY-MM-DD
  targetDate: string; // YYYY-MM-DD
  actualClosureDate: string; // YYYY-MM-DD or ''
  effectivenessVerified: 'Yes' | 'No' | 'Pending';
  effectivenessVerificationDate: string; // YYYY-MM-DD or ''
  recurrence: 'Yes' | 'No';
  responsibility?: string;
}

export interface InspectionRow {
  date: string; // YYYY-MM-DD
  department: string;
  type: (typeof INSPECTION_TYPES)[number];
  planned: 'Y' | 'N';
  completed: 'Y' | 'N';
  findingsRaised: number;
  findingsClosed: number;
  ppeCompliantObservations: number;
  totalObservations: number;
  riskLevel: (typeof SEVERITIES)[number];
  responsibility?: string;
}

export interface TrainingRow {
  month: MonthCode;
  department: string;
  trainingsPlanned: number;
  trainingsCompleted: number;
  employeesRequired: number;
  employeesTrained: number;
  responsibility?: string;
}

export interface WorkbookTargets {
  fatalities: number;
  ltiCount: number;
  ltifr: number;
  trir: number;
  dartRate: number;
  severityRate: number;
  daysSinceLastLti: number;
  nearMissRatio: number;
  obsPer100: number;
  inspectionCompletionPct: number;
  findingsClosurePct: number;
  trainingCompliancePct: number;
  ppeCompliancePct: number;
  capaClosureRatePct: number;
  capaOnTimeRatePct: number;
  overdueCapaPct: number;
  avgClosureDays: number;
  capaEffectivenessPct: number;
  repeatIncidentRatePct: number;
}

export interface CustomKpiDef {
  id: string;
  name: string;
  category: 'Lagging' | 'Leading' | 'CAPA' | 'Custom';
  unit: string;
  formulaExpr: string; // e.g. "(OvertimeHours / ManHours) * 100"
  target: number | null;
  direction: 'Lower is better' | 'Higher is better' | 'Informational';
  numFmt: '0.00' | '0.0' | '0' | '#,##0' | '0.0%';
}

export interface KpiFormulaOverride {
  name?: string;
  formulaExpr?: string;
  unit?: string;
}

export interface CustomLookupLists {
  departments: string[];
  owners: string[];
  rootCauses: string[];
  capaSources: string[];
}

export type CorporateThemeId = 'navy';

export interface WorkbookSettings {
  dashboardTitle: string;
  companyName: string;
  siteName: string;
  reportingYear: number;
  reportingMonth: MonthCode;
  standardHoursBasis: 200000 | 1000000;
  ltifrBasis: 1000000 | 200000;
  currency: string;
  preparedBy: string;
  approvedBy: string;
  asOfMode: 'Reporting Month End' | 'Today';
  warningThresholdPct: number; // e.g., 0.10 = 10%
  excelProtectionEnabled: boolean; // false = fully editable charts & records in Excel
  uiTheme?: CorporateThemeId;
  targets: WorkbookTargets;
  customLists: CustomLookupLists;
  kpiFormulaOverrides: Record<string, KpiFormulaOverride>;
  customKpis: CustomKpiDef[];
}

export interface WorkbookDataset {
  settings: WorkbookSettings;
  hours: HoursRow[];
  incidents: IncidentRow[];
  capas: CapaRow[];
  inspections: InspectionRow[];
  training: TrainingRow[];
  pictures?: ApprovedPicture[];
}

export const DEFAULT_SETTINGS: WorkbookSettings = {
  dashboardTitle: 'ITSWF Dashboard',
  companyName: 'Apex Industrial Manufacturing Ltd.',
  siteName: 'Plant 01 - North Manufacturing Complex',
  reportingYear: 2026,
  reportingMonth: 'Dec',
  standardHoursBasis: 200000,
  ltifrBasis: 1000000,
  currency: 'USD',
  preparedBy: 'HSE Performance & Compliance Team',
  approvedBy: 'VP Health, Safety & Environment',
  asOfMode: 'Reporting Month End',
  warningThresholdPct: 0.1,
  excelProtectionEnabled: false,
  uiTheme: 'navy',
  targets: {
    fatalities: 0,
    ltiCount: 0,
    ltifr: 0.3,
    trir: 0.5,
    dartRate: 0.35,
    severityRate: 5.0,
    daysSinceLastLti: 90,
    nearMissRatio: 5.0,
    obsPer100: 25.0,
    inspectionCompletionPct: 1.0,
    findingsClosurePct: 0.9,
    trainingCompliancePct: 0.95,
    ppeCompliancePct: 0.98,
    capaClosureRatePct: 0.9,
    capaOnTimeRatePct: 0.85,
    overdueCapaPct: 0.1,
    avgClosureDays: 30,
    capaEffectivenessPct: 0.95,
    repeatIncidentRatePct: 0.02,
  },
  customLists: {
    departments: [...DEPARTMENTS],
    owners: [...OWNERS],
    rootCauses: [...ROOT_CAUSES],
    capaSources: [...CAPA_SOURCES],
  },
  kpiFormulaOverrides: {},
  customKpis: [
    {
      id: 'CUST-01',
      name: 'Overtime Hour Share %',
      category: 'Custom',
      unit: '%',
      formulaExpr: 'OvertimeHours / ManHours',
      target: 0.1,
      direction: 'Lower is better',
      numFmt: '0.0%',
    },
    {
      id: 'CUST-02',
      name: 'Contractor Hour Share %',
      category: 'Custom',
      unit: '%',
      formulaExpr: 'ContractorHours / ManHours',
      target: 0.15,
      direction: 'Informational',
      numFmt: '0.0%',
    },
  ],
};

export function defaultResponsibilityForDept(department: string): string {
  const map: Record<string, string> = {
    Production: 'J. Miller / Production Section',
    Maintenance: 'R. Chen / Maintenance Section',
    Warehouse: 'K. Brooks / Warehouse Section',
    Quality: 'D. Kowalski / Quality Section',
    Logistics: 'M. Alvarez / Logistics Section',
  };
  return map[department] || `${department} Section Lead`;
}

function generateHoursData(): HoursRow[] {
  const deptBase: Record<string, { hc: number; hrsPerHc: number; otRatio: number; contractorRatio: number }> = {
    Production: { hc: 240, hrsPerHc: 174, otRatio: 0.08, contractorRatio: 0.05 },
    Maintenance: { hc: 75, hrsPerHc: 178, otRatio: 0.12, contractorRatio: 0.22 },
    Warehouse: { hc: 110, hrsPerHc: 170, otRatio: 0.06, contractorRatio: 0.04 },
    Quality: { hc: 55, hrsPerHc: 168, otRatio: 0.03, contractorRatio: 0.02 },
    Logistics: { hc: 70, hrsPerHc: 172, otRatio: 0.07, contractorRatio: 0.15 },
  };
  const seasonalFactor = [0.96, 0.94, 1.0, 1.01, 1.02, 1.04, 1.03, 1.01, 1.05, 1.06, 1.03, 0.97];
  const rows: HoursRow[] = [];

  MONTHS.forEach((month, mIdx) => {
    const sf = seasonalFactor[mIdx];
    DEPARTMENTS.forEach((dept, dIdx) => {
      const cfg = deptBase[dept];
      const hc = Math.round(cfg.hc * (0.98 + ((mIdx + dIdx) % 5) * 0.01));
      const baseHours = Math.round(hc * cfg.hrsPerHc * sf);
      const overtime = Math.round(baseHours * cfg.otRatio * (0.9 + (mIdx % 3) * 0.1));
      const contractor = Math.round(baseHours * cfg.contractorRatio);
      rows.push({
        month,
        department: dept,
        averageHeadcount: hc,
        totalManHours: baseHours + overtime + contractor,
        overtimeHours: overtime,
        contractorManHours: contractor,
        responsibility: defaultResponsibilityForDept(dept),
      });
    });
  });

  return rows;
}

const SAMPLE_INCIDENTS: IncidentRow[] = [
  // Jan (5)
  { id: 'INC-2026-001', date: '2026-01-08', department: 'Production', location: 'Line 2 Packaging', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-001' },
  { id: 'INC-2026-002', date: '2026-01-14', department: 'Maintenance', location: 'Boiler Room B', eventType: 'First Aid Case', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'PPE / Ergonomics', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-003', date: '2026-01-19', department: 'Warehouse', location: 'Bay 4 Loading Dock', eventType: 'Near Miss', severity: 'Medium', personType: 'Contractor', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Communication / Handover', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-002' },
  { id: 'INC-2026-004', date: '2026-01-23', department: 'Production', location: 'CNC Cell 5', eventType: 'Medical Treatment Case', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Equipment / Guarding Failure', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-003' },
  { id: 'INC-2026-005', date: '2026-01-29', department: 'Logistics', location: 'East Yard Gate', eventType: 'Property Damage', severity: 'Medium', personType: 'Contractor', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Procedure Non-Compliance', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-004' },

  // Feb (5) - Includes LTI #1
  { id: 'INC-2026-006', date: '2026-02-04', department: 'Quality', location: 'Wet Lab 1', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'PPE / Ergonomics', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-007', date: '2026-02-11', department: 'Maintenance', location: 'Substation 2', eventType: 'Lost Time Injury', severity: 'High', personType: 'Employee', lostDays: 12, restrictedDays: 6, rootCauseCategory: 'Procedure Non-Compliance', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-005' },
  { id: 'INC-2026-008', date: '2026-02-17', department: 'Warehouse', location: 'Aisle 11 Racking', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-009', date: '2026-02-22', department: 'Production', location: 'Press Line 1', eventType: 'First Aid Case', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'PPE / Ergonomics', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-010', date: '2026-02-26', department: 'Logistics', location: 'Fueling Station', eventType: 'Environmental Spill', severity: 'Medium', personType: 'Contractor', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Environmental / Spill Control', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-007' },

  // Mar (5)
  { id: 'INC-2026-011', date: '2026-03-03', department: 'Production', location: 'Assembly Line 3', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-012', date: '2026-03-09', department: 'Warehouse', location: 'Cold Storage B', eventType: 'Restricted Work Case', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 8, rootCauseCategory: 'PPE / Ergonomics', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-009' },
  { id: 'INC-2026-013', date: '2026-03-15', department: 'Maintenance', location: 'Compressor Deck', eventType: 'Near Miss', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Equipment / Guarding Failure', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-010' },
  { id: 'INC-2026-014', date: '2026-03-21', department: 'Quality', location: 'Inspection Bay 2', eventType: 'First Aid Case', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-015', date: '2026-03-27', department: 'Production', location: 'Extruder 4', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Training / Competency Gap', investigationStatus: 'Closed', linkedCapaId: '-' },

  // Apr (5)
  { id: 'INC-2026-016', date: '2026-04-05', department: 'Logistics', location: 'North Dispatch', eventType: 'Near Miss', severity: 'Low', personType: 'Contractor', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Communication / Handover', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-017', date: '2026-04-11', department: 'Production', location: 'Stamping Bay 2', eventType: 'Medical Treatment Case', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Equipment / Guarding Failure', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-013' },
  { id: 'INC-2026-018', date: '2026-04-16', department: 'Maintenance', location: 'Welding Shop', eventType: 'Fire', severity: 'High', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Procedure Non-Compliance', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-014' },
  { id: 'INC-2026-019', date: '2026-04-21', department: 'Warehouse', location: 'Receiving Dock 1', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-020', date: '2026-04-28', department: 'Production', location: 'Line 1 Robotics', eventType: 'First Aid Case', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'PPE / Ergonomics', investigationStatus: 'Closed', linkedCapaId: '-' },

  // May (5)
  { id: 'INC-2026-021', date: '2026-05-04', department: 'Quality', location: 'Calibration Room', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-022', date: '2026-05-10', department: 'Warehouse', location: 'Pallet Zone C', eventType: 'Property Damage', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Training / Competency Gap', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-016' },
  { id: 'INC-2026-023', date: '2026-05-15', department: 'Production', location: 'Coating Booth 2', eventType: 'Near Miss', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Procedure Non-Compliance', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-017' },
  { id: 'INC-2026-024', date: '2026-05-22', department: 'Maintenance', location: 'Chiller Plant', eventType: 'First Aid Case', severity: 'Low', personType: 'Contractor', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'PPE / Ergonomics', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-025', date: '2026-05-29', department: 'Logistics', location: 'Dock 6', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Communication / Handover', investigationStatus: 'Closed', linkedCapaId: '-' },

  // Jun (5)
  { id: 'INC-2026-026', date: '2026-06-03', department: 'Production', location: 'Molding Press 6', eventType: 'Restricted Work Case', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 5, rootCauseCategory: 'PPE / Ergonomics', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-019' },
  { id: 'INC-2026-027', date: '2026-06-09', department: 'Maintenance', location: 'Roof HVAC Unit 3', eventType: 'Near Miss', severity: 'High', personType: 'Contractor', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Procedure Non-Compliance', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-020' },
  { id: 'INC-2026-028', date: '2026-06-14', department: 'Warehouse', location: 'Mezzanine 2', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-029', date: '2026-06-20', department: 'Production', location: 'Line 4 Conveyor', eventType: 'First Aid Case', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Equipment / Guarding Failure', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-030', date: '2026-06-27', department: 'Logistics', location: 'Chemical Shed', eventType: 'Environmental Spill', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Environmental / Spill Control', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-022' },

  // Jul (5)
  { id: 'INC-2026-031', date: '2026-07-04', department: 'Production', location: 'CNC Cell 2', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-032', date: '2026-07-11', department: 'Quality', location: 'Metallurgy Lab', eventType: 'First Aid Case', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'PPE / Ergonomics', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-033', date: '2026-07-17', department: 'Warehouse', location: 'Forklift Charging Bay', eventType: 'Near Miss', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Procedure Non-Compliance', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-024' },
  { id: 'INC-2026-034', date: '2026-07-23', department: 'Maintenance', location: 'Pipe Rack West', eventType: 'Medical Treatment Case', severity: 'Medium', personType: 'Contractor', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Equipment / Guarding Failure', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-025' },
  { id: 'INC-2026-035', date: '2026-07-29', department: 'Production', location: 'Line 2 Packaging', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Communication / Handover', investigationStatus: 'Closed', linkedCapaId: '-' },

  // Aug (5) - Includes LTI #2
  { id: 'INC-2026-036', date: '2026-08-05', department: 'Warehouse', location: 'Dock 3', eventType: 'Lost Time Injury', severity: 'High', personType: 'Employee', lostDays: 9, restrictedDays: 4, rootCauseCategory: 'Procedure Non-Compliance', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-027' },
  { id: 'INC-2026-037', date: '2026-08-10', department: 'Production', location: 'Assembly Line 1', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-038', date: '2026-08-16', department: 'Logistics', location: 'Trailer Yard', eventType: 'Property Damage', severity: 'Low', personType: 'Contractor', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Communication / Handover', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-039', date: '2026-08-22', department: 'Maintenance', location: 'Tool Crib', eventType: 'First Aid Case', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'PPE / Ergonomics', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-040', date: '2026-08-28', department: 'Production', location: 'Heat Treat Zone', eventType: 'Near Miss', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Equipment / Guarding Failure', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-029' },

  // Sep (5)
  { id: 'INC-2026-041', date: '2026-09-03', department: 'Production', location: 'Line 5 Robotics', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Training / Competency Gap', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-042', date: '2026-09-09', department: 'Maintenance', location: 'Hydraulic Press 3', eventType: 'Restricted Work Case', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 7, rootCauseCategory: 'Equipment / Guarding Failure', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-031' },
  { id: 'INC-2026-043', date: '2026-09-14', department: 'Quality', location: 'Sample Prep', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-044', date: '2026-09-21', department: 'Warehouse', location: 'Aisle 6', eventType: 'First Aid Case', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'PPE / Ergonomics', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-045', date: '2026-09-27', department: 'Logistics', location: 'Loading Ramp 2', eventType: 'Near Miss', severity: 'Low', personType: 'Contractor', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Communication / Handover', investigationStatus: 'Closed', linkedCapaId: '-' },

  // Oct (5)
  { id: 'INC-2026-046', date: '2026-10-04', department: 'Production', location: 'Wash Bay 1', eventType: 'Environmental Spill', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Environmental / Spill Control', investigationStatus: 'Closed', linkedCapaId: 'CAPA-2026-033' },
  { id: 'INC-2026-047', date: '2026-10-10', department: 'Warehouse', location: 'High Bay 9', eventType: 'Near Miss', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Procedure Non-Compliance', investigationStatus: 'Completed', linkedCapaId: 'CAPA-2026-034' },
  { id: 'INC-2026-048', date: '2026-10-16', department: 'Maintenance', location: 'Conveyor Pit 2', eventType: 'Medical Treatment Case', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Procedure Non-Compliance', investigationStatus: 'Completed', linkedCapaId: 'CAPA-2026-035' },
  { id: 'INC-2026-049', date: '2026-10-22', department: 'Production', location: 'Line 3', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-050', date: '2026-10-28', department: 'Quality', location: 'Dock Inspection', eventType: 'First Aid Case', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'PPE / Ergonomics', investigationStatus: 'Closed', linkedCapaId: '-' },

  // Nov (5)
  { id: 'INC-2026-051', date: '2026-11-03', department: 'Production', location: 'Line 1', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-052', date: '2026-11-08', department: 'Logistics', location: 'South Gate', eventType: 'Property Damage', severity: 'Low', personType: 'Contractor', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Communication / Handover', investigationStatus: 'Completed', linkedCapaId: 'CAPA-2026-037' },
  { id: 'INC-2026-053', date: '2026-11-14', department: 'Warehouse', location: 'Staging Area A', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Training / Competency Gap', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-054', date: '2026-11-20', department: 'Maintenance', location: 'Electrical Room C', eventType: 'Near Miss', severity: 'High', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Procedure Non-Compliance', investigationStatus: 'In Progress', linkedCapaId: 'CAPA-2026-038' },
  { id: 'INC-2026-055', date: '2026-11-26', department: 'Production', location: 'CNC Cell 7', eventType: 'First Aid Case', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'PPE / Ergonomics', investigationStatus: 'Closed', linkedCapaId: '-' },

  // Dec (5) - Zero recordables in Dec, 4 Near Misses + 1 First Aid
  { id: 'INC-2026-056', date: '2026-12-02', department: 'Production', location: 'Line 4', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-057', date: '2026-12-06', department: 'Warehouse', location: 'Aisle 2', eventType: 'Near Miss', severity: 'Medium', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Equipment / Guarding Failure', investigationStatus: 'In Progress', linkedCapaId: 'CAPA-2026-039' },
  { id: 'INC-2026-058', date: '2026-12-11', department: 'Maintenance', location: 'Pump Station', eventType: 'First Aid Case', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'PPE / Ergonomics', investigationStatus: 'Closed', linkedCapaId: '-' },
  { id: 'INC-2026-059', date: '2026-12-16', department: 'Quality', location: 'Lab Corridor', eventType: 'Near Miss', severity: 'Low', personType: 'Employee', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Housekeeping / Slip-Trip', investigationStatus: 'Open', linkedCapaId: 'CAPA-2026-040' },
  { id: 'INC-2026-060', date: '2026-12-21', department: 'Logistics', location: 'Dock 2', eventType: 'Near Miss', severity: 'Low', personType: 'Contractor', lostDays: 0, restrictedDays: 0, rootCauseCategory: 'Communication / Handover', investigationStatus: 'Open', linkedCapaId: '-' },
];

const SAMPLE_CAPAS: CapaRow[] = [
  { id: 'CAPA-2026-001', source: 'Near Miss', sourceReference: 'INC-2026-001', department: 'Production', actionType: 'Preventive', description: 'Install anti-slip floor striping and drainage mat on Line 2 walkway', priority: 'Low', owner: 'J. Miller', dateRaised: '2026-01-09', targetDate: '2026-01-30', actualClosureDate: '2026-01-25', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-02-15', recurrence: 'No' },
  { id: 'CAPA-2026-002', source: 'Near Miss', sourceReference: 'INC-2026-003', department: 'Warehouse', actionType: 'Preventive', description: 'Implement dock-lock visual signal protocol for contractor drivers', priority: 'Medium', owner: 'K. Brooks', dateRaised: '2026-01-20', targetDate: '2026-02-15', actualClosureDate: '2026-02-12', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-03-05', recurrence: 'No' },
  { id: 'CAPA-2026-003', source: 'Incident', sourceReference: 'INC-2026-004', department: 'Production', actionType: 'Corrective', description: 'Replace interlocked safety guard sensor on CNC Cell 5 door', priority: 'High', owner: 'S. Patel', dateRaised: '2026-01-24', targetDate: '2026-02-10', actualClosureDate: '2026-02-08', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-03-01', recurrence: 'No' },
  { id: 'CAPA-2026-004', source: 'Incident', sourceReference: 'INC-2026-005', department: 'Logistics', actionType: 'Corrective', description: 'Install high-visibility bollards and speed limit signage at East Gate', priority: 'Medium', owner: 'M. Alvarez', dateRaised: '2026-01-30', targetDate: '2026-02-28', actualClosureDate: '2026-03-04', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-03-25', recurrence: 'No' },
  { id: 'CAPA-2026-005', source: 'Incident', sourceReference: 'INC-2026-007', department: 'Maintenance', actionType: 'Corrective', description: 'Revise LOTO verification checklist and retrain electrical technicians', priority: 'Critical', owner: 'R. Chen', dateRaised: '2026-02-12', targetDate: '2026-02-26', actualClosureDate: '2026-02-24', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-03-20', recurrence: 'No' },
  { id: 'CAPA-2026-006', source: 'Audit', sourceReference: 'AUD-2026-Q1', department: 'Production', actionType: 'Preventive', description: 'Standardize machine guarding audit checklist across all press lines', priority: 'High', owner: 'J. Miller', dateRaised: '2026-02-18', targetDate: '2026-03-20', actualClosureDate: '2026-03-18', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-04-10', recurrence: 'No' },
  { id: 'CAPA-2026-007', source: 'Incident', sourceReference: 'INC-2026-010', department: 'Logistics', actionType: 'Corrective', description: 'Deploy secondary spill containment pallets at Fueling Station', priority: 'High', owner: 'M. Alvarez', dateRaised: '2026-02-27', targetDate: '2026-03-15', actualClosureDate: '2026-03-14', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-04-02', recurrence: 'No' },
  { id: 'CAPA-2026-008', source: 'Inspection', sourceReference: 'INSP-2026-02', department: 'Warehouse', actionType: 'Corrective', description: 'Repair damaged pallet rack upright protectors in Aisle 7', priority: 'High', owner: 'K. Brooks', dateRaised: '2026-03-04', targetDate: '2026-03-25', actualClosureDate: '2026-03-29', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-04-20', recurrence: 'No' },
  { id: 'CAPA-2026-009', source: 'Incident', sourceReference: 'INC-2026-012', department: 'Warehouse', actionType: 'Corrective', description: 'Introduce vacuum lift assist for 25kg cartons in Cold Storage B', priority: 'High', owner: 'K. Brooks', dateRaised: '2026-03-10', targetDate: '2026-04-15', actualClosureDate: '2026-04-12', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-05-05', recurrence: 'No' },
  { id: 'CAPA-2026-010', source: 'Near Miss', sourceReference: 'INC-2026-013', department: 'Maintenance', actionType: 'Preventive', description: 'Install pressure relief gauge guard on Compressor Deck header', priority: 'Medium', owner: 'R. Chen', dateRaised: '2026-03-16', targetDate: '2026-04-10', actualClosureDate: '2026-04-08', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-04-30', recurrence: 'No' },
  { id: 'CAPA-2026-011', source: 'Regulatory', sourceReference: 'REG-2026-01', department: 'Quality', actionType: 'Preventive', description: 'Update SDS chemical binder and digital kiosk access in Wet Lab 1', priority: 'Medium', owner: 'D. Kowalski', dateRaised: '2026-03-22', targetDate: '2026-04-20', actualClosureDate: '2026-04-17', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-05-10', recurrence: 'No' },
  { id: 'CAPA-2026-012', source: 'Management Review', sourceReference: 'MR-2026-Q1', department: 'Production', actionType: 'Preventive', description: 'Roll out behavioral safety observation coaching for shift leads', priority: 'Low', owner: 'J. Miller', dateRaised: '2026-04-02', targetDate: '2026-05-15', actualClosureDate: '2026-05-11', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-06-01', recurrence: 'No' },
  { id: 'CAPA-2026-013', source: 'Incident', sourceReference: 'INC-2026-017', department: 'Production', actionType: 'Corrective', description: 'Upgrade light curtain dual-channel relay on Stamping Bay 2', priority: 'Critical', owner: 'S. Patel', dateRaised: '2026-04-12', targetDate: '2026-04-28', actualClosureDate: '2026-04-26', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-05-18', recurrence: 'No' },
  { id: 'CAPA-2026-014', source: 'Incident', sourceReference: 'INC-2026-018', department: 'Maintenance', actionType: 'Corrective', description: 'Enforce hot-work fire watch permit audit and spark containment curtains', priority: 'Critical', owner: 'R. Chen', dateRaised: '2026-04-17', targetDate: '2026-05-05', actualClosureDate: '2026-05-03', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-05-25', recurrence: 'No' },
  { id: 'CAPA-2026-015', source: 'Inspection', sourceReference: 'INSP-2026-04', department: 'Logistics', actionType: 'Corrective', description: 'Repair wheel chock tether brackets at North Dispatch bays 1-4', priority: 'Medium', owner: 'M. Alvarez', dateRaised: '2026-04-25', targetDate: '2026-05-20', actualClosureDate: '2026-05-26', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-06-15', recurrence: 'No' },
  { id: 'CAPA-2026-016', source: 'Incident', sourceReference: 'INC-2026-022', department: 'Warehouse', actionType: 'Corrective', description: 'Conduct forklift pedestrian-zone refresher & install blue-spot lights', priority: 'High', owner: 'K. Brooks', dateRaised: '2026-05-11', targetDate: '2026-06-05', actualClosureDate: '2026-06-02', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-06-25', recurrence: 'No' },
  { id: 'CAPA-2026-017', source: 'Near Miss', sourceReference: 'INC-2026-023', department: 'Production', actionType: 'Preventive', description: 'Calibrate VOC exhaust airflow alarm interlock in Coating Booth 2', priority: 'High', owner: 'S. Patel', dateRaised: '2026-05-16', targetDate: '2026-06-10', actualClosureDate: '2026-06-09', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-07-01', recurrence: 'No' },
  { id: 'CAPA-2026-018', source: 'Audit', sourceReference: 'AUD-2026-Q2', department: 'Maintenance', actionType: 'Preventive', description: 'Implement quarterly arc-flash PPE dielectric testing log', priority: 'High', owner: 'R. Chen', dateRaised: '2026-05-24', targetDate: '2026-06-30', actualClosureDate: '2026-06-28', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-07-20', recurrence: 'No' },
  { id: 'CAPA-2026-019', source: 'Incident', sourceReference: 'INC-2026-026', department: 'Production', actionType: 'Corrective', description: 'Install anti-fatigue mats and height-adjustable part bins at Press 6', priority: 'Medium', owner: 'J. Miller', dateRaised: '2026-06-04', targetDate: '2026-06-30', actualClosureDate: '2026-06-27', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-07-18', recurrence: 'No' },
  { id: 'CAPA-2026-020', source: 'Near Miss', sourceReference: 'INC-2026-027', department: 'Maintenance', actionType: 'Corrective', description: 'Install permanent roof anchor points and guardrail extension near HVAC 3', priority: 'Critical', owner: 'R. Chen', dateRaised: '2026-06-10', targetDate: '2026-07-05', actualClosureDate: '2026-07-10', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-08-01', recurrence: 'Yes' },
  { id: 'CAPA-2026-021', source: 'Inspection', sourceReference: 'INSP-2026-06', department: 'Quality', actionType: 'Preventive', description: 'Replace cracked eyewash station dust caps across Quality labs', priority: 'Low', owner: 'D. Kowalski', dateRaised: '2026-06-18', targetDate: '2026-07-15', actualClosureDate: '2026-07-12', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-08-05', recurrence: 'No' },
  { id: 'CAPA-2026-022', source: 'Incident', sourceReference: 'INC-2026-030', department: 'Logistics', actionType: 'Corrective', description: 'Relocate incompatible drum storage and add bunded spill kit signage', priority: 'High', owner: 'M. Alvarez', dateRaised: '2026-06-28', targetDate: '2026-07-25', actualClosureDate: '2026-07-22', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-08-15', recurrence: 'No' },
  { id: 'CAPA-2026-023', source: 'Management Review', sourceReference: 'MR-2026-Q2', department: 'Warehouse', actionType: 'Preventive', description: 'Deploy pedestrian proximity radar on high-reach trucks', priority: 'Medium', owner: 'K. Brooks', dateRaised: '2026-07-06', targetDate: '2026-08-20', actualClosureDate: '2026-08-18', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-09-10', recurrence: 'No' },
  { id: 'CAPA-2026-024', source: 'Near Miss', sourceReference: 'INC-2026-033', department: 'Warehouse', actionType: 'Preventive', description: 'Install hydrogen gas detector and interlocked vent fan in charging bay', priority: 'High', owner: 'K. Brooks', dateRaised: '2026-07-18', targetDate: '2026-08-15', actualClosureDate: '2026-08-14', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-09-05', recurrence: 'No' },
  { id: 'CAPA-2026-025', source: 'Incident', sourceReference: 'INC-2026-034', department: 'Maintenance', actionType: 'Corrective', description: 'Enforce contractor pre-task JSA sign-off and pipe-flange bleed verify', priority: 'High', owner: 'R. Chen', dateRaised: '2026-07-24', targetDate: '2026-08-20', actualClosureDate: '2026-08-28', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-09-20', recurrence: 'No' },
  { id: 'CAPA-2026-026', source: 'Audit', sourceReference: 'AUD-2026-Q3', department: 'Production', actionType: 'Preventive', description: 'Automate noise dosimetry monitoring in Stamping and CNC zones', priority: 'Medium', owner: 'J. Miller', dateRaised: '2026-08-02', targetDate: '2026-09-15', actualClosureDate: '2026-09-11', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-10-02', recurrence: 'No' },
  { id: 'CAPA-2026-027', source: 'Incident', sourceReference: 'INC-2026-036', department: 'Warehouse', actionType: 'Corrective', description: 'Install automatic dock leveler lip lock & mandatory spotter rule at Dock 3', priority: 'Critical', owner: 'K. Brooks', dateRaised: '2026-08-06', targetDate: '2026-08-25', actualClosureDate: '2026-08-23', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-09-18', recurrence: 'No' },
  { id: 'CAPA-2026-028', source: 'Regulatory', sourceReference: 'REG-2026-02', department: 'Logistics', actionType: 'Preventive', description: 'Upgrade hazmat placarding audit checklist for outbound carriers', priority: 'Medium', owner: 'M. Alvarez', dateRaised: '2026-08-19', targetDate: '2026-09-30', actualClosureDate: '2026-09-25', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-10-15', recurrence: 'No' },
  { id: 'CAPA-2026-029', source: 'Near Miss', sourceReference: 'INC-2026-040', department: 'Production', actionType: 'Preventive', description: 'Install dual thermocouple over-temp cutoff on Heat Treat furnace', priority: 'High', owner: 'S. Patel', dateRaised: '2026-08-29', targetDate: '2026-09-25', actualClosureDate: '2026-09-22', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-10-12', recurrence: 'No' },
  { id: 'CAPA-2026-030', source: 'Inspection', sourceReference: 'INSP-2026-09', department: 'Maintenance', actionType: 'Corrective', description: 'Replace worn rigging slings and update color-coded quarterly tags', priority: 'High', owner: 'R. Chen', dateRaised: '2026-09-05', targetDate: '2026-10-05', actualClosureDate: '', effectivenessVerified: 'Pending', effectivenessVerificationDate: '', recurrence: 'No' },
  { id: 'CAPA-2026-031', source: 'Incident', sourceReference: 'INC-2026-042', department: 'Maintenance', actionType: 'Corrective', description: 'Install bleed-down manifold gauge on Hydraulic Press 3', priority: 'High', owner: 'R. Chen', dateRaised: '2026-09-10', targetDate: '2026-10-10', actualClosureDate: '2026-10-08', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-10-30', recurrence: 'No' },
  { id: 'CAPA-2026-032', source: 'Audit', sourceReference: 'AUD-2026-ISO', department: 'Quality', actionType: 'Preventive', description: 'Digitize fume hood face-velocity calibration alerts in LIMS', priority: 'Medium', owner: 'D. Kowalski', dateRaised: '2026-09-20', targetDate: '2026-10-25', actualClosureDate: '', effectivenessVerified: 'Pending', effectivenessVerificationDate: '', recurrence: 'No' },
  { id: 'CAPA-2026-033', source: 'Incident', sourceReference: 'INC-2026-046', department: 'Production', actionType: 'Corrective', description: 'Install automatic sump high-level shutoff valve in Wash Bay 1', priority: 'Medium', owner: 'S. Patel', dateRaised: '2026-10-05', targetDate: '2026-11-05', actualClosureDate: '2026-11-02', effectivenessVerified: 'Yes', effectivenessVerificationDate: '2026-11-22', recurrence: 'No' },
  { id: 'CAPA-2026-034', source: 'Near Miss', sourceReference: 'INC-2026-047', department: 'Warehouse', actionType: 'Preventive', description: 'Enforce shrink-wrap load stability check prior to High Bay 9 putaway', priority: 'High', owner: 'K. Brooks', dateRaised: '2026-10-11', targetDate: '2026-11-10', actualClosureDate: '', effectivenessVerified: 'Pending', effectivenessVerificationDate: '', recurrence: 'No' },
  { id: 'CAPA-2026-035', source: 'Incident', sourceReference: 'INC-2026-048', department: 'Maintenance', actionType: 'Corrective', description: 'Add confined-space gas monitor bump-test kiosk at Conveyor Pit 2', priority: 'Critical', owner: 'R. Chen', dateRaised: '2026-10-17', targetDate: '2026-11-15', actualClosureDate: '', effectivenessVerified: 'Pending', effectivenessVerificationDate: '', recurrence: 'No' },
  { id: 'CAPA-2026-036', source: 'Inspection', sourceReference: 'INSP-2026-11', department: 'Production', actionType: 'Corrective', description: 'Repair emergency pull-cord cable tension switch on Packaging Line 2', priority: 'High', owner: 'J. Miller', dateRaised: '2026-11-04', targetDate: '2026-11-28', actualClosureDate: '', effectivenessVerified: 'Pending', effectivenessVerificationDate: '', recurrence: 'No' },
  { id: 'CAPA-2026-037', source: 'Incident', sourceReference: 'INC-2026-052', department: 'Logistics', actionType: 'Corrective', description: 'Install convex blind-spot mirrors and speed bumps at South Gate', priority: 'Low', owner: 'M. Alvarez', dateRaised: '2026-11-09', targetDate: '2026-12-10', actualClosureDate: '', effectivenessVerified: 'Pending', effectivenessVerificationDate: '', recurrence: 'No' },
  { id: 'CAPA-2026-038', source: 'Near Miss', sourceReference: 'INC-2026-054', department: 'Maintenance', actionType: 'Preventive', description: 'Install thermal IR inspection windows on Electrical Room C switchgear', priority: 'High', owner: 'R. Chen', dateRaised: '2026-11-21', targetDate: '2027-01-15', actualClosureDate: '', effectivenessVerified: 'Pending', effectivenessVerificationDate: '', recurrence: 'No' },
  { id: 'CAPA-2026-039', source: 'Near Miss', sourceReference: 'INC-2026-057', department: 'Warehouse', actionType: 'Preventive', description: 'Replace damaged rack beam locking pins in Warehouse Aisle 2', priority: 'Medium', owner: 'K. Brooks', dateRaised: '2026-12-07', targetDate: '2027-01-10', actualClosureDate: '', effectivenessVerified: 'Pending', effectivenessVerificationDate: '', recurrence: 'No' },
  { id: 'CAPA-2026-040', source: 'Near Miss', sourceReference: 'INC-2026-059', department: 'Quality', actionType: 'Preventive', description: 'Add corner guards and non-slip threshold ramp at Lab Corridor', priority: 'Low', owner: 'D. Kowalski', dateRaised: '2026-12-17', targetDate: '2027-01-20', actualClosureDate: '', effectivenessVerified: 'Pending', effectivenessVerificationDate: '', recurrence: 'No' },
];

function generateInspectionsData(): InspectionRow[] {
  const rows: InspectionRow[] = [];
  const riskCycle: (typeof SEVERITIES)[number][] = ['Low', 'Medium', 'High', 'Low', 'Medium'];

  MONTHS.forEach((_, mIdx) => {
    const mm = String(mIdx + 1).padStart(2, '0');
    DEPARTMENTS.forEach((dept, dIdx) => {
      // Planned Inspection per dept per month
      const isCompleted = !(mIdx === 2 && dIdx === 4) && !(mIdx === 7 && dIdx === 2);
      const raised = 2 + ((mIdx + dIdx) % 3);
      const closed = isCompleted ? (mIdx >= 10 && dIdx === 1 ? raised - 1 : raised) : Math.max(0, raised - 1);
      const totalObs = 24 + ((mIdx * 3 + dIdx * 5) % 14);
      const ppeOk = totalObs - ((mIdx + dIdx) % 2 === 0 ? 0 : 1);

      rows.push({
        date: `2026-${mm}-${String(10 + dIdx * 3).padStart(2, '0')}`,
        department: dept,
        type: dIdx % 2 === 0 ? 'Planned Inspection' : 'Safety Observation',
        planned: 'Y',
        completed: isCompleted ? 'Y' : 'N',
        findingsRaised: raised,
        findingsClosed: closed,
        ppeCompliantObservations: ppeOk,
        totalObservations: totalObs,
        riskLevel: riskCycle[(mIdx + dIdx) % riskCycle.length],
        responsibility: defaultResponsibilityForDept(dept),
      });
    });

    // Monthly Audit or Management Walkthrough
    const isAudit = mIdx % 2 === 0;
    const auditRaised = isAudit ? 4 + (mIdx % 3) : 2;
    const auditClosed = mIdx >= 10 ? auditRaised - 1 : auditRaised;
    const auditDept = DEPARTMENTS[mIdx % DEPARTMENTS.length];
    rows.push({
      date: `2026-${mm}-24`,
      department: auditDept,
      type: isAudit ? 'Audit' : 'Management Walkthrough',
      planned: 'Y',
      completed: 'Y',
      findingsRaised: auditRaised,
      findingsClosed: auditClosed,
      ppeCompliantObservations: 18,
      totalObservations: 18,
      riskLevel: isAudit ? (mIdx % 4 === 0 ? 'High' : 'Medium') : 'Low',
      responsibility: isAudit ? `HSE Audit Team (${auditDept})` : defaultResponsibilityForDept(auditDept),
    });
  });

  return rows;
}

function generateTrainingData(): TrainingRow[] {
  const rows: TrainingRow[] = [];
  const deptEmpReq: Record<string, number> = {
    Production: 240,
    Maintenance: 75,
    Warehouse: 110,
    Quality: 55,
    Logistics: 70,
  };

  MONTHS.forEach((month, mIdx) => {
    DEPARTMENTS.forEach((dept, dIdx) => {
      const planned = dept === 'Production' ? 6 : 3;
      const completed = mIdx === 1 && dIdx === 2 ? planned - 1 : planned;
      const req = Math.round(deptEmpReq[dept] * 0.25); // monthly scheduled cohort
      const complianceRatio = 0.94 + ((mIdx + dIdx) % 6) * 0.01;
      const trained = Math.min(req, Math.round(req * complianceRatio));

      rows.push({
        month,
        department: dept,
        trainingsPlanned: planned,
        trainingsCompleted: completed,
        employeesRequired: req,
        employeesTrained: trained,
        responsibility: defaultResponsibilityForDept(dept),
      });
    });
  });

  return rows;
}

export function createSampleDataset(): WorkbookDataset {
  return {
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as WorkbookSettings,
    hours: generateHoursData(),
    incidents: SAMPLE_INCIDENTS.map((r) => ({
      ...r,
      responsibility: r.responsibility || defaultResponsibilityForDept(r.department),
    })),
    capas: SAMPLE_CAPAS.map((r) => ({
      ...r,
      responsibility: r.responsibility || `${r.owner} (${r.department} Section)`,
    })),
    inspections: generateInspectionsData(),
    training: generateTrainingData(),
  };
}

export interface KpiDefinitionEntry {
  kpiId: string;
  name: string;
  category: 'Lagging' | 'Leading' | 'CAPA';
  definition: string;
  formulaPlain: string;
  excelFormula: string;
  unit: string;
  frequency: string;
  dataSource: string;
  direction: 'Lower is better' | 'Higher is better' | 'Informational';
  owner: string;
  interpretation: string;
  workedExample: string;
}

export const KPI_DEFINITIONS: KpiDefinitionEntry[] = [
  {
    kpiId: 'KPI-01',
    name: 'Total Man-Hours Worked',
    category: 'Lagging',
    definition: 'Total productive hours worked by all employees and contractors during the reporting period.',
    formulaPlain: 'SUM(Total Man-Hours Worked for period)',
    excelFormula: '=SUMIFS(tblHours[Total Man-Hours Worked],tblHours[Month],$F$4)',
    unit: 'Hours',
    frequency: 'Monthly',
    dataSource: 'Data_Hours',
    direction: 'Informational',
    owner: 'HR / HSE Analyst',
    interpretation: 'Exposure denominator for frequency and severity rates. Sudden drops or spikes should be validated against payroll and contractor logs.',
    workedExample: '110,000 hrs across 5 departments in a month.',
  },
  {
    kpiId: 'KPI-02',
    name: 'Safe Man-Hours Since Last LTI',
    category: 'Lagging',
    definition: 'Cumulative man-hours worked without a Lost Time Injury since the date of the most recent LTI.',
    formulaPlain: 'Man-Hours in months after last LTI + pro-rated hours in last LTI month',
    excelFormula: '=IFERROR(SUMPRODUCT(...), SUM(tblHours[Total Man-Hours Worked]))',
    unit: 'Hours',
    frequency: 'Monthly',
    dataSource: 'Data_Hours / Data_Incidents',
    direction: 'Higher is better',
    owner: 'HSE Manager',
    interpretation: 'Tracks sustained injury-free operational exposure. Resets to zero on the date of any Fatality or Lost Time Injury.',
    workedExample: 'Last LTI on Aug 5 -> remaining Aug hours (~88k) + Sep-Dec hours (~440k) = ~528,000 safe man-hours.',
  },
  {
    kpiId: 'KPI-03',
    name: 'Fatalities',
    category: 'Lagging',
    definition: 'Count of work-related fatalities occurring during the period.',
    formulaPlain: 'COUNT(Event Type = "Fatality")',
    excelFormula: '=COUNTIFS(tblIncidents[Month],L$5,tblIncidents[Event Type],"Fatality")',
    unit: 'Count',
    frequency: 'Monthly',
    dataSource: 'Data_Incidents',
    direction: 'Lower is better',
    owner: 'VP HSE',
    interpretation: 'Zero tolerance indicator. Any value > 0 triggers immediate executive escalation and regulatory reporting.',
    workedExample: '0 fatalities in 2026.',
  },
  {
    kpiId: 'KPI-04',
    name: 'Lost Time Injuries (LTI)',
    category: 'Lagging',
    definition: 'Count of work-related injuries/illnesses resulting in at least one full day away from work beyond the day of injury (includes Fatalities).',
    formulaPlain: 'COUNT(LTI? = "Yes")',
    excelFormula: '=COUNTIFS(tblIncidents[Month],L$5,tblIncidents[LTI?],"Yes")',
    unit: 'Count',
    frequency: 'Monthly',
    dataSource: 'Data_Incidents',
    direction: 'Lower is better',
    owner: 'Site Operations Lead',
    interpretation: 'Target is 0. Any LTI requires root-cause investigation and linked CAPA within 48 hours.',
    workedExample: '2 LTIs across 12 months (Feb and Aug).',
  },
  {
    kpiId: 'KPI-05',
    name: 'LTIFR (Lost Time Injury Frequency Rate)',
    category: 'Lagging',
    definition: 'Number of Lost Time Injuries per 1,000,000 man-hours worked.',
    formulaPlain: '(LTI Count x 1,000,000) / Total Man-Hours Worked',
    excelFormula: '=IFERROR((L9*1000000)/L6,0)',
    unit: 'Rate / 1M hrs',
    frequency: 'Monthly',
    dataSource: 'Data_Incidents / Data_Hours',
    direction: 'Lower is better',
    owner: 'HSE Manager',
    interpretation: 'Below 0.30 is world-class manufacturing performance; > 0.33 triggers Off Target status.',
    workedExample: 'Example: 1 LTI in 500,000 hrs -> (1 x 1,000,000) / 500,000 = 2.00.',
  },
  {
    kpiId: 'KPI-06',
    name: 'TRIR (Total Recordable Incident Rate)',
    category: 'Lagging',
    definition: 'Recordable incidents (Fatality, LTI, RWC, MTC) normalized to the standard hours basis (200,000 or 1,000,000 in Settings).',
    formulaPlain: '(Recordable Cases x Standard Hours Basis) / Total Man-Hours Worked',
    excelFormula: '=IFERROR((COUNTIFS(tblIncidents[Month],L$5,tblIncidents[Recordable?],"Yes")*cfg_HoursBasis)/L6,0)',
    unit: 'Rate / Basis',
    frequency: 'Monthly',
    dataSource: 'Data_Incidents / Data_Hours',
    direction: 'Lower is better',
    owner: 'HSE Manager',
    interpretation: '<= 0.50 On Target; 0.51–0.55 Warning; > 0.55 Off Target (at 200k basis).',
    workedExample: 'Example: 2 Recordable cases in 400,000 hrs (200k basis) -> (2 x 200,000) / 400,000 = 1.00.',
  },
  {
    kpiId: 'KPI-07',
    name: 'DART Rate',
    category: 'Lagging',
    definition: 'Days Away, Restricted, or Transferred cases (Fatality, LTI, RWC) per standard hours basis.',
    formulaPlain: '(DART Cases x Standard Hours Basis) / Total Man-Hours Worked',
    excelFormula: '=IFERROR((COUNTIFS(tblIncidents[Month],L$5,tblIncidents[DART?],"Yes")*cfg_HoursBasis)/L6,0)',
    unit: 'Rate / Basis',
    frequency: 'Monthly',
    dataSource: 'Data_Incidents / Data_Hours',
    direction: 'Lower is better',
    owner: 'HSE Manager',
    interpretation: 'Measures higher-severity recordable cases affecting work capacity. <= 0.35 On Target.',
    workedExample: 'Example: 1 LTI + 1 RWC = 2 DART cases in 800,000 hrs -> (2 x 200,000) / 800,000 = 0.50.',
  },
  {
    kpiId: 'KPI-08',
    name: 'Severity Rate',
    category: 'Lagging',
    definition: 'Total lost workdays due to LTIs per standard hours basis.',
    formulaPlain: '(Total Lost Days x Standard Hours Basis) / Total Man-Hours Worked',
    excelFormula: '=IFERROR((SUMIFS(tblIncidents[Lost Days],tblIncidents[Month],L$5)*cfg_HoursBasis)/L6,0)',
    unit: 'Days / Basis',
    frequency: 'Monthly',
    dataSource: 'Data_Incidents / Data_Hours',
    direction: 'Lower is better',
    owner: 'HSE Manager',
    interpretation: 'Quantifies injury consequence severity. <= 5.0 On Target; high spikes indicate severe musculoskeletal or trauma events.',
    workedExample: 'Example: 12 lost days in 480,000 hrs (200k basis) -> (12 x 200,000) / 480,000 = 5.00.',
  },
  {
    kpiId: 'KPI-09',
    name: 'Days Since Last LTI',
    category: 'Lagging',
    definition: 'Calendar days elapsed between the reference reporting date and the most recent Lost Time Injury.',
    formulaPlain: 'Reference Date - MAX(Date where LTI? = "Yes")',
    excelFormula: '=IFERROR(cfg_AsOfDate-AGGREGATE(14,6,tblIncidents[Date]/((tblIncidents[LTI?]="Yes")*(tblIncidents[Date]<=cfg_AsOfDate)),1),cfg_AsOfDate-DATE(cfg_Year,1,1))',
    unit: 'Days',
    frequency: 'Monthly',
    dataSource: 'Data_Incidents',
    direction: 'Higher is better',
    owner: 'Site Operations Lead',
    interpretation: '>= 90 days indicates sustained operational control; resets to 0 upon an LTI.',
    workedExample: 'Last LTI on Aug 5, Reporting Month Dec 31 -> 148 days since last LTI.',
  },
  {
    kpiId: 'KPI-10',
    name: 'First Aid Cases (FAC)',
    category: 'Lagging',
    definition: 'Minor work-related injuries requiring only first-aid treatment without medical intervention or lost time.',
    formulaPlain: 'COUNT(Event Type = "First Aid Case")',
    excelFormula: '=COUNTIFS(tblIncidents[Month],L$5,tblIncidents[Event Type],"First Aid Case")',
    unit: 'Count',
    frequency: 'Monthly',
    dataSource: 'Data_Incidents',
    direction: 'Informational',
    owner: 'Site Nurse / HSE',
    interpretation: 'Tracked at the base of the safety triangle to detect ergonomic, hand-safety, and PPE trends early.',
    workedExample: '1 First Aid Case logged in Dec.',
  },
  {
    kpiId: 'KPI-11',
    name: 'Medical Treatment Cases (MTC)',
    category: 'Lagging',
    definition: 'Work-related injuries requiring medical treatment beyond first aid, without restricted duty or lost days.',
    formulaPlain: 'COUNT(Event Type = "Medical Treatment Case")',
    excelFormula: '=COUNTIFS(tblIncidents[Month],L$5,tblIncidents[Event Type],"Medical Treatment Case")',
    unit: 'Count',
    frequency: 'Monthly',
    dataSource: 'Data_Incidents',
    direction: 'Lower is better',
    owner: 'HSE Manager',
    interpretation: 'Counts toward Recordable Cases (TRIR). Requires formal investigation.',
    workedExample: '4 MTCs logged across 2026.',
  },
  {
    kpiId: 'KPI-12',
    name: 'Restricted Work Cases (RWC)',
    category: 'Lagging',
    definition: 'Work-related injuries where an employee cannot perform routine job functions for one or more days.',
    formulaPlain: 'COUNT(Event Type = "Restricted Work Case")',
    excelFormula: '=COUNTIFS(tblIncidents[Month],L$5,tblIncidents[Event Type],"Restricted Work Case")',
    unit: 'Count',
    frequency: 'Monthly',
    dataSource: 'Data_Incidents',
    direction: 'Lower is better',
    owner: 'HSE Manager',
    interpretation: 'Counts toward both TRIR and DART Rate.',
    workedExample: '3 RWCs logged across 2026.',
  },
  {
    kpiId: 'KPI-13',
    name: 'Property Damage & Environmental Incidents',
    category: 'Lagging',
    definition: 'Combined count of Property Damage, Environmental Spill, and Fire events.',
    formulaPlain: 'COUNT(Property Damage) + COUNT(Environmental Spill) + COUNT(Fire)',
    excelFormula: '=COUNTIFS(tblIncidents[Month],L$5,tblIncidents[Event Type],"Property Damage")+COUNTIFS(tblIncidents[Month],L$5,tblIncidents[Event Type],"Environmental Spill")+COUNTIFS(tblIncidents[Month],L$5,tblIncidents[Event Type],"Fire")',
    unit: 'Count',
    frequency: 'Monthly',
    dataSource: 'Data_Incidents',
    direction: 'Lower is better',
    owner: 'Facilities / EHS Lead',
    interpretation: 'Monitors asset integrity, fire prevention, and environmental containment compliance.',
    workedExample: '8 total asset/environmental incidents in 2026.',
  },
  {
    kpiId: 'KPI-14',
    name: 'Near Miss Reports',
    category: 'Leading',
    definition: 'Unplanned events that did not result in injury, illness, or damage, but had the potential to do so.',
    formulaPlain: 'COUNT(Event Type = "Near Miss")',
    excelFormula: '=COUNTIFS(tblIncidents[Month],L$5,tblIncidents[Event Type],"Near Miss")',
    unit: 'Count',
    frequency: 'Monthly',
    dataSource: 'Data_Incidents',
    direction: 'Higher is better',
    owner: 'All Supervisors',
    interpretation: 'Higher proactive reporting demonstrates strong hazard awareness and open reporting culture.',
    workedExample: '4 Near Misses reported in Dec; 31 YTD.',
  },
  {
    kpiId: 'KPI-15',
    name: 'Near Miss to Recordable Ratio',
    category: 'Leading',
    definition: 'Ratio of Near Miss reports to Recordable incidents (defaults to Near Miss count when Recordable = 0).',
    formulaPlain: 'IF(Recordable = 0, Near Miss Count, Near Miss Count / Recordable Cases)',
    excelFormula: '=IF(L_Rec=0, L_NM, L_NM/L_Rec)',
    unit: 'Ratio',
    frequency: 'Monthly',
    dataSource: 'Data_Incidents',
    direction: 'Higher is better',
    owner: 'HSE Manager',
    interpretation: 'Target >= 5.0:1. Ratios < 3.0 indicate potential under-reporting of hazards.',
    workedExample: '10 Near Misses and 2 Recordable cases -> 10 / 2 = 5.0.',
  },
  {
    kpiId: 'KPI-16',
    name: 'Safety Observations per 100 Employees',
    category: 'Leading',
    definition: 'Total behavioral safety observations logged per 100 average employees during the period.',
    formulaPlain: '(Safety Observations x 100) / Average Headcount',
    excelFormula: '=IFERROR((SUMIFS(tblInspections[Total Observations],tblInspections[Month],L$5,tblInspections[Type],"Safety Observation")*100)/SUMIFS(tblHours[Average Headcount],tblHours[Month],L$5),0)',
    unit: 'Obs / 100 Emp',
    frequency: 'Monthly',
    dataSource: 'Data_Inspections / Data_Hours',
    direction: 'Higher is better',
    owner: 'Department Supervisors',
    interpretation: 'Target >= 25 per 100 employees per month. Tracks frontline safety engagement.',
    workedExample: '138 observations / 550 headcount x 100 = 25.1.',
  },
  {
    kpiId: 'KPI-17',
    name: 'Inspection Completion %',
    category: 'Leading',
    definition: 'Percentage of planned inspections, audits, observations, and walkthroughs completed on schedule.',
    formulaPlain: 'COUNT(Planned="Y" AND Completed="Y") / COUNT(Planned="Y")',
    excelFormula: '=IFERROR(COUNTIFS(tblInspections[Month],L$5,tblInspections[Planned],"Y",tblInspections[Completed],"Y")/COUNTIFS(tblInspections[Month],L$5,tblInspections[Planned],"Y"),1)',
    unit: '%',
    frequency: 'Monthly',
    dataSource: 'Data_Inspections',
    direction: 'Higher is better',
    owner: 'HSE Coordinator',
    interpretation: 'Target 100%. Below 90% indicates schedule slippage in preventive workplace checks.',
    workedExample: '6 completed out of 6 planned = 100.0%.',
  },
  {
    kpiId: 'KPI-18',
    name: 'Inspection Findings Closure %',
    category: 'Leading',
    definition: 'Share of inspection and audit findings closed compared to total findings raised.',
    formulaPlain: 'SUM(Findings Closed) / SUM(Findings Raised)',
    excelFormula: '=IFERROR(SUMIFS(tblInspections[Findings Closed],tblInspections[Month],L$5)/SUMIFS(tblInspections[Findings Raised],tblInspections[Month],L$5),1)',
    unit: '%',
    frequency: 'Monthly',
    dataSource: 'Data_Inspections',
    direction: 'Higher is better',
    owner: 'Department Managers',
    interpretation: 'Target >= 90%. Low closure indicates unresolved hazards accumulating on the shop floor.',
    workedExample: '14 findings closed / 15 raised = 93.3%.',
  },
  {
    kpiId: 'KPI-19',
    name: 'Training Compliance %',
    category: 'Leading',
    definition: 'Percentage of employees who completed required HSE trainings out of total required.',
    formulaPlain: 'SUM(Employees Trained) / SUM(Employees Required)',
    excelFormula: '=IFERROR(SUMIFS(tblTraining[Employees Trained],tblTraining[Month],L$5)/SUMIFS(tblTraining[Employees Required],tblTraining[Month],L$5),1)',
    unit: '%',
    frequency: 'Monthly',
    dataSource: 'Data_Training',
    direction: 'Higher is better',
    owner: 'Training & Competency Lead',
    interpretation: 'Target >= 95%. Below 85.5% is Off Target and requires immediate retraining scheduling.',
    workedExample: '132 trained / 138 required = 95.7%.',
  },
  {
    kpiId: 'KPI-20',
    name: 'PPE Compliance %',
    category: 'Leading',
    definition: 'Percentage of workplace safety observations found compliant with mandatory PPE standards.',
    formulaPlain: 'SUM(PPE Compliant Observations) / SUM(Total Observations)',
    excelFormula: '=IFERROR(SUMIFS(tblInspections[PPE Compliant Observations],tblInspections[Month],L$5)/SUMIFS(tblInspections[Total Observations],tblInspections[Month],L$5),1)',
    unit: '%',
    frequency: 'Monthly',
    dataSource: 'Data_Inspections',
    direction: 'Higher is better',
    owner: 'Site Supervisors',
    interpretation: 'Target >= 98%. Tracks adherence to eye, hearing, hand, and high-visibility protection rules.',
    workedExample: '158 compliant / 160 total observations = 98.8%.',
  },
  {
    kpiId: 'KPI-21',
    name: 'Total CAPAs Raised (Cumulative)',
    category: 'CAPA',
    definition: 'Total Corrective and Preventive Actions raised up through the selected reporting period.',
    formulaPlain: 'COUNT(Date Raised <= Period End)',
    excelFormula: '=COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Date Raised],"<="&EOMONTH(DATE(cfg_Year,MATCH(L$5,lst_Months,0),1),0))',
    unit: 'Count',
    frequency: 'Monthly',
    dataSource: 'Data_CAPA',
    direction: 'Informational',
    owner: 'CAPA Coordinator',
    interpretation: 'Tracks cumulative corrective/preventive workload entering the register.',
    workedExample: '40 CAPAs raised Jan–Dec 2026.',
  },
  {
    kpiId: 'KPI-22',
    name: 'Open (Active) CAPAs',
    category: 'CAPA',
    definition: 'All unclosed CAPAs (Open + In Progress + Pending Verification + Overdue) so Open + Closed = Total.',
    formulaPlain: 'COUNT(Status <> "Closed")',
    excelFormula: '=COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Status],"<>Closed")',
    unit: 'Count',
    frequency: 'Monthly',
    dataSource: 'Data_CAPA',
    direction: 'Informational',
    owner: 'CAPA Coordinator',
    interpretation: 'Represents active open backlog. Reconciles strictly: Open + Closed = Total CAPAs.',
    workedExample: '8 unclosed + 32 closed = 40 total CAPAs.',
  },
  {
    kpiId: 'KPI-23',
    name: 'Closed CAPAs',
    category: 'CAPA',
    definition: 'Total CAPAs with an Actual Closure Date recorded (Status = "Closed").',
    formulaPlain: 'COUNT(Status = "Closed")',
    excelFormula: '=COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Status],"Closed")',
    unit: 'Count',
    frequency: 'Monthly',
    dataSource: 'Data_CAPA',
    direction: 'Informational',
    owner: 'Action Owners',
    interpretation: 'Shows completed corrective/preventive actions.',
    workedExample: '32 closed CAPAs out of 40 raised.',
  },
  {
    kpiId: 'KPI-24',
    name: 'Overdue CAPAs',
    category: 'CAPA',
    definition: 'Unclosed CAPAs whose Target Date has passed as of the reference reporting date.',
    formulaPlain: 'COUNT(Status = "Overdue")',
    excelFormula: '=COUNTIFS(tblCAPA[CAPA ID],"<>",tblCAPA[Status],"Overdue")',
    unit: 'Count',
    frequency: 'Monthly',
    dataSource: 'Data_CAPA',
    direction: 'Lower is better',
    owner: 'Department Managers',
    interpretation: 'Any overdue Critical/High CAPA requires immediate management intervention.',
    workedExample: '5 CAPAs past target date as of Dec 31.',
  },
  {
    kpiId: 'KPI-25',
    name: 'CAPA Closure Rate %',
    category: 'CAPA',
    definition: 'Proportion of raised CAPAs that have been closed.',
    formulaPlain: 'Closed CAPAs / Total CAPAs Raised',
    excelFormula: '=IFERROR(Closed / Total, 0)',
    unit: '%',
    frequency: 'Monthly',
    dataSource: 'Data_CAPA',
    direction: 'Higher is better',
    owner: 'HSE Manager',
    interpretation: 'Target >= 90%. Below 81% indicates action backlog growth.',
    workedExample: 'Example: 36 closed / 40 raised = 90.0%.',
  },
  {
    kpiId: 'KPI-26',
    name: 'On-Time CAPA Closure Rate %',
    category: 'CAPA',
    definition: 'Percentage of closed CAPAs completed on or before their original Target Date.',
    formulaPlain: 'COUNT(Status="Closed" AND Closed On Time?="Yes") / Closed CAPAs',
    excelFormula: '=IFERROR(COUNTIFS(tblCAPA[Status],"Closed",tblCAPA[Closed On Time?],"Yes")/COUNTIFS(tblCAPA[Status],"Closed"),0)',
    unit: '%',
    frequency: 'Monthly',
    dataSource: 'Data_CAPA',
    direction: 'Higher is better',
    owner: 'Action Owners',
    interpretation: 'Target >= 85%. Measures schedule discipline and realistic target setting.',
    workedExample: 'Example: 28 on-time / 32 closed = 87.5%.',
  },
  {
    kpiId: 'KPI-27',
    name: 'Overdue CAPA %',
    category: 'CAPA',
    definition: 'Percentage of currently open (unclosed) CAPAs that are past their target date.',
    formulaPlain: 'Overdue CAPAs / Open (Active) CAPAs',
    excelFormula: '=IFERROR(Overdue / OpenActive, 0)',
    unit: '%',
    frequency: 'Monthly',
    dataSource: 'Data_CAPA',
    direction: 'Lower is better',
    owner: 'CAPA Coordinator',
    interpretation: 'Target <= 10%. High ratio signals stale backlog requiring reprioritization.',
    workedExample: '2 overdue out of 20 open = 10.0%.',
  },
  {
    kpiId: 'KPI-28',
    name: 'Average Closure Time (days)',
    category: 'CAPA',
    definition: 'Mean calendar days from Date Raised to Actual Closure Date for all closed CAPAs.',
    formulaPlain: 'AVERAGE(Actual Closure Date - Date Raised) for Closed CAPAs',
    excelFormula: '=IFERROR(AVERAGEIFS(tblCAPA[Days Open],tblCAPA[Status],"Closed"),0)',
    unit: 'Days',
    frequency: 'Monthly',
    dataSource: 'Data_CAPA',
    direction: 'Lower is better',
    owner: 'HSE Manager',
    interpretation: 'Target <= 30 days. Monitors responsiveness and turnaround efficiency.',
    workedExample: 'Example: 32 closed CAPAs totaling 768 open days -> 768 / 32 = 24.0 days.',
  },
  {
    kpiId: 'KPI-29',
    name: 'Average Overdue Days',
    category: 'CAPA',
    definition: 'Mean days past Target Date across all currently overdue CAPAs.',
    formulaPlain: 'AVERAGE(Reference Date - Target Date) for Overdue CAPAs',
    excelFormula: '=IFERROR(AVERAGEIFS(tblCAPA[Days Overdue],tblCAPA[Status],"Overdue"),0)',
    unit: 'Days',
    frequency: 'Monthly',
    dataSource: 'Data_CAPA',
    direction: 'Lower is better',
    owner: 'CAPA Coordinator',
    interpretation: 'Indicates age severity of overdue commitments.',
    workedExample: '5 overdue CAPAs averaging 42 days past target.',
  },
  {
    kpiId: 'KPI-30',
    name: 'CAPA Effectiveness Rate %',
    category: 'CAPA',
    definition: 'Percentage of closed CAPAs whose effectiveness has been independently verified.',
    formulaPlain: 'COUNT(Status="Closed" AND Effectiveness Verified="Yes") / Closed CAPAs',
    excelFormula: '=IFERROR(COUNTIFS(tblCAPA[Status],"Closed",tblCAPA[Effectiveness Verified],"Yes")/COUNTIFS(tblCAPA[Status],"Closed"),0)',
    unit: '%',
    frequency: 'Monthly',
    dataSource: 'Data_CAPA',
    direction: 'Higher is better',
    owner: 'HSE Auditor',
    interpretation: 'Target >= 95%. Ensures fixes actually eliminated root causes rather than superficial sign-off.',
    workedExample: '32 verified effective / 32 closed = 100.0%.',
  },
  {
    kpiId: 'KPI-31',
    name: 'Repeat Incident Rate %',
    category: 'CAPA',
    definition: 'Percentage of closed CAPAs where a recurrence of the underlying issue occurred.',
    formulaPlain: 'COUNT(Status="Closed" AND Recurrence?="Yes") / Closed CAPAs',
    excelFormula: '=IFERROR(COUNTIFS(tblCAPA[Status],"Closed",tblCAPA[Recurrence?],"Yes")/COUNTIFS(tblCAPA[Status],"Closed"),0)',
    unit: '%',
    frequency: 'Monthly',
    dataSource: 'Data_CAPA',
    direction: 'Lower is better',
    owner: 'HSE Manager',
    interpretation: 'Target <= 2%. Any value > 2.2% triggers root-cause methodology review.',
    workedExample: '1 recurrence / 32 closed = 3.1%.',
  },
];
