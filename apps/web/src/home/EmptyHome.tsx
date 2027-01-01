import { useTranslation } from 'react-i18next';

import { useAnnouncement } from '../announce/useAnnouncement';
import { HomeReady } from './HomeReady';
import { PageTitle } from '../standalone/StandalonePage';
import { TrendingPosters } from '../trending/TrendingPosters';

export function EmptyHome({
  added,
  onOpenHome,
}: {
  added: readonly string[];
  onOpenHome: () => void;
}) {
  const { t } = useTranslation();
  useAnnouncement(t('home.invitation'));
  return (
    <main className="w-full py-5">
      <section className="night mb-7 rounded-[30px] bg-background px-6 py-7 text-foreground">
        <PageTitle>{t('search.trending')}</PageTitle>
        <p className="mt-2 max-w-xl text-muted-foreground">{t('home.invitation')}</p>
      </section>
      <TrendingPosters />
      {added.length ? <HomeReady titles={added} onOpen={onOpenHome} /> : null}
    </main>
  );
}
