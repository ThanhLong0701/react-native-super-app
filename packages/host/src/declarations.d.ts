declare module 'transfer/App' {
  import type React from 'react';
  const App: React.ComponentType;
  export default App;
}

declare module 'profile/App' {
  import type React from 'react';
  const App: React.ComponentType;
  export default App;
}

declare module 'auth/AuthProvider' {
  import type React from 'react';
  type AuthState = {isLoading: boolean; isSignout: boolean};
  const AuthProvider: React.ComponentType<{
    children: (state: AuthState) => React.ReactNode;
  }>;
  export default AuthProvider;
}

declare module 'auth/SignInScreen' {
  import type React from 'react';
  const SignInScreen: React.ComponentType;
  export default SignInScreen;
}
