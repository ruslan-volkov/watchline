import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { CheckButton } from './CheckButton';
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

  return <CheckButton words={words} onMark={(check) => mark(target, check)} ref={button} />;
}
