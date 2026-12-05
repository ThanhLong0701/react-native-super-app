import React, {useEffect} from 'react';
import RNBootSplash from 'react-native-bootsplash';
import {NavigationContainer} from '@react-navigation/native';
import {Provider as PaperProvider} from 'react-native-paper';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import MainNavigator from './navigation/MainNavigator';
import {navigationRef} from './navigation/navigationRef';
import SplashScreen from './components/SplashScreen';
import ErrorBoundary from './components/ErrorBoundary';
import {mockBackend} from './mock-backend';
import {session} from './session';
import {coordinator} from './transactions';
import {theme} from './theme';

const AuthProvider = React.lazy(() => import('auth/AuthProvider'));
const SignInScreen = React.lazy(() => import('auth/SignInScreen'));

const SignInWrapper = () => {
  useEffect(() => {
    RNBootSplash.hide({fade: true});
  }, []);
  return (
    <React.Suspense fallback={<SplashScreen />}>
      <SignInScreen />
    </React.Suspense>
  );
};

/**
 * Host reaction to sign-out: bump the session generation (old handles stop
 * working), cancel unsubmitted transactions and drop demo data.
 */
const SessionWatcher = ({isSignout}: {isSignout: boolean}) => {
  const wasSignedOut = React.useRef(isSignout);
  useEffect(() => {
    if (isSignout && !wasSignedOut.current) {
      session.bump();
      coordinator.reset();
      mockBackend.reset();
    }
    wasSignedOut.current = isSignout;
  }, [isSignout]);
  return null;
};

const App = () => {
  return (
    <GestureHandlerRootView style={{flex: 1}}>
      <PaperProvider theme={theme}>
        <ErrorBoundary name="AuthProvider">
          <React.Suspense fallback={<SplashScreen />}>
            <AuthProvider>
              {(authData: {isSignout: boolean; isLoading: boolean}) => {
                if (authData.isLoading) {
                  return <SplashScreen />;
                }

                return (
                  <>
                    <SessionWatcher isSignout={authData.isSignout} />
                    {authData.isSignout ? (
                      <SignInWrapper />
                    ) : (
                      <NavigationContainer
                        ref={navigationRef}
                        onReady={() => RNBootSplash.hide({fade: true})}>
                        <MainNavigator />
                      </NavigationContainer>
                    )}
                  </>
                );
              }}
            </AuthProvider>
          </React.Suspense>
        </ErrorBoundary>
      </PaperProvider>
    </GestureHandlerRootView>
  );
};

export default App;
