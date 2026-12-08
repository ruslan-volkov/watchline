import { useTranslation } from 'react-i18next';

import type { EntryErrorCode } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';

/** Why the database refused a change, shown where the User made it. */
export function RefusedChange({ code }: { code: EntryErrorCode | null }) {
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  if (!code) return null;
  return (
    <p role="alert" className="text-sm text-danger">
      {shared(`entryError.${code.kind}`, code)}
    </p>
  );
}
