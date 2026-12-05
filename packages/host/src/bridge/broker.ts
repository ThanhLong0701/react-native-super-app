import {BridgeError, catalog, isBridgeError} from 'super-app-showcase-sdk';
import type {
  BridgeErrorCode,
  Capability,
  Invoke,
  MethodInput,
  MethodName,
  MethodOutput,
} from 'super-app-showcase-sdk';
import type {KillSwitchState} from '../mock-backend';
import type {Handle} from './handle';
import {validators} from './validate';

/** Who is calling — captured from the handle when the call arrives. */
export interface CallContext {
  readonly miniAppId: string;
  readonly handleId: string;
}

export type Handlers = {
  readonly [M in MethodName]: (
    input: MethodInput<M>,
    ctx: CallContext,
  ) => Promise<MethodOutput<M>>;
};

export interface BrokerDeps {
  getCapabilities: (miniAppId: string) => readonly Capability[] | undefined;
  getSessionGeneration: () => number;
  getKillSwitch: (miniAppId: string) => KillSwitchState;
  /** False when the kill switch config is missing or expired → writes blocked. */
  isConfigFresh: () => boolean;
  handlers: Handlers;
}

const BACKEND_TO_BRIDGE: Record<string, BridgeErrorCode> = {
  INVALID_INPUT: 'INVALID_INPUT',
  INSUFFICIENT_BALANCE: 'INSUFFICIENT_BALANCE',
  DRAFT_EXPIRED: 'DRAFT_EXPIRED',
};

/** Technical errors never reach a mini app — only catalog error codes do. */
const toBridgeError = (error: unknown): BridgeError => {
  if (isBridgeError(error)) {
    return error;
  }
  const code = (error as {code?: unknown})?.code;
  return new BridgeError(
    (typeof code === 'string' && BACKEND_TO_BRIDGE[code]) || 'UNAVAILABLE',
  );
};

/**
 * The broker: the single entry point for calls from a mini app. Every call is
 * checked at execution time, in this order: method exists → handle active →
 * session generation → kill switch → capability → input schema. Only then is
 * the handler run.
 */
export const createInvoke =
  (handle: Handle, deps: BrokerDeps): Invoke =>
  async <M extends MethodName>(
    method: M,
    input: MethodInput<M>,
  ): Promise<MethodOutput<M>> => {
    const spec = Object.prototype.hasOwnProperty.call(catalog, method)
      ? catalog[method]
      : undefined;
    if (!spec) {
      throw new BridgeError('CAPABILITY_DENIED');
    }
    if (
      !handle.isActive() ||
      handle.sessionGeneration !== deps.getSessionGeneration()
    ) {
      throw new BridgeError('SESSION_EXPIRED');
    }
    if (deps.getKillSwitch(handle.miniAppId) === 'REVOKED') {
      throw new BridgeError('MINIAPP_DISABLED');
    }
    if (spec.kind === 'write' && !deps.isConfigFresh()) {
      throw new BridgeError('UNAVAILABLE');
    }
    if (!deps.getCapabilities(handle.miniAppId)?.includes(spec.capability)) {
      throw new BridgeError('CAPABILITY_DENIED');
    }
    if (!validators[method](input)) {
      throw new BridgeError('INVALID_INPUT');
    }

    const ctx: CallContext = {miniAppId: handle.miniAppId, handleId: handle.id};
    const handler = deps.handlers[method] as Handlers[M];
    try {
      return await handle.track(handler(input, ctx));
    } catch (error) {
      throw toBridgeError(error);
    }
  };
