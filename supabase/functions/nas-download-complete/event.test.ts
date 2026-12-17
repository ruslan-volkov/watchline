import { sentToAlice } from '../_shared/notifyTesting';
import { describeEvent } from './event';

async function sentInEnglish(body: unknown) {
  const message = describeEvent(body);
  if (!message) throw new Error('no Notification');
  const [sent] = await sentToAlice(message, 'download', 'en');
  return [sent.title, sent.body];
}

describe('describeEvent', () => {
  it('announces a finished movie with its year', () => {
    expect(
      describeEvent({ eventType: 'Download', movie: { title: 'Dune', year: 2021 } })?.text.fr,
    ).toEqual({ title: 'Téléchargement terminé', body: 'Dune (2021) est sur le NAS.' });
  });

  it('names a single episode', () => {
    expect(
      describeEvent({
        eventType: 'Download',
        series: { title: 'Severance' },
        episodes: [{ seasonNumber: 2, episodeNumber: 3 }],
      })?.text.fr.body,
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
      })?.text.fr.body,
    ).toBe('Severance : 2 épisodes sont sur le NAS.');
  });

  it('confirms the wiring on a Test event', () => {
    expect(describeEvent({ eventType: 'Test' })?.text.fr.title).toBe('NAS connecté');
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
      describeEvent({ eventType: 'Download', movie: { title: 'Dune', year: { y: 2021 } } })?.text.fr
        .body,
    ).toBe('Dune est sur le NAS.');
  });

  it('ignores a body that is not an event', () => {
    expect(describeEvent([{ eventType: 'Test' }])).toBeNull();
    expect(describeEvent(null)).toBeNull();
    expect(describeEvent('Download')).toBeNull();
  });

  it('names only the series when no episode is listed', () => {
    expect(
      describeEvent({ eventType: 'Download', series: { title: 'Severance' } })?.text.fr.body,
    ).toBe('Severance est sur le NAS.');
    expect(
      describeEvent({ eventType: 'Download', series: { title: 'Severance' }, episodes: [] })?.text
        .fr.body,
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
      describeEvent({ eventType: 'Download', isUpgrade: false, movie: { title: 'Dune' } })?.text.fr
        .body,
    ).toBe('Dune est sur le NAS.');
  });

  it('names only the series when the episode list is broken', () => {
    const titleOnly = (episodes: unknown) =>
      describeEvent({ eventType: 'Download', series: { title: 'Severance' }, episodes })?.text.fr
        .body;
    expect(titleOnly('abc')).toBe('Severance est sur le NAS.');
    expect(titleOnly({ 0: 1 })).toBe('Severance est sur le NAS.');
    expect(titleOnly([null])).toBe('Severance est sur le NAS.');
    expect(titleOnly([{ seasonNumber: '2', episodeNumber: 3 }])).toBe('Severance est sur le NAS.');
    expect(titleOnly([{ seasonNumber: 2.5, episodeNumber: 3 }])).toBe('Severance est sur le NAS.');
    expect(titleOnly([{ seasonNumber: 1, episodeNumber: -1 }])).toBe('Severance est sur le NAS.');
    expect(
      titleOnly([
        { seasonNumber: 1, episodeNumber: 1 },
        { seasonNumber: 1, episodeNumber: -1 },
      ]),
    ).toBe('Severance est sur le NAS.');
  });

  describe('in English', () => {
    it('announces a finished movie, keeping the title Radarr sent', async () => {
      expect(
        await sentInEnglish({
          eventType: 'Download',
          movie: { title: 'Le Fabuleux Destin', year: 2001 },
        }),
      ).toEqual(['Download complete', 'Le Fabuleux Destin (2001) is on the NAS.']);
    });

    it('names a single episode, and counts several', async () => {
      expect(
        await sentInEnglish({
          eventType: 'Download',
          series: { title: 'Severance' },
          episodes: [{ seasonNumber: 2, episodeNumber: 3 }],
        }),
      ).toEqual(['Download complete', 'Severance S02E03 is on the NAS.']);
      expect(
        await sentInEnglish({
          eventType: 'Download',
          series: { title: 'Severance' },
          episodes: [
            { seasonNumber: 1, episodeNumber: 1 },
            { seasonNumber: 1, episodeNumber: 2 },
          ],
        }),
      ).toEqual(['Download complete', 'Severance: 2 episodes are on the NAS.']);
    });

    it('confirms the wiring on a Test event', async () => {
      expect(await sentInEnglish({ eventType: 'Test' })).toEqual([
        'NAS connected',
        'You’ll be notified here when a download is complete.',
      ]);
    });
  });

  it('reaches a recipient who reads French in French', async () => {
    const message = describeEvent({ eventType: 'Test' });
    if (!message) throw new Error('no Notification');
    const [sent] = await sentToAlice(message, 'download', 'fr');
    expect([sent.title, sent.body]).toEqual([
      'NAS connecté',
      'Tu seras prévenu ici quand un téléchargement est terminé.',
    ]);
  });
});
