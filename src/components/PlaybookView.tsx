import React from 'react';
import { KNOWLEDGE_BASE } from '../engine/knowledgeBase';

export const PlaybookView: React.FC = () => {
  const { detect_steps, respond_actions, scenario_guides } =
    KNOWLEDGE_BASE.nist_playbook;

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
          NIST SP 800-61 Rev. 3 · Tier 1 Operations Reference
        </p>
        <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
          Detect &amp; Respond Triage Playbook
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Follow this four-step Detect sequence before choosing a Respond containment action and drafting your escalation note.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {detect_steps.map((item) => (
            <div
              key={item.step}
              className="rounded-md border border-slate-200 p-4 dark:border-slate-800 dark:bg-slate-950/50"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {item.step}
                </h2>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {item.nist_ref}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {item.guidance}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Respond Decision Matrix
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Match containment intensity to confirmed authentication outcome and post-auth impact
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
              <tr>
                <th className="px-5 py-3 font-medium">Recommended Action</th>
                <th className="px-5 py-3 font-medium">NIST Ref</th>
                <th className="px-5 py-3 font-medium">Typical Severity</th>
                <th className="px-5 py-3 font-medium">When to Apply</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {respond_actions.map((row) => (
                <tr
                  key={row.action}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <td className="px-5 py-3 font-semibold text-slate-900 dark:text-slate-100">
                    {row.action}
                  </td>
                  <td className="px-5 py-3 font-mono text-slate-600 whitespace-nowrap dark:text-slate-400">
                    {row.nist_ref}
                  </td>
                  <td className="px-5 py-3 font-mono text-slate-700 whitespace-nowrap dark:text-slate-300">
                    {row.severity_fit.join(' / ')}
                  </td>
                  <td className="px-5 py-3 text-slate-600 dark:text-slate-400">
                    {row.when_to_use}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Tier 1–3 Identity &amp; Access Scenario Patterns
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3 font-medium">Tier</th>
                <th className="px-4 py-3 font-medium">Scenario</th>
                <th className="px-4 py-3 font-medium">Key Indicators</th>
                <th className="px-4 py-3 font-medium">Verdict</th>
                <th className="px-4 py-3 font-medium">Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scenario_guides.map((guide) => (
                <tr
                  key={guide.name}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <td className="px-4 py-3 font-mono font-semibold text-slate-700 whitespace-nowrap dark:text-slate-300">
                    {guide.tier}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                    {guide.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                    {guide.indicators}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-800 whitespace-nowrap dark:text-slate-200">
                    {guide.verdict}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-800 whitespace-nowrap dark:text-slate-200">
                    {guide.severity}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
