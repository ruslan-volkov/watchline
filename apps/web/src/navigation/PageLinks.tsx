import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { type PageKey, pagePaths } from '../auth/guard';
import { Icon } from '../icons/Icon';

const pages = Object.keys(pagePaths) as PageKey[];

const shapes = {
  top: {
    nav: 'flex shrink-0 items-center gap-0.5 max-[899px]:hidden',
    link: 'h-[42px] px-3.5 text-[15px] max-[1039px]:px-3',
    icon: 'hidden',
  },
  bottom: {
    nav: 'night fixed inset-x-2.5 bottom-2.5 z-30 flex h-[62px] gap-0.5 rounded-full bg-background p-[5px] text-foreground shadow-[0_10px_30px_-6px_rgb(26_11_32/0.6)] min-[900px]:hidden dark:shadow-[0_0_0_1px_var(--color-border),0_10px_30px_-6px_rgb(0_0_0/0.7)]',
    link: 'h-full min-w-0 flex-[1_1_auto] flex-col justify-center gap-[3px] px-[5px] text-[10.5px]',
    icon: 'size-5',
  },
};

export function PageLinks({ place }: { place: keyof typeof shapes }) {
  const { t } = useTranslation();
  const shape = shapes[place];
  return (
    <nav aria-label={t('nav.label')} className={shape.nav}>
      {pages.map((page) => (
        <Link
          key={page}
          to={pagePaths[page]}
          activeOptions={{ exact: true, includeSearch: false }}
          activeProps={{ 'aria-current': 'page' }}
          className={`inline-flex items-center rounded-full leading-none font-bold whitespace-nowrap hover:bg-accent aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground aria-[current=page]:hover:bg-primary ${shape.link}`}
        >
          <Icon name={page} className={shape.icon} />
          <span>{t(`nav.pages.${page}`)}</span>
        </Link>
      ))}
    </nav>
  );
}
