export type ToastMessages = {
  changeFailed: string;
  removed: string;
  undo: string;
  undoFailed: string;
  cascaded_one: string;
  cascaded_other: string;
  markedEpisode: string;
  markedMovie: string;
  dismiss: string;
  region: string;
};

export type MarkMessages = {
  episode: string;
  movie: string;
};

export const toastFr: ToastMessages = {
  changeFailed: 'La modification n’a pas pu être enregistrée. Réessaie.',
  removed: 'Retiré de ton suivi',
  undo: 'Annuler',
  undoFailed: 'Le titre n’a pas pu être remis dans ton suivi.',
  cascaded_one: '{{count}} épisode marqué vu',
  cascaded_other: '{{count}} épisodes marqués vus',
  markedEpisode: '{{title}} S{{season}} E{{episode}} marqué vu',
  markedMovie: '{{title}} marqué vu',
  dismiss: 'Fermer',
  region: 'Notifications',
};

export const toastEn: ToastMessages = {
  changeFailed: 'Your change couldn’t be saved. Try again.',
  removed: 'Removed from your lists',
  undo: 'Undo',
  undoFailed: 'The title couldn’t be put back on your lists.',
  cascaded_one: '{{count}} episode marked watched',
  cascaded_other: '{{count}} episodes marked watched',
  markedEpisode: '{{title}} S{{season}} E{{episode}} watched',
  markedMovie: '{{title}} watched',
  dismiss: 'Close',
  region: 'Notifications',
};

export const markFr: MarkMessages = {
  episode: 'Marquer S{{season}} E{{episode}}',
  movie: 'Marquer comme vu',
};

export const markEn: MarkMessages = {
  episode: 'Mark S{{season}} E{{episode}}',
  movie: 'Mark as watched',
};
