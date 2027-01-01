import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export function Count({ count, spoken }: { count: number; spoken?: string }) {
  const { t } = useTranslation();
  const said = `, ${spoken ?? t('home.titles', { count })}`;
  return (
    <>
      <span
        aria-hidden="true"
        className="inline-grid h-[1.7em] min-w-[1.7em] place-items-center rounded-full bg-muted px-[0.45em] align-middle font-sans text-[0.62em] font-bold text-foreground tabular-nums"
      >
        {count}
      </span>
      <span className="sr-only">{said}</span>
    </>
  );
}

export function SectionHeading({
  id,
  count,
  children,
}: {
  id: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <h2
      id={id}
      className="mb-3.5 flex items-center gap-2 font-heading text-[22px] font-extrabold leading-tight"
    >
      {children}
      <Count count={count} />
    </h2>
  );
}
