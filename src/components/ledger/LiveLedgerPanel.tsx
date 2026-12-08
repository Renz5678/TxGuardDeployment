/**
 * Opt-in Live Supabase Transaction Guard panel (D14).
 * Mounted only when VITE_ENABLE_LIVE_LEDGER === 'true' so default v1.0.1 builds
 * stay 100% offline with zero network calls.
 * Show the script, then the account balances and the result of the run.
 */
import gsap from 'gsap';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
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
import { prefersReducedMotion } from '../formatters.ts';

export type LiveLedgerPanelProps = {
  readonly store?: typeof useLedgerStore;
  readonly onSyncToStudio: (controlSource: string) => void;
};

function healthPillStyle(status: LedgerHealthStatus): string {
  switch (status) {
    case 'CONNECTED':
      return 'bg-[#daed6d]/40 text-[#101010]';
    case 'UNCONFIGURED':
      return 'bg-amber-100 text-amber-950';
    case 'ERROR':
      return 'bg-rose-100 text-rose-950';
    case 'IDLE':
    case 'CHECKING':
      return 'bg-[#f4f4f2] text-[#5c5b59]';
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
      return 'Checking…';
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
    <div
      role="region"
      aria-label="SQL audit table"
      tabIndex={0}
      className="tx-well overflow-x-auto border border-black/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101010]"
    >
      <table
        aria-label="SQL audit"
        className="min-w-full divide-y divide-black/[0.08] text-left text-xs"
      >
        <thead className="bg-[#f4f4f2] text-[#5c5b59]">
          <tr>
            <th scope="col" className="px-2.5 py-1.5 font-semibold">
              Line
            </th>
            <th scope="col" className="px-2.5 py-1.5 font-semibold">
              Step
            </th>
            <th scope="col" className="px-2.5 py-1.5 font-semibold">
              SQL
            </th>
            <th scope="col" className="px-2.5 py-1.5 font-semibold">
              Params
            </th>
            <th scope="col" className="px-2.5 py-1.5 font-semibold">
              Status
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/[0.06] bg-white/80 font-mono">
          {entries.map((entry, idx) => (
            <tr
              key={`${entry.line}-${entry.label}-${idx}`}
              className="transition-colors duration-150 hover:bg-[#f4f4f2]"
            >
              <td className="px-2.5 py-1.5 text-[#5c5b59]">{entry.line}</td>
              <td className="px-2.5 py-1.5 font-sans text-[#101010]">
                {entry.label}
              </td>
              <td className="min-w-36 px-2.5 py-1.5 text-[#101010]">
                {entry.sql}
              </td>
              <td className="px-2.5 py-1.5 text-[#5c5b59]">
                {entry.params.length > 0 ? JSON.stringify(entry.params) : '—'}
              </td>
              <td className="px-2.5 py-1.5">
                <span
                  className={
                    entry.status === 'EXECUTED'
                      ? 'text-[#5c5b59]'
                      : 'font-semibold text-rose-800'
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
      return <p className="text-[#5c5b59]">No run yet.</p>;
    case 'COMMITTED':
      return (
        <div
          key="COMMITTED"
          role="status"
          data-testid="ledger-outcome-banner"
          className="space-y-2 text-[#101010]"
        >
          <p className="font-semibold">
            Committed{' '}
            <span className="font-normal text-[#5c5b59]">(HTTP 200)</span>
          </p>
          <p>
            {outcome.executedSql.length} SQL statements ran in one transaction.
          </p>
          <SqlAuditTable entries={outcome.executedSql} />
        </div>
      );
    case 'BLOCKED':
      return (
        <div
          key={`BLOCKED-${outcome.reason}`}
          role="alert"
          data-testid="ledger-outcome-banner"
          className="space-y-1 text-[#101010]"
        >
          <p className="font-semibold">
            Blocked by TxGuard{' '}
            <span className="font-normal text-[#5c5b59]">
              (HTTP 422 · {outcome.reason})
            </span>
          </p>
          <p>{outcome.message}</p>
          <p className="text-[#5c5b59]">0 SQL statements sent to PostgreSQL.</p>
        </div>
      );
    case 'DB_RUNTIME_ERROR':
      return (
        <div
          key={`DB_RUNTIME_ERROR-${outcome.pgCode ?? 'none'}`}
          role="alert"
          data-testid="ledger-outcome-banner"
          className="space-y-2 text-[#101010]"
        >
          <p className="font-semibold">
            PostgreSQL error{' '}
            <span className="font-normal text-[#5c5b59]">
              (HTTP 409{outcome.pgCode ? ` · SQLSTATE ${outcome.pgCode}` : ''})
            </span>
          </p>
          <p>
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
          key={`ERROR-${outcome.httpStatus}`}
          role="alert"
          data-testid="ledger-outcome-banner"
          className="space-y-1 text-[#101010]"
        >
          <p className="font-semibold">
            Ledger API unavailable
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

  const containerRef = useRef<HTMLElement | null>(null);
  const prevBalancesRef = useRef<Map<string, number>>(new Map());

  const [pickedPresetId, setPickedPresetId] = useState<string>(
    () => store.getState().selectedPresetId ?? DEFAULT_LEDGER_EXAMPLE.id,
  );

  useEffect(() => {
    void store.getState().refreshStatus();
  }, [store]);

  useEffect(() => {
    const prevBalances = prevBalancesRef.current;
    const changed: { readonly name: string; readonly delta: number }[] = [];

    for (const account of accounts) {
      const previous = prevBalances.get(account.name);
      if (previous !== undefined && previous !== account.balance) {
        changed.push({
          name: account.name,
          delta: account.balance - previous,
        });
      }
    }

    const nextBalances = new Map<string, number>();
    for (const account of accounts) {
      nextBalances.set(account.name, account.balance);
    }
    prevBalancesRef.current = nextBalances;

    if (changed.length === 0 || prefersReducedMotion()) {
      return;
    }

    const root = containerRef.current;
    if (!root) {
      return;
    }

    const ctx = gsap.context(() => {
      for (const item of changed) {
        const row = root.querySelector(
          `[data-account-row="${CSS.escape(item.name)}"]`,
        );
        if (!row) {
          continue;
        }
        const isIncrease = item.delta > 0;
        gsap.fromTo(
          row,
          {
            backgroundColor: isIncrease ? '#ecfdf5' : '#fffbeb',
          },
          {
            backgroundColor: '#ffffff',
            duration: 0.26,
            ease: 'power2.out',
            clearProps: 'backgroundColor',
          },
        );
      }
    }, root);

    return () => {
      ctx.revert();
    };
  }, [accounts]);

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
      ref={containerRef}
      id="live-ledger-section"
      tabIndex={-1}
      aria-labelledby="live-ledger-title"
      className="tx-card flex flex-col gap-5 p-4 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
        <div>
          <h2
            id="live-ledger-title"
            className="text-lg leading-6 font-semibold tracking-[-0.02em] text-[#101010]"
          >
            Live Ledger
          </h2>
          <p
            data-testid="ledger-health-message"
            aria-live="polite"
            className="mt-1 text-[13px] text-[#5c5b59]"
          >
            {healthMessage}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            data-testid="ledger-health-badge"
            className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${healthPillStyle(healthStatus)}`}
          >
            {healthBadgeLabel(healthStatus)}
          </span>
          <button
            type="button"
            disabled={isBusy || healthStatus === 'CHECKING'}
            onClick={() => void refreshStatus()}
            className="tx-btn rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[12.5px] font-semibold text-[#101010] hover:bg-[#f4f4f2] disabled:opacity-40"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1.5">
            <label
              htmlFor="ledger-preset-select"
              className="col-span-full text-[13px] font-semibold text-[#101010]"
            >
              Ledger preset
            </label>
            <select
              id="ledger-preset-select"
              value={pickedPreset.id}
              onChange={(event) => setPickedPresetId(event.target.value)}
              className="tx-select min-h-10 w-full min-w-0 rounded-full border border-black/[0.08] bg-white px-3.5 text-[13px] font-medium text-[#101010] focus:border-[#101010]"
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
              className="tx-btn min-h-10 rounded-full border border-black/[0.08] bg-white px-3.5 text-[13px] font-semibold text-[#101010] hover:bg-[#f4f4f2] disabled:opacity-40"
            >
              Load preset
            </button>
          </div>

          <p className="text-[13px] leading-relaxed text-[#5c5b59]">
            {pickedPreset.description}
          </p>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="live-ledger-script"
                className="text-[13px] font-semibold text-[#101010]"
              >
                Transaction script
              </label>
              <span
                data-testid="ledger-client-preview"
                className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                  clientPreview.kind === 'CLOSED'
                    ? 'bg-[#daed6d]/40 text-[#101010]'
                    : 'bg-amber-100 text-amber-950'
                }`}
              >
                Local check · {clientPreview.label}
              </span>
            </div>
            <textarea
              id="live-ledger-script"
              rows={9}
              value={source}
              onChange={(event) => setSource(event.target.value)}
              spellCheck={false}
              className="min-h-44 w-full resize-y rounded-[14px] border border-black/[0.08] bg-[#f4f4f2] p-3 font-mono text-[13px] leading-relaxed text-[#101010] caret-[#101010] selection:bg-[#daed6d] focus:border-[#101010] focus:bg-white sm:p-4"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void execute()}
              className="tx-btn min-h-10 rounded-full bg-[#101010] px-4 text-[13px] font-semibold text-white hover:bg-[#292929] disabled:opacity-40"
            >
              Run transaction
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={handleSync}
              className="tx-btn min-h-10 rounded-full border border-black/[0.08] bg-white px-3.5 text-[13px] font-semibold text-[#101010] hover:bg-[#f4f4f2] disabled:opacity-40"
            >
              Send control lines to Studio
            </button>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4 border-t border-black/[0.08] pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#101010]">
                Demo balances
              </h3>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void resetAccounts()}
                className="tx-btn rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[12.5px] font-semibold text-[#101010] hover:bg-[#f4f4f2] disabled:opacity-40"
              >
                Reset demo accounts
              </button>
            </div>
            {accounts.length > 0 ? (
              <dl
                data-testid="ledger-accounts-list"
                className="tx-well grid grid-cols-3 gap-2 p-2"
              >
                {accounts.map((account) => (
                  <div
                    key={account.name}
                    data-account-row={account.name}
                    className="min-w-0 rounded-[10px] bg-white px-3 py-2.5 ring-1 ring-black/[0.05]"
                  >
                    <dt className="text-[12px] font-medium text-[#5c5b59]">
                      {account.name}
                    </dt>
                    <dd
                      data-testid={`account-balance-${account.name}`}
                      className="mt-0.5 font-mono text-[17px] font-semibold tabular-nums text-[#101010]"
                    >
                      {account.balance}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="tx-well p-3 text-[13px] text-[#5c5b59]">
                {healthStatus === 'CHECKING'
                  ? 'Loading balances…'
                  : 'No balances available.'}
              </p>
            )}
          </div>

          <div className="flex flex-1 flex-col gap-2 text-[13px]">
            <h3 className="text-sm font-semibold text-[#101010]">Run result</h3>
            <div className="tx-well flex-1 p-3.5">
              <p role="status" className="empty:hidden text-[#5c5b59]">
                {isBusy ? 'Waiting for the ledger API…' : ''}
              </p>
              {(!isBusy || lastOutcome.status !== 'IDLE') && (
                <OutcomeBanner outcome={lastOutcome} />
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
