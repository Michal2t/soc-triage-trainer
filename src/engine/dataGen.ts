import { KNOWLEDGE_BASE } from './knowledgeBase';
import type {
  ActivityLog,
  AnswerKey,
  DifficultyTier,
  ShiftDataset,
  SignInLog,
} from './types';

export const DIFFICULTY_LABELS: Record<DifficultyTier, string> = {
  tier1: 'Tier 1: Foundational',
  tier2: 'Tier 2: Gray-Area & Pivot',
  tier3: 'Tier 3: Stealth & Persistence',
};

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pickOne<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function formatUtcIso(ms: number): string {
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function generateShiftData(
  seed = 42,
  difficulty: DifficultyTier = 'tier1',
): ShiftDataset {
  const rng = createRng(seed);
  const ipIntelMap = new Map(KNOWLEDGE_BASE.ip_intel.map((i) => [i.ip, i]));

  const baseDayMs =
    Date.UTC(2026, 10, 26, 0, 0, 0) + (seed % 7) * 24 * 60 * 60 * 1000;
  const shiftDate = formatUtcIso(baseDayMs).slice(0, 10);

  const signinLogs: SignInLog[] = [];
  const activityLogs: ActivityLog[] = [];
  const answerKey: AnswerKey = {
    shift_seed: seed,
    difficulty,
    difficulty_label: DIFFICULTY_LABELS[difficulty],
    shift_date: shiftDate,
    alerts: {},
  };

  let signinCounter = 1;
  let activityCounter = 1;

  const addSignin = (
    tsMs: number,
    userUpn: string,
    sourceIp: string,
    deviceOs: string,
    browser: string,
    appName: string,
    status: 'Success' | 'Failure',
    mfaResult: string,
    failureReason: string,
    riskFlag: string,
  ): string => {
    const intel = ipIntelMap.get(sourceIp);
    const eventId = `SI-${String(signinCounter).padStart(4, '0')}`;
    signinCounter += 1;
    signinLogs.push({
      event_id: eventId,
      timestamp: formatUtcIso(tsMs),
      user_upn: userUpn,
      source_ip: sourceIp,
      country: intel?.country ?? 'US',
      city: intel?.city ?? 'Unknown',
      device_os: deviceOs,
      browser,
      app_name: appName,
      status,
      mfa_result: mfaResult,
      failure_reason: failureReason,
      risk_flag: riskFlag,
    });
    return eventId;
  };

  const addActivity = (
    tsMs: number,
    userUpn: string,
    sourceIp: string,
    workload: string,
    operation: string,
    targetResource: string,
    details: string,
    status: 'Success' | 'Failure' = 'Success',
  ): string => {
    const activityId = `ACT-${String(activityCounter).padStart(4, '0')}`;
    activityCounter += 1;
    activityLogs.push({
      activity_id: activityId,
      timestamp: formatUtcIso(tsMs),
      user_upn: userUpn,
      source_ip: sourceIp,
      workload,
      operation,
      target_resource: targetResource,
      details,
      status,
    });
    return activityId;
  };

  const normalIpByUser: Record<string, string> = {
    'elena.vance@northstar.corp': '73.165.42.18',
    'marcus.chen@northstar.corp': '66.214.88.12',
    'priya.nair@northstar.corp': '98.116.54.31',
    'david.kim@northstar.corp': '72.48.110.5',
    'sophia.martinez@northstar.corp': '198.51.100.24',
    'liam.oconnor@northstar.corp': '203.0.113.40',
    'hannah.weber@northstar.corp': '80.147.33.19',
    'noah.brooks@northstar.corp': '172.58.44.91',
    'amara.okafor@northstar.corp': '198.51.100.24',
    'lucas.silva@northstar.corp': '198.51.100.24',
    'claire.dubois@northstar.corp': '198.51.100.24',
  };

  const routineApps = [
    'Microsoft 365',
    'SharePoint Online',
    'Microsoft Teams',
    'Exchange Online',
  ];
  const routineDevices = [
    ['Windows 11 (Managed)', 'Edge 130'],
    ['macOS 15 (Managed)', 'Chrome 131'],
    ['Windows 11 (Managed)', 'Chrome 131'],
  ] as const;
  const routineOps = [
    ['SharePoint', 'FileAccessed', 'Q4_Roadmap_Draft.docx', 'Read document via browser'],
    ['Teams', 'MessageSent', 'Engineering-General', 'Posted channel update'],
    ['Exchange', 'MailItemsAccessed', 'Inbox', 'Routine mail sync'],
    ['SharePoint', 'FileModified', 'Sprint_Planning_Notes.xlsx', 'Updated sheet row'],
  ] as const;

  const humanUsers = KNOWLEDGE_BASE.users.filter(
    (u) => u.role !== 'Service_Account',
  );

  for (let i = 0; i < 135; i += 1) {
    const user = pickOne(rng, humanUsers);
    if (user.user_upn === 'priya.nair@northstar.corp') continue;
    const tsMs =
      baseDayMs +
      (randInt(rng, 7, 21) * 3600 + randInt(rng, 0, 59) * 60 + randInt(rng, 0, 59)) * 1000;
    const ip = normalIpByUser[user.user_upn] ?? '198.51.100.24';
    const [osName, browser] = pickOne(rng, routineDevices);
    const app = pickOne(rng, routineApps);
    addSignin(
      tsMs,
      user.user_upn,
      ip,
      osName,
      browser,
      app,
      'Success',
      'Passed',
      'None',
      'None',
    );
    if (rng() < 0.55) {
      const [wl, op, target, details] = pickOne(rng, routineOps);
      addActivity(
        tsMs + randInt(rng, 2, 16) * 60 * 1000,
        user.user_upn,
        ip,
        wl,
        op,
        target,
        details,
      );
    }
  }

  const MIN = 60 * 1000;
  const HR = 60 * MIN;

  if (difficulty === 'tier1') {
    // T1-1: Single-IP Brute Force (Failed-Only)
    const t1 = baseDayMs + 8 * HR + (15 + (seed % 15)) * MIN;
    const bfIp = '45.142.212.19';
    const noahUpn = 'noah.brooks@northstar.corp';
    for (let i = 0; i < 10; i += 1) {
      addSignin(
        t1 + i * 35 * 1000,
        noahUpn,
        bfIp,
        'Linux',
        'Python-Requests/2.31',
        'Microsoft 365',
        'Failure',
        'Not_Required',
        'InvalidPassword',
        'T1_BruteForceFailedOnly',
      );
    }
    answerKey.alerts['ALT-001'] = {
      alert_id: 'ALT-001',
      scenario: 'Single-IP Brute Force (Failed-Only)',
      verdict: 'True Positive',
      severity: 'Medium',
      recommended_action: 'Block Malicious IP & Monitor User',
      nist_phase: 'Detect (DE.CM-01) -> Respond (RS.MI-01)',
      required_entities: [noahUpn, bfIp, 'InvalidPassword'],
      summary_points: [
        `Known malicious host ${bfIp} (Moscow, RU) generated 10 rapid InvalidPassword attempts against ${noahUpn}.`,
        'All 10 attempts failed at the authentication boundary with zero activity_logs entries.',
        `Block ${bfIp} and monitor ${noahUpn} for follow-on attempts.`,
      ],
    };

    // T1-2: Brute Force Eventual Success + bulk_export
    const t2 = baseDayMs + 11 * HR + (10 + (seed % 15)) * MIN;
    const torIp = '185.220.101.44';
    const davidUpn = 'david.kim@northstar.corp';
    for (let i = 0; i < 7; i += 1) {
      addSignin(
        t2 + i * MIN,
        davidUpn,
        torIp,
        'Linux',
        'Tor Browser 13',
        'Legacy Auth Endpoint',
        'Failure',
        'Not_Required',
        'InvalidPassword',
        'T1_BruteForceEventualSuccess',
      );
    }
    addSignin(
      t2 + 8 * MIN,
      davidUpn,
      torIp,
      'Linux',
      'Tor Browser 13',
      'Legacy Auth Endpoint',
      'Success',
      'Not_Required',
      'None',
      'T1_BruteForceEventualSuccess',
    );
    addActivity(
      t2 + 12 * MIN,
      davidUpn,
      torIp,
      'SharePoint',
      'bulk_export',
      'Employee_Benefits_Export.csv',
      'Exported 640 employee benefit rows from HR SharePoint site',
    );
    answerKey.alerts['ALT-002'] = {
      alert_id: 'ALT-002',
      scenario: 'Brute Force Eventual Success + bulk_export',
      verdict: 'True Positive',
      severity: 'High',
      recommended_action: 'Escalate to Tier 2 & Revoke Sessions / Disable Account',
      nist_phase: 'Detect (DE.AE-04) -> Respond (RS.MA-03 / RS.MI-01)',
      required_entities: [davidUpn, torIp, 'bulk_export'],
      summary_points: [
        `Tor exit node ${torIp} ran 7 InvalidPassword attempts against ${davidUpn} before achieving a Success login via Legacy Auth.`,
        'Pivot to activity_logs.csv confirms immediate SharePoint bulk_export of Employee_Benefits_Export.csv.',
        'Escalate to Tier 2, revoke sessions, disable account, and block legacy auth.',
      ],
    };

    // T1-3: Textbook Impossible Travel + Obvious Malicious bulk_export
    const t3 = baseDayMs + 14 * HR + (5 + (seed % 15)) * MIN;
    const elenaUpn = 'elena.vance@northstar.corp';
    const proxyIp = '194.26.135.82';
    addSignin(
      t3,
      elenaUpn,
      '73.165.42.18',
      'Windows 11 (Managed)',
      'Edge 130',
      'Microsoft 365',
      'Success',
      'Passed',
      'None',
      'None',
    );
    addSignin(
      t3 + 18 * MIN,
      elenaUpn,
      proxyIp,
      'Linux',
      'Firefox 128',
      'SharePoint Online',
      'Success',
      'Bypassed_SessionToken',
      'None',
      'T1_ImpossibleTravel,AnonymousProxy',
    );
    addActivity(
      t3 + 22 * MIN,
      elenaUpn,
      proxyIp,
      'SharePoint',
      'bulk_export',
      'Q4_Wire_Transfers.xlsx',
      'Malicious bulk_export of 580 finance archive files (142 MB)',
    );
    answerKey.alerts['ALT-003'] = {
      alert_id: 'ALT-003',
      scenario: 'Textbook Impossible Travel + Malicious bulk_export',
      verdict: 'True Positive',
      severity: 'Critical',
      recommended_action: 'Escalate to Tier 2 & Revoke Sessions / Disable Account',
      nist_phase: 'Detect (DE.AE-04) -> Respond (RS.MA-03 / RS.MI-01)',
      required_entities: [elenaUpn, proxyIp, 'bulk_export', 'Q4_Wire_Transfers.xlsx'],
      summary_points: [
        `${elenaUpn} (VP of Finance, VIP) signed in from Chicago (73.165.42.18) and 18 minutes later from Amsterdam proxy ${proxyIp}.`,
        'Post-auth activity confirms obvious malicious bulk_export of Q4_Wire_Transfers.xlsx.',
        'Immediate Tier 2 escalation, token revocation, and account disablement required.',
      ],
    };

    // T1-4: Clean Benign Activity
    const t4 = baseDayMs + 16 * HR + (30 + (seed % 15)) * MIN;
    const sophiaUpn = 'sophia.martinez@northstar.corp';
    const corpIp = '198.51.100.24';
    addSignin(
      t4,
      sophiaUpn,
      corpIp,
      'Windows 11 (Managed)',
      'Edge 130',
      'SharePoint Online',
      'Success',
      'Passed',
      'None',
      'T1_BenignSessionTrigger',
    );
    addActivity(
      t4 + 6 * MIN,
      sophiaUpn,
      corpIp,
      'SharePoint',
      'FileAccessed',
      'Board_Minutes_Review.docx',
      'Routine single-file read from managed Legal workstation',
    );
    answerKey.alerts['ALT-004'] = {
      alert_id: 'ALT-004',
      scenario: 'Clean Benign Corporate Activity',
      verdict: 'False Positive',
      severity: 'Informational',
      recommended_action: 'Tune Detection Rule / Close as False Positive',
      nist_phase: 'Detect (DE.CM-06) -> Respond (RS.AN-03)',
      required_entities: [sophiaUpn, corpIp, 'Board_Minutes_Review.docx'],
      summary_points: [
        `${sophiaUpn} logged in from Benign Corporate HQ VPN ${corpIp} on a managed device with Passed MFA.`,
        'Activity logs show only routine single-file access to Board_Minutes_Review.docx.',
        'Close as False Positive and tune threshold sensitivity.',
      ],
    };
  } else if (difficulty === 'tier2') {
    // T2-1: Corporate VPN "Impossible Travel" (FP once IP is checked)
    const t1 = baseDayMs + 9 * HR + (10 + (seed % 15)) * MIN;
    const amaraUpn = 'amara.okafor@northstar.corp';
    const hqIp = '198.51.100.24';
    const euIp = '203.0.113.40';
    addSignin(
      t1,
      amaraUpn,
      hqIp,
      'macOS 15 (Managed)',
      'Chrome 131',
      'Microsoft 365',
      'Success',
      'Passed',
      'None',
      'None',
    );
    addSignin(
      t1 + 14 * MIN,
      amaraUpn,
      euIp,
      'macOS 15 (Managed)',
      'Chrome 131',
      'SharePoint Online',
      'Success',
      'Passed',
      'None',
      'T2_CorpVpnImpossibleTravel',
    );
    addActivity(
      t1 + 19 * MIN,
      amaraUpn,
      euIp,
      'SharePoint',
      'FileAccessed',
      'Cloud_Failover_Runbook.md',
      'Reviewed infrastructure runbook while connected to London corporate VPN',
    );
    answerKey.alerts['ALT-001'] = {
      alert_id: 'ALT-001',
      scenario: 'Corporate VPN Impossible Travel (False Positive)',
      verdict: 'False Positive',
      severity: 'Informational',
      recommended_action: 'Tune Detection Rule / Close as False Positive',
      nist_phase: 'Detect (DE.AE-03) -> Respond (RS.AN-03)',
      required_entities: [amaraUpn, euIp, 'Corporate'],
      summary_points: [
        `${amaraUpn} triggered impossible travel between Chicago (${hqIp}) and London (${euIp}) 14 minutes apart.`,
        'IP Threat Intel confirms both IPs belong to Northstar Benign Corporate VPN gateways, with Passed MFA on a managed device.',
        'Close as False Positive and exclude corporate VPN egress ranges from impossible-travel alerting.',
      ],
    };

    // T2-2: Authorized Business Traveler (Managed device + MFA + approved_travel -> BTP)
    const t2 = baseDayMs + 12 * HR + (15 + (seed % 15)) * MIN;
    const priyaUpn = 'priya.nair@northstar.corp';
    const tokyoIp = '210.148.92.14';
    addSignin(
      t2,
      priyaUpn,
      tokyoIp,
      'macOS 15 (Managed)',
      'Chrome 131',
      'SharePoint Online',
      'Success',
      'Passed',
      'None',
      'T2_UnfamiliarCountryTravel',
    );
    addActivity(
      t2 + 8 * MIN,
      priyaUpn,
      tokyoIp,
      'SharePoint',
      'FileAccessed',
      'APAC_Partner_Deck.pptx',
      'Opened sales presentation from managed laptop',
    );
    addActivity(
      t2 + 19 * MIN,
      priyaUpn,
      tokyoIp,
      'Teams',
      'MeetingJoined',
      'APAC Q4 Partner Sync',
      'Joined scheduled calendar meeting',
    );
    answerKey.alerts['ALT-002'] = {
      alert_id: 'ALT-002',
      scenario: 'Authorized Business Traveler (Benign Positive)',
      verdict: 'Benign Positive',
      severity: 'Low',
      recommended_action: 'Confirm with User / Close as Benign Positive',
      nist_phase: 'Detect (DE.AE-03) -> Respond (RS.MA-02 / RS.AN-03)',
      required_entities: [priyaUpn, tokyoIp, 'Tokyo'],
      summary_points: [
        `${priyaUpn} logged in from Tokyo, JP (${tokyoIp}, Clean ISP) on a managed device with Passed MFA.`,
        'User Directory lists approved_travel: Tokyo, JP (Nov 25 - Nov 30) and activity_logs show routine APAC_Partner_Deck.pptx access.',
        'Confirm briefly if needed and close as Benign Positive.',
      ],
    };

    // T2-3: Off-hours Service_Account routine activity (BTP)
    const t3 = baseDayMs + 2 * HR + (15 + (seed % 20)) * MIN;
    const svcUpn = 'svc-backup@northstar.corp';
    const svcIp = '10.40.12.99';
    addSignin(
      t3,
      svcUpn,
      svcIp,
      'Linux (Managed Server)',
      'BackupAgent/4.2',
      'SharePoint Backup API',
      'Success',
      'Not_Required',
      'None',
      'T2_OffHoursServiceAccount',
    );
    addActivity(
      t3 + 4 * MIN,
      svcUpn,
      svcIp,
      'SharePoint',
      'BackupSnapshotSync',
      'Nightly_DB_Archive',
      'Scheduled 02:00 UTC Service_Account incremental backup completed',
    );
    answerKey.alerts['ALT-003'] = {
      alert_id: 'ALT-003',
      scenario: 'Off-Hours Service_Account Routine Activity (Benign Positive)',
      verdict: 'Benign Positive',
      severity: 'Low',
      recommended_action: 'Confirm with User / Close as Benign Positive',
      nist_phase: 'Detect (DE.AE-03) -> Respond (RS.MA-02)',
      required_entities: [svcUpn, svcIp, 'BackupSnapshotSync'],
      summary_points: [
        `Service_Account ${svcUpn} authenticated at 02:15 UTC from authorized internal host ${svcIp}.`,
        'Activity logs confirm routine scheduled BackupSnapshotSync on Nightly_DB_Archive matching its maintenance window.',
        'Close as Benign Positive.',
      ],
    };

    // T2-4: Subtle login + HR bulk_export visible only via activity_logs pivot
    const t4 = baseDayMs + 15 * HR + (20 + (seed % 15)) * MIN;
    const hrUpn = 'david.kim@northstar.corp';
    const vpsIp = '103.149.28.77';
    addSignin(
      t4,
      hrUpn,
      vpsIp,
      'Windows 11',
      'Chrome 131',
      'Microsoft 365',
      'Success',
      'Passed',
      'None',
      'T2_SubtleSessionAnomaly',
    );
    addActivity(
      t4 + 9 * MIN,
      hrUpn,
      vpsIp,
      'SharePoint',
      'bulk_export',
      'HR_Employee_SSN_Compensation_2026.csv',
      'Exported 1,420 sensitive HR employee compensation and SSN records',
    );
    answerKey.alerts['ALT-004'] = {
      alert_id: 'ALT-004',
      scenario: 'Subtle Login + HR bulk_export (Cross-Log Pivot)',
      verdict: 'True Positive',
      severity: 'Critical',
      recommended_action: 'Escalate to Tier 2 & Revoke Sessions / Disable Account',
      nist_phase: 'Detect (DE.AE-04 / DE.AE-06) -> Respond (RS.MA-03 / RS.MI-01)',
      required_entities: [
        hrUpn,
        vpsIp,
        'bulk_export',
        'HR_Employee_SSN_Compensation_2026.csv',
      ],
      summary_points: [
        `${hrUpn} (HR Operations Lead) had a single subtle Success sign-in from unmanaged Singapore VPS ${vpsIp}.`,
        'Pivoting to activity_logs.csv reveals an unauthorized HR bulk_export of HR_Employee_SSN_Compensation_2026.csv (1,420 records).',
        'Immediately escalate to Tier 2, revoke sessions, and disable account.',
      ],
    };
  } else {
    // tier3
    // T3-1: Low-and-slow Password Spray (1-2 failed attempts per user across 9 accounts from one VPS IP)
    const t1 = baseDayMs + 7 * HR + (20 + (seed % 15)) * MIN;
    const sprayIp = '185.156.73.54';
    const sprayTargets = [
      'elena.vance@northstar.corp',
      'marcus.chen@northstar.corp',
      'david.kim@northstar.corp',
      'sophia.martinez@northstar.corp',
      'liam.oconnor@northstar.corp',
      'hannah.weber@northstar.corp',
      'noah.brooks@northstar.corp',
      'amara.okafor@northstar.corp',
      'lucas.silva@northstar.corp',
    ];
    sprayTargets.forEach((targetUpn, idx) => {
      const attempts = idx % 3 === 0 ? 2 : 1;
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        addSignin(
          t1 + (idx * 16 + attempt * 4) * MIN,
          targetUpn,
          sprayIp,
          'Windows 11',
          'Edge 130',
          'Microsoft 365',
          'Failure',
          'Not_Required',
          'InvalidPassword',
          'T3_LowAndSlowSpray',
        );
      }
    });
    answerKey.alerts['ALT-001'] = {
      alert_id: 'ALT-001',
      scenario: 'Low-and-Slow Password Spray (9 Accounts)',
      verdict: 'True Positive',
      severity: 'Medium',
      recommended_action: 'Block Malicious IP & Monitor User',
      nist_phase: 'Detect (DE.CM-01 / DE.AE-06) -> Respond (RS.MI-01)',
      required_entities: [sprayIp, 'InvalidPassword', 'Spray'],
      summary_points: [
        `Unmanaged Cloud VPS ${sprayIp} spaced 1-2 InvalidPassword attempts per user across 9 Northstar accounts over ~2.5 hours to evade per-user lockout.`,
        'All attempts failed at authentication with zero activity_logs entries from this IP.',
        `Block ${sprayIp} and monitor targeted users.`,
      ],
    };

    // T3-2: MFA Fatigue (mfa_denied burst -> Success + inbox_rule_created & oauth_app_consent)
    const t2 = baseDayMs + 13 * HR + (10 + (seed % 15)) * MIN;
    const marcusUpn = 'marcus.chen@northstar.corp';
    const nlIp = '194.26.135.82';
    for (let i = 0; i < 6; i += 1) {
      addSignin(
        t2 + i * MIN,
        marcusUpn,
        nlIp,
        'Windows 10',
        'Chrome 129',
        'Microsoft 365',
        'Failure',
        'mfa_denied',
        'mfa_denied',
        'T3_MFAFatigue',
      );
    }
    addSignin(
      t2 + 7 * MIN,
      marcusUpn,
      nlIp,
      'Windows 10',
      'Chrome 129',
      'Microsoft 365',
      'Success',
      'Passed',
      'None',
      'T3_MFAFatigue',
    );
    addActivity(
      t2 + 11 * MIN,
      marcusUpn,
      nlIp,
      'Exchange',
      'inbox_rule_created',
      'AutoArchiveExternal',
      'Silently forwards security alert notifications to external-drop@relay.example',
    );
    addActivity(
      t2 + 13 * MIN,
      marcusUpn,
      nlIp,
      'EntraID',
      'oauth_app_consent',
      'MailSync Pro (Unverified App)',
      'Granted Mail.Read, Files.Read.All, offline_access',
    );
    answerKey.alerts['ALT-002'] = {
      alert_id: 'ALT-002',
      scenario: 'MFA Fatigue + Persistence (inbox_rule_created & oauth_app_consent)',
      verdict: 'True Positive',
      severity: 'High',
      recommended_action: 'Escalate to Tier 2 & Revoke Sessions / Disable Account',
      nist_phase: 'Detect (DE.AE-04) -> Respond (RS.MA-03 / RS.MI-01)',
      required_entities: [
        marcusUpn,
        nlIp,
        'inbox_rule_created',
        'oauth_app_consent',
      ],
      summary_points: [
        `${marcusUpn} received a burst of 6 mfa_denied events from Amsterdam proxy ${nlIp} before a Success login.`,
        'Pivoting to activity_logs.csv reveals stealth persistence: Exchange inbox_rule_created and EntraID oauth_app_consent (MailSync Pro).',
        'Escalate to Tier 2 immediately to revoke sessions, remove the inbox rule and OAuth grant, and reset credentials.',
      ],
    };

    // T3-3: Compromised IT_Admin performing role_privilege_change in AWS_Console
    const t3 = baseDayMs + 17 * HR + (5 + (seed % 15)) * MIN;
    const adminUpn = 'liam.oconnor@northstar.corp';
    const torIp = '185.220.101.44';
    addSignin(
      t3,
      adminUpn,
      torIp,
      'Linux',
      'Tor Browser 13',
      'AWS_Console',
      'Success',
      'Bypassed_SessionToken',
      'None',
      'T3_PrivilegedCloudHijack',
    );
    addActivity(
      t3 + 6 * MIN,
      adminUpn,
      torIp,
      'AWS_Console',
      'role_privilege_change',
      'IAM Role: svc-deploy-temp',
      'Attached AdministratorAccess policy to svc-deploy-temp in production AWS account',
    );
    answerKey.alerts['ALT-003'] = {
      alert_id: 'ALT-003',
      scenario: 'Compromised IT_Admin + AWS_Console role_privilege_change',
      verdict: 'True Positive',
      severity: 'Critical',
      recommended_action: 'Escalate to Tier 2 & Revoke Sessions / Disable Account',
      nist_phase: 'Detect (DE.AE-04) -> Respond (RS.MA-03 / RS.MI-01)',
      required_entities: [
        adminUpn,
        torIp,
        'AWS_Console',
        'role_privilege_change',
      ],
      summary_points: [
        `IT_Admin ${adminUpn} authenticated to AWS_Console from Tor exit node ${torIp} using Bypassed_SessionToken.`,
        'Post-auth AWS_Console logs show role_privilege_change attaching AdministratorAccess to svc-deploy-temp.',
        'Immediate Tier 2 escalation, AWS/Entra session revocation, IT_Admin account disablement, and IAM rollback required.',
      ],
    };
  }

  signinLogs.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  activityLogs.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  return {
    shiftSeed: seed,
    difficulty,
    difficultyLabel: DIFFICULTY_LABELS[difficulty],
    shiftDate,
    signinLogs,
    activityLogs,
    answerKey,
  };
}

function escapeCsvField(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function logsToCsv<T extends object>(rows: T[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]) as Array<keyof T>;
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCsvField(String(row[h]))).join(','));
  }
  return lines.join('\n');
}
