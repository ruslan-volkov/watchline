import type { Track } from '@watchline/client';

import { alertChangeFailed } from '@/lib/alerts';

export interface SettingChange {
  setting: string;
  value: string;
  save: () => Promise<void>;
}

export async function saveSetting(
  { setting, value, save }: SettingChange,
  { track, alertNotSaved = alertChangeFailed }: { track: Track; alertNotSaved?: () => void },
): Promise<void> {
  track('setting_changed', { setting, value });
  try {
    await save();
  } catch {
    alertNotSaved();
  }
}
