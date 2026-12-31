import { useTranslation } from 'react-i18next';

export function ComingPage({ page }: { page: 'friends' | 'recommendations' }) {
  const { t } = useTranslation();
  return (
    <main className="py-5">
      <section className="night flex flex-col gap-2 rounded-[2.5rem] bg-background px-12 py-11 text-foreground max-[899px]:px-6 max-[899px]:py-8">
        <p className="font-accent font-semibold text-lg italic">{t('coming.eyebrow')}</p>
        <h1 className="text-[26px] font-bold">{t(`nav.pages.${page}`)}</h1>
        <p className="max-w-[36rem]">{t(`coming.${page}`)}</p>
        <p className="max-w-[36rem] text-muted-foreground">{t('coming.line')}</p>
      </section>
    </main>
  );
}
