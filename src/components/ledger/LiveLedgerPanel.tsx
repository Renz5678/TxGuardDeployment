/**
 * Opt-in Live Supabase Transaction Guard panel (D14).
 * Mounted only when VITE_ENABLE_LIVE_LEDGER === 'true' so default v1.0.1 builds
 * stay 100% offline with zero network calls.
 */
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_LEDGER_EXAMPLE,
  LEDGER_EXAMPLES,
} from '../../data/ledgerExamples.ts';
import type { ExecutedSqlEntry } from '../../services/ledgerApi.ts';
import {
  previewClientGuard,
  projectControlLines,
  useLedgerStore,
  type LedgerHealthStatus,
  type LedgerOutcome,
} from '../../stores/ledgerStore.ts';

export type LiveLedgerPanelProps = {
  readonly store?: typeof useLedgerStore;
  readonly onSyncToStudio: (controlSource: string) => void;
};

function healthBadgeStyle(status: LedgerHealthStatus): string {
  switch (status) {
    case 'CONNECTED':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    case 'UNCONFIGURED':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'ERROR':
      return 'bg-rose-100 text-rose-900 border-rose-300';
    case 'IDLE':
    case 'CHECKING':
      return 'bg-slate-100 text-slate-700 border-slate-300';
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}

function healthBadgeLabel(status: LedgerHealthStatus): string {
  switch (status) {
    case 'CONNECTED':
      return 'Connected';
    case 'UNCONFIGURED':
      return 'Not configured';
    case 'ERROR':
      return 'Unavailable';
    case 'CHECKING':
      return 'Checking...';
    case 'IDLE':
      return 'Idle';
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}

function SqlAuditTable({
  entries,
}: {
  readonly entries: readonly ExecutedSqlEntry[];
}) {
  if (entries.length === 0) {
    return null;
  }

  return (
    <div className="overflow-x-auto rounded border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
        <thead className="bg-slate-50 text-slate-700">
          <tr>
            <th scope="col" className="px-2.5 py-1.5 font-semibold">
              Line
            </th>
            <th scope="col" className="px-2.5 py-1.5 font-semibold">
              Step
            </th>
            <th scope="col" className="px-2.5 py-1.5 font-semibold">
              PostgreSQL SQL
            </th>
            <th scope="col" className="px-2.5 py-1.5 font-semibold">
              Params
            </th>
            <th scope="col" className="px-2.5 py-1.5 font-semibold">
              Status
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 font-mono">
          {entries.map((entry, idx) => (
            <tr key={`${entry.line}-${entry.label}-${idx}`}>
              <td className="px-2.5 py-1.5 text-slate-600">{entry.line}</td>
              <td className="px-2.5 py-1.5 font-sans text-slate-800">
                {entry.label}
              </td>
              <td className="px-2.5 py-1.5 text-slate-900">{entry.sql}</td>
              <td className="px-2.5 py-1.5 text-slate-600">
                {entry.params.length > 0 ? JSON.stringify(entry.params) : '—'}
              </td>
              <td className="px-2.5 py-1.5">
                <span
                  className={
                    entry.status === 'EXECUTED'
                      ? 'rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-900'
                      : 'rounded bg-rose-100 px-1.5 py-0.5 text-rose-900'
                  }
                >
                  {entry.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OutcomeBanner({ outcome }: { readonly outcome: LedgerOutcome }) {
  switch (outcome.status) {
    case 'IDLE':
      return null;
    case 'COMMITTED':
      return (
        <div
          role="status"
          data-testid="ledger-outcome-banner"
          className="space-y-2 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950"
        >
          <p className="font-semibold">
            COMMITTED (HTTP 200) — {outcome.executedSql.length} SQL statements
            executed atomically.
          </p>
          <SqlAuditTable entries={outcome.executedSql} />
        </div>
      );
    case 'BLOCKED':
      return (
        <div
          role="alert"
          data-testid="ledger-outcome-banner"
          className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
        >
          <p className="font-semibold">
            BLOCKED BY TXGUARD (HTTP 422 · {outcome.reason}) — 0 SQL statements
            sent to PostgreSQL.
          </p>
          <p>{outcome.message}</p>
        </div>
      );
    case 'DB_RUNTIME_ERROR':
      return (
        <div
          role="alert"
          data-testid="ledger-outcome-banner"
          className="space-y-2 rounded-md border border-rose-300 bg-rose-50 p-3 text-xs text-rose-950"
        >
          <p className="font-semibold">
            POSTGRESQL RUNTIME ERROR (HTTP 409
            {outcome.pgCode ? ` · SQLSTATE ${outcome.pgCode}` : ''}) —{' '}
            {outcome.rolledBack
              ? 'Transaction rolled back.'
              : 'Rollback status unknown.'}
          </p>
          <p>{outcome.message}</p>
          <SqlAuditTable entries={outcome.executedSql} />
        </div>
      );
    case 'ERROR':
      return (
        <div
          role="alert"
          data-testid="ledger-outcome-banner"
          className="rounded-md border border-purple-300 bg-purple-50 p-3 text-xs text-purple-950"
        >
          <p className="font-semibold">
            API UNAVAILABLE
            {outcome.httpStatus > 0 ? ` (HTTP ${outcome.httpStatus})` : ''}
          </p>
          <p className="mt-1">{outcome.error}</p>
        </div>
      );
    default: {
      const unreachable: never = outcome;
      return unreachable;
    }
  }
}

export function LiveLedgerPanel({
  store = useLedgerStore,
  onSyncToStudio,
}: LiveLedgerPanelProps) {
  const source = store((s) => s.source);
  const healthStatus = store((s) => s.healthStatus);
  const healthMessage = store((s) => s.healthMessage);
  const accounts = store((s) => s.accounts);
  const isBusy = store((s) => s.isBusy);
  const lastOutcome = store((s) => s.lastOutcome);

  const setSource = store((s) => s.setSource);
  const loadPreset = store((s) => s.loadPreset);
  const refreshStatus = store((s) => s.refreshStatus);
  const execute = store((s) => s.execute);
  const resetAccounts = store((s) => s.resetAccounts);

  const [pickedPresetId, setPickedPresetId] = useState<string>(
    () => store.getState().selectedPresetId ?? DEFAULT_LEDGER_EXAMPLE.id,
  );

  useEffect(() => {
    void store.getState().refreshStatus();
  }, [store]);

  const pickedPreset =
    LEDGER_EXAMPLES.find((preset) => preset.id === pickedPresetId) ??
    DEFAULT_LEDGER_EXAMPLE;

  const deferredSource = useDeferredValue(source);
  const clientPreview = useMemo(
    () => previewClientGuard(deferredSource),
    [deferredSource],
  );

  const handleSync = () => {
    onSyncToStudio(projectControlLines(source));
  };

  return (
    <section
      id="live-ledger-section"
      tabIndex={-1}
      aria-label="Live Supabase Transaction Guard"
      className="space-y-4 rounded-lg border border-indigo-200 bg-white p-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-slate-900 uppercase">
            Live Supabase Transaction Guard (Opt-in Demo)
          </h2>
          <p
            data-testid="ledger-health-message"
            aria-live="polite"
            className="text-xs text-slate-600"
          >
            {healthMessage}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            data-testid="ledger-health-badge"
            className={`rounded border px-2 py-0.5 text-xs font-semibold ${healthBadgeStyle(healthStatus)}`}
          >
            {healthBadgeLabel(healthStatus)}
          </span>
          <button
            type="button"
            disabled={isBusy || healthStatus === 'CHECKING'}
            onClick={() => void refreshStatus()}
            className="tx-btn rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="ledger-preset-select"
              className="text-xs font-semibold text-slate-700"
            >
              Ledger preset
            </label>
            <select
              id="ledger-preset-select"
              aria-label="Ledger preset"
              value={pickedPreset.id}
              onChange={(event) => setPickedPresetId(event.target.value)}
              className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-500"
            >
              {LEDGER_EXAMPLES.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => loadPreset(pickedPreset)}
              className="tx-btn rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50"
            >
              Load preset
            </button>
          </div>

          <p className="text-xs text-slate-600">{pickedPreset.description}</p>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="live-ledger-script"
                className="text-xs font-semibold text-slate-700"
              >
                Transaction + TRANSFER script
              </label>
              <span
                data-testid="ledger-client-preview"
                className={`rounded px-2 py-0.5 font-mono text-xs font-medium ${
                  clientPreview.kind === 'CLOSED'
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                Client DPDA: {clientPreview.label}
              </span>
            </div>
            <textarea
              id="live-ledger-script"
              aria-label="Live ledger transaction script"
              rows={8}
              value={source}
              onChange={(event) => setSource(event.target.value)}
              spellCheck={false}
              className="w-full rounded-md border border-slate-300 bg-slate-50 p-2.5 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void execute()}
              className="tx-btn rounded-md bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50"
            >
              {isBusy ? 'Running...' : 'Execute via TxGuard'}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={handleSync}
              className="tx-btn rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50"
            >
              Sync control lines to DPDA Studio
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void resetAccounts()}
              className="tx-btn rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50"
            >
              Reset Demo Accounts
            </button>
          </div>
        </div>

        <div className="space-y-3 lg:col-span-5">
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
              Live Supabase Balances (
              <code className="font-mono normal-case">demo_accounts</code>)
            </h3>
            {accounts.length > 0 ? (
              <dl
                data-testid="ledger-accounts-list"
                className="mt-2 grid grid-cols-3 gap-2"
              >
                {accounts.map((account) => (
                  <div
                    key={account.name}
                    className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-center"
                  >
                    <dt className="text-xs font-medium text-slate-600">
                      {account.name}
                    </dt>
                    <dd
                      data-testid={`account-balance-${account.name}`}
                      className="mt-0.5 font-mono text-base font-bold text-slate-900"
                    >
                      {account.balance}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-1 text-xs text-slate-500">
                No live balances loaded. Configure{' '}
                <code className="font-mono">.env</code> and start{' '}
                <code className="font-mono">npm run server</code>.
              </p>
            )}
          </div>

          <OutcomeBanner outcome={lastOutcome} />
        </div>
      </div>
    </section>
  );
}
