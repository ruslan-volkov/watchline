import { useTranslation } from 'react-i18next';

import type { FeedbackContext, FeedbackSession } from '@watchline/client';
import { SHARED_NAMESPACE } from '@watchline/i18n';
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
      <div className="flex items-center justify-between gap-sm">
        <h2 id={titleId} className="font-bold">
          {t('feedback.title')}
        </h2>
        <button type="button" onClick={onClose} className="font-semibold text-accentInk">
          {t('feedback.close')}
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
