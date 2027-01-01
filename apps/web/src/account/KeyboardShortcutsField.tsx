import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { Switch } from '#components/ui/controls';
import { browserPreferences } from './browserPreferences';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';

export function KeyboardShortcutsField() {
  const { t } = useTranslation();
  const id = useId();
  const on = useKeyboardShortcuts();

  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="font-semibold">
        {t('accountMenu.shortcuts')}
      </label>
      <Switch
        id={id}
        checked={on}
        onChange={(event) => browserPreferences.setShortcuts(event.target.checked)}
      />
    </div>
  );
}
