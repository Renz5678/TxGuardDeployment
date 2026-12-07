/*
 * Accessible 15-case formal DPDA transition reference table (source §3.2).
 * Invariant: FORMAL_RULE_BY_ID exhaustively maps every RuleId from RULE_IDS.
 */
import { useId } from 'react';
import { RULE_IDS } from '../../engine/config.ts';
import type { RuleId } from '../../engine/types.ts';
import type { FormalRulesProps } from '../../stores/types.ts';

type FormalRuleDetail = {
  readonly currentState: string;
  readonly input: string;
  readonly top: string;
  readonly nextState: string;
  readonly stackAction: string;
  readonly isRejection: boolean;
};

type FormalRuleRow = FormalRuleDetail & {
  readonly id: RuleId;
};

const FORMAL_RULE_BY_ID: Readonly<Record<RuleId, FormalRuleDetail>> = {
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

const FORMAL_RULES: readonly FormalRuleRow[] = RULE_IDS.map((id) => ({
  id,
  ...FORMAL_RULE_BY_ID[id],
}));

function getRowClassName(isActive: boolean, isRejection: boolean): string {
  const base =
    'border-b border-slate-200 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600';
  if (!isActive) {
    return `${base} bg-white text-slate-800 hover:bg-slate-50`;
  }
  return isRejection
    ? `${base} bg-rose-50 font-medium text-rose-950`
    : `${base} bg-blue-50 font-medium text-blue-950`;
}

export function FormalRules({
  activeRule,
  isPlaying = false,
}: FormalRulesProps) {
  const headingId = useId();
  const activeSpec = activeRule ? FORMAL_RULE_BY_ID[activeRule] : null;

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id={headingId} className="text-base font-semibold text-slate-900">
            Formal Transition Rules (R1–R14)
          </h2>
          <p className="text-xs text-slate-600">
            All 15 deterministic PDA cases from source §3.2 (X = any stack
            symbol, x ∈ ID).
          </p>
        </div>

        <p
          aria-live={isPlaying ? 'off' : 'polite'}
          className="rounded bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800"
        >
          {activeRule && activeSpec
            ? `Active rule: ${activeRule} (${activeSpec.currentState} → ${activeSpec.nextState})`
            : 'Active rule: None'}
        </p>
      </div>

      <div
        role="region"
        aria-label="Formal transition rules table"
        tabIndex={0}
        className="overflow-x-auto rounded border border-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      >
        <table className="w-full border-collapse text-left text-xs">
          <caption className="sr-only">
            Complete 15-case DPDA transition table covering rules R1 through R14
          </caption>
          <thead className="bg-slate-100 text-slate-700">
            <tr className="border-b border-slate-200">
              <th scope="col" className="px-3 py-2 font-semibold">
                Rule
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Current state
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Input
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Top
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Next state
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Stack action / meaning
              </th>
            </tr>
          </thead>
          <tbody>
            {FORMAL_RULES.map((rule) => {
              const isActive = activeRule === rule.id;
              return (
                <tr
                  key={rule.id}
                  tabIndex={0}
                  data-rule={rule.id}
                  data-active={isActive ? 'true' : 'false'}
                  data-rejection={rule.isRejection ? 'true' : 'false'}
                  aria-current={isActive ? 'step' : undefined}
                  className={getRowClassName(isActive, rule.isRejection)}
                >
                  <th
                    scope="row"
                    className="px-3 py-2 font-mono font-semibold whitespace-nowrap"
                  >
                    <span>{rule.id}</span>
                    {isActive ? (
                      <span
                        className={
                          rule.isRejection
                            ? 'tx-badge-enter ml-1.5 inline-block rounded bg-rose-200 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-rose-900'
                            : 'tx-badge-enter ml-1.5 inline-block rounded bg-blue-200 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-blue-900'
                        }
                      >
                        Active
                      </span>
                    ) : null}
                  </th>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">
                    {rule.currentState}
                  </td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">
                    {rule.input}
                  </td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">
                    {rule.top}
                  </td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">
                    {rule.nextState}
                  </td>
                  <td className="px-3 py-2">{rule.stackAction}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
