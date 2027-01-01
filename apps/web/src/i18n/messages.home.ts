export type HomeMessages = {
  today: string;
  outToday_one: string;
  outToday_other: string;
  nothingToday: string;
  nextUp: string;
  showAllToday: string;
  showFewer: string;
  alsoOutNow: string;
  outNow: string;
  comingUp: string;
  nothingComing: string;
  trending: string;
  later: string;
  laterCount_one: string;
  laterCount_other: string;
  titles_one: string;
  titles_other: string;
  showMoreOfDay_one: string;
  showMoreOfDay_other: string;
  undated: string;
  catchUp: string;
  showAll: string;
  loading: string;
  failed: string;
  retry: string;
  invitation: string;
  added: string;
  addedCount_one: string;
  addedCount_other: string;
  open: string;
  yesterday: string;
  daysAgo_one: string;
  daysAgo_other: string;
  tomorrow: string;
  inDays_one: string;
  inDays_other: string;
  seasonProgress: string;
  seriesProgress: string;
  viewAs: string;
  viewList: string;
  viewMonth: string;
  shownAsList: string;
  shownByMonth: string;
  byMonth: string;
  nothingDated: string;
  monthsBack: string;
  monthsOn: string;
  monthRange: string;
  showEarlierMonths_one: string;
  showEarlierMonths_other: string;
  hideEarlierMonths: string;
};

export const homeFr: HomeMessages = {
  today: 'Aujourd’hui',
  outToday_one: '{{count}} sortie aujourd’hui',
  outToday_other: '{{count}} sorties aujourd’hui',
  nothingToday: 'Rien de nouveau aujourd’hui.',
  nextUp: 'Ensuite : {{title}}, {{date}}.',
  showAllToday: 'Voir les {{count}} sorties du jour',
  showFewer: 'Voir moins',
  alsoOutNow: 'Aussi sortis',
  outNow: 'Déjà sortis',
  comingUp: 'À venir',
  nothingComing: 'Rien de daté à venir dans ton suivi.',
  trending: 'Tendances',
  later: 'Plus tard',
  laterCount_one: '{{count}} de plus',
  laterCount_other: '{{count}} de plus',
  titles_one: '{{count}} titre',
  titles_other: '{{count}} titres',
  showMoreOfDay_one: 'Voir {{count}} titre de plus ce jour-là',
  showMoreOfDay_other: 'Voir {{count}} titres de plus ce jour-là',
  undated: 'Pas encore daté',
  catchUp: 'À rattraper',
  showAll: 'Voir les {{count}}',
  loading: 'Chargement de ton accueil…',
  failed: 'Ton accueil n’a pas pu être chargé.',
  retry: 'Réessayer',
  added: '{{title}} est dans ton suivi',
  addedCount_one: '{{count}} titre dans ton suivi',
  addedCount_other: '{{count}} titres dans ton suivi',
  open: 'Voir mon accueil',
  invitation: 'Ajoute ce que tu regardes, et cette page se remplit de la suite.',
  yesterday: 'Hier',
  daysAgo_one: 'Il y a {{count}} jour',
  daysAgo_other: 'Il y a {{count}} jours',
  tomorrow: 'Demain',
  inDays_one: 'Dans {{count}} jour',
  inDays_other: 'Dans {{count}} jours',
  seasonProgress: 'Saison {{season}} : {{watched}} épisodes vus sur {{total}}',
  seriesProgress: '{{watched}} épisodes vus sur {{total}}',
  viewAs: 'Afficher l’accueil en',
  viewList: 'Liste',
  viewMonth: 'Mois',
  shownAsList: 'Accueil en liste',
  shownByMonth: 'Accueil par mois',
  byMonth: 'Mois par mois',
  nothingDated: 'Rien n’est encore daté dans ton suivi.',
  monthsBack: 'Six mois plus tôt',
  monthsOn: 'Six mois plus tard',
  monthRange: '{{from}} à {{to}}',
  showEarlierMonths_one: 'Voir {{count}} mois précédent',
  showEarlierMonths_other: 'Voir les {{count}} mois précédents',
  hideEarlierMonths: 'Masquer les mois précédents',
};

export const homeEn: HomeMessages = {
  today: 'Today',
  outToday_one: '{{count}} out today',
  outToday_other: '{{count}} out today',
  nothingToday: 'Nothing new is out today.',
  nextUp: 'Next: {{title}}, {{date}}.',
  showAllToday: 'Show all {{count}} out today',
  showFewer: 'Show fewer',
  alsoOutNow: 'Also out now',
  outNow: 'Out now',
  comingUp: 'Coming up',
  nothingComing: 'Nothing on your lists has a date ahead yet.',
  trending: 'Trending',
  later: 'Later',
  laterCount_one: '{{count}} more',
  laterCount_other: '{{count}} more',
  titles_one: '{{count}} title',
  titles_other: '{{count}} titles',
  showMoreOfDay_one: 'Show {{count}} more title from this day',
  showMoreOfDay_other: 'Show {{count}} more titles from this day',
  undated: 'Not dated yet',
  catchUp: 'Catch up',
  showAll: 'Show all {{count}}',
  loading: 'Loading your Home…',
  failed: 'Your Home couldn’t be loaded.',
  retry: 'Try again',
  added: 'You’re tracking {{title}}',
  addedCount_one: 'You’re tracking {{count}} title',
  addedCount_other: 'You’re tracking {{count}} titles',
  open: 'See my Home',
  invitation: 'Add what you’re watching, and this page fills with what’s next.',
  yesterday: 'Yesterday',
  daysAgo_one: '{{count}} day ago',
  daysAgo_other: '{{count}} days ago',
  tomorrow: 'Tomorrow',
  inDays_one: 'In {{count}} day',
  inDays_other: 'In {{count}} days',
  seasonProgress: 'Season {{season}}: {{watched}} of {{total}} episodes watched',
  seriesProgress: '{{watched}} of {{total}} episodes watched',
  viewAs: 'Show Home as',
  viewList: 'List',
  viewMonth: 'Months',
  shownAsList: 'Home as a list',
  shownByMonth: 'Home by month',
  byMonth: 'Month by month',
  nothingDated: 'Nothing on your lists has a date yet.',
  monthsBack: 'Six months back',
  monthsOn: 'Six months on',
  monthRange: '{{from}} to {{to}}',
  showEarlierMonths_one: 'Show {{count}} earlier month',
  showEarlierMonths_other: 'Show {{count}} earlier months',
  hideEarlierMonths: 'Hide earlier months',
};
