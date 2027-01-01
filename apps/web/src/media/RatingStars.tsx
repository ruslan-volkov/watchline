import { cn } from 'cn';
import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';
import { Icon } from '../icons/Icon';

const MAX = 5;
const STEP = 0.5;
const SAVE_AFTER_MS = 400;
const STARS = [1, 2, 3, 4, 5];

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

const STAR = 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z';

function Star({ value, star }: { value: number; star: number }) {
  const fill = value >= star ? 'full' : value >= star - STEP ? 'half' : 'empty';
  return (
    <span className="relative grid h-10 w-8 place-items-center">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7" strokeLinejoin="round">
        <path
          d={STAR}
          strokeWidth="1.75"
          className={cn(
            'fill-transparent',
            fill === 'empty' ? 'stroke-star-empty' : 'stroke-star',
            fill === 'full' && 'fill-star',
          )}
        />
        {fill === 'half' ? (
          <path
            d={STAR}
            className="fill-star [clip-path:inset(0_50%_0_0)] [transform-box:view-box]"
          />
        ) : null}
      </svg>
      <span data-value={star - STEP} className="absolute inset-y-0 left-0 w-1/2" />
      <span data-value={star} className="absolute inset-y-0 right-0 w-1/2" />
    </span>
  );
}

const valueUnder = (target: EventTarget) => {
  const half = (target as HTMLElement).closest<HTMLElement>('[data-value]');
  return half ? Number(half.dataset.value) : null;
};

export function RatingStars({
  rating,
  onRate,
}: {
  rating: number | null;
  onRate: (rating: number | null) => Promise<unknown>;
}) {
  const { t, i18n } = useTranslation();
  const hintId = useId();
  const input = useRef<HTMLInputElement>(null);
  const waiting = useRef<{ handle: ReturnType<typeof setTimeout>; value: number } | null>(null);
  const [draft, setDraft] = useState<{ value: number } | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const value = draft ? draft.value : (rating ?? 0);
  const shown = hovered ?? value;
  const outOfMax = `${new Intl.NumberFormat(i18n.language).format(shown)}/${MAX}`;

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
    const picked = valueUnder(event.target);
    if (picked === null) return;
    setHovered(null);
    change(picked, false);
    input.current?.focus();
  };

  const onHover = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'touch') setHovered(valueUnder(event.target));
  };

  return (
    <div className="flex min-h-10 items-center gap-2">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the range input is the control; the stars take the pointer */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the range input takes the keys */}
      <div
        onClick={onPress}
        onPointerMove={onHover}
        onPointerLeave={() => setHovered(null)}
        className="relative -mx-1 flex cursor-pointer rounded-full px-1 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-ring"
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
        {STARS.map((star) => (
          <Star key={star} value={shown} star={star} />
        ))}
      </div>
      {shown ? (
        <span aria-hidden="true" className="ml-auto text-sm font-bold tabular-nums text-foreground">
          {outOfMax}
        </span>
      ) : null}
      {value ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                onClick={() => {
                  change(0, false);
                  input.current?.focus();
                }}
                className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
              />
            }
          >
            <Icon name="remove" className="size-4" />
            <span className="sr-only">{t('yourEntry.clearRating')}</span>
          </TooltipTrigger>
          <TooltipContent>{t('yourEntry.clearRating')}</TooltipContent>
        </Tooltip>
      ) : null}
      <p id={hintId} className="sr-only">
        {t('yourEntry.ratingHint')}
      </p>
    </div>
  );
}
