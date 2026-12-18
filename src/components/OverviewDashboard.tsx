import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, RotateCcw } from 'lucide-react';
import {
  DEPARTMENT_NAME,
  FilterState,
  StudentRecord,
  YEAR_OPTIONS,
} from '../types/student';
import {
  computeAttendanceBands,
  computeGradeDistribution,
  computeSubjectAverages,
  computeSupportResourceStats,
  computeYearSemesterTrend,
  filterStudents,
  linearRegression,
  mean,
  pearsonCorrelation,
} from '../utils/analytics';
import { AttendanceHeatmap } from './AttendanceHeatmap';
import { CgpaProgressionChart } from './CgpaProgressionChart';

interface OverviewDashboardProps {
  allStudents: StudentRecord[];
  filteredStudents: StudentRecord[];
  filters: FilterState;
  onFilterChange: (patch: Partial<FilterState>) => void;
  onResetFilters: () => void;
  onSelectStudent: (student: StudentRecord) => void;
  onNavigateAtRisk: () => void;
}

const RISK_COLORS: Record<string, string> = {
  'On Track': '#0F766E',
  Watchlist: '#D97706',
  'At Risk': '#DC2626',
};

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  allStudents,
  filteredStudents,
  filters,
  onFilterChange,
  onResetFilters,
  onSelectStudent,
  onNavigateAtRisk,
}) => {
  const hasActiveFilter =
    filters.year !== 'All' ||
    filters.semester_type !== 'All' ||
    filters.risk_level !== 'All';

  const trendContextStudents = useMemo(
    () =>
      filterStudents(allStudents, {
        ...filters,
        semester_type: 'All',
      }),
    [allStudents, filters]
  );

  const kpis = useMemo(() => {
    const n = filteredStudents.length;
    if (!n) {
      return {
        avgScore: 0,
        passRate: 0,
        avgAttendance: 0,
        highAttendanceShare: 0,
        avgStudyHours: 0,
        studyCorr: 0,
        attendanceCorr: 0,
        atRiskCount: 0,
        atRiskPct: 0,
        semDelta: null as number | null,
      };
    }

    const avgScore = mean(filteredStudents.map((s) => s.average_score));
    const passRate =
      (filteredStudents.filter((s) => s.average_score >= 50).length / n) * 100;
    const avgAttendance = mean(filteredStudents.map((s) => s.attendance_pct));
    const highAttendanceShare =
      (filteredStudents.filter((s) => s.attendance_pct >= 85).length / n) * 100;
    const avgStudyHours = mean(filteredStudents.map((s) => s.study_hours_weekly));
    const studyCorr = pearsonCorrelation(
      filteredStudents.map((s) => s.study_hours_weekly),
      filteredStudents.map((s) => s.average_score)
    );
    const attendanceCorr = pearsonCorrelation(
      filteredStudents.map((s) => s.attendance_pct),
      filteredStudents.map((s) => s.average_score)
    );
    const atRiskCount = filteredStudents.filter(
      (s) => s.risk_level === 'At Risk'
    ).length;
    const atRiskPct = (atRiskCount / n) * 100;

    const odd = filteredStudents.filter((s) => s.semester_type === 'Odd');
    const even = filteredStudents.filter((s) => s.semester_type === 'Even');
    const semDelta =
      odd.length > 0 && even.length > 0
        ? Number(
            (
              mean(even.map((s) => s.average_score)) -
              mean(odd.map((s) => s.average_score))
            ).toFixed(1)
          )
        : null;

    return {
      avgScore: Number(avgScore.toFixed(1)),
      passRate: Number(passRate.toFixed(1)),
      avgAttendance: Number(avgAttendance.toFixed(1)),
      highAttendanceShare: Number(highAttendanceShare.toFixed(1)),
      avgStudyHours: Number(avgStudyHours.toFixed(1)),
      studyCorr,
      attendanceCorr,
      atRiskCount,
      atRiskPct: Number(atRiskPct.toFixed(1)),
      semDelta,
    };
  }, [filteredStudents]);

  const subjectData = useMemo(
    () => computeSubjectAverages(filteredStudents),
    [filteredStudents]
  );

  const supportData = useMemo(
    () => computeSupportResourceStats(filteredStudents),
    [filteredStudents]
  );

  const attendanceData = useMemo(
    () => computeAttendanceBands(filteredStudents),
    [filteredStudents]
  );

  const gradeData = useMemo(
    () => computeGradeDistribution(filteredStudents),
    [filteredStudents]
  );

  const yearSemData = useMemo(
    () => computeYearSemesterTrend(filteredStudents),
    [filteredStudents]
  );

  const regression = useMemo(
    () =>
      linearRegression(
        filteredStudents.map((s) => s.study_hours_weekly),
        filteredStudents.map((s) => s.average_score)
      ),
    [filteredStudents]
  );

  const scatterGroups = useMemo(() => {
    const map = {
      onTrack: [] as StudentRecord[],
      watchlist: [] as StudentRecord[],
      atRisk: [] as StudentRecord[],
    };
    for (const s of filteredStudents) {
      if (s.risk_level === 'On Track') map.onTrack.push(s);
      else if (s.risk_level === 'Watchlist') map.watchlist.push(s);
      else map.atRisk.push(s);
    }
    return map;
  }, [filteredStudents]);

  const trendLineData = useMemo(() => {
    if (filteredStudents.length < 2) return [];
    const xs = filteredStudents.map((s) => s.study_hours_weekly);
    const minX = Math.floor(Math.min(...xs));
    const maxX = Math.ceil(Math.max(...xs));
    return [
      {
        study_hours_weekly: minX,
        average_score: Math.min(
          100,
          Math.max(0, Number((regression.slope * minX + regression.intercept).toFixed(1)))
        ),
      },
      {
        study_hours_weekly: maxX,
        average_score: Math.min(
          100,
          Math.max(0, Number((regression.slope * maxX + regression.intercept).toFixed(1)))
        ),
      },
    ];
  }, [filteredStudents, regression]);

  const insights = useMemo(() => {
    if (filteredStudents.length < 5) return [];
    const strongestSubject = [...subjectData].sort((a, b) => b.average - a.average)[0];
    const weakestSubject = [...subjectData].sort((a, b) => a.average - b.average)[0];
    const tutorYes = filteredStudents.filter((s) => s.tutoring);
    const tutorNo = filteredStudents.filter((s) => !s.tutoring);
    const tutorLift =
      tutorYes.length && tutorNo.length
        ? Number(
            (
              mean(tutorYes.map((s) => s.average_score)) -
              mean(tutorNo.map((s) => s.average_score))
            ).toFixed(1)
          )
        : 0;

    return [
      {
        title: 'Strongest Academic Driver',
        text: `Weekly study hours show r = ${kpis.studyCorr.toFixed(2)} correlation with average score (R² = ${regression.rSquared.toFixed(2)}). Each additional hour studied weekly maps to +${regression.slope.toFixed(2)} points.`,
      },
      {
        title: 'Attendance Threshold Effect',
        text: `Attendance correlates at r = ${kpis.attendanceCorr.toFixed(2)}. Engineering students attending under 70% of lectures and labs face markedly higher backlog risk.`,
      },
      {
        title: 'Core Course Spread',
        text: `${strongestSubject.subject} leads at ${strongestSubject.average}% avg (${strongestSubject.passRate}% pass), while ${weakestSubject.subject} averages ${weakestSubject.average}%.`,
      },
      {
        title: 'Lab Mentoring Impact',
        text: `Students participating in lab mentoring outperform non-mentored peers by ${tutorLift >= 0 ? '+' : ''}${tutorLift} points across the active selection.`,
      },
    ];
  }, [filteredStudents, kpis, regression, subjectData]);

  return (
    <div className="space-y-6">
      {/* Power BI-style Slicer Toolbar */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg px-4 py-3 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="slicer-semester" className="text-xs font-medium text-[#667085] whitespace-nowrap">
            Semester
          </label>
          <select
            id="slicer-semester"
            value={filters.semester_type}
            onChange={(e) => onFilterChange({ semester_type: e.target.value })}
            className="text-xs font-medium text-[#111827] bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-2.5 py-1.5 cursor-pointer hover:border-[#98A2B3] transition-colors"
          >
            <option value="All">All Semesters</option>
            <option value="Odd">Odd Semester (Sem 1, 3, 5, 7)</option>
            <option value="Even">Even Semester (Sem 2, 4, 6, 8)</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="slicer-year" className="text-xs font-medium text-[#667085] whitespace-nowrap">
            Year
          </label>
          <select
            id="slicer-year"
            value={filters.year}
            onChange={(e) => onFilterChange({ year: e.target.value })}
            className="text-xs font-medium text-[#111827] bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-2.5 py-1.5 cursor-pointer hover:border-[#98A2B3] transition-colors"
          >
            <option value="All">All Years (1st–4th)</option>
            {YEAR_OPTIONS.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 bg-[#F2F4F7] p-0.5 rounded-md ml-auto">
          {(['All', 'On Track', 'Watchlist', 'At Risk'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => onFilterChange({ risk_level: tier })}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filters.risk_level === tier
                  ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(16,24,40,0.06)]'
                  : 'text-[#667085] hover:text-[#111827]'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0F766E] hover:bg-[#0F766E]/8 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Cohort metadata line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#667085]">
        <span>
          {DEPARTMENT_NAME}
          <span aria-hidden="true" className="mx-1.5">·</span>
          Showing <strong className="font-semibold text-[#111827] tabular-nums">{filteredStudents.length}</strong> of{' '}
          <span className="tabular-nums">{allStudents.length}</span> engineering students (1st–4th Year · Odd & Even Semesters)
        </span>
      </div>

      {/* Empty filter state */}
      {filteredStudents.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-lg p-12 text-center">
          <h3 className="text-base font-semibold text-[#111827]">No matching student records</h3>
          <p className="text-sm text-[#667085] mt-1">
            Adjust or reset the active slicers to view cohort metrics and charts.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <>
          {/* 4-Column KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
              <div className="text-xs font-medium text-[#667085]">Average Score</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-semibold tracking-tight text-[#111827] font-mono tabular-nums">
                  {kpis.avgScore.toFixed(1)}%
                </span>
                {kpis.semDelta !== null && (
                  <span className="text-xs font-medium text-[#0F766E] tabular-nums">
                    {kpis.semDelta >= 0 ? '+' : ''}{kpis.semDelta} Even vs Odd
                  </span>
                )}
              </div>
              <div className="mt-2 text-xs text-[#667085] tabular-nums">
                Pass rate {kpis.passRate.toFixed(1)}% · Threshold ≥ 50%
              </div>
            </div>

            <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
              <div className="text-xs font-medium text-[#667085]">Attendance Rate</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-semibold tracking-tight text-[#111827] font-mono tabular-nums">
                  {kpis.avgAttendance.toFixed(1)}%
                </span>
              </div>
              <div className="mt-2 text-xs text-[#667085] tabular-nums">
                {kpis.highAttendanceShare.toFixed(1)}% attend ≥ 85% of classes
              </div>
            </div>

            <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
              <div className="text-xs font-medium text-[#667085]">Weekly Study Hours</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-semibold tracking-tight text-[#111827] font-mono tabular-nums">
                  {kpis.avgStudyHours.toFixed(1)}h
                </span>
                <span className="text-xs font-medium text-[#475467] tabular-nums">
                  r = {kpis.studyCorr.toFixed(2)}
                </span>
              </div>
              <div className="mt-2 text-xs text-[#667085] tabular-nums">
                Regression slope +{regression.slope.toFixed(2)} pts / hr
              </div>
            </div>

            <button
              type="button"
              onClick={onNavigateAtRisk}
              className="text-left bg-white border border-[#E4E7EC] hover:border-[#D0D5DD] rounded-lg p-5 transition-colors group cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#667085]">Students At Risk</span>
                <ArrowUpRight className="w-4 h-4 text-[#98A2B3] group-hover:text-[#DC2626] transition-colors" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-semibold tracking-tight text-[#DC2626] font-mono tabular-nums">
                  {kpis.atRiskCount}
                </span>
                <span className="text-xs font-medium text-[#667085] tabular-nums">
                  {kpis.atRiskPct.toFixed(1)}% of cohort
                </span>
              </div>
              <div className="mt-2 text-xs text-[#667085]">
                View intervention roster
              </div>
            </button>
          </div>

          {/* Primary Chart Row: Scatter Regression + Subject Scores */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-lg p-5 flex flex-col">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">
                    Study Hours vs. Average Score
                  </h2>
                  <p className="text-xs text-[#667085] mt-0.5 tabular-nums">
                    Linear fit: y = {regression.slope}x + {regression.intercept} · R² = {regression.rSquared.toFixed(3)}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs text-[#475467]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0F766E]" />
                    On Track
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
                    Watchlist
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
                    At Risk
                  </span>
                </div>
              </div>
              <div className="flex-1 min-h-[300px]">
                <ResponsiveContainer width="100%" height={300}>
                  <ScatterChart margin={{ top: 10, right: 16, bottom: 20, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" />
                    <XAxis
                      type="number"
                      dataKey="study_hours_weekly"
                      name="Study Hours"
                      unit="h"
                      domain={[0, 36]}
                      tick={{ fontSize: 11, fill: '#667085' }}
                      label={{
                        value: 'Weekly Study & Lab Hours',
                        position: 'insideBottom',
                        offset: -12,
                        style: { fontSize: 11, fill: '#667085' },
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="average_score"
                      name="Avg Score"
                      unit="%"
                      domain={[25, 100]}
                      tick={{ fontSize: 11, fill: '#667085' }}
                    />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3', stroke: '#98A2B3' }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const point = payload[0].payload as StudentRecord;
                        if (!point.student_id) return null;
                        return (
                          <div className="bg-white border border-[#D0D5DD] rounded-md px-3 py-2 shadow-sm text-xs">
                            <div className="font-semibold text-[#111827]">{point.name}</div>
                            <div className="text-[#667085] mt-0.5">
                              {point.student_id} · {point.year} · {point.semester} ({point.semester_type})
                            </div>
                            <div className="mt-1.5 space-y-0.5 font-mono tabular-nums text-[#344054]">
                              <div>Avg Score: {point.average_score}% ({point.risk_level})</div>
                              <div>Study Hours: {point.study_hours_weekly}h / wk</div>
                              <div>Attendance: {point.attendance_pct}%</div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <ReferenceLine y={56} stroke="#DC2626" strokeDasharray="4 4" strokeOpacity={0.5} />
                    <Scatter
                      name="On Track"
                      data={scatterGroups.onTrack}
                      fill={RISK_COLORS['On Track']}
                      fillOpacity={0.72}
                      onClick={(d) => onSelectStudent(d as unknown as StudentRecord)}
                      cursor="pointer"
                    />
                    <Scatter
                      name="Watchlist"
                      data={scatterGroups.watchlist}
                      fill={RISK_COLORS.Watchlist}
                      fillOpacity={0.78}
                      onClick={(d) => onSelectStudent(d as unknown as StudentRecord)}
                      cursor="pointer"
                    />
                    <Scatter
                      name="At Risk"
                      data={scatterGroups.atRisk}
                      fill={RISK_COLORS['At Risk']}
                      fillOpacity={0.85}
                      onClick={(d) => onSelectStudent(d as unknown as StudentRecord)}
                      cursor="pointer"
                    />
                    {trendLineData.length === 2 && (
                      <Scatter
                        name="Trendline"
                        data={trendLineData}
                        line={{ stroke: '#111827', strokeWidth: 2 }}
                        shape={() => <g />}
                        legendType="none"
                      />
                    )}
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-lg p-5 flex flex-col">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-[#111827]">
                  Core Engineering Subject Scores
                </h2>
                <p className="text-xs text-[#667085] mt-0.5">
                  Mean mark and pass rate across 5 ACT curriculum subjects
                </p>
              </div>
              <div className="flex-1 min-h-[300px]">
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart
                    data={subjectData}
                    layout="vertical"
                    margin={{ top: 4, right: 24, bottom: 8, left: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" horizontal={false} />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: '#667085' }}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortLabel"
                      width={72}
                      tick={{ fontSize: 12, fill: '#344054' }}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload;
                        return (
                          <div className="bg-white border border-[#D0D5DD] rounded-md px-3 py-2 shadow-sm text-xs">
                            <div className="font-semibold text-[#111827]">{row.subject}</div>
                            <div className="mt-1 space-y-0.5 font-mono tabular-nums text-[#344054]">
                              <div>Average: {row.average}%</div>
                              <div>Median: {row.median}%</div>
                              <div>Pass Rate: {row.passRate}%</div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <ReferenceLine x={50} stroke="#DC2626" strokeDasharray="4 4" strokeOpacity={0.5} />
                    <Bar dataKey="average" radius={[0, 4, 4, 0]} barSize={26}>
                      {subjectData.map((entry, idx) => (
                        <Cell
                          key={entry.key}
                          fill={idx === 0 ? '#0F766E' : idx === 1 ? '#0D9488' : '#2563EB'}
                          fillOpacity={0.85 - idx * 0.06}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Multi-Semester CGPA Progression Chart */}
          <CgpaProgressionChart
            students={trendContextStudents}
            activeSemesterType={filters.semester_type}
          />

          {/* Weekly Attendance Calendar Heatmap */}
          <AttendanceHeatmap
            students={filteredStudents}
            activeSemesterType={filters.semester_type}
          />

          {/* Secondary Chart Row: Support Resources & Attendance Bands */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-6 bg-white border border-[#E4E7EC] rounded-lg p-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-[#111827]">
                  Lab Mentoring & Access Outcomes
                </h2>
                <p className="text-xs text-[#667085] mt-0.5">
                  Average marks (bars) paired with at-risk percentage (line)
                </p>
              </div>
              <ResponsiveContainer width="100%" height={270}>
                <ComposedChart data={supportData} margin={{ top: 10, right: 10, bottom: 8, left: -8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475467' }} />
                  <YAxis
                    yAxisId="left"
                    domain={[40, 100]}
                    tick={{ fontSize: 11, fill: '#667085' }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 60]}
                    unit="%"
                    tick={{ fontSize: 11, fill: '#DC2626' }}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div className="bg-white border border-[#D0D5DD] rounded-md px-3 py-2 shadow-sm text-xs">
                          <div className="font-semibold text-[#111827]">{d.label}</div>
                          <div className="text-[#667085] mb-1 tabular-nums">{d.count} students</div>
                          <div className="space-y-0.5 font-mono tabular-nums text-[#344054]">
                            <div>Avg Score: {d.avgScore}%</div>
                            <div>Avg Study Hrs: {d.avgStudyHours}h</div>
                            <div className="text-[#DC2626]">At-Risk Rate: {d.atRiskRate}%</div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="avgScore"
                    fill="#0F766E"
                    radius={[4, 4, 0, 0]}
                    barSize={36}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="atRiskRate"
                    stroke="#DC2626"
                    strokeWidth={2}
                    dot={{ r: 3.5, fill: '#DC2626' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="lg:col-span-6 bg-white border border-[#E4E7EC] rounded-lg p-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-[#111827]">
                  Attendance Bands vs. Average Score
                </h2>
                <p className="text-xs text-[#667085] mt-0.5 tabular-nums">
                  Correlation between attendance and score: r = {kpis.attendanceCorr.toFixed(2)}
                </p>
              </div>
              <ResponsiveContainer width="100%" height={270}>
                <BarChart data={attendanceData} margin={{ top: 10, right: 16, bottom: 8, left: -8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" vertical={false} />
                  <XAxis dataKey="band" tick={{ fontSize: 11, fill: '#475467' }} />
                  <YAxis domain={[30, 100]} tick={{ fontSize: 11, fill: '#667085' }} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div className="bg-white border border-[#D0D5DD] rounded-md px-3 py-2 shadow-sm text-xs">
                          <div className="font-semibold text-[#111827]">Attendance {d.band}</div>
                          <div className="mt-1 space-y-0.5 font-mono tabular-nums text-[#344054]">
                            <div>Students: {d.students}</div>
                            <div>Avg Score: {d.avgScore}%</div>
                            <div>At-Risk Count: {d.atRiskCount}</div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="avgScore" radius={[4, 4, 0, 0]} barSize={38}>
                    {attendanceData.map((entry) => (
                      <Cell
                        key={entry.band}
                        fill={
                          entry.band === '< 65%'
                            ? '#DC2626'
                            : entry.band === '65–74%'
                              ? '#D97706'
                              : '#2563EB'
                        }
                        fillOpacity={0.88}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tertiary Row: Grade Distribution + Odd vs Even Year Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-lg p-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-[#111827]">Grade Distribution</h2>
                <p className="text-xs text-[#667085] mt-0.5">
                  Student headcount across letter grade brackets
                </p>
              </div>
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={gradeData} margin={{ top: 8, right: 12, bottom: 4, left: -16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" vertical={false} />
                  <XAxis dataKey="grade" tick={{ fontSize: 12, fill: '#344054' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#667085' }} allowDecimals={false} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div className="bg-white border border-[#D0D5DD] rounded-md px-3 py-2 shadow-sm text-xs">
                          <div className="font-semibold text-[#111827]">Grade {d.grade}</div>
                          <div className="mt-0.5 font-mono tabular-nums text-[#344054]">
                            {d.count} students ({d.pct}%)
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} barSize={32}>
                    {gradeData.map((entry) => (
                      <Cell
                        key={entry.grade}
                        fill={
                          entry.grade === 'F'
                            ? '#DC2626'
                            : entry.grade === 'D'
                              ? '#D97706'
                              : '#0F766E'
                        }
                        fillOpacity={entry.grade === 'A+' || entry.grade === 'A' ? 0.92 : 0.72}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-lg p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">
                    1st to 4th Year Cohort Comparison
                  </h2>
                  <p className="text-xs text-[#667085] mt-0.5">
                    Odd vs. Even semester average marks by engineering year
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs text-[#475467]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#94A3B8]" />
                    Odd Semester
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#0F766E]" />
                    Even Semester
                  </span>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={yearSemData} margin={{ top: 8, right: 16, bottom: 4, left: -10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" vertical={false} />
                  <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#344054' }} />
                  <YAxis domain={[40, 100]} tick={{ fontSize: 11, fill: '#667085' }} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div className="bg-white border border-[#D0D5DD] rounded-md px-3 py-2 shadow-sm text-xs">
                          <div className="font-semibold text-[#111827]">{d.year}</div>
                          <div className="mt-1 space-y-0.5 font-mono tabular-nums text-[#344054]">
                            <div>Odd Semester: {d.oddAvg}%</div>
                            <div>Even Semester: {d.evenAvg}%</div>
                            <div className="text-[#0F766E]">
                              Delta: {d.delta >= 0 ? '+' : ''}{d.delta} pts
                            </div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="oddAvg" fill="#94A3B8" radius={[4, 4, 0, 0]} barSize={24} />
                  <Bar dataKey="evenAvg" fill="#0F766E" radius={[4, 4, 0, 0]} barSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Analytical Summary Strip */}
          {insights.length > 0 && (
            <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
              <h2 className="text-sm font-semibold text-[#111827] mb-3">
                Key Analytical Findings
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {insights.map((item) => (
                  <div key={item.title} className="space-y-1">
                    <h3 className="text-xs font-semibold text-[#111827]">{item.title}</h3>
                    <p className="text-xs leading-relaxed text-[#475467] tabular-nums">
                      {item.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
