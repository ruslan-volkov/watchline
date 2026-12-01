// The Daily Digest: who is due this hour, which of their titles are out today, and the
// wording. Kept free of Deno APIs so Jest can test it; the Supabase adapter is ./store.ts.
//
// Air Dates and Release Dates come from the copy of the Catalogue, never from TMDB: the
// nightly sync (0027, 02:00 UTC) keeps the copy fresh. The digest itself stays hourly and
// matches each user's local digest hour, so a digest due before 02:00 UTC (01:00 in Paris
// in winter) reads the previous night's copy.
//
// Which titles it picks is unchanged from the TMDB version, "today" included (the UTC
// date). Aligning it with the Timeline's « Aujourd'hui » belongs to the Agenda work.

import type { Notify, NotifyResult, PushText } from '../_shared/notify.ts';

export interface DigestProfile {
  id: string;
  /** A `time` value like "09:00:00"; 09:00 when null. */
  digestTime: string | null;
  /** IANA time zone; Paris when missing or invalid. */
  timezone: string | null;
}

export interface DigestMedia {
  id: string;
  mediaType: 'movie' | 'tv';
  title: string;
  releaseDate: string | null;
}

export interface DigestEntry {
  userId: string;
  status: string;
  media: DigestMedia | null;
}

/** Where the Digest reads. Every method throws when it can't read. */
export interface DigestStore {
  profiles(): Promise<DigestProfile[]>;
  /** The given users the Digest can reach: switch on and at least one device. */
  reachable(userIds: string[]): Promise<string[]>;
  entries(userIds: string[]): Promise<DigestEntry[]>;
  /** The given Series that have an Episode with an Air Date of `day` in the copy. */
  seriesAiringOn(mediaIds: string[], day: string): Promise<string[]>;
}

const NOTHING: NotifyResult = { sent: 0, failed: 0, forgotten: 0 };

function hourIn(date: Date, zone: string): number {
  const h = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hour: '2-digit',
    hour12: false,
  }).format(date);
  return Number(h) % 24;
}

/** Hour (0-23) at `date` in `tz`; Paris when the zone is missing or invalid. */
function hourInTz(date: Date, tz: string | null): number {
  try {
    return hourIn(date, tz || 'Europe/Paris');
  } catch (_e) {
    return hourIn(date, 'Europe/Paris');
  }
}

function digestHour(t: string | null): number {
  return t ? Number(t.slice(0, 2)) % 24 : 9;
}

function wording(titles: string[]): PushText {
  const body =
    titles.length <= 3
      ? titles.join(', ')
      : `${titles.slice(0, 2).join(', ')} +${titles.length - 2}`;
  const title =
    titles.length > 1 ? `${titles.length} sorties aujourd'hui` : 'Une sortie aujourd’hui';
  return { title, body };
}

/** Sends the Digest to every user due at `now`. Throws when a read fails, before sending anything. */
export function createDigest({ store, notify }: { store: DigestStore; notify: Notify }) {
  return async function digest(now: Date): Promise<NotifyResult> {
    const today = now.toISOString().slice(0, 10);

    const dueIds = (await store.profiles())
      .filter((p) => hourInTz(now, p.timezone) === digestHour(p.digestTime))
      .map((p) => p.id);
    if (dueIds.length === 0) return NOTHING;

    // Only users the Digest can reach are worth reading entries for. notify() asks again
    // when sending.
    const userIds = [...new Set(await store.reachable(dueIds))];
    if (userIds.length === 0) return NOTHING;

    const entries = await store.entries(userIds);
    const watchingSeries = [
      ...new Set(
        entries
          .filter((e) => e.status === 'watching' && e.media?.mediaType === 'tv')
          .map((e) => (e.media as DigestMedia).id),
      ),
    ];
    const airing = new Set(
      watchingSeries.length > 0 ? await store.seriesAiringOn(watchingSeries, today) : [],
    );

    const perUser: Record<string, PushText> = {};
    for (const uid of userIds) {
      const titles: string[] = [];
      for (const e of entries.filter((x) => x.userId === uid)) {
        const m = e.media;
        if (!m) continue;
        if (m.mediaType === 'movie' && e.status === 'plan_to_watch' && m.releaseDate === today) {
          titles.push(m.title);
        }
        if (m.mediaType === 'tv' && e.status === 'watching' && airing.has(m.id)) {
          titles.push(`${m.title} (nouvel épisode)`);
        }
      }
      if (titles.length > 0) perUser[uid] = wording(titles);
    }

    const recipients = Object.keys(perUser);
    if (recipients.length === 0) return NOTHING;
    return notify(recipients, 'digest', { perUser });
  };
}
