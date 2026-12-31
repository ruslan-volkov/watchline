import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';
import type { MarkTarget } from './markTarget';
import { useMarking } from './Marking';

export function MarkCheck({ target }: { target: MarkTarget }) {
  const { t } = useTranslation();
  const { mark, left } = useMarking();
  const button = useRef<HTMLButtonElement>(null);
  const { episode } = target;
  const words = episode
    ? t('mark.episode', { season: episode.seasonNumber, episode: episode.episodeNumber })
    : t('mark.movie');

  useLayoutEffect(() => {
    const check = button.current;
    return () => {
      if (check) left(check);
    };
  }, [left]);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            ref={button}
            type="button"
            aria-label={words}
            onClick={(event) => mark(target, event.currentTarget)}
            className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-aubergine bg-primary text-primary-foreground hover:brightness-95"
          />
        }
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none">
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </TooltipTrigger>
      <TooltipContent>{words}</TooltipContent>
    </Tooltip>
  );
}
