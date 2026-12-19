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
    toasts.removed(undo, jest.fn());
    const [toast] = toasts.getState();

    expect(toast.message).toBe('toast.removed');
    toasts.act(toast.id);
    toasts.act(toast.id);

    expect(undo).toHaveBeenCalledTimes(1);
    expect(toasts.getState()).toEqual([]);
  });

  it('keeps a toast with an Undo until the User closes it, so a keyboard user can reach it', () => {
    const toasts = createToasts();
    const undo = jest.fn();
    toasts.removed(undo, jest.fn());
    const [toast] = toasts.getState();

    jest.advanceTimersByTime(60 * 60 * 1_000);
    expect(toasts.getState()).toEqual([toast]);
    toasts.act(toast.id);

    expect(undo).toHaveBeenCalledTimes(1);
  });

  it('keeps the toast of a Cascade until the User closes it', () => {
    const toasts = createToasts();
    toasts.cascaded(4, jest.fn());

    jest.advanceTimersByTime(60 * 60 * 1_000);

    expect(toasts.getState().map((toast) => toast.message)).toEqual(['toast.cascaded']);
  });

  it('tells a Remove once its toast closes, after the Undo when the User takes it', () => {
    const toasts = createToasts();
    const calls: string[] = [];
    toasts.removed(
      () => calls.push('undo'),
      () => calls.push('closed'),
    );
    const [toast] = toasts.getState();

    toasts.act(toast.id);
    jest.advanceTimersByTime(6_000);

    expect(calls).toEqual(['undo', 'closed']);
  });

  it('closes the toast of a Remove when its closer is called, telling the Remove', () => {
    const toasts = createToasts();
    const closed = jest.fn();
    const close = toasts.removed(jest.fn(), closed);

    close();

    expect(toasts.getState()).toEqual([]);
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('closes the toast of an earlier Cascade when a new one shows, so they do not pile up', () => {
    const toasts = createToasts();
    const earlierUndo = jest.fn();
    toasts.cascaded(4, earlierUndo);
    toasts.cascaded(2, jest.fn());
    const shown = toasts.getState();

    expect(shown.map((toast) => toast.values)).toEqual([{ count: 2 }]);
    expect(earlierUndo).not.toHaveBeenCalled();
  });

  it('holds a Remove while its toast stays open', () => {
    const toasts = createToasts();
    const closed = jest.fn();
    toasts.removed(jest.fn(), closed);

    jest.advanceTimersByTime(60 * 60 * 1_000);

    expect(closed).not.toHaveBeenCalled();
  });

  it('tells a Remove once the User dismisses its toast', () => {
    const toasts = createToasts();
    const closed = jest.fn();
    toasts.removed(jest.fn(), closed);
    const [toast] = toasts.getState();

    toasts.dismiss(toast.id);
    jest.advanceTimersByTime(6_000);

    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('closes the toast of a Remove when the next Remove shows its own', () => {
    const toasts = createToasts();
    const firstClosed = jest.fn();
    toasts.failed(new Error('boom'));
    toasts.removed(jest.fn(), firstClosed);
    toasts.removed(jest.fn(), jest.fn());

    expect(firstClosed).toHaveBeenCalledTimes(1);
    expect(toasts.getState().map((toast) => toast.message)).toEqual([
      'toast.changeFailed',
      'toast.removed',
    ]);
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
