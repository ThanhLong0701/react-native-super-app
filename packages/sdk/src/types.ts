export interface BankUser {
  fullName: string;
  email: string;
  phone: string;
  accountNumber: string;
  bankName: string;
}

export interface Contact {
  id: string;
  name: string;
  accountNumber: string;
  bankName: string;
}

export type TransactionDirection = 'in' | 'out';

export interface Transaction {
  id: string;
  direction: TransactionDirection;
  amount: number;
  counterpartyName: string;
  counterpartyAccount: string;
  note: string;
  createdAt: number;
}

export interface BankState {
  user: BankUser;
  balance: number;
  transactions: Transaction[];
  contacts: Contact[];
}

export interface TransferInput {
  toAccount: string;
  toName: string;
  amount: number;
  note?: string;
}

export type TransferResult =
  {ok: true; transaction: Transaction} | {ok: false; error: string};

export type SignInResult = {ok: true} | {ok: false; error: string};

export interface AuthContextValue {
  signIn: (username: string, password: string) => Promise<SignInResult>;
  signOut: () => Promise<void>;
}
