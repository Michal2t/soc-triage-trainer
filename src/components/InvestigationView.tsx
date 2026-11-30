import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Play,
  Search,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import {
  ACTION_OPTIONS,
  SEVERITY_ORDER,
  VERDICT_OPTIONS,
  formatDuration,
} from '../engine/grader';
import type { SOCEngine } from '../engine/socEngine';
import type {
  ActionOption,
  AlertRecord,
  GradingResult,
  SeverityLevel,
  VerdictOption,
} from '../engine/types';

interface InvestigationViewProps {
  engine: SOCEngine;
  alert: AlertRecord;
  alertStartedAt?: number;
  isPaused: boolean;
  existingResult?: GradingResult;
  onStartTimer: (alertId: string) => void;
  onSubmitTriage: (payload: {
    alertId: string;
    verdict: VerdictOption;
    severity: SeverityLevel;
    action: ActionOption;
    note: string;
  }) => void;
  onPivotToExplorer: (logType: 'signin' | 'activity', query: string) => void;
  onInspectThreatIntel: () => void;
}

export const InvestigationView: React.FC<InvestigationViewProps> = ({
  engine,
  alert,
  alertStartedAt,
  isPaused,
  existingResult,
  onStartTimer,
  onSubmitTriage,
  onPivotToExplorer,
  onInspectThreatIntel,
}) => {
  const evidence = engine.getAlertEvidence(alert.alert_id);
  const userProfile = alert.primary_user.includes('@')
    ? engine.usersByUpn.get(alert.primary_user)
    : undefined;
  const ipIntel = engine.ipIntelByIp.get(alert.primary_ip);

  const [verdict, setVerdict] = useState<VerdictOption>(
    existingResult?.submittedVerdict ?? 'True Positive',
  );
  const [severity, setSeverity] = useState<SeverityLevel>(
    existingResult?.submittedSeverity ?? 'Medium',
  );
  const [action, setAction] = useState<ActionOption>(
    existingResult?.submittedAction ?? ACTION_OPTIONS[0],
  );
  const [note, setNote] = useState<string>(existingResult?.submittedNote ?? '');
  const [validationError, setValidationError] = useState<string>('');
  const [copiedTicket, setCopiedTicket] = useState<boolean>(false);
  const [liveElapsedSeconds, setLiveElapsedSeconds] = useState<number>(() =>
    alertStartedAt !== undefined
      ? Math.max(0, Math.round((Date.now() - alertStartedAt) / 1000))
      : 0,
  );

  const [pivotTarget, setPivotTarget] = useState<{
    type: 'user' | 'ip';
    value: string;
  } | null>(null);

  const timerRunning = !existingResult && alertStartedAt !== undefined;
  const canSubmit = Boolean(existingResult || alertStartedAt !== undefined);

  useEffect(() => {
    setVerdict(existingResult?.submittedVerdict ?? 'True Positive');
    setSeverity(existingResult?.submittedSeverity ?? 'Medium');
    setAction(existingResult?.submittedAction ?? ACTION_OPTIONS[0]);
    setNote(existingResult?.submittedNote ?? '');
    setValidationError('');
    setCopiedTicket(false);
    setPivotTarget(null);
  }, [alert.alert_id, existingResult]);

  useEffect(() => {
    if (existingResult) {
      setLiveElapsedSeconds(existingResult.triageTime.elapsedSeconds);
      return;
    }
    if (alertStartedAt === undefined) {
      setLiveElapsedSeconds(0);
      return;
    }
    const updateElapsed = () => {
      setLiveElapsedSeconds(
        Math.max(0, Math.round((Date.now() - alertStartedAt) / 1000)),
      );
    };
    updateElapsed();
    if (isPaused) {
      return;
    }
    const timer = setInterval(updateElapsed, 1000);
    return () => clearInterval(timer);
  }, [alert.alert_id, alertStartedAt, existingResult, isPaused]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) {
      setValidationError(
        'Click Start Timer in the alert header above to begin timing this investigation before submitting.',
      );
      return;
    }
    if (!note.trim()) {
      setValidationError(
        'Enter a concise handover note citing observed UPN, source IP, and log evidence before submitting.',
      );
      return;
    }
    setValidationError('');
    onSubmitTriage({
      alertId: alert.alert_id,
      verdict,
      severity,
      action,
      note,
    });
  };

  const handleCopyTicket = async () => {
    if (!existingResult) return;
    try {
      await navigator.clipboard.writeText(existingResult.modelTicket);
      setCopiedTicket(true);
      setTimeout(() => setCopiedTicket(false), 1800);
    } catch {
      setCopiedTicket(false);
    }
  };

  const pivotData =
    pivotTarget?.type === 'user'
      ? engine.lookupUser(pivotTarget.value)
      : pivotTarget?.type === 'ip'
        ? engine.lookupIp(pivotTarget.value)
        : null;

  return (
    <div className="space-y-6">
      {/* Alert Header & Trigger Brief */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {alert.alert_id} · {alert.rule_id} · Detected {alert.detected_at} · Preliminary {alert.preliminary_severity} · {alert.event_count} events
            </p>
            <h1 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-slate-100">
              {alert.rule_name}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
              {existingResult ? (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  Recorded:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {formatDuration(liveElapsedSeconds)}
                  </strong>
                </span>
              ) : timerRunning ? (
                <span className="inline-flex items-center gap-1.5">
                  <Clock
                    className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400"
                    aria-hidden="true"
                  />
                  Elapsed:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {formatDuration(liveElapsedSeconds)}
                  </strong>
                  <span className="text-sky-700 dark:text-sky-400">
                    {isPaused ? '(Paused)' : '(Running)'}
                  </span>
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onStartTimer(alert.alert_id)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-sky-700 px-3 py-1.5 font-sans text-xs font-semibold text-white transition-colors hover:bg-sky-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-sky-600 dark:hover:bg-sky-500"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Start Timer
                  </button>
                  <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    Timer not started
                  </span>
                </>
              )}
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span>
                Est. SOC Target:{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatDuration(alert.target_sla_seconds)}
                </strong>
              </span>
              <span className="text-slate-400 dark:text-slate-500">
                (Informative · Unscored)
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {alert.primary_user.includes('@') && (
              <button
                type="button"
                onClick={() =>
                  setPivotTarget({ type: 'user', value: alert.primary_user })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                Pivot User 24h
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setPivotTarget({ type: 'ip', value: alert.primary_ip })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              Pivot IP 24h
            </button>
            <button
              type="button"
              onClick={onInspectThreatIntel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Inspect Threat Intel
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
          {alert.trigger_summary}
        </div>
      </section>

      {/* Inline 24h Pivot Panel (when triggered) */}
      {pivotTarget && pivotData && (
        <section
          aria-label="Cross-log pivot inspection"
          className="rounded-lg border border-sky-200 bg-white p-5 dark:border-sky-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                24-Hour Pivot: <span className="font-mono">{pivotTarget.value}</span>
              </h2>
              <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                {pivotData.signinLogs.length} sign-in events · {pivotData.activityLogs.length} post-auth activity events
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onPivotToExplorer('activity', pivotTarget.value)
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Open in Log Explorer
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setPivotTarget(null)}
                className="rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                Close Pivot
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                All 24h Sign-Ins ({pivotData.signinLogs.length})
              </h3>
              <div className="mt-2 max-h-56 overflow-auto rounded border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <tr>
                      <th className="px-2.5 py-2 font-medium">Time (UTC)</th>
                      <th className="px-2.5 py-2 font-medium">User / IP</th>
                      <th className="px-2.5 py-2 font-medium">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono dark:divide-slate-800">
                    {pivotData.signinLogs.map((row) => (
                      <tr
                        key={row.event_id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <td className="px-2.5 py-1.5 text-slate-600 whitespace-nowrap dark:text-slate-400">
                          {row.timestamp.slice(11, 19)}
                        </td>
                        <td className="px-2.5 py-1.5 text-slate-900 dark:text-slate-100">
                          {pivotTarget.type === 'user'
                            ? `${row.source_ip} (${row.city}, ${row.country})`
                            : row.user_upn}
                        </td>
                        <td className="px-2.5 py-1.5">
                          <span
                            className={
                              row.status === 'Success'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-red-400'
                            }
                          >
                            {row.status}
                          </span>
                          {' · '}
                          <span className="text-slate-600 dark:text-slate-400">
                            {row.mfa_result}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                All 24h Post-Auth Activity ({pivotData.activityLogs.length})
              </h3>
              {pivotData.activityLogs.length === 0 ? (
                <div className="mt-2 rounded border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  Zero post-authentication activity recorded for {pivotTarget.value} across the 24h shift.
                </div>
              ) : (
                <div className="mt-2 max-h-56 overflow-auto rounded border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <tr>
                        <th className="px-2.5 py-2 font-medium">Time (UTC)</th>
                        <th className="px-2.5 py-2 font-medium">Workload</th>
                        <th className="px-2.5 py-2 font-medium">Operation & Target</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono dark:divide-slate-800">
                      {pivotData.activityLogs.map((act) => (
                        <tr
                          key={act.activity_id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="px-2.5 py-1.5 text-slate-600 whitespace-nowrap dark:text-slate-400">
                            {act.timestamp.slice(11, 19)}
                          </td>
                          <td className="px-2.5 py-1.5 text-slate-700 dark:text-slate-300">
                            {act.workload}
                          </td>
                          <td className="px-2.5 py-1.5 text-slate-900 dark:text-slate-100">
                            {act.operation} · {act.target_resource}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Identity & Network Enrichment */}
      <div className="grid gap-5 md:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Identity Enrichment (User Directory)
            </h2>
            <UserCheck className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>

          {userProfile ? (
            <dl className="mt-3 grid grid-cols-[120px_1fr] gap-y-2 gap-x-3 text-xs">
              <dt className="text-slate-500 dark:text-slate-400">Employee</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">
                {userProfile.display_name} · {userProfile.risk_tier}
              </dd>
              <dt className="text-slate-500 dark:text-slate-400">UPN</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-100">
                {userProfile.user_upn}
              </dd>
              <dt className="text-slate-500 dark:text-slate-400">Role / Dept</dt>
              <dd className="text-slate-800 dark:text-slate-200">
                {userProfile.role} ({userProfile.department})
              </dd>
              <dt className="text-slate-500 dark:text-slate-400">Home Geo</dt>
              <dd className="text-slate-800 dark:text-slate-200">
                {userProfile.home_city}, {userProfile.home_country}
              </dd>
              <dt className="text-slate-500 dark:text-slate-400">Travel Notice</dt>
              <dd
                className={
                  userProfile.travel_notice.startsWith('Approved')
                    ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-800 dark:text-slate-200'
                }
              >
                {userProfile.travel_notice}
              </dd>
              <dt className="text-slate-500 dark:text-slate-400">MFA Method</dt>
              <dd className="text-slate-800 dark:text-slate-200">
                {userProfile.mfa_method}
              </dd>
            </dl>
          ) : (
            <div className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <p>
                Targeted Scope:{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {alert.primary_user}
                </strong>
              </p>
              <p>
                Multiple accounts targeted from a single source IP. Inspect the correlated sign-in table or pivot by IP to review all affected users.
              </p>
            </div>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Network Enrichment (IP Threat Intel)
            </h2>
            <ShieldAlert className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>

          {ipIntel ? (
            <dl className="mt-3 grid grid-cols-[120px_1fr] gap-y-2 gap-x-3 text-xs">
              <dt className="text-slate-500 dark:text-slate-400">Source IP</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-100">
                {ipIntel.ip}
              </dd>
              <dt className="text-slate-500 dark:text-slate-400">Reputation</dt>
              <dd
                className={
                  ipIntel.reputation.includes('Malicious')
                    ? 'font-semibold text-red-700 dark:text-red-400'
                    : ipIntel.reputation.includes('Suspicious')
                      ? 'font-semibold text-amber-700 dark:text-amber-400'
                      : 'font-semibold text-emerald-700 dark:text-emerald-400'
                }
              >
                {ipIntel.reputation}
              </dd>
              <dt className="text-slate-500 dark:text-slate-400">ASN / Type</dt>
              <dd className="text-slate-800 dark:text-slate-200">
                {ipIntel.asn} · {ipIntel.category}
              </dd>
              <dt className="text-slate-500 dark:text-slate-400">Geo</dt>
              <dd className="text-slate-800 dark:text-slate-200">
                {ipIntel.city}, {ipIntel.country}
              </dd>
              <dt className="text-slate-500 dark:text-slate-400">Intel Notes</dt>
              <dd className="text-slate-700 dark:text-slate-300">
                {ipIntel.notes}
              </dd>
            </dl>
          ) : (
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
              No threat intelligence match for {alert.primary_ip}.
            </p>
          )}
        </section>
      </div>

      {/* Correlated Sign-In Events */}
      <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              1. Correlated Sign-In Events (signin_logs.csv)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Authentication attempts grouped into {alert.alert_id}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onPivotToExplorer('signin', alert.primary_ip)}
            className="text-xs font-medium text-sky-700 hover:underline whitespace-nowrap shrink-0 dark:text-sky-400"
          >
            View IP in Log Explorer
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2.5 font-medium">ID</th>
                <th className="px-3 py-2.5 font-medium">UTC</th>
                <th className="px-3 py-2.5 font-medium">User UPN</th>
                <th className="px-3 py-2.5 font-medium">Source IP / Geo</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">MFA</th>
                <th className="px-3 py-2.5 font-medium">Risk / Failure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono dark:divide-slate-800">
              {evidence.signinLogs.map((row) => (
                <tr
                  key={row.event_id}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <td className="px-3 py-2 text-slate-500 whitespace-nowrap dark:text-slate-400">
                    {row.event_id}
                  </td>
                  <td
                    className="px-3 py-2 text-slate-700 whitespace-nowrap dark:text-slate-300"
                    title={row.timestamp}
                  >
                    {row.timestamp.slice(11, 19)}Z
                  </td>
                  <td className="px-3 py-2 text-slate-900 whitespace-nowrap dark:text-slate-100">
                    <button
                      type="button"
                      onClick={() =>
                        setPivotTarget({ type: 'user', value: row.user_upn })
                      }
                      className="text-left hover:text-sky-700 hover:underline dark:hover:text-sky-400"
                      title={`Pivot on ${row.user_upn}`}
                    >
                      {row.user_upn}
                    </button>
                  </td>
                  <td className="px-3 py-2 text-slate-800 whitespace-nowrap dark:text-slate-200">
                    <button
                      type="button"
                      onClick={() =>
                        setPivotTarget({ type: 'ip', value: row.source_ip })
                      }
                      className="text-left hover:text-sky-700 hover:underline dark:hover:text-sky-400"
                      title={`Pivot on ${row.source_ip}`}
                    >
                      {row.source_ip}
                    </button>
                    <span className="text-slate-500 dark:text-slate-400">
                      {' '}
                      · {row.city}, {row.country}
                    </span>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span
                      className={
                        row.status === 'Success'
                          ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                          : 'font-semibold text-red-700 dark:text-red-400'
                      }
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-slate-700 whitespace-nowrap dark:text-slate-300">
                    {row.mfa_result}
                  </td>
                  <td className="px-3 py-2 text-slate-700 break-words dark:text-slate-300">
                    {row.failure_reason !== 'None' ? row.failure_reason : row.risk_flag}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Correlated Post-Auth Activity */}
      <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              2. Correlated Post-Auth Activity (activity_logs.csv)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mailbox, EntraID, SharePoint, and Teams actions from the alert source
            </p>
          </div>
          {alert.primary_user.includes('@') && (
            <button
              type="button"
              onClick={() => onPivotToExplorer('activity', alert.primary_user)}
              className="text-xs font-medium text-sky-700 hover:underline whitespace-nowrap shrink-0 dark:text-sky-400"
            >
              View User Activity in Explorer
            </button>
          )}
        </div>

        {evidence.activityLogs.length === 0 ? (
          <div className="px-5 py-4 text-xs text-slate-600 dark:text-slate-400">
            No post-authentication activity logs linked to this IP or alert window. Confirm whether authentication was blocked before a session token was issued.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Activity ID</th>
                  <th className="px-4 py-2.5 font-medium">Timestamp (UTC)</th>
                  <th className="px-4 py-2.5 font-medium">Workload</th>
                  <th className="px-4 py-2.5 font-medium">Operation</th>
                  <th className="px-4 py-2.5 font-medium">Target Resource</th>
                  <th className="px-4 py-2.5 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono dark:divide-slate-800">
                {evidence.activityLogs.map((act) => (
                  <tr
                    key={act.activity_id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap dark:text-slate-400">
                      {act.activity_id}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap dark:text-slate-300">
                      {act.timestamp}
                    </td>
                    <td className="px-4 py-2.5 text-slate-800 whitespace-nowrap dark:text-slate-200">
                      {act.workload}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap dark:text-slate-100">
                      {act.operation}
                    </td>
                    <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100">
                      {act.target_resource}
                    </td>
                    <td className="px-4 py-2.5 font-sans text-slate-700 dark:text-slate-300">
                      {act.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Tier 1 Triage & Escalation Submission Form */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          3. Tier 1 Triage &amp; Incident Handover Submission
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Apply the NIST SP 800-61 Rev. 3 Detect &amp; Respond rubric. Your handover note is graded deterministically for key observable entities (UPN, IP, operation/file/context).
        </p>

        {!canSubmit && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 dark:border-sky-800/70 dark:bg-sky-950/40 dark:text-sky-200">
            <span>
              Start this alert&apos;s timer to record accurate SOC triage time and unlock submission.
            </span>
            <button
              type="button"
              onClick={() => onStartTimer(alert.alert_id)}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-700 px-3 py-1.5 font-semibold text-white transition-colors hover:bg-sky-800 whitespace-nowrap shrink-0 dark:bg-sky-600 dark:hover:bg-sky-500"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Start Timer
            </button>
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="mt-4 space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label
                htmlFor="triage-verdict"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Verdict (30 pts)
              </label>
              <select
                id="triage-verdict"
                value={verdict}
                onChange={(e) => setVerdict(e.target.value as VerdictOption)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-sky-400"
              >
                {VERDICT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="triage-severity"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Severity (20 pts)
              </label>
              <select
                id="triage-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-sky-400"
              >
                {SEVERITY_ORDER.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="triage-action"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                NIST Respond Action (25 pts)
              </label>
              <select
                id="triage-action"
                value={action}
                onChange={(e) => setAction(e.target.value as ActionOption)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-sky-400"
              >
                {ACTION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="triage-note"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Escalation / Closure Handover Note (25 pts)
            </label>
            <textarea
              id="triage-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Summarize who, what IP/geo, post-auth impact or block outcome, and exact containment action..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400"
            />
            {validationError && (
              <p
                className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400"
                role="alert"
              >
                {validationError}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3">
            {!canSubmit && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Click Start Timer to unlock submission
              </span>
            )}
            <button
              type="submit"
              disabled={!canSubmit}
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              Submit Triage
            </button>
          </div>
        </form>
      </section>

      {/* Instant Grading Result & Model Ticket */}
      {existingResult && (
        <section
          aria-label="Triage grading feedback"
          className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              {existingResult.passed ? (
                <CheckCircle2
                  className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className="h-5 w-5 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
              )}
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Score: <span className="font-mono">{existingResult.totalScore}/100</span>{' '}
                · {existingResult.passed ? 'Pass' : 'Needs Review'}
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Pass threshold: 75/100 with accurate Verdict
            </span>
          </div>

          <div className="mt-4 grid divide-y divide-slate-200 border-b border-slate-200 pb-4 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x dark:divide-slate-800 dark:border-slate-800">
            <div className="py-2 lg:pr-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Verdict
              </div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-900 dark:text-slate-100">
                {existingResult.breakdown.verdictScore}/{existingResult.breakdown.verdictMax}
              </div>
              <div
                className={`mt-1 text-xs ${
                  existingResult.breakdown.verdictCorrect
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {existingResult.breakdown.verdictCorrect
                  ? 'Correct'
                  : `Expected: ${existingResult.breakdown.expectedVerdict}`}
              </div>
            </div>

            <div className="py-2 lg:px-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Severity
              </div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-900 dark:text-slate-100">
                {existingResult.breakdown.severityScore}/{existingResult.breakdown.severityMax}
              </div>
              <div
                className={`mt-1 text-xs ${
                  existingResult.breakdown.severityCorrect
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {existingResult.breakdown.severityCorrect
                  ? 'Correct'
                  : `Expected: ${existingResult.breakdown.expectedSeverity}`}
              </div>
            </div>

            <div className="py-2 lg:px-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Respond Action
              </div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-900 dark:text-slate-100">
                {existingResult.breakdown.actionScore}/{existingResult.breakdown.actionMax}
              </div>
              <div
                className={`mt-1 text-xs ${
                  existingResult.breakdown.actionCorrect
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {existingResult.breakdown.actionCorrect
                  ? 'Correct'
                  : `Expected: ${existingResult.breakdown.expectedAction}`}
              </div>
            </div>

            <div className="py-2 lg:pl-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Note Observables
              </div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-900 dark:text-slate-100">
                {existingResult.breakdown.noteScore}/{existingResult.breakdown.noteMax}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {existingResult.breakdown.matchedEntities.length}/
                {existingResult.breakdown.matchedEntities.length +
                  existingResult.breakdown.missingEntities.length}{' '}
                entities cited
              </div>
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-700 dark:text-slate-300">
            <strong>Entity Check:</strong> {existingResult.breakdown.noteFeedback}
          </p>

          {/* Separate Informative Triage Speed Bracket (Unscored) */}
          <div
            aria-label="Triage speed SLA status"
            className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs ${
              existingResult.triageTime.withinSla
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200'
                : 'border-red-200 bg-red-50 text-red-900 dark:border-red-800/70 dark:bg-red-950/50 dark:text-red-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {existingResult.triageTime.withinSla ? (
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                  aria-hidden="true"
                />
              ) : (
                <Clock
                  className="h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
                  aria-hidden="true"
                />
              )}
              <div>
                <div className="font-semibold">
                  Triage Speed (Informative — Unscored):{' '}
                  {existingResult.triageTime.withinSla
                    ? 'Within Target SLA'
                    : 'Over Target SLA'}
                </div>
                <div className="mt-0.5 font-mono tabular-nums">
                  Your Time: {existingResult.triageTime.formattedElapsed} · Est. SOC Target:{' '}
                  {existingResult.triageTime.formattedTarget}
                </div>
              </div>
            </div>
            <span className="font-medium">Does not affect score</span>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Model Handover Ticket (Gold Standard)
              </h4>
              <button
                type="button"
                onClick={handleCopyTicket}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copiedTicket ? (
                  <>
                    <Check
                      className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Ticket
                  </>
                )}
              </button>
            </div>
            <pre className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
              {existingResult.modelTicket}
            </pre>
          </div>
        </section>
      )}
    </div>
  );
};
