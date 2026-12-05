import {BridgeError} from 'super-app-showcase-sdk';
import type {BridgeErrorCode} from 'super-app-showcase-sdk';

let handleSequence = 0;

/**
 * Immutable identity of one mounted mini app. The broker reads the caller's
 * identity from here — never from a global "current mini app" variable.
 */
export interface Handle {
  readonly id: string;
  readonly miniAppId: string;
  readonly sessionGeneration: number;
  isActive: () => boolean;
  /** Invalidates the handle and rejects every pending call with `code`. */
  revoke: (code: BridgeErrorCode) => void;
  /** Settles like `promise`, unless the handle is revoked first. */
  track: <T>(promise: Promise<T>) => Promise<T>;
}

export const createHandle = (
  miniAppId: string,
  sessionGeneration: number,
): Handle => {
  let revokedWith: BridgeErrorCode | null = null;
  const pending = new Set<(code: BridgeErrorCode) => void>();

  return {
    id: `handle-${++handleSequence}`,
    miniAppId,
    sessionGeneration,
    isActive: () => revokedWith === null,
    revoke: code => {
      if (revokedWith) {
        return;
      }
      revokedWith = code;
      pending.forEach(reject => reject(code));
      pending.clear();
    },
    track: promise =>
      new Promise((resolve, reject) => {
        if (revokedWith) {
          reject(new BridgeError(revokedWith));
          return;
        }
        const onRevoke = (code: BridgeErrorCode) =>
          reject(new BridgeError(code));
        pending.add(onRevoke);
        promise.then(
          value => {
            // Already rejected by revoke() — drop the late result.
            if (pending.delete(onRevoke)) {
              resolve(value);
            }
          },
          error => {
            if (pending.delete(onRevoke)) {
              reject(error);
            }
          },
        );
      }),
  };
};
