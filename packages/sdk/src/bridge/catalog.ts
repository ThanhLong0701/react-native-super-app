import type {BankUser, Contact} from '../types';

/**
 * The bridge catalog — the single source of truth for what a mini app can ask
 * the host to do. Every method has a capability (granted per mini app in the
 * host registry) and a kind (read / write). There is deliberately no
 * `confirm*` method: confirming a transaction happens only on the host's
 * review screen.
 */

export type Capability =
  | 'account:read'
  | 'contacts:read'
  | 'transfer:write'
  | 'navigation'
  | 'session:signout';

export type MethodKind = 'read' | 'write';

export interface AccountSummary extends BankUser {
  balance: number;
}

/** Input of `transfer.createDraft` — user input only, no balance or fee. */
export interface TransferDraftInput {
  toAccount: string;
  toName?: string;
  /** Integer VND. */
  amount: number;
  note?: string;
}

export type TransferFailureCode =
  'INSUFFICIENT_BALANCE' | 'AUTH_FAILED' | 'DRAFT_EXPIRED' | 'UNKNOWN';

/**
 * The filtered result a mini app receives after the host's review flow.
 * `amount` and `counterpartyName` come from the backend snapshot, not from the
 * mini app's input. PENDING means the outcome is not known yet (check history).
 */
export type TransferOutcome =
  | {
      status: 'COMPLETED';
      transactionRef: string;
      amount: number;
      counterpartyName: string;
      counterpartyAccount: string;
      note: string;
      completedAt: number;
    }
  | {status: 'PENDING'; amount: number; counterpartyName: string}
  | {status: 'FAILED'; failureCode: TransferFailureCode}
  | {status: 'CANCELLED'};

type NoInput = undefined;

/** Type-level catalog: input and output of every method. */
export interface BridgeMethods {
  'account.getSummary': {input: NoInput; output: AccountSummary};
  'contacts.list': {input: NoInput; output: Contact[]};
  'transfer.createDraft': {
    input: TransferDraftInput;
    output: {draftId: string};
  };
  'transfer.requestReview': {
    input: {draftId: string};
    output: TransferOutcome;
  };
  'navigation.goHome': {input: NoInput; output: void};
  'session.signOut': {input: NoInput; output: void};
}

export type MethodName = keyof BridgeMethods;
export type MethodInput<M extends MethodName> = BridgeMethods[M]['input'];
export type MethodOutput<M extends MethodName> = BridgeMethods[M]['output'];

export interface MethodSpec {
  capability: Capability;
  kind: MethodKind;
}

/** Runtime catalog: what the host's broker checks on every call. */
export const catalog: {readonly [M in MethodName]: MethodSpec} = {
  'account.getSummary': {capability: 'account:read', kind: 'read'},
  'contacts.list': {capability: 'contacts:read', kind: 'read'},
  'transfer.createDraft': {capability: 'transfer:write', kind: 'write'},
  'transfer.requestReview': {capability: 'transfer:write', kind: 'write'},
  'navigation.goHome': {capability: 'navigation', kind: 'read'},
  'session.signOut': {capability: 'session:signout', kind: 'write'},
};

export const methodNames = Object.keys(catalog) as MethodName[];
