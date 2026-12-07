import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { RULE_IDS } from '../../engine/config.ts';
import type { RuleId } from '../../engine/types.ts';
import { GOLDEN_FIXTURE_BY_ID } from '../../test/fixtures/golden.ts';
import { FormalRules } from './FormalRules.tsx';

const EXPECTED_SOURCE_TABLE: Readonly<
  Record<
    RuleId,
    {
      readonly currentState: string;
      readonly input: string;
      readonly top: string;
      readonly nextState: string;
      readonly stackAction: string;
      readonly isRejection: boolean;
    }
  >
> = {
  R1: {
    currentState: 'q₀',
    input: 'BEGIN',
    top: 'X',
    nextState: 'q₀',
    stackAction: 'Push B',
    isRejection: false,
  },
  R2a: {
    currentState: 'q₀',
    input: 'SAVE(x)',
    top: 'B or S(y)',
    nextState: 'q₀',
    stackAction: 'Push S(x)',
    isRejection: false,
  },
  R2b: {
    currentState: 'q₀',
    input: 'SAVE(x)',
    top: 'Z₀',
    nextState: 'qreject',
    stackAction: 'None: no active transaction',
    isRejection: true,
  },
  R3: {
    currentState: 'q₀',
    input: 'COMMIT',
    top: 'B',
    nextState: 'q₀',
    stackAction: 'Pop B',
    isRejection: false,
  },
  R4: {
    currentState: 'q₀',
    input: 'COMMIT',
    top: 'S(y)',
    nextState: 'qreject',
    stackAction: 'None: savepoint still open',
    isRejection: true,
  },
  R5: {
    currentState: 'q₀',
    input: 'COMMIT',
    top: 'Z₀',
    nextState: 'qreject',
    stackAction: 'None: no active transaction',
    isRejection: true,
  },
  R6: {
    currentState: 'q₀',
    input: 'ROLLBACK(x)',
    top: 'X',
    nextState: 'qRB(x)',
    stackAction: 'None; begin epsilon search',
    isRejection: false,
  },
  R7: {
    currentState: 'q₀',
    input: 'RELEASE(x)',
    top: 'X',
    nextState: 'qRL(x)',
    stackAction: 'None; begin epsilon search',
    isRejection: false,
  },
  R8: {
    currentState: 'qRB(x)',
    input: 'ε',
    top: 'S(x)',
    nextState: 'q₀',
    stackAction: 'None: retain target savepoint',
    isRejection: false,
  },
  R9: {
    currentState: 'qRB(x)',
    input: 'ε',
    top: 'S(y), y ≠ x',
    nextState: 'qRB(x)',
    stackAction: 'Pop newer savepoint',
    isRejection: false,
  },
  R10: {
    currentState: 'qRL(x)',
    input: 'ε',
    top: 'S(x)',
    nextState: 'q₀',
    stackAction: 'Pop target savepoint',
    isRejection: false,
  },
  R11: {
    currentState: 'qRL(x)',
    input: 'ε',
    top: 'S(y), y ≠ x',
    nextState: 'qRL(x)',
    stackAction: 'Pop newer savepoint',
    isRejection: false,
  },
  R12: {
    currentState: 'qRB(x)',
    input: 'ε',
    top: 'B or Z₀',
    nextState: 'qreject',
    stackAction: 'None: target not in current scope',
    isRejection: true,
  },
  R13: {
    currentState: 'qRL(x)',
    input: 'ε',
    top: 'B or Z₀',
    nextState: 'qreject',
    stackAction: 'None: target not in current scope',
    isRejection: true,
  },
  R14: {
    currentState: 'qreject',
    input: 'a ∈ Σ (any input symbol)',
    top: 'X',
    nextState: 'qreject',
    stackAction: 'None: trap / absorbing rejection',
    isRejection: true,
  },
};

describe('FormalRules', () => {
  it('renders all 15 formal rules matching source §3.2 in canonical order', () => {
    render(<FormalRules activeRule={null} />);

    expect(
      screen.getByRole('heading', { name: 'Formal Transition Rules (R1–R14)' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Active rule: None')).toHaveAttribute(
      'aria-live',
      'polite',
    );

    const table = screen.getByRole('table');
    const columnHeaders = within(table)
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent?.trim());
    expect(columnHeaders).toEqual([
      'Rule',
      'Current state',
      'Input',
      'Top',
      'Next state',
      'Stack action / meaning',
    ]);

    const bodyRows = Array.from(table.querySelectorAll('tbody tr'));
    expect(bodyRows).toHaveLength(15);
    expect(bodyRows.map((row) => row.getAttribute('data-rule'))).toEqual([
      ...RULE_IDS,
    ]);

    for (const ruleId of RULE_IDS) {
      const row = table.querySelector<HTMLTableRowElement>(
        `tbody tr[data-rule="${ruleId}"]`,
      );
      expect(row).not.toBeNull();
      const expected = EXPECTED_SOURCE_TABLE[ruleId];
      expect(row).toHaveAttribute('data-active', 'false');
      expect(row).toHaveAttribute(
        'data-rejection',
        expected.isRejection ? 'true' : 'false',
      );
      expect(row).not.toHaveAttribute('aria-current');

      const rowHeader = within(row!).getByRole('rowheader');
      expect(rowHeader).toHaveTextContent(ruleId);
      const cells = within(row!)
        .getAllByRole('cell')
        .map((cell) => cell.textContent?.trim());
      expect(cells).toEqual([
        expected.currentState,
        expected.input,
        expected.top,
        expected.nextState,
        expected.stackAction,
      ]);
    }
  });

  it('highlights an active normal transition rule from G08', () => {
    const g08RollbackRetain = GOLDEN_FIXTURE_BY_ID.G08.expectedTrace?.[5];
    expect(g08RollbackRetain?.rule).toBe('R8');

    render(<FormalRules activeRule={g08RollbackRetain!.rule} />);

    expect(
      screen.getByText('Active rule: R8 (qRB(x) → q₀)'),
    ).toBeInTheDocument();

    const activeRow = document.querySelector('tr[data-rule="R8"]');
    expect(activeRow).toHaveAttribute('data-active', 'true');
    expect(activeRow).toHaveAttribute('data-rejection', 'false');
    expect(activeRow).toHaveAttribute('aria-current', 'step');
    expect(within(activeRow as HTMLElement).getByText('Active')).toBeVisible();

    const inactiveRow = document.querySelector('tr[data-rule="R1"]');
    expect(inactiveRow).toHaveAttribute('data-active', 'false');
    expect(inactiveRow).not.toHaveAttribute('aria-current');
  });

  it('highlights rejection rules including G12 R12 and R14 trap', () => {
    const g12RejectRule = GOLDEN_FIXTURE_BY_ID.G12.expectedRejection?.rule;
    expect(g12RejectRule).toBe('R12');

    const { rerender } = render(
      <FormalRules activeRule={g12RejectRule ?? null} />,
    );

    expect(
      screen.getByText('Active rule: R12 (qRB(x) → qreject)'),
    ).toBeInTheDocument();
    const r12Row = document.querySelector('tr[data-rule="R12"]');
    expect(r12Row).toHaveAttribute('data-active', 'true');
    expect(r12Row).toHaveAttribute('data-rejection', 'true');
    expect(r12Row).toHaveAttribute('aria-current', 'step');
    expect(r12Row?.className).toContain('bg-rose-50');

    rerender(<FormalRules activeRule="R14" />);
    expect(
      screen.getByText('Active rule: R14 (qreject → qreject)'),
    ).toBeInTheDocument();
    const r14Row = document.querySelector('tr[data-rule="R14"]');
    expect(r14Row).toHaveAttribute('data-active', 'true');
    expect(r14Row).toHaveAttribute('data-rejection', 'true');
    expect(r14Row).toHaveAttribute('aria-current', 'step');
  });

  it('supports keyboard focus on the scrollable region and all 15 rule rows', async () => {
    const user = userEvent.setup();
    render(<FormalRules activeRule="R10" />);

    const region = screen.getByRole('region', {
      name: 'Formal transition rules table',
    });
    await user.tab();
    expect(region).toHaveFocus();

    for (const ruleId of RULE_IDS) {
      await user.tab();
      const row = document.querySelector(`tr[data-rule="${ruleId}"]`);
      expect(row).toHaveFocus();
    }
  });

  it('mutes its active rule live region during playback', () => {
    const { rerender } = render(<FormalRules activeRule="R1" />);
    const liveSummary = screen.getByText('Active rule: R1 (q₀ → q₀)');
    expect(liveSummary).toHaveAttribute('aria-live', 'polite');

    rerender(<FormalRules activeRule="R1" isPlaying />);
    expect(liveSummary).toHaveAttribute('aria-live', 'off');
  });
});
