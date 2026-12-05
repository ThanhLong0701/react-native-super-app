/**
 * Error codes a mini app can receive from the bridge. Mini apps map these to
 * their own display strings — technical details never cross the bridge.
 */
export type BridgeErrorCode =
  | 'CAPABILITY_DENIED'
  | 'MINIAPP_DISABLED'
  | 'SESSION_EXPIRED'
  | 'INVALID_INPUT'
  | 'INSUFFICIENT_BALANCE'
  | 'DRAFT_EXPIRED'
  | 'BUSY'
  | 'UNAVAILABLE';

export class BridgeError extends Error {
  readonly code: BridgeErrorCode;

  constructor(code: BridgeErrorCode) {
    super(code);
    this.name = 'BridgeError';
    this.code = code;
  }
}

// Duck-typed rather than `instanceof` so the check holds even if a mini app
// ever ends up with its own copy of this module.
export const isBridgeError = (error: unknown): error is BridgeError =>
  typeof error === 'object' &&
  error !== null &&
  (error as {name?: unknown}).name === 'BridgeError' &&
  typeof (error as {code?: unknown}).code === 'string';
