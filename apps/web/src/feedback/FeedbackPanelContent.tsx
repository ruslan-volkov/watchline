import { useTranslation } from 'react-i18next';

import type { FeedbackContext, FeedbackSession } from '@watchline/client';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { Icon } from '../icons/Icon';
import { toasts } from '../toast/appToasts';
import { FeedbackForm } from './FeedbackForm';

export function FeedbackPanelContent({
  titleId,
  context,
  session,
  onClose,
}: {
  titleId: string;
  context: FeedbackContext;
  session: FeedbackSession | null;
  onClose: () => void;
}) {
  const { t } = useTranslation(SHARED_NAMESPACE);
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2 id={titleId} className="text-xl font-extrabold">
          {t('feedback.title')}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="-my-1 -mr-1 grid size-10 shrink-0 place-items-center rounded-full bg-accent hover:brightness-95 dark:hover:brightness-125"
        >
          <Icon name="remove" className="size-4" />
          <span className="sr-only">{t('feedback.close')}</span>
        </button>
      </div>
      <FeedbackForm
        context={context}
        session={session}
        onSent={() => {
          onClose();
          toasts.feedbackSent();
        }}
      />
    </>
  );
}
