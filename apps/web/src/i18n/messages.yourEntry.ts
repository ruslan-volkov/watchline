export type YourEntryMessages = {
  heading: string;
  notTracked: string;
  add: string;
  addHint: string;
  ofEpisodes_one: string;
  ofEpisodes_other: string;
  nextEpisode: string;
  episode: string;
  episodeTitled: string;
  upToDate: string;
  rating: string;
  ratingValue: string;
  notRated: string;
  ratingHint: string;
  clearRating: string;
  notes: string;
  notesOf: string;
  notesPlaceholder: string;
  saveNotes: string;
  notesSaved: string;
  notesFailed: string;
};

export const yourEntryFr: YourEntryMessages = {
  heading: 'Ton suivi',
  notTracked: 'Pas dans tes listes',
  add: 'Ajouter à mes listes',
  addHint: 'Choisis un statut et le titre rejoint tes listes. Tu peux le changer quand tu veux.',
  ofEpisodes_one: 'sur {{count}} épisode',
  ofEpisodes_other: 'sur {{count}} épisodes',
  nextEpisode: 'Prochain épisode',
  episode: 'S{{season}} E{{episode}}',
  episodeTitled: 'S{{season}} E{{episode}} · {{title}}',
  upToDate: 'À jour',
  rating: 'Ta note',
  ratingValue: '{{rating}} sur 5',
  notRated: 'Pas encore notée',
  ratingHint: 'Les flèches la changent d’un demi-point, Suppr l’efface.',
  clearRating: 'Effacer la note',
  notes: 'Notes',
  notesOf: 'Notes sur {{title}}',
  notesPlaceholder: 'Qu’en as-tu pensé ?',
  saveNotes: 'Enregistrer les notes',
  notesSaved: 'Notes enregistrées',
  notesFailed: 'Les notes n’ont pas été enregistrées. Réessaie.',
};

export const yourEntryEn: YourEntryMessages = {
  heading: 'Your entry',
  notTracked: 'Not on your lists',
  add: 'Add to my lists',
  addHint: 'Pick a status and it joins your lists. You can change it any time.',
  ofEpisodes_one: 'of {{count}} episode',
  ofEpisodes_other: 'of {{count}} episodes',
  nextEpisode: 'Next episode',
  episode: 'S{{season}} E{{episode}}',
  episodeTitled: 'S{{season}} E{{episode}} · {{title}}',
  upToDate: 'Up to date',
  rating: 'Your rating',
  ratingValue: '{{rating}} out of 5',
  notRated: 'Not rated yet',
  ratingHint: 'Arrow keys change it by half a point, Delete clears it.',
  clearRating: 'Clear rating',
  notes: 'Notes',
  notesOf: 'Notes on {{title}}',
  notesPlaceholder: 'What did you think?',
  saveNotes: 'Save notes',
  notesSaved: 'Notes saved',
  notesFailed: 'Your notes weren’t saved. Try again.',
};
