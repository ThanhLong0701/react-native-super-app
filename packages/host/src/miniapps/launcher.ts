import {Alert} from 'react-native';
import {killSwitch} from './killSwitch';
import {registry} from './registry';
import type {MiniAppDefinition, MiniAppId} from './registry';

export const unavailableMessage = (state: string) =>
  state === 'DISABLED_NEW_LAUNCH'
    ? 'Tính năng đang bảo trì, vui lòng quay lại sau.'
    : 'Tính năng tạm ngưng hoạt động.';

/**
 * The single gate for opening a mini app (taps today; deep links, push and QR
 * must come through here too). Refreshes the kill switch, then navigates.
 * Session is already guaranteed: this is only reachable when signed in.
 */
export const openMiniApp = async (
  id: MiniAppId,
  navigate: (route: MiniAppDefinition['route']) => void,
): Promise<boolean> => {
  const definition: MiniAppDefinition | undefined = registry[id];
  if (!definition) {
    return false;
  }
  await killSwitch.refresh();
  const state = killSwitch.stateFor(id);
  if (state !== 'ENABLED') {
    Alert.alert(definition.title, unavailableMessage(state));
    return false;
  }
  navigate(definition.route);
  return true;
};
