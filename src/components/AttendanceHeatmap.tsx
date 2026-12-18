import React, { useMemo, useState } from 'react';
import { SemesterType, StudentRecord } from '../types/student';

interface AttendanceHeatmapProps {
  students: StudentRecord[];
  activeSemesterType: string;
}

type HeatmapMode = 'attendance' | 'absenteeism';

interface CalendarDayCell {
  key: string;
  weekIndex: number;
  dayIndex: number;
  dayLabel: string;
  dateLabel: string;
  weekLabel: string;
  attendancePct: number;
  absentCount: number;
  presentCount: number;
  totalCount: number;
  chronicAbsentCount: number;
  chronicSharePct: number;
  absentRatePct: number;
  mostAffectedYear: string;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const WEEKS_COUNT = 16;

const DAY_EFFECT = [-1.8, 1.4, 2.0, 1.1, -2.7];
const WEEK_EFFECT = [
  1.6, 1.2, 0.8, 0.3, -0.4, -1.1, -2.8, -3.5, 0.4, 0.9, 0.2, -0.6, -1.5, -2.9, -4.1, -2.0,
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

function getSemesterStartDate(semType: SemesterType): Date {
  if (semType === 'Odd') {
    return new Date(2025, 7, 4); // Odd semester start (Mon, Aug 4)
  }
  return new Date(2026, 0, 19); // Even semester start (Mon, Jan 19)
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getAttendanceCellColors(pct: number): { bg: string; text: string; border: string } {
  if (pct >= 90) return { bg: '#0F766E', text: '#FFFFFF', border: '#0D655E' };
  if (pct >= 85) return { bg: '#2DD4BF', text: '#0F172A', border: '#14B8A6' };
  if (pct >= 80) return { bg: '#CCFBF1', text: '#115E59', border: '#99F6E4' };
  if (pct >= 75) return { bg: '#FEF3C7', text: '#92400E', border: '#FDE68A' };
  return { bg: '#FEE2E2', text: '#991B1B', border: '#FECACA' };
}

function getAbsenteeismCellColors(absentPct: number): { bg: string; text: string; border: string } {
  if (absentPct < 10) return { bg: '#F8FAFC', text: '#475467', border: '#E2E8F0' };
  if (absentPct < 15) return { bg: '#FEF3C7', text: '#92400E', border: '#FDE68A' };
  if (absentPct < 20) return { bg: '#FDBA74', text: '#7C2D12', border: '#FB923C' };
  if (absentPct < 25) return { bg: '#F87171', text: '#FFFFFF', border: '#EF4444' };
  return { bg: '#B91C1C', text: '#FFFFFF', border: '#991B1B' };
}

export const AttendanceHeatmap: React.FC<AttendanceHeatmapProps> = ({
  students,
  activeSemesterType,
}) => {
  const [mode, setMode] = useState<HeatmapMode>('attendance');
  const [semesterView, setSemesterView] = useState<SemesterType>('Odd');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const effectiveSemType: SemesterType =
    activeSemesterType === 'Odd' || activeSemesterType === 'Even'
      ? activeSemesterType
      : semesterView;

  const { cells, weekHeaders, monthMarkers, weekdayAvgs, summary } = useMemo(() => {
    const start = getSemesterStartDate(effectiveSemType);
    const totalStudents = students.length;

    const cohortStudents = students.filter((s) =>
      activeSemesterType === 'All' ? s.semester_type === effectiveSemType : true
    );
    const activePool = cohortStudents.length > 0 ? cohortStudents : students;
    const poolSize = activePool.length;

    const generated: CalendarDayCell[] = [];
    const wHeaders: string[] = [];
    const mMarkers: { weekIndex: number; label: string }[] = [];
    let lastMonth = -1;

    for (let w = 0; w < WEEKS_COUNT; w++) {
      const weekStart = new Date(start.getTime() + w * 7 * 86400000);
      wHeaders.push(`W${w + 1}`);
      if (weekStart.getMonth() !== lastMonth) {
        mMarkers.push({
          weekIndex: w,
          label: weekStart.toLocaleDateString('en-US', { month: 'short' }),
        });
        lastMonth = weekStart.getMonth();
      }

      for (let d = 0; d < 5; d++) {
        const dayDate = new Date(weekStart.getTime() + d * 86400000);
        const key = `${effectiveSemType}-W${w + 1}-D${d}`;
        const daySeed = hashString(key) * 2.2 - 1.1;

        let present = 0;
        let chronicAbsent = 0;
        const yearMissCounts: Record<string, number> = {
          '1st Year': 0,
          '2nd Year': 0,
          '3rd Year': 0,
          '4th Year': 0,
        };

        for (let i = 0; i < poolSize; i++) {
          const s = activePool[i];
          const adjustedProb = Math.min(
            99,
            Math.max(25, s.attendance_pct + DAY_EFFECT[d] + WEEK_EFFECT[w] + daySeed)
          );
          const roll = hashString(`${s.student_id}-${key}`) * 100;
          if (roll < adjustedProb) {
            present++;
          } else {
            yearMissCounts[s.year] = (yearMissCounts[s.year] || 0) + 1;
            if (s.attendance_pct < 80) {
              chronicAbsent++;
            }
          }
        }

        const absent = Math.max(0, poolSize - present);
        const attPct = poolSize > 0 ? Number(((present / poolSize) * 100).toFixed(1)) : 0;
        const absPct = poolSize > 0 ? Number(((absent / poolSize) * 100).toFixed(1)) : 0;
        const chronicShare = absent > 0 ? Number(((chronicAbsent / absent) * 100).toFixed(0)) : 0;

        let mostAffectedYear = 'None';
        let maxMiss = -1;
        for (const [yr, cnt] of Object.entries(yearMissCounts)) {
          if (cnt > maxMiss) {
            maxMiss = cnt;
            mostAffectedYear = yr;
          }
        }

        generated.push({
          key,
          weekIndex: w,
          dayIndex: d,
          dayLabel: WEEKDAYS[d],
          dateLabel: formatShortDate(dayDate),
          weekLabel: `Week ${w + 1}`,
          attendancePct: attPct,
          absentCount: absent,
          presentCount: present,
          totalCount: poolSize || totalStudents,
          chronicAbsentCount: chronicAbsent,
          chronicSharePct: chronicShare,
          absentRatePct: absPct,
          mostAffectedYear: absent === 0 ? 'None' : mostAffectedYear,
        });
      }
    }

    const dAvgs = WEEKDAYS.map((dayLabel, dIdx) => {
      const dayCells = generated.filter((c) => c.dayIndex === dIdx);
      const avg =
        dayCells.length > 0
          ? Number(
              (dayCells.reduce((acc, c) => acc + c.attendancePct, 0) / dayCells.length).toFixed(1)
            )
          : 0;
      return { dayLabel, avg };
    });

    const overallAvg =
      generated.length > 0
        ? Number(
            (generated.reduce((acc, c) => acc + c.attendancePct, 0) / generated.length).toFixed(1)
          )
        : 0;
    const alertDays = generated.filter((c) => c.attendancePct < 80).length;
    const worstDay = [...dAvgs].sort((a, b) => a.avg - b.avg)[0];
    const chronicRiskStudents = activePool.filter((s) => s.attendance_pct < 80).length;

    return {
      cells: generated,
      weekHeaders: wHeaders,
      monthMarkers: mMarkers,
      weekdayAvgs: dAvgs,
      summary: {
        overallAvg,
        alertDays,
        worstDay,
        chronicRiskStudents,
        chronicRiskPct:
          poolSize > 0 ? Number(((chronicRiskStudents / poolSize) * 100).toFixed(1)) : 0,
      },
    };
  }, [students, activeSemesterType, effectiveSemType]);

  const cellMap = useMemo(() => {
    const map = new Map<string, CalendarDayCell>();
    for (const c of cells) {
      map.set(`${c.dayIndex}-${c.weekIndex}`, c);
    }
    return map;
  }, [cells]);

  const activeCell = useMemo(() => {
    if (selectedKey) {
      const found = cells.find((c) => c.key === selectedKey);
      if (found) return found;
    }
    return [...cells].sort((a, b) => a.attendancePct - b.attendancePct)[0] ?? null;
  }, [cells, selectedKey]);

  const isGlobalSemLocked = activeSemesterType === 'Odd' || activeSemesterType === 'Even';

  return (
    <section className="bg-white border border-[#E4E7EC] rounded-lg p-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h2 className="text-sm font-semibold text-[#111827]">
            Weekly Attendance Calendar Heatmap
          </h2>
          <p className="text-xs text-[#667085] mt-0.5 tabular-nums">
            16-week weekday pattern ({effectiveSemType} Semester) · Highlights chronic absenteeism trends across ACT cohorts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isGlobalSemLocked && (
            <div className="flex items-center gap-0.5 bg-[#F2F4F7] p-0.5 rounded-md">
              {(['Odd', 'Even'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setSemesterView(t);
                    setSelectedKey(null);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    semesterView === t
                      ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(16,24,40,0.06)]'
                      : 'text-[#667085] hover:text-[#111827]'
                  }`}
                >
                  {t} Sem
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-0.5 bg-[#F2F4F7] p-0.5 rounded-md">
            <button
              type="button"
              onClick={() => setMode('attendance')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'attendance'
                  ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(16,24,40,0.06)]'
                  : 'text-[#667085] hover:text-[#111827]'
              }`}
            >
              Attendance %
            </button>
            <button
              type="button"
              onClick={() => setMode('absenteeism')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'absenteeism'
                  ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(16,24,40,0.06)]'
                  : 'text-[#667085] hover:text-[#111827]'
              }`}
            >
              Absenteeism
            </button>
          </div>
        </div>
      </div>

      {/* Inline KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-5 mb-5 border-b border-[#EAECF0]">
        <div>
          <div className="text-[11px] font-medium text-[#667085]">Avg Daily Attendance</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#111827]">
            {summary.overallAvg.toFixed(1)}%
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium text-[#667085]">Alert Days (&lt; 80%)</div>
          <div
            className={`mt-1 text-lg font-semibold font-mono tabular-nums ${
              summary.alertDays > 0 ? 'text-[#DC2626]' : 'text-[#0F766E]'
            }`}
          >
            {summary.alertDays} <span className="text-xs font-normal text-[#667085]">/ 80 days</span>
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium text-[#667085]">Chronic Absence Cohort</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#D97706]">
            {summary.chronicRiskStudents}{' '}
            <span className="text-xs font-normal text-[#667085]">
              ({summary.chronicRiskPct}%)
            </span>
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium text-[#667085]">Lowest Attendance Day</div>
          <div className="mt-1 text-lg font-semibold text-[#111827] tabular-nums">
            {summary.worstDay ? `${summary.worstDay.dayLabel} · ${summary.worstDay.avg}%` : '—'}
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="overflow-x-auto">
        <div className="min-w-[780px]">
          <div className="grid grid-cols-[44px_repeat(16,minmax(0,1fr))_58px] gap-1.5 mb-1">
            <div />
            {weekHeaders.map((_, wIdx) => {
              const marker = monthMarkers.find((m) => m.weekIndex === wIdx);
              return (
                <div
                  key={`month-${wIdx}`}
                  className="text-[11px] font-medium text-[#667085] whitespace-nowrap overflow-visible"
                >
                  {marker ? marker.label : ''}
                </div>
              );
            })}
            <div className="text-[11px] font-medium text-[#667085] text-right">Avg</div>
          </div>

          <div className="grid grid-cols-[44px_repeat(16,minmax(0,1fr))_58px] gap-1.5 mb-2">
            <div />
            {weekHeaders.map((wLabel) => (
              <div
                key={wLabel}
                className="text-[10px] font-mono text-[#98A2B3] text-center tabular-nums"
              >
                {wLabel}
              </div>
            ))}
            <div />
          </div>

          <div className="space-y-1.5">
            {WEEKDAYS.map((dayLabel, dIdx) => (
              <div
                key={dayLabel}
                className="grid grid-cols-[44px_repeat(16,minmax(0,1fr))_58px] gap-1.5 items-center"
              >
                <div className="text-xs font-medium text-[#475467] pr-1">{dayLabel}</div>
                {weekHeaders.map((_, wIdx) => {
                  const cell = cellMap.get(`${dIdx}-${wIdx}`);
                  if (!cell) return <div key={`empty-${dIdx}-${wIdx}`} />;

                  const colors =
                    mode === 'attendance'
                      ? getAttendanceCellColors(cell.attendancePct)
                      : getAbsenteeismCellColors(cell.absentRatePct);
                  const isActive = activeCell?.key === cell.key;
                  const displayNum =
                    mode === 'attendance'
                      ? Math.round(cell.attendancePct)
                      : Math.round(cell.absentRatePct);

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => setSelectedKey(cell.key)}
                      onMouseEnter={() => setSelectedKey(cell.key)}
                      style={{
                        backgroundColor: colors.bg,
                        color: colors.text,
                        borderColor: isActive ? '#111827' : colors.border,
                      }}
                      title={`${cell.dayLabel}, ${cell.dateLabel} (${cell.weekLabel}): ${cell.attendancePct}% present · ${cell.absentCount} absent`}
                      aria-label={`${cell.dayLabel}, ${cell.dateLabel}: ${cell.attendancePct}% attendance, ${cell.absentCount} students absent`}
                      className={`h-8 rounded border text-[10px] font-mono tabular-nums font-medium flex items-center justify-center transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0F766E] ${
                        isActive ? 'ring-1 ring-[#111827] scale-[1.03] z-10' : 'hover:scale-[1.03]'
                      }`}
                    >
                      {displayNum}
                    </button>
                  );
                })}
                <div className="text-xs font-mono tabular-nums font-medium text-[#344054] text-right">
                  {weekdayAvgs[dIdx]?.avg.toFixed(1)}%
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Day Detail Readout & Legend */}
      <div className="mt-5 pt-4 border-t border-[#EAECF0] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {activeCell ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475467] tabular-nums">
            <span className="font-semibold text-[#111827]">
              {activeCell.dayLabel}, {activeCell.dateLabel} ({activeCell.weekLabel})
            </span>
            <span>
              Present: <strong className="font-mono text-[#111827]">{activeCell.presentCount}</strong> / {activeCell.totalCount} ({activeCell.attendancePct}%)
            </span>
            <span>
              Absent: <strong className="font-mono text-[#DC2626]">{activeCell.absentCount}</strong> ({activeCell.absentRatePct}%)
            </span>
            <span>
              Chronic-risk absent:{' '}
              <strong className="font-mono text-[#111827]">{activeCell.chronicAbsentCount}</strong> ({activeCell.chronicSharePct}% of absences)
            </span>
            <span>
              Peak year missed:{' '}
              <strong className="text-[#111827]">{activeCell.mostAffectedYear}</strong>
            </span>
          </div>
        ) : (
          <div className="text-xs text-[#667085]">Hover or select any day cell to inspect details.</div>
        )}

        <div className="flex items-center gap-2 text-[11px] text-[#667085] shrink-0">
          {mode === 'attendance' ? (
            <>
              <span className="whitespace-nowrap">Lower</span>
              <span className="w-4 h-3 rounded-sm border border-[#FECACA] bg-[#FEE2E2]" title="< 75%" />
              <span className="w-4 h-3 rounded-sm border border-[#FDE68A] bg-[#FEF3C7]" title="75–79%" />
              <span className="w-4 h-3 rounded-sm border border-[#99F6E4] bg-[#CCFBF1]" title="80–84%" />
              <span className="w-4 h-3 rounded-sm border border-[#14B8A6] bg-[#2DD4BF]" title="85–89%" />
              <span className="w-4 h-3 rounded-sm border border-[#0D655E] bg-[#0F766E]" title="≥ 90%" />
              <span className="whitespace-nowrap">≥90%</span>
            </>
          ) : (
            <>
              <span className="whitespace-nowrap">&lt;10%</span>
              <span className="w-4 h-3 rounded-sm border border-[#E2E8F0] bg-[#F8FAFC]" title="< 10% absent" />
              <span className="w-4 h-3 rounded-sm border border-[#FDE68A] bg-[#FEF3C7]" title="10–14% absent" />
              <span className="w-4 h-3 rounded-sm border border-[#FB923C] bg-[#FDBA74]" title="15–19% absent" />
              <span className="w-4 h-3 rounded-sm border border-[#EF4444] bg-[#F87171]" title="20–24% absent" />
              <span className="w-4 h-3 rounded-sm border border-[#991B1B] bg-[#B91C1C]" title="≥ 25% absent" />
              <span className="whitespace-nowrap">≥25%</span>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
