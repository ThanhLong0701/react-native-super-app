import React from 'react';
import type {AuthContextValue} from '../types';

/**
 * Lives in the SDK (a Module Federation singleton) rather than in the auth
 * mini app so that every mini app reads the *same* context object that
 * auth's AuthProvider provides. A copy bundled into another mini app would be
 * a different context and `useAuth()` would silently return the defaults.
 */
export const AuthContext = React.createContext<AuthContextValue>({
  signIn: async () => ({ok: false, error: 'AuthProvider chưa được khởi tạo'}),
  signOut: async () => {},
});

export const useAuth = () => React.useContext(AuthContext);
