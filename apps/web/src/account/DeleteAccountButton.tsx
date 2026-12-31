import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { Button } from '#components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from '#components/ui/dialog';

export function DeleteAccountButton({ className }: { className: string }) {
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
    <Dialog
      open={step !== 'closed'}
      onOpenChange={(open) => {
        if (open) setStep('asking');
        else if (!deleting) setStep('closed');
      }}
    >
      <DialogTrigger className={className}>{t('deleteAccount.button')}</DialogTrigger>
      <DialogContent>
        <DialogTitle>{t('deleteAccount.confirmTitle')}</DialogTitle>
        <DialogDescription>{t('deleteAccount.confirmBody')}</DialogDescription>
        {step === 'failed' ? (
          <p role="alert" className="text-destructive">
            <strong className="block">{t('deleteAccount.failedTitle')}</strong>
            {t('deleteAccount.failedBody')}
          </p>
        ) : null}
        <DialogFooter>
          <Button
            variant="outline"
            aria-disabled={deleting}
            onClick={() => {
              if (!deleting) setStep('closed');
            }}
          >
            {t('deleteAccount.cancel')}
          </Button>
          <Button
            variant="destructive"
            aria-disabled={deleting}
            aria-busy={deleting}
            onClick={() => void erase()}
          >
            {deleting ? t('deleteAccount.deleting') : t('deleteAccount.delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
