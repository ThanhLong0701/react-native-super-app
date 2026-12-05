import {BridgeError} from 'super-app-showcase-sdk';
import type {TransferOutcome} from 'super-app-showcase-sdk';
import type {
  ConfirmRequest,
  ConfirmResult,
  DraftSnapshot,
  LookupResult,
} from '../mock-backend';

/**
 * Owns the lifecycle of a transfer once a mini app asks for review. The mini
 * app only receives the filtered outcome; if it unmounts, the workflow still
 * runs to a final state.
 *
 *   PREPARING → REVIEW → SUBMITTING → COMPLETED | FAILED
 *                  ↑          │
 *                  └ AUTH_FAILED (wrong OTP, new attempt)
 *                             └→ OUTCOME_UNKNOWN → lookup → COMPLETED | FAILED
 *   PREPARING / REVIEW → CANCELLED
 *
 * SUBMITTING is the point of no return: from there a cancel is ignored, and a
 * confirm is never resent automatically — an unknown result is looked up.
 */
export type WorkflowState =
  | 'PREPARING'
  | 'REVIEW'
  | 'SUBMITTING'
  | 'OUTCOME_UNKNOWN'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export interface Workflow {
  readonly id: string;
  /** The mini app that asked for review — shown on the review screen. */
  readonly origin: string;
  readonly draftId: string;
  readonly state: WorkflowState;
  readonly snapshot?: DraftSnapshot;
  readonly error?: string;
  readonly authFailures: number;
  /** True once the mini app's promise has been resolved. */
  readonly settled: boolean;
}

export interface CoordinatorBackend {
  getDraft: (draftId: string) => Promise<DraftSnapshot>;
  confirm: (request: ConfirmRequest) => Promise<ConfirmResult>;
  lookup: (idempotencyKey: string) => Promise<LookupResult>;
}

export interface CoordinatorDeps {
  backend: CoordinatorBackend;
  openReview: () => void;
  newKey: () => string;
  maxAuthFailures?: number;
}

const CANCELLABLE: WorkflowState[] = ['PREPARING', 'REVIEW'];

export const createCoordinator = ({
  backend,
  openReview,
  newKey,
  maxAuthFailures = 3,
}: CoordinatorDeps) => {
  let current: Workflow | null = null;
  let resolveOutcome: ((outcome: TransferOutcome) => void) | null = null;
  let sequence = 0;
  const listeners = new Set<() => void>();

  const update = (id: string, patch: Partial<Workflow>) => {
    if (!current || current.id !== id) {
      return;
    }
    current = {...current, ...patch};
    listeners.forEach(listener => listener());
  };

  const settle = (
    id: string,
    state: WorkflowState,
    outcome: TransferOutcome,
  ) => {
    if (!current || current.id !== id || current.settled) {
      return;
    }
    update(id, {state, settled: true});
    resolveOutcome?.(outcome);
    resolveOutcome = null;
  };

  const applyResult = (wf: Workflow, result: LookupResult) => {
    switch (result.status) {
      case 'COMPLETED':
        settle(wf.id, 'COMPLETED', {
          status: 'COMPLETED',
          transactionRef: result.transaction.id,
          amount: result.transaction.amount,
          counterpartyName: result.transaction.counterpartyName,
          counterpartyAccount: result.transaction.counterpartyAccount,
          note: result.transaction.note,
          completedAt: result.transaction.createdAt,
        });
        return;
      case 'AUTH_FAILED': {
        const authFailures = wf.authFailures + 1;
        if (authFailures >= maxAuthFailures) {
          update(wf.id, {authFailures});
          settle(wf.id, 'FAILED', {
            status: 'FAILED',
            failureCode: 'AUTH_FAILED',
          });
        } else {
          update(wf.id, {
            state: 'REVIEW',
            authFailures,
            error: `Mã OTP không đúng (còn ${maxAuthFailures - authFailures} lần)`,
          });
        }
        return;
      }
      case 'FAILED':
        settle(wf.id, 'FAILED', {status: 'FAILED', failureCode: result.code});
        return;
      case 'ABANDONED':
        // The backend never received the attempt and has now locked it.
        settle(wf.id, 'FAILED', {status: 'FAILED', failureCode: 'UNKNOWN'});
        return;
    }
  };

  return {
    getCurrent: () => current,

    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** Called by the broker for `transfer.requestReview`. */
    start: (draftId: string, origin: string): Promise<TransferOutcome> => {
      if (current && !current.settled) {
        return Promise.reject(new BridgeError('BUSY'));
      }
      const id = `wf-${++sequence}`;
      current = {
        id,
        origin,
        draftId,
        state: 'PREPARING',
        authFailures: 0,
        settled: false,
      };
      const outcome = new Promise<TransferOutcome>(resolve => {
        resolveOutcome = resolve;
      });
      listeners.forEach(listener => listener());
      openReview();

      backend.getDraft(draftId).then(
        snapshot => {
          if (current?.id === id && current.state === 'PREPARING') {
            update(id, {state: 'REVIEW', snapshot});
          }
        },
        () =>
          settle(id, 'FAILED', {
            status: 'FAILED',
            failureCode: 'DRAFT_EXPIRED',
          }),
      );
      return outcome;
    },

    /** Called by the review screen. Ignored unless in REVIEW (double tap safe). */
    submit: async (otp: string) => {
      const wf = current;
      if (!wf || wf.state !== 'REVIEW' || !wf.snapshot) {
        return;
      }
      // A new key per attempt: a retry after a wrong OTP is a new attempt.
      const idempotencyKey = newKey();
      update(wf.id, {state: 'SUBMITTING', error: undefined});

      let result: LookupResult;
      try {
        result = await backend.confirm({
          draftId: wf.draftId,
          version: wf.snapshot.version,
          idempotencyKey,
          otp,
        });
      } catch {
        // Timeout / network: never resend — look the attempt up instead.
        update(wf.id, {state: 'OUTCOME_UNKNOWN'});
        try {
          result = await backend.lookup(idempotencyKey);
        } catch {
          settle(wf.id, 'OUTCOME_UNKNOWN', {
            status: 'PENDING',
            amount: wf.snapshot.amount,
            counterpartyName: wf.snapshot.counterpartyName,
          });
          return;
        }
      }
      applyResult(current?.id === wf.id ? current : wf, result);
    },

    cancel: () => {
      if (current && !current.settled && CANCELLABLE.includes(current.state)) {
        settle(current.id, 'CANCELLED', {status: 'CANCELLED'});
      }
    },

    /** On sign-out: cancel what has not been submitted, forget the rest. */
    reset: () => {
      if (current && !current.settled && CANCELLABLE.includes(current.state)) {
        settle(current.id, 'CANCELLED', {status: 'CANCELLED'});
      }
      current = null;
      listeners.forEach(listener => listener());
    },
  };
};

export type Coordinator = ReturnType<typeof createCoordinator>;
