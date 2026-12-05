import {useSyncExternalStore} from 'react';
import {mockBackend} from '../mock-backend';
import type {BankState} from '../mock-backend';

/**
 * The host's view of account data for its own screens (Dashboard). Mini apps
 * never read this — they go through the bridge. Subscribing to the mock
 * backend stands in for a push channel / refetch on a real API.
 */
export function useAccount<T>(selector: (s: BankState) => T): T {
  return useSyncExternalStore(mockBackend.subscribe, () =>
    selector(mockBackend.getState()),
  );
}
