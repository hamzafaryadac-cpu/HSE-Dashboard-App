import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ACTION_TYPES,
  CAPA_SOURCES,
  CapaRow,
  DEPARTMENTS,
  EVENT_TYPES,
  HoursRow,
  INSPECTION_TYPES,
  INV_STATUSES,
  IncidentRow,
  InspectionRow,
  MONTHS,
  MonthCode,
  OWNERS,
  PERSON_TYPES,
  PRIORITIES,
  ROOT_CAUSES,
  SEVERITIES,
  TrainingRow,
  WorkbookDataset,
  defaultResponsibilityForDept,
} from '../data/hseSampleData';
import {
  computeDashboardSnapshot,
  getMonthFromDate,
  isDart,
  isLti,
  isRecordable,
} from '../data/kpiCalculator';
import { SubmissionChanges, UserRole } from '../types/collaboration';

type RegisterTab = 'incidents' | 'capa' | 'hours' | 'inspections' | 'training';

const REGISTER_SESSION_KEY = 'itswf_register_tab';
const VALID_REGISTER_TABS: RegisterTab[] = ['incidents', 'capa', 'hours', 'inspections', 'training'];

const TAB_LABELS: Record<RegisterTab, string> = {
  incidents: 'Incident',
  capa: 'CAPA',
  hours: 'Hours Row',
  inspections: 'Inspection',
  training: 'Training Row',
};

function loadInitialRegisterTab(): RegisterTab {
  try {
    const saved = sessionStorage.getItem(REGISTER_SESSION_KEY) as RegisterTab | null;
    if (saved && VALID_REGISTER_TABS.includes(saved)) return saved;
  } catch {
    // Ignore
  }
  return 'incidents';
}

export function DataRegistersView({
  userRole,
  dataset,
  stagedChanges,
  submittingMerge,
  onUpdateDataset,
  onUpdateStagedChanges,
  onSubmitForApproval,
  onResetSample,
}: {
  userRole: UserRole;
  dataset: WorkbookDataset;
  stagedChanges: SubmissionChanges;
  submittingMerge: boolean;
  onUpdateDataset: (next: WorkbookDataset) => void;
  onUpdateStagedChanges: (next: SubmissionChanges) => void;
  onSubmitForApproval: () => void;
  onResetSample: () => void;
}) {
  const isAdmin = userRole === 'admin';
  const [tab, setTab] = useState<RegisterTab>(loadInitialRegisterTab);
  const [deptFilter, setDeptFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingStaged, setEditingStaged] = useState(false);

  const formContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(REGISTER_SESSION_KEY, tab);
    } catch {
      // Ignore
    }
  }, [tab]);

  // DOM focus & smooth scroll when opening Add/Edit form
  useEffect(() => {
    if (!showAddForm || !formContainerRef.current) return;
    formContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const firstInput = formContainerRef.current.querySelector<HTMLElement>(
      'input:not([type="hidden"]), select'
    );
    if (firstInput) {
      const timer = window.setTimeout(() => firstInput.focus(), 80);
      return () => window.clearTimeout(timer);
    }
  }, [showAddForm, editingIndex, tab]);

  const lists = dataset.settings.customLists;
  const depts = lists?.departments?.length ? lists.departments : [...DEPARTMENTS];
  const owners = lists?.owners?.length ? lists.owners : [...OWNERS];
  const rootCauses = lists?.rootCauses?.length ? lists.rootCauses : [...ROOT_CAUSES];
  const capaSources = lists?.capaSources?.length ? lists.capaSources : [...CAPA_SOURCES];

  const responsibilitySuggestions = useMemo(() => {
    const set = new Set<string>();
    owners.forEach((o) => set.add(o));
    depts.forEach((d) => set.add(`${d} Section`));
    return Array.from(set);
  }, [owners, depts]);

  const snapshot = useMemo(() => computeDashboardSnapshot(dataset), [dataset]);
  const defaultYear = dataset.settings.reportingYear || 2026;
  const defaultMonth = dataset.settings.reportingMonth || 'Dec';
  const defaultDate = `${defaultYear}-${String(MONTHS.indexOf(defaultMonth) + 1).padStart(2, '0')}-28`;
  const defaultResp = defaultResponsibilityForDept(depts[0]);

  // Incident form state
  const [incForm, setIncForm] = useState<Omit<IncidentRow, 'id'>>({
    date: defaultDate,
    department: depts[0],
    location: 'Line 1 Packaging',
    eventType: 'Near Miss',
    severity: 'Low',
    personType: PERSON_TYPES[0],
    lostDays: 0,
    restrictedDays: 0,
    rootCauseCategory: rootCauses[0],
    investigationStatus: INV_STATUSES[0],
    linkedCapaId: '-',
    responsibility: defaultResp,
  });

  // CAPA form state
  const [capaForm, setCapaForm] = useState<Omit<CapaRow, 'id'>>({
    source: capaSources[0] as CapaRow['source'],
    sourceReference: 'MANUAL-ENTRY',
    department: depts[0],
    actionType: 'Corrective',
    description: '',
    priority: 'Medium',
    owner: owners[0],
    dateRaised: defaultDate,
    targetDate: `${defaultYear + 1}-01-25`,
    actualClosureDate: '',
    effectivenessVerified: 'Pending',
    effectivenessVerificationDate: '',
    recurrence: 'No',
    responsibility: defaultResp,
  });

  // Hours form state
  const [hoursForm, setHoursForm] = useState<HoursRow>({
    month: defaultMonth,
    department: depts[0],
    averageHeadcount: 100,
    totalManHours: 16800,
    overtimeHours: 650,
    contractorManHours: 1200,
    responsibility: defaultResp,
  });

  // Inspection form state
  const [inspForm, setInspForm] = useState<InspectionRow>({
    date: defaultDate,
    department: depts[0],
    type: INSPECTION_TYPES[0],
    planned: 'Y',
    completed: 'Y',
    findingsRaised: 3,
    findingsClosed: 3,
    ppeCompliantObservations: 19,
    totalObservations: 20,
    riskLevel: 'Low',
    responsibility: defaultResp,
  });

  // Training form state
  const [trainForm, setTrainForm] = useState<TrainingRow>({
    month: defaultMonth,
    department: depts[0],
    trainingsPlanned: 4,
    trainingsCompleted: 4,
    employeesRequired: 40,
    employeesTrained: 39,
    responsibility: defaultResp,
  });

  const resetFormsForAdd = (activeTab: RegisterTab) => {
    setEditingIndex(null);
    if (activeTab === 'incidents') {
      setIncForm({
        date: defaultDate,
        department: depts[0],
        location: 'Line 1 Packaging',
        eventType: 'Near Miss',
        severity: 'Low',
        personType: PERSON_TYPES[0],
        lostDays: 0,
        restrictedDays: 0,
        rootCauseCategory: rootCauses[0],
        investigationStatus: INV_STATUSES[0],
        linkedCapaId: '-',
        responsibility: defaultResponsibilityForDept(depts[0]),
      });
    } else if (activeTab === 'capa') {
      setCapaForm({
        source: capaSources[0] as CapaRow['source'],
        sourceReference: 'MANUAL-ENTRY',
        department: depts[0],
        actionType: 'Corrective',
        description: '',
        priority: 'Medium',
        owner: owners[0],
        dateRaised: defaultDate,
        targetDate: `${defaultYear + 1}-01-25`,
        actualClosureDate: '',
        effectivenessVerified: 'Pending',
        effectivenessVerificationDate: '',
        recurrence: 'No',
        responsibility: defaultResponsibilityForDept(depts[0]),
      });
    } else if (activeTab === 'hours') {
      setHoursForm({
        month: defaultMonth,
        department: depts[0],
        averageHeadcount: 100,
        totalManHours: 16800,
        overtimeHours: 650,
        contractorManHours: 1200,
        responsibility: defaultResponsibilityForDept(depts[0]),
      });
    } else if (activeTab === 'inspections') {
      setInspForm({
        date: defaultDate,
        department: depts[0],
        type: INSPECTION_TYPES[0],
        planned: 'Y',
        completed: 'Y',
        findingsRaised: 3,
        findingsClosed: 3,
        ppeCompliantObservations: 19,
        totalObservations: 20,
        riskLevel: 'Low',
        responsibility: defaultResponsibilityForDept(depts[0]),
      });
    } else if (activeTab === 'training') {
      setTrainForm({
        month: defaultMonth,
        department: depts[0],
        trainingsPlanned: 4,
        trainingsCompleted: 4,
        employeesRequired: 40,
        employeesTrained: 39,
        responsibility: defaultResponsibilityForDept(depts[0]),
      });
    }
  };

  const openAddForm = () => {
    resetFormsForAdd(tab);
    setEditingStaged(!isAdmin);
    setShowAddForm(true);
  };

  const startEditRow = (idx: number, staged = false) => {
    if (!staged && !isAdmin) return;
    setEditingIndex(idx);
    setEditingStaged(staged);
    setShowAddForm(true);
    if (tab === 'incidents') {
      const r = staged ? stagedChanges.incidents[idx] : dataset.incidents[idx];
      if (r) {
        const { id: _id, ...rest } = r;
        setIncForm({ ...rest, responsibility: r.responsibility || defaultResponsibilityForDept(r.department) });
      }
    } else if (tab === 'capa') {
      const r = staged ? stagedChanges.capas[idx] : dataset.capas[idx];
      if (r) {
        const { id: _id, ...rest } = r;
        setCapaForm({ ...rest, responsibility: r.responsibility || defaultResponsibilityForDept(r.department) });
      }
    } else if (tab === 'hours') {
      const r = staged ? stagedChanges.hours[idx] : dataset.hours[idx];
      if (r) setHoursForm({ ...r, responsibility: r.responsibility || defaultResponsibilityForDept(r.department) });
    } else if (tab === 'inspections') {
      const r = staged ? stagedChanges.inspections[idx] : dataset.inspections[idx];
      if (r) setInspForm({ ...r, responsibility: r.responsibility || defaultResponsibilityForDept(r.department) });
    } else if (tab === 'training') {
      const r = staged ? stagedChanges.training[idx] : dataset.training[idx];
      if (r) setTrainForm({ ...r, responsibility: r.responsibility || defaultResponsibilityForDept(r.department) });
    }
  };

  const deleteRow = (idx: number, staged = false) => {
    if (!staged && !isAdmin) return;
    if (editingIndex === idx && editingStaged === staged) {
      setEditingIndex(null);
      setShowAddForm(false);
    }
    if (staged) {
      if (tab === 'incidents') {
        onUpdateStagedChanges({ ...stagedChanges, incidents: stagedChanges.incidents.filter((_, i) => i !== idx) });
      } else if (tab === 'capa') {
        onUpdateStagedChanges({ ...stagedChanges, capas: stagedChanges.capas.filter((_, i) => i !== idx) });
      } else if (tab === 'hours') {
        onUpdateStagedChanges({ ...stagedChanges, hours: stagedChanges.hours.filter((_, i) => i !== idx) });
      } else if (tab === 'inspections') {
        onUpdateStagedChanges({ ...stagedChanges, inspections: stagedChanges.inspections.filter((_, i) => i !== idx) });
      } else if (tab === 'training') {
        onUpdateStagedChanges({ ...stagedChanges, training: stagedChanges.training.filter((_, i) => i !== idx) });
      }
      return;
    }
    if (tab === 'incidents') {
      onUpdateDataset({ ...dataset, incidents: dataset.incidents.filter((_, i) => i !== idx) });
    } else if (tab === 'capa') {
      onUpdateDataset({ ...dataset, capas: dataset.capas.filter((_, i) => i !== idx) });
    } else if (tab === 'hours') {
      onUpdateDataset({ ...dataset, hours: dataset.hours.filter((_, i) => i !== idx) });
    } else if (tab === 'inspections') {
      onUpdateDataset({ ...dataset, inspections: dataset.inspections.filter((_, i) => i !== idx) });
    } else if (tab === 'training') {
      onUpdateDataset({ ...dataset, training: dataset.training.filter((_, i) => i !== idx) });
    }
  };

  const handleSaveIncident = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanResp = incForm.responsibility?.trim() || defaultResponsibilityForDept(incForm.department);
    const lostDays = Number(incForm.lostDays) || 0;
    const restrictedDays = Number(incForm.restrictedDays) || 0;

    if (!isAdmin || editingStaged) {
      if (editingIndex !== null && stagedChanges.incidents[editingIndex]) {
        const updated = [...stagedChanges.incidents];
        updated[editingIndex] = {
          ...incForm,
          id: updated[editingIndex].id,
          lostDays,
          restrictedDays,
          responsibility: cleanResp,
        };
        onUpdateStagedChanges({ ...stagedChanges, incidents: updated });
      } else {
        const id = `DRAFT-INC-${stagedChanges.incidents.length + 1}`;
        onUpdateStagedChanges({
          ...stagedChanges,
          incidents: [
            ...stagedChanges.incidents,
            { id, ...incForm, lostDays, restrictedDays, responsibility: cleanResp },
          ],
        });
      }
      setShowAddForm(false);
      setEditingIndex(null);
      return;
    }

    if (editingIndex !== null && dataset.incidents[editingIndex]) {
      const updated = [...dataset.incidents];
      updated[editingIndex] = {
        ...incForm,
        id: updated[editingIndex].id,
        lostDays,
        restrictedDays,
        responsibility: cleanResp,
      };
      onUpdateDataset({ ...dataset, incidents: updated });
    } else {
      const nextNum = dataset.incidents.length + 1;
      const id = `INC-${defaultYear}-${String(nextNum).padStart(3, '0')}`;
      onUpdateDataset({
        ...dataset,
        incidents: [
          ...dataset.incidents,
          { id, ...incForm, lostDays, restrictedDays, responsibility: cleanResp },
        ],
      });
    }
    setShowAddForm(false);
    setEditingIndex(null);
  };

  const handleSaveCapa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!capaForm.description.trim()) return;
    const cleanResp = capaForm.responsibility?.trim() || defaultResponsibilityForDept(capaForm.department);

    if (!isAdmin || editingStaged) {
      if (editingIndex !== null && stagedChanges.capas[editingIndex]) {
        const updated = [...stagedChanges.capas];
        updated[editingIndex] = {
          ...capaForm,
          id: updated[editingIndex].id,
          description: capaForm.description.trim(),
          responsibility: cleanResp,
        };
        onUpdateStagedChanges({ ...stagedChanges, capas: updated });
      } else {
        const id = `DRAFT-CAPA-${stagedChanges.capas.length + 1}`;
        onUpdateStagedChanges({
          ...stagedChanges,
          capas: [
            ...stagedChanges.capas,
            { id, ...capaForm, description: capaForm.description.trim(), responsibility: cleanResp },
          ],
        });
      }
      setShowAddForm(false);
      setEditingIndex(null);
      return;
    }

    if (editingIndex !== null && dataset.capas[editingIndex]) {
      const updated = [...dataset.capas];
      updated[editingIndex] = {
        ...capaForm,
        id: updated[editingIndex].id,
        description: capaForm.description.trim(),
        responsibility: cleanResp,
      };
      onUpdateDataset({ ...dataset, capas: updated });
    } else {
      const nextNum = dataset.capas.length + 1;
      const id = `CAPA-${defaultYear}-${String(nextNum).padStart(3, '0')}`;
      onUpdateDataset({
        ...dataset,
        capas: [
          ...dataset.capas,
          { id, ...capaForm, description: capaForm.description.trim(), responsibility: cleanResp },
        ],
      });
    }
    setShowAddForm(false);
    setEditingIndex(null);
  };

  const handleSaveHours = (e: React.FormEvent) => {
    e.preventDefault();
    const clean: HoursRow = {
      month: hoursForm.month,
      department: hoursForm.department,
      averageHeadcount: Number(hoursForm.averageHeadcount) || 0,
      totalManHours: Number(hoursForm.totalManHours) || 0,
      overtimeHours: Number(hoursForm.overtimeHours) || 0,
      contractorManHours: Number(hoursForm.contractorManHours) || 0,
      responsibility: hoursForm.responsibility?.trim() || defaultResponsibilityForDept(hoursForm.department),
    };

    if (!isAdmin || editingStaged) {
      if (editingIndex !== null && stagedChanges.hours[editingIndex]) {
        const updated = [...stagedChanges.hours];
        updated[editingIndex] = clean;
        onUpdateStagedChanges({ ...stagedChanges, hours: updated });
      } else {
        onUpdateStagedChanges({ ...stagedChanges, hours: [...stagedChanges.hours, clean] });
      }
      setShowAddForm(false);
      setEditingIndex(null);
      return;
    }

    if (editingIndex !== null && dataset.hours[editingIndex]) {
      const updated = [...dataset.hours];
      updated[editingIndex] = clean;
      onUpdateDataset({ ...dataset, hours: updated });
    } else {
      onUpdateDataset({ ...dataset, hours: [...dataset.hours, clean] });
    }
    setShowAddForm(false);
    setEditingIndex(null);
  };

  const handleSaveInspection = (e: React.FormEvent) => {
    e.preventDefault();
    const clean: InspectionRow = {
      ...inspForm,
      findingsRaised: Number(inspForm.findingsRaised) || 0,
      findingsClosed: Number(inspForm.findingsClosed) || 0,
      ppeCompliantObservations: Number(inspForm.ppeCompliantObservations) || 0,
      totalObservations: Number(inspForm.totalObservations) || 0,
      responsibility: inspForm.responsibility?.trim() || defaultResponsibilityForDept(inspForm.department),
    };

    if (!isAdmin || editingStaged) {
      if (editingIndex !== null && stagedChanges.inspections[editingIndex]) {
        const updated = [...stagedChanges.inspections];
        updated[editingIndex] = clean;
        onUpdateStagedChanges({ ...stagedChanges, inspections: updated });
      } else {
        onUpdateStagedChanges({ ...stagedChanges, inspections: [...stagedChanges.inspections, clean] });
      }
      setShowAddForm(false);
      setEditingIndex(null);
      return;
    }

    if (editingIndex !== null && dataset.inspections[editingIndex]) {
      const updated = [...dataset.inspections];
      updated[editingIndex] = clean;
      onUpdateDataset({ ...dataset, inspections: updated });
    } else {
      onUpdateDataset({ ...dataset, inspections: [...dataset.inspections, clean] });
    }
    setShowAddForm(false);
    setEditingIndex(null);
  };

  const handleSaveTraining = (e: React.FormEvent) => {
    e.preventDefault();
    const clean: TrainingRow = {
      month: trainForm.month,
      department: trainForm.department,
      trainingsPlanned: Number(trainForm.trainingsPlanned) || 0,
      trainingsCompleted: Number(trainForm.trainingsCompleted) || 0,
      employeesRequired: Number(trainForm.employeesRequired) || 0,
      employeesTrained: Number(trainForm.employeesTrained) || 0,
      responsibility: trainForm.responsibility?.trim() || defaultResponsibilityForDept(trainForm.department),
    };

    if (!isAdmin || editingStaged) {
      if (editingIndex !== null && stagedChanges.training[editingIndex]) {
        const updated = [...stagedChanges.training];
        updated[editingIndex] = clean;
        onUpdateStagedChanges({ ...stagedChanges, training: updated });
      } else {
        onUpdateStagedChanges({ ...stagedChanges, training: [...stagedChanges.training, clean] });
      }
      setShowAddForm(false);
      setEditingIndex(null);
      return;
    }

    if (editingIndex !== null && dataset.training[editingIndex]) {
      const updated = [...dataset.training];
      updated[editingIndex] = clean;
      onUpdateDataset({ ...dataset, training: updated });
    } else {
      onUpdateDataset({ ...dataset, training: [...dataset.training, clean] });
    }
    setShowAddForm(false);
    setEditingIndex(null);
  };

  const clearCurrentTable = () => {
    if (!isAdmin) return;
    setShowAddForm(false);
    setEditingIndex(null);
    if (tab === 'incidents') onUpdateDataset({ ...dataset, incidents: [] });
    if (tab === 'capa') onUpdateDataset({ ...dataset, capas: [] });
    if (tab === 'hours') onUpdateDataset({ ...dataset, hours: [] });
    if (tab === 'inspections') onUpdateDataset({ ...dataset, inspections: [] });
    if (tab === 'training') onUpdateDataset({ ...dataset, training: [] });
  };

  const q = search.trim().toLowerCase();
  const currentTotalCount =
    tab === 'incidents'
      ? dataset.incidents.length
      : tab === 'capa'
      ? dataset.capas.length
      : tab === 'hours'
      ? dataset.hours.length
      : tab === 'inspections'
      ? dataset.inspections.length
      : dataset.training.length;

  const filteredIncidents = dataset.incidents
    .map((r, idx) => ({ r, idx }))
    .filter(({ r }) => (deptFilter === 'All' || r.department === deptFilter) && (!q || JSON.stringify(r).toLowerCase().includes(q)));

  const filteredCapas = snapshot.computedCapas
    .map((r, idx) => ({ r, idx }))
    .filter(({ r }) => (deptFilter === 'All' || r.department === deptFilter) && (!q || JSON.stringify(r).toLowerCase().includes(q)));

  const filteredHours = dataset.hours
    .map((r, idx) => ({ r, idx }))
    .filter(({ r }) => (deptFilter === 'All' || r.department === deptFilter) && (!q || JSON.stringify(r).toLowerCase().includes(q)));

  const filteredInspections = dataset.inspections
    .map((r, idx) => ({ r, idx }))
    .filter(({ r }) => (deptFilter === 'All' || r.department === deptFilter) && (!q || JSON.stringify(r).toLowerCase().includes(q)));

  const filteredTraining = dataset.training
    .map((r, idx) => ({ r, idx }))
    .filter(({ r }) => (deptFilter === 'All' || r.department === deptFilter) && (!q || JSON.stringify(r).toLowerCase().includes(q)));

  const filteredCount =
    tab === 'incidents'
      ? filteredIncidents.length
      : tab === 'capa'
      ? filteredCapas.length
      : tab === 'hours'
      ? filteredHours.length
      : tab === 'inspections'
      ? filteredInspections.length
      : filteredTraining.length;

  const registerOptions: [RegisterTab, string][] = [
    ['incidents', `Data_Incidents (${dataset.incidents.length})`],
    ['capa', `Data_CAPA (${dataset.capas.length})`],
    ['hours', `Data_Hours (${dataset.hours.length})`],
    ['inspections', `Data_Inspections (${dataset.inspections.length})`],
    ['training', `Data_Training (${dataset.training.length})`],
  ];

  const inputCls =
    'w-full border border-[var(--border-color)] bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--brand-primary)]';
  const labelCls = 'block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1';

  const totalStagedRows =
    stagedChanges.incidents.length +
    stagedChanges.capas.length +
    stagedChanges.hours.length +
    stagedChanges.inspections.length +
    stagedChanges.training.length +
    stagedChanges.pictures.length;

  const stagedTabRows =
    tab === 'incidents'
      ? stagedChanges.incidents
      : tab === 'capa'
      ? stagedChanges.capas
      : tab === 'hours'
      ? stagedChanges.hours
      : tab === 'inspections'
      ? stagedChanges.inspections
      : stagedChanges.training;

  return (
    <div className="space-y-4">
      {/* Shared Datalist for Assigning Responsibility (Individuals or Sections) */}
      <datalist id="responsibility-suggestions">
        {responsibilitySuggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      {/* Non-admin Session Staging Banner */}
      {!isAdmin && totalStagedRows > 0 && (
        <div className="border-2 border-[#F9A825] bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-xs text-slate-800">
            <strong className="text-[#1F2A44]">Session Draft Ready ({totalStagedRows} items):</strong>{' '}
            Your staged register rows and pictures are stored in browser <span className="font-mono-num">sessionStorage</span>. Submit for Admin approval to merge into the Master Excel workbook.
          </div>
          <button
            type="button"
            onClick={onSubmitForApproval}
            disabled={submittingMerge}
            className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] text-white hover:bg-[#256628] disabled:opacity-60 shrink-0"
          >
            {submittingMerge ? 'Submitting...' : `Submit Drafts to Admin (${totalStagedRows})`}
          </button>
        </div>
      )}

      <div className="border border-slate-300 bg-white">
        <div className="bg-[#1F2A44] text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-bold">
              {isAdmin
                ? 'Master Excel Data Registers (Admin CRUD & Responsibility)'
                : 'HSE Data Registers (Stage Additions & Track Master Records)'}
            </h1>
            <p className="text-xs text-slate-200">
              {isAdmin
                ? 'All 5 tables include Assigned Responsibility and update the master workbook directly.'
                : 'Add rows to your session draft below and submit for Admin approval to merge into the master file.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => (showAddForm ? (setShowAddForm(false), setEditingIndex(null)) : openAddForm())}
              className="px-3 py-1.5 text-xs font-semibold bg-white text-[#1F2A44] hover:bg-slate-100 whitespace-nowrap"
            >
              {showAddForm ? 'Cancel' : isAdmin ? `+ Add ${TAB_LABELS[tab]}` : `+ Stage ${TAB_LABELS[tab]}`}
            </button>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={clearCurrentTable}
                  className="px-3 py-1.5 text-xs font-semibold border border-white/40 text-white hover:bg-white/10 whitespace-nowrap"
                >
                  Clear Table
                </button>
                <button
                  type="button"
                  onClick={onResetSample}
                  className="px-3 py-1.5 text-xs font-semibold border border-white/40 text-white hover:bg-white/10 whitespace-nowrap"
                >
                  Reset Sample
                </button>
              </>
            )}
          </div>
        </div>

        {/* Uncluttered Sub-Tabs (Clean dropdown on mobile, wrapped buttons on desktop — zero scrollbar) */}
        <div className="px-4 py-3 bg-[var(--surface-muted)] dark:bg-slate-800 border-t border-[var(--border-color)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Mobile clean selector */}
          <div className="sm:hidden">
            <label htmlFor="mobile-register-select" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Active Data Sheet
            </label>
            <select
              id="mobile-register-select"
              value={tab}
              onChange={(e) => {
                setTab(e.target.value as RegisterTab);
                setShowAddForm(false);
                setEditingIndex(null);
              }}
              className="w-full border border-[var(--brand-primary)] bg-white dark:bg-slate-900 text-slate-900 dark:text-white px-3 py-2 text-xs font-bold"
            >
              {registerOptions.map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>

          {/* Desktop clean sub-tabs */}
          <div className="hidden sm:flex flex-wrap items-center gap-1.5">
            {registerOptions.map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setTab(k);
                  setShowAddForm(false);
                  setEditingIndex(null);
                }}
                className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  tab === k
                    ? 'bg-[var(--brand-primary)] text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-[var(--border-color)] hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="border border-[var(--border-color)] bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs"
            >
              <option value="All">All Departments</option>
              {depts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search rows or assigned..."
              className="border border-[var(--border-color)] bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs w-full sm:w-48"
            />
          </div>
        </div>

        {/* Add / Edit Forms for ALL 5 Registers with Assigned Responsibility */}
        <AnimatePresence initial={false}>
          {showAddForm && (
            <motion.div
              ref={formContainerRef}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="border-t border-[var(--border-color)] bg-[var(--brand-soft)] dark:bg-slate-800/80"
            >
              {tab === 'incidents' && (
                <form onSubmit={handleSaveIncident} className="p-4 space-y-3">
                  <div className="text-xs font-bold text-[var(--brand-primary)] dark:text-blue-400">
                    {editingIndex !== null ? `Edit Incident (${dataset.incidents[editingIndex]?.id})` : 'Add New Incident Row'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                    <div>
                      <label className={labelCls}>Date</label>
                      <input type="date" value={incForm.date} onChange={(e) => setIncForm({ ...incForm, date: e.target.value })} className={inputCls} required />
                    </div>
                    <div>
                      <label className={labelCls}>Department</label>
                      <select value={incForm.department} onChange={(e) => setIncForm({ ...incForm, department: e.target.value })} className={inputCls}>
                        {depts.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Location</label>
                      <input type="text" value={incForm.location} onChange={(e) => setIncForm({ ...incForm, location: e.target.value })} className={inputCls} required />
                    </div>
                    <div>
                      <label className={labelCls}>Event Type</label>
                      <select value={incForm.eventType} onChange={(e) => setIncForm({ ...incForm, eventType: e.target.value as IncidentRow['eventType'] })} className={inputCls}>
                        {EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Severity / Lost Days</label>
                      <div className="flex gap-1">
                        <select value={incForm.severity} onChange={(e) => setIncForm({ ...incForm, severity: e.target.value as IncidentRow['severity'] })} className={`${inputCls} w-1/2`}>
                          {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <input type="number" min={0} value={incForm.lostDays} onChange={(e) => setIncForm({ ...incForm, lostDays: Number(e.target.value) })} className={`${inputCls} w-1/2`} />
                      </div>
                    </div>
                    <div>
                      <label className={labelCls}>Root Cause</label>
                      <select value={incForm.rootCauseCategory} onChange={(e) => setIncForm({ ...incForm, rootCauseCategory: e.target.value })} className={inputCls}>
                        {rootCauses.map((rc) => <option key={rc} value={rc}>{rc}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Person Type</label>
                      <select value={incForm.personType} onChange={(e) => setIncForm({ ...incForm, personType: e.target.value as IncidentRow['personType'] })} className={inputCls}>
                        {PERSON_TYPES.map((pt) => <option key={pt} value={pt}>{pt}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Status</label>
                      <select value={incForm.investigationStatus} onChange={(e) => setIncForm({ ...incForm, investigationStatus: e.target.value as IncidentRow['investigationStatus'] })} className={inputCls}>
                        {INV_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Restricted Days</label>
                      <input type="number" min={0} value={incForm.restrictedDays} onChange={(e) => setIncForm({ ...incForm, restrictedDays: Number(e.target.value) })} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Linked CAPA ID</label>
                      <input type="text" value={incForm.linkedCapaId} onChange={(e) => setIncForm({ ...incForm, linkedCapaId: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Assigned Responsibility (Individual / Section)</label>
                      <input
                        type="text"
                        list="responsibility-suggestions"
                        value={incForm.responsibility || ''}
                        onChange={(e) => setIncForm({ ...incForm, responsibility: e.target.value })}
                        placeholder="Owner or Section"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <button type="submit" className="w-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white px-3 py-2 text-xs font-semibold">
                        {editingIndex !== null ? 'Update Incident' : 'Save Incident Row'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {tab === 'capa' && (
                <form onSubmit={handleSaveCapa} className="p-4 space-y-3">
                  <div className="text-xs font-bold text-[var(--brand-primary)] dark:text-blue-400">
                    {editingIndex !== null ? `Edit CAPA (${dataset.capas[editingIndex]?.id})` : 'Add New CAPA Row'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                    <div>
                      <label className={labelCls}>Source</label>
                      <select value={capaForm.source} onChange={(e) => setCapaForm({ ...capaForm, source: e.target.value as CapaRow['source'] })} className={inputCls}>
                        {capaSources.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Department / Action</label>
                      <div className="flex gap-1">
                        <select value={capaForm.department} onChange={(e) => setCapaForm({ ...capaForm, department: e.target.value })} className={`${inputCls} w-1/2`}>
                          {depts.map((d) => <option key={d} value={d}>{d}</option>)}
                        </select>
                        <select value={capaForm.actionType} onChange={(e) => setCapaForm({ ...capaForm, actionType: e.target.value as CapaRow['actionType'] })} className={`${inputCls} w-1/2`}>
                          {ACTION_TYPES.map((a) => <option key={a} value={a}>{a}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Description</label>
                      <input type="text" value={capaForm.description} onChange={(e) => setCapaForm({ ...capaForm, description: e.target.value })} placeholder="Corrective or preventive action..." className={inputCls} required />
                    </div>
                    <div>
                      <label className={labelCls}>Priority / Owner</label>
                      <div className="flex gap-1">
                        <select value={capaForm.priority} onChange={(e) => setCapaForm({ ...capaForm, priority: e.target.value as CapaRow['priority'] })} className={`${inputCls} w-1/2`}>
                          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                        </select>
                        <select value={capaForm.owner} onChange={(e) => setCapaForm({ ...capaForm, owner: e.target.value })} className={`${inputCls} w-1/2`}>
                          {owners.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className={labelCls}>Assigned Section / Responsibility</label>
                      <input
                        type="text"
                        list="responsibility-suggestions"
                        value={capaForm.responsibility || ''}
                        onChange={(e) => setCapaForm({ ...capaForm, responsibility: e.target.value })}
                        placeholder="Individual or Section"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Date Raised</label>
                      <input type="date" value={capaForm.dateRaised} onChange={(e) => setCapaForm({ ...capaForm, dateRaised: e.target.value })} className={inputCls} required />
                    </div>
                    <div>
                      <label className={labelCls}>Target Date</label>
                      <input type="date" value={capaForm.targetDate} onChange={(e) => setCapaForm({ ...capaForm, targetDate: e.target.value })} className={inputCls} required />
                    </div>
                    <div>
                      <label className={labelCls}>Actual Closure (Optional)</label>
                      <input type="date" value={capaForm.actualClosureDate} onChange={(e) => setCapaForm({ ...capaForm, actualClosureDate: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Effectiveness Verified</label>
                      <select value={capaForm.effectivenessVerified} onChange={(e) => setCapaForm({ ...capaForm, effectivenessVerified: e.target.value as CapaRow['effectivenessVerified'] })} className={inputCls}>
                        <option value="Pending">Pending</option>
                        <option value="Yes">Yes</option>
                        <option value="No">No</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Recurrence?</label>
                      <select value={capaForm.recurrence} onChange={(e) => setCapaForm({ ...capaForm, recurrence: e.target.value as CapaRow['recurrence'] })} className={inputCls}>
                        <option value="No">No</option>
                        <option value="Yes">Yes</option>
                      </select>
                    </div>
                    <div>
                      <button type="submit" className="w-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white px-3 py-2 text-xs font-semibold">
                        {editingIndex !== null ? 'Update CAPA' : 'Save CAPA Row'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {tab === 'hours' && (
                <form onSubmit={handleSaveHours} className="p-4 space-y-3">
                  <div className="text-xs font-bold text-[var(--brand-primary)] dark:text-blue-400">
                    {editingIndex !== null ? 'Edit Hours & Headcount Row' : 'Add New Hours & Headcount Row'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className={labelCls}>Month</label>
                      <select value={hoursForm.month} onChange={(e) => setHoursForm({ ...hoursForm, month: e.target.value as MonthCode })} className={inputCls}>
                        {MONTHS.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Department</label>
                      <select value={hoursForm.department} onChange={(e) => setHoursForm({ ...hoursForm, department: e.target.value })} className={inputCls}>
                        {depts.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Avg Headcount</label>
                      <input type="number" min={0} value={hoursForm.averageHeadcount} onChange={(e) => setHoursForm({ ...hoursForm, averageHeadcount: Number(e.target.value) })} className={`${inputCls} font-mono-num`} required />
                    </div>
                    <div>
                      <label className={labelCls}>Total Man-Hours</label>
                      <input type="number" min={0} value={hoursForm.totalManHours} onChange={(e) => setHoursForm({ ...hoursForm, totalManHours: Number(e.target.value) })} className={`${inputCls} font-mono-num`} required />
                    </div>
                    <div>
                      <label className={labelCls}>Overtime Hours</label>
                      <input type="number" min={0} value={hoursForm.overtimeHours} onChange={(e) => setHoursForm({ ...hoursForm, overtimeHours: Number(e.target.value) })} className={`${inputCls} font-mono-num`} required />
                    </div>
                    <div>
                      <label className={labelCls}>Contractor Hours</label>
                      <input type="number" min={0} value={hoursForm.contractorManHours} onChange={(e) => setHoursForm({ ...hoursForm, contractorManHours: Number(e.target.value) })} className={`${inputCls} font-mono-num`} required />
                    </div>
                    <div>
                      <label className={labelCls}>Assigned Responsibility (Individual / Section)</label>
                      <input
                        type="text"
                        list="responsibility-suggestions"
                        value={hoursForm.responsibility || ''}
                        onChange={(e) => setHoursForm({ ...hoursForm, responsibility: e.target.value })}
                        placeholder="Owner or Section"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <button type="submit" className="w-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white px-3 py-2 text-xs font-semibold">
                        {editingIndex !== null ? 'Update Hours' : 'Save Hours Row'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {tab === 'inspections' && (
                <form onSubmit={handleSaveInspection} className="p-4 space-y-3">
                  <div className="text-xs font-bold text-[var(--brand-primary)] dark:text-blue-400">
                    {editingIndex !== null ? 'Edit Inspection / Observation Row' : 'Add New Inspection / Observation Row'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                    <div>
                      <label className={labelCls}>Date</label>
                      <input type="date" value={inspForm.date} onChange={(e) => setInspForm({ ...inspForm, date: e.target.value })} className={inputCls} required />
                    </div>
                    <div>
                      <label className={labelCls}>Department</label>
                      <select value={inspForm.department} onChange={(e) => setInspForm({ ...inspForm, department: e.target.value })} className={inputCls}>
                        {depts.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Inspection Type</label>
                      <select value={inspForm.type} onChange={(e) => setInspForm({ ...inspForm, type: e.target.value as InspectionRow['type'] })} className={inputCls}>
                        {INSPECTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Planned / Completed</label>
                      <div className="flex gap-1">
                        <select value={inspForm.planned} onChange={(e) => setInspForm({ ...inspForm, planned: e.target.value as 'Y' | 'N' })} className={`${inputCls} w-1/2`}>
                          <option value="Y">Planned: Y</option>
                          <option value="N">Planned: N</option>
                        </select>
                        <select value={inspForm.completed} onChange={(e) => setInspForm({ ...inspForm, completed: e.target.value as 'Y' | 'N' })} className={`${inputCls} w-1/2`}>
                          <option value="Y">Done: Y</option>
                          <option value="N">Done: N</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className={labelCls}>Risk Level</label>
                      <select value={inspForm.riskLevel} onChange={(e) => setInspForm({ ...inspForm, riskLevel: e.target.value as InspectionRow['riskLevel'] })} className={inputCls}>
                        {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Findings Raised</label>
                      <input type="number" min={0} value={inspForm.findingsRaised} onChange={(e) => setInspForm({ ...inspForm, findingsRaised: Number(e.target.value) })} className={`${inputCls} font-mono-num`} required />
                    </div>
                    <div>
                      <label className={labelCls}>Findings Closed</label>
                      <input type="number" min={0} value={inspForm.findingsClosed} onChange={(e) => setInspForm({ ...inspForm, findingsClosed: Number(e.target.value) })} className={`${inputCls} font-mono-num`} required />
                    </div>
                    <div>
                      <label className={labelCls}>PPE Compliant Obs</label>
                      <input type="number" min={0} value={inspForm.ppeCompliantObservations} onChange={(e) => setInspForm({ ...inspForm, ppeCompliantObservations: Number(e.target.value) })} className={`${inputCls} font-mono-num`} required />
                    </div>
                    <div>
                      <label className={labelCls}>Total Observations</label>
                      <input type="number" min={0} value={inspForm.totalObservations} onChange={(e) => setInspForm({ ...inspForm, totalObservations: Number(e.target.value) })} className={`${inputCls} font-mono-num`} required />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Assigned Responsibility (Individual / Section)</label>
                      <input
                        type="text"
                        list="responsibility-suggestions"
                        value={inspForm.responsibility || ''}
                        onChange={(e) => setInspForm({ ...inspForm, responsibility: e.target.value })}
                        placeholder="Owner or Section"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <button type="submit" className="w-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white px-3 py-2 text-xs font-semibold">
                        {editingIndex !== null ? 'Update Inspection' : 'Save Inspection Row'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {tab === 'training' && (
                <form onSubmit={handleSaveTraining} className="p-4 space-y-3">
                  <div className="text-xs font-bold text-[var(--brand-primary)] dark:text-blue-400">
                    {editingIndex !== null ? 'Edit Training Compliance Row' : 'Add New Training Compliance Row'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className={labelCls}>Month</label>
                      <select value={trainForm.month} onChange={(e) => setTrainForm({ ...trainForm, month: e.target.value as MonthCode })} className={inputCls}>
                        {MONTHS.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Department</label>
                      <select value={trainForm.department} onChange={(e) => setTrainForm({ ...trainForm, department: e.target.value })} className={inputCls}>
                        {depts.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Trainings Planned</label>
                      <input type="number" min={0} value={trainForm.trainingsPlanned} onChange={(e) => setTrainForm({ ...trainForm, trainingsPlanned: Number(e.target.value) })} className={`${inputCls} font-mono-num`} required />
                    </div>
                    <div>
                      <label className={labelCls}>Trainings Done</label>
                      <input type="number" min={0} value={trainForm.trainingsCompleted} onChange={(e) => setTrainForm({ ...trainForm, trainingsCompleted: Number(e.target.value) })} className={`${inputCls} font-mono-num`} required />
                    </div>
                    <div>
                      <label className={labelCls}>Emp Required</label>
                      <input type="number" min={0} value={trainForm.employeesRequired} onChange={(e) => setTrainForm({ ...trainForm, employeesRequired: Number(e.target.value) })} className={`${inputCls} font-mono-num`} required />
                    </div>
                    <div>
                      <label className={labelCls}>Emp Trained</label>
                      <input type="number" min={0} value={trainForm.employeesTrained} onChange={(e) => setTrainForm({ ...trainForm, employeesTrained: Number(e.target.value) })} className={`${inputCls} font-mono-num`} required />
                    </div>
                    <div>
                      <label className={labelCls}>Assigned Responsibility (Individual / Section)</label>
                      <input
                        type="text"
                        list="responsibility-suggestions"
                        value={trainForm.responsibility || ''}
                        onChange={(e) => setTrainForm({ ...trainForm, responsibility: e.target.value })}
                        placeholder="Owner or Section"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <button type="submit" className="w-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white px-3 py-2 text-xs font-semibold">
                        {editingIndex !== null ? 'Update Training' : 'Save Training Row'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* USER SESSION-STAGED DRAFT ROWS FOR ACTIVE TAB */}
        {!isAdmin && stagedTabRows.length > 0 && (
          <div className="border-t border-slate-300 bg-[#FFFDF2] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1F2A44]">
                Your Session Draft {TAB_LABELS[tab]}s ({stagedTabRows.length} waiting to submit)
              </span>
              <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#F9A825] text-black">
                Pending Submission
              </span>
            </div>
            <div className="space-y-2">
              {stagedTabRows.map((row, sIdx) => (
                <div
                  key={sIdx}
                  className="border border-[#F9A825] bg-white p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    {tab === 'incidents' && (
                      <span>
                        <strong>{(row as IncidentRow).date}</strong> · {(row as IncidentRow).department} ·{' '}
                        {(row as IncidentRow).eventType} ({(row as IncidentRow).severity})
                      </span>
                    )}
                    {tab === 'capa' && (
                      <span>
                        <strong>{(row as CapaRow).department}</strong> · {(row as CapaRow).priority} ·{' '}
                        {(row as CapaRow).description}
                      </span>
                    )}
                    {tab === 'hours' && (
                      <span>
                        <strong>{(row as HoursRow).month}</strong> · {(row as HoursRow).department} ·{' '}
                        {(row as HoursRow).totalManHours.toLocaleString()} hrs
                      </span>
                    )}
                    {tab === 'inspections' && (
                      <span>
                        <strong>{(row as InspectionRow).date}</strong> · {(row as InspectionRow).department} ·{' '}
                        {(row as InspectionRow).type}
                      </span>
                    )}
                    {tab === 'training' && (
                      <span>
                        <strong>{(row as TrainingRow).month}</strong> · {(row as TrainingRow).department} ·{' '}
                        {(row as TrainingRow).employeesTrained}/{(row as TrainingRow).employeesRequired} trained
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditRow(sIdx, true)}
                      className="px-2 py-1 text-[11px] font-semibold border border-slate-300 bg-white"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRow(sIdx, true)}
                      className="px-2 py-1 text-[11px] font-semibold border border-[#C62828] text-[#C62828] bg-white"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State Banner */}
        {filteredCount === 0 && (
          <div className="p-8 text-center border-t border-[var(--border-color)] bg-[var(--surface-muted)] dark:bg-slate-800/50 space-y-3">
            <div className="text-sm font-semibold text-[var(--brand-primary)] dark:text-white">
              {currentTotalCount === 0
                ? `Data_${tab.charAt(0).toUpperCase() + tab.slice(1)} is currently empty.`
                : 'No rows match the current Department / search filter.'}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {currentTotalCount === 0
                ? `Add your own ${TAB_LABELS[tab].toLowerCase()} records manually — KPI cards, charts, and Excel export will update automatically.`
                : 'Reset filters or add a new record to this register.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={openAddForm}
                className="px-4 py-2 text-xs font-semibold bg-[#1F2A44] text-white hover:bg-[#2C3A5C]"
              >
                {isAdmin ? `+ Add First ${TAB_LABELS[tab]}` : `+ Stage First ${TAB_LABELS[tab]}`}
              </button>
              {currentTotalCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setDeptFilter('All');
                    setSearch('');
                  }}
                  className="px-4 py-2 text-xs font-semibold border border-[var(--border-color)] bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>
        )}

        {/* MOBILE SINGLE-COLUMN RECORD CARDS (zero horizontal table scrolling on phones!) */}
        {filteredCount > 0 && (
          <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
            {tab === 'incidents' &&
              filteredIncidents.map(({ r, idx }) => (
                <div key={`${r.id}-${idx}`} className="p-3.5 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono-num font-bold text-[var(--brand-primary)] dark:text-blue-400">
                        {r.id} · {r.date} ({getMonthFromDate(r.date)})
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                        {r.eventType} · {r.severity}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isAdmin ? (
                        <>
                          <button type="button" onClick={() => startEditRow(idx)} className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 bg-white">Edit</button>
                          <button type="button" onClick={() => deleteRow(idx)} className="px-2.5 py-1 text-[11px] font-semibold text-[#C62828] border border-slate-300 bg-white">Del</button>
                        </>
                      ) : (
                        <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#EEF2F7] text-[#1F2A44]">Approved</span>
                      )}
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                    <div>{r.department} · {r.location} · {r.rootCauseCategory}</div>
                    <div>
                      Assigned: <strong>{r.responsibility || defaultResponsibilityForDept(r.department)}</strong>
                    </div>
                    <div className="font-mono-num">
                      Rec: {isRecordable(r.eventType) ? 'Yes' : 'No'} · LTI: {isLti(r.eventType) ? 'Yes' : 'No'} · Lost: {r.lostDays}d
                    </div>
                  </div>
                </div>
              ))}

            {tab === 'capa' &&
              filteredCapas.map(({ r, idx }) => (
                <div key={`${r.id}-${idx}`} className={`p-3.5 space-y-2 text-xs ${r.status === 'Overdue' ? 'bg-[#FDECEA]/60 dark:bg-red-950/25' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono-num font-bold text-[var(--brand-primary)] dark:text-blue-400">
                        {r.id} · {r.status}
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-white mt-0.5">{r.description}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isAdmin ? (
                        <>
                          <button type="button" onClick={() => startEditRow(idx)} className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 bg-white">Edit</button>
                          <button type="button" onClick={() => deleteRow(idx)} className="px-2.5 py-1 text-[11px] font-semibold text-[#C62828] border border-slate-300 bg-white">Del</button>
                        </>
                      ) : (
                        <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#EEF2F7] text-[#1F2A44]">Approved</span>
                      )}
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                    <div>{r.department} · {r.priority} · Owner: {r.owner}</div>
                    <div>Assigned: <strong>{r.responsibility || defaultResponsibilityForDept(r.department)}</strong></div>
                    <div className="font-mono-num">
                      Raised: {r.dateRaised} · Target: {r.targetDate} · Overdue: <strong className={r.daysOverdue > 0 ? 'text-[#C62828] dark:text-red-400' : ''}>{r.daysOverdue}d</strong>
                    </div>
                  </div>
                </div>
              ))}

            {tab === 'hours' &&
              filteredHours.map(({ r, idx }) => (
                <div key={`${r.month}-${r.department}-${idx}`} className="p-3.5 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[var(--brand-primary)] dark:text-blue-400">
                        {r.month} · {r.department}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        Assigned: <strong>{r.responsibility || defaultResponsibilityForDept(r.department)}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isAdmin ? (
                        <>
                          <button type="button" onClick={() => startEditRow(idx)} className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 bg-white">Edit</button>
                          <button type="button" onClick={() => deleteRow(idx)} className="px-2.5 py-1 text-[11px] font-semibold text-[#C62828] border border-slate-300 bg-white">Del</button>
                        </>
                      ) : (
                        <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#EEF2F7] text-[#1F2A44]">Approved</span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-num bg-[var(--surface-muted)] dark:bg-slate-800 p-2">
                    <div>Headcount: <strong>{r.averageHeadcount.toLocaleString()}</strong></div>
                    <div>Total Hrs: <strong>{r.totalManHours.toLocaleString()}</strong></div>
                    <div>Overtime: <strong>{r.overtimeHours.toLocaleString()}</strong></div>
                    <div>Contractor: <strong>{r.contractorManHours.toLocaleString()}</strong></div>
                  </div>
                </div>
              ))}

            {tab === 'inspections' &&
              filteredInspections.map(({ r, idx }) => (
                <div key={`${r.date}-${r.department}-${idx}`} className="p-3.5 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono-num font-bold text-[var(--brand-primary)] dark:text-blue-400">
                        {r.date} · {r.department}
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {r.type} · Risk: {r.riskLevel}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        Assigned: <strong>{r.responsibility || defaultResponsibilityForDept(r.department)}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isAdmin ? (
                        <>
                          <button type="button" onClick={() => startEditRow(idx)} className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 bg-white">Edit</button>
                          <button type="button" onClick={() => deleteRow(idx)} className="px-2.5 py-1 text-[11px] font-semibold text-[#C62828] border border-slate-300 bg-white">Del</button>
                        </>
                      ) : (
                        <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#EEF2F7] text-[#1F2A44]">Approved</span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-num bg-[var(--surface-muted)] dark:bg-slate-800 p-2">
                    <div>Planned/Done: <strong>{r.planned} / {r.completed}</strong></div>
                    <div>Findings: <strong>{r.findingsClosed}/{r.findingsRaised}</strong></div>
                    <div>PPE Obs: <strong>{r.ppeCompliantObservations}/{r.totalObservations}</strong></div>
                  </div>
                </div>
              ))}

            {tab === 'training' &&
              filteredTraining.map(({ r, idx }) => (
                <div key={`${r.month}-${r.department}-${idx}`} className="p-3.5 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[var(--brand-primary)] dark:text-blue-400">
                        {r.month} · {r.department}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        Assigned: <strong>{r.responsibility || defaultResponsibilityForDept(r.department)}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isAdmin ? (
                        <>
                          <button type="button" onClick={() => startEditRow(idx)} className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 bg-white">Edit</button>
                          <button type="button" onClick={() => deleteRow(idx)} className="px-2.5 py-1 text-[11px] font-semibold text-[#C62828] border border-slate-300 bg-white">Del</button>
                        </>
                      ) : (
                        <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#EEF2F7] text-[#1F2A44]">Approved</span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-num bg-[var(--surface-muted)] dark:bg-slate-800 p-2">
                    <div>Sessions: <strong>{r.trainingsCompleted}/{r.trainingsPlanned}</strong></div>
                    <div>Employees: <strong>{r.employeesTrained}/{r.employeesRequired}</strong></div>
                  </div>
                </div>
              ))}
          </div>
        )}

        {/* DESKTOP DATA TABLES */}
        {filteredCount > 0 && (
          <div className="hidden md:block overflow-x-auto max-h-[540px] clean-scroll">
            {tab === 'incidents' && (
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-[var(--brand-primary)] text-white">
                  <tr>
                    <th className="px-2.5 py-2 text-left">ID</th>
                    <th className="px-2.5 py-2 text-center">Date</th>
                    <th className="px-2 py-2 text-center">Month (F)</th>
                    <th className="px-2.5 py-2 text-left">Department</th>
                    <th className="px-2.5 py-2 text-left">Location</th>
                    <th className="px-2.5 py-2 text-left">Event Type</th>
                    <th className="px-2 py-2 text-center">Severity</th>
                    <th className="px-2 py-2 text-right">Lost</th>
                    <th className="px-2 py-2 text-center">Rec? (F)</th>
                    <th className="px-2 py-2 text-center">LTI? (F)</th>
                    <th className="px-2 py-2 text-center">DART? (F)</th>
                    <th className="px-2.5 py-2 text-left">Root Cause</th>
                    <th className="px-2.5 py-2 text-left">Responsibility</th>
                    <th className="px-2.5 py-2 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredIncidents.map(({ r, idx }) => (
                    <tr key={`${r.id}-${idx}`} className="border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-2.5 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 font-mono-num whitespace-nowrap">{r.id}</td>
                      <td className="px-2.5 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-center font-mono-num whitespace-nowrap">{r.date}</td>
                      <td className="px-2 py-1.5 text-center font-semibold">{getMonthFromDate(r.date)}</td>
                      <td className="px-2.5 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60">{r.department}</td>
                      <td className="px-2.5 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60">{r.location}</td>
                      <td className="px-2.5 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 font-medium whitespace-nowrap">{r.eventType}</td>
                      <td className="px-2 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-center">{r.severity}</td>
                      <td className="px-2 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-right font-mono-num">{r.lostDays}</td>
                      <td className="px-2 py-1.5 text-center font-semibold">{isRecordable(r.eventType) ? 'Yes' : 'No'}</td>
                      <td className="px-2 py-1.5 text-center font-semibold">{isLti(r.eventType) ? 'Yes' : 'No'}</td>
                      <td className="px-2 py-1.5 text-center font-semibold">{isDart(r.eventType) ? 'Yes' : 'No'}</td>
                      <td className="px-2.5 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60">{r.rootCauseCategory}</td>
                      <td className="px-2.5 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 whitespace-nowrap">{r.responsibility || defaultResponsibilityForDept(r.department)}</td>
                      <td className="px-2 py-1.5 text-center whitespace-nowrap">
                        {isAdmin ? (
                          <>
                            <button type="button" onClick={() => startEditRow(idx)} className="px-2 py-0.5 text-[11px] font-semibold text-[#1F2A44] border border-slate-300 hover:bg-slate-100 mr-1">
                              Edit
                            </button>
                            <button type="button" onClick={() => deleteRow(idx)} className="px-2 py-0.5 text-[11px] font-semibold text-[#C62828] border border-slate-300 hover:bg-[#FDECEA]">
                              Del
                            </button>
                          </>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#EEF2F7] text-[#1F2A44]">Approved</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'capa' && (
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-[var(--brand-primary)] text-white">
                  <tr>
                    <th className="px-2.5 py-2 text-left">CAPA ID</th>
                    <th className="px-2 py-2 text-left">Source</th>
                    <th className="px-2 py-2 text-left">Dept</th>
                    <th className="px-2 py-2 text-center">Type</th>
                    <th className="px-2.5 py-2 text-left">Description</th>
                    <th className="px-2 py-2 text-center">Priority</th>
                    <th className="px-2 py-2 text-left">Owner</th>
                    <th className="px-2 py-2 text-left">Responsibility</th>
                    <th className="px-2 py-2 text-center">Raised</th>
                    <th className="px-2 py-2 text-center">Target</th>
                    <th className="px-2 py-2 text-center">Closed</th>
                    <th className="px-2 py-2 text-center">Status (F)</th>
                    <th className="px-2 py-2 text-right">Open Days (F)</th>
                    <th className="px-2 py-2 text-right">Overdue (F)</th>
                    <th className="px-2.5 py-2 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCapas.map(({ r, idx }) => {
                    const isOverdueRow = r.status === 'Overdue';
                    return (
                      <tr key={`${r.id}-${idx}`} className={`border-b border-slate-200 dark:border-slate-800 ${isOverdueRow ? 'bg-[#FDECEA] dark:bg-red-950/25' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}>
                        <td className="px-2.5 py-1.5 font-mono-num font-medium whitespace-nowrap">{r.id}</td>
                        <td className="px-2 py-1.5 whitespace-nowrap">{r.source}</td>
                        <td className="px-2 py-1.5">{r.department}</td>
                        <td className="px-2 py-1.5 text-center">{r.actionType}</td>
                        <td className="px-2.5 py-1.5 min-w-[180px]">{r.description}</td>
                        <td className="px-2 py-1.5 text-center">{r.priority}</td>
                        <td className="px-2 py-1.5 whitespace-nowrap">{r.owner}</td>
                        <td className="px-2 py-1.5 whitespace-nowrap">{r.responsibility || defaultResponsibilityForDept(r.department)}</td>
                        <td className="px-2 py-1.5 text-center font-mono-num whitespace-nowrap">{r.dateRaised}</td>
                        <td className="px-2 py-1.5 text-center font-mono-num whitespace-nowrap">{r.targetDate}</td>
                        <td className="px-2 py-1.5 text-center font-mono-num whitespace-nowrap">{r.actualClosureDate || '-'}</td>
                        <td className="px-2 py-1.5 text-center font-semibold whitespace-nowrap">{r.status}</td>
                        <td className="px-2 py-1.5 text-right font-mono-num">{r.daysOpen}</td>
                        <td className={`px-2 py-1.5 text-right font-mono-num font-bold ${r.daysOverdue > 0 ? 'text-[#C62828] dark:text-red-400' : ''}`}>
                          {r.daysOverdue}
                        </td>
                        <td className="px-2 py-1.5 text-center whitespace-nowrap">
                          {isAdmin ? (
                            <>
                              <button type="button" onClick={() => startEditRow(idx)} className="px-2 py-0.5 text-[11px] font-semibold text-[#1F2A44] border border-slate-300 bg-white hover:bg-slate-100 mr-1">
                                Edit
                              </button>
                              <button type="button" onClick={() => deleteRow(idx)} className="px-2 py-0.5 text-[11px] font-semibold text-[#C62828] border border-slate-300 bg-white hover:bg-[#FDECEA]">
                                Del
                              </button>
                            </>
                          ) : (
                            <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#EEF2F7] text-[#1F2A44]">Approved</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {tab === 'hours' && (
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-[var(--brand-primary)] text-white">
                  <tr>
                    <th className="px-3 py-2 text-center">Month</th>
                    <th className="px-3 py-2 text-left">Department</th>
                    <th className="px-3 py-2 text-right">Average Headcount</th>
                    <th className="px-3 py-2 text-right">Total Man-Hours Worked</th>
                    <th className="px-3 py-2 text-right">Overtime Hours</th>
                    <th className="px-3 py-2 text-right">Contractor Man-Hours</th>
                    <th className="px-3 py-2 text-left">Assigned Responsibility</th>
                    <th className="px-3 py-2 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHours.map(({ r, idx }) => (
                    <tr key={`${r.month}-${r.department}-${idx}`} className="border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-center">{r.month}</td>
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60">{r.department}</td>
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-right font-mono-num">{r.averageHeadcount.toLocaleString()}</td>
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-right font-mono-num font-medium">{r.totalManHours.toLocaleString()}</td>
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-right font-mono-num">{r.overtimeHours.toLocaleString()}</td>
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-right font-mono-num">{r.contractorManHours.toLocaleString()}</td>
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60">{r.responsibility || defaultResponsibilityForDept(r.department)}</td>
                      <td className="px-2 py-1.5 text-center whitespace-nowrap">
                        {isAdmin ? (
                          <>
                            <button type="button" onClick={() => startEditRow(idx)} className="px-2 py-0.5 text-[11px] font-semibold text-[#1F2A44] border border-slate-300 hover:bg-slate-100 mr-1">
                              Edit
                            </button>
                            <button type="button" onClick={() => deleteRow(idx)} className="px-2 py-0.5 text-[11px] font-semibold text-[#C62828] border border-slate-300 hover:bg-[#FDECEA]">
                              Del
                            </button>
                          </>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#EEF2F7] text-[#1F2A44]">Approved</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'inspections' && (
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-[var(--brand-primary)] text-white">
                  <tr>
                    <th className="px-2.5 py-2 text-center">Date</th>
                    <th className="px-2 py-2 text-center">Month (F)</th>
                    <th className="px-2.5 py-2 text-left">Department</th>
                    <th className="px-2.5 py-2 text-left">Type</th>
                    <th className="px-2 py-2 text-center">Planned</th>
                    <th className="px-2 py-2 text-center">Completed</th>
                    <th className="px-2 py-2 text-right">Raised</th>
                    <th className="px-2 py-2 text-right">Closed</th>
                    <th className="px-2 py-2 text-right">PPE Ok</th>
                    <th className="px-2 py-2 text-right">Total Obs</th>
                    <th className="px-2 py-2 text-center">Risk</th>
                    <th className="px-2.5 py-2 text-left">Responsibility</th>
                    <th className="px-2.5 py-2 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInspections.map(({ r, idx }) => (
                    <tr key={`${r.date}-${r.department}-${idx}`} className="border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-2.5 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-center font-mono-num whitespace-nowrap">{r.date}</td>
                      <td className="px-2 py-1.5 text-center font-semibold">{getMonthFromDate(r.date)}</td>
                      <td className="px-2.5 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60">{r.department}</td>
                      <td className="px-2.5 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 whitespace-nowrap">{r.type}</td>
                      <td className="px-2 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-center">{r.planned}</td>
                      <td className="px-2 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-center">{r.completed}</td>
                      <td className="px-2 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-right font-mono-num">{r.findingsRaised}</td>
                      <td className="px-2 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-right font-mono-num">{r.findingsClosed}</td>
                      <td className="px-2 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-right font-mono-num">{r.ppeCompliantObservations}</td>
                      <td className="px-2 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-right font-mono-num">{r.totalObservations}</td>
                      <td className="px-2 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-center">{r.riskLevel}</td>
                      <td className="px-2.5 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 whitespace-nowrap">{r.responsibility || defaultResponsibilityForDept(r.department)}</td>
                      <td className="px-2 py-1.5 text-center whitespace-nowrap">
                        {isAdmin ? (
                          <>
                            <button type="button" onClick={() => startEditRow(idx)} className="px-2 py-0.5 text-[11px] font-semibold text-[#1F2A44] border border-slate-300 hover:bg-slate-100 mr-1">
                              Edit
                            </button>
                            <button type="button" onClick={() => deleteRow(idx)} className="px-2 py-0.5 text-[11px] font-semibold text-[#C62828] border border-slate-300 hover:bg-[#FDECEA]">
                              Del
                            </button>
                          </>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#EEF2F7] text-[#1F2A44]">Approved</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'training' && (
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-[var(--brand-primary)] text-white">
                  <tr>
                    <th className="px-3 py-2 text-center">Month</th>
                    <th className="px-3 py-2 text-left">Department</th>
                    <th className="px-3 py-2 text-right">Trainings Planned</th>
                    <th className="px-3 py-2 text-right">Trainings Completed</th>
                    <th className="px-3 py-2 text-right">Employees Required</th>
                    <th className="px-3 py-2 text-right">Employees Trained</th>
                    <th className="px-3 py-2 text-left">Assigned Responsibility</th>
                    <th className="px-3 py-2 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTraining.map(({ r, idx }) => (
                    <tr key={`${r.month}-${r.department}-${idx}`} className="border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-center">{r.month}</td>
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60">{r.department}</td>
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-right font-mono-num">{r.trainingsPlanned}</td>
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-right font-mono-num">{r.trainingsCompleted}</td>
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-right font-mono-num">{r.employeesRequired}</td>
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60 text-right font-mono-num font-medium">{r.employeesTrained}</td>
                      <td className="px-3 py-1.5 bg-[var(--surface-muted)] dark:bg-slate-800/60">{r.responsibility || defaultResponsibilityForDept(r.department)}</td>
                      <td className="px-2 py-1.5 text-center whitespace-nowrap">
                        {isAdmin ? (
                          <>
                            <button type="button" onClick={() => startEditRow(idx)} className="px-2 py-0.5 text-[11px] font-semibold text-[#1F2A44] border border-slate-300 hover:bg-slate-100 mr-1">
                              Edit
                            </button>
                            <button type="button" onClick={() => deleteRow(idx)} className="px-2 py-0.5 text-[11px] font-semibold text-[#C62828] border border-slate-300 hover:bg-[#FDECEA]">
                              Del
                            </button>
                          </>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#EEF2F7] text-[#1F2A44]">Approved</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
