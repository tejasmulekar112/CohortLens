import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DEPARTMENT_NAME,
  StudentRecord,
  SUBJECT_KEYS,
  SUBJECT_LABELS,
  SUBJECT_SHORT_LABELS,
  SubjectKey,
} from '../types/student';
import { mean, median, stdDev } from '../utils/analytics';

interface CoreSubjectMarksChartProps {
  filteredStudents: StudentRecord[];
  allStudents: StudentRecord[];
  contextStudents: StudentRecord[];
  hasActiveFilter: boolean;
}

type ViewMode = 'mean' | 'semester' | 'passRate';

interface SubjectChartRow {
  key: SubjectKey;
  subject: string;
  shortLabel: string;
  average: number;
  median: number;
  stdDev: number;
  cohortAverage: number;
  deltaFromCohort: number;
  oddAvg: number;
  evenAvg: number;
  oddEvenDelta: number;
  passRate: number;
  count: number;
}

export const CoreSubjectMarksChart: React.FC<CoreSubjectMarksChartProps> = ({
  filteredStudents,
  allStudents,
  contextStudents,
  hasActiveFilter,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('mean');

  const data = useMemo<SubjectChartRow[]>(() => {
    return SUBJECT_KEYS.map((key) => {
      const vals = filteredStudents.map((s) => s[key]);
      const allVals = allStudents.map((s) => s[key]);
      const oddVals = contextStudents
        .filter((s) => s.semester_type === 'Odd')
        .map((s) => s[key]);
      const evenVals = contextStudents
        .filter((s) => s.semester_type === 'Even')
        .map((s) => s[key]);

      const avg = Number(mean(vals).toFixed(1));
      const cohortAvg = Number(mean(allVals).toFixed(1));
      const oddAvg = Number(mean(oddVals).toFixed(1));
      const evenAvg = Number(mean(evenVals).toFixed(1));
      const passCount = vals.filter((v) => v >= 50).length;

      return {
        key,
        subject: SUBJECT_LABELS[key],
        shortLabel: SUBJECT_SHORT_LABELS[key],
        average: avg,
        median: Number(median(vals).toFixed(1)),
        stdDev: Number(stdDev(vals).toFixed(1)),
        cohortAverage: cohortAvg,
        deltaFromCohort: Number((avg - cohortAvg).toFixed(1)),
        oddAvg,
        evenAvg,
        oddEvenDelta: Number((evenAvg - oddAvg).toFixed(1)),
        passRate: vals.length ? Number(((passCount / vals.length) * 100).toFixed(1)) : 0,
        count: vals.length,
      };
    });
  }, [filteredStudents, allStudents, contextStudents]);

  const summary = useMemo(() => {
    if (!data.length) return null;
    const sorted = [...data].sort((a, b) =>
      viewMode === 'passRate' ? b.passRate - a.passRate : b.average - a.average
    );
    const highest = sorted[0];
    const lowest = sorted[sorted.length - 1];
    const spread =
      viewMode === 'passRate'
        ? Number((highest.passRate - lowest.passRate).toFixed(1))
        : Number((highest.average - lowest.average).toFixed(1));
    const overallMean = Number(
      mean(data.map((d) => (viewMode === 'passRate' ? d.passRate : d.average))).toFixed(1)
    );
    return { highest, lowest, spread, overallMean };
  }, [data, viewMode]);

  const getPassRateColor = (rate: number) => {
    if (rate >= 80) return '#0F766E';
    if (rate >= 65) return '#D97706';
    return '#DC2626';
  };

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-lg p-5 flex flex-col h-full">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[#111827]">
            Core Subject Average Marks
          </h2>
          <p className="text-xs text-[#667085] mt-0.5">
            {DEPARTMENT_NAME} · 5 core subjects
          </p>
        </div>

        <div
          className="inline-flex items-center gap-0.5 bg-[#F2F4F7] p-0.5 rounded-md shrink-0"
          role="tablist"
          aria-label="Subject chart view mode"
        >
          {(
            [
              { id: 'mean', label: 'Average' },
              { id: 'semester', label: 'Odd vs. Even' },
              { id: 'passRate', label: 'Pass Rate' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={viewMode === tab.id}
              onClick={() => setViewMode(tab.id)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === tab.id
                  ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(16,24,40,0.06)]'
                  : 'text-[#667085] hover:text-[#111827]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inline Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#475467] mb-3">
        {viewMode === 'mean' && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0F766E]" />
              {hasActiveFilter ? 'Active Selection Avg' : 'Average Mark (%)'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#CBD5E1]" />
              {hasActiveFilter ? 'Department Baseline' : 'Median Mark (%)'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 border-t border-dashed border-[#DC2626]" />
              50% Pass Threshold
            </span>
          </>
        )}
        {viewMode === 'semester' && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#94A3B8]" />
              Odd Sem (1, 3, 5, 7)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0F766E]" />
              Even Sem (2, 4, 6, 8)
            </span>
          </>
        )}
        {viewMode === 'passRate' && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0F766E]" />
              ≥ 80% Pass
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706]" />
              65–79% Pass
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#DC2626]" />
              &lt; 65% Pass
            </span>
          </>
        )}
      </div>

      {/* Bar Chart */}
      <div className="flex-1 min-h-[260px]">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} margin={{ top: 20, right: 12, bottom: 4, left: -14 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" vertical={false} />
            <XAxis
              dataKey="shortLabel"
              tick={{ fontSize: 11, fill: '#344054' }}
              tickLine={false}
              axisLine={{ stroke: '#E4E7EC' }}
            />
            <YAxis
              domain={viewMode === 'passRate' ? [0, 100] : [0, 100]}
              tick={{ fontSize: 11, fill: '#667085' }}
              tickFormatter={(v) => `${v}%`}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: '#F9FAFB' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload as SubjectChartRow;
                return (
                  <div className="bg-white border border-[#D0D5DD] rounded-md px-3 py-2.5 shadow-sm text-xs">
                    <div className="font-semibold text-[#111827]">{row.subject}</div>
                    <div className="mt-1.5 space-y-0.5 font-mono tabular-nums text-[#344054]">
                      <div>Average: {row.average.toFixed(1)}%</div>
                      <div>Median: {row.median.toFixed(1)}%</div>
                      <div>Std Dev: ±{row.stdDev.toFixed(1)}</div>
                      <div>Pass Rate: {row.passRate.toFixed(1)}%</div>
                      {hasActiveFilter && (
                        <div
                          className={
                            row.deltaFromCohort >= 0 ? 'text-[#0F766E]' : 'text-[#DC2626]'
                          }
                        >
                          vs. Dept Avg ({row.cohortAverage.toFixed(1)}%):{' '}
                          {row.deltaFromCohort >= 0 ? '+' : ''}
                          {row.deltaFromCohort.toFixed(1)} pts
                        </div>
                      )}
                      {viewMode === 'semester' && (
                        <div className="pt-1 border-t border-[#EAECF0] text-[#475467]">
                          Odd {row.oddAvg.toFixed(1)}% · Even {row.evenAvg.toFixed(1)}% (
                          {row.oddEvenDelta >= 0 ? '+' : ''}
                          {row.oddEvenDelta.toFixed(1)})
                        </div>
                      )}
                    </div>
                  </div>
                );
              }}
            />

            {viewMode !== 'passRate' && (
              <ReferenceLine
                y={50}
                stroke="#DC2626"
                strokeDasharray="4 4"
                strokeOpacity={0.55}
              />
            )}

            {viewMode === 'mean' && (
              <>
                <Bar
                  dataKey="average"
                  name="Average"
                  fill="#0F766E"
                  radius={[4, 4, 0, 0]}
                  barSize={24}
                >
                  <LabelList
                    dataKey="average"
                    position="top"
                    formatter={(v: unknown) => `${Number(v).toFixed(1)}%`}
                    style={{
                      fontSize: 10,
                      fill: '#344054',
                      fontFamily: 'var(--font-mono)',
                    }}
                  />
                </Bar>
                <Bar
                  dataKey={hasActiveFilter ? 'cohortAverage' : 'median'}
                  name={hasActiveFilter ? 'Dept Baseline' : 'Median'}
                  fill="#CBD5E1"
                  radius={[4, 4, 0, 0]}
                  barSize={18}
                />
              </>
            )}

            {viewMode === 'semester' && (
              <>
                <Bar
                  dataKey="oddAvg"
                  name="Odd Semester"
                  fill="#94A3B8"
                  radius={[4, 4, 0, 0]}
                  barSize={20}
                >
                  <LabelList
                    dataKey="oddAvg"
                    position="top"
                    formatter={(v: unknown) => `${Number(v).toFixed(0)}`}
                    style={{
                      fontSize: 10,
                      fill: '#667085',
                      fontFamily: 'var(--font-mono)',
                    }}
                  />
                </Bar>
                <Bar
                  dataKey="evenAvg"
                  name="Even Semester"
                  fill="#0F766E"
                  radius={[4, 4, 0, 0]}
                  barSize={20}
                >
                  <LabelList
                    dataKey="evenAvg"
                    position="top"
                    formatter={(v: unknown) => `${Number(v).toFixed(0)}`}
                    style={{
                      fontSize: 10,
                      fill: '#0F766E',
                      fontFamily: 'var(--font-mono)',
                    }}
                  />
                </Bar>
              </>
            )}

            {viewMode === 'passRate' && (
              <Bar dataKey="passRate" name="Pass Rate" radius={[4, 4, 0, 0]} barSize={36}>
                {data.map((row) => (
                  <Cell
                    key={row.key}
                    fill={getPassRateColor(row.passRate)}
                    fillOpacity={0.88}
                  />
                ))}
                <LabelList
                  dataKey="passRate"
                  position="top"
                  formatter={(v: unknown) => `${Number(v).toFixed(1)}%`}
                  style={{
                    fontSize: 10,
                    fill: '#344054',
                    fontFamily: 'var(--font-mono)',
                  }}
                />
              </Bar>
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Compact Summary Footer */}
      {summary && (
        <div className="mt-4 pt-3 border-t border-[#EAECF0] grid grid-cols-3 gap-3 text-xs">
          <div>
            <div className="text-[11px] text-[#667085]">Highest Subject</div>
            <div className="mt-0.5 font-medium text-[#111827] truncate">
              {summary.highest.shortLabel}{' '}
              <span className="font-mono tabular-nums text-[#0F766E]">
                {(viewMode === 'passRate'
                  ? summary.highest.passRate
                  : summary.highest.average
                ).toFixed(1)}
                %
              </span>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#667085]">Lowest Subject</div>
            <div className="mt-0.5 font-medium text-[#111827] truncate">
              {summary.lowest.shortLabel}{' '}
              <span className="font-mono tabular-nums text-[#475467]">
                {(viewMode === 'passRate'
                  ? summary.lowest.passRate
                  : summary.lowest.average
                ).toFixed(1)}
                %
              </span>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#667085]">Subject Spread</div>
            <div className="mt-0.5 font-mono tabular-nums font-medium text-[#111827]">
              {summary.spread.toFixed(1)} pts
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
