import type { ComponentProps, ReactNode } from 'react';

import { cn } from 'cn';

const widths = { form: 'max-w-[28rem]', reading: 'max-w-[46rem]' };

export function StandalonePage({
  children,
  width = 'form',
  centred = true,
  lang,
  className,
}: {
  children: ReactNode;
  width?: keyof typeof widths;
  centred?: boolean;
  lang?: string;
  className?: string;
}) {
  return (
    <main
      lang={lang}
      className={cn(
        'mx-auto flex w-full flex-col gap-5 px-(--page-pad) py-7 max-[599px]:gap-4 max-[599px]:py-4',
        widths[width],
        centred && 'min-h-dvh justify-center',
        className,
      )}
    >
      {children}
    </main>
  );
}

export function StandaloneCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col rounded-[30px] bg-card p-7 text-card-foreground ring-1 ring-border max-[599px]:p-5',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageTitle({
  children,
  className,
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <h1
      id={id}
      className={cn(
        'font-heading font-extrabold text-[26px] leading-tight tracking-[-0.01em]',
        className,
      )}
    >
      {children}
    </h1>
  );
}

export function TextField({
  label,
  className,
  ...input
}: { label: string } & Omit<ComponentProps<'input'>, 'children'>) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-semibold text-sm">{label}</span>
      <input
        {...input}
        className={cn(
          'h-11 w-full min-w-0 rounded-full border-2 border-input bg-card px-4 text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive',
          className,
        )}
      />
    </label>
  );
}
