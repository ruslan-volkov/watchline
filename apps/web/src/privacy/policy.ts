import type { Language } from '@watchline/i18n';

import { en } from '../i18n/messages.privacy.en';
import { fr } from '../i18n/messages.privacy.fr';
import type { Policy } from './policyShape';

export const LAST_UPDATED = '2026-12-31';

export const policies: Record<Language, Policy> = { fr, en };
