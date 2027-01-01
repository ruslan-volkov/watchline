export type SearchMessages = {
  label: string;
  placeholder: string;
  trending: string;
  results: string;
  loading: string;
  failed: string;
  retry: string;
  noResults: string;
  noResultsHint: string;
  found_one: string;
  found_other: string;
  movie: string;
  series: string;
  track: string;
  trackAs: string;
  remove: string;
  trendingLoading: string;
  trendingFailed: string;
  trendingEmpty: string;
  trendingEmptyHint: string;
  trendingFound_one: string;
  trendingFound_other: string;
  statusOf: string;
  notAllOut: string;
  added: string;
  moved: string;
};

export const searchFr: SearchMessages = {
  label: 'Rechercher',
  placeholder: 'Rechercher',
  trending: 'Tendances cette semaine',
  results: 'Résultats pour « {{query}} »',
  loading: 'Recherche…',
  failed: 'La recherche n’a pas abouti.',
  retry: 'Réessayer',
  noResults: 'Aucun résultat',
  noResultsHint: 'Essaie un autre nom : orthographe ou titre original.',
  found_one: '{{count}} résultat',
  found_other: '{{count}} résultats',
  movie: 'Film',
  series: 'Série',
  track: 'Suivre',
  trackAs: 'Suivre {{title}} comme…',
  remove: 'Retirer {{title}} de ton suivi',
  trendingLoading: 'Chargement des tendances…',
  trendingFailed: 'Les tendances n’ont pas pu être chargées.',
  trendingEmpty: 'Rien en tendance pour l’instant',
  trendingEmptyHint: 'Cherche un titre avec le champ de recherche.',
  trendingFound_one: '{{count}} titre en tendance',
  trendingFound_other: '{{count}} titres en tendance',
  statusOf: 'Statut de {{title}}',
  notAllOut: 'Pas encore tout sorti',
  added: 'Ajouté dans « {{status}} »',
  moved: 'Déplacé dans « {{status}} »',
};

export const searchEn: SearchMessages = {
  label: 'Search',
  placeholder: 'Search',
  trending: 'Trending this week',
  results: 'Results for “{{query}}”',
  loading: 'Searching…',
  failed: 'The search didn’t go through.',
  retry: 'Try again',
  noResults: 'No results',
  noResultsHint: 'Try another name: check the spelling, or use the original title.',
  found_one: '{{count}} result',
  found_other: '{{count}} results',
  movie: 'Movie',
  series: 'Series',
  track: 'Track',
  trackAs: 'Track {{title}} as…',
  remove: 'Remove {{title}} from your lists',
  trendingLoading: 'Loading what’s trending…',
  trendingFailed: 'What’s trending couldn’t be loaded.',
  trendingEmpty: 'Nothing is trending right now',
  trendingEmptyHint: 'Look for a title with the search field.',
  trendingFound_one: '{{count}} title trending',
  trendingFound_other: '{{count}} titles trending',
  statusOf: 'Status of {{title}}',
  notAllOut: 'Not all out yet',
  added: 'Added as {{status}}',
  moved: 'Moved to {{status}}',
};
