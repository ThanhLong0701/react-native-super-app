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

export type SignInResult = {ok: true} | {ok: false; error: string};

export interface AuthContextValue {
  signIn: (username: string, password: string) => Promise<SignInResult>;
  signOut: () => Promise<void>;
}
