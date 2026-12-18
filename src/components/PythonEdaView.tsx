import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Copy, Download } from 'lucide-react';
import { StudentRecord } from '../types/student';
import {
  computeCorrelationMatrix,
  computeDescriptiveStats,
  downloadTextFile,
  generatePythonScript,
} from '../utils/analytics';

interface PythonEdaViewProps {
  students: StudentRecord[];
}

const HIST_METRICS: { key: keyof StudentRecord; label: string; step: number; unit: string }[] = [
  { key: 'average_score', label: 'Average Score (%)', step: 5, unit: '%' },
  { key: 'attendance_pct', label: 'Attendance Rate (%)', step: 5, unit: '%' },
  { key: 'study_hours_weekly', label: 'Weekly Study Hours', step: 3, unit: 'h' },
  { key: 'signals_systems', label: 'Signals & Systems', step: 10, unit: '%' },
  { key: 'electromagnetics', label: 'Electromagnetics & RF', step: 10, unit: '%' },
  { key: 'embedded_dsp', label: 'Embedded & DSP', step: 10, unit: '%' },
  { key: 'sleep_hours', label: 'Sleep Hours / Day', step: 0.5, unit: 'h' },
];

function getHeatmapCellStyle(val: number): React.CSSProperties {
  // Diverging slate-crimson (-1) -> neutral white (0) -> deep teal (+1)
  if (val >= 0) {
    const intensity = Math.min(1, val);
    const alpha = (0.06 + intensity * 0.78).toFixed(2);
    return {
      backgroundColor: `rgba(15, 118, 110, ${alpha})`,
      color: intensity > 0.55 ? '#FFFFFF' : '#111827',
    };
  }
  const intensity = Math.min(1, Math.abs(val));
  const alpha = (0.06 + intensity * 0.75).toFixed(2);
  return {
    backgroundColor: `rgba(220, 38, 38, ${alpha})`,
    color: intensity > 0.55 ? '#FFFFFF' : '#111827',
  };
}

export const PythonEdaView: React.FC<PythonEdaViewProps> = ({ students }) => {
  const [histMetric, setHistMetric] = useState<keyof StudentRecord>('average_score');
  const [copied, setCopied] = useState(false);

  const stats = useMemo(() => computeDescriptiveStats(students), [students]);
  const corrMatrix = useMemo(() => computeCorrelationMatrix(students), [students]);
  const pythonCode = useMemo(() => generatePythonScript(students.length), [students.length]);

  const activeHistConfig =
    HIST_METRICS.find((m) => m.key === histMetric) ?? HIST_METRICS[0];

  const histogramData = useMemo(() => {
    const vals = students.map((s) => Number(s[histMetric]));
    if (!vals.length) return [];
    const step = activeHistConfig.step;
    const min = Math.floor(Math.min(...vals) / step) * step;
    const max = Math.ceil(Math.max(...vals) / step) * step;
    const bins: { label: string; count: number }[] = [];
    for (let edge = min; edge < max; edge += step) {
      const upper = Number((edge + step).toFixed(1));
      const count = vals.filter((v) =>
        upper >= max ? v >= edge && v <= upper : v >= edge && v < upper
      ).length;
      bins.push({
        label: `${Number(edge.toFixed(1))}–${upper}`,
        count,
      });
    }
    return bins;
  }, [students, histMetric, activeHistConfig]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(pythonCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Pandas df.describe() Output */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EAECF0] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#111827]">
              Descriptive Statistics & Outlier Audit
            </h2>
            <p className="text-xs text-[#667085] mt-0.5 tabular-nums">
              Equivalent to df.describe() with 1.5× IQR outlier detection across {students.length} records · 0 missing values
            </p>
          </div>
          <span className="text-xs font-mono text-[#475467]">
            Pandas · NumPy
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F9FAFB] border-b border-[#EAECF0] text-[11px] font-semibold text-[#475467]">
                <th className="py-2.5 px-4 whitespace-nowrap">Feature</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Count</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Mean</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Std Dev</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Min</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Q25</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Median</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Q75</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Max</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">IQR Outliers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAECF0] text-xs font-mono tabular-nums">
              {stats.map((row) => (
                <tr key={row.column} className="hover:bg-[#F9FAFB]">
                  <td className="py-2.5 px-4 font-sans font-medium text-[#111827] whitespace-nowrap">
                    {row.label}
                  </td>
                  <td className="py-2.5 px-3 text-right text-[#475467]">{row.count}</td>
                  <td className="py-2.5 px-3 text-right font-semibold text-[#111827]">
                    {row.mean.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-[#475467]">{row.std.toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-right text-[#475467]">{row.min}</td>
                  <td className="py-2.5 px-3 text-right text-[#475467]">{row.q25}</td>
                  <td className="py-2.5 px-3 text-right text-[#111827]">{row.median}</td>
                  <td className="py-2.5 px-3 text-right text-[#475467]">{row.q75}</td>
                  <td className="py-2.5 px-3 text-right text-[#475467]">{row.max}</td>
                  <td
                    className={`py-2.5 px-4 text-right ${
                      row.outliers > 0 ? 'text-[#B45309] font-medium' : 'text-[#667085]'
                    }`}
                  >
                    {row.outliers}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Seaborn Correlation Heatmap & Distribution Histogram */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7 bg-white border border-[#E4E7EC] rounded-lg p-5 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#111827]">
                Pearson Correlation Matrix
              </h2>
              <p className="text-xs text-[#667085] mt-0.5">
                Live pairwise correlation coefficients (Seaborn heatmap equivalent)
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#667085]">
              <span>-1.0</span>
              <div
                className="w-24 h-2.5 rounded-sm"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(220,38,38,0.8) 0%, rgba(249,250,251,1) 50%, rgba(15,118,110,0.85) 100%)',
                }}
              />
              <span>+1.0</span>
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full border-separate border-spacing-1 text-[11px]">
              <thead>
                <tr>
                  <th className="p-1" />
                  {corrMatrix.labels.map((label) => (
                    <th
                      key={label}
                      className="p-1 text-center font-medium text-[#475467] whitespace-nowrap"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {corrMatrix.labels.map((rowLabel, i) => (
                  <tr key={rowLabel}>
                    <td className="pr-2 py-1 text-right font-medium text-[#475467] whitespace-nowrap">
                      {rowLabel}
                    </td>
                    {corrMatrix.values[i].map((val, j) => (
                      <td
                        key={`${i}-${j}`}
                        style={getHeatmapCellStyle(val)}
                        title={`${rowLabel} vs ${corrMatrix.labels[j]}: r = ${val.toFixed(3)}`}
                        className="rounded px-1.5 py-2 text-center font-mono tabular-nums font-medium min-w-[44px]"
                      >
                        {val.toFixed(2)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 bg-white border border-[#E4E7EC] rounded-lg p-5 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#111827]">Feature Distribution</h2>
              <p className="text-xs text-[#667085] mt-0.5">
                Frequency histogram (Matplotlib / Seaborn histplot)
              </p>
            </div>
            <select
              aria-label="Select histogram feature"
              value={String(histMetric)}
              onChange={(e) => setHistMetric(e.target.value as keyof StudentRecord)}
              className="text-xs font-medium text-[#111827] bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-2.5 py-1.5 cursor-pointer"
            >
              {HIST_METRICS.map((m) => (
                <option key={String(m.key)} value={String(m.key)}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-h-[290px]">
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={histogramData} margin={{ top: 8, right: 12, bottom: 20, left: -16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#475467' }}
                  angle={-25}
                  textAnchor="end"
                  height={48}
                />
                <YAxis tick={{ fontSize: 11, fill: '#667085' }} allowDecimals={false} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-white border border-[#D0D5DD] rounded-md px-3 py-2 shadow-sm text-xs">
                        <div className="font-semibold text-[#111827]">
                          Range: {d.label} {activeHistConfig.unit}
                        </div>
                        <div className="mt-0.5 font-mono tabular-nums text-[#344054]">
                          {d.count} students
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="count" fill="#0F766E" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Complete Python Script Panel */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-[#EAECF0] bg-[#F9FAFB] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold text-[#111827]">
              act_student_performance_eda.py
            </h2>
            <p className="text-[11px] text-[#667085]">
              Reproducible Python cleaning, feature engineering, EDA, and Seaborn script for ACT (1st–4th Year)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-md cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#0F766E]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Code'}
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile('act_student_performance_eda.py', pythonCode, 'text/x-python')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download .py
            </button>
          </div>
        </div>
        <pre className="p-5 overflow-x-auto text-xs leading-relaxed font-mono text-[#1E293B] bg-[#FCFCFD] max-h-[420px]">
          {pythonCode}
        </pre>
      </div>
    </div>
  );
};
