import type { Language } from '@watchline/i18n';

import { type AccountMessages, accountEn, accountFr } from './messages.account';
import { type AgeMessages, ageEn, ageFr } from './messages.age';
import { type ListsMessages, listsEn, listsFr } from './messages.lists';
import { type MediaMessages, mediaEn, mediaFr } from './messages.media';
import { type NasMessages, nasEn, nasFr } from './messages.nas';
import { type ReportMessages, reportEn, reportFr } from './messages.report';
import { type SocialMessages, socialEn, socialFr } from './messages.social';

export const MOBILE_NAMESPACE = 'mobile' as const;

export type MobileMessages = AccountMessages &
  ListsMessages &
  MediaMessages &
  SocialMessages &
  ReportMessages &
  NasMessages &
  AgeMessages;

const fr: MobileMessages = {
  ...accountFr,
  ...listsFr,
  ...mediaFr,
  ...socialFr,
  ...reportFr,
  ...nasFr,
  ...ageFr,
};
const en: MobileMessages = {
  ...accountEn,
  ...listsEn,
  ...mediaEn,
  ...socialEn,
  ...reportEn,
  ...nasEn,
  ...ageEn,
};

export const mobileResources = {
  fr: { [MOBILE_NAMESPACE]: fr },
  en: { [MOBILE_NAMESPACE]: en },
} satisfies Record<Language, Record<typeof MOBILE_NAMESPACE, MobileMessages>>;
