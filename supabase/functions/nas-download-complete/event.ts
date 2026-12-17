import { type Copy, inEachLanguage } from '../_shared/messages.ts';
import type { Localised } from '../_shared/notify.ts';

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

const parseTitle = (value: unknown): string | null =>
  isRecord(value) && typeof value.title === 'string' && value.title !== '' ? value.title : null;

const isEpisodeNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

function parseEpisodes(value: unknown): Episode[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;
  const parsed: Episode[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      !isEpisodeNumber(item.seasonNumber) ||
      !isEpisodeNumber(item.episodeNumber)
    ) {
      return null;
    }
    parsed.push({ seasonNumber: item.seasonNumber, episodeNumber: item.episodeNumber });
  }
  return parsed;
}

function parseMovie(value: unknown): Download | null {
  const title = parseTitle(value);
  if (!title || !isRecord(value)) return null;
  const year = typeof value.year === 'number' ? value.year : undefined;
  return { kind: 'movie', title, year };
}

function parseSeries(value: unknown, episodes: unknown): Download | null {
  const title = parseTitle(value);
  if (!title) return null;
  return { kind: 'series', title, episodes: parseEpisodes(episodes) ?? [] };
}

function parseEvent(body: unknown): WebhookEvent | null {
  if (!isRecord(body)) return null;
  if (body.eventType === 'Test') return { kind: 'test' };
  if (body.eventType !== 'Download') return null;
  if (body.isUpgrade !== undefined && body.isUpgrade !== false) return null;
  return parseMovie(body.movie) ?? parseSeries(body.series, body.episodes);
}

const pad = (n: number) => String(n).padStart(2, '0');

const finished = (body: (copy: Copy) => string) => ({
  text: inEachLanguage((copy) => ({ title: copy.download.title, body: body(copy) })),
});

export function describeEvent(body: unknown): { text: Localised } | null {
  const event = parseEvent(body);
  if (!event) return null;
  if (event.kind === 'test') return { text: inEachLanguage((copy) => copy.nasConnected) };
  if (event.kind === 'movie') {
    const year = event.year ? ` (${event.year})` : '';
    return finished((copy) => copy.download.onNas(`${event.title}${year}`));
  }
  const { episodes } = event;
  if (episodes.length > 1) {
    return finished((copy) => copy.download.episodesOnNas(event.title, episodes.length));
  }
  const what =
    episodes.length === 1
      ? ` S${pad(episodes[0].seasonNumber)}E${pad(episodes[0].episodeNumber)}`
      : '';
  return finished((copy) => copy.download.onNas(`${event.title}${what}`));
}
