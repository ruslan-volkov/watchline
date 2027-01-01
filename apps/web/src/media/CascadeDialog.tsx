import { useTranslation } from 'react-i18next';

import { Button } from '#components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '#components/ui/dialog';
import type { MediaPageState } from './useMediaPage';

export function CascadeDialog({ page }: { page: MediaPageState }) {
  const { t } = useTranslation();
  const { question } = page;
  const ofSeason = question?.kind === 'season';
  return (
    <Dialog
      open={question !== null}
      onOpenChange={(open) => {
        if (!open) page.answer('cancel');
      }}
    >
      <DialogContent>
        <DialogTitle>{t('series.cascadeTitle')}</DialogTitle>
        {question ? (
          <DialogDescription>
            {question.kind === 'season'
              ? t('series.cascadeSeasonBody', {
                  count: question.earlier,
                  season: question.seasonNumber,
                })
              : t('series.cascadeBody', {
                  count: question.earlier,
                  season: question.episode.seasonNumber,
                  episode: question.episode.episodeNumber,
                })}
          </DialogDescription>
        ) : null}
        <DialogFooter className="sm:flex-col-reverse">
          <DialogClose render={<Button variant="outline" />}>{t('media.cancel')}</DialogClose>
          <Button variant="outline" onClick={() => page.answer('onlyThis')}>
            {t(ofSeason ? 'series.onlyThisSeason' : 'series.onlyThis')}
          </Button>
          <Button onClick={() => page.answer('withEarlier')}>
            {t(ofSeason ? 'series.seasonWithEarlier' : 'series.withEarlier')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
