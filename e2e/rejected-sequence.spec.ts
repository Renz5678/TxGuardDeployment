/**
 * Playwright E2E checks for rejected DPDA sequences against production dist/ (T11a).
 * Invariant: verifies G06 (R4 open-savepoint commit rejection) and G12 (R12 nested
 * boundary rejection preserving R9 partial pops), plus R14 trap visibility.
 */
import { expect, test } from '@playwright/test';
import {
  assertSynchronizedStep,
  attachOfflineNetworkGuard,
  expectCleanAudit,
  getDiagramSection,
  getEditorSummary,
  getPlaybackControls,
  getResultStatus,
  getRulesSection,
  getSelectedFrameRegion,
  getStackSection,
  getTraceSection,
  loadExample,
  openInspectors,
  openStudio,
  validateSequence,
  type ExpectedSynchronizedStep,
} from './helpers.ts';

const G12_STEPS: readonly ExpectedSynchronizedStep[] = [
  {
    frame: 1,
    line: 1,
    rule: 'R1',
    stateLabel: 'State: q₀',
    nodeKind: 'NORMAL',
    stack: '[Z₀, B]',
    feedback: 'Pushed B onto the stack (R1).',
    moveLabel: 'Input',
  },
  {
    frame: 2,
    line: 2,
    rule: 'R2a',
    stateLabel: 'State: q₀',
    nodeKind: 'NORMAL',
    stack: '[Z₀, B, S(a)]',
    feedback: 'Pushed S(a) onto the stack (R2a).',
    moveLabel: 'Input',
  },
  {
    frame: 3,
    line: 3,
    rule: 'R1',
    stateLabel: 'State: q₀',
    nodeKind: 'NORMAL',
    stack: '[Z₀, B, S(a), B]',
    feedback: 'Pushed B onto the stack (R1).',
    moveLabel: 'Input',
  },
  {
    frame: 4,
    line: 4,
    rule: 'R2a',
    stateLabel: 'State: q₀',
    nodeKind: 'NORMAL',
    stack: '[Z₀, B, S(a), B, S(b)]',
    feedback: 'Pushed S(b) onto the stack (R2a).',
    moveLabel: 'Input',
  },
  {
    frame: 5,
    line: 5,
    rule: 'R6',
    stateLabel: 'State: qRB(a)',
    nodeKind: 'ROLLBACK_SEARCH',
    stack: '[Z₀, B, S(a), B, S(b)]',
    feedback: 'Stack unchanged (R6).',
    moveLabel: 'Input',
    searchNodeText: 'qRB(a)',
  },
  {
    frame: 6,
    line: 5,
    rule: 'R9',
    stateLabel: 'State: qRB(a)',
    nodeKind: 'ROLLBACK_SEARCH',
    stack: '[Z₀, B, S(a), B]',
    feedback: 'Popped S(b) from the stack (R9).',
    moveLabel: 'ε move',
    searchNodeText: 'qRB(a)',
    removedText: 'Removed: S(b)',
  },
  {
    frame: 7,
    line: 5,
    rule: 'R12',
    stateLabel: 'State: qreject',
    nodeKind: 'REJECT',
    stack: '[Z₀, B, S(a), B]',
    feedback: 'Rejected at B (R12); partial pops remain removed.',
    moveLabel: 'ε move',
  },
];

test.describe('Rejected transaction sequences (T11a)', () => {
  test('rejects G06 on line 3 via R4 without mutating stack and keeps R14 trap visible', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);
    await loadExample(page, 'G06');
    await validateSequence(page);
    await openInspectors(page);

    const status = getResultStatus(page);
    const frameRegion = getSelectedFrameRegion(page);
    const playback = getPlaybackControls(page);
    const stack = getStackSection(page);
    const trace = getTraceSection(page);
    const diagram = getDiagramSection(page);
    const rules = getRulesSection(page);
    const editorSummary = getEditorSummary(page);

    await expect(status).toContainText('REJECTED');
    await expect(status).toContainText('R4');
    await expect(status).toContainText(
      'Line 3 (R4): Release savepoints in the current scope before committing.',
    );
    await expect(status).toContainText('Remaining stack: [Z₀, B, S(a)]');
    await expect(status).not.toContainText(
      'partial pops remain removed after rejection',
    );
    await expect(trace).toContainText('Events: 3 (3 input, 0 ε)');

    const nextTransition = playback.getByRole('button', {
      name: 'Next transition',
    });

    await nextTransition.click();
    await expect(frameRegion).toContainText('Frame 1 of 3');
    await expect(stack).toContainText('Bottom → Top: [Z₀, B]');

    await nextTransition.click();
    await expect(frameRegion).toContainText('Frame 2 of 3');
    await expect(stack).toContainText('Bottom → Top: [Z₀, B, S(a)]');

    await nextTransition.click();
    await expect(frameRegion).toContainText('Frame 3 of 3');
    await expect(frameRegion).toContainText('Final recorded frame');
    await expect(frameRegion).toContainText('R4');
    await expect(diagram.getByTestId('active-state-summary')).toContainText(
      'State: qreject',
    );
    await expect(diagram.getByTestId('active-rule-summary')).toContainText(
      'Rule: R4',
    );
    await expect(diagram.locator('[data-state-node="REJECT"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    await expect(rules.locator('tr[data-rule="R4"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    await expect(rules.locator('tr[data-rule="R4"]')).toHaveAttribute(
      'aria-current',
      'step',
    );
    await expect(rules.locator('tr[data-rule="R4"]')).toHaveAttribute(
      'data-rejection',
      'true',
    );
    await expect(stack).toContainText('Bottom → Top: [Z₀, B, S(a)]');
    await expect(stack.getByTestId('stack-feedback')).toContainText(
      'Rejected (R4); stack preserved at S(a).',
    );
    await expect(editorSummary).toContainText('Active playback line: 3.');

    const rejectRow = trace.getByRole('button', { name: /#3\b.*R4/ });
    await expect(rejectRow).toHaveAttribute('aria-current', 'step');
    await expect(rejectRow).toContainText('Reject');
    await expect(rejectRow).toContainText('q₀ → qreject');
    await expect(nextTransition).toBeDisabled();

    // Verify absorbing trap rule R14 stays documented in both diagram and table.
    await expect(diagram.locator('g[data-rule="R14"]')).toBeVisible();
    await expect(rules.locator('tr[data-rule="R14"]')).toBeVisible();

    await status.getByRole('button', { name: 'Line 3' }).click();
    await expect(editorSummary).toContainText('Focused on line 3.');

    expectCleanAudit(audit);
  });

  test('rejects G12 on line 5 via R12 at inner boundary B and preserves R9 partial pop', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);
    await loadExample(page, 'G12');
    await validateSequence(page);
    await openInspectors(page);

    const status = getResultStatus(page);
    const playback = getPlaybackControls(page);
    const trace = getTraceSection(page);
    const rules = getRulesSection(page);
    const editorSummary = getEditorSummary(page);

    await expect(status).toContainText('REJECTED');
    await expect(status).toContainText('R12');
    await expect(status).toContainText(
      'Line 5 (R12): Rollback S(a) was not found before the current boundary.',
    );
    const remainingStack = status.getByText('Remaining stack:');
    await expect(remainingStack).toHaveText(
      'Remaining stack: [Z₀, B, S(a), B] (partial pops remain removed after rejection)',
    );
    // Check clipping because the hidden text is still in the DOM.
    await expect(remainingStack).toHaveCSS('clip-path', 'none');
    await expect(getStackSection(page)).toContainText('Bottom → Top: [Z₀]');
    await expect(trace).toContainText('Events: 7 (5 input, 2 ε)');

    const nextTransition = playback.getByRole('button', {
      name: 'Next transition',
    });

    for (const step of G12_STEPS) {
      await nextTransition.click();
      await assertSynchronizedStep(page, step, 7, 'REJECTED');
    }

    await expect(rules.locator('tr[data-rule="R12"]')).toHaveAttribute(
      'data-rejection',
      'true',
    );
    await expect(nextTransition).toBeDisabled();

    await status.getByRole('button', { name: 'Line 5' }).click();
    await expect(editorSummary).toContainText('Focused on line 5.');

    expectCleanAudit(audit);
  });
});
