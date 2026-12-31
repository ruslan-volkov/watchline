import { useTranslation } from 'react-i18next';

import { cn } from 'cn';
import { announce } from '../announce/announcements';
import { Icon } from '../icons/Icon';
import type { HomeView } from './homeParams';

const VIEWS = [
  { view: 'list', icon: 'list', name: 'home.viewList', shown: 'home.shownAsList' },
  { view: 'month', icon: 'month', name: 'home.viewMonth', shown: 'home.shownByMonth' },
] as const;

export function ViewSwitch({ view, onView }: { view: HomeView; onView: (view: HomeView) => void }) {
  const { t } = useTranslation();
  return (
    <fieldset className="inline-flex shrink-0 gap-0.5 rounded-full border-2 border-input p-[3px]">
      <legend className="sr-only">{t('home.viewAs')}</legend>
      {VIEWS.map((one) => {
        const chosen = one.view === view;
        return (
          <button
            key={one.view}
            type="button"
            aria-pressed={chosen}
            onClick={() => {
              if (chosen) return;
              onView(one.view);
              announce(t(one.shown));
            }}
            className={cn(
              'inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-bold',
              chosen ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
            )}
          >
            <Icon name={one.icon} className="size-4" />
            {t(one.name)}
          </button>
        );
      })}
    </fieldset>
  );
}
