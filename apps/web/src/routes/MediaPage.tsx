import { useParams } from '@tanstack/react-router';

import { MediaDetailsView, MediaNotFound } from '../media/MediaDetailsView';
import { mediaParams } from '../media/mediaParams';

export function MediaPage() {
  const media = mediaParams(useParams({ from: '/main/media/$type/$tmdbId' }));
  return (
    <main className="w-full max-w-3xl py-5">
      {media ? (
        <MediaDetailsView key={`${media.mediaType}-${media.tmdbId}`} media={media} />
      ) : (
        <MediaNotFound />
      )}
    </main>
  );
}
