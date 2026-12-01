import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {bankStore, formatVND} from 'super-app-showcase-sdk';
import DashboardScreen from '../screens/DashboardScreen';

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

beforeEach(() => {
  act(() => bankStore.reset());
});

describe('bankStore', () => {
  it('deducts the balance and prepends a transaction on transfer', () => {
    const before = bankStore.getState();
    const result = bankStore.transfer({
      toAccount: '0071 0012 3456',
      toName: 'Trần Thị Bình',
      amount: 500_000,
      note: 'Test',
    });

    expect(result.ok).toBe(true);
    const after = bankStore.getState();
    expect(after.balance).toBe(before.balance - 500_000);
    expect(after.transactions[0]).toMatchObject({
      direction: 'out',
      amount: 500_000,
      counterpartyName: 'Trần Thị Bình',
    });
  });

  it('rejects transfers above the balance or with invalid input', () => {
    const {balance} = bankStore.getState();
    expect(
      bankStore.transfer({toAccount: '123', toName: '', amount: balance + 1}),
    ).toEqual({ok: false, error: 'Số dư không đủ'});
    expect(
      bankStore.transfer({toAccount: '123', toName: '', amount: 0}).ok,
    ).toBe(false);
    expect(
      bankStore.transfer({toAccount: '  ', toName: '', amount: 1000}).ok,
    ).toBe(false);
    expect(bankStore.getState().balance).toBe(balance);
  });
});

describe('DashboardScreen', () => {
  it('navigates to the Transfer and Profile mini apps', () => {
    const {tree, navigate} = renderDashboard();

    act(() => {
      tree.root
        .findByProps({testID: 'dashboard-transfer-button'})
        .props.onPress();
    });
    expect(navigate).toHaveBeenLastCalledWith('Transfer');

    act(() => {
      tree.root
        .findByProps({testID: 'dashboard-profile-button'})
        .props.onPress();
    });
    expect(navigate).toHaveBeenLastCalledWith('Profile');
  });

  it('re-renders the balance when a transfer happens elsewhere', () => {
    const {tree} = renderDashboard();
    const initial = bankStore.getState().balance;
    expect(balanceText(tree)).toBe(formatVND(initial));

    act(() => {
      bankStore.transfer({toAccount: '123', toName: 'X', amount: 1_000_000});
    });
    expect(balanceText(tree)).toBe(formatVND(initial - 1_000_000));
  });
});
