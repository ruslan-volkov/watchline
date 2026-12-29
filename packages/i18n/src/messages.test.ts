import i18next from 'i18next';

import {
  addSharedFormatters,
  type Language,
  SHARED_NAMESPACE,
  sharedResources,
} from '@watchline/i18n';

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
    'This episode is no longer in the catalog. Reopen the page to update it.',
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

  ['date.dayMonth', { date: '2027-01-12' }, '12 janv.', 'Jan 12'],
  ['date.dayMonth', { date: '2026-08-01' }, '1 août', 'Aug 1'],
  ['date.dayMonth', { date: '2026-05-31' }, '31 mai', 'May 31'],

  ['timelineGroup.recent', {}, 'Sortis récemment', 'Out recently'],
  ['timelineGroup.today', {}, "Aujourd'hui", 'Today'],
  ['timelineGroup.tomorrow', {}, 'Demain', 'Tomorrow'],
  ['timelineGroup.inDays', { count: 3 }, 'Dans 3 jours', 'In 3 days'],
  ['timelineGroup.nextWeek', {}, 'La semaine prochaine', 'Next week'],
  ['timelineGroup.inWeeks', { count: 2 }, 'Dans 2 semaines', 'In 2 weeks'],
  ['timelineGroup.later', {}, 'Plus tard', 'Later'],

  ['countdown.movie', { context: 'yesterday' }, 'Sorti hier', 'Out yesterday'],
  ['countdown.movie', { context: 'daysAgo', count: 3 }, 'Sorti il y a 3 jours', 'Out 3 days ago'],
  ['countdown.movie', { context: 'today' }, 'Sort aujourd’hui', 'Out today'],
  ['countdown.movie', { context: 'tomorrow' }, 'Sort demain', 'Out tomorrow'],
  ['countdown.movie', { context: 'inDays', count: 3 }, 'Sort dans 3 jours', 'Out in 3 days'],
  ['countdown.movie', { context: 'inWeeks', count: 1 }, 'Sort dans 1 sem.', 'Out in 1 week'],
  ['countdown.movie', { context: 'inWeeks', count: 5 }, 'Sort dans 5 sem.', 'Out in 5 weeks'],
  [
    'countdown.episode',
    { context: 'yesterday', season: 1, episode: 5 },
    'S1E5 dispo hier',
    'S1E5 aired yesterday',
  ],
  [
    'countdown.episode',
    { context: 'daysAgo', count: 3, season: 1, episode: 5 },
    'S1E5 dispo il y a 3 jours',
    'S1E5 aired 3 days ago',
  ],
  [
    'countdown.episode',
    { context: 'today', season: 1, episode: 5 },
    'S1E5 disponible',
    'S1E5 airs today',
  ],
  [
    'countdown.episode',
    { context: 'tomorrow', season: 1, episode: 5 },
    'S1E5 demain',
    'S1E5 tomorrow',
  ],
  [
    'countdown.episode',
    { context: 'inDays', count: 3, season: 1, episode: 5 },
    'S1E5 dans 3 jours',
    'S1E5 in 3 days',
  ],
  [
    'countdown.episode',
    { context: 'inWeeks', count: 2, season: 1, episode: 5 },
    'S1E5 dans 2 sem.',
    'S1E5 in 2 weeks',
  ],
  ['countdown.series', { context: 'yesterday' }, 'Première hier', 'Premiered yesterday'],
  [
    'countdown.series',
    { context: 'daysAgo', count: 3 },
    'Première il y a 3 jours',
    'Premiered 3 days ago',
  ],
  ['countdown.series', { context: 'today' }, 'Première aujourd’hui', 'Premieres today'],
  ['countdown.series', { context: 'tomorrow' }, 'Première demain', 'Premieres tomorrow'],
  [
    'countdown.series',
    { context: 'inDays', count: 3 },
    'Première dans 3 jours',
    'Premieres in 3 days',
  ],
  [
    'countdown.series',
    { context: 'inWeeks', count: 1 },
    'Première dans 1 sem.',
    'Premieres in 1 week',
  ],
  ['countdown.none', { context: 'yesterday' }, 'dispo hier', 'out yesterday'],
  ['countdown.none', { context: 'daysAgo', count: 3 }, 'dispo il y a 3 jours', 'out 3 days ago'],
  ['countdown.none', { context: 'today' }, 'disponible', 'out today'],
  ['countdown.none', { context: 'tomorrow' }, 'demain', 'tomorrow'],
  ['countdown.none', { context: 'inDays', count: 3 }, 'dans 3 jours', 'in 3 days'],
  ['countdown.none', { context: 'inWeeks', count: 2 }, 'dans 2 sem.', 'in 2 weeks'],

  ['airDate.aired', {}, 'Disponible', 'Aired'],
  ['airDate.tomorrow', {}, 'Demain', 'Tomorrow'],
  ['airDate.inDays', { count: 4 }, 'Dans 4 jours', 'In 4 days'],
  ['airDate.on', { date: '2027-01-12' }, '12 janv.', 'Jan 12'],

  ['catchUp.movieOut', {}, 'Sorti · à voir', 'Out · to watch'],
  ['catchUp.seriesOut', {}, 'Dispo · à commencer', 'Out · to start'],
  [
    'catchUp.episode',
    { season: 1, episode: 2, title: 'Salle 12' },
    'S1E2 · Salle 12',
    'S1E2 · Salle 12',
  ],

  ['undated.movie', {}, 'Film · sortie non datée', 'Movie · date not announced'],
  ['undated.series', {}, 'Série · sortie non datée', 'Series · date not announced'],
  [
    'undated.episode',
    { season: 2, episode: 1 },
    'S2E1 · date non annoncée',
    'S2E1 · date not announced',
  ],
  ['undated.upToDate', {}, 'À jour · suite non datée', 'Up to date · next season not dated'],

  ['byMonth.movie', {}, 'Film', 'Movie'],
  ['byMonth.series', {}, 'Série', 'Series'],
  ['byMonth.episode', { season: 3, episode: 4 }, 'S3E4', 'S3E4'],

  ['monthHeader.month', { date: '2027-01-01' }, 'Janvier 2027', 'January 2027'],
  ['monthHeader.month', { date: '2026-08-31' }, 'Août 2026', 'August 2026'],
  ['monthHeader.year', { year: 2025 }, '2025', '2025'],

  ['watchlist.available', {}, 'Disponible', 'Available'],

  ['nowWatching.next', { season: 2, episode: 1, watched: 2, total: 6 }, 'S2E1 · 2/6', 'S2E1 · 2/6'],
  ['nowWatching.upToDate', { watched: 6, total: 6 }, 'À jour · 6/6', 'Up to date · 6/6'],
  ['nowWatching.episodesUnavailable', {}, 'Épisodes indisponibles', 'Episodes unavailable'],
  ['nowWatching.episodesUpcoming', {}, 'Épisodes à venir', 'Episodes coming soon'],

  ['download.wanted', {}, 'En attente d’une source sur le NAS', 'Waiting for a source on the NAS'],
  ['download.queued', {}, 'En file d’attente', 'Queued'],
  ['download.downloading', { percent: 42 }, 'Téléchargement · 42 %', 'Downloading · 42%'],
  ['download.downloaded', {}, 'Sur le NAS', 'On the NAS'],
  ['download.partial', { done: 3, total: 10 }, '3/10 sur le NAS', '3/10 on the NAS'],
  ['feedback.title', {}, 'Donner mon avis', 'Send feedback'],
  ['feedback.messageLabel', {}, 'Ton message', 'Your message'],
  ['feedback.placeholder', {}, 'Dis-nous tout', 'Tell us everything'],
  [
    'feedback.placeholder',
    { context: 'problem' },
    "Que s'est-il passé ? À quoi t'attendais-tu ?",
    'What happened? What did you expect?',
  ],
  [
    'feedback.placeholder',
    { context: 'idea' },
    "Qu'aimerais-tu pouvoir faire ?",
    'What would you like to be able to do?',
  ],
  ['feedback.kindLabel', {}, 'De quoi s’agit-il ?', 'What is it?'],
  ['feedback.kind_problem', {}, 'Un problème', 'A problem'],
  ['feedback.kind_idea', {}, 'Une idée', 'An idea'],
  [
    'feedback.replyByAccountEmail',
    {},
    "J'accepte qu'on me réponde par e-mail",
    'You can reply to me by email',
  ],
  ['feedback.emailLabel', {}, 'E-mail (facultatif)', 'Email (optional)'],
  [
    'feedback.emailHint',
    {},
    'Seulement pour répondre à ce message.',
    'Only used to reply to this message.',
  ],
  [
    'feedback.sentAsGuest',
    {},
    "Ton avis sera envoyé en tant qu'invité.",
    'Your feedback will be sent as a guest.',
  ],
  [
    'feedback.contextLine',
    {},
    "Envoyé avec ton compte, la version de l'app, ton appareil, ta langue et la page d'où tu viens. Ce n'est pas anonyme.",
    'Sent with your account, the app version, your device, your language and the page you came from. It is not anonymous.',
  ],
  ['feedback.privacyPolicy', {}, 'Politique de confidentialité', 'Privacy policy'],
  ['feedback.send', {}, 'Envoyer', 'Send'],
  ['feedback.sending', {}, 'Envoi…', 'Sending…'],
  ['feedback.cancel', {}, 'Annuler', 'Cancel'],
  ['feedback.close', {}, 'Fermer', 'Close'],
  [
    'feedback.thanks',
    {},
    "Merci, c'est envoyé. Chaque message est lu.",
    "Thanks, it's sent. Every message gets read.",
  ],
  ['feedback.noKind', {}, 'Choisis un problème ou une idée.', 'Choose a problem or an idea.'],
  ['feedback.noMessage', {}, 'Écris un message.', 'Write a message.'],
  ['feedback.tooLong', {}, 'Ton message est trop long.', 'Your message is too long.'],
  [
    'feedback.badEmail',
    {},
    "Cette adresse n'a pas l'air valide.",
    "This address doesn't look valid.",
  ],
  [
    'feedback.sendingFailed',
    {},
    "L'envoi a échoué. Ton message est toujours là : réessaie.",
    "It couldn't be sent. Your message is still here: try again.",
  ],
  [
    'feedback.limitReached',
    {},
    "Impossible d'envoyer d'autres avis pour le moment. Réessaie demain.",
    'No more feedback can be sent right now. Try again tomorrow.',
  ],

  ['about.title', {}, 'À propos', 'About'],
  ['about.tmdbSite', {}, 'Le site de TMDB', 'The TMDB website'],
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
    expect(fr('date.dayMonth', { date: '2026-01-01' })).toBe('1 janv.');
    expect(en('monthHeader.month', { date: '2026-12-31' })).toBe('December 2026');
  });

  it('only shortens an Episode list where the message asks', () => {
    expect(fr('entryError.not_aired', { episodes: episodes(4), count: 4 })).toBe(
      'S1E3, S1E4, S1E5, S1E6 ne sont pas encore diffusés.',
    );
  });
});
