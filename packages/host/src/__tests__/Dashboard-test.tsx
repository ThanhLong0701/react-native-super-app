import React from 'react';
import {Alert} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {formatVND} from 'super-app-showcase-sdk';
import DashboardScreen from '../screens/DashboardScreen';
import {DEMO_OTP, mockBackend} from '../mock-backend';

const renderDashboard = () => {
  const navigate = jest.fn();
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      // Only `navigation.navigate` is used by the screen.
      <DashboardScreen
        navigation={{navigate} as any}
        route={{key: 'Dashboard', name: 'Dashboard'} as any}
      />,
    );
  });
  return {tree, navigate};
};

const balanceText = (tree: renderer.ReactTestRenderer) =>
  tree.root.findByProps({testID: 'dashboard-balance'}).props.children;

const press = async (tree: renderer.ReactTestRenderer, testID: string) => {
  await act(async () => {
    await tree.root.findByProps({testID}).props.onPress();
  });
};

beforeEach(() => {
  act(() => mockBackend.reset());
  mockBackend.debug.setKillSwitch('transfer', 'ENABLED');
});

describe('DashboardScreen', () => {
  it('opens the Transfer and Profile mini apps through the launcher', async () => {
    const {tree, navigate} = renderDashboard();

    await press(tree, 'dashboard-transfer-button');
    expect(navigate).toHaveBeenLastCalledWith('Transfer');

    await press(tree, 'dashboard-profile-button');
    expect(navigate).toHaveBeenLastCalledWith('Profile');
  });

  it('does not open a mini app that the kill switch disabled', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockBackend.debug.setKillSwitch('transfer', 'DISABLED_NEW_LAUNCH');
    const {tree, navigate} = renderDashboard();

    await press(tree, 'dashboard-transfer-button');

    expect(navigate).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith(
      'Chuyển tiền',
      expect.stringContaining('bảo trì'),
    );
    alert.mockRestore();
  });

  it('re-renders the balance after a transfer is confirmed', async () => {
    const {tree} = renderDashboard();
    const initial = mockBackend.getState().balance;
    expect(balanceText(tree)).toBe(formatVND(initial));

    await act(async () => {
      const {draftId} = await mockBackend.createDraft({
        toAccount: '123',
        toName: 'X',
        amount: 1_000_000,
      });
      await mockBackend.confirm({
        draftId,
        version: 1,
        idempotencyKey: 'k1',
        otp: DEMO_OTP,
      });
    });
    expect(balanceText(tree)).toBe(formatVND(initial - 1_000_000));
  });
});
