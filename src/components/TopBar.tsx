import React from 'react';
import { RefreshCw } from 'lucide-react';

export type WorkspaceTab =
  | 'investigation'
  | 'explorer'
  | 'intel'
  | 'playbook'
  | 'scorecard'
  | 'saved';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onNewShift: () => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'investigation', label: 'Investigation' },
  { id: 'explorer', label: 'Log Explorer' },
  { id: 'intel', label: 'Threat Intel' },
  { id: 'playbook', label: 'NIST Playbook' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'saved', label: 'Saved Attempts' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onNewShift,
}) => {
  return (
    <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6 md:flex-nowrap md:gap-8">
        <span className="order-1 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100">
          SOC Triage Trainer
        </span>

        <nav
          aria-label="Primary workspace navigation"
          className="order-3 flex w-full items-center justify-between gap-3 overflow-x-auto md:order-2 md:w-auto md:justify-start md:gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`border-b-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                  isActive
                    ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
                    : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onNewShift}
          className="order-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 md:order-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          New 24h Shift
        </button>
      </div>
    </header>
  );
};
