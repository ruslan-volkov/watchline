import { useTranslation } from 'react-i18next';

export function FailedWithRetry({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <p className="text-muted-foreground">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-10 rounded-full border-2 border-input px-4 font-semibold hover:bg-accent"
      >
        {t('search.retry')}
      </button>
    </div>
  );
}
