import {mockBackend} from '../mock-backend';
import {goHome} from '../navigation/navigationRef';
import {coordinator} from '../transactions';
import type {Handlers} from './broker';

/**
 * What each catalog method does once the broker has let the call through.
 * Only the host talks to the backend; mini apps get filtered data back.
 */
export const createHandlers = ({
  signOut,
}: {
  signOut: () => Promise<void>;
}): Handlers => ({
  'account.getSummary': async () => {
    const {user, balance} = await mockBackend.fetchState();
    return {...user, balance};
  },
  'contacts.list': async () => (await mockBackend.fetchState()).contacts,
  'transfer.createDraft': input => mockBackend.createDraft(input),
  'transfer.requestReview': ({draftId}, ctx) =>
    coordinator.start(draftId, ctx.miniAppId),
  'navigation.goHome': async () => goHome(),
  'session.signOut': () => signOut(),
});
