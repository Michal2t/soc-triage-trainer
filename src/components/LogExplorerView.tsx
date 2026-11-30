import React from 'react';
import { Download, Search, ShieldAlert, X } from 'lucide-react';
import { logsToCsv } from '../engine/dataGen';
import type { SOCEngine } from '../engine/socEngine';

interface LogExplorerViewProps {
  engine: SOCEngine;
  logType: 'signin' | 'activity';
  query: string;
  statusFilter: string;
  onChangeLogType: (t: 'signin' | 'activity') => void;
  onChangeQuery: (q: string) => void;
  onChangeStatusFilter: (s: string) => void;
  onInspectVisibleIntel: () => void;
}

function downloadCsvFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const LogExplorerView: React.FC<LogExplorerViewProps> = ({
  engine,
  logType,
  query,
  statusFilter,
  onChangeLogType,
  onChangeQuery,
  onChangeStatusFilter,
  onInspectVisibleIntel,
}) => {
  const signinRows =
    logType === 'signin' ? engine.filterSigninLogs(query, statusFilter) : [];
  const activityRows =
    logType === 'activity' ? engine.filterActivityLogs(query, statusFilter) : [];

  const totalCount =
    logType === 'signin' ? signinRows.length : activityRows.length;

  const handleDownload = () => {
    if (logType === 'signin') {
      downloadCsvFile('signin_logs.csv', logsToCsv(engine.dataset.signinLogs));
    } else {
      downloadCsvFile(
        'activity_logs.csv',
        logsToCsv(engine.dataset.activityLogs),
      );
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              24-Hour Shift Log Explorer
            </h1>
            <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
              Shift {engine.dataset.shiftDate} · {engine.dataset.signinLogs.length} sign-in events · {engine.dataset.activityLogs.length} activity events
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onInspectVisibleIntel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Check Visible Threat Intel
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download {logType === 'signin' ? 'signin_logs.csv' : 'activity_logs.csv'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Log source selector"
            className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
          >
            <button
              type="button"
              onClick={() => onChangeLogType('signin')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                logType === 'signin'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              signin_logs.csv
            </button>
            <button
              type="button"
              onClick={() => onChangeLogType('activity')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                logType === 'activity'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              activity_logs.csv
            </button>
          </div>

          <div className="relative min-w-[240px] flex-1">
            <label htmlFor="log-search" className="sr-only">
              Search logs by UPN, IP, operation, or details
            </label>
            <Search
              className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="log-search"
              type="text"
              value={query}
              onChange={(e) => onChangeQuery(e.target.value)}
              placeholder="Filter by UPN, source IP, country, operation, or risk flag..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search query"
                onClick={() => onChangeQuery('')}
                className="absolute top-2 right-2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div>
            <label htmlFor="log-status-filter" className="sr-only">
              Status filter
            </label>
            <select
              id="log-status-filter"
              value={statusFilter}
              onChange={(e) => onChangeStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-sky-400"
            >
              <option value="All">Status: All</option>
              <option value="Success">Status: Success</option>
              <option value="Failure">Status: Failure</option>
            </select>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-3 font-mono text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Showing {totalCount} matching rows
        </div>

        {totalCount === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600 dark:text-slate-400">
            No log rows match your current filter. Clear the search query or switch log sources.
          </div>
        ) : logType === 'signin' ? (
          <div className="max-h-[560px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300">
                <tr>
                  <th className="px-3 py-2.5 font-medium">ID</th>
                  <th className="px-3 py-2.5 font-medium">UTC</th>
                  <th className="px-3 py-2.5 font-medium">User UPN</th>
                  <th className="px-3 py-2.5 font-medium">Source IP / Geo</th>
                  <th className="px-3 py-2.5 font-medium">Application</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium">MFA</th>
                  <th className="px-3 py-2.5 font-medium">Risk / Failure</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono dark:divide-slate-800">
                {signinRows.map((row) => (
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
                      {row.user_upn}
                    </td>
                    <td className="px-3 py-2 text-slate-800 whitespace-nowrap dark:text-slate-200">
                      {row.source_ip} · {row.country}
                    </td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap dark:text-slate-300">
                      {row.app_name}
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
                    <td className="px-3 py-2 text-slate-600 break-words dark:text-slate-400">
                      {row.failure_reason !== 'None'
                        ? row.failure_reason
                        : row.risk_flag}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="max-h-[560px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-2.5 font-medium">ID</th>
                  <th className="px-4 py-2.5 font-medium">Timestamp</th>
                  <th className="px-4 py-2.5 font-medium">User UPN</th>
                  <th className="px-4 py-2.5 font-medium">Source IP</th>
                  <th className="px-4 py-2.5 font-medium">Workload</th>
                  <th className="px-4 py-2.5 font-medium">Operation</th>
                  <th className="px-4 py-2.5 font-medium">Target</th>
                  <th className="px-4 py-2.5 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono dark:divide-slate-800">
                {activityRows.map((row) => (
                  <tr
                    key={row.activity_id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-4 py-2 text-slate-500 whitespace-nowrap dark:text-slate-400">
                      {row.activity_id}
                    </td>
                    <td className="px-4 py-2 text-slate-700 whitespace-nowrap dark:text-slate-300">
                      {row.timestamp}
                    </td>
                    <td className="px-4 py-2 text-slate-900 whitespace-nowrap dark:text-slate-100">
                      {row.user_upn}
                    </td>
                    <td className="px-4 py-2 text-slate-800 whitespace-nowrap dark:text-slate-200">
                      {row.source_ip}
                    </td>
                    <td className="px-4 py-2 text-slate-700 whitespace-nowrap dark:text-slate-300">
                      {row.workload}
                    </td>
                    <td className="px-4 py-2 font-semibold text-slate-900 whitespace-nowrap dark:text-slate-100">
                      {row.operation}
                    </td>
                    <td className="px-4 py-2 text-slate-900 dark:text-slate-100">
                      {row.target_resource}
                    </td>
                    <td className="px-4 py-2 font-sans text-slate-700 dark:text-slate-300">
                      {row.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
