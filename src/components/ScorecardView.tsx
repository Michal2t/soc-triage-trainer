import React, { useRef } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  Download,
  Upload,
} from 'lucide-react';
import { formatDuration } from '../engine/grader';
import type { AlertRecord, GradingResult, SessionScorecard } from '../engine/types';

interface ScorecardViewProps {
  shiftDate: string;
  shiftSeed: number;
  difficultyLabel: string;
  alerts: AlertRecord[];
  submissions: Record<string, GradingResult>;
  scorecard: SessionScorecard;
  sessionFeedback: { type: 'success' | 'error'; message: string } | null;
  onInspectAlert: (alertId: string) => void;
  onSaveAttempt: () => void;
  onExportSession: () => void;
  onImportSession: (file: File) => void;
}

export const ScorecardView: React.FC<ScorecardViewProps> = ({
  shiftDate,
  shiftSeed,
  difficultyLabel,
  alerts,
  submissions,
  scorecard,
  sessionFeedback,
  onInspectAlert,
  onSaveAttempt,
  onExportSession,
  onImportSession,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportSession(file);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Shift {shiftDate} · {difficultyLabel} · Seed #{shiftSeed}
            </p>
            <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
              Session Scorecard
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Results are not saved automatically. Click Save Attempt to keep this review in Saved Attempts before starting a new shift.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onSaveAttempt}
              disabled={scorecard.completed === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Save Attempt
            </button>
            <button
              type="button"
              onClick={onExportSession}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Session JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import Session JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              aria-label="Import session JSON file from scorecard"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>

        {sessionFeedback && (
          <div
            role={sessionFeedback.type === 'error' ? 'alert' : 'status'}
            className={`mt-4 flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium ${
              sessionFeedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-800/70 dark:bg-red-950/50 dark:text-red-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200'
            }`}
          >
            {sessionFeedback.type === 'error' ? (
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                aria-hidden="true"
              />
            )}
            <span>{sessionFeedback.message}</span>
          </div>
        )}

        <div className="mt-5 grid divide-y divide-slate-200 border-t border-slate-200 pt-4 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x dark:divide-slate-800 dark:border-slate-800">
          <div className="py-2 lg:pr-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Alerts Triaged
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">
              {scorecard.completed}/{scorecard.totalAlerts}
            </div>
          </div>
          <div className="py-2 lg:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Average Score
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">
              {scorecard.averageScore}
              <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                /100
              </span>
            </div>
          </div>
          <div className="py-2 lg:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Verdict Accuracy
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">
              {scorecard.verdictAccuracyPct}%
            </div>
          </div>
          <div className="py-2 lg:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Action Accuracy
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">
              {scorecard.actionAccuracyPct}%
            </div>
          </div>
          <div className="py-2 lg:pl-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Avg Time (Unscored)
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {scorecard.completed > 0
                ? formatDuration(scorecard.avgTriageSeconds)
                : '—'}
            </div>
            <div className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
              {scorecard.slaMetCount}/{scorecard.completed} within SLA
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Per-Alert Assessment Breakdown
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3 font-medium">Alert ID</th>
                <th className="px-4 py-3 font-medium">Rule</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Score</th>
                <th className="px-4 py-3 font-medium">Verdict</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Entities</th>
                <th className="px-4 py-3 font-medium">Triage Time / SLA (Unscored)</th>
                <th className="px-4 py-3 font-medium text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {alerts.map((alert) => {
                const res = submissions[alert.alert_id];
                return (
                  <tr
                    key={alert.alert_id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap dark:text-slate-100">
                      {alert.alert_id}
                    </td>
                    <td className="px-4 py-3 text-slate-800 dark:text-slate-200">
                      {alert.rule_name}
                    </td>
                    <td className="px-4 py-3 font-mono whitespace-nowrap">
                      {res ? (
                        <span
                          className={
                            res.passed
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'font-semibold text-amber-700 dark:text-amber-400'
                          }
                        >
                          {res.passed ? 'Pass' : 'Needs Review'}
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-900 whitespace-nowrap dark:text-slate-100">
                      {res ? `${res.totalScore}/100` : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono whitespace-nowrap">
                      {res ? (
                        <span
                          className={
                            res.breakdown.verdictCorrect
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-700 dark:text-red-400'
                          }
                        >
                          {res.breakdown.verdictCorrect ? 'Match' : 'Miss'}
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono whitespace-nowrap">
                      {res ? (
                        <span
                          className={
                            res.breakdown.actionCorrect
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-700 dark:text-red-400'
                          }
                        >
                          {res.breakdown.actionCorrect ? 'Match' : 'Miss'}
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 whitespace-nowrap dark:text-slate-300">
                      {res
                        ? `${res.breakdown.matchedEntities.length}/${
                            res.breakdown.matchedEntities.length +
                            res.breakdown.missingEntities.length
                          }`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      {res ? (
                        <span
                          className={
                            res.triageTime.withinSla
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'font-semibold text-red-700 dark:text-red-400'
                          }
                        >
                          {res.triageTime.formattedElapsed} / {res.triageTime.formattedTarget}{' '}
                          ({res.triageTime.withinSla ? 'Within SLA' : 'Over SLA'})
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">
                          Est. {formatDuration(alert.target_sla_seconds)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectAlert(alert.alert_id)}
                        className="font-medium text-sky-700 hover:underline dark:text-sky-400"
                      >
                        {res ? 'Review' : 'Investigate'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
