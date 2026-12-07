/**
 * Shared discriminated unions for the server-side TxGuard ledger script guard
 * and nested-savepoint SQL translator.
 */
import type {
  AcceptedValidationResult,
  Operation,
  ParseDiagnosticCode,
  RejectedValidationResult,
} from '../src/engine/index.ts';

export const ACCOUNT_NAMES = ['Alice', 'Bob', 'Carol'] as const;

export type AccountName = (typeof ACCOUNT_NAMES)[number];

export function isAccountName(value: string): value is AccountName {
  return (ACCOUNT_NAMES as readonly string[]).includes(value);
}

export type TransferAction = {
  readonly kind: 'TRANSFER';
  readonly from: AccountName;
  readonly to: AccountName;
  readonly amount: number;
};

export type LedgerAction = TransferAction;

export type ControlLedgerStep = {
  readonly kind: 'CONTROL';
  readonly line: number;
  readonly raw: string;
  readonly operation: Operation;
};

export type ActionLedgerStep = {
  readonly kind: 'ACTION';
  readonly line: number;
  readonly raw: string;
  readonly action: LedgerAction;
};

export type LedgerStep = ControlLedgerStep | ActionLedgerStep;

export type TranslatedSqlStatement = {
  readonly line: number;
  readonly label: string;
  readonly sql: string;
  readonly params: readonly (string | number)[];
};

export type ScriptDiagnosticCode =
  ParseDiagnosticCode | 'INVALID_LEDGER_ACTION' | 'EMPTY_SCRIPT';

export type ScriptDiagnostic = {
  readonly line: number;
  readonly raw: string;
  readonly code: ScriptDiagnosticCode;
  readonly message: string;
};

export type AllowedGuardEvaluation = {
  readonly status: 'ALLOWED';
  readonly controlSource: string;
  readonly steps: readonly LedgerStep[];
  readonly validation: AcceptedValidationResult;
};

export type BlockedGuardEvaluation =
  | {
      readonly status: 'BLOCKED';
      readonly reason: 'INPUT_ERROR';
      readonly controlSource: string;
      readonly diagnostics: readonly [ScriptDiagnostic, ...ScriptDiagnostic[]];
      readonly message: string;
    }
  | {
      readonly status: 'BLOCKED';
      readonly reason: 'APPLICATION_LIMIT';
      readonly controlSource: string;
      readonly operationCount: number;
      readonly limit: number;
      readonly message: string;
    }
  | {
      readonly status: 'BLOCKED';
      readonly reason: 'REJECTED';
      readonly controlSource: string;
      readonly validation: RejectedValidationResult;
      readonly message: string;
    }
  | {
      readonly status: 'BLOCKED';
      readonly reason: 'OPEN_SCOPES';
      readonly controlSource: string;
      readonly validation: AcceptedValidationResult;
      readonly message: string;
    };

export type GuardEvaluationResult =
  AllowedGuardEvaluation | BlockedGuardEvaluation;
