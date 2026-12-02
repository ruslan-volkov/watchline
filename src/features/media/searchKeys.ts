/** Every query key for Media Search and Trending, under `searchKeys.all`. */
export const searchKeys = {
  all: ['search'] as const,
  media: (query: string) => [...searchKeys.all, 'media', query] as const,
  trending: () => [...searchKeys.all, 'trending'] as const,
};
