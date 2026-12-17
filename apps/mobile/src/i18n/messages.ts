import type { Language } from '@watchline/i18n';

import { type AccountMessages, accountEn, accountFr } from './messages.account';
import { type ListsMessages, listsEn, listsFr } from './messages.lists';
import { type MediaMessages, mediaEn, mediaFr } from './messages.media';

export const MOBILE_NAMESPACE = 'mobile' as const;

export type MobileMessages = AccountMessages & ListsMessages & MediaMessages;

const fr: MobileMessages = { ...accountFr, ...listsFr, ...mediaFr };
const en: MobileMessages = { ...accountEn, ...listsEn, ...mediaEn };

export const mobileResources = {
  fr: { [MOBILE_NAMESPACE]: fr },
  en: { [MOBILE_NAMESPACE]: en },
} satisfies Record<Language, Record<typeof MOBILE_NAMESPACE, MobileMessages>>;
