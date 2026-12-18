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

  const [hoursForm, setHoursForm] = useState<HoursRow>({
    month: defaultMonth,
    department: depts[0],
    averageHeadcount: 100,
    totalManHours: 16800,
    overtimeHours: 650,
    contractorManHours: 1200,
    responsibility: defaultResp,
  });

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
    'w-full rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 text-xs focus:outline-none focus:border-[#1F2A44]';
  const labelCls = 'block text-[11px] font-semibold text-slate-700 mb-1';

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

  const editingIncId =
    editingIndex !== null
      ? editingStaged
        ? stagedChanges.incidents[editingIndex]?.id
        : dataset.incidents[editingIndex]?.id
      : undefined;

  const editingCapaId =
    editingIndex !== null
      ? editingStaged
        ? stagedChanges.capas[editingIndex]?.id
        : dataset.capas[editingIndex]?.id
      : undefined;

  return (
    <div className="space-y-5">
      <datalist id="responsibility-suggestions">
        {responsibilitySuggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      {/* Non-admin Session Staging Banner */}
      {!isAdmin && totalStagedRows > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-800">
            <strong className="text-[#1F2A44]">Session Draft Ready ({totalStagedRows} items):</strong>{' '}
            Your staged register rows and pictures are saved in browser{' '}
            <span className="font-mono-num font-medium">sessionStorage</span>. Submit for Admin approval to merge into the master file.
          </div>
          <button
            type="button"
            onClick={onSubmitForApproval}
            disabled={submittingMerge}
            className="rounded-lg px-4 py-2 text-xs font-semibold bg-[#16A34A] text-white hover:bg-[#15803D] disabled:opacity-60 shrink-0 min-h-[38px]"
          >
            {submittingMerge ? 'Submitting...' : `Submit Drafts (${totalStagedRows})`}
          </button>
        </div>
      )}

      <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
        {/* Clean Light Card Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#1F2A44]">
              {isAdmin
                ? 'Master Excel Data Registers'
                : 'HSE Data Registers'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAdmin
                ? 'All 5 tables support Assigned Responsibility and sync directly to the master workbook.'
                : 'Stage additions in your session draft below and submit for Admin approval to merge.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => (showAddForm ? (setShowAddForm(false), setEditingIndex(null)) : openAddForm())}
              className="rounded-lg px-3.5 py-2 text-xs font-semibold bg-[#1F2A44] text-white hover:bg-[#2A385B] whitespace-nowrap min-h-[38px]"
            >
              {showAddForm ? 'Cancel' : isAdmin ? `+ Add ${TAB_LABELS[tab]}` : `+ Stage ${TAB_LABELS[tab]}`}
            </button>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={clearCurrentTable}
                  className="rounded-lg px-3 py-2 text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[38px]"
                >
                  Clear Table
                </button>
                <button
                  type="button"
                  onClick={onResetSample}
                  className="rounded-lg px-3 py-2 text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[38px]"
                >
                  Reset Sample
                </button>
              </>
            )}
          </div>
        </div>

        {/* Sub-Tabs & Filters */}
        <div className="px-5 py-3 bg-slate-50/70 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Mobile selector */}
          <div className="sm:hidden">
            <label htmlFor="mobile-register-select" className="block text-[11px] font-semibold text-slate-600 mb-1">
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
              className="w-full rounded-lg border border-slate-300 bg-white text-[#1F2A44] px-3 py-2 text-xs font-bold"
            >
              {registerOptions.map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>

          {/* Desktop sub-tabs */}
          <div className="hidden sm:inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1 gap-1">
            {registerOptions.map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setTab(k);
                  setShowAddForm(false);
                  setEditingIndex(null);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  tab === k
                    ? 'bg-[#1F2A44] text-white'
                    : 'text-slate-600 hover:text-[#1F2A44]'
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
              className="rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 text-xs focus:outline-none focus:border-[#1F2A44]"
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
              className="rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 px-3 py-2 text-xs w-full sm:w-52 focus:outline-none focus:border-[#1F2A44]"
            />
          </div>
        </div>

        {/* Add / Edit Forms */}
        <AnimatePresence initial={false}>
          {showAddForm && (
            <motion.div
              ref={formContainerRef}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="border-b border-slate-200 bg-[#EEF2F7]/65"
            >
              {tab === 'incidents' && (
                <form onSubmit={handleSaveIncident} className="p-5 space-y-3">
                  <div className="text-xs font-bold text-[#1F2A44]">
                    {editingIndex !== null
                      ? `Edit Incident (${editingIncId || 'Draft'})`
                      : isAdmin
                      ? 'Add New Incident Row'
                      : 'Stage New Incident Row'}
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
                      <div className="flex gap-1.5">
                        <select value={incForm.severity} onChange={(e) => setIncForm({ ...incForm, severity: e.target.value as IncidentRow['severity'] })} className={`${inputCls} w-1/2`}>
                          {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <input type="number" min={0} value={incForm.lostDays} onChange={(e) => setIncForm({ ...incForm, lostDays: Number(e.target.value) })} className={`${inputCls} w-1/2 font-mono-num`} />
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
                      <input type="number" min={0} value={incForm.restrictedDays} onChange={(e) => setIncForm({ ...incForm, restrictedDays: Number(e.target.value) })} className={`${inputCls} font-mono-num`} />
                    </div>
                    <div>
                      <label className={labelCls}>Linked CAPA ID</label>
                      <input type="text" value={incForm.linkedCapaId} onChange={(e) => setIncForm({ ...incForm, linkedCapaId: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Assigned Responsibility</label>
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
                      <button type="submit" className="w-full rounded-lg bg-[#1F2A44] hover:bg-[#2A385B] text-white px-3 py-2 text-xs font-semibold min-h-[38px]">
                        {editingIndex !== null ? 'Update Incident' : 'Save Incident Row'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {tab === 'capa' && (
                <form onSubmit={handleSaveCapa} className="p-5 space-y-3">
                  <div className="text-xs font-bold text-[#1F2A44]">
                    {editingIndex !== null
                      ? `Edit CAPA (${editingCapaId || 'Draft'})`
                      : isAdmin
                      ? 'Add New CAPA Row'
                      : 'Stage New CAPA Row'}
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
                      <div className="flex gap-1.5">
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
                      <div className="flex gap-1.5">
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
                      <button type="submit" className="w-full rounded-lg bg-[#1F2A44] hover:bg-[#2A385B] text-white px-3 py-2 text-xs font-semibold min-h-[38px]">
                        {editingIndex !== null ? 'Update CAPA' : 'Save CAPA Row'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {tab === 'hours' && (
                <form onSubmit={handleSaveHours} className="p-5 space-y-3">
                  <div className="text-xs font-bold text-[#1F2A44]">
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
                      <label className={labelCls}>Assigned Responsibility</label>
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
                      <button type="submit" className="w-full rounded-lg bg-[#1F2A44] hover:bg-[#2A385B] text-white px-3 py-2 text-xs font-semibold min-h-[38px]">
                        {editingIndex !== null ? 'Update Hours' : 'Save Hours Row'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {tab === 'inspections' && (
                <form onSubmit={handleSaveInspection} className="p-5 space-y-3">
                  <div className="text-xs font-bold text-[#1F2A44]">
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
                      <div className="flex gap-1.5">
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
                      <label className={labelCls}>Assigned Responsibility</label>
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
                      <button type="submit" className="w-full rounded-lg bg-[#1F2A44] hover:bg-[#2A385B] text-white px-3 py-2 text-xs font-semibold min-h-[38px]">
                        {editingIndex !== null ? 'Update Inspection' : 'Save Inspection Row'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {tab === 'training' && (
                <form onSubmit={handleSaveTraining} className="p-5 space-y-3">
                  <div className="text-xs font-bold text-[#1F2A44]">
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
                      <label className={labelCls}>Assigned Responsibility</label>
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
                      <button type="submit" className="w-full rounded-lg bg-[#1F2A44] hover:bg-[#2A385B] text-white px-3 py-2 text-xs font-semibold min-h-[38px]">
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
          <div className="border-b border-amber-200 bg-amber-50/40 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1F2A44]">
                Your Session Draft {TAB_LABELS[tab]}s ({stagedTabRows.length} awaiting submission)
              </span>
              <span className="px-2 py-0.5 rounded-md border border-amber-200 text-[10px] font-semibold bg-amber-50 text-[#D97706]">
                Pending Submission
              </span>
            </div>
            <div className="space-y-2">
              {stagedTabRows.map((row, sIdx) => (
                <div
                  key={sIdx}
                  className="rounded-lg border border-amber-200 bg-white p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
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
                      className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border border-slate-300 bg-white"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRow(sIdx, true)}
                      className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border border-red-200 text-[#DC2626] bg-white"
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
          <div className="p-10 text-center bg-slate-50/50 space-y-3">
            <div className="text-sm font-semibold text-[#1F2A44]">
              {currentTotalCount === 0
                ? `Data_${tab.charAt(0).toUpperCase() + tab.slice(1)} is currently empty.`
                : 'No rows match the current Department / search filter.'}
            </div>
            <p className="text-xs text-slate-500">
              {currentTotalCount === 0
                ? `Add your own ${TAB_LABELS[tab].toLowerCase()} records manually — KPI cards, charts, and Excel export will update automatically.`
                : 'Reset filters or add a new record to this register.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={openAddForm}
                className="rounded-lg px-4 py-2 text-xs font-semibold bg-[#1F2A44] text-white hover:bg-[#2A385B]"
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
                  className="rounded-lg px-4 py-2 text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>
        )}

        {/* MOBILE SINGLE-COLUMN RECORD CARDS */}
        {filteredCount > 0 && (
          <div className="md:hidden divide-y divide-slate-100">
            {tab === 'incidents' &&
              filteredIncidents.map(({ r, idx }) => (
                <div key={`${r.id}-${idx}`} className="p-4 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono-num font-bold text-[#1F2A44]">
                        {r.id} · {r.date} ({getMonthFromDate(r.date)})
                      </div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {r.eventType} · {r.severity}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isAdmin ? (
                        <>
                          <button type="button" onClick={() => startEditRow(idx)} className="rounded-lg px-3 py-1.5 text-[11px] font-semibold border border-slate-300 bg-white min-h-[34px]">Edit</button>
                          <button type="button" onClick={() => deleteRow(idx)} className="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-[#DC2626] border border-red-200 bg-white min-h-[34px]">Del</button>
                        </>
                      ) : (
                        <span className="text-[11px] font-medium text-[#16A34A]">Master</span>
                      )}
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-600 space-y-0.5">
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
                <div key={`${r.id}-${idx}`} className={`p-4 space-y-2 text-xs ${r.status === 'Overdue' ? 'bg-red-50/40' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono-num font-bold text-[#1F2A44]">
                        {r.id} · <span className={r.status === 'Overdue' ? 'text-[#DC2626]' : ''}>{r.status}</span>
                      </div>
                      <div className="font-semibold text-slate-900 mt-0.5">{r.description}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isAdmin ? (
                        <>
                          <button type="button" onClick={() => startEditRow(idx)} className="rounded-lg px-3 py-1.5 text-[11px] font-semibold border border-slate-300 bg-white min-h-[34px]">Edit</button>
                          <button type="button" onClick={() => deleteRow(idx)} className="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-[#DC2626] border border-red-200 bg-white min-h-[34px]">Del</button>
                        </>
                      ) : (
                        <span className="text-[11px] font-medium text-[#16A34A]">Master</span>
                      )}
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-600 space-y-0.5">
                    <div>{r.department} · {r.priority} · Owner: {r.owner}</div>
                    <div>Assigned: <strong>{r.responsibility || defaultResponsibilityForDept(r.department)}</strong></div>
                    <div className="font-mono-num">
                      Raised: {r.dateRaised} · Target: {r.targetDate} · Overdue: <strong className={r.daysOverdue > 0 ? 'text-[#DC2626]' : ''}>{r.daysOverdue}d</strong>
                    </div>
                  </div>
                </div>
              ))}

            {tab === 'hours' &&
              filteredHours.map(({ r, idx }) => (
                <div key={`${r.month}-${r.department}-${idx}`} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#1F2A44]">
                        {r.month} · {r.department}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Assigned: <strong>{r.responsibility || defaultResponsibilityForDept(r.department)}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isAdmin ? (
                        <>
                          <button type="button" onClick={() => startEditRow(idx)} className="rounded-lg px-3 py-1.5 text-[11px] font-semibold border border-slate-300 bg-white min-h-[34px]">Edit</button>
                          <button type="button" onClick={() => deleteRow(idx)} className="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-[#DC2626] border border-red-200 bg-white min-h-[34px]">Del</button>
                        </>
                      ) : (
                        <span className="text-[11px] font-medium text-[#16A34A]">Master</span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-num bg-slate-50 rounded-lg p-2.5">
                    <div>Headcount: <strong>{r.averageHeadcount.toLocaleString()}</strong></div>
                    <div>Total Hrs: <strong>{r.totalManHours.toLocaleString()}</strong></div>
                    <div>Overtime: <strong>{r.overtimeHours.toLocaleString()}</strong></div>
                    <div>Contractor: <strong>{r.contractorManHours.toLocaleString()}</strong></div>
                  </div>
                </div>
              ))}

            {tab === 'inspections' &&
              filteredInspections.map(({ r, idx }) => (
                <div key={`${r.date}-${r.department}-${idx}`} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono-num font-bold text-[#1F2A44]">
                        {r.date} · {r.department}
                      </div>
                      <div className="font-semibold text-slate-900">
                        {r.type} · Risk: {r.riskLevel}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Assigned: <strong>{r.responsibility || defaultResponsibilityForDept(r.department)}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isAdmin ? (
                        <>
                          <button type="button" onClick={() => startEditRow(idx)} className="rounded-lg px-3 py-1.5 text-[11px] font-semibold border border-slate-300 bg-white min-h-[34px]">Edit</button>
                          <button type="button" onClick={() => deleteRow(idx)} className="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-[#DC2626] border border-red-200 bg-white min-h-[34px]">Del</button>
                        </>
                      ) : (
                        <span className="text-[11px] font-medium text-[#16A34A]">Master</span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-num bg-slate-50 rounded-lg p-2.5">
                    <div>Planned/Done: <strong>{r.planned} / {r.completed}</strong></div>
                    <div>Findings: <strong>{r.findingsClosed}/{r.findingsRaised}</strong></div>
                    <div>PPE Obs: <strong>{r.ppeCompliantObservations}/{r.totalObservations}</strong></div>
                  </div>
                </div>
              ))}

            {tab === 'training' &&
              filteredTraining.map(({ r, idx }) => (
                <div key={`${r.month}-${r.department}-${idx}`} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#1F2A44]">
                        {r.month} · {r.department}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Assigned: <strong>{r.responsibility || defaultResponsibilityForDept(r.department)}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isAdmin ? (
                        <>
                          <button type="button" onClick={() => startEditRow(idx)} className="rounded-lg px-3 py-1.5 text-[11px] font-semibold border border-slate-300 bg-white min-h-[34px]">Edit</button>
                          <button type="button" onClick={() => deleteRow(idx)} className="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-[#DC2626] border border-red-200 bg-white min-h-[34px]">Del</button>
                        </>
                      ) : (
                        <span className="text-[11px] font-medium text-[#16A34A]">Master</span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-num bg-slate-50 rounded-lg p-2.5">
                    <div>Sessions: <strong>{r.trainingsCompleted}/{r.trainingsPlanned}</strong></div>
                    <div>Employees: <strong>{r.employeesTrained}/{r.employeesRequired}</strong></div>
                  </div>
                </div>
              ))}
          </div>
        )}

        {/* DESKTOP DATA TABLES */}
        {filteredCount > 0 && (
          <div className="hidden md:block overflow-x-auto max-h-[560px] clean-scroll">
            {tab === 'incidents' && (
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 text-left">ID</th>
                    <th className="px-2.5 py-2.5 text-center">Date</th>
                    <th className="px-2 py-2.5 text-center">Month</th>
                    <th className="px-2.5 py-2.5 text-left">Department</th>
                    <th className="px-2.5 py-2.5 text-left">Location</th>
                    <th className="px-2.5 py-2.5 text-left">Event Type</th>
                    <th className="px-2 py-2.5 text-center">Severity</th>
                    <th className="px-2 py-2.5 text-right">Lost</th>
                    <th className="px-2 py-2.5 text-center">Rec</th>
                    <th className="px-2 py-2.5 text-center">LTI</th>
                    <th className="px-2 py-2.5 text-center">DART</th>
                    <th className="px-2.5 py-2.5 text-left">Root Cause</th>
                    <th className="px-2.5 py-2.5 text-left">Responsibility</th>
                    <th className="px-3 py-2.5 text-center">{isAdmin ? 'Actions' : 'Record'}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredIncidents.map(({ r, idx }) => (
                    <tr key={`${r.id}-${idx}`} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-mono-num text-[#1F2A44] font-medium whitespace-nowrap">{r.id}</td>
                      <td className="px-2.5 py-2 text-center font-mono-num whitespace-nowrap">{r.date}</td>
                      <td className="px-2 py-2 text-center font-semibold">{getMonthFromDate(r.date)}</td>
                      <td className="px-2.5 py-2">{r.department}</td>
                      <td className="px-2.5 py-2">{r.location}</td>
                      <td className="px-2.5 py-2 font-medium whitespace-nowrap">{r.eventType}</td>
                      <td className="px-2 py-2 text-center">{r.severity}</td>
                      <td className="px-2 py-2 text-right font-mono-num">{r.lostDays}</td>
                      <td className="px-2 py-2 text-center font-semibold">{isRecordable(r.eventType) ? 'Yes' : 'No'}</td>
                      <td className="px-2 py-2 text-center font-semibold">{isLti(r.eventType) ? 'Yes' : 'No'}</td>
                      <td className="px-2 py-2 text-center font-semibold">{isDart(r.eventType) ? 'Yes' : 'No'}</td>
                      <td className="px-2.5 py-2">{r.rootCauseCategory}</td>
                      <td className="px-2.5 py-2 whitespace-nowrap">{r.responsibility || defaultResponsibilityForDept(r.department)}</td>
                      <td className="px-3 py-2 text-center whitespace-nowrap">
                        {isAdmin ? (
                          <div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => startEditRow(idx)} className="rounded-md px-2 py-1 text-[11px] font-semibold text-[#1F2A44] border border-slate-200 hover:bg-slate-100">
                              Edit
                            </button>
                            <button type="button" onClick={() => deleteRow(idx)} className="rounded-md px-2 py-1 text-[11px] font-semibold text-[#DC2626] border border-red-200 hover:bg-red-50">
                              Del
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-[#16A34A]">Approved</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'capa' && (
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 text-left">CAPA ID</th>
                    <th className="px-2 py-2.5 text-left">Source</th>
                    <th className="px-2 py-2.5 text-left">Dept</th>
                    <th className="px-2 py-2.5 text-center">Type</th>
                    <th className="px-2.5 py-2.5 text-left">Description</th>
                    <th className="px-2 py-2.5 text-center">Priority</th>
                    <th className="px-2 py-2.5 text-left">Owner</th>
                    <th className="px-2 py-2.5 text-left">Responsibility</th>
                    <th className="px-2 py-2.5 text-center">Raised</th>
                    <th className="px-2 py-2.5 text-center">Target</th>
                    <th className="px-2 py-2.5 text-center">Closed</th>
                    <th className="px-2 py-2.5 text-center">Status</th>
                    <th className="px-2 py-2.5 text-right">Open Days</th>
                    <th className="px-2 py-2.5 text-right">Overdue</th>
                    <th className="px-3 py-2.5 text-center">{isAdmin ? 'Actions' : 'Record'}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCapas.map(({ r, idx }) => {
                    const isOverdueRow = r.status === 'Overdue';
                    return (
                      <tr key={`${r.id}-${idx}`} className={`border-b border-slate-100 ${isOverdueRow ? 'bg-red-50/50' : 'hover:bg-slate-50/70'}`}>
                        <td className="px-3 py-2 font-mono-num font-medium text-[#1F2A44] whitespace-nowrap">{r.id}</td>
                        <td className="px-2 py-2 whitespace-nowrap">{r.source}</td>
                        <td className="px-2 py-2">{r.department}</td>
                        <td className="px-2 py-2 text-center">{r.actionType}</td>
                        <td className="px-2.5 py-2 min-w-[180px]">{r.description}</td>
                        <td className="px-2 py-2 text-center">{r.priority}</td>
                        <td className="px-2 py-2 whitespace-nowrap">{r.owner}</td>
                        <td className="px-2 py-2 whitespace-nowrap">{r.responsibility || defaultResponsibilityForDept(r.department)}</td>
                        <td className="px-2 py-2 text-center font-mono-num whitespace-nowrap">{r.dateRaised}</td>
                        <td className="px-2 py-2 text-center font-mono-num whitespace-nowrap">{r.targetDate}</td>
                        <td className="px-2 py-2 text-center font-mono-num whitespace-nowrap">{r.actualClosureDate || '-'}</td>
                        <td className="px-2 py-2 text-center font-semibold whitespace-nowrap">{r.status}</td>
                        <td className="px-2 py-2 text-right font-mono-num">{r.daysOpen}</td>
                        <td className={`px-2 py-2 text-right font-mono-num font-bold ${r.daysOverdue > 0 ? 'text-[#DC2626]' : ''}`}>
                          {r.daysOverdue}
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          {isAdmin ? (
                            <div className="inline-flex items-center gap-1">
                              <button type="button" onClick={() => startEditRow(idx)} className="rounded-md px-2 py-1 text-[11px] font-semibold text-[#1F2A44] border border-slate-200 bg-white hover:bg-slate-100">
                                Edit
                              </button>
                              <button type="button" onClick={() => deleteRow(idx)} className="rounded-md px-2 py-1 text-[11px] font-semibold text-[#DC2626] border border-red-200 bg-white hover:bg-red-50">
                                Del
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] font-medium text-[#16A34A]">Approved</span>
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
                <thead className="sticky top-0 bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 text-center">Month</th>
                    <th className="px-3 py-2.5 text-left">Department</th>
                    <th className="px-3 py-2.5 text-right">Average Headcount</th>
                    <th className="px-3 py-2.5 text-right">Total Man-Hours Worked</th>
                    <th className="px-3 py-2.5 text-right">Overtime Hours</th>
                    <th className="px-3 py-2.5 text-right">Contractor Man-Hours</th>
                    <th className="px-3 py-2.5 text-left">Assigned Responsibility</th>
                    <th className="px-3 py-2.5 text-center">{isAdmin ? 'Actions' : 'Record'}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHours.map(({ r, idx }) => (
                    <tr key={`${r.month}-${r.department}-${idx}`} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="px-3 py-2 text-center font-medium">{r.month}</td>
                      <td className="px-3 py-2">{r.department}</td>
                      <td className="px-3 py-2 text-right font-mono-num">{r.averageHeadcount.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right font-mono-num font-semibold text-[#1F2A44]">{r.totalManHours.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right font-mono-num">{r.overtimeHours.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right font-mono-num">{r.contractorManHours.toLocaleString()}</td>
                      <td className="px-3 py-2">{r.responsibility || defaultResponsibilityForDept(r.department)}</td>
                      <td className="px-3 py-2 text-center whitespace-nowrap">
                        {isAdmin ? (
                          <div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => startEditRow(idx)} className="rounded-md px-2 py-1 text-[11px] font-semibold text-[#1F2A44] border border-slate-200 hover:bg-slate-100">
                              Edit
                            </button>
                            <button type="button" onClick={() => deleteRow(idx)} className="rounded-md px-2 py-1 text-[11px] font-semibold text-[#DC2626] border border-red-200 hover:bg-red-50">
                              Del
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-[#16A34A]">Approved</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'inspections' && (
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 text-center">Date</th>
                    <th className="px-2 py-2.5 text-center">Month</th>
                    <th className="px-2.5 py-2.5 text-left">Department</th>
                    <th className="px-2.5 py-2.5 text-left">Type</th>
                    <th className="px-2 py-2.5 text-center">Planned</th>
                    <th className="px-2 py-2.5 text-center">Done</th>
                    <th className="px-2 py-2.5 text-right">Raised</th>
                    <th className="px-2 py-2.5 text-right">Closed</th>
                    <th className="px-2 py-2.5 text-right">PPE Ok</th>
                    <th className="px-2 py-2.5 text-right">Total Obs</th>
                    <th className="px-2 py-2.5 text-center">Risk</th>
                    <th className="px-2.5 py-2.5 text-left">Responsibility</th>
                    <th className="px-3 py-2.5 text-center">{isAdmin ? 'Actions' : 'Record'}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInspections.map(({ r, idx }) => (
                    <tr key={`${r.date}-${r.department}-${idx}`} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="px-3 py-2 text-center font-mono-num whitespace-nowrap">{r.date}</td>
                      <td className="px-2 py-2 text-center font-semibold">{getMonthFromDate(r.date)}</td>
                      <td className="px-2.5 py-2">{r.department}</td>
                      <td className="px-2.5 py-2 whitespace-nowrap">{r.type}</td>
                      <td className="px-2 py-2 text-center">{r.planned}</td>
                      <td className="px-2 py-2 text-center">{r.completed}</td>
                      <td className="px-2 py-2 text-right font-mono-num">{r.findingsRaised}</td>
                      <td className="px-2 py-2 text-right font-mono-num">{r.findingsClosed}</td>
                      <td className="px-2 py-2 text-right font-mono-num">{r.ppeCompliantObservations}</td>
                      <td className="px-2 py-2 text-right font-mono-num">{r.totalObservations}</td>
                      <td className="px-2 py-2 text-center">{r.riskLevel}</td>
                      <td className="px-2.5 py-2 whitespace-nowrap">{r.responsibility || defaultResponsibilityForDept(r.department)}</td>
                      <td className="px-3 py-2 text-center whitespace-nowrap">
                        {isAdmin ? (
                          <div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => startEditRow(idx)} className="rounded-md px-2 py-1 text-[11px] font-semibold text-[#1F2A44] border border-slate-200 hover:bg-slate-100">
                              Edit
                            </button>
                            <button type="button" onClick={() => deleteRow(idx)} className="rounded-md px-2 py-1 text-[11px] font-semibold text-[#DC2626] border border-red-200 hover:bg-red-50">
                              Del
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-[#16A34A]">Approved</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'training' && (
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 text-center">Month</th>
                    <th className="px-3 py-2.5 text-left">Department</th>
                    <th className="px-3 py-2.5 text-right">Trainings Planned</th>
                    <th className="px-3 py-2.5 text-right">Trainings Completed</th>
                    <th className="px-3 py-2.5 text-right">Employees Required</th>
                    <th className="px-3 py-2.5 text-right">Employees Trained</th>
                    <th className="px-3 py-2.5 text-left">Assigned Responsibility</th>
                    <th className="px-3 py-2.5 text-center">{isAdmin ? 'Actions' : 'Record'}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTraining.map(({ r, idx }) => (
                    <tr key={`${r.month}-${r.department}-${idx}`} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="px-3 py-2 text-center font-medium">{r.month}</td>
                      <td className="px-3 py-2">{r.department}</td>
                      <td className="px-3 py-2 text-right font-mono-num">{r.trainingsPlanned}</td>
                      <td className="px-3 py-2 text-right font-mono-num">{r.trainingsCompleted}</td>
                      <td className="px-3 py-2 text-right font-mono-num">{r.employeesRequired}</td>
                      <td className="px-3 py-2 text-right font-mono-num font-semibold text-[#1F2A44]">{r.employeesTrained}</td>
                      <td className="px-3 py-2">{r.responsibility || defaultResponsibilityForDept(r.department)}</td>
                      <td className="px-3 py-2 text-center whitespace-nowrap">
                        {isAdmin ? (
                          <div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => startEditRow(idx)} className="rounded-md px-2 py-1 text-[11px] font-semibold text-[#1F2A44] border border-slate-200 hover:bg-slate-100">
                              Edit
                            </button>
                            <button type="button" onClick={() => deleteRow(idx)} className="rounded-md px-2 py-1 text-[11px] font-semibold text-[#DC2626] border border-red-200 hover:bg-red-50">
                              Del
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-[#16A34A]">Approved</span>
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
