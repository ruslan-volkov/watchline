import { cn } from 'cn';
import type { ComponentProps, Ref } from 'react';

type BoxProps = Omit<ComponentProps<'input'>, 'type'>;

export function RoundCheck({ className, ...props }: BoxProps) {
  return (
    <span className="relative grid size-10 shrink-0 place-items-center text-primary-foreground">
      <input
        type="checkbox"
        className={cn(
          'peer size-7 cursor-pointer appearance-none rounded-full border-2 border-input bg-card checked:border-aubergine checked:bg-primary indeterminate:border-aubergine indeterminate:bg-primary',
          className,
        )}
        {...props}
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none absolute hidden size-4 peer-checked:block"
      >
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute hidden h-[3px] w-3 rounded-full bg-current peer-indeterminate:block"
      />
    </span>
  );
}

export function Switch({ className, ...props }: BoxProps) {
  return (
    <input
      type="checkbox"
      className={cn(
        "inline-flex h-6.5 w-11 shrink-0 cursor-pointer appearance-none items-center rounded-full border-2 border-input bg-card px-[3px] before:size-4 before:rounded-full before:bg-muted-foreground before:transition-transform before:content-[''] checked:border-aubergine checked:bg-primary checked:before:translate-x-[18px] checked:before:bg-primary-foreground motion-reduce:before:transition-none",
        className,
      )}
      {...props}
    />
  );
}

interface SegmentOption<Value extends string> {
  value: Value;
  label: string;
  lang?: string;
}

export function SegmentTrack<Value extends string>({
  name,
  options,
  value,
  onChoose,
  firstRef,
  errorId,
  wide = false,
}: {
  name: string;
  options: readonly SegmentOption<Value>[];
  value: Value | null;
  onChoose: (value: Value) => void;
  firstRef?: Ref<HTMLInputElement>;
  errorId?: string;
  wide?: boolean;
}) {
  return (
    <span
      className={cn(
        'gap-0.5 rounded-full border-2 border-input p-[3px]',
        wide ? 'flex' : 'inline-flex',
        errorId && 'border-destructive',
      )}
    >
      {options.map((option, index) => (
        <label
          key={option.value}
          lang={option.lang}
          className={cn(
            'relative inline-flex min-h-8 items-center rounded-full px-2.5 text-[13.5px] font-bold hover:bg-accent',
            wide && 'flex-1 justify-center',
          )}
        >
          <input
            ref={index === 0 ? firstRef : undefined}
            type="radio"
            name={name}
            checked={value === option.value}
            aria-invalid={errorId ? true : undefined}
            aria-describedby={errorId}
            onChange={() => onChoose(option.value)}
            className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full checked:bg-primary"
          />
          <span className="pointer-events-none relative peer-checked:text-primary-foreground">
            {option.label}
          </span>
        </label>
      ))}
    </span>
  );
}

export function Segments<Value extends string>({
  legend,
  ...track
}: {
  legend: string;
  name: string;
  options: readonly SegmentOption<Value>[];
  value: Value;
  onChoose: (value: Value) => void;
}) {
  return (
    <fieldset className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <legend className="sr-only">{legend}</legend>
      <span aria-hidden="true" className="font-semibold">
        {legend}
      </span>
      <SegmentTrack {...track} />
    </fieldset>
  );
}
