import { useTranslation } from 'react-i18next';

const publicFiles = {
  page: {
    light: { src: '/logo-on-light-amber.svg', width: 239, height: 37 },
    dark: { src: '/logo-on-dark-transparent.svg', width: 239, height: 37 },
    box: 'h-[50px]',
  },
  header: {
    light: { src: '/logo-on-light-amber-small.svg', width: 154, height: 24 },
    dark: { src: '/logo-on-dark-transparent-small.svg', width: 154, height: 24 },
    box: 'h-[24px]',
  },
};

export function Logo({ place }: { place: keyof typeof publicFiles }) {
  const { t } = useTranslation();
  const { light, dark, box } = publicFiles[place];
  return (
    <div className={`flex items-center ${box}`}>
      <img {...light} alt={t('common.brand')} className="dark:hidden" />
      <img {...dark} alt={t('common.brand')} className="hidden dark:block" />
    </div>
  );
}
