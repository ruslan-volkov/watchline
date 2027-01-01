import { useTranslation } from 'react-i18next';

import type { SeasonProgress } from '@watchline/domain';
import { cn } from 'cn';

export function Dot({ on, large = false }: { on: boolean; large?: boolean }) {
  return (
    <i
      className={cn(
        'block shrink-0 rounded-full',
        large ? 'size-3.5' : 'size-2',
        on
          ? 'bg-fade-out'
          : large
            ? 'ring-2 ring-input ring-inset'
            : 'ring-[1.5px] ring-input ring-inset',
      )}
    />
  );
}

export function ProgressDots({
  progress,
  named = false,
  stacked = false,
}: {
  progress: SeasonProgress | null | undefined;
  named?: boolean;
  stacked?: boolean;
}) {
  const { t } = useTranslation();
  if (!progress || progress.total === 0) return null;
  const { season, watched, total } = progress;
  const label =
    season === null
      ? t('home.seriesProgress', { watched, total })
      : t('home.seasonProgress', { season, watched, total });
  const counts =
    named && season !== null
      ? t('library.seasonProgress', { season, watched, total })
      : `${watched}/${total}`;
  return (
    <span
      className={cn(
        'inline-flex min-w-0',
        stacked ? 'flex-col items-start gap-1' : 'items-center gap-2.5',
      )}
    >
      <span role="img" aria-label={label} className="inline-flex flex-wrap items-center gap-1">
        {season === null ? (
          <Dot on={watched === total} large />
        ) : (
          Array.from({ length: total }, (_, index) => index).map((index) => (
            <Dot key={index} on={index < watched} />
          ))
        )}
      </span>
      <span
        aria-hidden="true"
        className="whitespace-nowrap text-[13px] font-bold tabular-nums text-muted-foreground"
      >
        {counts}
      </span>
    </span>
  );
}
