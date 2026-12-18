export type SemesterType = 'Odd' | 'Even';
export type AcademicYear = '1st Year' | '2nd Year' | '3rd Year' | '4th Year';
export type Semester =
  | 'Sem 1'
  | 'Sem 2'
  | 'Sem 3'
  | 'Sem 4'
  | 'Sem 5'
  | 'Sem 6'
  | 'Sem 7'
  | 'Sem 8';
export type Gender = 'Female' | 'Male' | 'Non-binary';

export type RiskLevel = 'On Track' | 'Watchlist' | 'At Risk';
export type InterventionStatus =
  | 'Not Started'
  | 'Outreach Sent'
  | 'Lab Mentoring'
  | 'Advisor Review'
  | 'Resolved';

export type SubjectKey =
  | 'signals_systems'
  | 'digital_comm'
  | 'electromagnetics'
  | 'wireless_networks'
  | 'embedded_dsp';

export interface StudentRecord {
  student_id: string;
  name: string;
  gender: Gender;
  department: 'Advanced Communication Technology';
  year: AcademicYear;
  semester_type: SemesterType;
  semester: Semester;
  study_hours_weekly: number;
  attendance_pct: number;
  internet_access: boolean;
  tutoring: boolean;
  sleep_hours: number;
  signals_systems: number;
  digital_comm: number;
  electromagnetics: number;
  wireless_networks: number;
  embedded_dsp: number;
  average_score: number;
  grade: string;
  failed_subjects: number;
  risk_level: RiskLevel;
  risk_score: number;
}

export interface InterventionRecord {
  status: InterventionStatus;
  notes: string;
  updated_at: string;
}

export interface FilterState {
  year: string;
  semester_type: string;
  risk_level: string;
  search: string;
}

export interface SavedQuery {
  id: string;
  name: string;
  description: string;
  sql: string;
  isPreset?: boolean;
}

export const DEPARTMENT_NAME = 'Advanced Communication Technology';

export const YEAR_OPTIONS: AcademicYear[] = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
];

export const SEMESTER_TYPE_OPTIONS: SemesterType[] = ['Odd', 'Even'];

export const SEMESTER_OPTIONS: Semester[] = [
  'Sem 1',
  'Sem 2',
  'Sem 3',
  'Sem 4',
  'Sem 5',
  'Sem 6',
  'Sem 7',
  'Sem 8',
];

export const SUBJECT_LABELS: Record<SubjectKey, string> = {
  signals_systems: 'Signals & Systems',
  digital_comm: 'Digital Communication',
  electromagnetics: 'Electromagnetics & RF',
  wireless_networks: 'Wireless & 5G Networks',
  embedded_dsp: 'Embedded & DSP',
};

export const SUBJECT_SHORT_LABELS: Record<SubjectKey, string> = {
  signals_systems: 'Signals',
  digital_comm: 'Dig. Comm',
  electromagnetics: 'EM & RF',
  wireless_networks: 'Wireless',
  embedded_dsp: 'DSP',
};

export const SUBJECT_KEYS: SubjectKey[] = [
  'signals_systems',
  'digital_comm',
  'electromagnetics',
  'wireless_networks',
  'embedded_dsp',
];

export type ActiveTab =
  | 'overview'
  | 'at-risk'
  | 'sql-studio'
  | 'python-eda'
  | 'data-hub';
