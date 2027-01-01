import { cn } from 'cn';
import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

export function Overview({ overview }: { overview: string }) {
  const { t } = useTranslation();
  const text = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);

  useLayoutEffect(() => {
    const element = text.current;
    if (open || !element || typeof ResizeObserver === 'undefined') return;
    const measure = () => setCut(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [open]);

  return (
    <div className="col-span-2 flex flex-col items-start min-[600px]:col-span-1 min-[600px]:col-start-2">
      <p
        ref={text}
        className={cn(
          'max-w-[62ch] text-[17px] leading-relaxed text-pretty text-muted-foreground',
          !open && 'max-[599px]:line-clamp-2',
        )}
      >
        {overview}
      </p>
      {cut ? (
        <button
          type="button"
          onClick={() => setOpen((wasOpen) => !wasOpen)}
          className="min-h-10 font-semibold text-link min-[600px]:hidden"
        >
          {open ? t('media.readLess') : t('media.readMore')}
        </button>
      ) : null}
    </div>
  );
}
