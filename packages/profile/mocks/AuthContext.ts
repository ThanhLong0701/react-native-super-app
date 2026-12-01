import {bankStore} from 'super-app-showcase-sdk';
import type {AuthContextValue} from 'super-app-showcase-sdk';

// Stand-in for the auth mini app's AuthProvider when running Profile alone.
export const mockAuthContext: AuthContextValue = {
  signIn: async () => ({ok: true}),
  signOut: async () => {
    bankStore.reset();
    console.log('[profile mock] signOut called');
  },
};
