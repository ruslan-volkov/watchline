import type { LibraryFilter, LibrarySort, LibraryView } from '@watchline/domain';

export type LibraryMessages = {
  title: string;
  views: string;
  view: Record<LibraryView, string>;
  countSpoken_one: string;
  countSpoken_other: string;
  filterLabel: string;
  filter: Record<LibraryFilter, string>;
  sortBy: string;
  sort: Record<LibrarySort, string>;
  layoutLabel: string;
  layout: { posters: string; rows: string };
  showAs: { posters: string; rows: string };
  counters: string;
  episodes_one: string;
  episodes_other: string;
  series_one: string;
  series_other: string;
  movies_one: string;
  movies_other: string;
  average: string;
  noAverage: string;
  shown_one: string;
  shown_other: string;
  empty: Record<LibraryView, string>;
  emptyFiltered: Record<Exclude<LibraryFilter, 'all'>, string>;
  showAll: string;
  emptyLibrary: string;
  emptyLibraryHint: string;
  findTitle: string;
  loading: string;
  failed: string;
  retry: string;
  rated: string;
  unrated: string;
  seasonProgress: string;
  column: { title: string; status: string; progress: string; rating: string; year: string };
};

export const libraryFr: LibraryMessages = {
  title: 'Bibliothèque',
  views: 'Vues de la bibliothèque',
  view: {
    watching: 'En cours',
    plan: 'À voir',
    completed: 'Vus',
    dropped: 'Abandonnés',
    paused: 'En pause',
    everything: 'Tout',
  },
  countSpoken_one: '{{count}} titre',
  countSpoken_other: '{{count}} titres',
  filterLabel: 'Afficher',
  filter: { all: 'Tout', movie: 'Films', tv: 'Séries' },
  sortBy: 'Trier par',
  sort: {
    changed: 'Dernière modification',
    title: 'Titre',
    year: 'Année',
    rating: 'Note',
    status: 'Statut',
  },
  layoutLabel: 'Afficher en',
  layout: { posters: 'Affiches', rows: 'Lignes' },
  showAs: { posters: 'Afficher en affiches', rows: 'Afficher en lignes' },
  counters: 'Tes compteurs',
  episodes_one: '{{count}} épisode',
  episodes_other: '{{count}} épisodes',
  series_one: '{{count}} série',
  series_other: '{{count}} séries',
  movies_one: '{{count}} film',
  movies_other: '{{count}} films',
  average: 'note moyenne {{rating}}',
  noAverage: 'pas encore de note',
  shown_one: '{{count}} titre affiché',
  shown_other: '{{count}} titres affichés',
  empty: {
    watching: 'Rien en cours. Un titre que tu commences à regarder s’affiche ici.',
    plan: 'Rien à voir pour l’instant. Les titres que tu comptes regarder s’affichent ici.',
    completed: 'Rien de vu pour l’instant. Les titres que tu termines s’affichent ici.',
    dropped: 'Rien d’abandonné. Les titres que tu arrêtes avant la fin s’affichent ici.',
    paused: 'Rien en pause. Les titres que tu mets de côté pour plus tard s’affichent ici.',
    everything: 'Rien ici pour l’instant.',
  },
  emptyFiltered: {
    movie: 'Aucun film dans « {{view}} ».',
    tv: 'Aucune série dans « {{view}} ».',
  },
  showAll: 'Tout afficher',
  emptyLibrary: 'Ta bibliothèque est vide.',
  emptyLibraryHint: 'Cherche un film ou une série et ajoute-le à ton suivi.',
  findTitle: 'Chercher un titre',
  loading: 'Chargement de ta bibliothèque…',
  failed: 'Ta bibliothèque n’a pas pu être chargée.',
  retry: 'Réessayer',
  rated: 'Noté {{rating}} sur 5',
  unrated: 'Pas noté',
  seasonProgress: 'S{{season}} · {{watched}}/{{total}}',
  column: {
    title: 'Titre',
    status: 'Statut',
    progress: 'Progression',
    rating: 'Note',
    year: 'Année',
  },
};

export const libraryEn: LibraryMessages = {
  title: 'Library',
  views: 'Library views',
  view: {
    watching: 'Now watching',
    plan: 'Plan to watch',
    completed: 'Completed',
    dropped: 'Dropped',
    paused: 'Paused',
    everything: 'Everything',
  },
  countSpoken_one: '{{count}} title',
  countSpoken_other: '{{count}} titles',
  filterLabel: 'Show',
  filter: { all: 'All', movie: 'Movies', tv: 'Series' },
  sortBy: 'Sort by',
  sort: {
    changed: 'Last change',
    title: 'Title',
    year: 'Year',
    rating: 'Rating',
    status: 'Status',
  },
  layoutLabel: 'Show as',
  layout: { posters: 'Posters', rows: 'Rows' },
  showAs: { posters: 'Show as posters', rows: 'Show as rows' },
  counters: 'Your counters',
  episodes_one: '{{count}} episode',
  episodes_other: '{{count}} episodes',
  series_one: '{{count}} series',
  series_other: '{{count}} series',
  movies_one: '{{count}} movie',
  movies_other: '{{count}} movies',
  average: 'average rating {{rating}}',
  noAverage: 'no rating yet',
  shown_one: '{{count}} title shown',
  shown_other: '{{count}} titles shown',
  empty: {
    watching: 'Nothing in progress. A title you start watching shows here.',
    plan: 'Nothing planned yet. Titles you mean to watch show here.',
    completed: 'Nothing completed yet. Titles you finish show here.',
    dropped: 'Nothing dropped. Titles you stop before the end show here.',
    paused: 'Nothing paused. Titles you set aside to come back to show here.',
    everything: 'Nothing here yet.',
  },
  emptyFiltered: {
    movie: 'No movies in “{{view}}”.',
    tv: 'No series in “{{view}}”.',
  },
  showAll: 'Show all',
  emptyLibrary: 'Your Library is empty.',
  emptyLibraryHint: 'Find a movie or a series and add it to your lists.',
  findTitle: 'Find a title',
  loading: 'Loading your Library…',
  failed: 'Your Library couldn’t be loaded.',
  retry: 'Try again',
  rated: 'Rated {{rating}} out of 5',
  unrated: 'Not rated',
  seasonProgress: 'S{{season}} · {{watched}}/{{total}}',
  column: {
    title: 'Title',
    status: 'Status',
    progress: 'Progress',
    rating: 'Rating',
    year: 'Year',
  },
};
