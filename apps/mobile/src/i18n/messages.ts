import type { Language } from '@watchline/i18n';

import { type AccountMessages, accountEn, accountFr } from './messages.account';
import { type ListsMessages, listsEn, listsFr } from './messages.lists';
import { type MediaMessages, mediaEn, mediaFr } from './messages.media';
import { type NasMessages, nasEn, nasFr } from './messages.nas';
import { type SocialMessages, socialEn, socialFr } from './messages.social';

export const MOBILE_NAMESPACE = 'mobile' as const;

export type MobileMessages = AccountMessages &
  ListsMessages &
  MediaMessages &
  SocialMessages &
  NasMessages;

const fr: MobileMessages = { ...accountFr, ...listsFr, ...mediaFr, ...socialFr, ...nasFr };
const en: MobileMessages = { ...accountEn, ...listsEn, ...mediaEn, ...socialEn, ...nasEn };

export const mobileResources = {
  fr: { [MOBILE_NAMESPACE]: fr },
  en: { [MOBILE_NAMESPACE]: en },
} satisfies Record<Language, Record<typeof MOBILE_NAMESPACE, MobileMessages>>;
