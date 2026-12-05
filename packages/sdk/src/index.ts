export {getSharedDependencies} from './sharedDeps';
export {AuthContext, useAuth} from './auth/AuthContext';

// Bridge — the only way a mini app asks the host for data or actions.
export {catalog, methodNames} from './bridge/catalog';
export {createBridge} from './bridge/createBridge';
export {
  BridgeProvider,
  useBridge,
  useBridgeQuery,
} from './bridge/BridgeProvider';
export {BridgeError, isBridgeError} from './bridge/errors';
export {createMockBridge, defaultFixtures} from './bridge/testing';

export {
  formatVND,
  formatAmountInput,
  parseAmountInput,
  formatDateTime,
} from './utils/format';
export {colors} from './theme';

export type {
  AccountSummary,
  Capability,
  MethodInput,
  MethodKind,
  MethodName,
  MethodOutput,
  MethodSpec,
  TransferDraftInput,
  TransferFailureCode,
  TransferOutcome,
} from './bridge/catalog';
export type {Bridge, Invoke} from './bridge/createBridge';
export type {
  BridgeContextValue,
  BridgeQueryState,
} from './bridge/BridgeProvider';
export type {BridgeErrorCode} from './bridge/errors';
export type {MockBridgeFixtures} from './bridge/testing';
export type {
  BankUser,
  Contact,
  Transaction,
  TransactionDirection,
  SignInResult,
  AuthContextValue,
} from './types';
