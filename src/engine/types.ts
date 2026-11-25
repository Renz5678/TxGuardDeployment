import type { RULE_IDS, SavepointId } from './config.ts';

export type { SavepointId } from './config.ts';

export type BareOperationKind = 'BEGIN' | 'COMMIT';
export type NamedOperationKind = 'SAVE' | 'ROLLBACK' | 'RELEASE';
export type OperationKind = BareOperationKind | NamedOperationKind;

export type InputSymbol =
  | { readonly kind: BareOperationKind }
  | { readonly kind: NamedOperationKind; readonly id: SavepointId };

export type BareOperation = {
  readonly kind: BareOperationKind;
  readonly line: number;
  readonly index: number;
  readonly raw: string;
};

export type NamedOperation = {
  readonly kind: NamedOperationKind;
  readonly id: SavepointId;
  readonly line: number;
  readonly index: number;
  readonly raw: string;
};

export type Operation = BareOperation | NamedOperation;

export type BottomStackSymbol = { readonly kind: 'BOTTOM' };
export type BoundaryStackSymbol = { readonly kind: 'BOUNDARY' };
export type SavepointStackSymbol = {
  readonly kind: 'SAVEPOINT';
  readonly id: SavepointId;
};
export type StackFrameSymbol = BoundaryStackSymbol | SavepointStackSymbol;
export type StackSymbol = BottomStackSymbol | StackFrameSymbol;

/** Bottom-to-top immutable stack: Z₀ stays at index 0 and the rightmost item is the top. */
export type StackSnapshot = readonly [BottomStackSymbol, ...StackFrameSymbol[]];

export type NormalState = { readonly kind: 'NORMAL' };
export type RollbackSearchState = {
  readonly kind: 'ROLLBACK_SEARCH';
  readonly id: SavepointId;
};
export type ReleaseSearchState = {
  readonly kind: 'RELEASE_SEARCH';
  readonly id: SavepointId;
};
export type SearchState = RollbackSearchState | ReleaseSearchState;
export type RejectState = { readonly kind: 'REJECT' };
export type AutomatonState = NormalState | SearchState | RejectState;

export type RuleId = (typeof RULE_IDS)[number];
export type RejectionRuleId = 'R2b' | 'R4' | 'R5' | 'R12' | 'R13';

export type ParseDiagnosticCode =
  'INVALID_STATEMENT_NOTATION' | 'UNSUPPORTED_SAVEPOINT_ID';

export type InputRejectionExplanationCode =
  | 'NO_ACTIVE_TRANSACTION_FOR_SAVE'
  | 'OPEN_SAVEPOINT_BLOCKS_COMMIT'
  | 'NO_ACTIVE_TRANSACTION_FOR_COMMIT';

export type SearchRejectionExplanationCode =
  'ROLLBACK_TARGET_NOT_IN_SCOPE' | 'RELEASE_TARGET_NOT_IN_SCOPE';

export type RejectionDiagnosticCode =
  InputRejectionExplanationCode | SearchRejectionExplanationCode;

export type DiagnosticCode = ParseDiagnosticCode | RejectionDiagnosticCode;

export type InputTransitionExplanationCode =
  | 'PUSH_TRANSACTION_BOUNDARY'
  | 'PUSH_SAVEPOINT'
  | 'COMMIT_POP_BOUNDARY'
  | 'ENTER_ROLLBACK_SEARCH'
  | 'ENTER_RELEASE_SEARCH'
  | InputRejectionExplanationCode
  | 'REJECT_ABSORB_INPUT';

export type EpsilonTransitionExplanationCode =
  | 'ROLLBACK_RETAIN_TARGET'
  | 'ROLLBACK_POP_NEWER_SAVEPOINT'
  | 'RELEASE_POP_TARGET'
  | 'RELEASE_POP_NEWER_SAVEPOINT'
  | SearchRejectionExplanationCode;

export type TransitionExplanationCode =
  InputTransitionExplanationCode | EpsilonTransitionExplanationCode;

export type Configuration = {
  readonly state: AutomatonState;
  readonly stack: StackSnapshot;
};

export type TransitionStepInput =
  | { readonly kind: 'INPUT'; readonly symbol: InputSymbol }
  | { readonly kind: 'EPSILON' };

export type TransitionStackAction =
  | { readonly kind: 'NONE' }
  | { readonly kind: 'PUSH'; readonly symbol: StackFrameSymbol }
  | { readonly kind: 'POP'; readonly popped: StackFrameSymbol };

export type RejectTransitionStep =
  | {
      readonly kind: 'REJECT_STEP';
      readonly rule: 'R2b' | 'R4' | 'R5';
      readonly consumedInput: true;
      readonly nextState: RejectState;
      readonly nextStack: StackSnapshot;
      readonly stackAction: { readonly kind: 'NONE' };
      readonly explanationCode: InputRejectionExplanationCode;
    }
  | {
      readonly kind: 'REJECT_STEP';
      readonly rule: 'R14';
      readonly consumedInput: true;
      readonly nextState: RejectState;
      readonly nextStack: StackSnapshot;
      readonly stackAction: { readonly kind: 'NONE' };
      readonly explanationCode: 'REJECT_ABSORB_INPUT';
    }
  | {
      readonly kind: 'REJECT_STEP';
      readonly rule: 'R12' | 'R13';
      readonly consumedInput: false;
      readonly nextState: RejectState;
      readonly nextStack: StackSnapshot;
      readonly stackAction: { readonly kind: 'NONE' };
      readonly explanationCode: SearchRejectionExplanationCode;
    };

export type TransitionStepResult =
  | { readonly kind: 'DISABLED' }
  | {
      readonly kind: 'INPUT_STEP';
      readonly rule: 'R1' | 'R2a' | 'R3' | 'R6' | 'R7';
      readonly consumedInput: true;
      readonly nextState: NormalState | SearchState;
      readonly nextStack: StackSnapshot;
      readonly stackAction: TransitionStackAction;
      readonly explanationCode:
        | 'PUSH_TRANSACTION_BOUNDARY'
        | 'PUSH_SAVEPOINT'
        | 'COMMIT_POP_BOUNDARY'
        | 'ENTER_ROLLBACK_SEARCH'
        | 'ENTER_RELEASE_SEARCH';
    }
  | {
      readonly kind: 'EPSILON_STEP';
      readonly rule: 'R8' | 'R9' | 'R10' | 'R11';
      readonly consumedInput: false;
      readonly nextState: NormalState | SearchState;
      readonly nextStack: StackSnapshot;
      readonly stackAction:
        | { readonly kind: 'NONE' }
        | { readonly kind: 'POP'; readonly popped: SavepointStackSymbol };
      readonly explanationCode:
        | 'ROLLBACK_RETAIN_TARGET'
        | 'ROLLBACK_POP_NEWER_SAVEPOINT'
        | 'RELEASE_POP_TARGET'
        | 'RELEASE_POP_NEWER_SAVEPOINT';
    }
  | RejectTransitionStep;

export type InputTransitionEvent = {
  readonly step: number;
  readonly rule:
    'R1' | 'R2a' | 'R2b' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R14';
  readonly input: Operation;
  readonly consumedInput: true;
  readonly triggeringLine: number;
  readonly beforeState: AutomatonState;
  readonly afterState: AutomatonState;
  readonly beforeStack: StackSnapshot;
  readonly afterStack: StackSnapshot;
  readonly explanationCode: InputTransitionExplanationCode;
};

export type EpsilonTransitionEvent = {
  readonly step: number;
  readonly rule: 'R8' | 'R9' | 'R10' | 'R11' | 'R12' | 'R13';
  readonly input: null;
  readonly consumedInput: false;
  readonly triggeringLine: number;
  readonly beforeState: SearchState;
  readonly afterState: AutomatonState;
  readonly beforeStack: StackSnapshot;
  readonly afterStack: StackSnapshot;
  readonly explanationCode: EpsilonTransitionExplanationCode;
};

export type TransitionEvent = InputTransitionEvent | EpsilonTransitionEvent;

export type AcceptanceClosure = 'CLOSED' | 'OPEN_SCOPES';

export type RejectionInfo = {
  readonly rule: RejectionRuleId;
  readonly line: number;
  readonly code: RejectionDiagnosticCode;
};

export type AcceptedValidationResult = {
  readonly status: 'ACCEPTED';
  readonly closure: AcceptanceClosure;
  readonly finalState: NormalState;
  readonly finalStack: StackSnapshot;
  readonly processedInputCount: number;
  readonly events: readonly TransitionEvent[];
  readonly rejection: null;
};

export type RejectedValidationResult = {
  readonly status: 'REJECTED';
  readonly closure: null;
  readonly finalState: RejectState;
  readonly finalStack: StackSnapshot;
  readonly processedInputCount: number;
  readonly events: readonly [TransitionEvent, ...TransitionEvent[]];
  readonly rejection: RejectionInfo;
};

export type ValidationResult =
  AcceptedValidationResult | RejectedValidationResult;

export type ParseDiagnostic = {
  readonly line: number;
  readonly raw: string;
  readonly code: ParseDiagnosticCode;
  readonly message: string;
};

export type ParseOutcome =
  | {
      readonly ok: true;
      readonly operations: readonly Operation[];
    }
  | {
      readonly ok: false;
      readonly diagnostics: readonly [ParseDiagnostic, ...ParseDiagnostic[]];
    };

export type ParseDiagnosticContext = {
  readonly code: ParseDiagnosticCode;
  readonly line: number;
  readonly raw?: string;
  readonly targetId?: string;
};

export type RejectionDiagnosticContext = {
  readonly code: RejectionDiagnosticCode;
  readonly line: number;
  readonly rule: RejectionRuleId;
  readonly targetId?: SavepointId;
};

export type DiagnosticContext =
  ParseDiagnosticContext | RejectionDiagnosticContext;

export type DiagnosticOrigin = 'Input notation' | RejectionRuleId;

export type FormattedDiagnostic = {
  readonly code: DiagnosticCode;
  readonly line: number;
  readonly origin: DiagnosticOrigin;
  readonly message: string;
};

export type TokenizeFn = (source: string) => ParseOutcome;

export type StepTransitionFn = (
  config: Configuration,
  stepInput: TransitionStepInput,
) => TransitionStepResult;

export type ValidateFn = (operations: readonly Operation[]) => ValidationResult;

export type FormatDiagnosticFn = (
  context: DiagnosticContext,
) => FormattedDiagnostic;
