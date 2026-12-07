import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import gsap from 'gsap';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App.tsx';
import type { LedgerAccount, LedgerApi } from '../../services/ledgerApi.ts';
import { createLedgerStore } from '../../stores/ledgerStore.ts';
import { createSimulationStore } from '../../stores/simulationStore.ts';
import { LiveLedgerPanel } from './LiveLedgerPanel.tsx';

afterEach(() => {
  vi.restoreAllMocks();
  gsap.globalTimeline.clear();
});

const SEED_ACCOUNTS: readonly LedgerAccount[] = [
  { name: 'Alice', balance: 1000 },
  { name: 'Bob', balance: 500 },
  { name: 'Carol', balance: 250 },
];

describe('LiveLedgerPanel', () => {
  it('loads balances, blocks L02 (G06) with 422, commits L01 (G08), resets, and syncs control lines', async () => {
    const user = userEvent.setup();
    const onSyncToStudio = vi.fn();

    const api: LedgerApi = {
      getHealth: vi.fn().mockResolvedValue({
        ok: true,
        configured: true,
        connected: true,
      }),
      getAccounts: vi.fn().mockResolvedValue({
        ok: true,
        accounts: SEED_ACCOUNTS,
      }),
      resetAccounts: vi.fn().mockResolvedValue({
        ok: true,
        accounts: SEED_ACCOUNTS,
      }),
      executeScript: vi.fn().mockImplementation(async (source: string) => {
        if (source.includes('SAVE(a)\nCOMMIT')) {
          return {
            status: 'BLOCKED',
            reason: 'REJECTED',
            message:
              'DPDA rejected script at line 4 (R4: OPEN_SAVEPOINT_BLOCKS_COMMIT).',
            controlSource: 'BEGIN\nSAVE(a)\nCOMMIT',
          };
        }
        return {
          status: 'COMMITTED',
          accounts: [
            { name: 'Alice', balance: 800 },
            { name: 'Bob', balance: 700 },
            { name: 'Carol', balance: 250 },
          ],
          executedSql: [
            {
              line: 1,
              label: 'BEGIN',
              sql: 'BEGIN',
              params: [],
              status: 'EXECUTED',
            },
            {
              line: 2,
              label: 'Debit Alice (-200)',
              sql: 'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
              params: [200, 'Alice'],
              status: 'EXECUTED',
            },
            {
              line: 8,
              label: 'COMMIT',
              sql: 'COMMIT',
              params: [],
              status: 'EXECUTED',
            },
          ],
          controlSource:
            'BEGIN\nSAVE(a)\nSAVE(b)\nROLLBACK(a)\nRELEASE(a)\nCOMMIT',
        };
      }),
    };

    const store = createLedgerStore(api);
    render(<LiveLedgerPanel store={store} onSyncToStudio={onSyncToStudio} />);

    await waitFor(() => {
      expect(screen.getByTestId('ledger-health-badge')).toHaveTextContent(
        'Connected',
      );
    });
    expect(screen.getByTestId('ledger-health-message')).toHaveAttribute(
      'aria-live',
      'polite',
    );
    expect(screen.getByTestId('account-balance-Alice')).toHaveTextContent(
      '1000',
    );

    // Switch to L02 (G06) and verify 422 block display.
    await user.selectOptions(screen.getByLabelText('Ledger preset'), 'L02');
    await user.click(screen.getByRole('button', { name: 'Load preset' }));
    expect(screen.getByTestId('ledger-client-preview')).toHaveTextContent('R4');

    await user.click(
      screen.getByRole('button', { name: 'Execute via TxGuard' }),
    );
    await waitFor(() => {
      expect(screen.getByTestId('ledger-outcome-banner')).toHaveTextContent(
        'BLOCKED BY TXGUARD (HTTP 422 · REJECTED) — 0 SQL statements sent',
      );
    });

    // Switch back to L01 (G08), execute commit, and verify SQL audit log + updated balances.
    await user.selectOptions(screen.getByLabelText('Ledger preset'), 'L01');
    await user.click(screen.getByRole('button', { name: 'Load preset' }));
    await user.click(
      screen.getByRole('button', { name: 'Execute via TxGuard' }),
    );

    await waitFor(() => {
      expect(screen.getByTestId('ledger-outcome-banner')).toHaveTextContent(
        'COMMITTED (HTTP 200)',
      );
    });
    expect(screen.getByTestId('account-balance-Alice')).toHaveTextContent(
      '800',
    );
    expect(screen.getByTestId('account-balance-Bob')).toHaveTextContent('700');
    expect(
      screen.getByText(
        'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
      ),
    ).toBeInTheDocument();

    // Sync control lines into DPDA Studio without TRANSFER lines.
    await user.click(
      screen.getByRole('button', { name: 'Sync control lines to DPDA Studio' }),
    );
    expect(onSyncToStudio).toHaveBeenCalledWith(
      'BEGIN\nSAVE(a)\nSAVE(b)\nROLLBACK(a)\nRELEASE(a)\nCOMMIT',
    );

    // Reset demo accounts back to seed values.
    await user.click(
      screen.getByRole('button', { name: 'Reset Demo Accounts' }),
    );
    await waitFor(() => {
      expect(screen.getByTestId('account-balance-Alice')).toHaveTextContent(
        '1000',
      );
    });
  });

  it('renders 409 DB_RUNTIME_ERROR rollback banner and UNCONFIGURED badge cleanly', async () => {
    const user = userEvent.setup();
    const api: LedgerApi = {
      getHealth: vi.fn().mockResolvedValue({
        ok: true,
        configured: false,
        connected: false,
      }),
      getAccounts: vi.fn(),
      resetAccounts: vi.fn(),
      executeScript: vi.fn().mockResolvedValue({
        status: 'DB_RUNTIME_ERROR',
        message: 'balance check constraint failed',
        pgCode: '23514',
        rolledBack: true,
        accounts: SEED_ACCOUNTS,
        executedSql: [
          {
            line: 2,
            label: 'Debit Alice (-5000)',
            sql: 'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
            params: [5000, 'Alice'],
            status: 'FAILED',
          },
        ],
        controlSource: 'BEGIN\nCOMMIT',
      }),
    };

    const store = createLedgerStore(api);
    render(<LiveLedgerPanel store={store} onSyncToStudio={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByTestId('ledger-health-badge')).toHaveTextContent(
        'Not configured',
      );
    });

    await user.click(
      screen.getByRole('button', { name: 'Execute via TxGuard' }),
    );
    await waitFor(() => {
      expect(screen.getByTestId('ledger-outcome-banner')).toHaveTextContent(
        'POSTGRESQL RUNTIME ERROR (HTTP 409 · SQLSTATE 23514) — Transaction rolled back.',
      );
    });
  });

  it('renders Unavailable badge and API UNAVAILABLE banner when API is unreachable', async () => {
    const user = userEvent.setup();
    const api: LedgerApi = {
      getHealth: vi.fn().mockResolvedValue({
        ok: false,
        configured: false,
        connected: false,
        error: 'Ledger API returned HTTP 502. Start npm run server.',
      }),
      getAccounts: vi.fn(),
      resetAccounts: vi.fn(),
      executeScript: vi.fn().mockResolvedValue({
        status: 'ERROR',
        httpStatus: 502,
        error: 'Execution request failed (HTTP 502).',
      }),
    };

    const store = createLedgerStore(api);
    render(<LiveLedgerPanel store={store} onSyncToStudio={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByTestId('ledger-health-badge')).toHaveTextContent(
        'Unavailable',
      );
    });

    await user.click(
      screen.getByRole('button', { name: 'Execute via TxGuard' }),
    );
    await waitFor(() => {
      expect(screen.getByTestId('ledger-outcome-banner')).toHaveTextContent(
        'API UNAVAILABLE (HTTP 502)',
      );
    });
  });

  it('does not mount LiveLedgerPanel inside App when VITE_ENABLE_LIVE_LEDGER is unset', () => {
    const simStore = createSimulationStore();
    render(<App store={simStore} />);
    expect(
      screen.queryByRole('region', { name: 'Live Supabase Transaction Guard' }),
    ).not.toBeInTheDocument();
  });

  it('animates only changed account balance cards inside gsap.context() and cleans up on unmount', async () => {
    const user = userEvent.setup();
    const createdContexts: gsap.Context[] = [];
    const originalContext = gsap.context.bind(gsap);
    const contextSpy = vi
      .spyOn(gsap, 'context')
      .mockImplementation((func, scope) => {
        const ctx = originalContext(func, scope);
        createdContexts.push(ctx);
        return ctx;
      });
    const fromToSpy = vi.spyOn(gsap, 'fromTo');

    const api: LedgerApi = {
      getHealth: vi.fn().mockResolvedValue({
        ok: true,
        configured: true,
        connected: true,
      }),
      getAccounts: vi.fn().mockResolvedValue({
        ok: true,
        accounts: SEED_ACCOUNTS,
      }),
      resetAccounts: vi.fn().mockResolvedValue({
        ok: true,
        accounts: SEED_ACCOUNTS,
      }),
      executeScript: vi.fn().mockResolvedValue({
        status: 'COMMITTED',
        accounts: [
          { name: 'Alice', balance: 800 },
          { name: 'Bob', balance: 700 },
          { name: 'Carol', balance: 250 },
        ],
        executedSql: [],
        controlSource: 'BEGIN\nCOMMIT',
      }),
    };

    const store = createLedgerStore(api);
    const { unmount } = render(
      <LiveLedgerPanel store={store} onSyncToStudio={vi.fn()} />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('account-balance-Alice')).toHaveTextContent(
        '1000',
      );
    });
    expect(contextSpy).not.toHaveBeenCalled();
    expect(fromToSpy).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole('button', { name: 'Execute via TxGuard' }),
    );
    await waitFor(() => {
      expect(screen.getByTestId('account-balance-Alice')).toHaveTextContent(
        '800',
      );
    });

    expect(contextSpy).toHaveBeenCalledTimes(1);
    expect(fromToSpy).toHaveBeenCalledTimes(2);
    const animatedAccountNames = fromToSpy.mock.calls.map(([target]) =>
      (target as HTMLElement).getAttribute('data-account-card'),
    );
    expect(animatedAccountNames).toEqual(['Alice', 'Bob']);

    unmount();
    expect(createdContexts[0]?.isReverted).toBe(true);
    expect(gsap.globalTimeline.getChildren()).toHaveLength(0);
  });

  it('bypasses GSAP balance animations under prefers-reduced-motion while updating balances and outcome', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));

    const contextSpy = vi.spyOn(gsap, 'context');
    const fromToSpy = vi.spyOn(gsap, 'fromTo');

    const api: LedgerApi = {
      getHealth: vi.fn().mockResolvedValue({
        ok: true,
        configured: true,
        connected: true,
      }),
      getAccounts: vi.fn().mockResolvedValue({
        ok: true,
        accounts: SEED_ACCOUNTS,
      }),
      resetAccounts: vi.fn().mockResolvedValue({
        ok: true,
        accounts: SEED_ACCOUNTS,
      }),
      executeScript: vi.fn().mockResolvedValue({
        status: 'COMMITTED',
        accounts: [
          { name: 'Alice', balance: 800 },
          { name: 'Bob', balance: 700 },
          { name: 'Carol', balance: 250 },
        ],
        executedSql: [],
        controlSource: 'BEGIN\nCOMMIT',
      }),
    };

    const store = createLedgerStore(api);
    render(<LiveLedgerPanel store={store} onSyncToStudio={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByTestId('account-balance-Alice')).toHaveTextContent(
        '1000',
      );
    });

    await user.click(
      screen.getByRole('button', { name: 'Execute via TxGuard' }),
    );
    await waitFor(() => {
      expect(screen.getByTestId('ledger-outcome-banner')).toHaveTextContent(
        'COMMITTED (HTTP 200)',
      );
    });

    expect(screen.getByTestId('account-balance-Alice')).toHaveTextContent(
      '800',
    );
    expect(screen.getByTestId('account-balance-Bob')).toHaveTextContent('700');
    expect(contextSpy).not.toHaveBeenCalled();
    expect(fromToSpy).not.toHaveBeenCalled();
  });
});
