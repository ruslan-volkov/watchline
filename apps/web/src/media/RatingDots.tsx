import { cn } from 'cn';
import { type KeyboardEvent, type MouseEvent, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const MAX = 5;
const STEP = 0.5;
const SAVE_AFTER_MS = 400;
const DOTS = [1, 2, 3, 4, 5];

const within = (value: number) => Math.min(MAX, Math.max(0, value));

const KEYS: Record<string, (value: number) => number> = {
  ArrowRight: (value) => value + STEP,
  ArrowUp: (value) => value + STEP,
  ArrowLeft: (value) => value - STEP,
  ArrowDown: (value) => value - STEP,
  PageUp: (value) => value + 1,
  PageDown: (value) => value - 1,
  Home: () => 0,
  End: () => MAX,
  Delete: () => 0,
  Backspace: () => 0,
};

function Dot({ value, dot }: { value: number; dot: number }) {
  const fill = value >= dot ? 'full' : value >= dot - STEP ? 'half' : 'empty';
  return (
    <span className="relative grid h-10 w-7 place-items-center">
      <i
        className={cn(
          'block size-5 rounded-full',
          fill === 'full' && 'bg-star',
          fill === 'half' &&
            'bg-[linear-gradient(90deg,var(--color-star)_50%,transparent_50%)] ring-2 ring-star ring-inset',
          fill === 'empty' && 'ring-2 ring-star-empty ring-inset',
        )}
      />
      <span data-value={dot - STEP} className="absolute inset-y-0 left-0 w-1/2" />
      <span data-value={dot} className="absolute inset-y-0 right-0 w-1/2" />
    </span>
  );
}

export function RatingDots({
  rating,
  onRate,
}: {
  rating: number | null;
  onRate: (rating: number | null) => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const hintId = useId();
  const input = useRef<HTMLInputElement>(null);
  const waiting = useRef<{ handle: ReturnType<typeof setTimeout>; value: number } | null>(null);
  const [draft, setDraft] = useState<{ value: number } | null>(null);
  const value = draft ? draft.value : (rating ?? 0);

  useEffect(() => {
    if (draft && draft.value === (rating ?? 0)) setDraft(null);
  }, [draft, rating]);

  const save = (next: number) => {
    onRate(next === 0 ? null : next).catch(() => setDraft(null));
  };
  const flush = () => {
    const pending = waiting.current;
    if (!pending) return;
    clearTimeout(pending.handle);
    waiting.current = null;
    save(pending.value);
  };
  const flushOnLeave = useRef(flush);
  flushOnLeave.current = flush;
  useEffect(() => () => flushOnLeave.current(), []);

  const change = (next: number, wait: boolean) => {
    const bounded = within(next);
    setDraft({ value: bounded });
    if (waiting.current) clearTimeout(waiting.current.handle);
    waiting.current = null;
    if (!wait) {
      save(bounded);
      return;
    }
    waiting.current = { handle: setTimeout(flush, SAVE_AFTER_MS), value: bounded };
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const move = KEYS[event.key];
    if (!move) return;
    event.preventDefault();
    change(move(value), true);
  };
  const onPress = (event: MouseEvent<HTMLElement>) => {
    const half = (event.target as HTMLElement).closest<HTMLElement>('[data-value]');
    if (!half) return;
    change(Number(half.dataset.value), false);
    input.current?.focus();
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-muted-foreground">{t('yourEntry.rating')}</span>
        <span aria-hidden="true" className="text-sm font-bold tabular-nums text-foreground">
          {value ? t('yourEntry.ratingValue', { rating: value }) : t('yourEntry.notRated')}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {/* biome-ignore lint/a11y/noStaticElementInteractions: the range input is the control; the dots take the pointer */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: the range input takes the keys */}
        <div
          onClick={onPress}
          className="relative -mx-1 flex rounded-full px-1 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-ring"
        >
          <input
            ref={input}
            type="range"
            min={0}
            max={MAX}
            step={STEP}
            value={value}
            aria-label={t('yourEntry.rating')}
            aria-valuetext={
              value ? t('yourEntry.ratingValue', { rating: value }) : t('yourEntry.notRated')
            }
            aria-describedby={hintId}
            onKeyDown={onKeyDown}
            onBlur={flush}
            onChange={(event) => change(Number(event.target.value), true)}
            className="sr-only"
          />
          {DOTS.map((dot) => (
            <Dot key={dot} value={value} dot={dot} />
          ))}
        </div>
        {value ? (
          <button
            type="button"
            onClick={() => {
              change(0, false);
              input.current?.focus();
            }}
            className="min-h-10 rounded-full px-3 text-sm font-semibold text-link hover:bg-accent"
          >
            {t('yourEntry.clearRating')}
          </button>
        ) : null}
      </div>
      <p id={hintId} className="sr-only">
        {t('yourEntry.ratingHint')}
      </p>
    </div>
  );
}
