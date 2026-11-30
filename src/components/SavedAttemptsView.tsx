import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { formatDuration } from '../engine/grader';
import type { SavedAttempt } from '../engine/types';

interface SavedAttemptsViewProps {
  savedAttempts: SavedAttempt[];
  feedback: { type: 'success' | 'error'; message: string } | null;
  onImportAttempts: (file: File) => void;
  onExportAllAttempts: () => void;
  onExportSingleAttempt: (attempt: SavedAttempt) => void;
  onRestoreAttempt: (attempt: SavedAttempt) => void;
  onDeleteAttempt: (attemptId: string) => void;
  onGoToScorecard: () => void;
}

function formatSavedTimestamp(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  } catch {
    return iso;
  }
}

export const SavedAttemptsView: React.FC<SavedAttemptsViewProps> = ({
  savedAttempts,
  feedback,
  onImportAttempts,
  onExportAllAttempts,
  onExportSingleAttempt,
  onRestoreAttempt,
  onDeleteAttempt,
  onGoToScorecard,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string>(
    savedAttempts[0]?.id ?? '',
  );

  useEffect(() => {
    if (savedAttempts.length === 0) {
      setSelectedAttemptId('');
      return;
    }
    const stillExists = savedAttempts.some((a) => a.id === selectedAttemptId);
    if (!stillExists) {
      setSelectedAttemptId(savedAttempts[0].id);
    }
  }, [savedAttempts, selectedAttemptId]);

  const activeAttempt =
    savedAttempts.find((a) => a.id === selectedAttemptId) ??
    savedAttempts[0] ??
    null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportAttempts(file);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Header & Import/Export Bar */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Opt-In Session Archive · {savedAttempts.length} saved{' '}
              {savedAttempts.length === 1 ? 'attempt' : 'attempts'}
            </p>
            <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
              Saved Attempts Review
            </h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Attempts are not saved automatically when starting a new shift or reloading. Save completed results from the Scorecard, or import previously exported session JSON files below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import Session / Archive JSON
            </button>
            <button
              type="button"
              onClick={onExportAllAttempts}
              disabled={savedAttempts.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export All Saved JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              aria-label="Import saved session or archive JSON file"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`mt-4 flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium ${
              feedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-800/70 dark:bg-red-950/50 dark:text-red-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200'
            }`}
          >
            {feedback.type === 'error' ? (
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
            <span>{feedback.message}</span>
          </div>
        )}
      </section>

      {savedAttempts.length === 0 ? (
        <section className="rounded-lg border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No Saved Attempts Yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Your active shift results are never saved automatically. When you want to keep a session for review, click Save Attempt on the Scorecard or import a previously exported session JSON file.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onGoToScorecard}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              Go to Current Scorecard
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Import JSON File
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Saved Attempts List */}
          <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                1. Saved Shift History
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Saved At</th>
                    <th className="px-4 py-2.5 font-medium">Scenario &amp; Seed</th>
                    <th className="px-4 py-2.5 font-medium">Progress</th>
                    <th className="px-4 py-2.5 font-medium">Avg Score</th>
                    <th className="px-4 py-2.5 font-medium">Verdict Acc</th>
                    <th className="px-4 py-2.5 font-medium">Avg Time (Unscored)</th>
                    <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {savedAttempts.map((attempt) => {
                    const isSelected = activeAttempt?.id === attempt.id;
                    return (
                      <tr
                        key={attempt.id}
                        className={
                          isSelected
                            ? 'bg-slate-50 dark:bg-slate-800/70'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }
                      >
                        <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap dark:text-slate-400">
                          {formatSavedTimestamp(attempt.savedAt)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {attempt.difficultyLabel}
                          </div>
                          <div className="font-mono text-slate-500 dark:text-slate-400">
                            Shift {attempt.shiftDate} · Seed #{attempt.shiftSeed}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-800 whitespace-nowrap dark:text-slate-200">
                          {attempt.scorecard.completed}/{attempt.totalAlerts}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap dark:text-slate-100">
                          {attempt.scorecard.averageScore}/100
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-800 whitespace-nowrap dark:text-slate-200">
                          {attempt.scorecard.verdictAccuracyPct}%
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-700 whitespace-nowrap dark:text-slate-300">
                          {attempt.scorecard.completed > 0
                            ? `${formatDuration(attempt.scorecard.avgTriageSeconds)} (${attempt.scorecard.slaMetCount}/${attempt.scorecard.completed} SLA)`
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedAttemptId(attempt.id)}
                              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                isSelected
                                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {isSelected ? 'Reviewing' : 'Review'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onRestoreAttempt(attempt)}
                              title="Load into active workspace"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              Restore
                            </button>
                            <button
                              type="button"
                              onClick={() => onExportSingleAttempt(attempt)}
                              title="Export this attempt as JSON"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              <Download className="h-3 w-3" aria-hidden="true" />
                              JSON
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete saved attempt Seed #${attempt.shiftSeed}`}
                              onClick={() => onDeleteAttempt(attempt.id)}
                              className="inline-flex items-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Detailed Saved Attempt Review */}
          {activeAttempt && (
            <section className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    Saved {formatSavedTimestamp(activeAttempt.savedAt)} ·{' '}
                    {activeAttempt.difficultyLabel} · Seed #{activeAttempt.shiftSeed}
                  </p>
                  <h2 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                    2. Attempt Breakdown Review
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onRestoreAttempt(activeAttempt)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Restore Into Active Workspace
                </button>
              </div>

              {Object.keys(activeAttempt.submissions).length === 0 ? (
                <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
                  No alerts were submitted in this saved session snapshot.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                  {Object.values(activeAttempt.submissions)
                    .sort((a, b) => a.alertId.localeCompare(b.alertId))
                    .map((res) => (
                      <div key={res.alertId} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2.5 text-xs">
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                              {res.alertId}
                            </span>
                            <span
                              className="text-slate-300 dark:text-slate-700"
                              aria-hidden="true"
                            >
                              ·
                            </span>
                            <span
                              className={
                                res.passed
                                  ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                  : 'font-semibold text-amber-700 dark:text-amber-400'
                              }
                            >
                              {res.passed ? 'Pass' : 'Needs Review'} ({res.totalScore}/100)
                            </span>
                            <span
                              className="text-slate-300 dark:text-slate-700"
                              aria-hidden="true"
                            >
                              ·
                            </span>
                            <span
                              className={`font-mono tabular-nums ${
                                res.triageTime.withinSla
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-700 dark:text-red-400'
                              }`}
                            >
                              {res.triageTime.formattedElapsed} /{' '}
                              {res.triageTime.formattedTarget} (
                              {res.triageTime.withinSla ? 'Within SLA' : 'Over SLA'})
                            </span>
                          </div>
                          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                            Verdict: {res.submittedVerdict} · Severity:{' '}
                            {res.submittedSeverity}
                          </span>
                        </div>

                        <div className="mt-2 grid gap-3 text-xs md:grid-cols-2">
                          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                              Submitted Handover Note ({res.breakdown.noteScore}/25 pts)
                            </div>
                            <p className="mt-1 text-slate-700 dark:text-slate-300">
                              {res.submittedNote}
                            </p>
                            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {res.breakdown.noteFeedback}
                            </p>
                          </div>

                          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                              Gold Standard Model Ticket
                            </div>
                            <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                              {res.modelTicket}
                            </pre>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};
