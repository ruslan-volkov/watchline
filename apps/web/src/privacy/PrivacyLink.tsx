import { useTranslation } from 'react-i18next';

import { SHARED_NAMESPACE } from '@watchline/i18n';
import { PRIVACY_PATH } from '../auth/guard';

export function PrivacyLink() {
  const { t } = useTranslation(SHARED_NAMESPACE);
  return (
    <a href={PRIVACY_PATH} className="text-muted-foreground underline">
      {t('feedback.privacyPolicy')}
    </a>
  );
}
