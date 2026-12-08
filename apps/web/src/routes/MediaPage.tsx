import { useParams } from '@tanstack/react-router';

import { MediaDetailsView, MediaNotFound } from '../media/MediaDetailsView';
import { mediaParams } from '../media/mediaParams';

/** `/media/:type/:tmdbId`: a Media's details page, which a direct visit or a reload opens
 *  as well as a link. An address that names no Media shows that it can't be found. */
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
