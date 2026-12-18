export type ListsMessages = {
  lists: {
    addTitle: string;
    searchTitle: string;
    section: string;
    loading: string;
  };
  mark: {
    episode: string;
    movie: string;
    next: string;
  };
  catchUpRow: {
    pause: string;
    pauseShort: string;
  };
  home: {
    emptyTitle: string;
    emptyBody: string;
    listView: string;
    calendarView: string;
    calendarEmpty: string;
    catchUp: string;
    undated: string;
    nothing: string;
    paused: string;
  };
  watchlist: {
    all: string;
    movies: string;
    series: string;
    emptyTitle: string;
    emptyBody: string;
  };
  library: {
    recent: string;
    bestRated: string;
    az: string;
    completed: string;
    dropped: string;
    counters: {
      movies: string;
      series: string;
      episodes: string;
      average: string;
      watching: string;
      planToWatch: string;
      dropped: string;
    };
    average: string;
    noAverage: string;
    unrated: string;
    emptyCompletedTitle: string;
    emptyCompletedBody: string;
    emptyDroppedTitle: string;
    emptyDroppedBody: string;
  };
  paused: {
    title: string;
    emptyTitle: string;
    emptyBody: string;
    resume: string;
  };
};

export const listsFr: ListsMessages = {
  lists: {
    addTitle: 'Ajouter un titre',
    searchTitle: 'Rechercher un titre',
    section: '{{title}} · {{total}}',
    loading: 'Chargement',
  },
  mark: {
    episode: 'Marquer cet épisode vu',
    movie: 'Marquer comme vu',
    next: 'Marquer S{{season}}E{{episode}} vu',
  },
  catchUpRow: {
    pause: 'Mettre en pause',
    pauseShort: 'Pause',
  },
  home: {
    emptyTitle: "Rien à l'horizon",
    emptyBody: 'Ajoute des titres et retrouve ici leurs prochaines sorties, groupées par échéance.',
    listView: 'Vue liste',
    calendarView: 'Vue calendrier',
    calendarEmpty: 'Rien dans ton calendrier pour l’instant.',
    catchUp: 'À rattraper',
    undated: 'Pas encore daté',
    nothing: 'Rien à rattraper ni à l’horizon pour l’instant.',
    paused: 'Mis en pause',
  },
  watchlist: {
    all: 'Tout',
    movies: 'Films',
    series: 'Séries',
    emptyTitle: 'Ta watchlist est vide',
    emptyBody: 'Garde ici les films et séries que tu veux voir — tu les retrouveras au bon moment.',
  },
  library: {
    recent: 'Récent',
    bestRated: 'Mieux notés',
    az: 'A-Z',
    completed: 'Vus',
    dropped: 'Abandonné',
    counters: {
      movies: 'films vus',
      series: 'séries vues',
      episodes: 'épisodes vus',
      average: 'note moy.',
      watching: 'en cours',
      planToWatch: 'à voir',
      dropped: 'abandonnés',
    },
    average: '{{value, number(minimumFractionDigits: 1; maximumFractionDigits: 1)}}',
    noAverage: '—',
    unrated: 'Non notée',
    emptyCompletedTitle: "Aucun historique pour l'instant",
    emptyCompletedBody: 'Marque un titre comme vu et il rejoindra ta bibliothèque, avec ta note.',
    emptyDroppedTitle: "Rien d'abandonné",
    emptyDroppedBody: 'Un titre que tu abandonnes reste ici, avec ta progression.',
  },
  paused: {
    title: 'En pause',
    emptyTitle: 'Rien en pause',
    emptyBody:
      'Mets un titre de côté (glisse-le vers la gauche dans « À rattraper ») pour le retrouver ici.',
    resume: 'Reprendre',
  },
};

export const listsEn: ListsMessages = {
  lists: {
    addTitle: 'Add a title',
    searchTitle: 'Search for a title',
    section: '{{title}} · {{total}}',
    loading: 'Loading',
  },
  mark: {
    episode: 'Mark this episode watched',
    movie: 'Mark as watched',
    next: 'Mark S{{season}}E{{episode}} watched',
  },
  catchUpRow: {
    pause: 'Pause',
    pauseShort: 'Pause',
  },
  home: {
    emptyTitle: 'Nothing on the horizon',
    emptyBody: 'Add titles to see their upcoming releases here, grouped by when they come out.',
    listView: 'List view',
    calendarView: 'Calendar view',
    calendarEmpty: 'Nothing in your calendar yet.',
    catchUp: 'Catch-up',
    undated: 'Not dated yet',
    nothing: 'Nothing to catch up on or on the horizon yet.',
    paused: 'Paused',
  },
  watchlist: {
    all: 'All',
    movies: 'Movies',
    series: 'Series',
    emptyTitle: 'Your watchlist is empty',
    emptyBody:
      'Keep the movies and series you want to see here: you’ll find them at the right time.',
  },
  library: {
    recent: 'Recent',
    bestRated: 'Top rated',
    az: 'A-Z',
    completed: 'Completed',
    dropped: 'Dropped',
    counters: {
      movies: 'movies watched',
      series: 'series watched',
      episodes: 'episodes watched',
      average: 'avg. rating',
      watching: 'watching',
      planToWatch: 'plan to watch',
      dropped: 'dropped',
    },
    average: '{{value, number(minimumFractionDigits: 1; maximumFractionDigits: 1)}}',
    noAverage: '—',
    unrated: 'Not rated',
    emptyCompletedTitle: 'No history yet',
    emptyCompletedBody: 'Mark a title as watched and it joins your library, with your rating.',
    emptyDroppedTitle: 'Nothing dropped',
    emptyDroppedBody: 'A title you drop stays here, with your progress.',
  },
  paused: {
    title: 'Paused',
    emptyTitle: 'Nothing paused',
    emptyBody: 'Set a title aside (swipe it left in “Catch-up”) to find it here.',
    resume: 'Unpause',
  },
};
