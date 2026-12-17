import type { Ionicons } from '@expo/vector-icons';

import type { FriendProfile, FriendLink } from '@watchline/client';

import { i18n } from '@/lib/i18n';

export type ActivityCode = 'watching' | 'hidden' | 'idle';

export function activityCode(
  watchingTitle: string | null,
  profile: FriendProfile | null,
): ActivityCode {
  if (watchingTitle) return 'watching';
  if (profile?.activity_visible === false) return 'hidden';
  return 'idle';
}

export function activityLine(watchingTitle: string | null, profile: FriendProfile | null): string {
  const code = activityCode(watchingTitle, profile);
  return i18n.t(`activity.${code}`, { title: watchingTitle });
}

export interface EmptyCopy {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
}

type EmptyCase = 'stranger' | 'pending' | 'hiddenEmpty' | 'nothingYet';

const EMPTY_ICONS: Record<EmptyCase, EmptyCopy['icon']> = {
  stranger: 'person-add-outline',
  pending: 'hourglass-outline',
  hiddenEmpty: 'eye-off-outline',
  nothingYet: 'film-outline',
};

function emptyCase(link: FriendLink | undefined): EmptyCase {
  if (!link) return 'stranger';
  if (link.relation !== 'friend') return 'pending';
  if (link.profile?.activity_visible === false) return 'hiddenEmpty';
  return 'nothingYet';
}

export function emptyActivityCopy(link: FriendLink | undefined, name: string): EmptyCopy {
  const key = emptyCase(link);
  return {
    icon: EMPTY_ICONS[key],
    title: i18n.t(`activity.${key}.title`),
    message: i18n.t(`activity.${key}.message`, { name }),
  };
}
