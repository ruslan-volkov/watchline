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

  it('keeps the toast of a Remove until the User closes it, so a keyboard user can reach Undo', () => {
    const toasts = createToasts();
    const undo = jest.fn();
    toasts.removed(undo, jest.fn());
    const [toast] = toasts.getState();

    jest.advanceTimersByTime(60 * 60 * 1_000);
    expect(toasts.getState()).toEqual([toast]);
    toasts.act(toast.id);

    expect(undo).toHaveBeenCalledTimes(1);
  });

  it('closes the toast of a Cascade after 5 seconds, so it does not cover the page', () => {
    const toasts = createToasts();
    toasts.cascaded(4, jest.fn());

    jest.advanceTimersByTime(4_000);
    expect(toasts.getState().map((toast) => toast.message)).toEqual(['toast.cascaded']);
    jest.advanceTimersByTime(2_000);

    expect(toasts.getState()).toEqual([]);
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

  it('thanks a person whose Feedback was sent, then hides the thanks after a few seconds', () => {
    const toasts = createToasts();
    toasts.feedbackSent();

    expect(toasts.getState().map((toast) => toast.message)).toEqual(['shared:feedback.thanks']);
    jest.advanceTimersByTime(6_000);
    expect(toasts.getState()).toEqual([]);
  });
  it('names what a Mark Marked, with an Undo that runs once', () => {
    const toasts = createToasts();
    const undo = jest.fn();
    toasts.marked({ title: 'Severance', episode: { seasonNumber: 2, episodeNumber: 5 } }, undo);
    const [toast] = toasts.getState();

    expect(toast).toMatchObject({
      message: 'toast.markedEpisode',
      values: { title: 'Severance', season: 2, episode: 5 },
      action: 'toast.undo',
    });
    toasts.act(toast.id);
    toasts.act(toast.id);

    expect(undo).toHaveBeenCalledTimes(1);
  });

  it('names a Movie a Mark completed by its title', () => {
    const toasts = createToasts();
    toasts.marked({ title: 'Dune' }, jest.fn());

    expect(toasts.getState()[0]).toMatchObject({
      message: 'toast.markedMovie',
      values: { title: 'Dune' },
    });
  });

  it("replaces the toast of a Mark with the next Mark's, so only the last can be undone", () => {
    const toasts = createToasts();
    const firstUndo = jest.fn();
    toasts.cascaded(2, jest.fn());
    toasts.marked({ title: 'Dune' }, firstUndo);
    toasts.marked(
      { title: 'Severance', episode: { seasonNumber: 2, episodeNumber: 5 } },
      jest.fn(),
    );

    expect(toasts.getState().map((toast) => toast.message)).toEqual([
      'toast.cascaded',
      'toast.markedEpisode',
    ]);
    expect(firstUndo).not.toHaveBeenCalled();
  });

  it('closes the toast of a Mark after 5 seconds', () => {
    const toasts = createToasts();
    toasts.marked({ title: 'Dune' }, jest.fn());

    jest.advanceTimersByTime(4_900);
    expect(toasts.getState()).toHaveLength(1);
    jest.advanceTimersByTime(200);

    expect(toasts.getState()).toEqual([]);
  });

  it('pauses the timer while the toast is hovered, then gives it the time it had left', () => {
    const toasts = createToasts();
    toasts.marked({ title: 'Dune' }, jest.fn());
    const [toast] = toasts.getState();

    jest.advanceTimersByTime(3_000);
    toasts.hold(toast.id, 'hover');
    jest.advanceTimersByTime(60_000);
    expect(toasts.getState()).toEqual([toast]);

    toasts.release(toast.id, 'hover');
    jest.advanceTimersByTime(1_900);
    expect(toasts.getState()).toEqual([toast]);
    jest.advanceTimersByTime(200);
    expect(toasts.getState()).toEqual([]);
  });

  it('pauses the timer of a Cascade while the toast holds the focus', () => {
    const toasts = createToasts();
    toasts.cascaded(3, jest.fn());
    const [toast] = toasts.getState();

    toasts.hold(toast.id, 'focus');
    jest.advanceTimersByTime(60_000);
    expect(toasts.getState()).toEqual([toast]);

    toasts.release(toast.id, 'focus');
    jest.advanceTimersByTime(5_100);
    expect(toasts.getState()).toEqual([]);
  });

  it('stays paused while it is hovered or focused, until both let go', () => {
    const toasts = createToasts();
    toasts.marked({ title: 'Dune' }, jest.fn());
    const [toast] = toasts.getState();

    toasts.hold(toast.id, 'hover');
    toasts.hold(toast.id, 'focus');
    toasts.release(toast.id, 'hover');
    jest.advanceTimersByTime(60_000);
    expect(toasts.getState()).toEqual([toast]);

    toasts.release(toast.id, 'focus');
    jest.advanceTimersByTime(5_100);
    expect(toasts.getState()).toEqual([]);
  });

  it('keeps the toast of a Remove after it is hovered and left', () => {
    const toasts = createToasts();
    toasts.removed(jest.fn(), jest.fn());
    const [toast] = toasts.getState();

    toasts.hold(toast.id, 'hover');
    toasts.release(toast.id, 'hover');
    jest.advanceTimersByTime(60 * 60 * 1_000);

    expect(toasts.getState()).toEqual([toast]);
  });

  it('says why the database refused a Mark, once', () => {
    const toasts = createToasts();
    toasts.refused(new EntryError('entry_not_found', []));

    expect(toasts.getState()).toEqual([
      expect.objectContaining({ message: 'shared:entryError.entry_not_found' }),
    ]);
  });
});
