import { expect, test } from '@playwright/test';
import {
  ALLOWED_LOCAL_ORIGINS,
  attachOfflineNetworkGuard,
  getDiagramSection,
  getEditorSummary,
  getMonacoTextbox,
  getPlaybackControls,
  getResultStatus,
  getRulesSection,
  getStackSection,
  getTraceSection,
  loadExample,
  openStudio,
  validateSequence,
} from './helpers.ts';

type MonacoWindow = typeof window & {
  MonacoEnvironment?: {
    getWorker?: (workerId: string, label: string) => Worker;
  };
};

test.describe('Offline execution, keyboard accessibility, reduced motion, and layout (T11b)', () => {
  test('bundles Monaco workers locally with zero external requests and visible line highlights', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);

    await expect(
      page.locator('[data-testid="monaco-editor-container"] .monaco-editor'),
    ).toBeVisible();
    await expect(
      page.locator('textarea[aria-label="Transaction sequence editor"]'),
    ).toHaveCount(0);

    // Verify MonacoEnvironment.getWorker resolves to a working local bundle asset without errors.
    const workerResult = await page.evaluate(
      () =>
        new Promise<{ readonly ok: boolean; readonly error: string | null }>(
          (resolve) => {
            const win = window as MonacoWindow;
            const factory = win.MonacoEnvironment?.getWorker;
            if (typeof factory !== 'function') {
              resolve({
                ok: false,
                error: 'MonacoEnvironment.getWorker missing',
              });
              return;
            }
            const worker = factory('txguard-check', 'txguard');
            const timer = window.setTimeout(() => {
              worker.terminate();
              resolve({ ok: true, error: null });
            }, 400);
            worker.addEventListener('error', (event) => {
              window.clearTimeout(timer);
              worker.terminate();
              resolve({
                ok: false,
                error: event.message || 'Worker load error',
              });
            });
          },
        ),
    );
    expect(workerResult).toEqual({ ok: true, error: null });
    expect(audit.spawnedWorkers.length).toBeGreaterThan(0);

    for (const url of audit.localAssetRequests) {
      expect(ALLOWED_LOCAL_ORIGINS.has(new URL(url).origin)).toBe(true);
    }

    // Verify BUG-001 fix: active playback and rejection Monaco decorations use non-transparent colors.
    await loadExample(page, 'G08');
    await validateSequence(page);
    await getPlaybackControls(page)
      .getByRole('button', { name: 'Next statement' })
      .click();
    const activeDecoration = page.locator(
      '.monaco-editor .txguard-line-active',
    );
    await expect(activeDecoration).toHaveCount(1);
    const activeBg = await activeDecoration.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    expect(activeBg).not.toBe('rgba(0, 0, 0, 0)');

    await loadExample(page, 'G12');
    await validateSequence(page);
    const rejectedDecoration = page.locator(
      '.monaco-editor .txguard-line-rejected',
    );
    await expect(rejectedDecoration).toHaveCount(1);
    const rejectedBg = await rejectedDecoration.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    expect(rejectedBg).not.toBe('rgba(0, 0, 0, 0)');

    const diagramSvg = getDiagramSection(page).locator('svg[role="img"]');
    await expect(diagramSvg).toBeVisible();
    await expect(diagramSvg.locator('title')).toContainText('TxGuard');
    await expect(diagramSvg.locator('desc')).toContainText('qreject');
    await expect(diagramSvg.locator('g[data-rule="R14"]')).toBeVisible();
    await expect(getRulesSection(page).locator('tbody tr')).toHaveCount(15);

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });

  test('supports keyboard-only navigation, Monaco Tab escape, and outside-Monaco summary', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);

    // Tab reaches Skip to workspace link and moves focus to #main-workspace.
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('link', { name: 'Skip to workspace' }),
    ).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-workspace')).toBeFocused();

    // Select and load G08 using keyboard only.
    const select = page.getByLabel('Example sequence');
    await select.focus();
    await select.selectOption('G08');
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('button', { name: 'Load example' }),
    ).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Loaded: G08', { exact: true })).toBeVisible();

    // Validate from Monaco with Ctrl/Cmd+Enter, then press Tab to escape Monaco (tabFocusMode).
    const monacoInput = getMonacoTextbox(page);
    await monacoInput.focus();
    await page.keyboard.press('ControlOrMeta+Enter');
    await expect(getResultStatus(page)).toContainText('ACCEPTED · CLOSED');

    await page.keyboard.press('Tab');
    const escapedMonaco = await page.evaluate(() => {
      const active = document.activeElement;
      return active !== null && active.closest('.monaco-editor') === null;
    });
    expect(escapedMonaco).toBe(true);

    // Step forward via keyboard on Next transition and verify outside-Monaco summary updates.
    const nextTransition = getPlaybackControls(page).getByRole('button', {
      name: 'Next transition',
    });
    await nextTransition.focus();
    await page.keyboard.press('Enter');
    await expect(getEditorSummary(page)).toContainText(
      'Active playback line: 1.',
    );

    // Focus trace row and formal-rules table row via keyboard.
    const firstTraceButton = getTraceSection(page)
      .getByRole('button', { name: /#1\b/ })
      .first();
    await firstTraceButton.focus();
    await expect(firstTraceButton).toBeFocused();

    const firstRuleRow = getRulesSection(page).locator('tr[data-rule="R1"]');
    await firstRuleRow.focus();
    await expect(firstRuleRow).toBeFocused();

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });

  test('bypasses GSAP animations under prefers-reduced-motion while preserving stack feedback', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openStudio(page);

    const reducedMotionMatches = await page.evaluate(
      () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    expect(reducedMotionMatches).toBe(true);

    await loadExample(page, 'G08');
    await validateSequence(page);

    const playback = getPlaybackControls(page);
    const stack = getStackSection(page);
    const feedback = stack.getByTestId('stack-feedback');
    const nextTransition = playback.getByRole('button', {
      name: 'Next transition',
    });

    await nextTransition.click();
    await expect(feedback).toContainText('Pushed B onto the stack (R1).');
    await expect(stack.locator('[data-stack-top="true"]')).toHaveCSS(
      'opacity',
      '1',
    );

    // Advance to Frame 5 (R9 pop), Frame 6 (R8 retain), Frame 8 (R10 pop), Frame 9 (R3 pop).
    await nextTransition.click();
    await nextTransition.click();
    await nextTransition.click();
    await nextTransition.click();
    await expect(feedback).toContainText('Popped S(b) from the stack (R9).');
    await expect(stack.locator('[data-stack-top="true"]')).toHaveCSS(
      'opacity',
      '1',
    );

    await nextTransition.click();
    await expect(feedback).toContainText(
      'Retained target S(a) at the top (R8).',
    );

    await nextTransition.click();
    await nextTransition.click();
    await expect(feedback).toContainText('Popped S(a) from the stack (R10).');

    await nextTransition.click();
    await expect(feedback).toContainText('Popped B from the stack (R3).');
    await expect(stack.locator('[data-stack-top="true"]')).toHaveCSS(
      'opacity',
      '1',
    );

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });

  test('remains usable without page-level horizontal overflow on a 390x844 mobile viewport', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await openStudio(page);

    await loadExample(page, 'G08');
    await validateSequence(page);
    await getPlaybackControls(page)
      .getByRole('button', { name: 'Next statement' })
      .click();
    await expect(getPlaybackControls(page)).toContainText('Frame 1 / 9');

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);

    await expect(getDiagramSection(page)).toBeVisible();
    await expect(getStackSection(page)).toBeVisible();
    await expect(getTraceSection(page)).toBeVisible();
    await expect(getRulesSection(page)).toBeVisible();

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });
});
