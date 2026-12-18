import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { X, Check } from 'lucide-react';
import {
  InterventionRecord,
  InterventionStatus,
  StudentRecord,
  SUBJECT_KEYS,
  SUBJECT_SHORT_LABELS,
} from '../types/student';
import { mean } from '../utils/analytics';

interface StudentDrawerProps {
  student: StudentRecord | null;
  allStudents: StudentRecord[];
  intervention?: InterventionRecord;
  onClose: () => void;
  onSaveIntervention: (studentId: string, record: InterventionRecord) => void;
}

const INTERVENTION_OPTIONS: InterventionStatus[] = [
  'Not Started',
  'Outreach Sent',
  'Lab Mentoring',
  'Advisor Review',
  'Resolved',
];

export const StudentDrawer: React.FC<StudentDrawerProps> = ({
  student,
  allStudents,
  intervention,
  onClose,
  onSaveIntervention,
}) => {
  const [status, setStatus] = useState<InterventionStatus>('Not Started');
  const [notes, setNotes] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (student) {
      setStatus(intervention?.status || 'Not Started');
      setNotes(intervention?.notes || '');
      setSavedNotice(false);
    }
  }, [student, intervention]);

  if (!student) return null;

  const subjectChartData = SUBJECT_KEYS.map((key) => {
    const cohortAvg = Number(mean(allStudents.map((s) => s[key])).toFixed(1));
    return {
      subject: SUBJECT_SHORT_LABELS[key],
      student: student[key],
      cohort: cohortAvg,
    };
  });

  const riskFactors: string[] = [];
  if (student.average_score < 56) riskFactors.push(`Average score (${student.average_score}%) below 56% threshold`);
  if (student.attendance_pct < 75) riskFactors.push(`Low lecture/lab attendance (${student.attendance_pct}%)`);
  if (student.study_hours_weekly < 11) riskFactors.push(`Weekly study time (${student.study_hours_weekly}h) below cohort norm`);
  if (student.failed_subjects > 0) riskFactors.push(`${student.failed_subjects} engineering course(s) scored below 50%`);
  if (!student.internet_access) riskFactors.push('No home internet access reported');
  if (student.sleep_hours < 6) riskFactors.push(`Short average sleep duration (${student.sleep_hours}h/day)`);

  const handleSave = () => {
    onSaveIntervention(student.student_id, {
      status,
      notes: notes.trim(),
      updated_at: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#111827]/25 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative w-full max-w-lg bg-white border-l border-[#E4E7EC] h-full overflow-y-auto shadow-xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#EAECF0] flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
          <div>
            <div className="text-xs font-mono text-[#667085]">{student.student_id}</div>
            <h2 className="text-lg font-semibold text-[#111827] mt-0.5">{student.name}</h2>
            <p className="text-xs text-[#667085] mt-0.5">
              {student.department} · {student.year} · {student.semester} ({student.semester_type})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#667085] hover:text-[#111827] hover:bg-[#F2F4F7] cursor-pointer"
            aria-label="Close student profile"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {/* Core Profile Metrics */}
          <div className="grid grid-cols-3 gap-4 border-b border-[#EAECF0] pb-5">
            <div>
              <div className="text-[11px] font-medium text-[#667085]">Avg Score</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-[#111827] mt-1">
                {student.average_score}%
              </div>
              <div className="text-xs text-[#667085]">Grade {student.grade}</div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#667085]">Attendance</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-[#111827] mt-1">
                {student.attendance_pct}%
              </div>
              <div className="text-xs text-[#667085]">{student.study_hours_weekly}h study / wk</div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#667085]">Risk Index</div>
              <div
                className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${
                  student.risk_level === 'At Risk'
                    ? 'text-[#DC2626]'
                    : student.risk_level === 'Watchlist'
                      ? 'text-[#D97706]'
                      : 'text-[#0F766E]'
                }`}
              >
                {student.risk_score}
              </div>
              <div className="text-xs font-medium text-[#475467]">{student.risk_level}</div>
            </div>
          </div>

          {/* Subject Scores vs Cohort Mean */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-[#111827]">
                Course Marks vs. Cohort Average
              </h3>
              <div className="flex items-center gap-3 text-[11px] text-[#667085]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-sm bg-[#0F766E]" />
                  Student
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-sm bg-[#CBD5E1]" />
                  Cohort Avg
                </span>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={subjectChartData} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" vertical={false} />
                <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#475467' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#667085' }} />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '6px',
                    border: '1px solid #D0D5DD',
                  }}
                />
                <ReferenceLine y={50} stroke="#DC2626" strokeDasharray="3 3" strokeOpacity={0.55} />
                <Bar dataKey="cohort" fill="#CBD5E1" radius={[3, 3, 0, 0]} barSize={16} />
                <Bar dataKey="student" fill="#0F766E" radius={[3, 3, 0, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Background Attributes */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-b border-[#EAECF0] py-4 text-xs">
            <div className="flex justify-between">
              <span className="text-[#667085]">Semester</span>
              <span className="font-medium text-[#111827]">
                {student.semester} ({student.semester_type})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#667085]">Lab Mentoring</span>
              <span className="font-medium text-[#111827]">{student.tutoring ? 'Yes' : 'No'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#667085]">Internet Access</span>
              <span className="font-medium text-[#111827]">
                {student.internet_access ? 'Yes' : 'No'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#667085]">Avg Sleep</span>
              <span className="font-medium font-mono tabular-nums text-[#111827]">
                {student.sleep_hours}h / day
              </span>
            </div>
          </div>

          {/* Identified Risk Factors */}
          <div>
            <h3 className="text-xs font-semibold text-[#111827] mb-2">Risk Factor Assessment</h3>
            {riskFactors.length === 0 ? (
              <p className="text-xs text-[#475467]">
                No critical academic or attendance risk signals triggered for this student.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs text-[#475467] list-disc pl-4">
                {riskFactors.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Intervention Tracking Form */}
          <div className="border-t border-[#EAECF0] pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#111827]">Faculty Advisor Log</h3>
              {intervention?.updated_at && (
                <span className="text-[11px] text-[#667085]">
                  Updated {intervention.updated_at}
                </span>
              )}
            </div>
            <div>
              <label htmlFor="intervention-status" className="block text-[11px] font-medium text-[#667085] mb-1">
                Action Status
              </label>
              <select
                id="intervention-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as InterventionStatus)}
                className="w-full text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-3 py-2 text-[#111827] cursor-pointer"
              >
                {INTERVENTION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="intervention-notes" className="block text-[11px] font-medium text-[#667085] mb-1">
                Notes & Lab Follow-up Plan
              </label>
              <textarea
                id="intervention-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Record advisor outreach, lab mentoring schedule, or exam prep notes..."
                className="w-full text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-md px-3 py-2 text-[#111827] placeholder:text-[#98A2B3] focus:bg-white focus:border-[#0F766E] resize-none"
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors cursor-pointer"
              >
                Save Update
              </button>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E]">
                  <Check className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
