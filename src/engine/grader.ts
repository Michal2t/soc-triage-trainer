import type {
  ActionOption,
  AnswerKey,
  AnswerKeyEntry,
  GradingResult,
  SessionScorecard,
  SeverityLevel,
  VerdictOption,
} from './types';

export const SEVERITY_ORDER: SeverityLevel[] = [
  'Informational',
  'Low',
  'Medium',
  'High',
  'Critical',
];

export const VERDICT_OPTIONS: VerdictOption[] = [
  'True Positive',
  'Benign Positive',
  'False Positive',
];

export const ACTION_OPTIONS: ActionOption[] = [
  'Escalate to Tier 2 & Revoke Sessions / Disable Account',
  'Reset Password, Revoke Tokens & Verify MFA',
  'Block Malicious IP & Monitor User',
  'Confirm with User / Close as Benign Positive',
  'Tune Detection Rule / Close as False Positive',
];

function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

function entityPresent(noteLower: string, entity: string): boolean {
  const entLower = entity.toLowerCase();
  if (noteLower.includes(entLower)) return true;
  if (entLower.includes('_') && noteLower.includes(entLower.replace(/_/g, ' '))) {
    return true;
  }
  if (entLower.includes('@')) {
    const localPart = entLower.split('@')[0];
    if (localPart && noteLower.includes(localPart)) return true;
  }
  return false;
}

export function buildModelTicket(
  alertId: string,
  expected: AnswerKeyEntry,
): string {
  const entitiesStr = expected.required_entities.join(', ');
  const bullets = expected.summary_points.map((pt) => `- ${pt}`).join('\n');
  return (
    `[${alertId}] ${expected.scenario}\n` +
    `Verdict: ${expected.verdict} | Severity: ${expected.severity}\n` +
    `NIST Workflow: ${expected.nist_phase}\n` +
    `Recommended Action: ${expected.recommended_action}\n` +
    `Key Observables: ${entitiesStr}\n\n` +
    `Investigation Summary:\n${bullets}`
  );
}

export function formatDuration(seconds: number): string {
  const secs = Math.max(0, Math.round(seconds));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

export function gradeSubmission(params: {
  alertId: string;
  userVerdict: VerdictOption;
  userSeverity: SeverityLevel;
  userAction: ActionOption;
  handoverNote: string;
  answerKey: AnswerKey;
  elapsedSeconds?: number;
  targetSlaSeconds?: number;
}): GradingResult {
  const {
    alertId,
    userVerdict,
    userSeverity,
    userAction,
    handoverNote,
    answerKey,
    elapsedSeconds = 0,
    targetSlaSeconds = 240,
  } = params;
  const expected = answerKey.alerts[alertId];
  if (!expected) {
    throw new Error(`Unknown alert_id in answerKey: ${alertId}`);
  }

  const verdictCorrect = userVerdict === expected.verdict;
  const verdictScore = verdictCorrect ? 30 : 0;

  const severityCorrect = userSeverity === expected.severity;
  let severityScore = 0;
  if (severityCorrect) {
    severityScore = 20;
  } else if (verdictCorrect) {
    const diff = Math.abs(
      SEVERITY_ORDER.indexOf(userSeverity) -
        SEVERITY_ORDER.indexOf(expected.severity),
    );
    severityScore = diff === 1 ? 10 : 0;
  }

  const actionCorrect = userAction === expected.recommended_action;
  const actionScore = actionCorrect ? 25 : 0;

  const noteClean = handoverNote.trim();
  const noteLower = normalizeText(noteClean);
  const requiredEntities = expected.required_entities;

  const matchedEntities = requiredEntities.filter((e) =>
    entityPresent(noteLower, e),
  );
  const missingEntities = requiredEntities.filter(
    (e) => !matchedEntities.includes(e),
  );

  let noteScore = 0;
  let noteFeedback = '';
  if (noteClean.length < 20) {
    noteScore = 0;
    noteFeedback =
      'Handover note is too brief (< 20 chars). Include key UPN, IP, and evidence.';
  } else if (requiredEntities.length === 0) {
    noteScore = 25;
    noteFeedback = 'Note recorded.';
  } else {
    noteScore = Math.round(
      25 * (matchedEntities.length / requiredEntities.length),
    );
    noteFeedback =
      missingEntities.length === 0
        ? 'All key observables included concisely.'
        : `Included ${matchedEntities.length}/${requiredEntities.length} key observables. Missing: ${missingEntities.join(', ')}.`;
  }

  const totalScore = verdictScore + severityScore + actionScore + noteScore;
  const passed = totalScore >= 75 && verdictCorrect;

  const elapsedInt = Math.max(0, Math.round(elapsedSeconds));
  const targetInt = Math.max(1, Math.round(targetSlaSeconds));
  const withinSla = elapsedInt <= targetInt;

  return {
    alertId,
    totalScore,
    passed,
    submittedVerdict: userVerdict,
    submittedSeverity: userSeverity,
    submittedAction: userAction,
    submittedNote: handoverNote,
    breakdown: {
      verdictScore,
      verdictMax: 30,
      verdictCorrect,
      expectedVerdict: expected.verdict,
      severityScore,
      severityMax: 20,
      severityCorrect,
      expectedSeverity: expected.severity,
      actionScore,
      actionMax: 25,
      actionCorrect,
      expectedAction: expected.recommended_action,
      noteScore,
      noteMax: 25,
      matchedEntities,
      missingEntities,
      noteFeedback,
    },
    triageTime: {
      elapsedSeconds: elapsedInt,
      targetSeconds: targetInt,
      withinSla,
      formattedElapsed: formatDuration(elapsedInt),
      formattedTarget: formatDuration(targetInt),
    },
    modelTicket: buildModelTicket(alertId, expected),
  };
}

export function computeSessionScorecard(
  submissions: Record<string, GradingResult>,
  totalAlerts: number,
): SessionScorecard {
  const values = Object.values(submissions);
  const completed = values.length;
  if (completed === 0) {
    return {
      completed: 0,
      totalAlerts,
      averageScore: 0,
      verdictAccuracyPct: 0,
      actionAccuracyPct: 0,
      passedCount: 0,
      avgTriageSeconds: 0,
      slaMetCount: 0,
    };
  }

  const totalPts = values.reduce((acc, item) => acc + item.totalScore, 0);
  const verdictHits = values.filter(
    (item) => item.breakdown.verdictCorrect,
  ).length;
  const actionHits = values.filter(
    (item) => item.breakdown.actionCorrect,
  ).length;
  const passedCount = values.filter((item) => item.passed).length;
  const totalSecs = values.reduce(
    (acc, item) => acc + item.triageTime.elapsedSeconds,
    0,
  );
  const slaMetCount = values.filter((item) => item.triageTime.withinSla).length;

  return {
    completed,
    totalAlerts,
    averageScore: Math.round((totalPts / completed) * 10) / 10,
    verdictAccuracyPct: Math.round((verdictHits / completed) * 1000) / 10,
    actionAccuracyPct: Math.round((actionHits / completed) * 1000) / 10,
    passedCount,
    avgTriageSeconds: Math.round(totalSecs / completed),
    slaMetCount,
  };
}
