import type {MethodInput, MethodName, MethodOutput} from './catalog';

/** One call into the host. The host binds it to the calling mini app's handle. */
export type Invoke = <M extends MethodName>(
  method: M,
  input: MethodInput<M>,
) => Promise<MethodOutput<M>>;

/**
 * Typed facade over `invoke`. Each property maps 1:1 to a catalog method;
 * a method that is not in the catalog does not exist on the bridge.
 */
export const createBridge = (invoke: Invoke) => ({
  account: {
    getSummary: () => invoke('account.getSummary', undefined),
  },
  contacts: {
    list: () => invoke('contacts.list', undefined),
  },
  transfer: {
    createDraft: (input: MethodInput<'transfer.createDraft'>) =>
      invoke('transfer.createDraft', input),
    requestReview: (input: MethodInput<'transfer.requestReview'>) =>
      invoke('transfer.requestReview', input),
  },
  navigation: {
    goHome: () => invoke('navigation.goHome', undefined),
  },
  session: {
    signOut: () => invoke('session.signOut', undefined),
  },
});

export type Bridge = ReturnType<typeof createBridge>;
