import type { PushText } from '../_shared/notify.ts';

interface Episode {
  seasonNumber: number;
  episodeNumber: number;
}

type Download =
  | { kind: 'movie'; title: string; year?: number }
  | { kind: 'series'; title: string; episodes: Episode[] };

type WebhookEvent = { kind: 'test' } | Download;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const title = (value: unknown): string | null =>
  isRecord(value) && typeof value.title === 'string' && value.title !== '' ? value.title : null;

function parseEpisodes(value: unknown): Episode[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;
  const parsed: Episode[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      typeof item.seasonNumber !== 'number' ||
      typeof item.episodeNumber !== 'number'
    ) {
      return null;
    }
    parsed.push({ seasonNumber: item.seasonNumber, episodeNumber: item.episodeNumber });
  }
  return parsed;
}

function parseEvent(body: unknown): WebhookEvent | null {
  if (!isRecord(body)) return null;
  if (body.eventType === 'Test') return { kind: 'test' };
  if (body.eventType !== 'Download' || body.isUpgrade) return null;

  const movieTitle = title(body.movie);
  if (movieTitle && isRecord(body.movie)) {
    const year = typeof body.movie.year === 'number' ? body.movie.year : undefined;
    return { kind: 'movie', title: movieTitle, year };
  }

  const seriesTitle = title(body.series);
  if (seriesTitle) {
    const parsed = parseEpisodes(body.episodes);
    return parsed && { kind: 'series', title: seriesTitle, episodes: parsed };
  }
  return null;
}

const pad = (n: number) => String(n).padStart(2, '0');

const finished = (body: string): PushText => ({ title: 'Téléchargement terminé', body });

export function describeEvent(body: unknown): PushText | null {
  const event = parseEvent(body);
  if (!event) return null;

  if (event.kind === 'test') {
    return {
      title: 'NAS connecté',
      body: 'Tu seras prévenu ici quand un téléchargement est terminé.',
    };
  }

  if (event.kind === 'movie') {
    const year = event.year ? ` (${event.year})` : '';
    return finished(`${event.title}${year} est sur le NAS.`);
  }

  const { episodes } = event;
  if (episodes.length > 1) {
    return finished(`${event.title} : ${episodes.length} épisodes sont sur le NAS.`);
  }
  const what =
    episodes.length === 1
      ? ` S${pad(episodes[0].seasonNumber)}E${pad(episodes[0].episodeNumber)}`
      : '';
  return finished(`${event.title}${what} est sur le NAS.`);
}
