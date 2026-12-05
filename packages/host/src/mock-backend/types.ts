import type {BankUser, Contact, Transaction} from 'super-app-showcase-sdk';

export interface BankState {
  user: BankUser;
  balance: number;
  transactions: Transaction[];
  contacts: Contact[];
}

export type BackendErrorCode =
  'INVALID_INPUT' | 'INSUFFICIENT_BALANCE' | 'DRAFT_EXPIRED' | 'TIMEOUT';

export class BackendError extends Error {
  readonly code: BackendErrorCode;

  constructor(code: BackendErrorCode) {
    super(code);
    this.name = 'BackendError';
    this.code = code;
  }
}

export type KillSwitchState = 'ENABLED' | 'DISABLED_NEW_LAUNCH' | 'REVOKED';

export interface KillSwitchConfig {
  states: Record<string, KillSwitchState>;
  issuedAt: number;
  /** After this the host must stop allowing writes until it refreshes. */
  expiresAt: number;
}

/** What the backend shows on the review screen. Immutable per version. */
export interface DraftSnapshot {
  draftId: string;
  version: number;
  toAccount: string;
  /** Looked up by the backend — never taken from the mini app as-is for known accounts. */
  counterpartyName: string;
  counterpartyBank: string;
  amount: number;
  fee: number;
  total: number;
  note: string;
  expiresAt: number;
}

export interface ConfirmRequest {
  draftId: string;
  version: number;
  idempotencyKey: string;
  otp: string;
}

export type ConfirmResult =
  | {status: 'COMPLETED'; transaction: Transaction}
  | {status: 'FAILED'; code: 'INSUFFICIENT_BALANCE' | 'DRAFT_EXPIRED'}
  | {status: 'AUTH_FAILED'};

export type LookupResult = ConfirmResult | {status: 'ABANDONED'};

/** Debug-only: makes the next confirm fail in a specific way. */
export type ConfirmFailureMode =
  'timeout-before-commit' | 'timeout-after-commit' | null;
