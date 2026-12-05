import type {TransferDraftInput} from 'super-app-showcase-sdk';
import {createInitialBankState} from './mockData';
import {BackendError} from './types';
import type {
  BankState,
  ConfirmFailureMode,
  ConfirmRequest,
  ConfirmResult,
  DraftSnapshot,
  KillSwitchConfig,
  KillSwitchState,
  LookupResult,
} from './types';

export * from './types';

/**
 * In-memory stand-in for the bank backend. It is the authority for balances,
 * drafts and confirmations, exactly like a real API would be: the host talks
 * to it, mini apps never do (enforced by lint). Swapping it for an HTTP client
 * later should not change the broker or the coordinator.
 */

export const DEMO_OTP = '123456';

const DRAFT_TTL_MS = 5 * 60 * 1000;
const KILL_SWITCH_TTL_MS = 10 * 60 * 1000;

interface StoredDraft extends DraftSnapshot {
  used: boolean;
}

let state: BankState = createInitialBankState();
let drafts = new Map<string, StoredDraft>();
/** One record per idempotency key — this is what makes confirm safe to look up. */
let attempts = new Map<string, LookupResult>();
let killSwitch: Record<string, KillSwitchState> = {};
let nextFailure: ConfirmFailureMode = null;
let sequence = 0;
let latencyMs = 250;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach(listener => listener());

const latency = () =>
  latencyMs > 0
    ? new Promise<void>(resolve => setTimeout(resolve, latencyMs))
    : Promise.resolve();

const nextId = (prefix: string) => `${prefix}-${Date.now()}-${++sequence}`;

const normalizeAccount = (value: string) => value.replace(/\s+/g, '');

const commit = ({draftId, version, otp}: ConfirmRequest): ConfirmResult => {
  const draft = drafts.get(draftId);
  if (
    !draft ||
    draft.used ||
    draft.version !== version ||
    draft.expiresAt < Date.now()
  ) {
    return {status: 'FAILED', code: 'DRAFT_EXPIRED'};
  }
  if (otp !== DEMO_OTP) {
    return {status: 'AUTH_FAILED'};
  }
  // Re-checked at confirm time: the balance may have changed since the draft.
  if (draft.total > state.balance) {
    return {status: 'FAILED', code: 'INSUFFICIENT_BALANCE'};
  }

  draft.used = true;
  const transaction = {
    id: nextId('TX'),
    direction: 'out' as const,
    amount: draft.amount,
    counterpartyName: draft.counterpartyName,
    counterpartyAccount: draft.toAccount,
    note: draft.note,
    createdAt: Date.now(),
  };
  state = {
    ...state,
    balance: state.balance - draft.total,
    transactions: [transaction, ...state.transactions],
  };
  notify();
  return {status: 'COMPLETED', transaction};
};

export const mockBackend = {
  // ---- Account (read) ----------------------------------------------------

  /** Synchronous snapshot for the host's own UI cache (stands in for push). */
  getState: (): BankState => state,

  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  fetchState: async (): Promise<BankState> => {
    await latency();
    return state;
  },

  // ---- Transfer ----------------------------------------------------------

  createDraft: async (
    input: TransferDraftInput,
  ): Promise<{draftId: string}> => {
    await latency();
    const toAccount = input.toAccount.trim();
    if (!normalizeAccount(toAccount)) {
      throw new BackendError('INVALID_INPUT');
    }
    if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
      throw new BackendError('INVALID_INPUT');
    }
    const fee = 0;
    if (input.amount + fee > state.balance) {
      throw new BackendError('INSUFFICIENT_BALANCE');
    }

    const contact = state.contacts.find(
      c => normalizeAccount(c.accountNumber) === normalizeAccount(toAccount),
    );
    const draftId = nextId('DRAFT');
    drafts.set(draftId, {
      draftId,
      version: 1,
      toAccount,
      counterpartyName:
        contact?.name ?? (input.toName?.trim().toUpperCase() || 'NGƯỜI NHẬN'),
      counterpartyBank: contact?.bankName ?? 'Ngân hàng khác',
      amount: input.amount,
      fee,
      total: input.amount + fee,
      note: input.note?.trim() || `${state.user.fullName} chuyển tiền`,
      expiresAt: Date.now() + DRAFT_TTL_MS,
      used: false,
    });
    return {draftId};
  },

  getDraft: async (draftId: string): Promise<DraftSnapshot> => {
    await latency();
    const draft = drafts.get(draftId);
    if (!draft || draft.used || draft.expiresAt < Date.now()) {
      throw new BackendError('DRAFT_EXPIRED');
    }
    // Return a copy without the internal `used` flag.
    const snapshot: DraftSnapshot & {used?: boolean} = {...draft};
    delete snapshot.used;
    return snapshot;
  },

  /**
   * Atomic confirm. The same idempotency key always returns the first
   * result — a duplicate request never debits twice.
   */
  confirm: async (request: ConfirmRequest): Promise<ConfirmResult> => {
    await latency();
    const previous = attempts.get(request.idempotencyKey);
    if (previous) {
      return previous.status === 'ABANDONED'
        ? {status: 'FAILED', code: 'DRAFT_EXPIRED'}
        : previous;
    }

    const failure = nextFailure;
    nextFailure = null;
    if (failure === 'timeout-before-commit') {
      throw new BackendError('TIMEOUT');
    }

    const result = commit(request);
    attempts.set(request.idempotencyKey, result);

    if (failure === 'timeout-after-commit') {
      throw new BackendError('TIMEOUT');
    }
    return result;
  },

  /**
   * Authoritative lookup of an attempt. Never answers "not found": an unknown
   * key is locked as ABANDONED, so a late confirm with that key is rejected.
   */
  lookup: async (idempotencyKey: string): Promise<LookupResult> => {
    await latency();
    const previous = attempts.get(idempotencyKey);
    if (previous) {
      return previous;
    }
    attempts.set(idempotencyKey, {status: 'ABANDONED'});
    return {status: 'ABANDONED'};
  },

  // ---- Remote config -----------------------------------------------------

  getKillSwitch: async (): Promise<KillSwitchConfig> => {
    await latency();
    const issuedAt = Date.now();
    return {
      states: {...killSwitch},
      issuedAt,
      expiresAt: issuedAt + KILL_SWITCH_TTL_MS,
    };
  },

  // ---- Demo / test controls ----------------------------------------------

  debug: {
    setKillSwitch: (miniAppId: string, value: KillSwitchState) => {
      killSwitch = {...killSwitch, [miniAppId]: value};
    },
    failNextConfirm: (mode: ConfirmFailureMode) => {
      nextFailure = mode;
    },
    getNextFailure: () => nextFailure,
    configure: (options: {latencyMs?: number}) => {
      if (options.latencyMs !== undefined) {
        latencyMs = options.latencyMs;
      }
    },
  },

  /** Restores demo data. Kill switch config survives, like a real backend. */
  reset: () => {
    state = createInitialBankState();
    drafts = new Map();
    attempts = new Map();
    nextFailure = null;
    notify();
  },
};
