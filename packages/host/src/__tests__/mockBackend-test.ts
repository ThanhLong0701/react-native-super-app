import {DEMO_OTP, mockBackend} from '../mock-backend';

beforeEach(() => mockBackend.reset());

const draft = (amount: number) =>
  mockBackend.createDraft({toAccount: '0071 0012 3456', amount});

describe('mockBackend', () => {
  it('looks up the counterparty name for known accounts', async () => {
    const {draftId} = await mockBackend.createDraft({
      toAccount: '0071 0012 3456',
      toName: 'tên do mini app gửi',
      amount: 1000,
    });
    const snapshot = await mockBackend.getDraft(draftId);
    expect(snapshot.counterpartyName).toBe('Trần Thị Bình');
  });

  it('accepts the exact balance and rejects one dong more', async () => {
    const {balance} = mockBackend.getState();
    await expect(draft(balance + 1)).rejects.toMatchObject({
      code: 'INSUFFICIENT_BALANCE',
    });
    const {draftId} = await draft(balance);
    const result = await mockBackend.confirm({
      draftId,
      version: 1,
      idempotencyKey: 'k-exact',
      otp: DEMO_OTP,
    });
    expect(result.status).toBe('COMPLETED');
    expect(mockBackend.getState().balance).toBe(0);
  });

  it('rejects non-integer or non-positive amounts', async () => {
    await expect(draft(0)).rejects.toMatchObject({code: 'INVALID_INPUT'});
    await expect(draft(10.5)).rejects.toMatchObject({code: 'INVALID_INPUT'});
  });

  it('debits once for the same idempotency key', async () => {
    const before = mockBackend.getState().balance;
    const {draftId} = await draft(500_000);
    const request = {
      draftId,
      version: 1,
      idempotencyKey: 'k-dup',
      otp: DEMO_OTP,
    };

    const first = await mockBackend.confirm(request);
    const second = await mockBackend.confirm(request);

    expect(second).toEqual(first);
    expect(mockBackend.getState().balance).toBe(before - 500_000);
  });

  it('refuses a draft that was already used or has a stale version', async () => {
    const {draftId} = await draft(1000);
    expect(
      (
        await mockBackend.confirm({
          draftId,
          version: 2,
          idempotencyKey: 'a',
          otp: DEMO_OTP,
        })
      ).status,
    ).toBe('FAILED');
    await mockBackend.confirm({
      draftId,
      version: 1,
      idempotencyKey: 'b',
      otp: DEMO_OTP,
    });
    expect(
      await mockBackend.confirm({
        draftId,
        version: 1,
        idempotencyKey: 'c',
        otp: DEMO_OTP,
      }),
    ).toEqual({status: 'FAILED', code: 'DRAFT_EXPIRED'});
  });

  it('records the result even when the response times out after commit', async () => {
    const before = mockBackend.getState().balance;
    const {draftId} = await draft(1000);
    mockBackend.debug.failNextConfirm('timeout-after-commit');

    await expect(
      mockBackend.confirm({
        draftId,
        version: 1,
        idempotencyKey: 'k-t',
        otp: DEMO_OTP,
      }),
    ).rejects.toMatchObject({code: 'TIMEOUT'});

    expect((await mockBackend.lookup('k-t')).status).toBe('COMPLETED');
    expect(mockBackend.getState().balance).toBe(before - 1000);
  });

  it('locks an unknown attempt as ABANDONED so a late confirm is refused', async () => {
    const before = mockBackend.getState().balance;
    const {draftId} = await draft(1000);

    expect(await mockBackend.lookup('k-late')).toEqual({status: 'ABANDONED'});
    const late = await mockBackend.confirm({
      draftId,
      version: 1,
      idempotencyKey: 'k-late',
      otp: DEMO_OTP,
    });

    expect(late.status).toBe('FAILED');
    expect(mockBackend.getState().balance).toBe(before);
  });
});
