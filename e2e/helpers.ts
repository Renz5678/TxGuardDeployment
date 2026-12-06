/**
 * Shared Playwright helpers for TxGuard Studio E2E specs (T11b and T11a).
 * Invariant: all locators target accessible landmarks, labels, and roles against dist/.
 */
import { expect, type Locator, type Page } from '@playwright/test';

export const ALLOWED_LOCAL_ORIGINS: ReadonlySet<string> = new Set([
  'http://127.0.0.1:4173',
  'http://localhost:4173',
]);

export type NetworkAudit = {
  readonly blockedExternalRequests: string[];
  readonly localAssetRequests: string[];
  readonly spawnedWorkers: string[];
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
};

export async function attachOfflineNetworkGuard(
  page: Page,
): Promise<NetworkAudit> {
  const blockedExternalRequests: string[] = [];
  const localAssetRequests: string[] = [];
  const spawnedWorkers: string[] = [];
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });

  page.on('worker', (worker) => {
    spawnedWorkers.push(worker.url());
  });

  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (url.startsWith('data:') || url.startsWith('blob:')) {
      await route.continue();
      return;
    }

    let origin: string;
    try {
      origin = new URL(url).origin;
    } catch {
      blockedExternalRequests.push(url);
      await route.abort('blockedbyclient');
      return;
    }

    if (ALLOWED_LOCAL_ORIGINS.has(origin)) {
      localAssetRequests.push(url);
      await route.continue();
      return;
    }

    blockedExternalRequests.push(url);
    await route.abort('blockedbyclient');
  });

  return {
    blockedExternalRequests,
    localAssetRequests,
    spawnedWorkers,
    consoleErrors,
    pageErrors,
  };
}

export function getEditorSummary(page: Page): Locator {
  return page.getByRole('region', { name: 'Editor status summary' });
}

export function getResultSection(page: Page): Locator {
  return page.getByRole('region', { name: 'Validation result' });
}

export function getResultStatus(page: Page): Locator {
  return getResultSection(page).getByRole('status');
}

export function getSelectedFrameRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Selected playback frame' });
}

export function getPlaybackControls(page: Page): Locator {
  return page.getByRole('group', { name: 'Playback controls' });
}

export function getStackSection(page: Page): Locator {
  return page.locator('section').filter({
    has: page.getByRole('heading', { name: 'Frame stack' }),
  });
}

export function getTraceSection(page: Page): Locator {
  return page.locator('section').filter({
    has: page.getByRole('heading', { name: 'Transition trace' }),
  });
}

export function getDiagramSection(page: Page): Locator {
  return page.locator('section').filter({
    has: page.getByRole('heading', { name: 'DPDA State Diagram' }),
  });
}

export function getRulesSection(page: Page): Locator {
  return page.locator('section').filter({
    has: page.getByRole('heading', {
      name: 'Formal Transition Rules (R1–R14)',
    }),
  });
}

export async function openStudio(page: Page): Promise<void> {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: 'TxGuard Studio' }),
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="monaco-editor-container"] .monaco-editor'),
  ).toBeVisible();
}

export async function loadExample(
  page: Page,
  exampleId: string,
): Promise<void> {
  await page.getByLabel('Example sequence').selectOption(exampleId);
  await page.getByRole('button', { name: 'Load example' }).click();
  await expect(
    page.getByText(`Loaded: ${exampleId}`, { exact: true }),
  ).toBeVisible();
}

export function getMonacoTextbox(page: Page): Locator {
  return page
    .locator('[data-testid="monaco-editor-container"]')
    .getByRole('textbox', { name: 'Transaction sequence editor' });
}

export async function setEditorSource(
  page: Page,
  source: string,
): Promise<void> {
  const editorTextbox = getMonacoTextbox(page);
  await page
    .locator('[data-testid="monaco-editor-container"] .view-lines')
    .click();
  await editorTextbox.focus();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');

  if (source.length > 0) {
    await editorTextbox.evaluate((element, text) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.setData('text/plain', text);
      const pasteEvent = new ClipboardEvent('paste', {
        clipboardData: dataTransfer,
        bubbles: true,
        cancelable: true,
      });
      element.dispatchEvent(pasteEvent);
    }, source);
  }

  const lineCount = source === '' ? 0 : source.split(/\r?\n/).length;
  const expectedLineLabel =
    lineCount === 0
      ? '0 lines (empty sequence).'
      : `${lineCount} ${lineCount === 1 ? 'line' : 'lines'}.`;
  await expect(getEditorSummary(page)).toContainText(expectedLineLabel);
}

export async function validateSequence(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Validate$/ }).click();
}

export function generateOperationSequence(count: number): string {
  const lines: string[] = [];
  for (let index = 0; index < count; index += 1) {
    lines.push(index % 2 === 0 ? 'BEGIN' : 'COMMIT');
  }
  return lines.join('\n');
}
