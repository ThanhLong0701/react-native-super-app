import type {Contact} from '../types';
import type {
  AccountSummary,
  MethodInput,
  MethodName,
  MethodOutput,
  TransferOutcome,
} from './catalog';
import type {BridgeContextValue} from './BridgeProvider';
import {BridgeError} from './errors';

export interface MockBridgeFixtures {
  account: AccountSummary;
  contacts: Contact[];
  /** Outcome every `transfer.requestReview` resolves with. */
  reviewOutcome?: (
    draft: MethodInput<'transfer.createDraft'>,
  ) => TransferOutcome;
}

export const defaultFixtures: MockBridgeFixtures = {
  account: {
    fullName: 'Nguyễn Văn An',
    email: 'an.nguyen@demobank.vn',
    phone: '0901 234 567',
    accountNumber: '1903 4567 8901',
    bankName: 'Demo Bank',
    balance: 25_750_000,
  },
  contacts: [
    {
      id: 'c1',
      name: 'Trần Thị Bình',
      accountNumber: '0071 0012 3456',
      bankName: 'Vietcombank',
    },
  ],
};

/**
 * In-memory bridge for running a mini app standalone or in tests — the mini
 * app talks to the same contract as in the host, without the host.
 */
export const createMockBridge = (
  fixtures: Partial<MockBridgeFixtures> = {},
): BridgeContextValue & {calls: {method: MethodName; input: unknown}[]} => {
  const data: MockBridgeFixtures = {...defaultFixtures, ...fixtures};
  const drafts = new Map<string, MethodInput<'transfer.createDraft'>>();
  const listeners = new Set<() => void>();
  const calls: {method: MethodName; input: unknown}[] = [];

  const handlers: {
    [M in MethodName]: (input: MethodInput<M>) => MethodOutput<M>;
  } = {
    'account.getSummary': () => data.account,
    'contacts.list': () => data.contacts,
    'transfer.createDraft': input => {
      if (input.amount > data.account.balance) {
        throw new BridgeError('INSUFFICIENT_BALANCE');
      }
      const draftId = `mock-draft-${drafts.size + 1}`;
      drafts.set(draftId, input);
      return {draftId};
    },
    'transfer.requestReview': ({draftId}) => {
      const draft = drafts.get(draftId);
      if (!draft) {
        throw new BridgeError('DRAFT_EXPIRED');
      }
      if (data.reviewOutcome) {
        return data.reviewOutcome(draft);
      }
      return {
        status: 'COMPLETED',
        transactionRef: `MOCK-${draftId}`,
        amount: draft.amount,
        counterpartyName: draft.toName || draft.toAccount,
        counterpartyAccount: draft.toAccount,
        note: draft.note || '',
        completedAt: Date.now(),
      };
    },
    'navigation.goHome': () => undefined,
    'session.signOut': () => undefined,
  };

  return {
    calls,
    invoke: async (method, input) => {
      calls.push({method, input});
      return handlers[method](input as never) as never;
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};
