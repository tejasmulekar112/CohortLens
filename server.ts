import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const MODEL_ID = 'gemini-decision-2';

const URGENCY_CRITERIA = [
  'Minimal: strong marks and attendance; no intervention needed.',
  'Low: minor dip in one subject or metric; light encouragement suffices.',
  'Moderate: watch-tier warning; schedule routine advisor check-in.',
  'High: significant failure or attendance risk; assign lab mentoring now.',
  'Critical: severe multi-subject backlog or chronic absence risk; immediate escalation.',
];

const READINESS_CRITERIA = [
  'At-risk foundation: multiple backlogs or failing core ACT engineering courses.',
  'Developing: borderline mastery requiring guided practice and lab support.',
  'Satisfactory: passing core curriculum with uneven subject scores.',
  'Proficient: solid command across most ACT engineering subjects.',
  'Distinction-ready: consistently strong marks and reliable attendance.',
];

const ACTION_CRITERIA: Record<string, string> = {
  urgent_advisor_meeting: 'One-on-one counseling and recovery plan with faculty advisor.',
  lab_mentoring: 'Assign structured lab and peer mentoring for weak engineering courses.',
  attendance_monitoring: 'Issue attendance warning and schedule bi-weekly check-ins.',
  subject_tutoring: 'Targeted coaching focused on the weakest core subject score.',
  standard_tracking: 'Continue regular academic tracking with no extra intervention.',
  other: 'Ambiguous or unusual situation outside standard academic triage.',
};

interface StudentPayload {
  student_id: string;
  name: string;
  year: string;
  semester: string;
  semester_type: string;
  attendance_pct: number;
  study_hours_weekly: number;
  sleep_hours: number;
  internet_access: boolean;
  tutoring: boolean;
  signals_systems: number;
  digital_comm: number;
  electromagnetics: number;
  wireless_networks: number;
  embedded_dsp: number;
  average_score: number;
  grade: string;
  failed_subjects: number;
  risk_level: string;
  risk_score: number;
  advisor_notes?: string;
}

function getDecisionsClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function validateStudentPayload(raw: unknown): StudentPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (typeof s.student_id !== 'string' || !s.student_id.trim()) return null;
  const num = (v: unknown, fb = 0) =>
    typeof v === 'number' && Number.isFinite(v) ? v : fb;
  return {
    student_id: s.student_id.trim().slice(0, 40),
    name: typeof s.name === 'string' ? s.name.trim().slice(0, 100) : 'Student',
    year: typeof s.year === 'string' ? s.year.slice(0, 20) : 'Unknown',
    semester: typeof s.semester === 'string' ? s.semester.slice(0, 16) : 'Unknown',
    semester_type: typeof s.semester_type === 'string' ? s.semester_type.slice(0, 12) : 'Odd',
    attendance_pct: num(s.attendance_pct),
    study_hours_weekly: num(s.study_hours_weekly),
    sleep_hours: num(s.sleep_hours, 7),
    internet_access: Boolean(s.internet_access),
    tutoring: Boolean(s.tutoring),
    signals_systems: num(s.signals_systems),
    digital_comm: num(s.digital_comm),
    electromagnetics: num(s.electromagnetics),
    wireless_networks: num(s.wireless_networks),
    embedded_dsp: num(s.embedded_dsp),
    average_score: num(s.average_score),
    grade: typeof s.grade === 'string' ? s.grade.slice(0, 4) : 'C',
    failed_subjects: num(s.failed_subjects),
    risk_level: typeof s.risk_level === 'string' ? s.risk_level.slice(0, 20) : 'Watchlist',
    risk_score: num(s.risk_score),
    advisor_notes:
      typeof s.advisor_notes === 'string' ? s.advisor_notes.trim().slice(0, 800) : '',
  };
}

function getTopLevel(probabilities: Record<string, number>, legend: Record<string, string>) {
  const sorted = Object.entries(probabilities).sort(([, a], [, b]) => b - a);
  const key = sorted[0]?.[0] ?? '0';
  return {
    index: Number(key),
    label: legend[key] ?? '',
  };
}

async function evaluateStudentWithDecisions(
  ai: GoogleGenAI,
  student: StudentPayload
) {
  const contextPayload = {
    student: {
      id: student.student_id,
      department: 'Advanced Communication Technology',
      year: student.year,
      semester: `${student.semester} (${student.semester_type})`,
      average_score_pct: student.average_score,
      grade: student.grade,
      failed_subjects: student.failed_subjects,
      attendance_pct: student.attendance_pct,
      study_hours_weekly: student.study_hours_weekly,
      sleep_hours_daily: student.sleep_hours,
      has_internet_access: student.internet_access,
      in_lab_mentoring: student.tutoring,
      subject_scores: {
        signals_systems: student.signals_systems,
        digital_comm: student.digital_comm,
        electromagnetics_rf: student.electromagnetics,
        wireless_5g_networks: student.wireless_networks,
        embedded_dsp: student.embedded_dsp,
      },
      composite_risk_index: student.risk_score,
    },
    advisor_notes: student.advisor_notes || 'No advisor notes logged yet.',
  };

  const result = await ai.decisions.create({
    model: MODEL_ID,
    input: [
      {
        type: 'text',
        text: `Evaluate the following engineering student record for academic triage.\n${JSON.stringify(contextPayload)}`,
      },
    ],
    questions: {
      needs_immediate_outreach: {
        type: 'noul',
        instructions:
          'Does this student need immediate faculty advisor outreach this week based on their scores, failed subjects, attendance, study habits, and advisor notes?',
        criteria: {
          true_description:
            'Average score below 60, attendance below 75%, two or more failing courses, or notes indicating urgent academic struggle.',
          false_description:
            'Passing comfortably with adequate attendance and no urgent warning signs in advisor notes.',
        },
      },
      chronic_absenteeism_risk: {
        type: 'noul',
        instructions:
          'Is this student at high risk of chronic absenteeism or missing mandatory engineering lab credits?',
        criteria: {
          true_description:
            'Attendance below 78%, low weekly study hours paired with absences, or notes mentioning missed classes/labs.',
          false_description:
            'Consistent attendance at or above 78% with no mention of ongoing absences.',
        },
      },
      recommended_action: {
        type: 'choice',
        instructions:
          'Which single intervention pathway best fits this engineering student right now?',
        criteria: ACTION_CRITERIA,
      },
      intervention_urgency: {
        type: 'score',
        instructions:
          'Rate the urgency of faculty intervention for this student on the ordered rubric.',
        criteria: URGENCY_CRITERIA,
      },
      academic_readiness: {
        type: 'score',
        instructions:
          'Rate the student’s current academic readiness across the core ACT engineering curriculum.',
        criteria: READINESS_CRITERIA,
      },
    },
  });

  if (!result.answers) {
    const feedback = JSON.stringify(result.prompt_feedback ?? 'No answers returned.');
    throw new Error(`Decision evaluation returned no answers: ${feedback}`);
  }

  const outreach = result.answers.needs_immediate_outreach;
  const absence = result.answers.chronic_absenteeism_risk;
  const action = result.answers.recommended_action;
  const urgency = result.answers.intervention_urgency;
  const readiness = result.answers.academic_readiness;

  if (
    outreach?.type !== 'noul' ||
    absence?.type !== 'noul' ||
    action?.type !== 'choice' ||
    urgency?.type !== 'score' ||
    readiness?.type !== 'score'
  ) {
    throw new Error('Unexpected decision response shape from Gemini Decision 2.');
  }

  const urgencyProbs = (urgency.probabilities ?? {}) as Record<string, number>;
  const urgencyLegend = (urgency.legend ?? {}) as Record<string, string>;
  const urgencyTop = getTopLevel(urgencyProbs, urgencyLegend);

  const readinessProbs = (readiness.probabilities ?? {}) as Record<string, number>;
  const readinessLegend = (readiness.legend ?? {}) as Record<string, string>;
  const readinessTop = getTopLevel(readinessProbs, readinessLegend);

  return {
    student_id: student.student_id,
    evaluated_at: new Date().toISOString(),
    model: MODEL_ID,
    needs_immediate_outreach: {
      probability: Number(outreach.noul.toFixed(4)),
      confidence: Number(outreach.confidence.toFixed(4)),
    },
    chronic_absenteeism_risk: {
      probability: Number(absence.noul.toFixed(4)),
      confidence: Number(absence.confidence.toFixed(4)),
    },
    recommended_action: {
      choice: action.choice,
      probabilities: action.probabilities ?? {},
      confidence: Number(action.confidence.toFixed(4)),
    },
    intervention_urgency: {
      score: Number(urgency.score.toFixed(2)),
      normalized: Number((urgency.score / (URGENCY_CRITERIA.length - 1)).toFixed(3)),
      maxLevel: URGENCY_CRITERIA.length - 1,
      topLevelIndex: urgencyTop.index,
      topLevelLabel: urgencyTop.label,
      probabilities: urgencyProbs,
      legend: urgencyLegend,
      confidence: Number(urgency.confidence.toFixed(4)),
    },
    academic_readiness: {
      score: Number(readiness.score.toFixed(2)),
      normalized: Number((readiness.score / (READINESS_CRITERIA.length - 1)).toFixed(3)),
      maxLevel: READINESS_CRITERIA.length - 1,
      topLevelIndex: readinessTop.index,
      topLevelLabel: readinessTop.label,
      probabilities: readinessProbs,
      legend: readinessLegend,
      confidence: Number(readiness.confidence.toFixed(4)),
    },
  };
}

function getHttpStatusFromError(err: unknown): number {
  const anyErr = err as { status?: number; code?: number } | null;
  if (anyErr && typeof anyErr.status === 'number' && anyErr.status >= 400 && anyErr.status < 600) {
    return anyErr.status;
  }
  return 500;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return 'Decision API request failed.';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/decisions/evaluate-student', async (req: Request, res: Response) => {
    const ai = getDecisionsClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const student = validateStudentPayload(req.body?.student);
    if (!student) {
      res.status(400).json({ error: 'Invalid or missing student payload.' });
      return;
    }

    try {
      const evaluation = await evaluateStudentWithDecisions(ai, student);
      res.json(evaluation);
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({ error: getErrorMessage(err) });
    }
  });

  app.post('/api/decisions/batch-triage', async (req: Request, res: Response) => {
    const ai = getDecisionsClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const rawList = req.body?.students;
    if (!Array.isArray(rawList) || rawList.length === 0) {
      res.status(400).json({ error: 'Expected a non-empty array of students.' });
      return;
    }

    const validated = rawList
      .slice(0, 12)
      .map(validateStudentPayload)
      .filter((s): s is StudentPayload => s !== null);

    if (validated.length === 0) {
      res.status(400).json({ error: 'No valid student records found in request.' });
      return;
    }

    try {
      const results = [];
      // Bounded concurrency (4 at a time) for fast, stable batch scoring
      const chunkSize = 4;
      for (let i = 0; i < validated.length; i += chunkSize) {
        const chunk = validated.slice(i, i + chunkSize);
        const settled = await Promise.all(
          chunk.map((student) => evaluateStudentWithDecisions(ai, student))
        );
        results.push(...settled);
      }
      res.json({ results });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({ error: getErrorMessage(err) });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CohortLens server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
