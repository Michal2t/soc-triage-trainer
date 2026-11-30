import test from 'node:test';
import assert from 'node:assert/strict';
import { generateShiftData, logsToCsv } from './dataGen';
import { SOCEngine } from './socEngine';
import { computeSessionScorecard, formatDuration, gradeSubmission } from './grader';
import { buildThreatIntelForLogs } from './threatIntel';
import {
  createSavedAttempt,
  exportAttemptAsSessionJson,
  parseAndValidateSessionJson,
  parseSavedAttemptsImport,
  serializeSavedAttemptsArchive,
  serializeSessionState,
} from './sessionSerializer';

test('generateShiftData creates deterministic 24h logs across Tier 1, Tier 2, and Tier 3', () => {
  const t1 = generateShiftData(42, 'tier1');
  const t2 = generateShiftData(42, 'tier2');
  const t3 = generateShiftData(42, 'tier3');

  assert.equal(Object.keys(t1.answerKey.alerts).length, 4);
  assert.equal(Object.keys(t2.answerKey.alerts).length, 4);
  assert.equal(Object.keys(t3.answerKey.alerts).length, 3);

  const csv = logsToCsv(t1.signinLogs.slice(0, 3));
  assert.ok(csv.startsWith('event_id,timestamp,user_upn'));
});

test('SOCEngine detects all scenarios per difficulty tier, assigns SLA targets, and pivots across logs', () => {
  const e1 = new SOCEngine(generateShiftData(42, 'tier1'));
  assert.equal(e1.alerts.length, 4);
  assert.equal(e1.alerts[0].target_sla_seconds, 240);
  assert.equal(e1.alerts[1].target_sla_seconds, 180);
  assert.equal(e1.getAlertEvidence('ALT-003').activityLogs[0].operation, 'bulk_export');

  const e2 = new SOCEngine(generateShiftData(42, 'tier2'));
  assert.equal(e2.alerts.length, 4);
  assert.equal(e2.alerts[0].target_sla_seconds, 300);
  const hrPivot = e2.lookupUser('david.kim@northstar.corp');
  assert.ok(hrPivot.activityLogs.some((a) => a.operation === 'bulk_export'));

  const e3 = new SOCEngine(generateShiftData(42, 'tier3'));
  assert.equal(e3.alerts.length, 3);
  assert.equal(e3.alerts[0].target_sla_seconds, 360);
  const spray = e3.lookupIp('185.156.73.54');
  assert.equal(new Set(spray.signinLogs.map((s) => s.user_upn)).size, 9);
  assert.equal(e3.getAlertEvidence('ALT-003').activityLogs[0].operation, 'role_privilege_change');
});

test('gradeSubmission scores Tier 1, Tier 2, and Tier 3 alerts accurately and tracks unscored SLA time', () => {
  assert.equal(formatDuration(95), '1m 35s');

  const t2 = generateShiftData(42, 'tier2');
  const res2 = gradeSubmission({
    alertId: 'ALT-004',
    userVerdict: 'True Positive',
    userSeverity: 'Critical',
    userAction: 'Escalate to Tier 2 & Revoke Sessions / Disable Account',
    handoverNote:
      'Subtle login by david.kim@northstar.corp from 103.149.28.77 followed by HR bulk export of HR_Employee_SSN_Compensation_2026.csv.',
    answerKey: t2.answerKey,
    elapsedSeconds: 185,
    targetSlaSeconds: 300,
  });
  assert.equal(res2.totalScore, 100);
  assert.equal(res2.passed, true);
  assert.equal(res2.triageTime.withinSla, true);
  assert.equal(res2.triageTime.formattedElapsed, '3m 05s');
  assert.equal(res2.triageTime.formattedTarget, '5m 00s');

  const t3 = generateShiftData(42, 'tier3');
  const res3 = gradeSubmission({
    alertId: 'ALT-003',
    userVerdict: 'True Positive',
    userSeverity: 'Critical',
    userAction: 'Escalate to Tier 2 & Revoke Sessions / Disable Account',
    handoverNote:
      'IT_Admin liam.oconnor@northstar.corp logged into AWS Console from Tor IP 185.220.101.44 and performed role privilege change.',
    answerKey: t3.answerKey,
    elapsedSeconds: 420,
    targetSlaSeconds: 360,
  });
  // Over SLA must NOT reduce totalScore or affect passed
  assert.equal(res3.totalScore, 100);
  assert.equal(res3.passed, true);
  assert.equal(res3.triageTime.withinSla, false);
  assert.equal(res3.triageTime.formattedElapsed, '7m 00s');
  assert.equal(res3.triageTime.formattedTarget, '6m 00s');

  const scorecard = computeSessionScorecard(
    { 'ALT-004': res2, 'ALT-003': res3 },
    3,
  );
  assert.equal(scorecard.completed, 2);
  assert.equal(scorecard.averageScore, 100);
  assert.equal(scorecard.slaMetCount, 1);
  assert.equal(scorecard.avgTriageSeconds, 303);
});

test('buildThreatIntelForLogs retrieves IP reputation, domain age, and malicious signatures for visible logs', () => {
  const e1 = new SOCEngine(generateShiftData(42, 'tier1'));
  const ev1 = e1.getAlertEvidence('ALT-001');
  const intel1 = buildThreatIntelForLogs(ev1.signinLogs, ev1.activityLogs);
  assert.equal(intel1.ips[0].ip, '45.142.212.19');
  assert.equal(intel1.ips[0].riskLevel, 'Malicious');
  assert.ok(intel1.ips[0].abuseConfidencePct >= 90);
  assert.ok(intel1.domains.some((d) => d.domain === 'northstar.corp' && d.domainAgeDays === 2940));
  assert.ok(intel1.signatures.some((s) => s.signatureId === 'SIG-AUTH-104'));

  // Tier 3 ALT-002 includes relay.example (4-day-old domain), MFA fatigue, inbox_rule_created, and MailSync Pro OAuth consent
  const e3 = new SOCEngine(generateShiftData(42, 'tier3'));
  const ev3 = e3.getAlertEvidence('ALT-002');
  const intel3 = buildThreatIntelForLogs(ev3.signinLogs, ev3.activityLogs);
  const relayDomain = intel3.domains.find((d) => d.domain === 'relay.example');
  assert.ok(relayDomain);
  assert.equal(relayDomain.domainAgeDays, 4);
  assert.equal(relayDomain.riskLevel, 'Malicious');
  assert.ok(intel3.signatures.some((s) => s.signatureId === 'SIG-PER-501'));
  assert.ok(intel3.signatures.some((s) => s.signatureId === 'SIG-PER-508'));
});

test('serializeSessionState and parseAndValidateSessionJson round-trip and reject invalid payloads', () => {
  const t2 = generateShiftData(45, 'tier2');
  const graded = gradeSubmission({
    alertId: 'ALT-004',
    userVerdict: 'True Positive',
    userSeverity: 'Critical',
    userAction: 'Escalate to Tier 2 & Revoke Sessions / Disable Account',
    handoverNote:
      'david.kim@northstar.corp from 103.149.28.77 bulk_export HR_Employee_SSN_Compensation_2026.csv.',
    answerKey: t2.answerKey,
    elapsedSeconds: 95,
    targetSlaSeconds: 300,
  });

  const exportNow = 1_764_250_000_000;
  const jsonText = serializeSessionState({
    shiftSeed: 45,
    difficulty: 'tier2',
    selectedAlertId: 'ALT-002',
    submissions: { 'ALT-004': graded },
    alertStartTimes: {
      'ALT-004': exportNow - 95_000,
      'ALT-002': exportNow - 42_000,
    },
    nowMs: exportNow,
  });

  const importNow = exportNow + 500_000;
  const restored = parseAndValidateSessionJson(jsonText, importNow);
  assert.equal(restored.ok, true);
  if (restored.ok) {
    assert.equal(restored.state.shiftSeed, 45);
    assert.equal(restored.state.difficulty, 'tier2');
    assert.equal(restored.state.selectedAlertId, 'ALT-002');
    assert.equal(restored.state.submissions['ALT-004'].totalScore, 100);
    // In-progress timer preserves 42 seconds elapsed; unstarted ALT-001 remains undefined
    assert.equal(restored.state.alertStartTimes['ALT-002'], importNow - 42_000);
    assert.equal(restored.state.alertStartTimes['ALT-001'], undefined);
  }

  assert.equal(parseAndValidateSessionJson('not json').ok, false);
  assert.equal(
    parseAndValidateSessionJson(JSON.stringify({ schemaVersion: 99 })).ok,
    false,
  );
  assert.equal(
    parseAndValidateSessionJson(
      JSON.stringify({
        schemaVersion: 1,
        shiftSeed: 42,
        difficulty: 'tier99',
        submissions: {},
      }),
    ).ok,
    false,
  );
});

test('SavedAttempt archive export and unified single-session/archive import work seamlessly', () => {
  const t1 = generateShiftData(42, 'tier1');
  const g1 = gradeSubmission({
    alertId: 'ALT-001',
    userVerdict: 'True Positive',
    userSeverity: 'Medium',
    userAction: 'Block Malicious IP & Monitor User',
    handoverNote:
      '45.142.212.19 brute force against noah.brooks@northstar.corp with InvalidPassword.',
    answerKey: t1.answerKey,
    elapsedSeconds: 50,
    targetSlaSeconds: 240,
  });

  const attempt = createSavedAttempt({
    shiftDate: t1.shiftDate,
    shiftSeed: 42,
    difficulty: 'tier1',
    difficultyLabel: t1.difficultyLabel,
    selectedAlertId: 'ALT-001',
    totalAlerts: 4,
    submissions: { 'ALT-001': g1 },
    alertStartTimes: {},
    nowMs: 1_764_250_000_000,
  });

  // 1. Archive round-trip
  const archiveJson = serializeSavedAttemptsArchive([attempt]);
  const importedArchive = parseSavedAttemptsImport(archiveJson);
  assert.equal(importedArchive.ok, true);
  if (importedArchive.ok) {
    assert.equal(importedArchive.attempts.length, 1);
    assert.equal(importedArchive.attempts[0].scorecard.averageScore, 100);
    assert.equal(importedArchive.attempts[0].shiftSeed, 42);
  }

  // 2. Single-session JSON imported into SavedAttempts list
  const singleSessionJson = exportAttemptAsSessionJson(attempt);
  const importedSingle = parseSavedAttemptsImport(singleSessionJson);
  assert.equal(importedSingle.ok, true);
  if (importedSingle.ok) {
    assert.equal(importedSingle.attempts.length, 1);
    assert.equal(importedSingle.attempts[0].submissions['ALT-001'].totalScore, 100);
  }
});
