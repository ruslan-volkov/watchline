import {
  noPendingStatus,
  segmentState,
  statusConfirmed,
  statusStarted,
  withoutShown,
} from './pendingStatus';

const idle = { selected: false, pending: false, disabled: false };

describe('segmentState', () => {
  it('selects the Status the entries list holds when no change is pending', () => {
    expect(segmentState(noPendingStatus, 'watching', 'watching')).toEqual({
      ...idle,
      selected: true,
    });
    expect(segmentState(noPendingStatus, 'completed', 'watching')).toEqual(idle);
  });

  it('selects no segment for a Media that is not Tracked', () => {
    expect(segmentState(noPendingStatus, 'plan_to_watch', null)).toEqual(idle);
  });

  it('shows the spinner on the tapped segment and disables the others while the change is sent', () => {
    const sent = statusStarted('completed');

    expect(segmentState(sent, 'completed', 'plan_to_watch')).toEqual({ ...idle, pending: true });
    expect(segmentState(sent, 'watching', 'plan_to_watch')).toEqual({ ...idle, disabled: true });
  });

  it('keeps the old Status selected until the server confirms the new one', () => {
    const sent = statusStarted('completed');

    expect(segmentState(sent, 'plan_to_watch', 'plan_to_watch')).toEqual({
      selected: true,
      pending: false,
      disabled: true,
    });
    expect(segmentState(sent, 'completed', 'plan_to_watch').selected).toBe(false);
  });

  it('selects the confirmed Status before the entries list holds it, so it never flickers back', () => {
    const confirmed = statusConfirmed(statusStarted('watching'), 'watching');

    expect(segmentState(confirmed, 'watching', null)).toEqual({ ...idle, selected: true });
    expect(segmentState(confirmed, 'plan_to_watch', 'plan_to_watch')).toEqual(idle);
  });
});

describe('statusConfirmed', () => {
  it('ignores a change that is no longer pending', () => {
    expect(statusConfirmed(noPendingStatus, 'watching')).toBe(noPendingStatus);
  });
});

describe('withoutShown', () => {
  it('forgets a confirmed change once the entries list holds its Status', () => {
    const confirmed = statusConfirmed(statusStarted('watching'), 'watching');

    expect(withoutShown(confirmed, 'watching')).toBe(noPendingStatus);
  });

  it('keeps a confirmed change the entries list does not show yet', () => {
    const confirmed = statusConfirmed(statusStarted('watching'), 'watching');

    expect(withoutShown(confirmed, null)).toBe(confirmed);
    expect(withoutShown(confirmed, 'plan_to_watch')).toBe(confirmed);
  });

  it('keeps a change the server has not confirmed yet, even when the list holds that Status', () => {
    const sent = statusStarted('watching');

    expect(withoutShown(sent, 'watching')).toBe(sent);
  });
});
