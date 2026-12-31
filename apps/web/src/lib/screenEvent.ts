import type { MediaType } from '@watchline/domain';
import { MEDIA_PATH } from '../auth/guard';
import { mediaParams } from '../media/mediaParams';

export interface ScreenProps {
  tmdb_id?: number;
  media_type?: MediaType;
}

export interface ScreenEvent {
  name: string;
  props: ScreenProps;
}

export interface OpenedPage {
  template: string;
  params: Record<string, string>;
}

const propsByTemplate: Record<string, (params: Record<string, string>) => ScreenProps> = {
  [MEDIA_PATH]: (params) => {
    const media = mediaParams({ type: params.type ?? '', tmdbId: params.tmdbId ?? '' });
    return media ? { tmdb_id: media.tmdbId, media_type: media.mediaType } : {};
  },
};

export function screenEvent({ template, params }: OpenedPage): ScreenEvent {
  return { name: template, props: propsByTemplate[template]?.(params) ?? {} };
}
