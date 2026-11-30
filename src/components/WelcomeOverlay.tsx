import React from 'react';
import {
  AlertTriangle,
  LogOut,
  PauseCircle,
  Play,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';

export type AppLifecycle = 'welcome' | 'running' | 'paused' | 'exited';

interface WelcomeOverlayProps {
  lifecycle: AppLifecycle;
  showExitConfirm: boolean;
  savedAttemptsCount: number;
  activeTimersCount: number;
  onStart: () => void;
  onResume: () => void;
  onRequestExit: () => void;
  onConfirmExit: () => void;
  onCancelExit: () => void;
  onRelaunch: () => void;
}

export const WelcomeOverlay: React.FC<WelcomeOverlayProps> = ({
  lifecycle,
  showExitConfirm,
  savedAttemptsCount,
  activeTimersCount,
  onStart,
  onResume,
  onRequestExit,
  onConfirmExit,
  onCancelExit,
  onRelaunch,
}) => {
  if (lifecycle === 'running' && !showExitConfirm) return null;

  if (showExitConfirm) {
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="exit-confirm-title"
        aria-describedby="exit-confirm-desc"
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-6 backdrop-blur-md dark:bg-slate-950/75"
      >
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-7 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
            <AlertTriangle
              className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <h2
              id="exit-confirm-title"
              className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Exit SOC Triage Trainer?
            </h2>
          </div>

          <p
            id="exit-confirm-desc"
            className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300"
          >
            Any unsubmitted triage work or active alert timers in your current 24-hour shift will be cleared unless you save your attempt or export a session JSON file first.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancelExit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirmExit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:bg-red-600 dark:hover:bg-red-500"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Confirm Exit
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-6 backdrop-blur-md dark:bg-slate-950/75"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
          {lifecycle === 'paused' ? (
            <PauseCircle
              className="h-6 w-6 shrink-0 text-sky-600 dark:text-sky-400"
              aria-hidden="true"
            />
          ) : (
            <ShieldCheck
              className="h-6 w-6 shrink-0 text-slate-900 dark:text-slate-100"
              aria-hidden="true"
            />
          )}
          <h1
            id="welcome-dialog-title"
            className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
          >
            {lifecycle === 'paused' ? 'Session Paused' : 'SOC Triage Trainer'}
          </h1>
        </div>

        {lifecycle === 'welcome' && (
          <>
            <p className="mt-4 text-base font-medium leading-relaxed text-slate-800 dark:text-slate-200">
              Welcome to the SOC Triage Simulator. Press Start to begin your investigations!
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Practice investigating 24-hour identity and post-authentication activity logs across three difficulty tiers, verify IOCs in Threat Intel, and write concise NIST SP 800-61 Rev. 3 handover notes.
            </p>

            <div className="mt-5 space-y-1.5 border-t border-b border-slate-200 py-3.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <div>
                <strong className="text-slate-900 dark:text-slate-100">
                  Explicit Alert Timers:
                </strong>{' '}
                Select any alert priority first, then press Start Timer on the alert you want to investigate.
              </div>
              <div>
                <strong className="text-slate-900 dark:text-slate-100">
                  Opt-In Saving:
                </strong>{' '}
                Shifts are not saved automatically—save completed reviews explicitly or export/import JSON files across sessions.
              </div>
              {savedAttemptsCount > 0 && (
                <div className="font-mono text-slate-700 dark:text-slate-300">
                  Saved reviews stored locally: {savedAttemptsCount}
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={onRequestExit}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Exit
              </button>
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Start
              </button>
            </div>
          </>
        )}

        {lifecycle === 'paused' && (
          <>
            <p className="mt-4 text-base font-medium leading-relaxed text-slate-800 dark:text-slate-200">
              Your SOC triage investigation is paused and the workspace is hidden.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {activeTimersCount > 0
                ? `${activeTimersCount} active alert ${activeTimersCount === 1 ? 'timer is' : 'timers are'} currently frozen and will resume seamlessly when you return.`
                : 'No alert timers are currently running. Return whenever you are ready to continue triaging.'}
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={onRequestExit}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Exit
              </button>
              <button
                type="button"
                onClick={onResume}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Return to Activity
              </button>
            </div>
          </>
        )}

        {lifecycle === 'exited' && (
          <>
            <p className="mt-4 text-base font-medium leading-relaxed text-slate-800 dark:text-slate-200">
              Application Closed
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Your training session has ended. If your browser kept this tab open, you may close it safely or relaunch the trainer below.
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onRelaunch}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Relaunch Trainer
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
