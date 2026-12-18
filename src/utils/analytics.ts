import {
  AcademicYear,
  DEPARTMENT_NAME,
  FilterState,
  SemesterType,
  StudentRecord,
  SUBJECT_KEYS,
  SUBJECT_LABELS,
  SUBJECT_SHORT_LABELS,
  SubjectKey,
  YEAR_OPTIONS,
} from '../types/student';
import { computeDerivedFields } from '../data/studentDataset';

export function filterStudents(
  students: StudentRecord[],
  filters: FilterState
): StudentRecord[] {
  const q = filters.search.trim().toLowerCase();
  return students.filter((s) => {
    if (filters.year !== 'All' && s.year !== filters.year) return false;
    if (filters.semester_type !== 'All' && s.semester_type !== filters.semester_type) {
      return false;
    }
    if (filters.risk_level !== 'All' && s.risk_level !== filters.risk_level) {
      return false;
    }
    if (q) {
      const hay = `${s.student_id} ${s.name} ${s.year} ${s.semester} ${s.semester_type}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function mean(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  const variance =
    values.reduce((acc, v) => acc + (v - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (idx - lower);
}

export function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const denom = Math.sqrt(dx * dy);
  return denom === 0 ? 0 : Number((num / denom).toFixed(3));
}

export function linearRegression(xs: number[], ys: number[]): {
  slope: number;
  intercept: number;
  rSquared: number;
} {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return { slope: 0, intercept: 0, rSquared: 0 };
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let denom = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    denom += (xs[i] - mx) ** 2;
  }
  const slope = denom === 0 ? 0 : num / denom;
  const intercept = my - slope * mx;
  const r = pearsonCorrelation(xs, ys);
  return {
    slope: Number(slope.toFixed(3)),
    intercept: Number(intercept.toFixed(2)),
    rSquared: Number((r * r).toFixed(3)),
  };
}

export interface DescriptiveStatRow {
  column: string;
  label: string;
  count: number;
  mean: number;
  std: number;
  min: number;
  q25: number;
  median: number;
  q75: number;
  max: number;
  outliers: number;
}

export function computeDescriptiveStats(students: StudentRecord[]): DescriptiveStatRow[] {
  const cols: { key: keyof StudentRecord; label: string }[] = [
    { key: 'average_score', label: 'Average Score' },
    { key: 'attendance_pct', label: 'Attendance (%)' },
    { key: 'study_hours_weekly', label: 'Study Hours / wk' },
    { key: 'sleep_hours', label: 'Sleep Hours / day' },
    { key: 'signals_systems', label: 'Signals & Systems' },
    { key: 'digital_comm', label: 'Digital Communication' },
    { key: 'electromagnetics', label: 'Electromagnetics & RF' },
    { key: 'wireless_networks', label: 'Wireless & 5G Networks' },
    { key: 'embedded_dsp', label: 'Embedded & DSP' },
  ];

  return cols.map(({ key, label }) => {
    const vals = students.map((s) => Number(s[key]));
    const q25 = percentile(vals, 25);
    const q75 = percentile(vals, 75);
    const iqr = q75 - q25;
    const lowerFence = q25 - 1.5 * iqr;
    const upperFence = q75 + 1.5 * iqr;
    const outliers = vals.filter((v) => v < lowerFence || v > upperFence).length;
    return {
      column: String(key),
      label,
      count: vals.length,
      mean: Number(mean(vals).toFixed(2)),
      std: Number(stdDev(vals).toFixed(2)),
      min: vals.length ? Number(Math.min(...vals).toFixed(1)) : 0,
      q25: Number(q25.toFixed(1)),
      median: Number(median(vals).toFixed(1)),
      q75: Number(q75.toFixed(1)),
      max: vals.length ? Number(Math.max(...vals).toFixed(1)) : 0,
      outliers,
    };
  });
}

export interface CorrelationMatrix {
  labels: string[];
  keys: (keyof StudentRecord)[];
  values: number[][];
}

export function computeCorrelationMatrix(students: StudentRecord[]): CorrelationMatrix {
  const fields: { key: keyof StudentRecord; label: string }[] = [
    { key: 'study_hours_weekly', label: 'Study Hrs' },
    { key: 'attendance_pct', label: 'Attendance' },
    { key: 'sleep_hours', label: 'Sleep Hrs' },
    { key: 'signals_systems', label: 'Signals' },
    { key: 'digital_comm', label: 'Dig. Comm' },
    { key: 'electromagnetics', label: 'EM & RF' },
    { key: 'wireless_networks', label: 'Wireless' },
    { key: 'embedded_dsp', label: 'DSP' },
    { key: 'average_score', label: 'Avg Score' },
  ];

  const series = fields.map((f) => students.map((s) => Number(s[f.key])));
  const values = series.map((rowSeries, i) =>
    series.map((colSeries, j) => (i === j ? 1 : pearsonCorrelation(rowSeries, colSeries)))
  );

  return {
    labels: fields.map((f) => f.label),
    keys: fields.map((f) => f.key),
    values,
  };
}

export function computeSubjectAverages(students: StudentRecord[]) {
  return SUBJECT_KEYS.map((key: SubjectKey) => {
    const vals = students.map((s) => s[key]);
    const passCount = vals.filter((v) => v >= 50).length;
    return {
      subject: SUBJECT_LABELS[key],
      shortLabel: SUBJECT_SHORT_LABELS[key],
      key,
      average: Number(mean(vals).toFixed(1)),
      median: Number(median(vals).toFixed(1)),
      passRate: vals.length ? Number(((passCount / vals.length) * 100).toFixed(1)) : 0,
    };
  });
}

export function computeSupportResourceStats(students: StudentRecord[]) {
  const groups = [
    {
      label: 'Mentoring + Net',
      test: (s: StudentRecord) => s.tutoring && s.internet_access,
    },
    {
      label: 'Mentoring Only',
      test: (s: StudentRecord) => s.tutoring && !s.internet_access,
    },
    {
      label: 'Net Only',
      test: (s: StudentRecord) => !s.tutoring && s.internet_access,
    },
    {
      label: 'Self-Study Only',
      test: (s: StudentRecord) => !s.tutoring && !s.internet_access,
    },
  ];
  return groups.map((g) => {
    const items = students.filter(g.test);
    return {
      label: g.label,
      count: items.length,
      avgScore: Number(mean(items.map((s) => s.average_score)).toFixed(1)),
      avgStudyHours: Number(mean(items.map((s) => s.study_hours_weekly)).toFixed(1)),
      atRiskRate: items.length
        ? Number(
            (
              (items.filter((s) => s.risk_level === 'At Risk').length / items.length) *
              100
            ).toFixed(1)
          )
        : 0,
    };
  });
}

export function computeAttendanceBands(students: StudentRecord[]) {
  const bands = [
    { label: '< 65%', test: (v: number) => v < 65 },
    { label: '65–74%', test: (v: number) => v >= 65 && v < 75 },
    { label: '75–84%', test: (v: number) => v >= 75 && v < 85 },
    { label: '85–92%', test: (v: number) => v >= 85 && v < 93 },
    { label: '93%+', test: (v: number) => v >= 93 },
  ];
  return bands.map((b) => {
    const group = students.filter((s) => b.test(s.attendance_pct));
    return {
      band: b.label,
      students: group.length,
      avgScore: Number(mean(group.map((s) => s.average_score)).toFixed(1)),
      atRiskCount: group.filter((s) => s.risk_level === 'At Risk').length,
    };
  });
}

export function computeGradeDistribution(students: StudentRecord[]) {
  const order = ['A+', 'A', 'B', 'C', 'D', 'F'];
  return order.map((g) => ({
    grade: g,
    count: students.filter((s) => s.grade === g).length,
    pct: students.length
      ? Number(
          ((students.filter((s) => s.grade === g).length / students.length) * 100).toFixed(1)
        )
      : 0,
  }));
}

export function computeYearSemesterTrend(students: StudentRecord[]) {
  return YEAR_OPTIONS.map((year: AcademicYear) => {
    const odd = students.filter((s) => s.year === year && s.semester_type === 'Odd');
    const even = students.filter((s) => s.year === year && s.semester_type === 'Even');
    const oddAvg = Number(mean(odd.map((s) => s.average_score)).toFixed(1));
    const evenAvg = Number(mean(even.map((s) => s.average_score)).toFixed(1));
    return {
      year,
      oddAvg,
      evenAvg,
      delta: Number((evenAvg - oddAvg).toFixed(1)),
    };
  });
}

export function exportToCsv(students: StudentRecord[]): string {
  const headers = [
    'student_id',
    'name',
    'gender',
    'department',
    'year',
    'semester_type',
    'semester',
    'study_hours_weekly',
    'attendance_pct',
    'internet_access',
    'tutoring',
    'sleep_hours',
    'signals_systems',
    'digital_comm',
    'electromagnetics',
    'wireless_networks',
    'embedded_dsp',
    'average_score',
    'grade',
    'failed_subjects',
    'risk_level',
    'risk_score',
  ];
  const escape = (v: unknown) => {
    const str = String(v);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const rows = students.map((s) =>
    headers
      .map((h) => {
        const val = s[h as keyof StudentRecord];
        if (typeof val === 'boolean') return val ? 'Yes' : 'No';
        return escape(val);
      })
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseCsvToStudents(csvText: string): {
  students: StudentRecord[];
  errors: string[];
} {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { students: [], errors: ['CSV must include a header row and at least one data row.'] };
  }

  const splitRow = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const rawHeaders = splitRow(lines[0]).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
  );

  const findIdx = (...candidates: string[]) =>
    rawHeaders.findIndex((h) => candidates.includes(h));

  const idx = {
    id: findIdx('student_id', 'id', 'roll_no'),
    name: findIdx('name', 'student_name', 'full_name'),
    gender: findIdx('gender', 'sex'),
    year: findIdx('year', 'academic_year'),
    semType: findIdx('semester_type', 'semester', 'sem_type'),
    study: findIdx('study_hours_weekly', 'study_hours', 'hours_studied'),
    attendance: findIdx('attendance_pct', 'attendance', 'attendance_rate'),
    internet: findIdx('internet_access', 'internet'),
    tutoring: findIdx('tutoring', 'lab_mentoring', 'test_prep'),
    sleep: findIdx('sleep_hours', 'sleep'),
    sig: findIdx('signals_systems', 'signals', 'mathematics', 'math'),
    dcomm: findIdx('digital_comm', 'digital_communication', 'science'),
    em: findIdx('electromagnetics', 'electromagnetics_rf', 'rf', 'english'),
    wire: findIdx('wireless_networks', 'wireless', '5g', 'history'),
    dsp: findIdx('embedded_dsp', 'dsp', 'embedded', 'computer_science', 'cs'),
  };

  const students: StudentRecord[] = [];
  const errors: string[] = [];

  for (let r = 1; r < lines.length; r++) {
    const cols = splitRow(lines[r]);
    if (cols.length < 3) continue;

    const num = (i: number, fallback: number) => {
      if (i < 0 || !cols[i]) return fallback;
      const v = parseFloat(cols[i].replace('%', ''));
      return Number.isFinite(v) ? v : fallback;
    };

    const str = (i: number, fallback: string) =>
      i >= 0 && cols[i] ? cols[i] : fallback;

    const rawYear = str(idx.year, '2nd Year');
    const year: AcademicYear = /1|first|fresh/i.test(rawYear)
      ? '1st Year'
      : /4|fourth|senior/i.test(rawYear)
        ? '4th Year'
        : /3|third|junior/i.test(rawYear)
          ? '3rd Year'
          : '2nd Year';

    const rawSem = str(idx.semType, 'Odd');
    let semesterType: SemesterType = 'Odd';
    if (/even|2|4|6|8|spring/i.test(rawSem)) semesterType = 'Even';

    const rawGender = str(idx.gender, 'Female');
    const gender = /male/i.test(rawGender) && !/fe/i.test(rawGender)
      ? 'Male'
      : /non/i.test(rawGender)
        ? 'Non-binary'
        : 'Female';

    const internetVal = str(idx.internet, 'Yes');
    const tutoringVal = str(idx.tutoring, 'No');

    const sig = Math.min(100, Math.max(0, Math.round(num(idx.sig, 68))));
    const dcomm = Math.min(100, Math.max(0, Math.round(num(idx.dcomm, sig))));
    const em = Math.min(100, Math.max(0, Math.round(num(idx.em, 65))));
    const wire = Math.min(100, Math.max(0, Math.round(num(idx.wire, dcomm))));
    const dsp = Math.min(100, Math.max(0, Math.round(num(idx.dsp, sig))));

    students.push(
      computeDerivedFields({
        student_id: str(idx.id, `ACT-${1000 + r}`),
        name: str(idx.name, `Student ${r}`),
        gender,
        department: DEPARTMENT_NAME,
        year,
        semester_type: semesterType,
        study_hours_weekly: Number(Math.max(0, Math.min(50, num(idx.study, 16))).toFixed(1)),
        attendance_pct: Number(Math.max(0, Math.min(100, num(idx.attendance, 84))).toFixed(1)),
        internet_access: /yes|true|1/i.test(internetVal),
        tutoring: /yes|true|1|completed/i.test(tutoringVal),
        sleep_hours: Number(Math.max(3, Math.min(12, num(idx.sleep, 6.8))).toFixed(1)),
        signals_systems: sig,
        digital_comm: dcomm,
        electromagnetics: em,
        wireless_networks: wire,
        embedded_dsp: dsp,
      })
    );
  }

  if (students.length === 0) {
    errors.push('No valid student rows could be parsed from this file.');
  }

  return { students, errors };
}

export function generatePythonScript(datasetCount: number): string {
  return `"""
Student Performance Analysis — Advanced Communication Technology (1st–4th Year)
Semesters: Odd (Sem 1, 3, 5, 7) & Even (Sem 2, 4, 6, 8)
Libraries: Pandas, NumPy, Matplotlib, Seaborn
Dataset: act_student_performance.csv (${datasetCount} records)
"""

import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns

# 1. Load engineering cohort dataset & inspect schema
df = pd.read_csv("act_student_performance.csv")
print(f"Loaded {len(df):,} ACT records across {df['year'].nunique()} academic years (Odd & Even semesters)")
print("\\nMissing values per column:")
print(df.isnull().sum())

# 2. Data cleaning & feature engineering
subject_cols = [
    "signals_systems",
    "digital_comm",
    "electromagnetics",
    "wireless_networks",
    "embedded_dsp",
]
for col in subject_cols:
    df[col] = df[col].clip(0, 100).fillna(df[col].median())

df["average_score"] = df[subject_cols].mean(axis=1).round(1)
df["failed_subjects"] = (df[subject_cols] < 50).sum(axis=1)

df["risk_level"] = np.select(
    [
        (df["average_score"] < 56) | (df["attendance_pct"] < 70) | (df["failed_subjects"] >= 2),
        (df["average_score"] < 68) | (df["attendance_pct"] < 80) | (df["failed_subjects"] == 1),
    ],
    ["At Risk", "Watchlist"],
    default="On Track",
)

# 3. Year & Odd/Even Semester progression
print("\\nPerformance by Year and Semester Type:")
print(
    df.groupby(["year", "semester_type"])[["average_score", "attendance_pct", "study_hours_weekly"]]
    .mean()
    .round(2)
)

# 4. Descriptive statistics & IQR outlier audit
numeric_cols = ["study_hours_weekly", "attendance_pct", "sleep_hours", "average_score"] + subject_cols
print("\\nDescriptive Statistics:")
print(df[numeric_cols].describe().round(2))

for col in ["study_hours_weekly", "attendance_pct", "average_score"]:
    q1, q3 = df[col].quantile([0.25, 0.75])
    iqr = q3 - q1
    outliers = df[(df[col] < q1 - 1.5 * iqr) | (df[col] > q3 + 1.5 * iqr)]
    print(f"Outliers in {col}: {len(outliers)}")

# 5. Correlation analysis
corr = df[numeric_cols].corr().round(3)
print("\\nCorrelation with Average Score:")
print(corr["average_score"].sort_values(ascending=False))

# 6. Visualization: Heatmap & Regression Plot
sns.set_theme(style="whitegrid", palette="deep")
fig, axes = plt.subplots(1, 2, figsize=(14, 5.5))

sns.heatmap(corr, annot=True, fmt=".2f", cmap="BrBG", center=0, ax=axes[0])
axes[0].set_title("ACT Engineering Correlation Matrix")

sns.regplot(
    data=df,
    x="study_hours_weekly",
    y="average_score",
    scatter_kws={"alpha": 0.55, "s": 32, "color": "#0F766E"},
    line_kws={"color": "#111827", "linewidth": 2},
    ax=axes[1],
)
axes[1].set_title("Weekly Study Hours vs. Average Score (1st–4th Year)")
axes[1].set_xlabel("Weekly Study Hours")
axes[1].set_ylabel("Average Score (%)")

plt.tight_layout()
plt.savefig("act_eda_student_performance.png", dpi=150)

# 7. Export cleaned dataset for SQL & Power BI
df.to_csv("act_student_performance_cleaned.csv", index=False)
print("\\nExported act_student_performance_cleaned.csv successfully.")
`;
}

export function generateSqlDump(students: StudentRecord[]): string {
  const esc = (s: string) => s.replace(/'/g, "''");
  const ddl = `-- Advanced Communication Technology (1st–4th Year · Odd & Even Semesters)
-- Compatible with PostgreSQL / SQLite / MySQL

DROP TABLE IF EXISTS students;

CREATE TABLE students (
  student_id VARCHAR(20) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  gender VARCHAR(20),
  department VARCHAR(60) NOT NULL,
  year VARCHAR(15) NOT NULL,
  semester_type VARCHAR(10) NOT NULL,
  semester VARCHAR(10) NOT NULL,
  study_hours_weekly DECIMAL(4,1) NOT NULL,
  attendance_pct DECIMAL(4,1) NOT NULL,
  internet_access BOOLEAN NOT NULL,
  tutoring BOOLEAN NOT NULL,
  sleep_hours DECIMAL(3,1) NOT NULL,
  signals_systems INT NOT NULL,
  digital_comm INT NOT NULL,
  electromagnetics INT NOT NULL,
  wireless_networks INT NOT NULL,
  embedded_dsp INT NOT NULL,
  average_score DECIMAL(4,1) NOT NULL,
  grade VARCHAR(4) NOT NULL,
  failed_subjects INT NOT NULL,
  risk_level VARCHAR(20) NOT NULL,
  risk_score INT NOT NULL
);

-- Seed records (${students.length} engineering students)
`;

  const inserts = students
    .slice(0, 320)
    .map(
      (s) =>
        `INSERT INTO students VALUES ('${esc(s.student_id)}', '${esc(s.name)}', '${esc(s.gender)}', '${esc(s.department)}', '${esc(s.year)}', '${esc(s.semester_type)}', '${esc(s.semester)}', ${s.study_hours_weekly}, ${s.attendance_pct}, ${s.internet_access ? 'TRUE' : 'FALSE'}, ${s.tutoring ? 'TRUE' : 'FALSE'}, ${s.sleep_hours}, ${s.signals_systems}, ${s.digital_comm}, ${s.electromagnetics}, ${s.wireless_networks}, ${s.embedded_dsp}, ${s.average_score}, '${esc(s.grade)}', ${s.failed_subjects}, '${esc(s.risk_level)}', ${s.risk_score});`
    )
    .join('\n');

  const sampleQueries = `

-- Sample Analytical Queries
-- 1. Performance across 1st to 4th Year and Odd/Even semesters
SELECT year, semester_type, COUNT(*) AS students, ROUND(AVG(average_score), 1) AS avg_score, ROUND(AVG(attendance_pct), 1) AS avg_attendance
FROM students
GROUP BY year, semester_type
ORDER BY year ASC, semester_type DESC;

-- 2. At-risk students prioritized by risk score
SELECT student_id, name, year, semester, attendance_pct, average_score, failed_subjects, risk_score
FROM students
WHERE risk_level = 'At Risk'
ORDER BY risk_score DESC
LIMIT 25;
`;

  return ddl + inserts + sampleQueries;
}
