import { generateShiftData } from './dataGen';
import { computeSessionScorecard } from './grader';
import { SOCEngine } from './socEngine';
import type { DifficultyTier, GradingResult, SavedAttempt } from './types';

export interface ExportedSessionState {
  schemaVersion: 1;
  exportedAt: string;
  shiftSeed: number;
  difficulty: DifficultyTier;
  selectedAlertId: string;
  submissions: Record<string, GradingResult>;
  inProgressElapsedSeconds: Record<string, number>;
}

export interface ExportedSavedAttemptsArchive {
  schemaVersion: 1;
  format: 'soc-saved-attempts-archive';
  exportedAt: string;
  attempts: SavedAttempt[];
}

export interface RestoredSessionState {
  shiftSeed: number;
  difficulty: DifficultyTier;
  selectedAlertId: string;
  submissions: Record<string, GradingResult>;
  alertStartTimes: Record<string, number>;
  exportedAt: string;
}

const VALID_DIFFICULTIES = new Set<DifficultyTier>(['tier1', 'tier2', 'tier3']);
const VALID_VERDICTS = new Set([
  'True Positive',
  'Benign Positive',
  'False Positive',
]);
const VALID_SEVERITIES = new Set([
  'Informational',
  'Low',
  'Medium',
  'High',
  'Critical',
]);

export function serializeSessionState(params: {
  shiftSeed: number;
  difficulty: DifficultyTier;
  selectedAlertId: string;
  submissions: Record<string, GradingResult>;
  alertStartTimes: Record<string, number>;
  nowMs?: number;
}): string {
  const nowMs = params.nowMs ?? Date.now();
  const inProgressElapsedSeconds: Record<string, number> = {};

  for (const [alertId, startedAt] of Object.entries(params.alertStartTimes)) {
    if (!params.submissions[alertId] && Number.isFinite(startedAt)) {
      inProgressElapsedSeconds[alertId] = Math.max(
        0,
        Math.round((nowMs - startedAt) / 1000),
      );
    }
  }

  const payload: ExportedSessionState = {
    schemaVersion: 1,
    exportedAt: new Date(nowMs).toISOString(),
    shiftSeed: params.shiftSeed,
    difficulty: params.difficulty,
    selectedAlertId: params.selectedAlertId,
    submissions: params.submissions,
    inProgressElapsedSeconds,
  };

  return JSON.stringify(payload, null, 2);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidGradingResult(value: unknown): value is GradingResult {
  if (!isPlainObject(value)) return false;
  if (typeof value.alertId !== 'string') return false;
  if (typeof value.totalScore !== 'number' || !Number.isFinite(value.totalScore)) {
    return false;
  }
  if (typeof value.passed !== 'boolean') return false;
  if (!VALID_VERDICTS.has(String(value.submittedVerdict))) return false;
  if (!VALID_SEVERITIES.has(String(value.submittedSeverity))) return false;
  if (typeof value.submittedAction !== 'string') return false;
  if (typeof value.submittedNote !== 'string') return false;
  if (typeof value.modelTicket !== 'string') return false;
  if (!isPlainObject(value.breakdown)) return false;
  if (!isPlainObject(value.triageTime)) return false;
  if (typeof value.triageTime.elapsedSeconds !== 'number') return false;
  if (typeof value.triageTime.targetSeconds !== 'number') return false;
  if (typeof value.triageTime.withinSla !== 'boolean') return false;
  return true;
}

function validateSessionRecord(
  parsed: Record<string, unknown>,
  nowMs: number,
): { ok: true; state: RestoredSessionState } | { ok: false; error: string } {
  if (
    typeof parsed.shiftSeed !== 'number' ||
    !Number.isInteger(parsed.shiftSeed) ||
    parsed.shiftSeed < 1
  ) {
    return {
      ok: false,
      error: 'Invalid shiftSeed in session file.',
    };
  }

  if (!VALID_DIFFICULTIES.has(parsed.difficulty as DifficultyTier)) {
    return {
      ok: false,
      error:
        'Invalid difficulty tier in session file (expected tier1, tier2, or tier3).',
    };
  }

  const difficulty = parsed.difficulty as DifficultyTier;
  const dataset = generateShiftData(parsed.shiftSeed, difficulty);
  const engine = new SOCEngine(dataset);
  const validAlertIds = new Set(engine.alerts.map((a) => a.alert_id));

  if (!isPlainObject(parsed.submissions)) {
    return {
      ok: false,
      error: 'Invalid submissions map in session file.',
    };
  }

  const restoredSubmissions: Record<string, GradingResult> = {};
  for (const [alertId, entry] of Object.entries(parsed.submissions)) {
    if (!validAlertIds.has(alertId)) {
      return {
        ok: false,
        error: `Alert ID "${alertId}" does not exist in ${difficulty} seed #${parsed.shiftSeed}.`,
      };
    }
    if (!isValidGradingResult(entry)) {
      return {
        ok: false,
        error: `Corrupted grading record for ${alertId} in session file.`,
      };
    }
    restoredSubmissions[alertId] = entry;
  }

  const requestedAlertId =
    typeof parsed.selectedAlertId === 'string' &&
    validAlertIds.has(parsed.selectedAlertId)
      ? parsed.selectedAlertId
      : (engine.alerts[0]?.alert_id ?? 'ALT-001');

  const alertStartTimes: Record<string, number> = {};
  if (isPlainObject(parsed.inProgressElapsedSeconds)) {
    for (const [alertId, secs] of Object.entries(
      parsed.inProgressElapsedSeconds,
    )) {
      if (
        validAlertIds.has(alertId) &&
        typeof secs === 'number' &&
        Number.isFinite(secs) &&
        secs >= 0
      ) {
        alertStartTimes[alertId] = nowMs - Math.round(secs * 1000);
      }
    }
  }

  const exportedAt =
    typeof parsed.exportedAt === 'string'
      ? parsed.exportedAt
      : typeof parsed.savedAt === 'string'
        ? parsed.savedAt
        : new Date(nowMs).toISOString();

  return {
    ok: true,
    state: {
      shiftSeed: parsed.shiftSeed,
      difficulty,
      selectedAlertId: requestedAlertId,
      submissions: restoredSubmissions,
      alertStartTimes,
      exportedAt,
    },
  };
}

export function parseAndValidateSessionJson(
  rawJson: string,
  nowMs: number = Date.now(),
): { ok: true; state: RestoredSessionState } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON file. Could not parse session state.',
    };
  }

  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      error: 'Invalid session format: expected a JSON object.',
    };
  }

  if (parsed.schemaVersion !== 1) {
    return {
      ok: false,
      error: 'Unsupported session schemaVersion. Expected schemaVersion 1.',
    };
  }

  return validateSessionRecord(parsed, nowMs);
}

export function createSavedAttempt(params: {
  shiftDate: string;
  shiftSeed: number;
  difficulty: DifficultyTier;
  difficultyLabel: string;
  selectedAlertId: string;
  totalAlerts: number;
  submissions: Record<string, GradingResult>;
  alertStartTimes: Record<string, number>;
  nowMs?: number;
  id?: string;
}): SavedAttempt {
  const nowMs = params.nowMs ?? Date.now();
  const inProgressElapsedSeconds: Record<string, number> = {};
  for (const [alertId, startedAt] of Object.entries(params.alertStartTimes)) {
    if (!params.submissions[alertId] && Number.isFinite(startedAt)) {
      inProgressElapsedSeconds[alertId] = Math.max(
        0,
        Math.round((nowMs - startedAt) / 1000),
      );
    }
  }

  const scorecard = computeSessionScorecard(
    params.submissions,
    params.totalAlerts,
  );

  return {
    id:
      params.id ??
      `att-${params.difficulty}-s${params.shiftSeed}-${nowMs}`,
    savedAt: new Date(nowMs).toISOString(),
    shiftDate: params.shiftDate,
    shiftSeed: params.shiftSeed,
    difficulty: params.difficulty,
    difficultyLabel: params.difficultyLabel,
    selectedAlertId: params.selectedAlertId,
    totalAlerts: params.totalAlerts,
    scorecard,
    submissions: { ...params.submissions },
    inProgressElapsedSeconds,
  };
}

export function exportAttemptAsSessionJson(attempt: SavedAttempt): string {
  const payload: ExportedSessionState = {
    schemaVersion: 1,
    exportedAt: attempt.savedAt,
    shiftSeed: attempt.shiftSeed,
    difficulty: attempt.difficulty,
    selectedAlertId: attempt.selectedAlertId,
    submissions: attempt.submissions,
    inProgressElapsedSeconds: attempt.inProgressElapsedSeconds,
  };
  return JSON.stringify(payload, null, 2);
}

export function serializeSavedAttemptsArchive(
  attempts: SavedAttempt[],
  nowMs: number = Date.now(),
): string {
  const payload: ExportedSavedAttemptsArchive = {
    schemaVersion: 1,
    format: 'soc-saved-attempts-archive',
    exportedAt: new Date(nowMs).toISOString(),
    attempts,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseSavedAttemptsImport(
  rawJson: string,
  nowMs: number = Date.now(),
): { ok: true; attempts: SavedAttempt[] } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON file. Could not parse saved attempts.',
    };
  }

  if (!isPlainObject(parsed) || parsed.schemaVersion !== 1) {
    return {
      ok: false,
      error: 'Unsupported JSON format. Expected schemaVersion 1.',
    };
  }

  // Case 1: Archive of multiple SavedAttempts
  if (
    parsed.format === 'soc-saved-attempts-archive' &&
    Array.isArray(parsed.attempts)
  ) {
    const imported: SavedAttempt[] = [];
    for (let idx = 0; idx < parsed.attempts.length; idx += 1) {
      const rawItem = parsed.attempts[idx];
      if (!isPlainObject(rawItem)) {
        return {
          ok: false,
          error: `Archive entry #${idx + 1} is not a valid attempt object.`,
        };
      }
      const checked = validateSessionRecord(rawItem, nowMs);
      if (!checked.ok) {
        return {
          ok: false,
          error: `Archive entry #${idx + 1}: ${checked.error}`,
        };
      }
      const dataset = generateShiftData(
        checked.state.shiftSeed,
        checked.state.difficulty,
      );
      const engine = new SOCEngine(dataset);
      imported.push(
        createSavedAttempt({
          shiftDate: dataset.shiftDate,
          shiftSeed: checked.state.shiftSeed,
          difficulty: checked.state.difficulty,
          difficultyLabel: dataset.difficultyLabel,
          selectedAlertId: checked.state.selectedAlertId,
          totalAlerts: engine.alerts.length,
          submissions: checked.state.submissions,
          alertStartTimes: checked.state.alertStartTimes,
          nowMs: Date.parse(checked.state.exportedAt) || nowMs,
          id:
            typeof rawItem.id === 'string' && rawItem.id
              ? rawItem.id
              : `att-${checked.state.difficulty}-s${checked.state.shiftSeed}-${nowMs + idx}`,
        }),
      );
    }
    if (imported.length === 0) {
      return {
        ok: false,
        error: 'The archive file contains 0 saved attempts.',
      };
    }
    return { ok: true, attempts: imported };
  }

  // Case 2: Single exported session JSON -> convert to 1 SavedAttempt
  const singleChecked = validateSessionRecord(parsed, nowMs);
  if (!singleChecked.ok) {
    return { ok: false, error: singleChecked.error };
  }
  const dataset = generateShiftData(
    singleChecked.state.shiftSeed,
    singleChecked.state.difficulty,
  );
  const engine = new SOCEngine(dataset);
  const attempt = createSavedAttempt({
    shiftDate: dataset.shiftDate,
    shiftSeed: singleChecked.state.shiftSeed,
    difficulty: singleChecked.state.difficulty,
    difficultyLabel: dataset.difficultyLabel,
    selectedAlertId: singleChecked.state.selectedAlertId,
    totalAlerts: engine.alerts.length,
    submissions: singleChecked.state.submissions,
    alertStartTimes: singleChecked.state.alertStartTimes,
    nowMs: Date.parse(singleChecked.state.exportedAt) || nowMs,
  });

  return { ok: true, attempts: [attempt] };
}
