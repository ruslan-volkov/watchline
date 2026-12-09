import { useTranslation } from 'react-i18next';

import { Dialog, DialogActions, DialogButton } from './Dialog';
import type { MediaPageState } from './useMediaPage';

/** The Cascade question: Mark only this Episode, or this one and the earlier unwatched ones
 *  (« Celui-ci + les précédents »). */
export function CascadeDialog({ page }: { page: MediaPageState }) {
  const { t } = useTranslation();
  const { question } = page;
  return (
    <Dialog
      open={question !== null}
      title={t('series.cascadeTitle')}
      onClose={() => page.answer('cancel')}
    >
      {question ? (
        <p className="text-textSecondary">
          {t('series.cascadeBody', {
            count: question.earlier,
            season: question.episode.seasonNumber,
            episode: question.episode.episodeNumber,
          })}
        </p>
      ) : null}
      <DialogActions>
        <DialogButton onClick={() => page.answer('cancel')}>{t('media.cancel')}</DialogButton>
        <DialogButton onClick={() => page.answer('onlyThis')}>{t('series.onlyThis')}</DialogButton>
        <DialogButton variant="primary" onClick={() => page.answer('withEarlier')}>
          {t('series.withEarlier')}
        </DialogButton>
      </DialogActions>
    </Dialog>
  );
}
