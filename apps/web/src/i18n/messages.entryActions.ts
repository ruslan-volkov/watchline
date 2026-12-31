export type EntryActionsMessages = {
  more: string;
  moveTo: string;
  pause: string;
  resume: string;
  remove: string;
  paused: string;
  pausedTitle: string;
  resumedTitle: string;
  notOut: string;
};

export const entryActionsFr: EntryActionsMessages = {
  more: 'Plus d’actions pour {{title}}',
  moveTo: 'Déplacer dans « {{status}} »',
  pause: 'Mettre en pause',
  resume: 'Reprendre',
  remove: 'Retirer de mes listes',
  paused: 'En pause',
  pausedTitle: '{{title}} mis en pause',
  resumedTitle: '{{title}} repris',
  notOut: 'Pas encore sorti',
};

export const entryActionsEn: EntryActionsMessages = {
  more: 'More for {{title}}',
  moveTo: 'Move to {{status}}',
  pause: 'Pause',
  resume: 'Resume',
  remove: 'Remove from my lists',
  paused: 'Paused',
  pausedTitle: '{{title}} paused',
  resumedTitle: '{{title}} resumed',
  notOut: 'Not out yet',
};
