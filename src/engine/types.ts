export type DifficultyTier = 'tier1' | 'tier2' | 'tier3';

export type VerdictOption = 'True Positive' | 'Benign Positive' | 'False Positive';

export type SeverityLevel =
  | 'Informational'
  | 'Low'
  | 'Medium'
  | 'High'
  | 'Critical';

export type ActionOption =
  | 'Escalate to Tier 2 & Revoke Sessions / Disable Account'
  | 'Reset Password, Revoke Tokens & Verify MFA'
  | 'Block Malicious IP & Monitor User'
  | 'Confirm with User / Close as Benign Positive'
  | 'Tune Detection Rule / Close as False Positive';

export interface DetectStep {
  step: string;
  nist_ref: string;
  guidance: string;
}

export interface RespondActionGuide {
  action: ActionOption;
  when_to_use: string;
  nist_ref: string;
  severity_fit: SeverityLevel[];
}

export interface ScenarioGuide {
  tier: string;
  name: string;
  indicators: string;
  verdict: VerdictOption;
  severity: SeverityLevel;
  recommended_action: ActionOption;
}

export interface UserProfile {
  user_upn: string;
  display_name: string;
  department: string;
  role: string;
  home_city: string;
  home_country: string;
  travel_notice: string;
  mfa_method: string;
  risk_tier: string;
}

export interface IpIntel {
  ip: string;
  asn: string;
  city: string;
  country: string;
  reputation: string;
  category: string;
  notes: string;
}

export interface KnowledgeBase {
  metadata: {
    title: string;
    framework: string;
    organization: string;
    version: string;
  };
  nist_playbook: {
    detect_steps: DetectStep[];
    respond_actions: RespondActionGuide[];
    scenario_guides: ScenarioGuide[];
  };
  users: UserProfile[];
  ip_intel: IpIntel[];
}

export interface SignInLog {
  event_id: string;
  timestamp: string;
  user_upn: string;
  source_ip: string;
  country: string;
  city: string;
  device_os: string;
  browser: string;
  app_name: string;
  status: 'Success' | 'Failure';
  mfa_result: string;
  failure_reason: string;
  risk_flag: string;
}

export interface ActivityLog {
  activity_id: string;
  timestamp: string;
  user_upn: string;
  source_ip: string;
  workload: string;
  operation: string;
  target_resource: string;
  details: string;
  status: 'Success' | 'Failure';
}

export interface AlertRecord {
  alert_id: string;
  rule_id: string;
  rule_name: string;
  detected_at: string;
  primary_user: string;
  primary_ip: string;
  preliminary_severity: SeverityLevel;
  target_sla_seconds: number;
  event_count: number;
  trigger_summary: string;
  related_signin_ids: string[];
  related_activity_ids: string[];
}

export interface AnswerKeyEntry {
  alert_id: string;
  scenario: string;
  verdict: VerdictOption;
  severity: SeverityLevel;
  recommended_action: ActionOption;
  nist_phase: string;
  required_entities: string[];
  summary_points: string[];
}

export interface AnswerKey {
  shift_seed: number;
  difficulty: DifficultyTier;
  difficulty_label: string;
  shift_date: string;
  alerts: Record<string, AnswerKeyEntry>;
}

export interface ShiftDataset {
  shiftSeed: number;
  difficulty: DifficultyTier;
  difficultyLabel: string;
  shiftDate: string;
  signinLogs: SignInLog[];
  activityLogs: ActivityLog[];
  answerKey: AnswerKey;
}

export interface GradingBreakdown {
  verdictScore: number;
  verdictMax: number;
  verdictCorrect: boolean;
  expectedVerdict: VerdictOption;
  severityScore: number;
  severityMax: number;
  severityCorrect: boolean;
  expectedSeverity: SeverityLevel;
  actionScore: number;
  actionMax: number;
  actionCorrect: boolean;
  expectedAction: ActionOption;
  noteScore: number;
  noteMax: number;
  matchedEntities: string[];
  missingEntities: string[];
  noteFeedback: string;
}

export interface TriageTimeInfo {
  elapsedSeconds: number;
  targetSeconds: number;
  withinSla: boolean;
  formattedElapsed: string;
  formattedTarget: string;
}

export interface GradingResult {
  alertId: string;
  totalScore: number;
  passed: boolean;
  submittedVerdict: VerdictOption;
  submittedSeverity: SeverityLevel;
  submittedAction: ActionOption;
  submittedNote: string;
  breakdown: GradingBreakdown;
  triageTime: TriageTimeInfo;
  modelTicket: string;
}

export interface SessionScorecard {
  completed: number;
  totalAlerts: number;
  averageScore: number;
  verdictAccuracyPct: number;
  actionAccuracyPct: number;
  passedCount: number;
  avgTriageSeconds: number;
  slaMetCount: number;
}

export type ThreatRiskLevel = 'Malicious' | 'Suspicious' | 'Benign' | 'Clean';

export interface IpReputationRecord {
  ip: string;
  riskLevel: ThreatRiskLevel;
  reputationLabel: string;
  abuseConfidencePct: number;
  asn: string;
  city: string;
  country: string;
  category: string;
  threatFeeds: string[];
  notes: string;
}

export interface DomainIntelRecord {
  domain: string;
  riskLevel: ThreatRiskLevel;
  domainAgeDays: number;
  registeredDate: string;
  registrar: string;
  dnsAuthStatus: string;
  category: string;
  notes: string;
}

export interface SignatureIntelRecord {
  signatureId: string;
  indicator: string;
  indicatorType: 'User-Agent / Tool' | 'Auth Artifact' | 'Post-Auth Operation' | 'OAuth App';
  riskLevel: ThreatRiskLevel;
  signatureName: string;
  mitreAttack: string;
  confidencePct: number;
  description: string;
  recommendedCheck: string;
}

export interface ThreatIntelBundle {
  ips: IpReputationRecord[];
  domains: DomainIntelRecord[];
  signatures: SignatureIntelRecord[];
}

export interface SavedAttempt {
  id: string;
  savedAt: string;
  shiftDate: string;
  shiftSeed: number;
  difficulty: DifficultyTier;
  difficultyLabel: string;
  selectedAlertId: string;
  totalAlerts: number;
  scorecard: SessionScorecard;
  submissions: Record<string, GradingResult>;
  inProgressElapsedSeconds: Record<string, number>;
}
