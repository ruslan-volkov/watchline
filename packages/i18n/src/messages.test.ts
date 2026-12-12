import i18next from 'i18next';

import {
  addSharedFormatters,
  type Language,
  SHARED_NAMESPACE,
  sharedResources,
} from '@watchline/i18n';

/** An i18next instance set up as both apps set theirs up, in one Language. */
function translator(lng: Language) {
  const instance = i18next.createInstance();
  void instance.init({
    lng,
    resources: sharedResources,
    ns: [SHARED_NAMESPACE],
    defaultNS: SHARED_NAMESPACE,
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  addSharedFormatters(instance);
  return (key: string, values?: object) => instance.t(key, { ...values });
}

const fr = translator('fr');
const en = translator('en');

const episodes = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ seasonNumber: 1, episodeNumber: i + 3 }));

/** Every code @watchline/domain returns, with the French the phone shows for it today and
 *  the English. */
const cases: [key: string, values: object, french: string, english: string][] = [
  ['status.plan_to_watch', {}, 'À voir', 'Plan to watch'],
  ['status.watching', {}, 'En cours', 'Watching'],
  ['status.completed', {}, 'Vu', 'Completed'],
  ['status.dropped', {}, 'Abandonné', 'Dropped'],

  ['release.unannounced', {}, 'Date non annoncée', 'Date not announced'],
  ['release.releasesOn', { date: '2026-04-14' }, 'Sortie le 14 avril 2026', 'Out April 14, 2026'],
  ['release.releasesToday', {}, "Sort aujourd'hui", 'Out today'],
  [
    'release.releasedOn',
    { date: '2025-07-09' },
    'Sorti le 9 juillet 2025',
    'Released July 9, 2025',
  ],
  [
    'release.premiere',
    { date: '2026-03-01' },
    'Première le 1er mars 2026',
    'Premieres March 1, 2026',
  ],
  ['release.premiereUnannounced', {}, 'Date non annoncée', 'Date not announced'],
  [
    'release.returns',
    { date: '2026-04-04', season: 2 },
    'Reprise le 4 avril 2026 · saison 2',
    'Returns April 4, 2026 · season 2',
  ],
  [
    'release.nextEpisode',
    { date: '2026-03-16', season: 2, episode: 4 },
    'Prochain épisode le 16 mars 2026 · S2E4',
    'Next episode March 16, 2026 · S2E4',
  ],
  ['release.ended', {}, 'Terminée', 'Ended'],
  [
    'release.endedLastEpisodeOn',
    { date: '2013-09-29' },
    'Terminée · dernier épisode le 29 septembre 2013',
    'Ended · last episode September 29, 2013',
  ],
  ['release.canceled', {}, 'Annulée', 'Canceled'],
  [
    'release.canceledLastEpisodeOn',
    { date: '2024-05-02' },
    'Annulée · dernier épisode le 2 mai 2024',
    'Canceled · last episode May 2, 2024',
  ],
  ['release.undatedReturn', {}, 'Suite non datée', 'Next season not dated'],
  [
    'release.undatedReturnLastEpisodeOn',
    { date: '2025-09-23' },
    'Suite non datée · dernier épisode le 23 septembre 2025',
    'Next season not dated · last episode September 23, 2025',
  ],
  [
    'release.lastEpisodeOn',
    { date: '2020-01-10' },
    'Dernier épisode le 10 janvier 2020',
    'Last episode January 10, 2020',
  ],

  ['progress.next', { season: 2, episode: 3 }, 'Prochain : S2E3', 'Next: S2E3'],
  ['progress.upToDate', {}, 'À jour', 'Up to date'],
  ['progress.counts', { watched: 4, total: 10 }, '4/10', '4/10'],

  ['season.specials', {}, 'Épisodes spéciaux', 'Specials'],

  [
    'entryError.not_aired',
    { episodes: episodes(1), count: 1 },
    'S1E3 n’est pas encore diffusé.',
    'S1E3 hasn’t aired yet.',
  ],
  [
    'entryError.not_aired',
    { episodes: episodes(2), count: 2 },
    'S1E3, S1E4 ne sont pas encore diffusés.',
    'S1E3, S1E4 haven’t aired yet.',
  ],
  [
    'entryError.not_all_aired',
    { episodes: [], count: 0 },
    'Aucun épisode n’est encore diffusé : la série ne peut pas encore être marquée vue.',
    'No episode has aired yet: the series can’t be marked completed for now.',
  ],
  [
    'entryError.not_all_aired',
    { episodes: [{ seasonNumber: 2, episodeNumber: 1 }], count: 1 },
    'S2E1 n’est pas encore diffusé : la série ne peut pas encore être marquée vue.',
    'S2E1 hasn’t aired yet: the series can’t be marked completed for now.',
  ],
  [
    'entryError.not_all_aired',
    { episodes: episodes(3), count: 3 },
    'S1E3, S1E4, S1E5 ne sont pas encore diffusés : la série ne peut pas encore être marquée vue.',
    'S1E3, S1E4, S1E5 haven’t aired yet: the series can’t be marked completed for now.',
  ],
  [
    'entryError.not_all_aired',
    { episodes: episodes(4), count: 4 },
    'S1E3, S1E4, S1E5 et 1 autre ne sont pas encore diffusés : la série ne peut pas encore être marquée vue.',
    'S1E3, S1E4, S1E5 and 1 more haven’t aired yet: the series can’t be marked completed for now.',
  ],
  [
    'entryError.not_all_aired',
    { episodes: episodes(6), count: 6 },
    'S1E3, S1E4, S1E5 et 3 autres ne sont pas encore diffusés : la série ne peut pas encore être marquée vue.',
    'S1E3, S1E4, S1E5 and 3 more haven’t aired yet: the series can’t be marked completed for now.',
  ],
  [
    'entryError.not_in_catalogue',
    {},
    'Cet épisode n’est plus au catalogue. Rouvre la fiche pour la mettre à jour.',
    'This episode is no longer in the catalogue. Reopen the page to update it.',
  ],
  [
    'entryError.not_synced',
    {},
    'Les épisodes de ce titre ne sont pas encore disponibles. Réessaie dans un instant.',
    'This title’s episodes aren’t available yet. Try again in a moment.',
  ],
  [
    'entryError.entry_not_found',
    {},
    'Ce titre n’est plus dans ton suivi.',
    'This title is no longer on your lists.',
  ],
  [
    'entryError.unknown',
    {},
    'Impossible d’enregistrer pour le moment. Réessaie dans un instant.',
    'Couldn’t save right now. Try again in a moment.',
  ],

  ['username.taken', {}, 'Ce pseudo est déjà pris', 'This username is already taken'],
];

describe('the shared messages, in French: word for word what the phone shows today', () => {
  it.each(cases)('%s %j', (key, values, french) => {
    expect(fr(key, values)).toBe(french);
  });
});

describe('the shared messages, in English', () => {
  it.each(cases)('%s %j', (key, values, _french, english) => {
    expect(en(key, values)).toBe(english);
  });
});

describe('the formatters', () => {
  it('reads a date as the calendar day it names, whatever the hour', () => {
    expect(fr('release.releasedOn', { date: '2026-01-01' })).toBe('Sorti le 1er janvier 2026');
    expect(en('release.releasedOn', { date: '2026-12-31' })).toBe('Released December 31, 2026');
  });

  it('only shortens an Episode list where the message asks', () => {
    expect(fr('entryError.not_aired', { episodes: episodes(4), count: 4 })).toBe(
      'S1E3, S1E4, S1E5, S1E6 ne sont pas encore diffusés.',
    );
  });
});
