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

export async function openDpdaPanel(page: Page): Promise<void> {
  const toggle = page.getByRole('button', { name: /^DPDA$/ });
  if ((await toggle.getAttribute('aria-pressed')) !== 'true') {
    await toggle.click();
  }
  await expect(getDiagramSection(page)).toBeVisible();
}

export async function openTracePanel(page: Page): Promise<void> {
  const toggle = page.getByRole('button', { name: /^Trace/ });
  if ((await toggle.getAttribute('aria-pressed')) !== 'true') {
    await toggle.click();
  }
  await expect(getTraceSection(page)).toBeVisible();
}

export async function openInspectors(page: Page): Promise<void> {
  await openDpdaPanel(page);
  await openTracePanel(page);
}

export async function loadExample(
  page: Page,
  exampleId: string,
): Promise<void> {
  await page.getByLabel('Example sequence').selectOption(exampleId);
  await page.getByRole('button', { name: 'Load example' }).click();
  await expect(page.locator('#examples-section')).toHaveAttribute(
    'data-loaded-example',
    exampleId,
  );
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

export type ExpectedSynchronizedStep = {
  readonly frame: number;
  readonly line: number;
  readonly rule: string;
  readonly stateLabel: string;
  readonly nodeKind: 'NORMAL' | 'ROLLBACK_SEARCH' | 'RELEASE_SEARCH' | 'REJECT';
  readonly stack: string;
  readonly feedback: string;
  readonly moveLabel: 'Input' | 'ε move';
  readonly searchNodeText?: string;
  readonly removedText?: string;
};

export async function assertSynchronizedStep(
  page: Page,
  step: ExpectedSynchronizedStep,
  totalFrames: number,
  expectedVerdict: string,
): Promise<void> {
  const status = getResultStatus(page);
  const frameRegion = getSelectedFrameRegion(page);
  const stack = getStackSection(page);
  const trace = getTraceSection(page);
  const diagram = getDiagramSection(page);
  const rules = getRulesSection(page);
  const editorSummary = getEditorSummary(page);

  await expect(status).toContainText(expectedVerdict);
  await expect(frameRegion).toContainText(
    `Frame ${step.frame} of ${totalFrames}`,
  );
  await expect(frameRegion).toContainText(step.rule);
  await expect(diagram.getByTestId('active-state-summary')).toContainText(
    step.stateLabel,
  );
  await expect(diagram.getByTestId('active-rule-summary')).toContainText(
    `Rule: ${step.rule}`,
  );
  await expect(
    diagram.locator(`[data-state-node="${step.nodeKind}"]`),
  ).toHaveAttribute('data-active', 'true');
  await expect(rules.locator(`tr[data-rule="${step.rule}"]`)).toHaveAttribute(
    'data-active',
    'true',
  );
  await expect(rules.locator(`tr[data-rule="${step.rule}"]`)).toHaveAttribute(
    'aria-current',
    'step',
  );
  await expect(stack).toContainText(`Bottom → Top: ${step.stack}`);
  await expect(stack.getByTestId('stack-feedback')).toContainText(
    step.feedback,
  );
  await expect(editorSummary).toContainText(
    `Active playback line: ${step.line}.`,
  );

  const traceRow = trace.getByRole('button', {
    name: new RegExp(`#${step.frame}\\b.*${step.rule}`),
  });
  await expect(traceRow).toHaveAttribute('aria-current', 'step');
  await expect(traceRow).toContainText(step.moveLabel);

  if (step.searchNodeText !== undefined) {
    await expect(
      diagram.locator(`[data-state-node="${step.nodeKind}"]`),
    ).toContainText(step.searchNodeText);
  }
  if (step.removedText !== undefined) {
    await expect(stack).toContainText(step.removedText);
  }
}

export function expectCleanAudit(audit: NetworkAudit): void {
  expect(audit.blockedExternalRequests).toEqual([]);
  expect(audit.pageErrors).toEqual([]);
  expect(audit.consoleErrors).toEqual([]);
}
