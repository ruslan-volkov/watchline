import { useParams } from '@tanstack/react-router';

import { MediaDetailsView, MediaNotFound } from '../media/MediaDetailsView';
import { mediaParams } from '../media/mediaParams';

export function MediaPage() {
  const media = mediaParams(useParams({ from: '/signedIn/media/$type/$tmdbId' }));
  return (
    <main className="mx-auto w-full max-w-3xl p-screenPadding">
      {media ? (
        <MediaDetailsView key={`${media.mediaType}-${media.tmdbId}`} media={media} />
      ) : (
        <MediaNotFound />
      )}
    </main>
  );
}
