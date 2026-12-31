import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { type Surface, useAnalytics } from '@watchline/client';
import type { MediaType } from '@watchline/domain';
import { mediaHref } from '../search/resultLine';

interface CatalogueRef {
  mediaType: MediaType;
  tmdbId: number;
}

export function MediaLink({
  media,
  source,
  className,
  'aria-label': label,
  attributes,
  children,
}: {
  media: CatalogueRef;
  source: Surface;
  className?: string;
  'aria-label'?: string;
  attributes?: Record<`data-${string}`, string>;
  children: ReactNode;
}) {
  const track = useAnalytics();
  return (
    <Link
      {...mediaHref(media)}
      {...attributes}
      aria-label={label}
      className={className}
      onClick={() =>
        track('media_opened', { media_type: media.mediaType, tmdb_id: media.tmdbId, source })
      }
    >
      {children}
    </Link>
  );
}
