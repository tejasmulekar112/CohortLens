import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload, Plus } from 'lucide-react';
import {
  AcademicYear,
  DEPARTMENT_NAME,
  Gender,
  SemesterType,
  StudentRecord,
  YEAR_OPTIONS,
} from '../types/student';
import { computeDerivedFields } from '../data/studentDataset';
import {
  downloadTextFile,
  exportToCsv,
  generatePythonScript,
  generateSqlDump,
  parseCsvToStudents,
} from '../utils/analytics';

interface DataHubViewProps {
  students: StudentRecord[];
  isCustomDataset: boolean;
  onImportStudents: (students: StudentRecord[], sourceLabel: string) => void;
  onAddStudent: (student: StudentRecord) => void;
  onResetDataset: () => void;
}

export const DataHubView: React.FC<DataHubViewProps> = ({
  students,
  isCustomDataset,
  onImportStudents,
  onAddStudent,
  onResetDataset,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadStatus, setUploadStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [name, setName] = useState('');
  const [year, setYear] = useState<AcademicYear>('2nd Year');
  const [semesterType, setSemesterType] = useState<SemesterType>('Odd');
  const [gender, setGender] = useState<Gender>('Female');
  const [studyHours, setStudyHours] = useState('16');
  const [attendance, setAttendance] = useState('86');
  const [sleepHours, setSleepHours] = useState('6.8');
  const [tutoring, setTutoring] = useState(false);
  const [internet, setInternet] = useState(true);
  const [signals, setSignals] = useState('74');
  const [dcomm, setDcomm] = useState('76');
  const [emRf, setEmRf] = useState('68');
  const [wireless, setWireless] = useState('79');
  const [dsp, setDsp] = useState('72');
  const [formMsg, setFormMsg] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    try {
      const text = await file.text();
      const { students: parsed, errors } = parseCsvToStudents(text);
      if (errors.length > 0 || parsed.length === 0) {
        setUploadStatus({
          type: 'error',
          message: errors[0] || 'Could not parse any valid student rows.',
        });
        return;
      }
      onImportStudents(parsed, file.name);
      setUploadStatus({
        type: 'success',
        message: `Loaded ${parsed.length} engineering student records from ${file.name}. All dashboards, SQL tables, and EDA metrics have updated.`,
      });
    } catch {
      setUploadStatus({
        type: 'error',
        message: 'Failed to read the selected file. Please upload a UTF-8 CSV file.',
      });
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setFormMsg('Please enter a student name.');
      return;
    }

    const clampNum = (v: string, min: number, max: number, fb: number) => {
      const n = parseFloat(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
    };

    const nextNum = 1001 + students.length;
    const record = computeDerivedFields({
      student_id: `ACT-${nextNum}`,
      name: cleanName,
      gender,
      department: DEPARTMENT_NAME,
      year,
      semester_type: semesterType,
      study_hours_weekly: Number(clampNum(studyHours, 0, 50, 16).toFixed(1)),
      attendance_pct: Number(clampNum(attendance, 0, 100, 85).toFixed(1)),
      internet_access: internet,
      tutoring,
      sleep_hours: Number(clampNum(sleepHours, 3, 12, 6.8).toFixed(1)),
      signals_systems: Math.round(clampNum(signals, 0, 100, 70)),
      digital_comm: Math.round(clampNum(dcomm, 0, 100, 70)),
      electromagnetics: Math.round(clampNum(emRf, 0, 100, 68)),
      wireless_networks: Math.round(clampNum(wireless, 0, 100, 72)),
      embedded_dsp: Math.round(clampNum(dsp, 0, 100, 70)),
    });

    onAddStudent(record);
    setName('');
    setFormMsg(
      `Added ${record.name} (${record.student_id}, ${record.year} · ${record.semester}) — ${record.risk_level}.`
    );
    setTimeout(() => setFormMsg(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Export Artifacts Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E4E7EC] rounded-lg p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#111827]">Cleaned ACT Dataset (CSV)</h2>
            <p className="text-xs text-[#667085] mt-1">
              Export all {students.length} engineering records (1st–4th Year · Odd & Even Semesters) with risk index.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                'act_student_performance_cleaned.csv',
                exportToCsv(students),
                'text/csv;charset=utf-8'
              )
            }
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV
          </button>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-lg p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#111827]">SQL Schema & Seed Script</h2>
            <p className="text-xs text-[#667085] mt-1">
              PostgreSQL/SQLite-compatible CREATE TABLE definition, INSERT statements, and sample ACT queries.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadTextFile('act_student_performance.sql', generateSqlDump(students), 'text/sql;charset=utf-8')
            }
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-md transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download .sql
          </button>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-lg p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#111827]">Python EDA Pipeline</h2>
            <p className="text-xs text-[#667085] mt-1">
              Complete Pandas, NumPy, Matplotlib, and Seaborn script tailored for ACT engineering subjects.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                'act_student_performance_eda.py',
                generatePythonScript(students.length),
                'text/x-python'
              )
            }
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-md transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download .py
          </button>
        </div>
      </div>

      {/* CSV Upload Section */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#111827]">Import Custom Engineering CSV</h2>
            <p className="text-xs text-[#667085] mt-1 max-w-2xl">
              Upload any CSV containing ACT student marks and attendance. Recognized headers include{' '}
              <span className="font-mono text-[#344054]">
                student_id, name, year, semester_type, study_hours_weekly, attendance_pct, signals_systems, digital_comm, electromagnetics, wireless_networks, embedded_dsp
              </span>
              .
            </p>
          </div>
          {isCustomDataset && (
            <button
              type="button"
              onClick={() => {
                onResetDataset();
                setUploadStatus({
                  type: 'success',
                  message: 'Restored default 320-student ACT engineering cohort (1st–4th Year).',
                });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#344054] bg-[#F9FAFB] border border-[#D0D5DD] hover:bg-[#F2F4F7] rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset to Default 320 Cohort
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] hover:bg-[#CCFBF1] rounded-md transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Choose CSV File
          </button>
          <span className="text-xs text-[#667085] tabular-nums">
            Active cohort: {students.length} records {isCustomDataset ? '(custom)' : '(default)'}
          </span>
        </div>

        {uploadStatus && (
          <div
            className={`mt-4 px-3.5 py-2.5 rounded-md text-xs ${
              uploadStatus.type === 'success'
                ? 'bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]'
                : 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
            }`}
          >
            {uploadStatus.message}
          </div>
        )}
      </div>

      {/* Add Individual Student Form */}
      <form
        onSubmit={handleAddSubmit}
        className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4"
      >
        <div>
          <h2 className="text-sm font-semibold text-[#111827]">Add Engineering Student Record</h2>
          <p className="text-xs text-[#667085] mt-0.5">
            Append a {DEPARTMENT_NAME} student (1st–4th Year · Odd/Even Semester) to update all views immediately.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="add-name" className="block text-[11px] font-medium text-[#475467] mb-1">
              Full Name
            </label>
            <input
              id="add-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Tejas Mulekar"
              className="w-full text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-3 py-2 text-[#111827] focus:bg-white focus:border-[#0F766E]"
            />
          </div>
          <div>
            <label htmlFor="add-year" className="block text-[11px] font-medium text-[#475467] mb-1">
              Academic Year
            </label>
            <select
              id="add-year"
              value={year}
              onChange={(e) => setYear(e.target.value as AcademicYear)}
              className="w-full text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-3 py-2 text-[#111827]"
            >
              {YEAR_OPTIONS.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="add-sem" className="block text-[11px] font-medium text-[#475467] mb-1">
              Semester Type
            </label>
            <select
              id="add-sem"
              value={semesterType}
              onChange={(e) => setSemesterType(e.target.value as SemesterType)}
              className="w-full text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-3 py-2 text-[#111827]"
            >
              <option value="Odd">Odd Semester</option>
              <option value="Even">Even Semester</option>
            </select>
          </div>
          <div>
            <label htmlFor="add-gender" className="block text-[11px] font-medium text-[#475467] mb-1">
              Gender
            </label>
            <select
              id="add-gender"
              value={gender}
              onChange={(e) => setGender(e.target.value as Gender)}
              className="w-full text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-3 py-2 text-[#111827]"
            >
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Non-binary">Non-binary</option>
            </select>
          </div>
          <div>
            <label htmlFor="add-study" className="block text-[11px] font-medium text-[#475467] mb-1">
              Study & Lab Hrs / wk
            </label>
            <input
              id="add-study"
              type="number"
              step="0.5"
              min="0"
              max="50"
              value={studyHours}
              onChange={(e) => setStudyHours(e.target.value)}
              className="w-full text-xs font-mono tabular-nums bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-3 py-2 text-[#111827]"
            />
          </div>
          <div>
            <label htmlFor="add-att" className="block text-[11px] font-medium text-[#475467] mb-1">
              Attendance (%)
            </label>
            <input
              id="add-att"
              type="number"
              step="0.5"
              min="0"
              max="100"
              value={attendance}
              onChange={(e) => setAttendance(e.target.value)}
              className="w-full text-xs font-mono tabular-nums bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-3 py-2 text-[#111827]"
            />
          </div>
          <div>
            <label htmlFor="add-sleep" className="block text-[11px] font-medium text-[#475467] mb-1">
              Sleep Hours / day
            </label>
            <input
              id="add-sleep"
              type="number"
              step="0.5"
              min="3"
              max="12"
              value={sleepHours}
              onChange={(e) => setSleepHours(e.target.value)}
              className="w-full text-xs font-mono tabular-nums bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-3 py-2 text-[#111827]"
            />
          </div>
        </div>

        <div className="flex items-center gap-5 text-xs text-[#344054]">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={tutoring}
              onChange={(e) => setTutoring(e.target.checked)}
              className="accent-[#0F766E]"
            />
            Lab Mentoring
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={internet}
              onChange={(e) => setInternet(e.target.checked)}
              className="accent-[#0F766E]"
            />
            Internet Access
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
          {[
            { id: 'add-sig', label: 'Signals & Sys', val: signals, set: setSignals },
            { id: 'add-dcomm', label: 'Digital Comm', val: dcomm, set: setDcomm },
            { id: 'add-em', label: 'EM & RF', val: emRf, set: setEmRf },
            { id: 'add-wire', label: 'Wireless & 5G', val: wireless, set: setWireless },
            { id: 'add-dsp', label: 'Embedded DSP', val: dsp, set: setDsp },
          ].map((s) => (
            <div key={s.id}>
              <label htmlFor={s.id} className="block text-[11px] font-medium text-[#475467] mb-1">
                {s.label} (0–100)
              </label>
              <input
                id={s.id}
                type="number"
                min="0"
                max="100"
                value={s.val}
                onChange={(e) => s.set(e.target.value)}
                className="w-full text-xs font-mono tabular-nums bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-3 py-2 text-[#111827]"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Student
          </button>
          {formMsg && <span className="text-xs font-medium text-[#0F766E]">{formMsg}</span>}
        </div>
      </form>
    </div>
  );
};
