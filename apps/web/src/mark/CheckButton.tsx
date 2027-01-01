import type { Ref } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';

export function CheckButton({
  words,
  onMark,
  ref,
}: {
  words: string;
  onMark: (button: HTMLButtonElement) => void;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            ref={ref}
            type="button"
            aria-label={words}
            onClick={(event) => onMark(event.currentTarget)}
            className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-aubergine bg-primary text-primary-foreground hover:brightness-95"
          />
        }
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none">
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </TooltipTrigger>
      <TooltipContent>{words}</TooltipContent>
    </Tooltip>
  );
}
