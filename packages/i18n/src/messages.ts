import type { Language } from './language';

// The messages both apps share, keyed by the codes @watchline/domain returns:
//   status.<watch_status>                t(`status.${status}`)
//   release.<ReleaseLine kind>           t(`release.${line.kind}`, line)
//   progress.<SeriesProgressLine kind>   t(`progress.${line.kind}`, line)
//   season.specials                      the title of a Series' Specials (Season 0)
//   username.taken                       a Username another User holds (isUsernameTaken)
//   entryError.<EntryErrorCode kind>     t(`entryError.${code.kind}`, code)
// Plurals follow i18next's suffixes (`_zero`, `_one`, `_other`) on `count`. Dates and Episode
// lists go through the formatters in ./formatters.

/** The French messages, word for word what the phone showed before they moved here. */
export const fr = {
  status: {
    plan_to_watch: 'À voir',
    watching: 'En cours',
    completed: 'Vu',
    dropped: 'Abandonné',
  },
  release: {
    unannounced: 'Date non annoncée',
    releasesOn: 'Sortie le {{date, longDate}}',
    releasesToday: "Sort aujourd'hui",
    releasedOn: 'Sorti le {{date, longDate}}',
    premiere: 'Première le {{date, longDate}}',
    premiereUnannounced: 'Date non annoncée',
    returns: 'Reprise le {{date, longDate}} · saison {{season}}',
    nextEpisode: 'Prochain épisode le {{date, longDate}} · S{{season}}E{{episode}}',
    ended: 'Terminée',
    endedLastEpisodeOn: 'Terminée · dernier épisode le {{date, longDate}}',
    canceled: 'Annulée',
    canceledLastEpisodeOn: 'Annulée · dernier épisode le {{date, longDate}}',
    undatedReturn: 'Suite non datée',
    undatedReturnLastEpisodeOn: 'Suite non datée · dernier épisode le {{date, longDate}}',
    lastEpisodeOn: 'Dernier épisode le {{date, longDate}}',
  },
  progress: {
    next: 'Prochain : S{{season}}E{{episode}}',
    upToDate: 'À jour',
    counts: '{{watched}}/{{total}}',
  },
  season: {
    specials: 'Épisodes spéciaux',
  },
  entryError: {
    not_aired_one: '{{episodes, episodeList}} n’est pas encore diffusé.',
    not_aired_other: '{{episodes, episodeList}} ne sont pas encore diffusés.',
    not_all_aired_zero:
      'Aucun épisode n’est encore diffusé : la série ne peut pas encore être marquée vue.',
    not_all_aired_one:
      '{{episodes, episodeList(max: 3)}} n’est pas encore diffusé : la série ne peut pas encore être marquée vue.',
    not_all_aired_other:
      '{{episodes, episodeList(max: 3)}} ne sont pas encore diffusés : la série ne peut pas encore être marquée vue.',
    not_in_catalogue: 'Cet épisode n’est plus au catalogue. Rouvre la fiche pour la mettre à jour.',
    not_synced:
      'Les épisodes de ce titre ne sont pas encore disponibles. Réessaie dans un instant.',
    entry_not_found: 'Ce titre n’est plus dans ton suivi.',
    unknown: 'Impossible d’enregistrer pour le moment. Réessaie dans un instant.',
    /** The tail of a shortened Episode list: `{{episodes}}` are the ones shown. */
    andMore_one: '{{episodes}} et {{count}} autre',
    andMore_other: '{{episodes}} et {{count}} autres',
  },
  username: {
    /** The database refused the Username: another User holds it, in any case. */
    taken: 'Ce pseudo est déjà pris',
  },
};

/** The shape every Language's messages share: a key missing from one is a type error. */
export type SharedMessages = {
  [Group in keyof typeof fr]: Record<keyof (typeof fr)[Group], string>;
};

export const en: SharedMessages = {
  status: {
    plan_to_watch: 'Plan to watch',
    watching: 'Watching',
    completed: 'Completed',
    dropped: 'Dropped',
  },
  release: {
    unannounced: 'Date not announced',
    releasesOn: 'Out {{date, longDate}}',
    releasesToday: 'Out today',
    releasedOn: 'Released {{date, longDate}}',
    premiere: 'Premieres {{date, longDate}}',
    premiereUnannounced: 'Date not announced',
    returns: 'Returns {{date, longDate}} · season {{season}}',
    nextEpisode: 'Next episode {{date, longDate}} · S{{season}}E{{episode}}',
    ended: 'Ended',
    endedLastEpisodeOn: 'Ended · last episode {{date, longDate}}',
    canceled: 'Canceled',
    canceledLastEpisodeOn: 'Canceled · last episode {{date, longDate}}',
    undatedReturn: 'Next season not dated',
    undatedReturnLastEpisodeOn: 'Next season not dated · last episode {{date, longDate}}',
    lastEpisodeOn: 'Last episode {{date, longDate}}',
  },
  progress: {
    next: 'Next: S{{season}}E{{episode}}',
    upToDate: 'Up to date',
    counts: '{{watched}}/{{total}}',
  },
  season: {
    specials: 'Specials',
  },
  entryError: {
    not_aired_one: '{{episodes, episodeList}} hasn’t aired yet.',
    not_aired_other: '{{episodes, episodeList}} haven’t aired yet.',
    not_all_aired_zero: 'No episode has aired yet: the series can’t be marked completed for now.',
    not_all_aired_one:
      '{{episodes, episodeList(max: 3)}} hasn’t aired yet: the series can’t be marked completed for now.',
    not_all_aired_other:
      '{{episodes, episodeList(max: 3)}} haven’t aired yet: the series can’t be marked completed for now.',
    not_in_catalogue: 'This episode is no longer in the catalogue. Reopen the page to update it.',
    not_synced: 'This title’s episodes aren’t available yet. Try again in a moment.',
    entry_not_found: 'This title is no longer on your lists.',
    unknown: 'Couldn’t save right now. Try again in a moment.',
    andMore_one: '{{episodes}} and {{count}} more',
    andMore_other: '{{episodes}} and {{count}} more',
  },
  username: {
    taken: 'This username is already taken',
  },
};

/** The namespace the shared messages are registered under, in both apps. */
export const SHARED_NAMESPACE = 'shared' as const;

/** The shared messages of every Language, as i18next resources. */
export const sharedResources = {
  fr: { [SHARED_NAMESPACE]: fr },
  en: { [SHARED_NAMESPACE]: en },
} satisfies Record<Language, Record<typeof SHARED_NAMESPACE, SharedMessages>>;
