import { KNOWLEDGE_BASE } from './knowledgeBase';
import type {
  ActivityLog,
  AlertRecord,
  IpIntel,
  SeverityLevel,
  ShiftDataset,
  SignInLog,
  UserProfile,
} from './types';

export interface UserPivotResult {
  profile: UserProfile | undefined;
  signinLogs: SignInLog[];
  activityLogs: ActivityLog[];
}

export interface IpPivotResult {
  intel: IpIntel | undefined;
  signinLogs: SignInLog[];
  activityLogs: ActivityLog[];
}

export class SOCEngine {
  readonly dataset: ShiftDataset;
  readonly usersByUpn: Map<string, UserProfile>;
  readonly ipIntelByIp: Map<string, IpIntel>;
  readonly alerts: AlertRecord[];

  constructor(dataset: ShiftDataset) {
    this.dataset = dataset;
    this.usersByUpn = new Map(
      KNOWLEDGE_BASE.users.map((u) => [u.user_upn, u]),
    );
    this.ipIntelByIp = new Map(
      KNOWLEDGE_BASE.ip_intel.map((ip) => [ip.ip, ip]),
    );
    this.alerts = this.detectAndGroupAlerts();
  }

  private addIfPresent(
    alerts: AlertRecord[],
    flag: string,
    ruleId: string,
    ruleName: string,
    severity: SeverityLevel,
    buildSummary: (rows: SignInLog[], acts: ActivityLog[]) => string,
    opts?: { includeUserWindow?: boolean; multiUser?: boolean },
  ) {
    const { signinLogs, activityLogs } = this.dataset;
    const rows = signinLogs.filter((r) => r.risk_flag.includes(flag));
    if (rows.length === 0) return;

    const alertId = `ALT-${String(alerts.length + 1).padStart(3, '0')}`;
    const first = rows[0];
    const last = rows[rows.length - 1];

    let relSi = rows;
    if (opts?.includeUserWindow) {
      const targetMs = Date.parse(first.timestamp);
      relSi = signinLogs.filter((r) => {
        const ms = Date.parse(r.timestamp);
        return (
          r.user_upn === first.user_upn &&
          ms >= targetMs - 45 * 60_000 &&
          ms <= targetMs + 60 * 60_000
        );
      });
    }

    const relAct = opts?.multiUser
      ? activityLogs.filter((a) => a.source_ip === first.source_ip)
      : activityLogs.filter(
          (a) =>
            a.user_upn === first.user_upn && a.source_ip === first.source_ip,
        );

    const uniqueUsers = new Set(rows.map((r) => r.user_upn)).size;
    const primaryUser = opts?.multiUser
      ? `Multiple (${uniqueUsers} accounts)`
      : first.user_upn;

    let targetSlaSeconds: number;
    if (ruleId.startsWith('RULE-3')) {
      targetSlaSeconds = 360;
    } else if (ruleId.startsWith('RULE-2')) {
      targetSlaSeconds = 300;
    } else {
      targetSlaSeconds =
        severity === 'High' || severity === 'Critical' ? 180 : 240;
    }

    alerts.push({
      alert_id: alertId,
      rule_id: ruleId,
      rule_name: ruleName,
      detected_at: last.timestamp,
      primary_user: primaryUser,
      primary_ip: first.source_ip,
      preliminary_severity: severity,
      target_sla_seconds: targetSlaSeconds,
      event_count: relSi.length + relAct.length,
      trigger_summary: buildSummary(rows, relAct),
      related_signin_ids: relSi.map((r) => r.event_id),
      related_activity_ids: relAct.map((a) => a.activity_id),
    });
  }

  private detectAndGroupAlerts(): AlertRecord[] {
    const alerts: AlertRecord[] = [];

    // Tier 1 rules
    this.addIfPresent(
      alerts,
      'T1_BruteForceFailedOnly',
      'RULE-101',
      'Single-IP Brute Force (Failed Attempts)',
      'Medium',
      (r) =>
        `${r.length} failed password attempts against ${r[0].user_upn} from ${r[0].source_ip}.`,
    );
    this.addIfPresent(
      alerts,
      'T1_BruteForceEventualSuccess',
      'RULE-102',
      'Single-IP Brute Force Followed by Success',
      'High',
      (r, acts) =>
        `${r[0].source_ip} hit ${r[0].user_upn} with failed logins ending in Success (${acts.length} post-auth events).`,
    );
    this.addIfPresent(
      alerts,
      'T1_ImpossibleTravel',
      'RULE-103',
      'Impossible Travel & Anomalous Proxy',
      'High',
      (r) =>
        `${r[0].user_upn} authenticated from ${r[0].city}, ${r[0].country} (${r[0].source_ip}) minutes after a domestic login.`,
      { includeUserWindow: true },
    );
    this.addIfPresent(
      alerts,
      'T1_BenignSessionTrigger',
      'RULE-104',
      'High-Sensitivity Session Anomaly',
      'Low',
      (r) =>
        `Baseline session anomaly flagged for ${r[0].user_upn} from ${r[0].source_ip}.`,
    );

    // Tier 2 rules
    this.addIfPresent(
      alerts,
      'T2_CorpVpnImpossibleTravel',
      'RULE-201',
      'Cross-Country Rapid Session (Impossible Travel)',
      'Medium',
      (r) =>
        `${r[0].user_upn} authenticated from ${r[0].city}, ${r[0].country} (${r[0].source_ip}) shortly after a US login.`,
      { includeUserWindow: true },
    );
    this.addIfPresent(
      alerts,
      'T2_UnfamiliarCountryTravel',
      'RULE-202',
      'Sign-In from Unfamiliar Country',
      'Medium',
      (r) =>
        `${r[0].user_upn} signed in from ${r[0].city}, ${r[0].country} (${r[0].source_ip}).`,
    );
    this.addIfPresent(
      alerts,
      'T2_OffHoursServiceAccount',
      'RULE-203',
      'Off-Hours Service_Account Activity',
      'Low',
      (r) =>
        `Service_Account ${r[0].user_upn} authenticated at ${r[0].timestamp} from ${r[0].source_ip}.`,
    );
    this.addIfPresent(
      alerts,
      'T2_SubtleSessionAnomaly',
      'RULE-204',
      'Subtle External Session Anomaly',
      'Medium',
      (r) =>
        `Subtle external session observed for ${r[0].user_upn} from ${r[0].source_ip}. Pivot to activity_logs.csv to verify post-auth actions.`,
    );

    // Tier 3 rules
    this.addIfPresent(
      alerts,
      'T3_LowAndSlowSpray',
      'RULE-301',
      'Low-and-Slow Distributed Password Spray',
      'Medium',
      (r) =>
        `${r[0].source_ip} spread ${r.length} failed logins across ${new Set(r.map((x) => x.user_upn)).size} accounts over ~2.5 hours.`,
      { multiUser: true },
    );
    this.addIfPresent(
      alerts,
      'T3_MFAFatigue',
      'RULE-302',
      'MFA Fatigue Burst Followed by Auth',
      'High',
      (r) =>
        `${r.length} rapid MFA events (mfa_denied burst -> Success) for ${r[0].user_upn} from ${r[0].source_ip}.`,
    );
    this.addIfPresent(
      alerts,
      'T3_PrivilegedCloudHijack',
      'RULE-303',
      'Privileged IT_Admin AWS_Console Session Anomaly',
      'High',
      (r) =>
        `IT_Admin ${r[0].user_upn} accessed ${r[0].app_name} from ${r[0].source_ip} with Bypassed_SessionToken.`,
    );

    return alerts;
  }

  getAlert(alertId: string): AlertRecord | undefined {
    return this.alerts.find((a) => a.alert_id === alertId);
  }

  getAlertEvidence(alertId: string): {
    signinLogs: SignInLog[];
    activityLogs: ActivityLog[];
  } {
    const alert = this.getAlert(alertId);
    if (!alert) return { signinLogs: [], activityLogs: [] };
    const siSet = new Set(alert.related_signin_ids);
    const actSet = new Set(alert.related_activity_ids);
    return {
      signinLogs: this.dataset.signinLogs.filter((r) => siSet.has(r.event_id)),
      activityLogs: this.dataset.activityLogs.filter((a) =>
        actSet.has(a.activity_id),
      ),
    };
  }

  lookupUser(userUpn: string): UserPivotResult {
    return {
      profile: this.usersByUpn.get(userUpn),
      signinLogs: this.dataset.signinLogs.filter((r) => r.user_upn === userUpn),
      activityLogs: this.dataset.activityLogs.filter(
        (a) => a.user_upn === userUpn,
      ),
    };
  }

  lookupIp(sourceIp: string): IpPivotResult {
    return {
      intel: this.ipIntelByIp.get(sourceIp),
      signinLogs: this.dataset.signinLogs.filter(
        (r) => r.source_ip === sourceIp,
      ),
      activityLogs: this.dataset.activityLogs.filter(
        (a) => a.source_ip === sourceIp,
      ),
    };
  }

  filterSigninLogs(query: string, statusFilter: string): SignInLog[] {
    const q = query.trim().toLowerCase();
    return this.dataset.signinLogs.filter((row) => {
      if (statusFilter !== 'All' && row.status !== statusFilter) return false;
      if (!q) return true;
      return Object.values(row).some((val) =>
        String(val).toLowerCase().includes(q),
      );
    });
  }

  filterActivityLogs(query: string, statusFilter: string): ActivityLog[] {
    const q = query.trim().toLowerCase();
    return this.dataset.activityLogs.filter((row) => {
      if (statusFilter !== 'All' && row.status !== statusFilter) return false;
      if (!q) return true;
      return Object.values(row).some((val) =>
        String(val).toLowerCase().includes(q),
      );
    });
  }
}
