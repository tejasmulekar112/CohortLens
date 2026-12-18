import React, { useEffect, useState } from 'react';
import { Bookmark, Download, Play, Trash2 } from 'lucide-react';
import { SavedQuery, StudentRecord } from '../types/student';
import { executeSqlQuery, PRESET_SQL_QUERIES, SqlResult } from '../utils/sqlEngine';
import { downloadTextFile } from '../utils/analytics';

interface SqlStudioViewProps {
  students: StudentRecord[];
  customQueries: SavedQuery[];
  onSaveQuery: (query: SavedQuery) => void;
  onDeleteQuery: (id: string) => void;
}

const SCHEMA_TABLES = [
  {
    name: 'students',
    desc: 'One row per ACT engineering student record (1st–4th Year · Odd & Even Semesters).',
    columns: [
      'student_id (TEXT)',
      'name (TEXT)',
      'department (TEXT)',
      'year (TEXT)',
      'semester_type (TEXT)',
      'semester (TEXT)',
      'gender (TEXT)',
      'study_hours_weekly (REAL)',
      'attendance_pct (REAL)',
      'sleep_hours (REAL)',
      'internet_access (BOOL)',
      'tutoring (BOOL)',
      'signals_systems (INT)',
      'digital_comm (INT)',
      'electromagnetics (INT)',
      'wireless_networks (INT)',
      'embedded_dsp (INT)',
      'average_score (REAL)',
      'grade (TEXT)',
      'failed_subjects (INT)',
      'risk_level (TEXT)',
      'risk_score (INT)',
    ],
  },
  {
    name: 'subject_scores',
    desc: 'Unpivoted relational view (5 rows per student) for cross-course aggregation.',
    columns: [
      'student_id (TEXT)',
      'name (TEXT)',
      'department (TEXT)',
      'year (TEXT)',
      'semester_type (TEXT)',
      'semester (TEXT)',
      'subject (TEXT)',
      'score (INT)',
      'passed (BOOL)',
      'attendance_pct (REAL)',
      'study_hours_weekly (REAL)',
      'risk_level (TEXT)',
    ],
  },
];

export const SqlStudioView: React.FC<SqlStudioViewProps> = ({
  students,
  customQueries,
  onSaveQuery,
  onDeleteQuery,
}) => {
  const [selectedId, setSelectedId] = useState<string>(PRESET_SQL_QUERIES[0].id);
  const [sqlText, setSqlText] = useState<string>(PRESET_SQL_QUERIES[0].sql);
  const [result, setResult] = useState<SqlResult | null>(null);
  const [saveName, setSaveName] = useState('');
  const [showSaveForm, setShowSaveForm] = useState(false);

  const runQuery = (text = sqlText) => {
    setResult(executeSqlQuery(text, students));
  };

  useEffect(() => {
    setResult(executeSqlQuery(sqlText, students));
    // Re-execute automatically when dataset changes (e.g. CSV upload)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students]);

  const handleLoadQuery = (q: SavedQuery) => {
    setSelectedId(q.id);
    setSqlText(q.sql);
    setResult(executeSqlQuery(q.sql, students));
  };

  const handleSaveCustom = () => {
    const trimmed = saveName.trim();
    if (!trimmed) return;
    const newQ: SavedQuery = {
      id: `custom-${Date.now()}`,
      name: trimmed,
      description: 'Saved custom query',
      sql: sqlText,
    };
    onSaveQuery(newQ);
    setSelectedId(newQ.id);
    setSaveName('');
    setShowSaveForm(false);
  };

  const handleExportResults = () => {
    if (!result || result.error || result.rows.length === 0) return;
    const header = result.columns.join(',');
    const lines = result.rows.map((r) =>
      result.columns
        .map((c) => {
          const val = r[c];
          const str = val === null || val === undefined ? '' : String(val);
          return str.includes(',') || str.includes('"')
            ? `"${str.replace(/"/g, '""')}"`
            : str;
        })
        .join(',')
    );
    downloadTextFile('sql_query_results.csv', [header, ...lines].join('\n'), 'text/csv;charset=utf-8');
  };

  const allQueries = [...PRESET_SQL_QUERIES, ...customQueries];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left rail: Saved Queries & Schema */}
      <div className="lg:col-span-4 space-y-4">
        <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EAECF0]">
            <h2 className="text-xs font-semibold text-[#111827]">Saved Analytical Queries</h2>
            <p className="text-[11px] text-[#667085] mt-0.5">
              Select a query to load and execute against the active cohort
            </p>
          </div>
          <div className="divide-y divide-[#EAECF0]">
            {allQueries.map((q) => (
              <div
                key={q.id}
                className={`px-4 py-2.5 flex items-start justify-between gap-2 transition-colors ${
                  selectedId === q.id ? 'bg-[#F0FDFA]' : 'hover:bg-[#F9FAFB]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleLoadQuery(q)}
                  className="text-left flex-1 cursor-pointer"
                >
                  <div
                    className={`text-xs font-medium ${
                      selectedId === q.id ? 'text-[#0F766E]' : 'text-[#111827]'
                    }`}
                  >
                    {q.name}
                  </div>
                  <div className="text-[11px] text-[#667085] mt-0.5 line-clamp-2">
                    {q.description}
                  </div>
                </button>
                {!q.isPreset && (
                  <button
                    type="button"
                    onClick={() => onDeleteQuery(q.id)}
                    className="p-1 text-[#98A2B3] hover:text-[#DC2626] cursor-pointer"
                    aria-label={`Delete ${q.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-lg p-4 space-y-4">
          <h2 className="text-xs font-semibold text-[#111827]">Schema Reference</h2>
          {SCHEMA_TABLES.map((t) => (
            <div key={t.name} className="space-y-1.5">
              <div className="text-xs font-mono font-semibold text-[#0F766E]">{t.name}</div>
              <p className="text-[11px] text-[#667085]">{t.desc}</p>
              <div className="flex flex-wrap gap-x-2 gap-y-1 text-[11px] font-mono text-[#475467] pt-1">
                {t.columns.map((col, idx) => (
                  <span key={col}>
                    {col}
                    {idx < t.columns.length - 1 ? <span className="text-[#CBD5E1] ml-1">·</span> : null}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right pane: Editor & Results */}
      <div className="lg:col-span-8 space-y-4">
        <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#EAECF0] flex flex-wrap items-center justify-between gap-2 bg-[#F9FAFB]">
            <span className="text-xs font-medium text-[#344054]">SQL Editor</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSaveForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Bookmark className="w-3.5 h-3.5" />
                Save Query
              </button>
              <button
                type="button"
                onClick={() => runQuery(sqlText)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Run Query
              </button>
            </div>
          </div>

          {showSaveForm && (
            <div className="px-4 py-2.5 border-b border-[#EAECF0] bg-[#F0FDFA] flex items-center gap-2">
              <input
                type="text"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="Query name (e.g. Science Honors Students)"
                className="flex-1 text-xs bg-white border border-[#D0D5DD] rounded-md px-2.5 py-1.5 text-[#111827]"
              />
              <button
                type="button"
                onClick={handleSaveCustom}
                className="px-3 py-1.5 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md cursor-pointer"
              >
                Save
              </button>
            </div>
          )}

          <textarea
            value={sqlText}
            onChange={(e) => setSqlText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                runQuery(sqlText);
              }
            }}
            spellCheck={false}
            rows={10}
            aria-label="SQL query editor"
            className="w-full p-4 font-mono text-xs leading-relaxed text-[#111827] bg-[#FCFCFD] focus:outline-none resize-y"
          />
          <div className="px-4 py-2 border-t border-[#EAECF0] text-[11px] text-[#667085] flex items-center justify-between">
            <span>Supports SELECT, WHERE, AND/OR, LIKE, IN, BETWEEN, GROUP BY, HAVING, ORDER BY, LIMIT</span>
            <span className="hidden sm:inline">Ctrl/Cmd + Enter to run</span>
          </div>
        </div>

        {/* Results Table */}
        <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EAECF0] flex items-center justify-between gap-2">
            <div className="text-xs text-[#475467] tabular-nums">
              {result?.error ? (
                <span className="text-[#DC2626] font-medium">Query error</span>
              ) : (
                <>
                  <strong className="font-semibold text-[#111827]">{result?.rowCount ?? 0}</strong> rows returned
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {result?.executionMs ?? 0} ms
                </>
              )}
            </div>
            {result && !result.error && result.rows.length > 0 && (
              <button
                type="button"
                onClick={handleExportResults}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] hover:text-[#115E59] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export Results CSV
              </button>
            )}
          </div>

          {result?.error ? (
            <div className="p-5 text-xs font-mono text-[#B91C1C] bg-[#FEF2F2]">
              {result.error}
            </div>
          ) : result && result.rows.length > 0 ? (
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#F9FAFB] border-b border-[#EAECF0]">
                  <tr className="text-[11px] font-semibold font-mono text-[#475467]">
                    {result.columns.map((col) => (
                      <th key={col} className="py-2.5 px-3.5 whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECF0] text-xs font-mono tabular-nums">
                  {result.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#F9FAFB]">
                      {result.columns.map((col) => {
                        const val = row[col];
                        const isNum = typeof val === 'number';
                        return (
                          <td
                            key={col}
                            className={`py-2 px-3.5 whitespace-nowrap text-[#344054] ${
                              isNum ? 'text-right' : 'text-left'
                            }`}
                          >
                            {val === null || val === undefined
                              ? 'NULL'
                              : typeof val === 'boolean'
                                ? val
                                  ? 'TRUE'
                                  : 'FALSE'
                                : String(val)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-[#667085]">
              Query returned 0 rows.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
