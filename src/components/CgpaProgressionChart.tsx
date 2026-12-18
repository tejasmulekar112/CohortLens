import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StudentRecord } from '../types/student';
import { mean } from '../utils/analytics';

interface CgpaProgressionChartProps {
  students: StudentRecord[];
  activeSemesterType?: string;
}

type GpaScale = '10' | '4';

const SERIES_CONFIG = [
  { key: 'Lab Mentoring', color: '#0F766E' },
  { key: 'Self-Study', color: '#2563EB' },
] as const;

const SEMESTERS = [
  { id: 'Sem 1', year: '1st Year', semType: 'Odd' as const },
  { id: 'Sem 2', year: '1st Year', semType: 'Even' as const },
  { id: 'Sem 3', year: '2nd Year', semType: 'Odd' as const },
  { id: 'Sem 4', year: '2nd Year', semType: 'Even' as const },
  { id: 'Sem 5', year: '3rd Year', semType: 'Odd' as const },
  { id: 'Sem 6', year: '3rd Year', semType: 'Even' as const },
  { id: 'Sem 7', year: '4th Year', semType: 'Odd' as const },
  { id: 'Sem 8', year: '4th Year', semType: 'Even' as const },
];

function scoreToGpa(avgScore: number, scale: GpaScale): number {
  const gpa10 = Math.max(4.0, Math.min(10.0, avgScore / 10));
  if (scale === '10') return Number(gpa10.toFixed(2));
  return Number(Math.max(1.6, Math.min(4.0, (gpa10 / 10) * 4.0)).toFixed(2));
}

export const CgpaProgressionChart: React.FC<CgpaProgressionChartProps> = ({
  students,
  activeSemesterType = 'All',
}) => {
  const [scale, setScale] = useState<GpaScale>('10');
  const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>({});

  const toggleSeries = (key: string) => {
    setHiddenSeries((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const { chartData, deptOverall, netGain, oddAvg, evenAvg } = useMemo(() => {
    const rows = SEMESTERS.map((sem) => {
      const semGroup = students.filter((s) => s.semester === sem.id);
      const mentoring = semGroup.filter((s) => s.tutoring);
      const selfStudy = semGroup.filter((s) => !s.tutoring);

      const deptScore = semGroup.length
        ? mean(semGroup.map((s) => s.average_score))
        : null;
      const mentScore = mentoring.length
        ? mean(mentoring.map((s) => s.average_score))
        : null;
      const selfScore = selfStudy.length
        ? mean(selfStudy.map((s) => s.average_score))
        : null;

      return {
        semester: sem.id,
        year: sem.year,
        semType: sem.semType,
        'Lab Mentoring': mentScore !== null ? scoreToGpa(mentScore, scale) : null,
        'Self-Study': selfScore !== null ? scoreToGpa(selfScore, scale) : null,
        'Cohort Avg': deptScore !== null ? scoreToGpa(deptScore, scale) : null,
      };
    });

    const validCohort = rows.filter((r) => r['Cohort Avg'] !== null);
    const firstVal = validCohort[0]?.['Cohort Avg'] ?? null;
    const lastVal = validCohort[validCohort.length - 1]?.['Cohort Avg'] ?? null;
    const delta =
      firstVal !== null && lastVal !== null
        ? Number((lastVal - firstVal).toFixed(2))
        : 0;

    const oddStudents = students.filter((s) => s.semester_type === 'Odd');
    const evenStudents = students.filter((s) => s.semester_type === 'Even');

    return {
      chartData: rows,
      deptOverall: students.length
        ? scoreToGpa(mean(students.map((s) => s.average_score)), scale)
        : 0,
      netGain: delta,
      oddAvg: oddStudents.length
        ? scoreToGpa(mean(oddStudents.map((s) => s.average_score)), scale)
        : null,
      evenAvg: evenStudents.length
        ? scoreToGpa(mean(evenStudents.map((s) => s.average_score)), scale)
        : null,
    };
  }, [students, scale]);

  const yDomain: [number, number] = scale === '10' ? [5.0, 9.5] : [2.0, 4.0];
  const distinctionLine = scale === '10' ? 8.0 : 3.2;

  return (
    <section className="bg-white border border-[#E4E7EC] rounded-lg p-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-[#111827]">
            Multi-Semester CGPA Progression (1st–4th Year)
          </h2>
          <p className="text-xs text-[#667085] mt-0.5 tabular-nums">
            Sem 1–8 comparative trajectory across Odd (S1, S3, S5, S7) and Even (S2, S4, S6, S8) semesters ({scale}.0 scale)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="hidden sm:flex items-center gap-4 text-xs tabular-nums">
            <div>
              <span className="text-[#667085]">Overall </span>
              <span className="font-mono font-semibold text-[#111827]">
                {deptOverall.toFixed(2)}
              </span>
            </div>
            {oddAvg !== null && (
              <div>
                <span className="text-[#667085]">Odd Sem </span>
                <span className="font-mono font-semibold text-[#111827]">
                  {oddAvg.toFixed(2)}
                </span>
              </div>
            )}
            {evenAvg !== null && (
              <div>
                <span className="text-[#667085]">Even Sem </span>
                <span className="font-mono font-semibold text-[#111827]">
                  {evenAvg.toFixed(2)}
                </span>
              </div>
            )}
            <div>
              <span className="text-[#667085]">S1→S8 </span>
              <span
                className={`font-mono font-semibold ${
                  netGain >= 0 ? 'text-[#0F766E]' : 'text-[#DC2626]'
                }`}
              >
                {netGain >= 0 ? '+' : ''}
                {netGain.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-0.5 bg-[#F2F4F7] p-0.5 rounded-md">
            {(['10', '4'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScale(s)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scale === s
                    ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(16,24,40,0.06)]'
                    : 'text-[#667085] hover:text-[#111827]'
                }`}
              >
                {s}.0 Scale
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Series Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-4 text-xs">
        {SERIES_CONFIG.map((item) => {
          const isHidden = Boolean(hiddenSeries[item.key]);
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => toggleSeries(item.key)}
              className={`inline-flex items-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap ${
                isHidden ? 'opacity-40 line-through' : 'opacity-100'
              }`}
            >
              <span
                className="w-3 h-0.5 rounded-full inline-block"
                style={{ backgroundColor: item.color }}
              />
              <span className="font-medium text-[#344054]">{item.key}</span>
            </button>
          );
        })}
        <span className="inline-flex items-center gap-1.5 text-[#667085] whitespace-nowrap">
          <span className="w-3 h-0 border-t-2 border-dashed border-[#64748B] inline-block" />
          Cohort Avg
        </span>
        {activeSemesterType !== 'All' && (
          <span className="text-[#0F766E] font-medium whitespace-nowrap">
            Highlighting {activeSemesterType} semesters
          </span>
        )}
        <span className="inline-flex items-center gap-1.5 text-[#667085] ml-auto text-[11px] whitespace-nowrap tabular-nums">
          Distinction threshold: {distinctionLine.toFixed(1)}
        </span>
      </div>

      {/* Comparative Line Chart */}
      <div className="w-full h-[290px]">
        <ResponsiveContainer width="100%" height={290}>
          <LineChart data={chartData} margin={{ top: 10, right: 18, bottom: 16, left: -10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" vertical={false} />
            <XAxis
              dataKey="semester"
              tick={{ fontSize: 11, fill: '#475467' }}
              tickLine={false}
            />
            <YAxis
              domain={yDomain}
              tick={{ fontSize: 11, fill: '#667085' }}
              tickLine={false}
              tickFormatter={(v) => Number(v).toFixed(1)}
            />
            <ReferenceLine
              y={distinctionLine}
              stroke="#0F766E"
              strokeDasharray="4 4"
              strokeOpacity={0.35}
            />
            <ReferenceLine x="Sem 3" stroke="#CBD5E1" strokeDasharray="2 3" strokeOpacity={0.7} />
            <ReferenceLine x="Sem 5" stroke="#CBD5E1" strokeDasharray="2 3" strokeOpacity={0.7} />
            <ReferenceLine x="Sem 7" stroke="#CBD5E1" strokeDasharray="2 3" strokeOpacity={0.7} />
            {activeSemesterType !== 'All' &&
              SEMESTERS.filter((s) => s.semType === activeSemesterType).map((sem) => (
                <ReferenceLine
                  key={sem.id}
                  x={sem.id}
                  stroke="#0F766E"
                  strokeWidth={1.5}
                  strokeOpacity={0.45}
                />
              ))}
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload as Record<string, string | number | null>;
                return (
                  <div className="bg-white border border-[#D0D5DD] rounded-md px-3.5 py-2.5 shadow-sm text-xs min-w-[190px]">
                    <div className="font-semibold text-[#111827]">
                      {row.semester} · {row.year} ({row.semType})
                    </div>
                    <div className="mt-1.5 space-y-1 font-mono tabular-nums">
                      {SERIES_CONFIG.map((item) => {
                        if (hiddenSeries[item.key]) return null;
                        const val = row[item.key];
                        if (val === null || val === undefined) return null;
                        return (
                          <div key={item.key} className="flex items-center justify-between gap-4">
                            <span className="font-sans text-[#475467] flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: item.color }}
                              />
                              {item.key}
                            </span>
                            <span className="font-semibold text-[#111827]">
                              {Number(val).toFixed(2)}
                            </span>
                          </div>
                        );
                      })}
                      {row['Cohort Avg'] !== null && (
                        <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#EAECF0] text-[#475467]">
                          <span className="font-sans">Cohort Avg</span>
                          <span className="font-semibold">
                            {Number(row['Cohort Avg']).toFixed(2)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              }}
            />
            {SERIES_CONFIG.map((item) =>
              hiddenSeries[item.key] ? null : (
                <Line
                  key={item.key}
                  type="monotone"
                  dataKey={item.key}
                  stroke={item.color}
                  strokeWidth={2.25}
                  dot={{ r: 3.5, strokeWidth: 1.5, fill: '#FFFFFF', stroke: item.color }}
                  activeDot={{ r: 5.5, fill: item.color }}
                  connectNulls
                />
              )
            )}
            <Line
              type="monotone"
              dataKey="Cohort Avg"
              stroke="#64748B"
              strokeWidth={1.75}
              strokeDasharray="5 4"
              dot={false}
              activeDot={{ r: 4, fill: '#64748B' }}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Year Phase Axis Annotations */}
      <div className="grid grid-cols-4 gap-2 text-center text-[11px] text-[#667085] pt-1 border-t border-[#EAECF0]">
        <div>1st Year (S1 Odd · S2 Even)</div>
        <div>2nd Year (S3 Odd · S4 Even)</div>
        <div>3rd Year (S5 Odd · S6 Even)</div>
        <div>4th Year (S7 Odd · S8 Even)</div>
      </div>
    </section>
  );
};
