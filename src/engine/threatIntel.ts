import { KNOWLEDGE_BASE } from './knowledgeBase';
import type {
  ActivityLog,
  DomainIntelRecord,
  IpReputationRecord,
  SignatureIntelRecord,
  SignInLog,
  ThreatIntelBundle,
  ThreatRiskLevel,
} from './types';

const IP_EXTRA_INTEL: Record<
  string,
  { abuseConfidencePct: number; threatFeeds: string[] }
> = {
  '45.142.212.19': {
    abuseConfidencePct: 98,
    threatFeeds: ['AbuseIPDB Top100', 'Northstar Blocklist', 'Spamhaus DROP'],
  },
  '185.220.101.44': {
    abuseConfidencePct: 95,
    threatFeeds: ['TorProject Exit List', 'ET Compromised', 'SIEM High-Risk'],
  },
  '194.26.135.82': {
    abuseConfidencePct: 84,
    threatFeeds: ['AiTM Proxy Feed', 'Bulletproof ASN Watch'],
  },
  '103.149.28.77': {
    abuseConfidencePct: 79,
    threatFeeds: ['VPS Abuse Tracker', 'Credential Spray Feed'],
  },
  '185.156.73.54': {
    abuseConfidencePct: 82,
    threatFeeds: ['Cloud VPS Spray Watch', 'Auth Anomaly Feed'],
  },
  '198.51.100.24': {
    abuseConfidencePct: 0,
    threatFeeds: ['Northstar Allowlist (HQ VPN)'],
  },
  '203.0.113.40': {
    abuseConfidencePct: 0,
    threatFeeds: ['Northstar Allowlist (EU VPN)'],
  },
  '10.40.12.99': {
    abuseConfidencePct: 0,
    threatFeeds: ['Internal Asset Inventory'],
  },
};

const DOMAIN_INTEL_DB: Record<string, DomainIntelRecord> = {
  'northstar.corp': {
    domain: 'northstar.corp',
    riskLevel: 'Clean',
    domainAgeDays: 2940,
    registeredDate: '2018-11-08',
    registrar: 'MarkMonitor Enterprise',
    dnsAuthStatus: 'SPF + DKIM + DMARC (p=reject)',
    category: 'Verified Corporate Domain',
    notes:
      'Primary Northstar Corp enterprise identity domain. Fully authenticated internal tenant.',
  },
  'relay.example': {
    domain: 'relay.example',
    riskLevel: 'Malicious',
    domainAgeDays: 4,
    registeredDate: '2026-11-23',
    registrar: 'Njalla Privacy Registrar',
    dnsAuthStatus: 'No DMARC · Ephemeral MX',
    category: 'Newly Registered Exfiltration Drop Domain',
    notes:
      '4-day-old external domain flagged in BEC forwarding rules and credential-harvesting campaigns.',
  },
  'aws.amazon.com': {
    domain: 'aws.amazon.com',
    riskLevel: 'Clean',
    domainAgeDays: 9850,
    registeredDate: '1999-12-06',
    registrar: 'MarkMonitor Inc.',
    dnsAuthStatus: 'SPF + DKIM + DMARC',
    category: 'Cloud Management Plane',
    notes:
      'Legitimate AWS management console domain; monitor privileged IAM changes closely.',
  },
};

const SIGNATURE_CATALOG: Array<{
  match: (ctx: {
    userAgents: Set<string>;
    mfaResults: Set<string>;
    failureReasons: Set<string>;
    operations: Set<string>;
    targets: Set<string>;
    apps: Set<string>;
  }) => boolean;
  record: SignatureIntelRecord;
}> = [
  {
    match: ({ userAgents }) =>
      Array.from(userAgents).some((ua) =>
        ua.toLowerCase().includes('python-requests'),
      ),
    record: {
      signatureId: 'SIG-AUTH-104',
      indicator: 'Python-Requests/2.31',
      indicatorType: 'User-Agent / Tool',
      riskLevel: 'Malicious',
      signatureName: 'Automated Credential Brute-Force Client',
      mitreAttack: 'T1110.001 (Brute Force: Password Guessing)',
      confidencePct: 96,
      description:
        'Non-browser Python HTTP library signature strongly associated with scripted password guessing against identity endpoints.',
      recommendedCheck:
        'Verify whether all attempts failed or if a subsequent Success login established a session.',
    },
  },
  {
    match: ({ userAgents }) =>
      Array.from(userAgents).some((ua) => ua.toLowerCase().includes('tor browser')),
    record: {
      signatureId: 'SIG-NET-209',
      indicator: 'Tor Browser 13',
      indicatorType: 'User-Agent / Tool',
      riskLevel: 'Malicious',
      signatureName: 'Tor Anonymizing Client Session',
      mitreAttack: 'T1090.003 (Proxy: Multi-hop Proxy)',
      confidencePct: 94,
      description:
        'Session fingerprint matches Tor Browser traffic routing through public exit relays, violating corporate access policy.',
      recommendedCheck:
        'Check post-authentication activity for cloud privilege changes or bulk file exports.',
    },
  },
  {
    match: ({ mfaResults }) => mfaResults.has('Bypassed_SessionToken'),
    record: {
      signatureId: 'SIG-IAM-301',
      indicator: 'Bypassed_SessionToken',
      indicatorType: 'Auth Artifact',
      riskLevel: 'Malicious',
      signatureName: 'AiTM Session Cookie / Token Replay',
      mitreAttack: 'T1539 (Steal Web Session Cookie)',
      confidencePct: 95,
      description:
        'Authentication completed by replaying a stolen primary refresh/session cookie without fresh interactive MFA.',
      recommendedCheck:
        'Revoke all refresh tokens immediately and escalate to Tier 2 for session hijacking containment.',
    },
  },
  {
    match: ({ mfaResults, failureReasons }) =>
      mfaResults.has('mfa_denied') || failureReasons.has('mfa_denied'),
    record: {
      signatureId: 'SIG-CRD-211',
      indicator: 'mfa_denied burst',
      indicatorType: 'Auth Artifact',
      riskLevel: 'Suspicious',
      signatureName: 'MFA Fatigue / Push Bombing Pattern',
      mitreAttack: 'T1621 (Multi-Factor Authentication Request Generation)',
      confidencePct: 91,
      description:
        'Repeated user-rejected MFA prompts indicate the attacker already holds valid primary credentials and is attempting push fatigue.',
      recommendedCheck:
        'Check for a trailing Success event and inspect Exchange/EntraID logs for persistence rules.',
    },
  },
  {
    match: ({ operations }) => operations.has('bulk_export'),
    record: {
      signatureId: 'SIG-EXF-402',
      indicator: 'bulk_export',
      indicatorType: 'Post-Auth Operation',
      riskLevel: 'Malicious',
      signatureName: 'High-Volume SharePoint Data Exfiltration',
      mitreAttack: 'T1530 (Data from Cloud Storage)',
      confidencePct: 93,
      description:
        'Automated or bulk archive download of sensitive HR or financial datasets outside normal user access patterns.',
      recommendedCheck:
        'Identify target file sensitivity, revoke sessions, and escalate as confirmed exfiltration.',
    },
  },
  {
    match: ({ operations }) => operations.has('inbox_rule_created'),
    record: {
      signatureId: 'SIG-PER-501',
      indicator: 'inbox_rule_created',
      indicatorType: 'Post-Auth Operation',
      riskLevel: 'Malicious',
      signatureName: 'BEC Stealth Mail Forwarding Rule',
      mitreAttack: 'T1114.003 (Email Forwarding Rule)',
      confidencePct: 97,
      description:
        'Post-compromise Exchange mailbox rule designed to hide security alerts or exfiltrate inbound correspondence.',
      recommendedCheck:
        'Inspect forwarding destination domain age and delete the malicious inbox rule.',
    },
  },
  {
    match: ({ operations, targets }) =>
      operations.has('oauth_app_consent') ||
      Array.from(targets).some((t) => t.toLowerCase().includes('mailsync pro')),
    record: {
      signatureId: 'SIG-PER-508',
      indicator: 'MailSync Pro (Unverified App)',
      indicatorType: 'OAuth App',
      riskLevel: 'Malicious',
      signatureName: 'Illicit OAuth Consent Grant (Mail.Read / offline_access)',
      mitreAttack: 'T1528 (Steal Application Access Token)',
      confidencePct: 96,
      description:
        'Unverified multi-tenant OAuth application granted persistent offline mailbox and SharePoint read scopes.',
      recommendedCheck:
        'Revoke the OAuth enterprise app consent token; password resets alone do not invalidate OAuth grants.',
    },
  },
  {
    match: ({ operations }) => operations.has('role_privilege_change'),
    record: {
      signatureId: 'SIG-PRV-602',
      indicator: 'role_privilege_change',
      indicatorType: 'Post-Auth Operation',
      riskLevel: 'Malicious',
      signatureName: 'Cloud IAM AdministratorAccess Escalation',
      mitreAttack: 'T1098.003 (Additional Cloud Roles)',
      confidencePct: 98,
      description:
        'High-impact IAM policy modification granting AdministratorAccess privileges inside production AWS_Console.',
      recommendedCheck:
        'Escalate immediately to Tier 2/Cloud SecOps to roll back the IAM policy and disable the IT_Admin session.',
    },
  },
  {
    match: ({ userAgents, operations }) =>
      Array.from(userAgents).some((ua) => ua.includes('BackupAgent')) ||
      operations.has('BackupSnapshotSync'),
    record: {
      signatureId: 'SIG-SYS-014',
      indicator: 'BackupAgent/4.2 · BackupSnapshotSync',
      indicatorType: 'User-Agent / Tool',
      riskLevel: 'Benign',
      signatureName: 'Authorized Nightly Backup Automation',
      mitreAttack: 'Benign Baseline (No Attack Pattern)',
      confidencePct: 92,
      description:
        'Signed internal backup agent executing scheduled 02:00-03:00 UTC snapshot synchronization from an internal host.',
      recommendedCheck:
        'Confirm account role is Service_Account and source IP is internal allowlisted infrastructure.',
    },
  },
];

function classifyIpRisk(reputation: string): ThreatRiskLevel {
  const lower = reputation.toLowerCase();
  if (lower.includes('malicious')) return 'Malicious';
  if (lower.includes('suspicious')) return 'Suspicious';
  if (lower.includes('benign')) return 'Benign';
  return 'Clean';
}

function buildFallbackIpIntel(ip: string): IpReputationRecord {
  return {
    ip,
    riskLevel: 'Suspicious',
    reputationLabel: 'Unclassified External IP',
    abuseConfidencePct: 35,
    asn: 'Unknown ASN',
    city: 'Unknown',
    country: 'Unknown',
    category: 'Unindexed Address',
    threatFeeds: ['No Threat Feed Match'],
    notes: 'No prior sightings in local threat feeds; inspect associated sign-in and activity logs.',
  };
}

function extractDomainsFromLogs(
  signinLogs: SignInLog[],
  activityLogs: ActivityLog[],
): string[] {
  const domains = new Set<string>();
  const emailOrHostRegex = /@([a-z0-9.-]+\.[a-z]{2,})/gi;

  for (const row of signinLogs) {
    let match: RegExpExecArray | null;
    emailOrHostRegex.lastIndex = 0;
    while ((match = emailOrHostRegex.exec(row.user_upn)) !== null) {
      domains.add(match[1].toLowerCase());
    }
    if (row.app_name.includes('AWS_Console')) {
      domains.add('aws.amazon.com');
    }
  }

  for (const act of activityLogs) {
    const combined = `${act.user_upn} ${act.target_resource} ${act.details}`;
    let match: RegExpExecArray | null;
    emailOrHostRegex.lastIndex = 0;
    while ((match = emailOrHostRegex.exec(combined)) !== null) {
      domains.add(match[1].toLowerCase());
    }
  }

  return Array.from(domains);
}

export function buildThreatIntelForLogs(
  signinLogs: SignInLog[],
  activityLogs: ActivityLog[],
): ThreatIntelBundle {
  const ipIntelMap = new Map(
    KNOWLEDGE_BASE.ip_intel.map((entry) => [entry.ip, entry]),
  );

  // 1. Unique visible IPs
  const uniqueIps = Array.from(
    new Set([
      ...signinLogs.map((r) => r.source_ip),
      ...activityLogs.map((a) => a.source_ip),
    ]),
  ).filter(Boolean);

  const ips: IpReputationRecord[] = uniqueIps.map((ip) => {
    const kb = ipIntelMap.get(ip);
    if (!kb) return buildFallbackIpIntel(ip);
    const extra = IP_EXTRA_INTEL[ip] ?? {
      abuseConfidencePct: kb.reputation.includes('Clean') ? 2 : 50,
      threatFeeds: kb.reputation.includes('Clean')
        ? ['Residential ISP Baseline']
        : ['Local Intel DB'],
    };
    return {
      ip: kb.ip,
      riskLevel: classifyIpRisk(kb.reputation),
      reputationLabel: kb.reputation,
      abuseConfidencePct: extra.abuseConfidencePct,
      asn: kb.asn,
      city: kb.city,
      country: kb.country,
      category: kb.category,
      threatFeeds: extra.threatFeeds,
      notes: kb.notes,
    };
  });

  // Sort high-risk IPs first
  const riskRank: Record<ThreatRiskLevel, number> = {
    Malicious: 0,
    Suspicious: 1,
    Benign: 2,
    Clean: 3,
  };
  ips.sort((a, b) => riskRank[a.riskLevel] - riskRank[b.riskLevel]);

  // 2. Domains & domain age
  const uniqueDomains = extractDomainsFromLogs(signinLogs, activityLogs);
  const domains: DomainIntelRecord[] = uniqueDomains.map(
    (dom) =>
      DOMAIN_INTEL_DB[dom] ?? {
        domain: dom,
        riskLevel: 'Suspicious',
        domainAgeDays: 14,
        registeredDate: '2026-11-13',
        registrar: 'Unverified Registrar',
        dnsAuthStatus: 'Unknown',
        category: 'Unverified External Domain',
        notes: 'Observed in shift telemetry; verify business justification before allowing.',
      },
  );
  domains.sort((a, b) => riskRank[a.riskLevel] - riskRank[b.riskLevel]);

  // 3. Known malicious & baseline signatures
  const ctx = {
    userAgents: new Set(signinLogs.map((r) => r.browser)),
    mfaResults: new Set(signinLogs.map((r) => r.mfa_result)),
    failureReasons: new Set(signinLogs.map((r) => r.failure_reason)),
    operations: new Set(activityLogs.map((a) => a.operation)),
    targets: new Set(activityLogs.map((a) => a.target_resource)),
    apps: new Set(signinLogs.map((r) => r.app_name)),
  };

  const signatures: SignatureIntelRecord[] = SIGNATURE_CATALOG.filter((item) =>
    item.match(ctx),
  ).map((item) => item.record);
  signatures.sort((a, b) => riskRank[a.riskLevel] - riskRank[b.riskLevel]);

  return { ips, domains, signatures };
}
