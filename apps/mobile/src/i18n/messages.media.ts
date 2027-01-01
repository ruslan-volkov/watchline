export type MediaMessages = {
  mediaType: {
    movie: string;
    tv: string;
  };
  search: {
    placeholder: string;
    trending: string;
    emptyTitle: string;
    emptyBody: string;
    noResults: string;
    noResultsBody: string;
    failedTitle: string;
    failedBody: string;
    subtitle: string;
    adding: string;
    add: string;
    remove: string;
    removed: string;
  };
  mediaHero: {
    runtime: string;
    runtimeHours: string;
    runtimeMinutes: string;
    seasons_one: string;
    seasons_other: string;
    more: string;
    less: string;
  };
  media: {
    back: string;
    recommend: string;
    pause: string;
    resume: string;
    failedTitle: string;
    failedBody: string;
    notFoundTitle: string;
    notFoundBody: string;
    remove: string;
    removeTitle: string;
    removeBody: string;
    removeConfirm: string;
    downloadSeries: string;
    downloadMovie: string;
    yourRating: string;
    notRated: string;
    editRating: string;
    rate: string;
    episodesUnavailable: string;
    episodesNotSaved: string;
    episodesMarked_one: string;
    episodesMarked_other: string;
    earlierTitle: string;
    earlierBody_one: string;
    earlierBody_other: string;
    onlyThis: string;
    withEarlier: string;
    earlierSeasonBody_one: string;
    earlierSeasonBody_other: string;
    onlyThisSeason: string;
    seasonWithEarlier: string;
    recommendedTo: string;
    recommendationSent: string;
  };
  season: {
    mark: string;
    unmark: string;
    markSpecials: string;
    unmarkSpecials: string;
  };
  ratingSheet: {
    notesPlaceholder: string;
    save: string;
    skip: string;
  };
  ratingStars: {
    rate: string;
  };
  lastWatched: {
    question: string;
    season: string;
    choose: string;
    markUpTo: string;
    caughtUp: string;
    later: string;
  };
  statusSheet: {
    addAs: string;
  };
};

export const mediaFr: MediaMessages = {
  mediaType: {
    movie: 'Film',
    tv: 'Série',
  },
  search: {
    placeholder: 'Rechercher un film ou une série',
    trending: 'Tendances cette semaine',
    emptyTitle: 'Cherche un titre',
    emptyBody: 'Tape le nom d’un film ou d’une série pour l’ajouter à ton suivi.',
    noResults: 'Aucun résultat',
    noResultsBody: 'Essaie un autre nom — orthographe ou titre original.',
    failedTitle: 'Recherche indisponible',
    failedBody: 'La recherche n’a pas abouti. Vérifie ta connexion.',
    subtitle: '{{type}} · {{year}}',
    adding: 'Ajout en cours',
    add: 'Ajouter',
    remove: 'Retirer de mon suivi',
    removed: 'Retiré de ton suivi',
  },
  mediaHero: {
    runtime: '{{hours}}h {{minutes}}',
    runtimeHours: '{{hours}}h',
    runtimeMinutes: '{{minutes}} min',
    seasons_one: '{{count}} saison',
    seasons_other: '{{count}} saisons',
    more: 'Voir plus',
    less: 'Voir moins',
  },
  media: {
    back: 'Retour',
    recommend: 'Recommander à un ami',
    pause: 'Mettre en pause',
    resume: 'Reprendre',
    failedTitle: 'Fiche indisponible',
    failedBody: 'La fiche de ce titre n’a pas pu être chargée. Vérifie ta connexion.',
    notFoundTitle: 'Titre introuvable',
    notFoundBody:
      'Ce titre n’est pas disponible sur TMDB. S’il vient d’un ancien test, tu peux le retirer de ton suivi.',
    remove: 'Retirer de mon suivi',
    removeTitle: 'Retirer ce titre ?',
    removeBody: 'Il sera retiré de ton suivi et de ta watchlist.',
    removeConfirm: 'Retirer',
    downloadSeries: 'Télécharger la série',
    downloadMovie: 'Télécharger sur le NAS',
    yourRating: 'Ta note',
    notRated: 'Pas encore notée',
    editRating: 'Modifier',
    rate: 'Noter',
    episodesUnavailable: 'Épisodes indisponibles pour le moment.',
    episodesNotSaved: 'Épisodes non enregistrés',
    episodesMarked_one: '{{count}} épisode marqué vu',
    episodesMarked_other: '{{count}} épisodes marqués vus',
    earlierTitle: 'Épisodes précédents non vus',
    earlierBody_one:
      '{{count}} épisode avant S{{season}}E{{episode}} n’est pas vu. Que veux-tu marquer ?',
    earlierBody_other:
      '{{count}} épisodes avant S{{season}}E{{episode}} ne sont pas vus. Que veux-tu marquer ?',
    onlyThis: 'Seulement celui-ci',
    withEarlier: 'Celui-ci + les précédents',
    earlierSeasonBody_one:
      '{{count}} épisode avant la saison {{season}} n’est pas vu. Que veux-tu marquer ?',
    earlierSeasonBody_other:
      '{{count}} épisodes avant la saison {{season}} ne sont pas vus. Que veux-tu marquer ?',
    onlyThisSeason: 'Seulement cette saison',
    seasonWithEarlier: 'Cette saison + les précédents',
    recommendedTo: 'Recommandé à {{friends}} amis',
    recommendationSent: 'Recommandation envoyée',
  },
  season: {
    mark: 'Marquer la saison vue',
    unmark: 'Décocher la saison',
    markSpecials: 'Marquer les épisodes spéciaux vus',
    unmarkSpecials: 'Décocher les épisodes spéciaux',
  },
  ratingSheet: {
    notesPlaceholder: 'Une note ? (optionnel)',
    save: 'Enregistrer',
    skip: 'Passer',
  },
  ratingStars: {
    rate: 'Noter {{rating}} sur 5',
  },
  lastWatched: {
    question: 'Dernier épisode vu ?',
    season: 'S{{season}}',
    choose: 'Choisis un épisode',
    markUpTo: 'Marquer jusqu’à S{{season}}E{{episode}}',
    caughtUp: 'Je suis à jour',
    later: 'Plus tard',
  },
  statusSheet: {
    addAs: 'Ajouter comme…',
  },
};

export const mediaEn: MediaMessages = {
  mediaType: {
    movie: 'Movie',
    tv: 'Series',
  },
  search: {
    placeholder: 'Search for a movie or a series',
    trending: 'Trending this week',
    emptyTitle: 'Search for a title',
    emptyBody: 'Type the name of a movie or a series to add it to your lists.',
    noResults: 'No results',
    noResultsBody: 'Try another name: check the spelling, or use the original title.',
    failedTitle: 'Search unavailable',
    failedBody: 'The search didn’t go through. Check your connection.',
    subtitle: '{{type}} · {{year}}',
    adding: 'Adding',
    add: 'Add',
    remove: 'Remove from my lists',
    removed: 'Removed from your lists',
  },
  mediaHero: {
    runtime: '{{hours}}h {{minutes}}m',
    runtimeHours: '{{hours}}h',
    runtimeMinutes: '{{minutes}} min',
    seasons_one: '{{count}} season',
    seasons_other: '{{count}} seasons',
    more: 'See more',
    less: 'See less',
  },
  media: {
    back: 'Back',
    recommend: 'Recommend to a friend',
    pause: 'Pause',
    resume: 'Unpause',
    failedTitle: 'Page unavailable',
    failedBody: 'This title’s page couldn’t be loaded. Check your connection.',
    notFoundTitle: 'Title not found',
    notFoundBody:
      'This title isn’t available on TMDB. If it comes from an old test, you can remove it from your lists.',
    remove: 'Remove from my lists',
    removeTitle: 'Remove this title?',
    removeBody: 'It will be removed from your lists and your watchlist.',
    removeConfirm: 'Remove',
    downloadSeries: 'Download the series',
    downloadMovie: 'Download to the NAS',
    yourRating: 'Your rating',
    notRated: 'Not rated yet',
    editRating: 'Edit',
    rate: 'Rate',
    episodesUnavailable: 'Episodes aren’t available right now.',
    episodesNotSaved: 'Episodes not saved',
    episodesMarked_one: '{{count}} episode marked watched',
    episodesMarked_other: '{{count}} episodes marked watched',
    earlierTitle: 'Earlier episodes not watched',
    earlierBody_one:
      '{{count}} episode before S{{season}}E{{episode}} isn’t watched. What do you want to mark?',
    earlierBody_other:
      '{{count}} episodes before S{{season}}E{{episode}} aren’t watched. What do you want to mark?',
    onlyThis: 'Only this one',
    withEarlier: 'This one + the earlier ones',
    earlierSeasonBody_one:
      '{{count}} episode before Season {{season}} isn’t watched. What do you want to mark?',
    earlierSeasonBody_other:
      '{{count}} episodes before Season {{season}} aren’t watched. What do you want to mark?',
    onlyThisSeason: 'Only this season',
    seasonWithEarlier: 'This season + the earlier ones',
    recommendedTo: 'Recommended to {{friends}} friends',
    recommendationSent: 'Recommendation sent',
  },
  season: {
    mark: 'Mark the season watched',
    unmark: 'Unmark the season',
    markSpecials: 'Mark the specials watched',
    unmarkSpecials: 'Unmark the specials',
  },
  ratingSheet: {
    notesPlaceholder: 'A note? (optional)',
    save: 'Save',
    skip: 'Skip',
  },
  ratingStars: {
    rate: 'Rate {{rating}} out of 5',
  },
  lastWatched: {
    question: 'Last episode watched?',
    season: 'S{{season}}',
    choose: 'Pick an episode',
    markUpTo: 'Mark up to S{{season}}E{{episode}}',
    caughtUp: 'I’m caught up',
    later: 'Later',
  },
  statusSheet: {
    addAs: 'Add as…',
  },
};
