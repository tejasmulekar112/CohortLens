import {
  AcademicYear,
  DEPARTMENT_NAME,
  Gender,
  RiskLevel,
  Semester,
  SemesterType,
  StudentRecord,
  YEAR_OPTIONS,
} from '../types/student';

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function gaussianRandom(rand: () => number, mean: number, stdDev: number): number {
  const u1 = Math.max(1e-7, rand());
  const u2 = rand();
  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + z * stdDev;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function getSemesterFromYearAndType(
  year: AcademicYear,
  semesterType: SemesterType
): Semester {
  const base =
    year === '1st Year' ? 1 : year === '2nd Year' ? 3 : year === '3rd Year' ? 5 : 7;
  const num = semesterType === 'Odd' ? base : base + 1;
  return `Sem ${num}` as Semester;
}

export function computeDerivedFields(
  base: Omit<
    StudentRecord,
    'semester' | 'average_score' | 'grade' | 'failed_subjects' | 'risk_level' | 'risk_score'
  >
): StudentRecord {
  const scores = [
    base.signals_systems,
    base.digital_comm,
    base.electromagnetics,
    base.wireless_networks,
    base.embedded_dsp,
  ];
  const avg = Number(
    (scores.reduce((acc, s) => acc + s, 0) / scores.length).toFixed(1)
  );
  const failed = scores.filter((s) => s < 50).length;

  let grade = 'F';
  if (avg >= 90) grade = 'A+';
  else if (avg >= 80) grade = 'A';
  else if (avg >= 70) grade = 'B';
  else if (avg >= 60) grade = 'C';
  else if (avg >= 50) grade = 'D';

  // Composite academic risk index (0 = minimal risk, 100 = severe risk)
  const scoreComponent = clamp((100 - avg) * 0.9, 0, 50);
  const attendanceComponent = clamp((95 - base.attendance_pct) * 0.65, 0, 26);
  const studyComponent = clamp((19 - base.study_hours_weekly) * 1.1, 0, 14);
  const failedComponent = clamp(failed * 4.5, 0, 10);
  const riskScore = Math.round(
    clamp(scoreComponent + attendanceComponent + studyComponent + failedComponent, 0, 100)
  );

  let riskLevel: RiskLevel = 'On Track';
  if (avg < 56 || base.attendance_pct < 70 || failed >= 2 || riskScore >= 60) {
    riskLevel = 'At Risk';
  } else if (avg < 68 || base.attendance_pct < 80 || failed === 1 || riskScore >= 40) {
    riskLevel = 'Watchlist';
  }

  return {
    ...base,
    semester: getSemesterFromYearAndType(base.year, base.semester_type),
    average_score: avg,
    grade,
    failed_subjects: failed,
    risk_level: riskLevel,
    risk_score: riskScore,
  };
}

const FIRST_NAMES = [
  'Aarav', 'Maya', 'Liam', 'Priya', 'Noah', 'Zoe', 'Rohan', 'Elena',
  'Ethan', 'Ananya', 'Lucas', 'Sofia', 'Kabir', 'Hannah', 'Mateo', 'Nisha',
  'Owen', 'Chloe', 'Vikram', 'Amina', 'Caleb', 'Mei', 'Arjun', 'Grace',
  'Daniel', 'Kavya', 'Leo', 'Fatima', 'Julian', 'Diya', 'Henry', 'Sora',
  'Ishaan', 'Claire', 'Nathan', 'Riya', 'Gabriel', 'Leila', 'Siddharth', 'Nora',
  'Isaac', 'Tanya', 'Samuel', 'Aisha', 'David', 'Pooja', 'Adrian', 'Iris',
  'Dev', 'Ruby', 'Sebastian', 'Mira', 'Felix', 'Zara', 'Raj', 'Camila',
  'Milo', 'Sana', 'Yash', 'Audrey',
];

const LAST_NAMES = [
  'Patel', 'Chen', 'Nair', 'Williams', 'Sharma', 'Martinez', 'Desai', 'Johnson',
  'Reddy', 'Kim', 'Mulekar', 'Anderson', 'Mehta', 'Brown', 'Gupta', 'Davis',
  'Verma', 'Rodriguez', 'Joshi', 'Wilson', 'Iyer', 'Lopez', 'Kulkarni', 'Miller',
  'Bose', 'Garcia', 'Rao', 'Thomas', 'Das', 'Jackson', 'Menon', 'White',
  'Singh', 'Harris', 'Kapoor', 'Clark', 'Chopra', 'Lewis', 'Banerjee', 'Walker',
  'Bhat', 'Hall', 'Malhotra', 'Young', 'Agarwal', 'King', 'Trivedi', 'Wright',
  'Sinha', 'Fernandes', 'Scott', 'Deshmukh',
];

export function generateStudentDataset(count = 320): StudentRecord[] {
  const rand = createSeededRandom(20260912);
  const records: StudentRecord[] = [];

  for (let i = 0; i < count; i++) {
    const first = FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)];
    const last = LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)];
    const studentId = `ACT-${1001 + i}`;

    // Balanced 1st to 4th year engineering distribution (80 per year)
    const yearIdx = i % 4;
    const year: AcademicYear = YEAR_OPTIONS[yearIdx];

    // Half Odd semester (Sem 1,3,5,7), half Even semester (Sem 2,4,6,8)
    const semesterType: SemesterType = Math.floor(i / 4) % 2 === 0 ? 'Odd' : 'Even';

    const gRoll = rand();
    const gender: Gender = gRoll < 0.42 ? 'Female' : gRoll < 0.96 ? 'Male' : 'Non-binary';

    const internetAccess = rand() < 0.91;
    const tutoring = rand() < 0.36;

    const engagement = gaussianRandom(rand, 0, 1);

    // Subtle academic progression across years and Odd -> Even semester
    const yearCurve = yearIdx === 0 ? -2.2 : yearIdx === 1 ? -0.4 : yearIdx === 2 ? 1.5 : 3.2;
    const semLift = semesterType === 'Even' ? 2.2 : 0;

    const attendancePct = Number(
      clamp(
        gaussianRandom(rand, 82.8 + engagement * 10.2 + yearIdx * 0.9, 7.2),
        46,
        99
      ).toFixed(1)
    );

    const studyHoursWeekly = Number(
      clamp(
        gaussianRandom(
          rand,
          15.2 + yearIdx * 1.15 + engagement * 4.8 + (tutoring ? 1.9 : 0),
          3.4
        ),
        2.5,
        34.0
      ).toFixed(1)
    );

    const sleepHours = Number(
      clamp(gaussianRandom(rand, 6.75 + (studyHoursWeekly > 24 ? -0.5 : 0.15), 0.9), 4.2, 9.5).toFixed(1)
    );

    const academicBase =
      40 +
      studyHoursWeekly * 1.15 +
      (attendancePct - 50) * 0.4 +
      (internetAccess ? 2.2 : -2.6) +
      (tutoring ? 3.4 : 0) +
      (sleepHours >= 6.4 && sleepHours <= 8.2 ? 1.6 : -1.2) +
      yearCurve +
      semLift;

    const signalsSystems = Math.round(clamp(gaussianRandom(rand, academicBase + 1.8, 8.5), 24, 100));
    const digitalComm = Math.round(clamp(gaussianRandom(rand, academicBase + 2.4, 8.2), 26, 100));
    const electromagnetics = Math.round(clamp(gaussianRandom(rand, academicBase - 2.6, 9.6), 20, 100));
    const wirelessNetworks = Math.round(clamp(gaussianRandom(rand, academicBase + 1.2, 8.6), 25, 100));
    const embeddedDsp = Math.round(clamp(gaussianRandom(rand, academicBase + 0.5, 8.8), 22, 100));

    records.push(
      computeDerivedFields({
        student_id: studentId,
        name: `${first} ${last}`,
        gender,
        department: DEPARTMENT_NAME,
        year,
        semester_type: semesterType,
        study_hours_weekly: studyHoursWeekly,
        attendance_pct: attendancePct,
        internet_access: internetAccess,
        tutoring,
        sleep_hours: sleepHours,
        signals_systems: signalsSystems,
        digital_comm: digitalComm,
        electromagnetics: electromagnetics,
        wireless_networks: wirelessNetworks,
        embedded_dsp: embeddedDsp,
      })
    );
  }

  return records;
}

export const INITIAL_STUDENTS: StudentRecord[] = generateStudentDataset(320);
