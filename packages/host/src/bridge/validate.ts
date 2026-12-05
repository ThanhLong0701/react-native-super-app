import type {MethodName} from 'super-app-showcase-sdk';

/**
 * Strict input validation for calls coming from mini apps (untrusted JS).
 * Unknown keys are rejected so a mini app cannot smuggle extra fields (e.g. a
 * balance or a fee) into a write.
 */

type Obj = Record<string, unknown>;

const isObject = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const onlyKeys = (value: Obj, allowed: string[]) =>
  Object.keys(value).every(key => allowed.includes(key));

const isEmpty = (value: unknown) =>
  value === undefined || (isObject(value) && Object.keys(value).length === 0);

const isOptionalString = (value: unknown, maxLength: number) =>
  value === undefined ||
  (typeof value === 'string' && value.length <= maxLength);

export const validators: {
  readonly [M in MethodName]: (input: unknown) => boolean;
} = {
  'account.getSummary': isEmpty,
  'contacts.list': isEmpty,
  'transfer.createDraft': input =>
    isObject(input) &&
    onlyKeys(input, ['toAccount', 'toName', 'amount', 'note']) &&
    typeof input.toAccount === 'string' &&
    input.toAccount.length <= 34 &&
    Number.isSafeInteger(input.amount) &&
    (input.amount as number) > 0 &&
    isOptionalString(input.toName, 70) &&
    isOptionalString(input.note, 100),
  'transfer.requestReview': input =>
    isObject(input) &&
    onlyKeys(input, ['draftId']) &&
    typeof input.draftId === 'string' &&
    input.draftId.length > 0 &&
    input.draftId.length <= 64,
  'navigation.goHome': isEmpty,
  'session.signOut': isEmpty,
};
