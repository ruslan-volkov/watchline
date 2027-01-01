export type YourEntryMessages = {
  heading: string;
  ofEpisodes_one: string;
  ofEpisodes_other: string;
  next: string;
  nextEpisode: string;
  rate: string;
  rated: string;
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
  ofEpisodes_one: 'sur {{count}} épisode',
  ofEpisodes_other: 'sur {{count}} épisodes',
  next: 'Prochain :',
  nextEpisode: 'Prochain épisode',
  rate: 'Noter',
  rated: 'Ta note : {{rating}} sur 5',
  episode: 'S{{season}} E{{episode}}',
  episodeTitled: 'S{{season}} E{{episode}} · {{title}}',
  upToDate: 'À jour',
  rating: 'Ta note',
  ratingValue: '{{rating}} sur 5',
  notRated: 'Pas encore noté',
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
  ofEpisodes_one: 'of {{count}} episode',
  ofEpisodes_other: 'of {{count}} episodes',
  next: 'Next:',
  nextEpisode: 'Next episode',
  rate: 'Rate',
  rated: 'Your rating: {{rating}} out of 5',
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
