import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Globe,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { SOCEngine } from '../engine/socEngine';
import { buildThreatIntelForLogs } from '../engine/threatIntel';
import type { AlertRecord, ThreatRiskLevel } from '../engine/types';

export type ThreatIntelScope = 'investigation' | 'explorer' | 'shift';
type ThreatCategoryFilter = 'all' | 'ips' | 'domains' | 'signatures';

interface ThreatIntelViewProps {
  engine: SOCEngine;
  activeAlert: AlertRecord | null;
  intelScope: ThreatIntelScope;
  explorerLogType: 'signin' | 'activity';
  explorerQuery: string;
  explorerStatus: string;
  onChangeIntelScope: (scope: ThreatIntelScope) => void;
  onReturnToInvestigation: () => void;
  onPivotToExplorer: (logType: 'signin' | 'activity', query: string) => void;
}

function renderRiskLabel(risk: ThreatRiskLevel, label?: string) {
  const display = label ?? risk;
  if (risk === 'Malicious') {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-red-700 dark:text-red-400">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{display}</span>
      </span>
    );
  }
  if (risk === 'Suspicious') {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{display}</span>
      </span>
    );
  }
  if (risk === 'Benign') {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-sky-700 dark:text-sky-400">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{display}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{display}</span>
    </span>
  );
}

function formatAgeDays(days: number): string {
  if (days >= 365) {
    const years = Math.floor(days / 365);
    return `${years}y (${days.toLocaleString()} days)`;
  }
  return `${days} days`;
}

export const ThreatIntelView: React.FC<ThreatIntelViewProps> = ({
  engine,
  activeAlert,
  intelScope,
  explorerLogType,
  explorerQuery,
  explorerStatus,
  onChangeIntelScope,
  onReturnToInvestigation,
  onPivotToExplorer,
}) => {
  const [categoryFilter, setCategoryFilter] =
    useState<ThreatCategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const scopedLogs = useMemo(() => {
    if (intelScope === 'investigation' && activeAlert) {
      return engine.getAlertEvidence(activeAlert.alert_id);
    }
    if (intelScope === 'explorer') {
      if (explorerLogType === 'signin') {
        return {
          signinLogs: engine.filterSigninLogs(explorerQuery, explorerStatus),
          activityLogs: [],
        };
      }
      return {
        signinLogs: [],
        activityLogs: engine.filterActivityLogs(explorerQuery, explorerStatus),
      };
    }
    return {
      signinLogs: engine.dataset.signinLogs,
      activityLogs: engine.dataset.activityLogs,
    };
  }, [
    intelScope,
    activeAlert,
    engine,
    explorerLogType,
    explorerQuery,
    explorerStatus,
  ]);

  const rawIntel = useMemo(
    () => buildThreatIntelForLogs(scopedLogs.signinLogs, scopedLogs.activityLogs),
    [scopedLogs],
  );

  const filteredIntel = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery = (fields: Array<string | number>) =>
      !q || fields.some((f) => String(f).toLowerCase().includes(q));

    return {
      ips: rawIntel.ips.filter((item) =>
        matchesQuery([
          item.ip,
          item.reputationLabel,
          item.asn,
          item.city,
          item.country,
          item.category,
          item.notes,
          ...item.threatFeeds,
        ]),
      ),
      domains: rawIntel.domains.filter((item) =>
        matchesQuery([
          item.domain,
          item.riskLevel,
          item.registrar,
          item.category,
          item.notes,
        ]),
      ),
      signatures: rawIntel.signatures.filter((item) =>
        matchesQuery([
          item.signatureId,
          item.indicator,
          item.signatureName,
          item.mitreAttack,
          item.description,
        ]),
      ),
    };
  }, [rawIntel, searchQuery]);

  const scopeSummaryText = useMemo(() => {
    if (intelScope === 'investigation' && activeAlert) {
      return `Active Alert ${activeAlert.alert_id} (${activeAlert.rule_id}) · ${scopedLogs.signinLogs.length} sign-in rows · ${scopedLogs.activityLogs.length} activity rows`;
    }
    if (intelScope === 'explorer') {
      const fileLabel =
        explorerLogType === 'signin' ? 'signin_logs.csv' : 'activity_logs.csv';
      const filterDesc = explorerQuery.trim()
        ? `filter "${explorerQuery.trim()}"`
        : `status: ${explorerStatus}`;
      const rowCount =
        scopedLogs.signinLogs.length + scopedLogs.activityLogs.length;
      return `Explorer Visible (${fileLabel} · ${filterDesc}) · ${rowCount} visible rows`;
    }
    return `Full 24h Shift (${engine.dataset.shiftDate}) · ${scopedLogs.signinLogs.length} sign-in rows · ${scopedLogs.activityLogs.length} activity rows`;
  }, [
    intelScope,
    activeAlert,
    scopedLogs,
    explorerLogType,
    explorerQuery,
    explorerStatus,
    engine.dataset.shiftDate,
  ]);

  const maliciousIpCount = rawIntel.ips.filter(
    (ip) => ip.riskLevel === 'Malicious' || ip.riskLevel === 'Suspicious',
  ).length;
  const youngestDomain = rawIntel.domains.reduce<number | null>(
    (min, d) => (min === null || d.domainAgeDays < min ? d.domainAgeDays : min),
    null,
  );
  const maliciousSigCount = rawIntel.signatures.filter(
    (s) => s.riskLevel === 'Malicious' || s.riskLevel === 'Suspicious',
  ).length;

  const highestRisk: ThreatRiskLevel = useMemo(() => {
    const allLevels = [
      ...rawIntel.ips.map((i) => i.riskLevel),
      ...rawIntel.domains.map((d) => d.riskLevel),
      ...rawIntel.signatures.map((s) => s.riskLevel),
    ];
    if (allLevels.includes('Malicious')) return 'Malicious';
    if (allLevels.includes('Suspicious')) return 'Suspicious';
    if (allLevels.includes('Benign')) return 'Benign';
    return 'Clean';
  }, [rawIntel]);

  const showIps = categoryFilter === 'all' || categoryFilter === 'ips';
  const showDomains = categoryFilter === 'all' || categoryFilter === 'domains';
  const showSignatures =
    categoryFilter === 'all' || categoryFilter === 'signatures';

  const visibleResultCount =
    (showIps ? filteredIntel.ips.length : 0) +
    (showDomains ? filteredIntel.domains.length : 0) +
    (showSignatures ? filteredIntel.signatures.length : 0);

  return (
    <div className="space-y-6">
      {/* Header & Scope Controls */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {scopeSummaryText}
            </p>
            <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
              Threat Intelligence &amp; IOC Reputation
            </h1>
          </div>

          <button
            type="button"
            onClick={onReturnToInvestigation}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Investigation
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-5 grid divide-y divide-slate-200 border-t border-b border-slate-200 py-4 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x dark:divide-slate-800 dark:border-slate-800">
          <div className="py-1 lg:pr-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Visible Source IPs
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {rawIntel.ips.length}
            </div>
            <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {maliciousIpCount} flagged malicious or suspicious
            </div>
          </div>
          <div className="py-1 lg:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Observed Domains
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {rawIntel.domains.length}
            </div>
            <div className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
              {youngestDomain !== null
                ? `Newest age: ${formatAgeDays(youngestDomain)}`
                : 'No domains in scope'}
            </div>
          </div>
          <div className="py-1 lg:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Matched Signatures
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {rawIntel.signatures.length}
            </div>
            <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {maliciousSigCount} threat indicators matched
            </div>
          </div>
          <div className="py-1 lg:pl-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Highest Scope Risk
            </div>
            <div className="mt-2 text-base">{renderRiskLabel(highestRisk)}</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Simulated offline TI enrichment
            </div>
          </div>
        </div>

        {/* Scope Switcher, Category Filter & Search */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Entity visibility scope"
            className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
          >
            <button
              type="button"
              onClick={() => onChangeIntelScope('investigation')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                intelScope === 'investigation'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Active Alert ({activeAlert?.alert_id ?? 'None'})
            </button>
            <button
              type="button"
              onClick={() => onChangeIntelScope('explorer')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                intelScope === 'explorer'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Explorer Visible Logs
            </button>
            <button
              type="button"
              onClick={() => onChangeIntelScope('shift')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                intelScope === 'shift'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Full 24h Shift
            </button>
          </div>

          <div
            role="group"
            aria-label="Indicator category filter"
            className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'ips', label: 'IP Reputation' },
                { id: 'domains', label: 'Domain Age' },
                { id: 'signatures', label: 'Signatures' },
              ] as Array<{ id: ThreatCategoryFilter; label: string }>
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[220px] flex-1">
            <label htmlFor="threat-intel-search" className="sr-only">
              Filter threat intelligence indicators
            </label>
            <Search
              className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="threat-intel-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by IP, domain, ASN, MITRE ID, or signature..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear threat intel search"
                onClick={() => setSearchQuery('')}
                className="absolute top-2 right-2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </section>

      {visibleResultCount === 0 && (
        <section className="rounded-lg border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No threat intelligence indicators match your current scope or search filter.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Clear your search query or switch scope to inspect indicators across the full 24h shift.
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Clear Search
              </button>
            )}
            {intelScope !== 'shift' && (
              <button
                type="button"
                onClick={() => onChangeIntelScope('shift')}
                className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                View Full 24h Shift Indicators
              </button>
            )}
          </div>
        </section>
      )}

      {/* 1. IP Reputation Table */}
      {showIps && filteredIntel.ips.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                1. IP Reputation &amp; Infrastructure Telemetry
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Simulated abuse confidence, ASN ownership, and threat feed matches for visible source IPs
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {filteredIntel.ips.length} IPs
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-2.5 font-medium">IP Address</th>
                  <th className="px-4 py-2.5 font-medium">Reputation</th>
                  <th className="px-4 py-2.5 font-medium">Abuse Score</th>
                  <th className="px-4 py-2.5 font-medium">ASN / Geo / Category</th>
                  <th className="px-4 py-2.5 font-medium">Feeds &amp; Analyst Notes</th>
                  <th className="px-4 py-2.5 font-medium text-right">Pivot</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredIntel.ips.map((ip) => (
                  <tr
                    key={ip.ip}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap dark:text-slate-100">
                      {ip.ip}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {renderRiskLabel(ip.riskLevel, ip.reputationLabel)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="w-9 text-right font-semibold text-slate-900 dark:text-slate-100">
                          {ip.abuseConfidencePct}%
                        </span>
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                          <div
                            className={`h-full ${
                              ip.abuseConfidencePct >= 75
                                ? 'bg-red-600'
                                : ip.abuseConfidencePct >= 30
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-600'
                            }`}
                            style={{ width: `${ip.abuseConfidencePct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {ip.asn}
                      </div>
                      <div className="font-mono text-slate-500 dark:text-slate-400">
                        {ip.city}, {ip.country} · {ip.category}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        Feeds: {ip.threatFeeds.join(' · ')}
                      </div>
                      <div className="mt-0.5 text-slate-700 dark:text-slate-300">
                        {ip.notes}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onPivotToExplorer('signin', ip.ip)}
                        className="inline-flex items-center gap-1 font-medium text-sky-700 hover:underline whitespace-nowrap shrink-0 dark:text-sky-400"
                      >
                        Explorer
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 2. Domain Age & Reputation Table */}
      {showDomains && filteredIntel.domains.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                2. Domain Age &amp; Registration Intelligence
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                WHOIS age, registrar, and email authentication posture for domains extracted from UPNs and forwarding rules
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {filteredIntel.domains.length} domains
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Domain</th>
                  <th className="px-4 py-2.5 font-medium">Risk</th>
                  <th className="px-4 py-2.5 font-medium">Domain Age</th>
                  <th className="px-4 py-2.5 font-medium">Registrar &amp; DNS Auth</th>
                  <th className="px-4 py-2.5 font-medium">Assessment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredIntel.domains.map((dom) => (
                  <tr
                    key={dom.domain}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap dark:text-slate-100">
                      <span className="inline-flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {dom.domain}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {renderRiskLabel(dom.riskLevel)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      <div
                        className={
                          dom.domainAgeDays < 30
                            ? 'font-semibold text-red-700 dark:text-red-400'
                            : 'font-semibold text-slate-900 dark:text-slate-100'
                        }
                      >
                        {formatAgeDays(dom.domainAgeDays)}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        Reg: {dom.registeredDate}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {dom.registrar}
                      </div>
                      <div className="font-mono text-slate-500 dark:text-slate-400">
                        {dom.dnsAuthStatus}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {dom.category}
                      </div>
                      <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                        {dom.notes}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 3. Known Malicious Signatures & Behavioral Indicators */}
      {showSignatures && filteredIntel.signatures.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                3. Known Malicious Signatures &amp; TTP Matches
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Deterministic signature hits across user-agents, token artifacts, OAuth apps, and post-auth operations
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {filteredIntel.signatures.length} signatures
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredIntel.signatures.map((sig) => (
              <div key={sig.signatureId} className="px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {sig.signatureId}
                    </span>
                    <span
                      className="text-slate-300 dark:text-slate-700"
                      aria-hidden="true"
                    >
                      ·
                    </span>
                    <span className="text-xs">{renderRiskLabel(sig.riskLevel)}</span>
                    <span
                      className="text-slate-300 dark:text-slate-700"
                      aria-hidden="true"
                    >
                      ·
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {sig.signatureName}
                    </span>
                  </div>
                  <div className="font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                    Confidence:{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {sig.confidencePct}%
                    </strong>
                  </div>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-slate-600 dark:text-slate-400">
                  <span>
                    Observed Indicator:{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {sig.indicator}
                    </strong>
                  </span>
                  <span
                    className="text-slate-300 dark:text-slate-700"
                    aria-hidden="true"
                  >
                    ·
                  </span>
                  <span>{sig.indicatorType}</span>
                  <span
                    className="text-slate-300 dark:text-slate-700"
                    aria-hidden="true"
                  >
                    ·
                  </span>
                  <span>MITRE: {sig.mitreAttack}</span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {sig.description}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-900 dark:text-slate-100">
                    Analyst Check:
                  </strong>{' '}
                  {sig.recommendedCheck}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
