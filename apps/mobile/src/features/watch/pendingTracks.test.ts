import {
  noPendingTracks,
  rowState,
  trackConfirmed,
  trackFailed,
  trackStarted,
  withoutShown,
} from './pendingTracks';

const COMETE = 'movie-1';
const DUNE = 'movie-2';
const tracked = (...keys: string[]) => new Set(keys);

describe('rowState', () => {
  it('shows "+" for a Media nobody is Tracking', () => {
    expect(rowState(noPendingTracks, COMETE, tracked())).toBe('untracked');
  });

  it('shows the Status badge for a Media the entries list holds', () => {
    expect(rowState(noPendingTracks, COMETE, tracked(COMETE))).toBe('tracked');
  });

  it('shows the spinner the moment a Track starts', () => {
    expect(rowState(trackStarted(noPendingTracks, COMETE), COMETE, tracked())).toBe('pending');
  });

  it('keeps the spinner over the old badge while an Undo after Untrack is sent', () => {
    expect(rowState(trackStarted(noPendingTracks, COMETE), COMETE, tracked(COMETE))).toBe(
      'pending',
    );
  });

  it('keeps the spinner after the server confirmed, until the entries list holds the Watch Entry', () => {
    const confirmed = trackConfirmed(trackStarted(noPendingTracks, COMETE), COMETE);

    expect(rowState(confirmed, COMETE, tracked())).toBe('pending');
    expect(rowState(confirmed, COMETE, tracked(COMETE))).toBe('tracked');
  });

  it('turns the spinner back into "+" when the Track failed', () => {
    const failed = trackFailed(trackStarted(noPendingTracks, COMETE), COMETE);

    expect(rowState(failed, COMETE, tracked())).toBe('untracked');
  });

  it('leaves the other rows alone while one Track is pending', () => {
    const pending = trackStarted(noPendingTracks, COMETE);

    expect(rowState(pending, DUNE, tracked())).toBe('untracked');
    expect(rowState(trackStarted(pending, DUNE), DUNE, tracked())).toBe('pending');
    expect(rowState(trackFailed(trackStarted(pending, DUNE), DUNE), COMETE, tracked())).toBe(
      'pending',
    );
  });
});

describe('withoutShown', () => {
  it('forgets a confirmed Track once its badge shows, so a later Untrack shows "+"', () => {
    const confirmed = trackConfirmed(trackStarted(noPendingTracks, COMETE), COMETE);
    const shown = withoutShown(confirmed, tracked(COMETE));

    expect(rowState(shown, COMETE, tracked())).toBe('untracked');
  });

  it('keeps a Track the server has not confirmed yet, even over an old badge', () => {
    const pending = trackStarted(noPendingTracks, COMETE);

    expect(withoutShown(pending, tracked(COMETE))).toBe(pending);
  });

  it('keeps a confirmed Track whose Watch Entry the entries list does not hold yet', () => {
    const confirmed = trackConfirmed(trackStarted(noPendingTracks, COMETE), COMETE);

    expect(withoutShown(confirmed, tracked(DUNE))).toBe(confirmed);
  });
});

describe('trackConfirmed', () => {
  it('ignores a Track that is no longer pending', () => {
    expect(rowState(trackConfirmed(noPendingTracks, COMETE), COMETE, tracked())).toBe('untracked');
  });
});
