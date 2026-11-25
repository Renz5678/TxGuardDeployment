import { describe, expect, it } from 'vitest';
import {
  FORMAL_STATE_COUNT,
  MAX_OPERATIONS_LIMIT,
  RULE_IDS,
  SAVEPOINT_IDS,
  isSavepointId,
} from './config.ts';
import type {
  AutomatonState,
  FormatDiagnosticFn,
  ParseOutcome,
  RejectionInfo,
  RejectTransitionStep,
  StackSnapshot,
  TransitionEvent,
  TransitionStepResult,
  ValidationResult,
} from './types.ts';
import type {
  EditorFocusRequest,
  RunState,
  SequenceEditorProps,
  SimulationFrame,
  SimulationStoreActions,
  SimulationStoreState,
  StackViewProps,
  StateDiagramProps,
} from '../stores/types.ts';

function toRejectionInfo(
  step: RejectTransitionStep,
  line: number,
): RejectionInfo | null {
  if (step.rule === 'R14') {
    return null;
  }

  return {
    rule: step.rule,
    line,
    code: step.explanationCode,
  };
}

const formatDiagnosticContract: FormatDiagnosticFn = (context) => {
  switch (context.code) {
    case 'INVALID_STATEMENT_NOTATION':
    case 'UNSUPPORTED_SAVEPOINT_ID':
      return {
        code: context.code,
        line: context.line,
        origin: 'Input notation',
        message: `Line ${context.line}: invalid notation.`,
      };
    case 'NO_ACTIVE_TRANSACTION_FOR_SAVE':
    case 'OPEN_SAVEPOINT_BLOCKS_COMMIT':
    case 'NO_ACTIVE_TRANSACTION_FOR_COMMIT':
    case 'ROLLBACK_TARGET_NOT_IN_SCOPE':
    case 'RELEASE_TARGET_NOT_IN_SCOPE':
      return {
        code: context.code,
        line: context.line,
        origin: context.rule,
        message: `Line ${context.line} (${context.rule}): formal rejection.`,
      };
    default: {
      const exhaustive: never = context;
      return exhaustive;
    }
  }
};

function describeStepResult(result: TransitionStepResult): string {
  switch (result.kind) {
    case 'DISABLED':
      return 'disabled';
    case 'INPUT_STEP':
      return `${result.rule}:${result.explanationCode}:${String(result.consumedInput)}`;
    case 'EPSILON_STEP':
      return `${result.rule}:${result.explanationCode}:${String(result.consumedInput)}`;
    case 'REJECT_STEP':
      return `${result.rule}:${result.explanationCode}:${String(result.consumedInput)}`;
    default: {
      const exhaustive: never = result;
      return exhaustive;
    }
  }
}

function describeState(state: AutomatonState): string {
  switch (state.kind) {
    case 'NORMAL':
      return 'q₀';
    case 'ROLLBACK_SEARCH':
      return `qRB(${state.id})`;
    case 'RELEASE_SEARCH':
      return `qRL(${state.id})`;
    case 'REJECT':
      return 'qreject';
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
}

function describeRunState(runState: RunState): string {
  switch (runState.status) {
    case 'IDLE':
      return 'IDLE';
    case 'VALIDATED':
      return runState.result.status === 'ACCEPTED'
        ? `ACCEPTED:${runState.result.closure}`
        : `REJECTED:${runState.result.rejection.rule}`;
    case 'INPUT_ERROR':
      return `INPUT_ERROR:${runState.diagnostics[0].code}`;
    case 'APPLICATION_LIMIT':
      return `APPLICATION_LIMIT:${runState.operationCount}/${runState.limit}`;
    case 'SOFTWARE_ERROR':
      return `SOFTWARE_ERROR:${runState.message}`;
    default: {
      const exhaustive: never = runState;
      return exhaustive;
    }
  }
}

describe('T01 shared engine and store contracts', () => {
  it('defines finite ID = {a,b,c,d,e}, 12 formal states, 15 rule IDs, and 1,000-op cap', () => {
    expect(SAVEPOINT_IDS).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(FORMAL_STATE_COUNT).toBe(12);
    expect(RULE_IDS).toEqual([
      'R1',
      'R2a',
      'R2b',
      'R3',
      'R4',
      'R5',
      'R6',
      'R7',
      'R8',
      'R9',
      'R10',
      'R11',
      'R12',
      'R13',
      'R14',
    ]);
    expect(new Set(RULE_IDS).size).toBe(15);
    expect(MAX_OPERATIONS_LIMIT).toBe(1000);
  });

  it('validates savepoint identifiers strictly against ID', () => {
    for (const id of SAVEPOINT_IDS) {
      expect(isSavepointId(id)).toBe(true);
    }

    for (const invalid of ['A', 'B', 'f', 'z', '', ' a ', 'ab']) {
      expect(isSavepointId(invalid)).toBe(false);
    }
  });

  it('distinguishes disabled, input, epsilon, and rejecting step results exhaustively', () => {
    const initialStack: StackSnapshot = [
      { kind: 'BOTTOM' },
      { kind: 'BOUNDARY' },
      { kind: 'SAVEPOINT', id: 'a' },
    ];

    const disabled: TransitionStepResult = { kind: 'DISABLED' };
    const inputStep: TransitionStepResult = {
      kind: 'INPUT_STEP',
      rule: 'R1',
      consumedInput: true,
      nextState: { kind: 'NORMAL' },
      nextStack: [{ kind: 'BOTTOM' }, { kind: 'BOUNDARY' }],
      stackAction: { kind: 'PUSH', symbol: { kind: 'BOUNDARY' } },
      explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
    };
    const epsilonStep: TransitionStepResult = {
      kind: 'EPSILON_STEP',
      rule: 'R8',
      consumedInput: false,
      nextState: { kind: 'NORMAL' },
      nextStack: initialStack,
      stackAction: { kind: 'NONE' },
      explanationCode: 'ROLLBACK_RETAIN_TARGET',
    };
    const rejectInputStep: RejectTransitionStep = {
      kind: 'REJECT_STEP',
      rule: 'R2b',
      consumedInput: true,
      nextState: { kind: 'REJECT' },
      nextStack: [{ kind: 'BOTTOM' }],
      stackAction: { kind: 'NONE' },
      explanationCode: 'NO_ACTIVE_TRANSACTION_FOR_SAVE',
    };
    const rejectEpsilonStep: RejectTransitionStep = {
      kind: 'REJECT_STEP',
      rule: 'R12',
      consumedInput: false,
      nextState: { kind: 'REJECT' },
      nextStack: [{ kind: 'BOTTOM' }, { kind: 'BOUNDARY' }],
      stackAction: { kind: 'NONE' },
      explanationCode: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
    };
    const rejectAbsorbStep: RejectTransitionStep = {
      kind: 'REJECT_STEP',
      rule: 'R14',
      consumedInput: true,
      nextState: { kind: 'REJECT' },
      nextStack: [{ kind: 'BOTTOM' }],
      stackAction: { kind: 'NONE' },
      explanationCode: 'REJECT_ABSORB_INPUT',
    };

    expect(describeStepResult(disabled)).toBe('disabled');
    expect(describeStepResult(inputStep)).toBe(
      'R1:PUSH_TRANSACTION_BOUNDARY:true',
    );
    expect(describeStepResult(epsilonStep)).toBe(
      'R8:ROLLBACK_RETAIN_TARGET:false',
    );
    expect(describeStepResult(rejectInputStep)).toBe(
      'R2b:NO_ACTIVE_TRANSACTION_FOR_SAVE:true',
    );
    expect(describeStepResult(rejectEpsilonStep)).toBe(
      'R12:ROLLBACK_TARGET_NOT_IN_SCOPE:false',
    );
    expect(describeStepResult(rejectAbsorbStep)).toBe(
      'R14:REJECT_ABSORB_INPUT:true',
    );
    expect(toRejectionInfo(rejectInputStep, 1)).toEqual({
      rule: 'R2b',
      line: 1,
      code: 'NO_ACTIVE_TRANSACTION_FOR_SAVE',
    });
    expect(toRejectionInfo(rejectEpsilonStep, 3)).toEqual({
      rule: 'R12',
      line: 3,
      code: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
    });
    expect(toRejectionInfo(rejectAbsorbStep, 4)).toBeNull();
  });

  it('models states, Z₀-anchored stacks, frames, parse outcomes, and run statuses cleanly', () => {
    const stack: StackSnapshot = [
      { kind: 'BOTTOM' },
      { kind: 'BOUNDARY' },
      { kind: 'SAVEPOINT', id: 'a' },
    ];
    expect(stack[0].kind).toBe('BOTTOM');

    expect(describeState({ kind: 'NORMAL' })).toBe('q₀');
    expect(describeState({ kind: 'ROLLBACK_SEARCH', id: 'a' })).toBe('qRB(a)');
    expect(describeState({ kind: 'RELEASE_SEARCH', id: 'b' })).toBe('qRL(b)');
    expect(describeState({ kind: 'REJECT' })).toBe('qreject');

    const event: TransitionEvent = {
      step: 1,
      rule: 'R1',
      input: { kind: 'BEGIN', line: 1, index: 0, raw: 'BEGIN' },
      consumedInput: true,
      triggeringLine: 1,
      beforeState: { kind: 'NORMAL' },
      afterState: { kind: 'NORMAL' },
      beforeStack: [{ kind: 'BOTTOM' }],
      afterStack: [{ kind: 'BOTTOM' }, { kind: 'BOUNDARY' }],
      explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
    };

    const frame0: SimulationFrame = {
      frameIndex: 0,
      totalFrames: 2,
      state: { kind: 'NORMAL' },
      stack: [{ kind: 'BOTTOM' }],
      event: null,
      activeLine: null,
      isInitial: true,
      isFinal: false,
    };

    const frame1: SimulationFrame = {
      frameIndex: 1,
      totalFrames: 2,
      state: event.afterState,
      stack: event.afterStack,
      event,
      activeLine: event.triggeringLine,
      isInitial: false,
      isFinal: true,
    };

    expect(frame0.event).toBeNull();
    expect(frame1.event?.step).toBe(1);

    const acceptedResult: ValidationResult = {
      status: 'ACCEPTED',
      closure: 'OPEN_SCOPES',
      finalState: { kind: 'NORMAL' },
      finalStack: [{ kind: 'BOTTOM' }, { kind: 'BOUNDARY' }],
      processedInputCount: 1,
      events: [event],
      rejection: null,
    };

    const parseError: ParseOutcome = {
      ok: false,
      diagnostics: [
        {
          line: 2,
          raw: 'SAVE(z)',
          code: 'UNSUPPORTED_SAVEPOINT_ID',
          message: 'Identifier must belong to ID = {a,b,c,d,e}.',
        },
      ],
    };
    if (parseError.ok) {
      throw new Error('Expected parse failure');
    }

    expect(describeRunState({ status: 'IDLE' })).toBe('IDLE');
    expect(
      describeRunState({ status: 'VALIDATED', result: acceptedResult }),
    ).toBe('ACCEPTED:OPEN_SCOPES');
    expect(
      describeRunState({
        status: 'INPUT_ERROR',
        diagnostics: parseError.diagnostics,
      }),
    ).toBe('INPUT_ERROR:UNSUPPORTED_SAVEPOINT_ID');
    expect(
      describeRunState({
        status: 'APPLICATION_LIMIT',
        operationCount: 1001,
        limit: MAX_OPERATIONS_LIMIT,
        message: 'Input exceeds 1,000-operation application limit.',
      }),
    ).toBe('APPLICATION_LIMIT:1001/1000');
    expect(
      describeRunState({
        status: 'SOFTWARE_ERROR',
        message: 'Unexpected invariant failure.',
      }),
    ).toBe('SOFTWARE_ERROR:Unexpected invariant failure.');
  });

  it('resolves browser timer IDs to numbers cleanly', () => {
    const toBrowserTimerId = (id: ReturnType<typeof setInterval>): number => id;
    expect(toBrowserTimerId(1)).toBe(1);
  });

  it('produces distinct focusRequest objects with incrementing nonces for repeated line requests', () => {
    const state: { focusRequest: SimulationStoreState['focusRequest'] } = {
      focusRequest: null,
    };
    let nextNonce = 0;

    const requestFocusLine: SimulationStoreActions['requestFocusLine'] = (
      line,
    ) => {
      nextNonce += 1;
      state.focusRequest = { line, nonce: nextNonce };
    };

    requestFocusLine(3);
    const first: EditorFocusRequest | null = state.focusRequest;
    const firstProp: SequenceEditorProps['focusRequest'] = first;

    requestFocusLine(3);
    const second: EditorFocusRequest | null = state.focusRequest;
    const secondProp: SequenceEditorProps['focusRequest'] = second;

    expect(firstProp).toEqual({ line: 3, nonce: 1 });
    expect(secondProp).toEqual({ line: 3, nonce: 2 });
    expect(!Object.is(first, second)).toBe(true);
  });

  it('models unvalidated diagram state as null and rejected editor state via RejectionInfo', () => {
    const idleDiagram: StateDiagramProps = {
      activeState: null,
      activeRule: null,
    };
    const frame0Diagram: StateDiagramProps = {
      activeState: { kind: 'NORMAL' },
      activeRule: null,
    };

    const rejection: RejectionInfo = {
      rule: 'R4',
      line: 3,
      code: 'OPEN_SAVEPOINT_BLOCKS_COMMIT',
    };
    const rejectedProp: SequenceEditorProps['rejection'] = rejection;
    const clearedProp: SequenceEditorProps['rejection'] = null;

    expect(idleDiagram).toEqual({ activeState: null, activeRule: null });
    expect(frame0Diagram).toEqual({
      activeState: { kind: 'NORMAL' },
      activeRule: null,
    });
    expect(rejectedProp).toEqual(rejection);
    expect(clearedProp).toBeNull();
  });

  it('narrows DiagnosticContext origins and requires frameIndex on StackViewProps', () => {
    const parseDiagnostic = formatDiagnosticContract({
      code: 'UNSUPPORTED_SAVEPOINT_ID',
      line: 2,
      raw: 'SAVE(z)',
      targetId: 'z',
    });
    const rejectDiagnostic = formatDiagnosticContract({
      code: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
      line: 4,
      rule: 'R12',
      targetId: 'a',
    });

    const initialStackProps: StackViewProps = {
      frameIndex: 0,
      stack: [{ kind: 'BOTTOM' }],
      event: null,
    };
    const transitionEvent: TransitionEvent = {
      step: 1,
      rule: 'R1',
      input: { kind: 'BEGIN', line: 1, index: 0, raw: 'BEGIN' },
      consumedInput: true,
      triggeringLine: 1,
      beforeState: { kind: 'NORMAL' },
      afterState: { kind: 'NORMAL' },
      beforeStack: [{ kind: 'BOTTOM' }],
      afterStack: [{ kind: 'BOTTOM' }, { kind: 'BOUNDARY' }],
      explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
    };
    const transitionStackProps: StackViewProps = {
      frameIndex: 1,
      stack: transitionEvent.afterStack,
      event: transitionEvent,
    };

    expect(parseDiagnostic.origin).toBe('Input notation');
    expect(rejectDiagnostic.origin).toBe('R12');
    expect(initialStackProps.frameIndex).toBe(0);
    expect(transitionStackProps.frameIndex).toBe(1);
    expect(transitionStackProps.event?.step).toBe(1);
  });

  it('keeps engine contract modules free of UI, DOM, timer, and network dependencies', () => {
    const engineSources = import.meta.glob<string>(
      ['./config.ts', './types.ts'],
      {
        query: '?raw',
        import: 'default',
        eager: true,
      },
    );
    const forbidden =
      /\b(react|zustand|monaco|gsap|window|document|fetch|setInterval|setTimeout)\b/i;

    expect(Object.keys(engineSources).sort()).toEqual([
      './config.ts',
      './types.ts',
    ]);

    for (const source of Object.values(engineSources)) {
      expect(source.length).toBeGreaterThan(0);
      expect(source).not.toMatch(forbidden);
    }
  });
});
