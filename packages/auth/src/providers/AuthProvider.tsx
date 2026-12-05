import React from 'react';
import {AuthContext} from 'super-app-showcase-sdk';
import type {AuthContextValue} from 'super-app-showcase-sdk';
import AuthService from '../services/AuthService';

// Demo credentials — no API is called.
export const DEMO_USERNAME = 'demo';
export const DEMO_PASSWORD = '123456';

enum ActionTypes {
  RESTORE_TOKEN = 'RESTORE_TOKEN',
  SIGN_IN = 'SIGN_IN',
  SIGN_OUT = 'SIGN_OUT',
}

type Action =
  | {type: ActionTypes.RESTORE_TOKEN; payload: boolean}
  | {type: ActionTypes.SIGN_IN}
  | {type: ActionTypes.SIGN_OUT};

type State = {
  isLoading: boolean;
  isSignout: boolean;
};

const reducer = (prevState: State, action: Action): State => {
  switch (action.type) {
    case ActionTypes.RESTORE_TOKEN:
      return {...prevState, isSignout: action.payload, isLoading: false};
    case ActionTypes.SIGN_IN:
      return {...prevState, isSignout: false};
    case ActionTypes.SIGN_OUT:
      return {...prevState, isSignout: true};
    default:
      return prevState;
  }
};

const AuthProvider = ({
  children,
}: {
  children: (data: State) => React.ReactNode;
}) => {
  const [state, dispatch] = React.useReducer(reducer, {
    isLoading: true,
    isSignout: false,
  });

  const authContext = React.useMemo<AuthContextValue>(
    () => ({
      signIn: async (username, password) => {
        if (
          username.trim().toLowerCase() !== DEMO_USERNAME ||
          password !== DEMO_PASSWORD
        ) {
          return {ok: false, error: 'Tên đăng nhập hoặc mật khẩu không đúng'};
        }
        try {
          await AuthService.shared.setCredentials(`demo-token-${Date.now()}`);
        } catch {
          return {ok: false, error: 'Không thể lưu phiên đăng nhập'};
        }
        dispatch({type: ActionTypes.SIGN_IN});
        return {ok: true};
      },
      signOut: async () => {
        try {
          await AuthService.shared.removeCredentials();
        } catch {}
        // The host reacts to isSignout: new session generation, cancelled
        // pending transactions, fresh demo data.
        dispatch({type: ActionTypes.SIGN_OUT});
      },
    }),
    [],
  );

  React.useEffect(() => {
    const restoreToken = async () => {
      let userToken;

      try {
        userToken = await AuthService.shared.getCredentials();
      } catch {
        // no stored credentials — fall through and treat as signed out
      }

      dispatch({type: ActionTypes.RESTORE_TOKEN, payload: !userToken});
    };

    restoreToken();
  }, []);

  return (
    <AuthContext.Provider value={authContext}>
      {children(state)}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
