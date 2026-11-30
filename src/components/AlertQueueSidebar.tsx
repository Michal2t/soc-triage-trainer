import React, { useRef } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  LogOut,
  Moon,
  Pause,
  Sun,
  Upload,
} from 'lucide-react';
import { DIFFICULTY_LABELS } from '../engine/dataGen';
import type {
  AlertRecord,
  DifficultyTier,
  GradingResult,
  SessionScorecard,
} from '../engine/types';

interface AlertQueueSidebarProps {
  shiftDate: string;
  shiftSeed: number;
  difficulty: DifficultyTier;
  alerts: AlertRecord[];
  selectedAlertId: string;
  submissions: Record<string, GradingResult>;
  alertStartTimes: Record<string, number>;
  scorecard: SessionScorecard;
  theme: 'light' | 'dark';
  sessionFeedback: { type: 'success' | 'error'; message: string } | null;
  onSelectDifficulty: (tier: DifficultyTier) => void;
  onSelectAlert: (alertId: string) => void;
  onToggleTheme: () => void;
  onExportSession: () => void;
  onImportSession: (file: File) => void;
  onPauseSession: () => void;
  onRequestExit: () => void;
}

function severityTextClass(severity: string): string {
  switch (severity) {
    case 'Critical':
    case 'High':
      return 'text-red-700 font-semibold dark:text-red-400';
    case 'Medium':
      return 'text-amber-700 font-semibold dark:text-amber-400';
    default:
      return 'text-slate-600 font-medium dark:text-slate-400';
  }
}

const TIERS: Array<{ id: DifficultyTier; shortLabel: string }> = [
  { id: 'tier1', shortLabel: 'Tier 1' },
  { id: 'tier2', shortLabel: 'Tier 2' },
  { id: 'tier3', shortLabel: 'Tier 3' },
];

export const AlertQueueSidebar: React.FC<AlertQueueSidebarProps> = ({
  shiftDate,
  shiftSeed,
  difficulty,
  alerts,
  selectedAlertId,
  submissions,
  alertStartTimes,
  scorecard,
  theme,
  sessionFeedback,
  onSelectDifficulty,
  onSelectAlert,
  onToggleTheme,
  onExportSession,
  onImportSession,
  onPauseSession,
  onRequestExit,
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
    <aside
      aria-label="Alert triage queue"
      className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-[280px] lg:border-r lg:border-b-0 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            24-Hour Shift Queue
          </h2>
          <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap dark:text-slate-400">
            {scorecard.completed}/{alerts.length} done
          </span>
        </div>

        <p className="mt-1 font-mono text-[11px] text-slate-500 whitespace-nowrap dark:text-slate-400">
          {shiftDate} · Seed #{shiftSeed}
        </p>

        <div className="mt-3">
          <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
            Scenario Difficulty
          </span>
          <div
            role="group"
            aria-label="Difficulty tier selector"
            className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
          >
            {TIERS.map((t) => {
              const active = difficulty === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectDifficulty(t.id)}
                  aria-pressed={active}
                  className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {t.shortLabel}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {DIFFICULTY_LABELS[difficulty]}
          </p>
        </div>

        <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={theme === 'dark'}
            className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <span className="inline-flex items-center gap-2">
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
              )}
              <span>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
            </span>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
            </span>
          </button>
        </div>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {alerts.map((alert) => {
          const isSelected = alert.alert_id === selectedAlertId;
          const graded = submissions[alert.alert_id];
          const timerRunning =
            !graded && alertStartTimes[alert.alert_id] !== undefined;
          return (
            <button
              key={alert.alert_id}
              type="button"
              onClick={() => onSelectAlert(alert.alert_id)}
              aria-pressed={isSelected}
              className={`w-full px-5 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-sky-600 ${
                isSelected
                  ? 'bg-slate-100/90 dark:bg-slate-800/90'
                  : 'bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {alert.alert_id}
                </span>
                <span
                  className={`text-xs ${severityTextClass(alert.preliminary_severity)}`}
                >
                  {alert.preliminary_severity}
                </span>
              </div>

              <div className="mt-1 text-sm font-medium text-slate-900 line-clamp-1 dark:text-slate-100">
                {alert.rule_name}
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="truncate font-mono">{alert.primary_ip}</span>
                {graded ? (
                  <span
                    className={`inline-flex items-center gap-1 font-mono font-medium shrink-0 ${
                      graded.passed
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {graded.totalScore}/100
                  </span>
                ) : timerRunning ? (
                  <span className="inline-flex items-center gap-1 font-medium text-sky-700 shrink-0 dark:text-sky-400">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    Timer active
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-500 shrink-0 dark:text-slate-400">
                    <Circle className="h-3 w-3" aria-hidden="true" />
                    Pending
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="border-t border-slate-200 px-5 py-4 dark:border-slate-800">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Avg Score
            </div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-slate-900 dark:text-slate-100">
              {scorecard.averageScore}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                /100
              </span>
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Verdict Acc
            </div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-slate-900 dark:text-slate-100">
              {scorecard.verdictAccuracyPct}%
            </div>
          </div>
        </div>

        <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
            Session State (JSON)
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportSession}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              aria-label="Import session JSON file from sidebar"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onPauseSession}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              Pause
            </button>
            <button
              type="button"
              onClick={onRequestExit}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-2.5 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap shrink-0 dark:border-red-900/70 dark:bg-slate-800 dark:text-red-400 dark:hover:bg-red-950/50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Exit
            </button>
          </div>

          {sessionFeedback && (
            <div
              role={sessionFeedback.type === 'error' ? 'alert' : 'status'}
              className={`mt-2.5 flex items-start gap-1.5 rounded-md border px-2.5 py-2 text-[11px] leading-snug ${
                sessionFeedback.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-800/70 dark:bg-red-950/50 dark:text-red-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200'
              }`}
            >
              {sessionFeedback.type === 'error' ? (
                <AlertTriangle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-700 dark:text-red-400"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400"
                  aria-hidden="true"
                />
              )}
              <span>{sessionFeedback.message}</span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
