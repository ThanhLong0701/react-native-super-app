import type React from 'react';
import type {Capability} from 'super-app-showcase-sdk';

export interface MiniAppDefinition {
  title: string;
  route: 'Transfer' | 'Profile';
  /** Granted by the host — a mini app cannot grant itself anything. Keep minimal. */
  capabilities: readonly Capability[];
  load: () => Promise<{default: React.ComponentType}>;
}

// Intentional for demo purposes — makes the remote loading state visible.
// Remove for production.
const randomDelay = () =>
  new Promise(resolve => setTimeout(resolve, 250 + Math.random() * 100));

export const registry = {
  transfer: {
    title: 'Chuyển tiền',
    route: 'Transfer',
    capabilities: [
      'account:read',
      'contacts:read',
      'transfer:write',
      'navigation',
    ],
    load: () => randomDelay().then(() => import('transfer/App')),
  },
  profile: {
    title: 'Hồ sơ',
    route: 'Profile',
    capabilities: ['account:read', 'session:signout', 'navigation'],
    load: () => randomDelay().then(() => import('profile/App')),
  },
} satisfies Record<string, MiniAppDefinition>;

export type MiniAppId = keyof typeof registry;

export const getCapabilities = (
  miniAppId: string,
): readonly Capability[] | undefined =>
  (registry as Record<string, MiniAppDefinition>)[miniAppId]?.capabilities;
