import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Database,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Menu,
  Upload,
  X,
} from 'lucide-react';
import {
  ActiveTab,
  DEPARTMENT_NAME,
  FilterState,
  InterventionRecord,
  SavedQuery,
  StudentRecord,
} from './types/student';
import { StudentDecisionResult } from './types/decisions';
import { INITIAL_STUDENTS } from './data/studentDataset';
import {
  downloadTextFile,
  exportToCsv,
  filterStudents,
  parseCsvToStudents,
} from './utils/analytics';
import { OverviewDashboard } from './components/OverviewDashboard';
import { AtRiskView } from './components/AtRiskView';
import { SqlStudioView } from './components/SqlStudioView';
import { PythonEdaView } from './components/PythonEdaView';
import { DataHubView } from './components/DataHubView';
import { StudentDrawer } from './components/StudentDrawer';

const STORAGE_KEYS = {
  students: 'cohortlens_act_students_v3',
  interventions: 'cohortlens_act_interventions_v3',
  queries: 'cohortlens_act_queries_v3',
  decisions: 'cohortlens_act_decisions_v1',
};

const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'overview',
    label: 'Overview Dashboard',
    subtitle: 'Interactive Power BI-style cohort performance report',
    icon: BarChart3,
  },
  {
    id: 'at-risk',
    label: 'At-Risk Students',
    subtitle: 'Early warning roster and advisor intervention log',
    icon: AlertTriangle,
  },
  {
    id: 'sql-studio',
    label: 'SQL Query Studio',
    subtitle: 'Live analytical SQL runner over student records',
    icon: Database,
  },
  {
    id: 'python-eda',
    label: 'Python EDA',
    subtitle: 'Descriptive stats, correlation heatmap, and pipeline script',
    icon: FlaskConical,
  },
  {
    id: 'data-hub',
    label: 'Data Hub',
    subtitle: 'Import custom CSV cohorts and export SQL, Python, or CSV',
    icon: FileSpreadsheet,
  },
];

const DEFAULT_FILTERS: FilterState = {
  year: 'All',
  semester_type: 'All',
  risk_level: 'All',
  search: '',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [students, setStudents] = useState<StudentRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.students);
      if (raw) {
        const parsed = JSON.parse(raw) as StudentRecord[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to default dataset
    }
    return INITIAL_STUDENTS;
  });

  const [isCustomDataset, setIsCustomDataset] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEYS.students));
    } catch {
      return false;
    }
  });

  const [interventions, setInterventions] = useState<Record<string, InterventionRecord>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.interventions);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore storage error
    }
    return {};
  });

  const [customQueries, setCustomQueries] = useState<SavedQuery[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.queries);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore storage error
    }
    return [];
  });

  const [decisions, setDecisions] = useState<Record<string, StudentDecisionResult>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.decisions);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore storage error
    }
    return {};
  });

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  const [headerNotice, setHeaderNotice] = useState<string | null>(null);
  const headerFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.interventions, JSON.stringify(interventions));
    } catch {
      // Ignore quota errors
    }
  }, [interventions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.queries, JSON.stringify(customQueries));
    } catch {
      // Ignore quota errors
    }
  }, [customQueries]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.decisions, JSON.stringify(decisions));
    } catch {
      // Ignore quota errors
    }
  }, [decisions]);

  const filteredStudents = useMemo(
    () => filterStudents(students, filters),
    [students, filters]
  );

  const atRiskCount = useMemo(
    () => students.filter((s) => s.risk_level === 'At Risk').length,
    [students]
  );

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  const handleImportStudents = (newRecords: StudentRecord[], sourceLabel: string) => {
    setStudents(newRecords);
    setIsCustomDataset(true);
    setFilters(DEFAULT_FILTERS);
    try {
      localStorage.setItem(STORAGE_KEYS.students, JSON.stringify(newRecords));
    } catch {
      // Ignore quota errors
    }
    setHeaderNotice(`Loaded ${newRecords.length} records from ${sourceLabel}`);
    setTimeout(() => setHeaderNotice(null), 3500);
  };

  const handleAddStudent = (record: StudentRecord) => {
    const next = [record, ...students];
    setStudents(next);
    setIsCustomDataset(true);
    try {
      localStorage.setItem(STORAGE_KEYS.students, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  };

  const handleResetDataset = () => {
    setStudents(INITIAL_STUDENTS);
    setIsCustomDataset(false);
    setFilters(DEFAULT_FILTERS);
    try {
      localStorage.removeItem(STORAGE_KEYS.students);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSaveIntervention = (studentId: string, record: InterventionRecord) => {
    setInterventions((prev) => ({
      ...prev,
      [studentId]: record,
    }));
  };

  const handleSaveDecision = (result: StudentDecisionResult) => {
    setDecisions((prev) => ({
      ...prev,
      [result.student_id]: result,
    }));
  };

  const handleMergeDecisions = (results: StudentDecisionResult[]) => {
    setDecisions((prev) => {
      const next = { ...prev };
      for (const item of results) {
        next[item.student_id] = item;
      }
      return next;
    });
  };

  const handleSaveQuery = (query: SavedQuery) => {
    setCustomQueries((prev) => [query, ...prev]);
  };

  const handleDeleteQuery = (id: string) => {
    setCustomQueries((prev) => prev.filter((q) => q.id !== id));
  };

  const handleHeaderCsvUpload = async (file: File) => {
    try {
      const text = await file.text();
      const { students: parsed, errors } = parseCsvToStudents(text);
      if (errors.length === 0 && parsed.length > 0) {
        handleImportStudents(parsed, file.name);
      } else {
        setActiveTab('data-hub');
      }
    } catch {
      setActiveTab('data-hub');
    }
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 h-16 flex items-center border-b border-[#EAECF0]">
        <button
          type="button"
          onClick={() => {
            setActiveTab('overview');
            setMobileMenuOpen(false);
          }}
          className="text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap cursor-pointer"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          CohortLens
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#F0FDFA] text-[#0F766E]'
                  : 'text-[#475467] hover:bg-[#F9FAFB] hover:text-[#111827]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[#0F766E]' : 'text-[#667085]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'at-risk' && (
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active ? 'text-[#0F766E]' : 'text-[#DC2626]'
                  }`}
                >
                  {atRiskCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-[#EAECF0] text-[11px] text-[#667085] space-y-1">
        <div className="font-medium text-[#344054]">{DEPARTMENT_NAME}</div>
        <div className="tabular-nums">
          {students.length} students · 1st–4th Year
        </div>
        <div>Python · SQL · Power BI</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 bg-white border-r border-[#E4E7EC] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#111827]/30"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[82vw] bg-white h-full border-r border-[#E4E7EC] shadow-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 p-1.5 rounded-md text-[#667085] hover:bg-[#F2F4F7] cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Contextual Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-[#E4E7EC] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-md text-[#475467] hover:bg-[#F2F4F7] cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-[#111827] truncate">
                {activeNav.label}
              </h1>
              <p className="hidden sm:block text-xs text-[#667085] truncate">
                {activeNav.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerNotice && (
              <span className="hidden xl:inline text-xs font-medium text-[#0F766E] mr-2">
                {headerNotice}
              </span>
            )}
            <input
              ref={headerFileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleHeaderCsvUpload(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => headerFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Upload CSV</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  'act_student_performance_cleaned.csv',
                  exportToCsv(activeTab === 'overview' ? filteredStudents : students),
                  'text/csv;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </header>

        {/* Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewDashboard
              allStudents={students}
              filteredStudents={filteredStudents}
              filters={filters}
              onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
              onResetFilters={() => setFilters(DEFAULT_FILTERS)}
              onSelectStudent={setSelectedStudent}
              onNavigateAtRisk={() => setActiveTab('at-risk')}
            />
          )}

          {activeTab === 'at-risk' && (
            <AtRiskView
              students={students}
              interventions={interventions}
              decisions={decisions}
              onMergeDecisions={handleMergeDecisions}
              onSelectStudent={setSelectedStudent}
            />
          )}

          {activeTab === 'sql-studio' && (
            <SqlStudioView
              students={students}
              customQueries={customQueries}
              onSaveQuery={handleSaveQuery}
              onDeleteQuery={handleDeleteQuery}
            />
          )}

          {activeTab === 'python-eda' && <PythonEdaView students={students} />}

          {activeTab === 'data-hub' && (
            <DataHubView
              students={students}
              isCustomDataset={isCustomDataset}
              onImportStudents={handleImportStudents}
              onAddStudent={handleAddStudent}
              onResetDataset={handleResetDataset}
            />
          )}
        </main>
      </div>

      {/* Student Detail & Intervention Slide-Over Drawer */}
      <StudentDrawer
        student={selectedStudent}
        allStudents={students}
        intervention={selectedStudent ? interventions[selectedStudent.student_id] : undefined}
        decision={selectedStudent ? decisions[selectedStudent.student_id] : undefined}
        onClose={() => setSelectedStudent(null)}
        onSaveIntervention={handleSaveIntervention}
        onSaveDecision={handleSaveDecision}
      />
    </div>
  );
}
