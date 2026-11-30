import { useEffect, useMemo, useState } from 'react';
import { AlertQueueSidebar } from './components/AlertQueueSidebar';
import { InvestigationView } from './components/InvestigationView';
import { LogExplorerView } from './components/LogExplorerView';
import { PlaybookView } from './components/PlaybookView';
import { SavedAttemptsView } from './components/SavedAttemptsView';
import { ScorecardView } from './components/ScorecardView';
import {
  ThreatIntelView,
  type ThreatIntelScope,
} from './components/ThreatIntelView';
import { TopBar, type WorkspaceTab } from './components/TopBar';
import {
  WelcomeOverlay,
  type AppLifecycle,
} from './components/WelcomeOverlay';
import { generateShiftData } from './engine/dataGen';
import { computeSessionScorecard, gradeSubmission } from './engine/grader';
import {
  createSavedAttempt,
  exportAttemptAsSessionJson,
  parseAndValidateSessionJson,
  parseSavedAttemptsImport,
  serializeSavedAttemptsArchive,
  serializeSessionState,
} from './engine/sessionSerializer';
import { SOCEngine } from './engine/socEngine';
import type {
  ActionOption,
  DifficultyTier,
  GradingResult,
  SavedAttempt,
  SeverityLevel,
  VerdictOption,
} from './engine/types';

const SAVED_ATTEMPTS_STORAGE_KEY = 'soc_triage_saved_attempts_v1';
const THEME_STORAGE_KEY = 'soc_triage_theme_v1';

function loadSavedAttemptsFromStorage(): SavedAttempt[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_ATTEMPTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedAttempt =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.shiftSeed === 'number' &&
        typeof item.difficulty === 'string' &&
        Boolean(item.scorecard) &&
        Boolean(item.submissions),
    );
  } catch {
    return [];
  }
}

function loadThemeFromStorage(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return raw === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function downloadJsonFile(filename: string, content: string) {
  const blob = new Blob([content], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    loadThemeFromStorage(),
  );

  const [appLifecycle, setAppLifecycle] = useState<AppLifecycle>(() => {
    if (
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1'
    ) {
      return 'running';
    }
    return 'welcome';
  });
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);
  const [pausedAtMs, setPausedAtMs] = useState<number | null>(null);

  const [shiftSeed, setShiftSeed] = useState<number>(42);
  const [difficulty, setDifficulty] = useState<DifficultyTier>('tier1');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('investigation');
  const [selectedAlertId, setSelectedAlertId] = useState<string>('ALT-001');
  const [submissions, setSubmissions] = useState<Record<string, GradingResult>>(
    {},
  );
  const [alertStartTimes, setAlertStartTimes] = useState<
    Record<string, number>
  >({});
  const [intelScope, setIntelScope] =
    useState<ThreatIntelScope>('investigation');
  const [sessionFeedback, setSessionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [savedAttemptsFeedback, setSavedAttemptsFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [savedAttempts, setSavedAttempts] = useState<SavedAttempt[]>(() =>
    loadSavedAttemptsFromStorage(),
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark');
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // Ignore storage errors
      }
    }
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        SAVED_ATTEMPTS_STORAGE_KEY,
        JSON.stringify(savedAttempts),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [savedAttempts]);

  // Explorer filter state (also updated by cross-log pivot actions)
  const [explorerLogType, setExplorerLogType] = useState<'signin' | 'activity'>(
    'signin',
  );
  const [explorerQuery, setExplorerQuery] = useState<string>('');
  const [explorerStatus, setExplorerStatus] = useState<string>('All');

  const dataset = useMemo(
    () => generateShiftData(shiftSeed, difficulty),
    [shiftSeed, difficulty],
  );
  const engine = useMemo(() => new SOCEngine(dataset), [dataset]);

  const scorecard = useMemo(
    () => computeSessionScorecard(submissions, engine.alerts.length),
    [submissions, engine.alerts.length],
  );

  const activeAlert =
    engine.getAlert(selectedAlertId) ?? engine.alerts[0] ?? null;

  const activeTimersCount = useMemo(
    () =>
      Object.keys(alertStartTimes).filter((id) => !submissions[id]).length,
    [alertStartTimes, submissions],
  );

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleStartSimulator = () => {
    setPausedAtMs(null);
    setAppLifecycle('running');
  };

  const handlePauseSession = () => {
    setPausedAtMs(Date.now());
    setAppLifecycle('paused');
  };

  const handleResumeSession = () => {
    if (pausedAtMs !== null) {
      const pausedDurationMs = Math.max(0, Date.now() - pausedAtMs);
      setAlertStartTimes((prev) => {
        const shifted: Record<string, number> = {};
        for (const [id, startedAt] of Object.entries(prev)) {
          shifted[id] = submissions[id] ? startedAt : startedAt + pausedDurationMs;
        }
        return shifted;
      });
    }
    setPausedAtMs(null);
    setAppLifecycle('running');
  };

  const handleRequestExit = () => {
    setShowExitConfirm(true);
  };

  const handleCancelExit = () => {
    setShowExitConfirm(false);
  };

  const handleConfirmExit = () => {
    setShowExitConfirm(false);
    setPausedAtMs(null);
    setAlertStartTimes({});
    setAppLifecycle('exited');
    try {
      window.close();
    } catch {
      // Browsers/iframes often block window.close(); exited fallback screen remains active
    }
  };

  const handleRelaunchSimulator = () => {
    setShowExitConfirm(false);
    setPausedAtMs(null);
    setAppLifecycle('welcome');
  };

  // Starting a new shift or switching difficulty does NOT auto-save unsaved results or auto-start timers
  const handleNewShift = () => {
    setShiftSeed((prev) => prev + 1);
    setSubmissions({});
    setAlertStartTimes({});
    setPausedAtMs(null);
    setSelectedAlertId('ALT-001');
    setExplorerQuery('');
    setExplorerStatus('All');
    setIntelScope('investigation');
    setSessionFeedback(null);
    setActiveTab('investigation');
  };

  const handleSelectDifficulty = (tier: DifficultyTier) => {
    if (tier === difficulty) return;
    setDifficulty(tier);
    setSubmissions({});
    setAlertStartTimes({});
    setPausedAtMs(null);
    setSelectedAlertId('ALT-001');
    setExplorerQuery('');
    setExplorerStatus('All');
    setIntelScope('investigation');
    setSessionFeedback(null);
    setActiveTab('investigation');
  };

  const handleSelectTab = (tab: WorkspaceTab) => {
    if (tab === 'intel') {
      if (activeTab === 'explorer') {
        setIntelScope('explorer');
      } else if (activeTab === 'investigation') {
        setIntelScope('investigation');
      }
    }
    setActiveTab(tab);
  };

  const handleSelectAlert = (alertId: string) => {
    setSelectedAlertId(alertId);
    setIntelScope('investigation');
    setActiveTab('investigation');
  };

  const handleStartAlertTimer = (alertId: string) => {
    if (submissions[alertId]) return;
    setAlertStartTimes((prev) =>
      prev[alertId] !== undefined ? prev : { ...prev, [alertId]: Date.now() },
    );
  };

  const handleSubmitTriage = (payload: {
    alertId: string;
    verdict: VerdictOption;
    severity: SeverityLevel;
    action: ActionOption;
    note: string;
  }) => {
    const existing = submissions[payload.alertId];
    const startedAt = alertStartTimes[payload.alertId];
    if (startedAt === undefined && !existing) return;

    const elapsedSeconds = existing
      ? existing.triageTime.elapsedSeconds
      : Math.max(0, Math.round((Date.now() - (startedAt ?? Date.now())) / 1000));
    const targetSlaSeconds =
      engine.getAlert(payload.alertId)?.target_sla_seconds ?? 240;

    const result = gradeSubmission({
      alertId: payload.alertId,
      userVerdict: payload.verdict,
      userSeverity: payload.severity,
      userAction: payload.action,
      handoverNote: payload.note,
      answerKey: dataset.answerKey,
      elapsedSeconds,
      targetSlaSeconds,
    });
    setSubmissions((prev) => ({
      ...prev,
      [payload.alertId]: result,
    }));
    setAlertStartTimes((prev) => {
      if (prev[payload.alertId] === undefined) return prev;
      const next = { ...prev };
      delete next[payload.alertId];
      return next;
    });
  };

  const handlePivotToExplorer = (
    logType: 'signin' | 'activity',
    query: string,
  ) => {
    setExplorerLogType(logType);
    setExplorerQuery(query);
    setExplorerStatus('All');
    setActiveTab('explorer');
  };

  const handleExportSession = () => {
    const jsonText = serializeSessionState({
      shiftSeed,
      difficulty,
      selectedAlertId: activeAlert?.alert_id ?? selectedAlertId,
      submissions,
      alertStartTimes,
      nowMs: pausedAtMs ?? Date.now(),
    });
    const filename = `soc-session-${difficulty}-seed${shiftSeed}.json`;
    downloadJsonFile(filename, jsonText);

    setSessionFeedback({
      type: 'success',
      message: `Exported ${filename} (${Object.keys(submissions).length}/${engine.alerts.length} triaged).`,
    });
  };

  const handleImportSession = async (file: File) => {
    try {
      const rawText = await file.text();
      const parsed = parseAndValidateSessionJson(rawText);
      if (!parsed.ok) {
        setSessionFeedback({
          type: 'error',
          message: parsed.error,
        });
        return;
      }

      const { state } = parsed;
      setShiftSeed(state.shiftSeed);
      setDifficulty(state.difficulty);
      setSelectedAlertId(state.selectedAlertId);
      setSubmissions(state.submissions);
      setAlertStartTimes(state.alertStartTimes);
      setPausedAtMs(null);
      setExplorerQuery('');
      setExplorerStatus('All');
      setIntelScope('investigation');
      setSessionFeedback({
        type: 'success',
        message: `Imported ${state.difficulty.toUpperCase()} Seed #${state.shiftSeed} (${Object.keys(state.submissions).length} graded alerts restored).`,
      });
    } catch {
      setSessionFeedback({
        type: 'error',
        message: 'Failed to read the selected session file.',
      });
    }
  };

  const handleSaveCurrentAttempt = () => {
    const attempt = createSavedAttempt({
      shiftDate: dataset.shiftDate,
      shiftSeed,
      difficulty,
      difficultyLabel: dataset.difficultyLabel,
      selectedAlertId: activeAlert?.alert_id ?? selectedAlertId,
      totalAlerts: engine.alerts.length,
      submissions,
      alertStartTimes,
      nowMs: pausedAtMs ?? Date.now(),
    });
    setSavedAttempts((prev) => [attempt, ...prev]);
    setSessionFeedback({
      type: 'success',
      message: `Saved ${difficulty.toUpperCase()} Seed #${shiftSeed} (${attempt.scorecard.completed}/${attempt.totalAlerts} triaged, Avg ${attempt.scorecard.averageScore}/100) to Saved Attempts.`,
    });
    setSavedAttemptsFeedback({
      type: 'success',
      message: `Saved ${difficulty.toUpperCase()} Seed #${shiftSeed} review.`,
    });
  };

  const handleImportSavedAttempts = async (file: File) => {
    try {
      const rawText = await file.text();
      const parsed = parseSavedAttemptsImport(rawText);
      if (!parsed.ok) {
        setSavedAttemptsFeedback({
          type: 'error',
          message: parsed.error,
        });
        return;
      }

      setSavedAttempts((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));
        const uniqueNew = parsed.attempts.map((item, idx) =>
          existingIds.has(item.id)
            ? { ...item, id: `${item.id}-imp-${Date.now()}-${idx}` }
            : item,
        );
        return [...uniqueNew, ...prev];
      });

      const count = parsed.attempts.length;
      setSavedAttemptsFeedback({
        type: 'success',
        message: `Imported ${count} ${count === 1 ? 'review' : 'reviews'} from ${file.name} into Saved Attempts.`,
      });
    } catch {
      setSavedAttemptsFeedback({
        type: 'error',
        message: 'Failed to read the selected JSON file.',
      });
    }
  };

  const handleExportAllSavedAttempts = () => {
    if (savedAttempts.length === 0) return;
    const jsonText = serializeSavedAttemptsArchive(savedAttempts);
    const filename = `soc-saved-attempts-archive-${savedAttempts.length}.json`;
    downloadJsonFile(filename, jsonText);
    setSavedAttemptsFeedback({
      type: 'success',
      message: `Exported ${savedAttempts.length} saved ${savedAttempts.length === 1 ? 'attempt' : 'attempts'} to ${filename}.`,
    });
  };

  const handleExportSingleAttempt = (attempt: SavedAttempt) => {
    const jsonText = exportAttemptAsSessionJson(attempt);
    const filename = `soc-session-${attempt.difficulty}-seed${attempt.shiftSeed}.json`;
    downloadJsonFile(filename, jsonText);
    setSavedAttemptsFeedback({
      type: 'success',
      message: `Exported ${filename}.`,
    });
  };

  const handleRestoreAttempt = (attempt: SavedAttempt) => {
    const nowMs = Date.now();
    const restoredTimers: Record<string, number> = {};
    for (const [alertId, secs] of Object.entries(
      attempt.inProgressElapsedSeconds,
    )) {
      restoredTimers[alertId] = nowMs - Math.round(secs * 1000);
    }

    setShiftSeed(attempt.shiftSeed);
    setDifficulty(attempt.difficulty);
    setSelectedAlertId(attempt.selectedAlertId);
    setSubmissions({ ...attempt.submissions });
    setAlertStartTimes(restoredTimers);
    setPausedAtMs(null);
    setExplorerQuery('');
    setExplorerStatus('All');
    setIntelScope('investigation');
    setSessionFeedback({
      type: 'success',
      message: `Restored saved attempt (${attempt.difficulty.toUpperCase()} Seed #${attempt.shiftSeed}) into workspace.`,
    });
    setActiveTab('investigation');
  };

  const handleDeleteAttempt = (attemptId: string) => {
    setSavedAttempts((prev) => prev.filter((item) => item.id !== attemptId));
    setSavedAttemptsFeedback({
      type: 'success',
      message: 'Removed saved attempt.',
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] dark:bg-slate-950 dark:text-slate-100">
      <WelcomeOverlay
        lifecycle={appLifecycle}
        showExitConfirm={showExitConfirm}
        savedAttemptsCount={savedAttempts.length}
        activeTimersCount={activeTimersCount}
        onStart={handleStartSimulator}
        onResume={handleResumeSession}
        onRequestExit={handleRequestExit}
        onConfirmExit={handleConfirmExit}
        onCancelExit={handleCancelExit}
        onRelaunch={handleRelaunchSimulator}
      />

      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onNewShift={handleNewShift}
      />

      <div className="mx-auto flex max-w-[1440px] flex-col lg:flex-row">
        <AlertQueueSidebar
          shiftDate={dataset.shiftDate}
          shiftSeed={shiftSeed}
          difficulty={difficulty}
          alerts={engine.alerts}
          selectedAlertId={activeAlert?.alert_id ?? ''}
          submissions={submissions}
          alertStartTimes={alertStartTimes}
          scorecard={scorecard}
          theme={theme}
          sessionFeedback={sessionFeedback}
          onSelectDifficulty={handleSelectDifficulty}
          onSelectAlert={handleSelectAlert}
          onToggleTheme={handleToggleTheme}
          onExportSession={handleExportSession}
          onImportSession={handleImportSession}
          onPauseSession={handlePauseSession}
          onRequestExit={handleRequestExit}
        />

        <main className="min-w-0 flex-1 p-6">
          {activeTab === 'investigation' && activeAlert && (
            <InvestigationView
              engine={engine}
              alert={activeAlert}
              alertStartedAt={alertStartTimes[activeAlert.alert_id]}
              isPaused={appLifecycle === 'paused'}
              existingResult={submissions[activeAlert.alert_id]}
              onStartTimer={handleStartAlertTimer}
              onSubmitTriage={handleSubmitTriage}
              onPivotToExplorer={handlePivotToExplorer}
              onInspectThreatIntel={() => {
                setIntelScope('investigation');
                setActiveTab('intel');
              }}
            />
          )}

          {activeTab === 'explorer' && (
            <LogExplorerView
              engine={engine}
              logType={explorerLogType}
              query={explorerQuery}
              statusFilter={explorerStatus}
              onChangeLogType={setExplorerLogType}
              onChangeQuery={setExplorerQuery}
              onChangeStatusFilter={setExplorerStatus}
              onInspectVisibleIntel={() => {
                setIntelScope('explorer');
                setActiveTab('intel');
              }}
            />
          )}

          {activeTab === 'intel' && (
            <ThreatIntelView
              engine={engine}
              activeAlert={activeAlert}
              intelScope={intelScope}
              explorerLogType={explorerLogType}
              explorerQuery={explorerQuery}
              explorerStatus={explorerStatus}
              onChangeIntelScope={setIntelScope}
              onReturnToInvestigation={() => setActiveTab('investigation')}
              onPivotToExplorer={handlePivotToExplorer}
            />
          )}

          {activeTab === 'playbook' && <PlaybookView />}

          {activeTab === 'scorecard' && (
            <ScorecardView
              shiftDate={dataset.shiftDate}
              shiftSeed={shiftSeed}
              difficultyLabel={dataset.difficultyLabel}
              alerts={engine.alerts}
              submissions={submissions}
              scorecard={scorecard}
              sessionFeedback={sessionFeedback}
              onInspectAlert={handleSelectAlert}
              onSaveAttempt={handleSaveCurrentAttempt}
              onExportSession={handleExportSession}
              onImportSession={handleImportSession}
            />
          )}

          {activeTab === 'saved' && (
            <SavedAttemptsView
              savedAttempts={savedAttempts}
              feedback={savedAttemptsFeedback}
              onImportAttempts={handleImportSavedAttempts}
              onExportAllAttempts={handleExportAllSavedAttempts}
              onExportSingleAttempt={handleExportSingleAttempt}
              onRestoreAttempt={handleRestoreAttempt}
              onDeleteAttempt={handleDeleteAttempt}
              onGoToScorecard={() => setActiveTab('scorecard')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
