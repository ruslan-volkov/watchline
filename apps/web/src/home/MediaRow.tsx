import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import type { HomeRow } from '@watchline/domain';
import { cn } from 'cn';
import { MarkCheck } from '../mark/MarkCheck';
import { markTargetOf, titleRow } from '../mark/markTarget';
import { mediaHref } from '../search/resultLine';
import { Poster } from './Poster';

export function MediaRow({
  row,
  line,
  stacked = false,
  children,
}: {
  row: HomeRow;
  line: string;
  stacked?: boolean;
  children?: ReactNode;
}) {
  const target = markTargetOf(row);
  return (
    <div
      {...titleRow(row.mediaId)}
      className={cn(
        'flex min-h-[74px] items-center gap-x-4 gap-y-1.5 py-[7px] max-[599px]:flex-wrap',
        stacked && 'flex-wrap',
      )}
    >
      <Link {...mediaHref(row)} className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl">
        <Poster
          title={row.title}
          posterPath={row.posterPath}
          className="w-10 shrink-0 rounded-lg"
        />
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-bold group-hover:underline group-hover:decoration-2 group-hover:underline-offset-3">
            {row.title}
          </span>
          <span className="truncate text-sm text-muted-foreground">{line}</span>
        </span>
      </Link>
      {children ? (
        <div className={cn('flex', stacked && 'order-last basis-full pl-[52px]')}>{children}</div>
      ) : null}
      {target ? <MarkCheck target={target} /> : null}
    </div>
  );
}
