import { describeEvent } from './event';

describe('describeEvent', () => {
  it('announces a finished movie with its year', () => {
    expect(describeEvent({ eventType: 'Download', movie: { title: 'Dune', year: 2021 } })).toEqual({
      title: 'Téléchargement terminé',
      body: 'Dune (2021) est sur le NAS.',
    });
  });

  it('names a single episode', () => {
    expect(
      describeEvent({
        eventType: 'Download',
        series: { title: 'Severance' },
        episodes: [{ seasonNumber: 2, episodeNumber: 3 }],
      })?.body,
    ).toBe('Severance S02E03 est sur le NAS.');
  });

  it('counts episodes when several arrive at once', () => {
    expect(
      describeEvent({
        eventType: 'Download',
        series: { title: 'Severance' },
        episodes: [
          { seasonNumber: 1, episodeNumber: 1 },
          { seasonNumber: 1, episodeNumber: 2 },
        ],
      })?.body,
    ).toBe('Severance : 2 épisodes sont sur le NAS.');
  });

  it('confirms the wiring on a Test event', () => {
    expect(describeEvent({ eventType: 'Test' })?.title).toBe('NAS connecté');
  });

  it('stays quiet for upgrades and other events', () => {
    expect(
      describeEvent({ eventType: 'Download', isUpgrade: true, movie: { title: 'Dune' } }),
    ).toBeNull();
    expect(describeEvent({ eventType: 'Grab', movie: { title: 'Dune' } })).toBeNull();
    expect(describeEvent({})).toBeNull();
  });

  it('ignores a movie whose title is not a string', () => {
    expect(describeEvent({ eventType: 'Download', movie: { title: {} } })).toBeNull();
  });

  it('ignores a series whose title is not a string', () => {
    expect(describeEvent({ eventType: 'Download', series: { title: ['Severance'] } })).toBeNull();
  });

  it('leaves out a year that is not a number', () => {
    expect(
      describeEvent({ eventType: 'Download', movie: { title: 'Dune', year: { y: 2021 } } })?.body,
    ).toBe('Dune est sur le NAS.');
  });

  it('ignores episodes that are not a list', () => {
    expect(
      describeEvent({ eventType: 'Download', series: { title: 'Severance' }, episodes: 'abc' }),
    ).toBeNull();
    expect(
      describeEvent({ eventType: 'Download', series: { title: 'Severance' }, episodes: { 0: 1 } }),
    ).toBeNull();
  });

  it('ignores episodes that are not numbered', () => {
    expect(
      describeEvent({ eventType: 'Download', series: { title: 'Severance' }, episodes: [null] }),
    ).toBeNull();
    expect(
      describeEvent({
        eventType: 'Download',
        series: { title: 'Severance' },
        episodes: [{ seasonNumber: '2', episodeNumber: 3 }],
      }),
    ).toBeNull();
  });

  it('ignores a body that is not an event', () => {
    expect(describeEvent([{ eventType: 'Test' }])).toBeNull();
    expect(describeEvent(null)).toBeNull();
    expect(describeEvent('Download')).toBeNull();
  });

  it('names only the series when no episode is listed', () => {
    expect(describeEvent({ eventType: 'Download', series: { title: 'Severance' } })?.body).toBe(
      'Severance est sur le NAS.',
    );
    expect(
      describeEvent({ eventType: 'Download', series: { title: 'Severance' }, episodes: [] })?.body,
    ).toBe('Severance est sur le NAS.');
  });

  it('ignores an empty title', () => {
    expect(describeEvent({ eventType: 'Download', movie: { title: '' } })).toBeNull();
    expect(describeEvent({ eventType: 'Download', series: { title: '' } })).toBeNull();
  });

  it('ignores an upgrade flag that is not a boolean', () => {
    expect(
      describeEvent({ eventType: 'Download', isUpgrade: 'false', movie: { title: 'Dune' } }),
    ).toBeNull();
    expect(
      describeEvent({ eventType: 'Download', isUpgrade: false, movie: { title: 'Dune' } })?.body,
    ).toBe('Dune est sur le NAS.');
  });

  it('ignores episode numbers that are not whole and positive', () => {
    expect(
      describeEvent({
        eventType: 'Download',
        series: { title: 'Severance' },
        episodes: [{ seasonNumber: 2.5, episodeNumber: 3 }],
      }),
    ).toBeNull();
    expect(
      describeEvent({
        eventType: 'Download',
        series: { title: 'Severance' },
        episodes: [{ seasonNumber: 1, episodeNumber: -1 }],
      }),
    ).toBeNull();
  });
});
