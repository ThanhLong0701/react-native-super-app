import React from 'react';
import {createBridge} from './createBridge';
import type {Bridge, Invoke} from './createBridge';
import {BridgeError, isBridgeError} from './errors';
import type {BridgeErrorCode} from './errors';
import type {MethodInput, MethodName, MethodOutput} from './catalog';

/**
 * What the host hands a mounted mini app. `invoke` is already bound to that
 * mini app's handle; `subscribe` notifies when host data changed (e.g. after a
 * transfer) so queries can refetch. Lives in the SDK singleton so the host and
 * every mini app share the same context object.
 */
export interface BridgeContextValue {
  invoke: Invoke;
  subscribe: (listener: () => void) => () => void;
}

const BridgeContext = React.createContext<BridgeContextValue | null>(null);

export const BridgeProvider = ({
  value,
  children,
}: {
  value: BridgeContextValue;
  children: React.ReactNode;
}) => <BridgeContext.Provider value={value}>{children}</BridgeContext.Provider>;

const useBridgeContext = (): BridgeContextValue => {
  const ctx = React.useContext(BridgeContext);
  if (!ctx) {
    throw new Error(
      'useBridge must be used inside a BridgeProvider (provided by the host, or createMockBridge when standalone)',
    );
  }
  return ctx;
};

export const useBridge = (): Bridge => {
  const {invoke} = useBridgeContext();
  return React.useMemo(() => createBridge(invoke), [invoke]);
};

export type BridgeQueryState<T> =
  | {status: 'loading'; data?: T}
  | {status: 'success'; data: T}
  | {status: 'error'; error: BridgeErrorCode; data?: T};

/**
 * Reads a method through the bridge and refetches whenever the host signals
 * that data changed. Only for methods without input.
 */
export function useBridgeQuery<
  M extends {
    [K in MethodName]: MethodInput<K> extends undefined ? K : never;
  }[MethodName],
>(method: M): BridgeQueryState<MethodOutput<M>> {
  const {invoke, subscribe} = useBridgeContext();
  const [state, setState] = React.useState<BridgeQueryState<MethodOutput<M>>>({
    status: 'loading',
  });

  React.useEffect(() => {
    let active = true;
    const load = () => {
      invoke(method, undefined as MethodInput<M>).then(
        data => active && setState({status: 'success', data}),
        (error: unknown) =>
          active &&
          setState(prev => ({
            status: 'error',
            error: isBridgeError(error) ? error.code : 'UNAVAILABLE',
            data: prev.data,
          })),
      );
    };
    load();
    const unsubscribe = subscribe(load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [invoke, subscribe, method]);

  return state;
}

export {BridgeError};
