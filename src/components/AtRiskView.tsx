import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import {
  InterventionRecord,
  RiskLevel,
  StudentRecord,
  YEAR_OPTIONS,
} from '../types/student';

interface AtRiskViewProps {
  students: StudentRecord[];
  interventions: Record<string, InterventionRecord>;
  onSelectStudent: (student: StudentRecord) => void;
}

type SortKey =
  | 'risk_score'
  | 'average_score'
  | 'attendance_pct'
  | 'study_hours_weekly'
  | 'failed_subjects'
  | 'name';

const PAGE_SIZE = 15;

export const AtRiskView: React.FC<AtRiskViewProps> = ({
  students,
  interventions,
  onSelectStudent,
}) => {
  const [riskFilter, setRiskFilter] = useState<'All' | RiskLevel>('At Risk');
  const [yearFilter, setYearFilter] = useState<string>('All');
  const [semTypeFilter, setSemTypeFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('risk_score');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const counts = useMemo(() => {
    const atRisk = students.filter((s) => s.risk_level === 'At Risk').length;
    const watchlist = students.filter((s) => s.risk_level === 'Watchlist').length;
    const onTrack = students.filter((s) => s.risk_level === 'On Track').length;
    const activeInterventions = students.filter(
      (s) =>
        s.risk_level === 'At Risk' &&
        interventions[s.student_id]?.status &&
        interventions[s.student_id].status !== 'Not Started'
    ).length;
    return { atRisk, watchlist, onTrack, activeInterventions };
  }, [students, interventions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = students.filter((s) => {
      if (riskFilter !== 'All' && s.risk_level !== riskFilter) return false;
      if (yearFilter !== 'All' && s.year !== yearFilter) return false;
      if (semTypeFilter !== 'All' && s.semester_type !== semTypeFilter) return false;
      if (q) {
        const hay = `${s.student_id} ${s.name} ${s.year} ${s.semester} ${s.semester_type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else {
        cmp = a[sortKey] - b[sortKey];
      }
      return sortDir === 'desc' ? -cmp : cmp;
    });

    return list;
  }, [students, riskFilter, yearFilter, semTypeFilter, search, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3 h-3 inline ml-1 text-[#0F766E]" />
    ) : (
      <ArrowUp className="w-3 h-3 inline ml-1 text-[#0F766E]" />
    );
  };

  const riskTextColor = (level: RiskLevel) => {
    if (level === 'At Risk') return 'text-[#B91C1C] font-semibold';
    if (level === 'Watchlist') return 'text-[#B45309] font-medium';
    return 'text-[#0F766E] font-medium';
  };

  return (
    <div className="space-y-6">
      {/* Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E4E7EC] rounded-lg p-4">
          <div className="text-xs font-medium text-[#667085]">At Risk</div>
          <div className="mt-1.5 text-2xl font-semibold text-[#DC2626] font-mono tabular-nums">
            {counts.atRisk}
          </div>
          <div className="mt-1 text-xs text-[#667085]">
            Avg &lt; 56%, Att. &lt; 70%, or 2+ fails
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-lg p-4">
          <div className="text-xs font-medium text-[#667085]">Watchlist</div>
          <div className="mt-1.5 text-2xl font-semibold text-[#D97706] font-mono tabular-nums">
            {counts.watchlist}
          </div>
          <div className="mt-1 text-xs text-[#667085]">
            Early warning monitoring tier
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-lg p-4">
          <div className="text-xs font-medium text-[#667085]">On Track</div>
          <div className="mt-1.5 text-2xl font-semibold text-[#0F766E] font-mono tabular-nums">
            {counts.onTrack}
          </div>
          <div className="mt-1 text-xs text-[#667085]">
            Meeting attendance and grade targets
          </div>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-lg p-4">
          <div className="text-xs font-medium text-[#667085]">At-Risk Plans Logged</div>
          <div className="mt-1.5 text-2xl font-semibold text-[#111827] font-mono tabular-nums">
            {counts.activeInterventions} / {counts.atRisk}
          </div>
          <div className="mt-1 text-xs text-[#667085]">
            Saved locally in advisor notes
          </div>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#EAECF0] flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-[#F2F4F7] p-0.5 rounded-md">
            {(['At Risk', 'Watchlist', 'On Track', 'All'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => {
                  setRiskFilter(tier);
                  setPage(1);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  riskFilter === tier
                    ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(16,24,40,0.06)]'
                    : 'text-[#667085] hover:text-[#111827]'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>

          <select
            value={semTypeFilter}
            onChange={(e) => {
              setSemTypeFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by semester"
            className="text-xs font-medium text-[#111827] bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-2.5 py-1.5 cursor-pointer"
          >
            <option value="All">All Semesters</option>
            <option value="Odd">Odd Semester</option>
            <option value="Even">Even Semester</option>
          </select>

          <select
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by academic year"
            className="text-xs font-medium text-[#111827] bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-2.5 py-1.5 cursor-pointer"
          >
            <option value="All">All Years</option>
            {YEAR_OPTIONS.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <div className="relative ml-auto min-w-[220px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-[#98A2B3] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, ID, year, sem..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-md text-[#111827] placeholder:text-[#98A2B3] focus:bg-white focus:border-[#0F766E] transition-colors"
            />
          </div>
        </div>

        {/* High-density Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EAECF0] bg-[#F9FAFB] text-[11px] font-semibold text-[#475467]">
                <th className="py-2.5 px-4 whitespace-nowrap">Student ID</th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="hover:text-[#111827] cursor-pointer"
                  >
                    Name {renderSortIcon('name')}
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">Year · Semester</th>
                <th className="py-2.5 px-3 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('average_score')}
                    className="hover:text-[#111827] cursor-pointer"
                  >
                    Avg Score {renderSortIcon('average_score')}
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('attendance_pct')}
                    className="hover:text-[#111827] cursor-pointer"
                  >
                    Attendance {renderSortIcon('attendance_pct')}
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('study_hours_weekly')}
                    className="hover:text-[#111827] cursor-pointer"
                  >
                    Study Hrs {renderSortIcon('study_hours_weekly')}
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('failed_subjects')}
                    className="hover:text-[#111827] cursor-pointer"
                  >
                    Failed {renderSortIcon('failed_subjects')}
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('risk_score')}
                    className="hover:text-[#111827] cursor-pointer"
                  >
                    Risk Index {renderSortIcon('risk_score')}
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Intervention</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAECF0] text-xs">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-[#667085]">
                    No students match the selected filter or search query.
                  </td>
                </tr>
              ) : (
                pageRows.map((s) => {
                  const inv = interventions[s.student_id];
                  return (
                    <tr
                      key={s.student_id}
                      onClick={() => onSelectStudent(s)}
                      className="hover:bg-[#F9FAFB] transition-colors cursor-pointer h-10"
                    >
                      <td className="py-2.5 px-4 font-mono text-[#667085] whitespace-nowrap">
                        {s.student_id}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-[#111827] whitespace-nowrap">
                        {s.name}
                      </td>
                      <td className="py-2.5 px-3 text-[#475467] whitespace-nowrap">
                        {s.year} · {s.semester} ({s.semester_type})
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-[#111827]">
                        {s.average_score.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#344054]">
                        {s.attendance_pct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#344054]">
                        {s.study_hours_weekly.toFixed(1)}h
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#344054]">
                        {s.failed_subjects}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#111827]">
                        {s.risk_score}
                      </td>
                      <td className={`py-2.5 px-3 whitespace-nowrap ${riskTextColor(s.risk_level)}`}>
                        {s.risk_level}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-[#475467]">
                        {inv?.status || 'Not Started'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-[#EAECF0] flex items-center justify-between text-xs text-[#667085]">
          <span className="tabular-nums">
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} students
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage === 1}
              className="p-1.5 rounded border border-[#D0D5DD] hover:bg-[#F9FAFB] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 tabular-nums font-medium text-[#344054]">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage === totalPages}
              className="p-1.5 rounded border border-[#D0D5DD] hover:bg-[#F9FAFB] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
