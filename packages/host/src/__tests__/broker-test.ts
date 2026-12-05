import {
  BridgeError,
  catalog,
  createBridge,
  methodNames,
} from 'super-app-showcase-sdk';
import type {Capability, MethodName} from 'super-app-showcase-sdk';
import {createInvoke} from '../bridge/broker';
import type {BrokerDeps, Handlers} from '../bridge/broker';
import {createHandle} from '../bridge/handle';
import type {KillSwitchState} from '../mock-backend';
import {registry} from '../miniapps/registry';
import {flush} from '../testing/flush';

const summary = {
  fullName: 'A',
  email: 'a@b.c',
  phone: '1',
  accountNumber: '1',
  bankName: 'B',
  balance: 100,
};

const setup = ({
  capabilities = ['account:read', 'transfer:write'] as Capability[],
  killSwitch = 'ENABLED' as KillSwitchState,
  generation = 1,
  configFresh = true,
} = {}) => {
  let currentGeneration = generation;
  let currentKillSwitch = killSwitch;
  const handlers = {
    'account.getSummary': jest.fn(async () => summary),
    'contacts.list': jest.fn(async () => []),
    'transfer.createDraft': jest.fn(async () => ({draftId: 'd1'})),
    'transfer.requestReview': jest.fn(
      () => new Promise(() => {}), // never settles: owned by the coordinator
    ),
    'navigation.goHome': jest.fn(async () => undefined),
    'session.signOut': jest.fn(async () => undefined),
  } as unknown as Handlers & Record<MethodName, jest.Mock>;
  const deps: BrokerDeps = {
    getCapabilities: () => capabilities,
    getSessionGeneration: () => currentGeneration,
    getKillSwitch: () => currentKillSwitch,
    isConfigFresh: () => configFresh,
    handlers,
  };
  const handle = createHandle('transfer', 1);
  const invoke = createInvoke(handle, deps);
  return {
    handle,
    invoke,
    bridge: createBridge(invoke),
    handlers,
    signOut: () => {
      currentGeneration += 1;
    },
    setKillSwitch: (state: KillSwitchState) => {
      currentKillSwitch = state;
    },
  };
};

const code = (promise: Promise<unknown>) =>
  promise.then(
    () => 'resolved',
    (e: BridgeError) => e.code,
  );

describe('catalog', () => {
  it('has no confirm method — confirmation belongs to the host', () => {
    expect(methodNames.some(m => /(^|\.)confirm/i.test(m))).toBe(false);
  });

  it('exposes every catalog method on the bridge facade, and nothing else', () => {
    const bridge = createBridge(async () => undefined as never);
    const facade = Object.entries(bridge).flatMap(([ns, methods]) =>
      Object.keys(methods).map(name => `${ns}.${name}`),
    );
    expect(facade.sort()).toEqual([...methodNames].sort());
  });

  it('only grants capabilities that exist in the catalog', () => {
    const known = new Set(Object.values(catalog).map(spec => spec.capability));
    Object.values(registry).forEach(def =>
      def.capabilities.forEach(cap => expect(known.has(cap)).toBe(true)),
    );
  });
});

describe('broker', () => {
  it('runs a call that passes every check', async () => {
    const {bridge} = setup();
    await expect(bridge.account.getSummary()).resolves.toEqual(summary);
  });

  it('denies a method outside the granted capabilities', async () => {
    const {bridge, handlers} = setup({capabilities: ['account:read']});
    expect(await code(bridge.session.signOut())).toBe('CAPABILITY_DENIED');
    expect(handlers['session.signOut']).not.toHaveBeenCalled();
  });

  it('denies a method name that is not in the catalog', async () => {
    const {invoke} = setup();
    expect(
      await code(invoke('transfer.confirm' as MethodName, undefined as never)),
    ).toBe('CAPABILITY_DENIED');
  });

  it('rejects calls from an older session generation', async () => {
    const {bridge, signOut, handlers} = setup();
    signOut();
    expect(await code(bridge.account.getSummary())).toBe('SESSION_EXPIRED');
    expect(handlers['account.getSummary']).not.toHaveBeenCalled();
  });

  it('rejects every call when the mini app is REVOKED', async () => {
    const {bridge, setKillSwitch} = setup();
    setKillSwitch('REVOKED');
    expect(await code(bridge.account.getSummary())).toBe('MINIAPP_DISABLED');
  });

  it('keeps serving an open mini app during DISABLED_NEW_LAUNCH', async () => {
    const {bridge} = setup({killSwitch: 'DISABLED_NEW_LAUNCH'});
    await expect(bridge.account.getSummary()).resolves.toEqual(summary);
  });

  it('blocks writes, not reads, without a fresh kill switch config', async () => {
    const {bridge} = setup({configFresh: false});
    await expect(bridge.account.getSummary()).resolves.toEqual(summary);
    expect(
      await code(bridge.transfer.createDraft({toAccount: '1', amount: 1})),
    ).toBe('UNAVAILABLE');
  });

  it('rejects input with unknown fields or invalid amounts', async () => {
    const {bridge, handlers} = setup();
    expect(
      await code(
        bridge.transfer.createDraft({
          toAccount: '1',
          amount: 1,
          fee: 0,
        } as never),
      ),
    ).toBe('INVALID_INPUT');
    expect(
      await code(bridge.transfer.createDraft({toAccount: '1', amount: 1.5})),
    ).toBe('INVALID_INPUT');
    expect(handlers['transfer.createDraft']).not.toHaveBeenCalled();
  });

  it('maps backend errors to catalog codes and hides technical ones', async () => {
    const {bridge, handlers} = setup();
    handlers['transfer.createDraft'].mockRejectedValueOnce({
      code: 'INSUFFICIENT_BALANCE',
    });
    expect(
      await code(bridge.transfer.createDraft({toAccount: '1', amount: 1})),
    ).toBe('INSUFFICIENT_BALANCE');

    handlers['account.getSummary'].mockRejectedValueOnce(
      new TypeError('x is undefined'),
    );
    expect(await code(bridge.account.getSummary())).toBe('UNAVAILABLE');
  });

  it('rejects pending calls when the handle is revoked', async () => {
    const {bridge, handle} = setup();
    const pending = code(bridge.transfer.requestReview({draftId: 'd1'}));
    await flush();

    handle.revoke('MINIAPP_DISABLED');

    expect(await pending).toBe('MINIAPP_DISABLED');
    expect(await code(bridge.account.getSummary())).toBe('SESSION_EXPIRED');
  });

  it('uses the capabilities from the host registry', async () => {
    const handle = createHandle('profile', 1);
    const invoke = createInvoke(handle, {
      getCapabilities: () => registry.profile.capabilities,
      getSessionGeneration: () => 1,
      getKillSwitch: () => 'ENABLED',
      isConfigFresh: () => true,
      handlers: setup().handlers,
    });
    expect(
      await code(
        createBridge(invoke).transfer.createDraft({toAccount: '1', amount: 1}),
      ),
    ).toBe('CAPABILITY_DENIED');
  });
});
