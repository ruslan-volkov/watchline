import type { Ionicons } from '@expo/vector-icons';

import type { FriendProfile, FriendLink } from '@watchline/client';

export function activityLine(watchingTitle: string | null, profile: FriendProfile | null): string {
  if (watchingTitle) return `Regarde ${watchingTitle}`;
  if (profile?.activity_visible === false) return 'Activité masquée';
  return 'Rien en cours';
}

export interface EmptyCopy {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
}

export function emptyActivityCopy(link: FriendLink | undefined, name: string): EmptyCopy {
  if (!link) {
    return {
      icon: 'person-add-outline',
      title: 'Pas encore ami',
      message: `Ajoute ${name} pour voir son activité.`,
    };
  }
  if (link.relation !== 'friend') {
    return {
      icon: 'hourglass-outline',
      title: 'Demande en attente',
      message: 'Son activité apparaîtra dès que la demande sera acceptée.',
    };
  }
  if (link.profile?.activity_visible === false) {
    return {
      icon: 'eye-off-outline',
      title: 'Activité masquée',
      message: `${name} ne partage pas son activité.`,
    };
  }
  return {
    icon: 'film-outline',
    title: 'Rien pour l’instant',
    message: `${name} n’a encore rien ajouté à son suivi.`,
  };
}
