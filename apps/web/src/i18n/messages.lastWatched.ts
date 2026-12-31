export type LastWatchedMessages = {
  question: string;
  close: string;
  seasons: string;
  episode: string;
  included: string;
  choose: string;
  markUpTo: string;
  caughtUp: string;
  later: string;
};

export const lastWatchedFr: LastWatchedMessages = {
  question: 'Dernier épisode vu ?',
  close: 'Fermer',
  seasons: 'Saisons',
  episode: 'E{{episode}}',
  included: 'Inclus',
  choose: 'Choisis un épisode',
  markUpTo: 'Marquer jusqu’à S{{season}} E{{episode}}',
  caughtUp: 'Je suis à jour',
  later: 'Plus tard',
};

export const lastWatchedEn: LastWatchedMessages = {
  question: 'Last episode watched?',
  close: 'Close',
  seasons: 'Seasons',
  episode: 'E{{episode}}',
  included: 'Included',
  choose: 'Pick an episode',
  markUpTo: 'Mark up to S{{season}} E{{episode}}',
  caughtUp: 'I’m caught up',
  later: 'Later',
};
