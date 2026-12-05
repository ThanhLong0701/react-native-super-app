import React from 'react';
import {Alert, StyleSheet, Text, View} from 'react-native';
import {BridgeProvider, useAuth} from 'super-app-showcase-sdk';
import type {BridgeContextValue} from 'super-app-showcase-sdk';
import ErrorBoundary from '../components/ErrorBoundary';
import Placeholder from '../components/Placeholder';
import {createInvoke} from '../bridge/broker';
import {createHandle} from '../bridge/handle';
import {createHandlers} from '../bridge/handlers';
import {mockBackend} from '../mock-backend';
import {goHome} from '../navigation/navigationRef';
import {session} from '../session';
import {colors} from '../theme';
import {killSwitch} from './killSwitch';
import {unavailableMessage} from './launcher';
import {getCapabilities, registry} from './registry';
import type {MiniAppId} from './registry';

const KILL_SWITCH_POLL_MS = 5000;

const lazyApps = new Map<
  MiniAppId,
  React.LazyExoticComponent<React.ComponentType>
>();
const getLazyApp = (id: MiniAppId) => {
  let app = lazyApps.get(id);
  if (!app) {
    app = React.lazy(registry[id].load);
    lazyApps.set(id, app);
  }
  return app;
};

const Unavailable = ({title, message}: {title: string; message: string}) => (
  <View style={styles.center}>
    <Text style={styles.title}>{title}</Text>
    <Text style={styles.message}>{message}</Text>
  </View>
);

/**
 * Mounts one mini app: creates its handle, binds the broker to it, and keeps
 * watching the kill switch. Unmounting (back, sign-out, REVOKED) revokes the
 * handle, which rejects the mini app's pending calls — but not transactions
 * already owned by the coordinator.
 */
const MiniAppHost = ({id}: {id: MiniAppId}) => {
  const definition = registry[id];
  const {signOut} = useAuth();

  // Checked again at mount — a deep link could bypass the launcher.
  const [launchState] = React.useState(() => killSwitch.stateFor(id));
  const liveState = React.useSyncExternalStore(killSwitch.subscribe, () =>
    killSwitch.stateFor(id),
  );
  const [handle] = React.useState(() =>
    createHandle(id, session.getGeneration()),
  );

  React.useEffect(() => () => handle.revoke('SESSION_EXPIRED'), [handle]);

  React.useEffect(() => {
    killSwitch.refresh();
    const timer = setInterval(killSwitch.refresh, KILL_SWITCH_POLL_MS);
    return () => clearInterval(timer);
  }, []);

  React.useEffect(() => {
    if (liveState === 'REVOKED' && launchState !== 'REVOKED') {
      handle.revoke('MINIAPP_DISABLED');
      Alert.alert(definition.title, unavailableMessage('REVOKED'));
      goHome();
    }
  }, [liveState, launchState, handle, definition.title]);

  const bridge = React.useMemo<BridgeContextValue>(
    () => ({
      invoke: createInvoke(handle, {
        getCapabilities,
        getSessionGeneration: session.getGeneration,
        getKillSwitch: killSwitch.stateFor,
        isConfigFresh: killSwitch.isFresh,
        handlers: createHandlers({signOut}),
      }),
      subscribe: mockBackend.subscribe,
    }),
    [handle, signOut],
  );

  if (launchState !== 'ENABLED' || liveState === 'REVOKED') {
    return (
      <Unavailable
        title={definition.title}
        message={unavailableMessage(
          liveState === 'REVOKED' ? liveState : launchState,
        )}
      />
    );
  }

  const App = getLazyApp(id);
  return (
    <ErrorBoundary name={definition.title}>
      <React.Suspense
        fallback={<Placeholder label={`Đang tải ${definition.title}...`} />}>
        <BridgeProvider value={bridge}>
          <App />
        </BridgeProvider>
      </React.Suspense>
    </ErrorBoundary>
  );
};

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
    backgroundColor: colors.background,
  },
  title: {color: colors.onBackground, fontSize: 20, fontWeight: '600'},
  message: {color: colors.secondary, fontSize: 15, textAlign: 'center'},
});

export default MiniAppHost;
