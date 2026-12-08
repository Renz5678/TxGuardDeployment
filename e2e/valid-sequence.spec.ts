/**
 * Playwright E2E checks for valid DPDA sequences against production dist/ (T11a).
 * Invariant: verifies full G08 closed trace, G15 open-scope prefix acceptance,
 * and G01 zero-token acceptance with offline request blocking enabled.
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

const G08_STEPS: readonly ExpectedSynchronizedStep[] = [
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
    rule: 'R2a',
    stateLabel: 'State: q₀',
    nodeKind: 'NORMAL',
    stack: '[Z₀, B, S(a), S(b)]',
    feedback: 'Pushed S(b) onto the stack (R2a).',
    moveLabel: 'Input',
  },
  {
    frame: 4,
    line: 4,
    rule: 'R6',
    stateLabel: 'State: qRB(a)',
    nodeKind: 'ROLLBACK_SEARCH',
    stack: '[Z₀, B, S(a), S(b)]',
    feedback: 'Stack unchanged (R6).',
    moveLabel: 'Input',
    searchNodeText: 'qRB(a)',
  },
  {
    frame: 5,
    line: 4,
    rule: 'R9',
    stateLabel: 'State: qRB(a)',
    nodeKind: 'ROLLBACK_SEARCH',
    stack: '[Z₀, B, S(a)]',
    feedback: 'Popped S(b) from the stack (R9).',
    moveLabel: 'ε move',
    searchNodeText: 'qRB(a)',
  },
  {
    frame: 6,
    line: 4,
    rule: 'R8',
    stateLabel: 'State: q₀',
    nodeKind: 'NORMAL',
    stack: '[Z₀, B, S(a)]',
    feedback: 'Retained target S(a) at the top (R8).',
    moveLabel: 'ε move',
  },
  {
    frame: 7,
    line: 5,
    rule: 'R7',
    stateLabel: 'State: qRL(a)',
    nodeKind: 'RELEASE_SEARCH',
    stack: '[Z₀, B, S(a)]',
    feedback: 'Stack unchanged (R7).',
    moveLabel: 'Input',
    searchNodeText: 'qRL(a)',
  },
  {
    frame: 8,
    line: 5,
    rule: 'R10',
    stateLabel: 'State: q₀',
    nodeKind: 'NORMAL',
    stack: '[Z₀, B]',
    feedback: 'Popped S(a) from the stack (R10).',
    moveLabel: 'ε move',
  },
  {
    frame: 9,
    line: 6,
    rule: 'R3',
    stateLabel: 'State: q₀',
    nodeKind: 'NORMAL',
    stack: '[Z₀]',
    feedback: 'Popped B from the stack (R3).',
    moveLabel: 'Input',
  },
];

test.describe('Valid transaction sequences (T11a)', () => {
  test('validates G08 closed sequence across all 9 transitions, ε-search targets, and synchronized panels', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);
    await expect(getDiagramSection(page)).toHaveCount(0);
    await expect(getTraceSection(page)).toHaveCount(0);
    await loadExample(page, 'G08');
    await validateSequence(page);
    await openInspectors(page);

    const status = getResultStatus(page);
    const frameRegion = getSelectedFrameRegion(page);
    const playback = getPlaybackControls(page);
    const trace = getTraceSection(page);
    const diagram = getDiagramSection(page);
    const rules = getRulesSection(page);

    await expect(status).toContainText('ACCEPTED · CLOSED');
    await expect(status).toContainText('6 operations · 9 transitions');
    await expect(status).toContainText('Final stack: [Z₀]');
    await expect(trace).toContainText('Events: 9 (6 input, 3 ε)');

    await expect(frameRegion).toContainText(
      'Selected playback frame: Frame 0 of 9',
    );
    await expect(diagram.locator('[data-state-node="NORMAL"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    await expect(rules).toContainText('Active rule: None');

    const nextTransition = playback.getByRole('button', {
      name: 'Next transition',
    });

    for (const step of G08_STEPS) {
      await nextTransition.click();
      await assertSynchronizedStep(page, step, 9, 'ACCEPTED · CLOSED');
    }

    await expect(nextTransition).toBeDisabled();
    expectCleanAudit(audit);
  });

  test('validates G15 open-scope prefix as ACCEPTED · OPEN SCOPES in final state q₀', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);
    await loadExample(page, 'G15');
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

    await expect(status).toContainText('ACCEPTED · OPEN SCOPES');
    await expect(status).not.toContainText('REJECTED');
    await expect(status).toContainText('2 operations · 2 transitions');
    await expect(status).toContainText(
      'Valid prefix accepted in q₀ with 1 open transaction and 1 open savepoint.',
    );
    await expect(status).toContainText('Final stack: [Z₀, B, S(a)]');
    await expect(trace).toContainText('Events: 2 (2 input, 0 ε)');

    const nextTransition = playback.getByRole('button', {
      name: 'Next transition',
    });

    await nextTransition.click();
    await expect(frameRegion).toContainText('Frame 1 of 2');
    await expect(stack).toContainText('Bottom → Top: [Z₀, B]');
    await expect(rules.locator('tr[data-rule="R1"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    await expect(editorSummary).toContainText('Active playback line: 1.');

    await nextTransition.click();
    await expect(frameRegion).toContainText('Frame 2 of 2');
    await expect(frameRegion).toContainText('Final recorded frame');
    await expect(stack).toContainText('Bottom → Top: [Z₀, B, S(a)]');
    await expect(stack.getByTestId('stack-feedback')).toContainText(
      'Pushed S(a) onto the stack (R2a).',
    );
    await expect(diagram.getByTestId('active-state-summary')).toContainText(
      'State: q₀',
    );
    await expect(diagram.locator('[data-state-node="NORMAL"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    await expect(rules.locator('tr[data-rule="R2a"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    await expect(editorSummary).toContainText('Active playback line: 2.');
    await expect(nextTransition).toBeDisabled();
    expectCleanAudit(audit);
  });

  test('validates G01 empty sequence with Frame 0 only in accepting state q₀', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);
    await loadExample(page, 'G01');
    await validateSequence(page);
    await openInspectors(page);

    const status = getResultStatus(page);
    const frameRegion = getSelectedFrameRegion(page);
    const playback = getPlaybackControls(page);
    const stack = getStackSection(page);
    const trace = getTraceSection(page);
    const diagram = getDiagramSection(page);

    await expect(status).toContainText('ACCEPTED · CLOSED');
    await expect(status).toContainText('0 operations · 0 transitions');
    await expect(status).toContainText('Final stack: [Z₀]');
    await expect(frameRegion).toContainText(
      'Selected playback frame: Frame 0 of 0',
    );
    await expect(frameRegion).toContainText(
      'No transition fired yet at Frame 0.',
    );
    await expect(stack).toContainText('Bottom → Top: [Z₀]');
    await expect(trace).toContainText('No transition events recorded.');
    await expect(diagram.locator('[data-state-node="NORMAL"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    await expect(
      playback.getByRole('button', { name: 'Next transition' }),
    ).toBeDisabled();
    await expect(
      playback.getByRole('button', { name: 'Next statement' }),
    ).toBeDisabled();

    expectCleanAudit(audit);
  });
});
