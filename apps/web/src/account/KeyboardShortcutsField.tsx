import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { browserPreferences } from './browserPreferences';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';

export function KeyboardShortcutsField() {
  const { t } = useTranslation();
  const id = useId();
  const on = useKeyboardShortcuts();

  return (
    <div className="flex items-center gap-3 px-3.5">
      <input
        id={id}
        type="checkbox"
        className="size-5 shrink-0 accent-aubergine dark:accent-primary"
        checked={on}
        onChange={(event) => browserPreferences.setShortcuts(event.target.checked)}
      />
      <label htmlFor={id} className="font-semibold">
        {t('accountMenu.shortcuts')}
      </label>
    </div>
  );
}
