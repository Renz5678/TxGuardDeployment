import { expect, test } from '@playwright/test';
import {
  attachOfflineNetworkGuard,
  generateOperationSequence,
  getDiagramSection,
  getEditorSummary,
  getPlaybackControls,
  getResultSection,
  getResultStatus,
  getRulesSection,
  getSelectedFrameRegion,
  getStackSection,
  getTraceSection,
  loadExample,
  openInspectors,
  openStudio,
  setEditorSource,
  validateSequence,
} from './helpers.ts';

test.describe('Playback, trace navigation, and boundary cap (T11b)', () => {
  test('synchronizes G08 stepping, ε search, trace seek, slider, reset, and play/pause across all views', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);
    await loadExample(page, 'G08');
    await validateSequence(page);
    await openInspectors(page);

    const status = getResultStatus(page);
    await expect(status).toContainText('ACCEPTED · CLOSED');
    await expect(status).toContainText('6 operations · 9 transitions');
    await expect(status).toContainText('Final stack: [Z₀]');

    const frameRegion = getSelectedFrameRegion(page);
    const playback = getPlaybackControls(page);
    const diagram = getDiagramSection(page);
    const stack = getStackSection(page);
    const trace = getTraceSection(page);
    const rules = getRulesSection(page);
    const editorSummary = getEditorSummary(page);

    await expect(frameRegion).toContainText(
      'Selected playback frame: Frame 0 of 9',
    );
    await expect(frameRegion).toContainText('q₀');
    await expect(frameRegion).toContainText('[Z₀]');
    await expect(
      playback.getByRole('button', { name: 'Reset' }),
    ).toBeDisabled();
    await expect(
      playback.getByRole('button', { name: 'Previous' }),
    ).toBeDisabled();

    const nextStatement = playback.getByRole('button', {
      name: 'Next statement',
    });
    const nextTransition = playback.getByRole('button', {
      name: 'Next transition',
    });
    const previous = playback.getByRole('button', { name: 'Previous' });
    const reset = playback.getByRole('button', { name: 'Reset' });

    await nextStatement.click();
    await expect(frameRegion).toContainText('Frame 1 of 9');
    await expect(frameRegion).toContainText('R1');
    await expect(stack).toContainText('Bottom → Top: [Z₀, B]');

    await nextStatement.click();
    await expect(frameRegion).toContainText('Frame 2 of 9');
    await expect(frameRegion).toContainText('R2a');
    await expect(stack).toContainText('Bottom → Top: [Z₀, B, S(a)]');

    await nextStatement.click();
    await expect(frameRegion).toContainText('Frame 3 of 9');
    await expect(frameRegion).toContainText('R2a');
    await expect(stack).toContainText('Bottom → Top: [Z₀, B, S(a), S(b)]');

    // Step into ROLLBACK(a) and its first ε move (R6 then R9) while overall verdict remains ACCEPTED · CLOSED.
    await nextTransition.click();
    await expect(frameRegion).toContainText('Frame 4 of 9');
    await expect(frameRegion).toContainText('R6');
    await expect(frameRegion).toContainText(
      'qRB(a) (intermediate ε-search state)',
    );
    await expect(diagram.getByTestId('active-state-summary')).toContainText(
      'State: qRB(a)',
    );
    await expect(diagram.getByTestId('active-rule-summary')).toContainText(
      'Rule: R6',
    );

    await nextTransition.click();
    await expect(status).toContainText('ACCEPTED · CLOSED');
    await expect(frameRegion).toContainText('Frame 5 of 9');
    await expect(frameRegion).toContainText('R9');
    await expect(frameRegion).toContainText(
      'qRB(a) (intermediate ε-search state)',
    );
    await expect(diagram.getByTestId('active-state-summary')).toContainText(
      'State: qRB(a)',
    );
    await expect(diagram.getByTestId('active-rule-summary')).toContainText(
      'Rule: R9',
    );
    await expect(stack).toContainText('Bottom → Top: [Z₀, B, S(a)]');
    await expect(stack).toContainText('Removed: S(b)');
    await expect(rules.locator('tr[data-rule="R9"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    await expect(editorSummary).toContainText('Active playback line: 4.');

    // Next statement from inside an ε search finishes the rest of line 4 (R8).
    await nextStatement.click();
    await expect(frameRegion).toContainText('Frame 6 of 9');
    await expect(frameRegion).toContainText('R8');
    await expect(frameRegion).toContainText('q₀');
    await expect(stack).toContainText('Bottom → Top: [Z₀, B, S(a)]');
    await expect(stack.getByTestId('stack-feedback')).toContainText(
      'Retained target S(a)',
    );

    // Seek directly to trace row #8 (R10 ε move on line 5).
    const row8 = trace.getByRole('button', { name: /#8\b.*R10/ });
    await row8.click();
    await expect(row8).toHaveAttribute('aria-current', 'step');
    await expect(playback).toContainText('Frame 8 / 9');
    await expect(frameRegion).toContainText('q₀');
    await expect(stack).toContainText('Bottom → Top: [Z₀, B]');
    await expect(diagram.getByTestId('active-rule-summary')).toContainText(
      'Rule: R10',
    );
    await expect(diagram.locator('g[data-rule="R10"]')).toContainText(
      'R10: ε, S(a) → Pop S(a)',
    );

    await previous.click();
    await expect(playback).toContainText('Frame 7 / 9');
    await expect(frameRegion).toContainText('R7');
    await expect(diagram.getByTestId('active-state-summary')).toContainText(
      'State: qRL(a)',
    );

    // Seek via range slider to final Frame 9 (R3, [Z₀]).
    const slider = playback.getByRole('slider', { name: 'Seek frame' });
    await slider.fill('9');
    await expect(playback).toContainText('Frame 9 / 9');
    await expect(frameRegion).toContainText('R3');
    await expect(stack).toContainText('Bottom → Top: [Z₀]');
    await expect(nextTransition).toBeDisabled();
    await expect(nextStatement).toBeDisabled();
    await expect(playback.getByRole('button', { name: 'Play' })).toBeDisabled();

    await reset.click();
    await expect(playback).toContainText('Frame 0 / 9');
    await expect(frameRegion).toContainText('q₀');
    await expect(editorSummary).toContainText('6 lines.');

    // Start playback, confirm advancement, then pause.
    await playback.getByRole('button', { name: 'Play' }).click();
    await expect(playback.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect(playback).not.toContainText('Frame 0 / 9', { timeout: 2500 });
    await playback.getByRole('button', { name: 'Pause' }).click();
    await expect(playback.getByRole('button', { name: 'Play' })).toBeVisible();

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });

  test('stops active playback and clears stale results on source edit or example load', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);
    await loadExample(page, 'G08');
    await validateSequence(page);
    await openInspectors(page);

    const playback = getPlaybackControls(page);
    const status = getResultStatus(page);
    const diagram = getDiagramSection(page);
    const trace = getTraceSection(page);

    await playback.getByRole('button', { name: 'Play' }).click();
    await expect(playback).not.toContainText('Frame 0 / 9', { timeout: 2500 });

    await setEditorSource(page, 'BEGIN\nCOMMIT');
    await expect(status).toContainText('Not yet validated');
    await expect(playback).toContainText('No active run');
    await expect(diagram.getByTestId('active-state-summary')).toContainText(
      'State: Idle',
    );
    await expect(trace).toContainText('No transition events recorded.');

    await page.waitForTimeout(800);
    await expect(status).toContainText('Not yet validated');
    await expect(playback).toContainText('No active run');

    await validateSequence(page);
    await expect(status).toContainText('ACCEPTED · CLOSED');
    await playback.getByRole('button', { name: 'Play' }).click();
    await expect(playback.getByRole('button', { name: 'Pause' })).toBeVisible();

    await loadExample(page, 'G12');
    await expect(status).toContainText('Not yet validated');
    await expect(playback).toContainText('No active run');
    await page.waitForTimeout(800);
    await expect(status).toContainText('Not yet validated');
    await expect(playback).toContainText('No active run');

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });

  test('preserves partial-pop snapshots on G12 rejection and focuses line 5', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);
    await loadExample(page, 'G12');
    await validateSequence(page);
    await openInspectors(page);

    const resultSection = getResultSection(page);
    const status = getResultStatus(page);
    const playback = getPlaybackControls(page);
    const stack = getStackSection(page);
    const trace = getTraceSection(page);
    const editorSummary = getEditorSummary(page);

    await expect(status).toContainText('REJECTED');
    await expect(status).toContainText('R12');
    await expect(status).toContainText(
      'Remaining stack: [Z₀, B, S(a), B] (partial pops remain removed after rejection)',
    );

    await trace.getByRole('button', { name: /#7\b.*R12/ }).click();
    await expect(playback).toContainText('Frame 7 / 7');
    await expect(stack).toContainText('Bottom → Top: [Z₀, B, S(a), B]');
    await expect(
      getDiagramSection(page).getByTestId('active-state-summary'),
    ).toContainText('State: qreject');

    const previous = playback.getByRole('button', { name: 'Previous' });
    await previous.click();
    await expect(playback).toContainText('Frame 6 / 7');
    await expect(stack).toContainText('Bottom → Top: [Z₀, B, S(a), B]');

    await previous.click();
    await expect(playback).toContainText('Frame 5 / 7');
    await expect(stack).toContainText('Bottom → Top: [Z₀, B, S(a), B, S(b)]');

    await playback.getByRole('button', { name: 'Reset' }).click();
    await expect(playback).toContainText('Frame 0 / 7');
    await expect(status).toContainText('REJECTED');

    await resultSection.getByRole('button', { name: 'Line 5' }).click();
    await expect(editorSummary).toContainText('Focused on line 5.');

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });

  test('enforces the 1,000-operation application limit across 999, 1,000, and 1,001 operations', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);
    await openInspectors(page);

    const status = getResultStatus(page);
    const playback = getPlaybackControls(page);
    const trace = getTraceSection(page);

    await setEditorSource(page, generateOperationSequence(999));
    await validateSequence(page);
    await expect(status).toContainText('ACCEPTED · OPEN SCOPES');
    await expect(status).toContainText('999 operations · 999 transitions');
    await expect(trace).toContainText('Showing steps 1–100 of 999');

    await setEditorSource(page, generateOperationSequence(1000));
    await validateSequence(page);
    await expect(status).toContainText('ACCEPTED · CLOSED');
    await expect(status).toContainText('1000 operations · 1000 transitions');
    await expect(status).toContainText('Final stack: [Z₀]');

    await setEditorSource(page, generateOperationSequence(1001));
    await validateSequence(page);
    await expect(status).toContainText('APPLICATION LIMIT');
    await expect(status).toContainText('1,001 / 1,000 ops');
    await expect(status).toContainText(
      'This is an application limit, not a formal DPDA rejection.',
    );
    await expect(status).not.toContainText('REJECTED');
    await expect(playback).toContainText('No active run');

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });

  test('reports INPUT ERROR cleanly and renders markup input as plain text', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);

    const payload = '<img src=x onerror="window.__txguardXss=1">';
    await setEditorSource(page, `BEGIN\n${payload}`);
    await validateSequence(page);

    const status = getResultStatus(page);
    await expect(status).toContainText('INPUT ERROR');
    await expect(status).toContainText('1 error');
    await expect(status).toContainText(
      'Tokenizer failed; DPDA validation did not run on a partial program.',
    );
    await expect(status).toContainText(payload);

    await status.getByRole('button', { name: 'Line 2' }).click();
    await expect(getEditorSummary(page)).toContainText('Focused on line 2.');

    const xssTriggered = await page.evaluate(() => '__txguardXss' in window);
    expect(xssTriggered).toBe(false);

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });
});
