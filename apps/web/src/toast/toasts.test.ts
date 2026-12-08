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

  it('offers to Undo a Remove, and runs the Undo once when the User takes it', () => {
    const toasts = createToasts();
    const undo = jest.fn();
    toasts.removed(undo);
    const [toast] = toasts.getState();

    expect(toast.message).toBe('toast.removed');
    toasts.act(toast.id);
    toasts.act(toast.id);

    expect(undo).toHaveBeenCalledTimes(1);
    expect(toasts.getState()).toEqual([]);
  });

  it('lets the Undo go once its toast hides itself', () => {
    const toasts = createToasts();
    const undo = jest.fn();
    toasts.removed(undo);
    const [toast] = toasts.getState();

    jest.advanceTimersByTime(6_000);
    toasts.act(toast.id);

    expect(undo).not.toHaveBeenCalled();
  });

  it('says when an Undo the database refused could not put the Media back', () => {
    const toasts = createToasts();
    toasts.undoFailed(new EntryError('not_all_aired', []));

    expect(toasts.getState().map((toast) => toast.message)).toEqual(['toast.undoFailed']);
  });

  it('leaves any other failed Undo to the toast every failed change shows', () => {
    const toasts = createToasts();
    toasts.undoFailed(new Error('network down'));

    expect(toasts.getState()).toEqual([]);
  });

  it('says how many Episodes a Cascade Marked, with an Undo that runs once', () => {
    const toasts = createToasts();
    const undo = jest.fn();
    toasts.cascaded(4, undo);
    const [toast] = toasts.getState();

    expect(toast).toMatchObject({ message: 'toast.cascaded', values: { count: 4 } });
    expect(toast.action).toBe('toast.undo');
    toasts.act(toast.id);
    toasts.act(toast.id);

    expect(undo).toHaveBeenCalledTimes(1);
  });
});
