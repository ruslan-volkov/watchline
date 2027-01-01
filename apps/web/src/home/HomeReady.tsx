import { useTranslation } from 'react-i18next';

import { useTimelineItems } from '@watchline/client';
import { Button } from '#components/ui/button';

export function HomeReady({ titles, onOpen }: { titles: readonly string[]; onOpen: () => void }) {
  const { t } = useTranslation();
  useTimelineItems();
  return (
    <div className="sticky bottom-(--nav-bottom) z-20 mt-6 flex justify-center pb-3">
      <div className="night flex w-full max-w-xl flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-toast bg-background py-3 pr-3 pl-5 text-foreground shadow-lg ring-1 ring-border">
        <p className="min-w-0 flex-1 basis-32 font-semibold break-words">
          {titles.length === 1
            ? t('home.added', { title: titles[0] })
            : t('home.addedCount', { count: titles.length })}
        </p>
        <Button onClick={onOpen}>{t('home.open')}</Button>
      </div>
    </div>
  );
}
