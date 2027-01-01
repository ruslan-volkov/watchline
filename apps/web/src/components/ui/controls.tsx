import { cn } from 'cn';
import type { ComponentProps } from 'react';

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

export function Segments<Value extends string>({
  legend,
  name,
  options,
  value,
  onChoose,
}: {
  legend: string;
  name: string;
  options: readonly { value: Value; label: string; lang?: string }[];
  value: Value;
  onChoose: (value: Value) => void;
}) {
  return (
    <fieldset className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <legend className="sr-only">{legend}</legend>
      <span aria-hidden="true" className="font-semibold">
        {legend}
      </span>
      <span className="inline-flex gap-0.5 rounded-full border-2 border-input p-[3px]">
        {options.map((option) => (
          <label
            key={option.value}
            lang={option.lang}
            className="relative inline-flex min-h-8 items-center rounded-full px-2.5 text-[13.5px] font-bold hover:bg-accent"
          >
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChoose(option.value)}
              className="peer absolute inset-0 cursor-pointer appearance-none rounded-full checked:bg-primary"
            />
            <span className="pointer-events-none relative peer-checked:text-primary-foreground">
              {option.label}
            </span>
          </label>
        ))}
      </span>
    </fieldset>
  );
}
