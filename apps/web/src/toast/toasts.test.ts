import { EntryError } from '@watchline/domain';

import { createToasts } from './toasts';

describe('createToasts', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('shows a failed change, then hides it after a few seconds', () => {
    const toasts = createToasts();
    toasts.failed(new Error('network down'));

    expect(toasts.getState().map((toast) => toast.message)).toEqual(['toast.changeFailed']);
    jest.advanceTimersByTime(6_000);
    expect(toasts.getState()).toEqual([]);
  });

  it('leaves a refusal by the database to the page that explains it', () => {
    const toasts = createToasts();
    toasts.failed(new EntryError('not_aired', []));

    expect(toasts.getState()).toEqual([]);
  });

  it('closes a toast the User dismisses', () => {
    const toasts = createToasts();
    toasts.failed(new Error('first'));
    toasts.failed(new Error('second'));
    const [first, second] = toasts.getState();

    toasts.dismiss(first.id);

    expect(toasts.getState()).toEqual([second]);
  });

  it('tells its readers when the toasts change', () => {
    const toasts = createToasts();
    const listener = jest.fn();
    const stop = toasts.subscribe(listener);

    toasts.failed(new Error('boom'));
    expect(listener).toHaveBeenCalledTimes(1);

    stop();
    jest.advanceTimersByTime(6_000);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
