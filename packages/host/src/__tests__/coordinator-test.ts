import type {TransferOutcome} from 'super-app-showcase-sdk';
import {DEMO_OTP, mockBackend} from '../mock-backend';
import {createCoordinator} from '../transactions/coordinator';
import {flush} from '../testing/flush';

let keys = 0;

const setup = (backend = mockBackend) => {
  const openReview = jest.fn();
  const coordinator = createCoordinator({
    backend,
    openReview,
    newKey: () => `key-${++keys}`,
  });
  return {coordinator, openReview};
};

const startTransfer = async (amount = 500_000) => {
  const ctx = setup();
  const {draftId} = await mockBackend.createDraft({
    toAccount: '0071 0012 3456',
    amount,
  });
  let outcome: TransferOutcome | undefined;
  ctx.coordinator.start(draftId, 'transfer').then(o => {
    outcome = o;
  });
  await flush();
  return {...ctx, draftId, outcome: () => outcome};
};

beforeEach(() => mockBackend.reset());

describe('TransactionCoordinator', () => {
  it('opens the host review screen with the backend snapshot', async () => {
    const {coordinator, openReview} = await startTransfer();
    expect(openReview).toHaveBeenCalledTimes(1);
    expect(coordinator.getCurrent()).toMatchObject({
      state: 'REVIEW',
      origin: 'transfer',
      snapshot: {counterpartyName: 'Trần Thị Bình', amount: 500_000},
    });
  });

  it('completes and returns a filtered outcome', async () => {
    const before = mockBackend.getState().balance;
    const {coordinator, outcome} = await startTransfer();

    await coordinator.submit(DEMO_OTP);
    await flush();

    expect(outcome()).toMatchObject({
      status: 'COMPLETED',
      amount: 500_000,
      counterpartyName: 'Trần Thị Bình',
    });
    expect(mockBackend.getState().balance).toBe(before - 500_000);
  });

  it('ignores a double tap on confirm', async () => {
    const confirm = jest.spyOn(mockBackend, 'confirm');
    const {coordinator} = await startTransfer();

    const first = coordinator.submit(DEMO_OTP);
    const second = coordinator.submit(DEMO_OTP);
    await Promise.all([first, second]);

    expect(confirm).toHaveBeenCalledTimes(1);
    confirm.mockRestore();
  });

  it('stays in review after a wrong OTP, and fails after 3 attempts', async () => {
    const before = mockBackend.getState().balance;
    const {coordinator, outcome} = await startTransfer();

    await coordinator.submit('000000');
    expect(coordinator.getCurrent()).toMatchObject({
      state: 'REVIEW',
      authFailures: 1,
    });
    expect(outcome()).toBeUndefined();

    await coordinator.submit('000000');
    await coordinator.submit('000000');
    await flush();

    expect(outcome()).toEqual({status: 'FAILED', failureCode: 'AUTH_FAILED'});
    expect(mockBackend.getState().balance).toBe(before);
  });

  it('cancels before submit', async () => {
    const {coordinator, outcome} = await startTransfer();
    coordinator.cancel();
    await flush();
    expect(outcome()).toEqual({status: 'CANCELLED'});
  });

  it('looks up instead of resending when the confirm times out after commit', async () => {
    const before = mockBackend.getState().balance;
    const confirm = jest.spyOn(mockBackend, 'confirm');
    const {coordinator, outcome} = await startTransfer();
    mockBackend.debug.failNextConfirm('timeout-after-commit');

    await coordinator.submit(DEMO_OTP);
    await flush();

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(outcome()).toMatchObject({status: 'COMPLETED'});
    expect(mockBackend.getState().balance).toBe(before - 500_000);
    confirm.mockRestore();
  });

  it('fails without debit when the confirm never reached the backend', async () => {
    const before = mockBackend.getState().balance;
    const {coordinator, outcome} = await startTransfer();
    mockBackend.debug.failNextConfirm('timeout-before-commit');

    await coordinator.submit(DEMO_OTP);
    await flush();

    expect(outcome()).toEqual({status: 'FAILED', failureCode: 'UNKNOWN'});
    expect(mockBackend.getState().balance).toBe(before);
  });

  it('reports PENDING when even the lookup fails', async () => {
    const {coordinator, outcome} = await startTransfer();
    mockBackend.debug.failNextConfirm('timeout-before-commit');
    const lookup = jest
      .spyOn(mockBackend, 'lookup')
      .mockRejectedValueOnce(new Error('offline'));

    await coordinator.submit(DEMO_OTP);
    await flush();

    expect(outcome()).toMatchObject({status: 'PENDING', amount: 500_000});
    expect(coordinator.getCurrent()?.state).toBe('OUTCOME_UNKNOWN');
    lookup.mockRestore();
  });

  it('ignores cancel after the point of no return', async () => {
    const {coordinator, outcome} = await startTransfer();
    const submitting = coordinator.submit(DEMO_OTP);
    coordinator.cancel(); // state is SUBMITTING now
    await submitting;
    await flush();
    expect(outcome()).toMatchObject({status: 'COMPLETED'});
  });

  it('refuses a second review while one is in progress', async () => {
    const {coordinator} = await startTransfer();
    await expect(coordinator.start('other', 'transfer')).rejects.toMatchObject({
      code: 'BUSY',
    });
  });
});
