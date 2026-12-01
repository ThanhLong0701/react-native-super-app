import {useSyncExternalStore} from 'react';
import type {BankState, TransferInput, TransferResult} from '../types';
import {createInitialBankState} from './mockData';

type Listener = () => void;

let state: BankState = createInitialBankState();
const listeners = new Set<Listener>();

const setState = (next: BankState) => {
  state = next;
  listeners.forEach(listener => listener());
};

/**
 * In-memory banking store shared by host and every mini app.
 *
 * The SDK is a Module Federation singleton, so this module (and therefore
 * `state`) exists exactly once at runtime — a transfer made in the Transfer
 * mini app is immediately visible on the host Dashboard and in Profile.
 */
export const bankStore = {
  getState: (): BankState => state,

  subscribe: (listener: Listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  transfer: ({
    toAccount,
    toName,
    amount,
    note,
  }: TransferInput): TransferResult => {
    const account = toAccount.trim();
    if (!account) {
      return {ok: false, error: 'Vui lòng nhập số tài khoản người nhận'};
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return {ok: false, error: 'Số tiền không hợp lệ'};
    }
    if (amount > state.balance) {
      return {ok: false, error: 'Số dư không đủ'};
    }

    const transaction = {
      id: `tx-${Date.now()}`,
      direction: 'out' as const,
      amount,
      counterpartyName: toName.trim() || account,
      counterpartyAccount: account,
      note: note?.trim() || `${state.user.fullName} chuyển tiền`,
      createdAt: Date.now(),
    };

    setState({
      ...state,
      balance: state.balance - amount,
      transactions: [transaction, ...state.transactions],
    });

    return {ok: true, transaction};
  },

  reset: () => setState(createInitialBankState()),
};

export function useBankStore<T>(selector: (s: BankState) => T): T {
  return useSyncExternalStore(bankStore.subscribe, () =>
    selector(bankStore.getState()),
  );
}
