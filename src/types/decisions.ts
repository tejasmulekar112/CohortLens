export type RecommendedActionKey =
  | 'urgent_advisor_meeting'
  | 'lab_mentoring'
  | 'attendance_monitoring'
  | 'subject_tutoring'
  | 'standard_tracking'
  | 'other';

export interface NoulDecision {
  probability: number;
  confidence: number;
}

export interface ChoiceDecision {
  choice: RecommendedActionKey;
  probabilities: Record<string, number>;
  confidence: number;
}

export interface ScoreDecision {
  score: number;
  normalized: number;
  maxLevel: number;
  topLevelIndex: number;
  topLevelLabel: string;
  probabilities: Record<string, number>;
  legend: Record<string, string>;
  confidence: number;
}

export interface StudentDecisionResult {
  student_id: string;
  evaluated_at: string;
  model: string;
  needs_immediate_outreach: NoulDecision;
  chronic_absenteeism_risk: NoulDecision;
  recommended_action: ChoiceDecision;
  intervention_urgency: ScoreDecision;
  academic_readiness: ScoreDecision;
}

export const ACTION_LABELS: Record<RecommendedActionKey, string> = {
  urgent_advisor_meeting: 'Urgent Advisor Meeting',
  lab_mentoring: 'Lab Mentoring',
  attendance_monitoring: 'Attendance Warning',
  subject_tutoring: 'Subject Tutoring',
  standard_tracking: 'Standard Tracking',
  other: 'Manual Review',
};

export const ACTION_TO_INTERVENTION_STATUS: Record<
  RecommendedActionKey,
  'Not Started' | 'Outreach Sent' | 'Lab Mentoring' | 'Advisor Review' | 'Resolved'
> = {
  urgent_advisor_meeting: 'Advisor Review',
  lab_mentoring: 'Lab Mentoring',
  attendance_monitoring: 'Outreach Sent',
  subject_tutoring: 'Lab Mentoring',
  standard_tracking: 'Resolved',
  other: 'Advisor Review',
};
