/**
 * Full-run DPDA validator for TxGuard Studio (source §§6.2-6.6).
 * Invariants: exhaust forced epsilon moves before the next operation, preserve
 * partial pops on rejection, halt immediately on qreject, and raise a software
 * error if delta lacks an enabled rule for a well-typed configuration.
 */
import { createInitialStack } from './stack.ts';
import {
  createEpsilonTransitionEvent,
  createInputTransitionEvent,
  freezeStackSnapshot,
} from './trace.ts';
import { stepTransition } from './transitions.ts';
import type {
  AcceptanceClosure,
  InputSymbol,
  NormalState,
  Operation,
  RejectState,
  SearchState,
  StackSnapshot,
  StepTransitionFn,
  TransitionEvent,
  ValidateFn,
  ValidationResult,
} from './types.ts';

const NORMAL_STATE: NormalState = Object.freeze({ kind: 'NORMAL' });
const REJECT_STATE: RejectState = Object.freeze({ kind: 'REJECT' });
const EPSILON_STEP_INPUT = Object.freeze({ kind: 'EPSILON' } as const);

function toInputSymbol(operation: Operation): InputSymbol {
  switch (operation.kind) {
    case 'BEGIN':
    case 'COMMIT':
      return { kind: operation.kind };
    case 'SAVE':
    case 'ROLLBACK':
    case 'RELEASE':
      return { kind: operation.kind, id: operation.id };
  }
}

function appendFinalEvent(
  prior: readonly TransitionEvent[],
  finalEvent: TransitionEvent,
): readonly [TransitionEvent, ...TransitionEvent[]] {
  const [first, ...rest] = prior;
  if (first === undefined) {
    return Object.freeze([finalEvent] as const);
  }
  return Object.freeze([first, ...rest, finalEvent] as const);
}

export function runValidation(
  operations: readonly Operation[],
  step: StepTransitionFn = stepTransition,
): ValidationResult {
  let state: NormalState = NORMAL_STATE;
  let stack: StackSnapshot = createInitialStack();
  const events: TransitionEvent[] = [];
  let processedInputCount = 0;

  for (const operation of operations) {
    const inputStep = step(
      { state, stack },
      { kind: 'INPUT', symbol: toInputSymbol(operation) },
    );

    switch (inputStep.kind) {
      case 'DISABLED':
        throw new Error(
          `Software error: missing enabled input transition in q0 for ${operation.kind} at line ${operation.line}.`,
        );

      case 'EPSILON_STEP':
        throw new Error(
          `Software error: unexpected epsilon transition ${inputStep.rule} for input ${operation.kind} at line ${operation.line}.`,
        );

      case 'REJECT_STEP': {
        if (!inputStep.consumedInput || inputStep.rule === 'R14') {
          throw new Error(
            `Software error: invalid rejecting transition ${inputStep.rule} from q0 at line ${operation.line}.`,
          );
        }

        processedInputCount += 1;
        const event = createInputTransitionEvent({
          step: events.length + 1,
          operation,
          beforeState: state,
          beforeStack: stack,
          transition: inputStep,
        });

        return Object.freeze({
          status: 'REJECTED' as const,
          closure: null,
          finalState: REJECT_STATE,
          finalStack: freezeStackSnapshot(inputStep.nextStack),
          processedInputCount,
          events: appendFinalEvent(events, event),
          rejection: Object.freeze({
            rule: inputStep.rule,
            line: operation.line,
            code: inputStep.explanationCode,
          }),
        });
      }

      case 'INPUT_STEP': {
        processedInputCount += 1;
        events.push(
          createInputTransitionEvent({
            step: events.length + 1,
            operation,
            beforeState: state,
            beforeStack: stack,
            transition: inputStep,
          }),
        );

        let nextState: NormalState | SearchState = inputStep.nextState;
        stack = inputStep.nextStack;

        // Complete all forced epsilon transitions before reading the next operation.
        while (
          nextState.kind === 'ROLLBACK_SEARCH' ||
          nextState.kind === 'RELEASE_SEARCH'
        ) {
          const epsilonStep = step(
            { state: nextState, stack },
            EPSILON_STEP_INPUT,
          );

          switch (epsilonStep.kind) {
            case 'DISABLED':
              throw new Error(
                `Software error: missing enabled epsilon transition in ${nextState.kind}(${nextState.id}) at line ${operation.line}.`,
              );

            case 'INPUT_STEP':
              throw new Error(
                `Software error: unexpected input transition ${epsilonStep.rule} during epsilon search at line ${operation.line}.`,
              );

            case 'REJECT_STEP': {
              if (epsilonStep.consumedInput) {
                throw new Error(
                  `Software error: unexpected input-consuming rejection ${epsilonStep.rule} during epsilon search at line ${operation.line}.`,
                );
              }

              const event = createEpsilonTransitionEvent({
                step: events.length + 1,
                triggeringLine: operation.line,
                beforeState: nextState,
                beforeStack: stack,
                transition: epsilonStep,
              });

              return Object.freeze({
                status: 'REJECTED' as const,
                closure: null,
                finalState: REJECT_STATE,
                finalStack: freezeStackSnapshot(epsilonStep.nextStack),
                processedInputCount,
                events: appendFinalEvent(events, event),
                rejection: Object.freeze({
                  rule: epsilonStep.rule,
                  line: operation.line,
                  code: epsilonStep.explanationCode,
                }),
              });
            }

            case 'EPSILON_STEP': {
              if (
                epsilonStep.nextState.kind !== 'NORMAL' &&
                epsilonStep.nextStack.length >= stack.length
              ) {
                throw new Error(
                  `Software error: non-progressing epsilon transition ${epsilonStep.rule} at line ${operation.line}.`,
                );
              }

              events.push(
                createEpsilonTransitionEvent({
                  step: events.length + 1,
                  triggeringLine: operation.line,
                  beforeState: nextState,
                  beforeStack: stack,
                  transition: epsilonStep,
                }),
              );
              nextState = epsilonStep.nextState;
              stack = epsilonStep.nextStack;
              break;
            }
          }
        }

        state = nextState;
        break;
      }
    }
  }

  const finalStack = freezeStackSnapshot(stack);
  const closure: AcceptanceClosure =
    finalStack.length === 1 ? 'CLOSED' : 'OPEN_SCOPES';

  return Object.freeze({
    status: 'ACCEPTED' as const,
    closure,
    finalState: NORMAL_STATE,
    finalStack,
    processedInputCount,
    events: Object.freeze([...events]),
    rejection: null,
  });
}

export const validate: ValidateFn = (operations) =>
  runValidation(operations, stepTransition);
