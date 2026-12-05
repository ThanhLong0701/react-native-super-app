import {mockBackend} from '../mock-backend';
import type {KillSwitchConfig, KillSwitchState} from '../mock-backend';

/**
 * Host-side cache of the kill switch config. Refreshed before opening a mini
 * app and periodically while one is open. Until a fresh config is held, the
 * broker blocks write calls (reads still work).
 *
 * Production note: the real config must be signed and carry a monotonically
 * increasing version; the mock skips both.
 */
let config: KillSwitchConfig | null = null;
let refreshing: Promise<void> | null = null;
const listeners = new Set<() => void>();

export const killSwitch = {
  refresh: (): Promise<void> => {
    if (!refreshing) {
      refreshing = mockBackend
        .getKillSwitch()
        .then(next => {
          config = next;
          listeners.forEach(listener => listener());
        })
        .catch(() => {
          // Keep the previous config; isFresh() turns false once it expires.
        })
        .finally(() => {
          refreshing = null;
        });
    }
    return refreshing;
  },

  stateFor: (miniAppId: string): KillSwitchState =>
    config?.states[miniAppId] ?? 'ENABLED',

  isFresh: () => config !== null && config.expiresAt > Date.now(),

  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
