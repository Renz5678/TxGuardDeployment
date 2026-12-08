import { expect, test } from '@playwright/test';
import {
  getMonacoTextbox,
  getResultStatus,
  openDpdaPanel,
  openStudio,
  setEditorSource,
} from './helpers.ts';

type AccountRow = { readonly name: string; readonly balance: number };

const SEED_ACCOUNTS: readonly AccountRow[] = [
  { name: 'Alice', balance: 1000 },
  { name: 'Bob', balance: 500 },
  { name: 'Carol', balance: 250 },
];

test.describe('Opt-in Live Ledger panel (S06)', () => {
  test('verifies L02 (G06) block, L01 (G08) commit, Reset demo accounts, and DPDA Studio sync via mocked API', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (message) => {
      if (
        message.type() === 'error' &&
        !message.text().includes('status of 422')
      ) {
        consoleErrors.push(message.text());
      }
    });

    let accounts: readonly AccountRow[] = [...SEED_ACCOUNTS];

    await page.route('**/api/ledger/**', async (route) => {
      const url = new URL(route.request().url());
      const method = route.request().method();

      if (method === 'GET' && url.pathname === '/api/ledger/health') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, configured: true, connected: true }),
        });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/ledger/accounts') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ accounts }),
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/ledger/reset') {
        accounts = [...SEED_ACCOUNTS];
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ accounts }),
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/ledger/execute') {
        const body = route.request().postDataJSON() as {
          readonly source?: string;
        };
        const source = body?.source ?? '';

        if (source.includes('SAVE(a)\nCOMMIT')) {
          await route.fulfill({
            status: 422,
            contentType: 'application/json',
            body: JSON.stringify({
              status: 'BLOCKED',
              reason: 'REJECTED',
              message:
                'DPDA rejected script at line 4 (R4: OPEN_SAVEPOINT_BLOCKS_COMMIT).',
              controlSource: 'BEGIN\nSAVE(a)\nCOMMIT',
              validation: { rejection: { rule: 'R4', line: 4 } },
            }),
          });
          return;
        }

        accounts = [
          { name: 'Alice', balance: 800 },
          { name: 'Bob', balance: 700 },
          { name: 'Carol', balance: 250 },
        ];
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 'COMMITTED',
            accounts,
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
          }),
        });
        return;
      }

      await route.fulfill({ status: 404, body: '{}' });
    });

    await openStudio(page);

    const ledgerSection = page.getByRole('region', {
      name: 'Live Ledger',
    });
    await expect(ledgerSection).toBeVisible();
    await expect(ledgerSection.getByTestId('ledger-health-badge')).toHaveText(
      'Connected',
    );
    await expect(ledgerSection.getByTestId('account-balance-Alice')).toHaveText(
      '1000',
    );

    // 1. Verify L02 (G06) block with 422 and unchanged balances.
    await ledgerSection.getByLabel('Ledger preset').selectOption('L02');
    await ledgerSection.getByRole('button', { name: 'Load preset' }).click();
    await ledgerSection
      .getByRole('button', { name: 'Run transaction' })
      .click();
    await expect(
      ledgerSection.getByTestId('ledger-outcome-banner'),
    ).toContainText('Blocked by TxGuard (HTTP 422 · REJECTED)');
    await expect(
      ledgerSection.getByText('0 SQL statements sent to PostgreSQL.'),
    ).toBeVisible();
    await expect(ledgerSection.getByTestId('account-balance-Alice')).toHaveText(
      '1000',
    );

    // 2. Verify L01 (G08) guarded commit updates balances and renders SQL audit table.
    await ledgerSection.getByLabel('Ledger preset').selectOption('L01');
    await ledgerSection.getByRole('button', { name: 'Load preset' }).click();
    await ledgerSection
      .getByRole('button', { name: 'Run transaction' })
      .click();
    await expect(
      ledgerSection.getByTestId('ledger-outcome-banner'),
    ).toContainText('Committed (HTTP 200)');
    await expect(ledgerSection.getByTestId('account-balance-Alice')).toHaveText(
      '800',
    );
    await expect(ledgerSection.getByTestId('account-balance-Bob')).toHaveText(
      '700',
    );
    await expect(
      ledgerSection.getByText(
        'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
      ),
    ).toBeVisible();

    // 3. Verify Reset demo accounts restores seed balances.
    await ledgerSection
      .getByRole('button', { name: 'Reset demo accounts' })
      .click();
    await expect(ledgerSection.getByTestId('account-balance-Alice')).toHaveText(
      '1000',
    );
    await expect(ledgerSection.getByTestId('account-balance-Bob')).toHaveText(
      '500',
    );

    // 4. The import restores Studio from expanded DPDA view and keeps its previous draft recoverable.
    const draft = 'BEGIN\nSAVE(c)';
    await setEditorSource(page, draft);
    await openDpdaPanel(page);
    await page.getByRole('button', { name: 'Expand diagram' }).click();
    const send = ledgerSection.getByRole('button', {
      name: 'Send control lines to Studio',
    });
    await send.click();
    await expect(getResultStatus(page)).toContainText('ACCEPTED · CLOSED');
    await expect(getMonacoTextbox(page)).toBeFocused();
    const editorContainer = page.getByTestId('monaco-editor-container');
    await expect(editorContainer).toBeInViewport();
    const lines = editorContainer.locator('.view-line');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(lines).toHaveText(draft.split('\n'));

    await send.click();
    await page.getByRole('button', { name: 'Undo Ledger import' }).click();
    await expect(lines).toHaveText(draft.split('\n'));

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('verifies L04 (G15) OPEN_SCOPES 422 block and 409 overdraft rollback banner with FAILED audit row', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (message) => {
      if (
        message.type() === 'error' &&
        !message.text().includes('status of 422') &&
        !message.text().includes('status of 409')
      ) {
        consoleErrors.push(message.text());
      }
    });

    await page.route('**/api/ledger/**', async (route) => {
      const url = new URL(route.request().url());
      const method = route.request().method();

      if (method === 'GET' && url.pathname === '/api/ledger/health') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, configured: true, connected: true }),
        });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/ledger/accounts') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ accounts: SEED_ACCOUNTS }),
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/ledger/execute') {
        const body = route.request().postDataJSON() as {
          readonly source?: string;
        };
        const source = body?.source ?? '';

        if (source.includes('5000')) {
          await route.fulfill({
            status: 409,
            contentType: 'application/json',
            body: JSON.stringify({
              status: 'DB_RUNTIME_ERROR',
              message:
                'new row for relation "demo_accounts" violates check constraint "demo_accounts_balance_check"',
              pgCode: '23514',
              rolledBack: true,
              accounts: SEED_ACCOUNTS,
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
                  label: 'Debit Alice (-5000)',
                  sql: 'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
                  params: [5000, 'Alice'],
                  status: 'FAILED',
                },
              ],
              controlSource: 'BEGIN\nCOMMIT',
            }),
          });
          return;
        }

        await route.fulfill({
          status: 422,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 'BLOCKED',
            reason: 'OPEN_SCOPES',
            message:
              'Script ended in ACCEPTED OPEN_SCOPES. Close all transactions before executing SQL.',
            controlSource: 'BEGIN\nSAVE(a)',
          }),
        });
        return;
      }

      await route.fulfill({ status: 404, body: '{}' });
    });

    await openStudio(page);

    const ledgerSection = page.getByRole('region', {
      name: 'Live Ledger',
    });
    await expect(ledgerSection.getByTestId('ledger-health-badge')).toHaveText(
      'Connected',
    );

    // 1. Verify L04 (G15) OPEN_SCOPES block with 422.
    await ledgerSection.getByLabel('Ledger preset').selectOption('L04');
    await ledgerSection.getByRole('button', { name: 'Load preset' }).click();
    await expect(
      ledgerSection.getByTestId('ledger-client-preview'),
    ).toContainText('OPEN SCOPES');
    await ledgerSection
      .getByRole('button', { name: 'Run transaction' })
      .click();
    await expect(
      ledgerSection.getByTestId('ledger-outcome-banner'),
    ).toContainText('Blocked by TxGuard (HTTP 422 · OPEN_SCOPES)');

    // 2. Verify 409 PostgreSQL overdraft rollback preserves balances and logs FAILED SQL row.
    await ledgerSection
      .getByLabel('Transaction script')
      .fill('BEGIN\nTRANSFER(Alice, Bob, 5000)\nCOMMIT');
    await ledgerSection
      .getByRole('button', { name: 'Run transaction' })
      .click();
    await expect(
      ledgerSection.getByTestId('ledger-outcome-banner'),
    ).toContainText('PostgreSQL error (HTTP 409 · SQLSTATE 23514)');
    await expect(
      ledgerSection.getByText('Transaction rolled back.'),
    ).toBeVisible();
    await expect(ledgerSection.getByText('FAILED')).toBeVisible();
    await expect(ledgerSection.getByTestId('account-balance-Alice')).toHaveText(
      '1000',
    );

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
