import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { Dialog, DialogActions, DialogButton } from '../media/Dialog';

export function DeleteAccountButton() {
  const { t } = useTranslation();
  const { deleteAccount } = useAuth();
  const [step, setStep] = useState<'closed' | 'asking' | 'deleting' | 'failed'>('closed');
  const deleting = step === 'deleting';

  const erase = async () => {
    if (deleting) return;
    setStep('deleting');
    try {
      await deleteAccount();
    } catch {
      setStep('failed');
      return;
    }
    setStep('closed');
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setStep('asking')}
        className="px-3 py-1 text-left text-sm font-semibold text-destructive"
      >
        {t('deleteAccount.button')}
      </button>
      <Dialog
        open={step !== 'closed'}
        title={t('deleteAccount.confirmTitle')}
        busy={deleting}
        onClose={() => setStep('closed')}
      >
        <p className="text-muted-foreground">{t('deleteAccount.confirmBody')}</p>
        {step === 'failed' ? (
          <p role="alert" className="mt-3 text-destructive">
            <strong className="block">{t('deleteAccount.failedTitle')}</strong>
            {t('deleteAccount.failedBody')}
          </p>
        ) : null}
        <DialogActions>
          <DialogButton
            aria-disabled={deleting}
            onClick={() => {
              if (!deleting) setStep('closed');
            }}
          >
            {t('deleteAccount.cancel')}
          </DialogButton>
          <DialogButton
            variant="danger"
            aria-disabled={deleting}
            aria-busy={deleting}
            onClick={() => void erase()}
          >
            {deleting ? t('deleteAccount.deleting') : t('deleteAccount.delete')}
          </DialogButton>
        </DialogActions>
      </Dialog>
    </>
  );
}
