/**
 * Opt-in Live Supabase Transaction Guard panel (D14).
 * Mounted only when VITE_ENABLE_LIVE_LEDGER === 'true' so default v1.0.1 builds
 * stay 100% offline with zero network calls.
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

export type LiveLedgerPanelProps = {
  readonly store?: typeof useLedgerStore;
  readonly onSyncToStudio: (controlSource: string) => void;
};

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function healthDotStyle(status: LedgerHealthStatus): string {
  switch (status) {
    case 'CONNECTED':
      return 'bg-emerald-500';
    case 'UNCONFIGURED':
      return 'bg-amber-500';
    case 'ERROR':
      return 'bg-rose-500';
    case 'IDLE':
    case 'CHECKING':
      return 'bg-slate-400';
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}

function healthBadgeStyle(status: LedgerHealthStatus): string {
  switch (status) {
    case 'CONNECTED':
      return 'bg-[#daed6d] text-[#101010] border-[#101010]/15';
    case 'UNCONFIGURED':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'ERROR':
      return 'bg-rose-100 text-rose-900 border-rose-300';
    case 'IDLE':
    case 'CHECKING':
      return 'bg-[#f4f4f2] text-[#5c5b59] border-black/[0.08]';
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
    <div className="tx-well overflow-x-auto border border-black/[0.08]">
      <table className="min-w-full divide-y divide-black/[0.08] text-left text-xs">
        <thead className="bg-[#f4f4f2] text-[#5c5b59]">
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
              <td className="px-2.5 py-1.5 text-[#101010]">{entry.sql}</td>
              <td className="px-2.5 py-1.5 text-[#5c5b59]">
                {entry.params.length > 0 ? JSON.stringify(entry.params) : '—'}
              </td>
              <td className="px-2.5 py-1.5">
                <span
                  className={
                    entry.status === 'EXECUTED'
                      ? 'rounded-full bg-[#daed6d] px-2 py-0.5 font-semibold text-[#101010]'
                      : 'rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-900'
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
          key="COMMITTED"
          role="status"
          data-testid="ledger-outcome-banner"
          className="tx-verdict-enter space-y-2 rounded-[14px] border border-[#101010]/12 bg-[#daed6d]/25 p-3.5 text-xs text-[#101010]"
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
          key={`BLOCKED-${outcome.reason}`}
          role="alert"
          data-testid="ledger-outcome-banner"
          className="tx-verdict-enter space-y-1 rounded-[14px] border border-amber-300/80 bg-amber-50/90 p-3.5 text-xs text-amber-950"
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
          key={`DB_RUNTIME_ERROR-${outcome.pgCode ?? 'none'}`}
          role="alert"
          data-testid="ledger-outcome-banner"
          className="tx-verdict-enter space-y-2 rounded-[14px] border border-rose-300/80 bg-rose-50/90 p-3.5 text-xs text-rose-950"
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
          key={`ERROR-${outcome.httpStatus}`}
          role="alert"
          data-testid="ledger-outcome-banner"
          className="tx-verdict-enter rounded-[14px] border border-purple-300/80 bg-purple-50/90 p-3.5 text-xs text-purple-950"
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
        const card = root.querySelector(
          `[data-account-card="${CSS.escape(item.name)}"]`,
        );
        if (!card) {
          continue;
        }
        const isIncrease = item.delta > 0;
        gsap.fromTo(
          card,
          {
            scale: 1.04,
            backgroundColor: isIncrease ? '#ecfdf5' : '#fffbeb',
            borderColor: isIncrease ? '#10b981' : '#f59e0b',
          },
          {
            scale: 1,
            backgroundColor: '#f8fafc',
            borderColor: '#e2e8f0',
            duration: 0.26,
            ease: 'power2.out',
            clearProps: 'transform,backgroundColor,borderColor',
          },
        );
      }
    }, containerRef);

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
      aria-label="Live Supabase Transaction Guard"
      className="tx-card space-y-4 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] pb-3">
        <div>
          <h2 className="text-base font-semibold tracking-[-0.015em] text-[#101010]">
            Live Supabase Transaction Guard (Opt-in Demo)
          </h2>
          <p
            data-testid="ledger-health-message"
            aria-live="polite"
            className="text-xs text-[#5c5b59]"
          >
            {healthMessage}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            data-testid="ledger-health-badge"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-150 ${healthBadgeStyle(healthStatus)}`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${healthDotStyle(healthStatus)}`}
            />
            {healthBadgeLabel(healthStatus)}
          </span>
          <button
            type="button"
            disabled={isBusy || healthStatus === 'CHECKING'}
            onClick={() => void refreshStatus()}
            className="tx-btn rounded-full border border-black/[0.08] bg-white px-3.5 py-1 text-xs font-semibold text-[#101010] hover:bg-[#f4f4f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101010] disabled:opacity-40"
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
              className="text-xs font-semibold text-[#5c5b59]"
            >
              Ledger preset
            </label>
            <select
              id="ledger-preset-select"
              aria-label="Ledger preset"
              value={pickedPreset.id}
              onChange={(event) => setPickedPresetId(event.target.value)}
              className="min-w-0 flex-1 rounded-full border border-black/[0.08] bg-[#f4f4f2] px-3.5 py-1.5 text-xs font-medium text-[#101010] focus:border-[#101010] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#101010]/20"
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
              className="tx-btn rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#101010] hover:bg-[#f4f4f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101010] disabled:opacity-40"
            >
              Load preset
            </button>
          </div>

          <p className="text-xs text-[#5c5b59]">{pickedPreset.description}</p>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="live-ledger-script"
                className="text-xs font-semibold text-[#5c5b59]"
              >
                Transaction + TRANSFER script
              </label>
              <span
                data-testid="ledger-client-preview"
                className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold transition-colors duration-150 ${
                  clientPreview.kind === 'CLOSED'
                    ? 'bg-[#daed6d] text-[#101010]'
                    : 'bg-amber-100 text-amber-950'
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
              className="w-full rounded-[14px] border border-black/[0.08] bg-[#f4f4f2] p-3 font-mono text-xs text-[#101010] focus:border-[#101010] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#101010]/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void execute()}
              className="tx-btn rounded-full bg-[#101010] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#292929] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101010] disabled:opacity-40"
            >
              {isBusy ? 'Running...' : 'Execute via TxGuard'}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={handleSync}
              className="tx-btn rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#101010] hover:bg-[#f4f4f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101010] disabled:opacity-40"
            >
              Sync control lines to DPDA Studio
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void resetAccounts()}
              className="tx-btn rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#101010] hover:bg-[#f4f4f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101010] disabled:opacity-40"
            >
              Reset Demo Accounts
            </button>
          </div>
        </div>

        <div className="space-y-3 lg:col-span-5">
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-[#5c5b59] uppercase">
              Live Supabase Balances (
              <code className="font-mono text-[#101010] normal-case">
                demo_accounts
              </code>
              )
            </h3>
            {accounts.length > 0 ? (
              <dl
                data-testid="ledger-accounts-list"
                className="mt-2 grid grid-cols-3 gap-2.5"
              >
                {accounts.map((account) => (
                  <div
                    key={account.name}
                    data-account-card={account.name}
                    className="tx-well border border-black/[0.07] p-3.5 text-center transition-[border-color,background-color] duration-150"
                  >
                    <dt className="text-xs font-semibold text-[#5c5b59]">
                      {account.name}
                    </dt>
                    <dd
                      data-testid={`account-balance-${account.name}`}
                      className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#101010]"
                    >
                      {account.balance}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-1 text-xs text-[#5c5b59]">
                No live balances loaded. Configure{' '}
                <code className="font-mono text-[#101010]">.env</code> and start{' '}
                <code className="font-mono text-[#101010]">npm run server</code>
                .
              </p>
            )}
          </div>

          <OutcomeBanner outcome={lastOutcome} />
        </div>
      </div>
    </section>
  );
}
