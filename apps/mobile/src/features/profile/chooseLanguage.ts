import type { Track } from '@watchline/client';
import type { TablesUpdate } from '@watchline/domain';
import type { Language } from '@watchline/i18n';

import { alertLanguageNotSaved } from '@/lib/alerts';

export async function chooseLanguage(
  language: Language,
  {
    updateProfile,
    track,
  }: {
    updateProfile: (patch: TablesUpdate<'profiles'>) => Promise<void>;
    track: Track;
  },
): Promise<void> {
  track('setting_changed', { setting: 'language', value: language });
  try {
    await updateProfile({ language });
  } catch {
    alertLanguageNotSaved();
  }
}
