// The Daily Digest: which titles of each due user are out today, and the wording. Kept
// free of Deno APIs so Jest can test it; the Supabase adapter is ./store.ts.
//
// Who is due this hour is the database's answer (digest_due_users, 0033), read a page at a
// time and sent a page at a time, so no read on the Digest's path is unbounded.
//
// Air Dates and Release Dates come from the copy of the Catalogue, never from TMDB: the
// nightly sync (0027, 02:00 UTC) keeps the copy fresh. The digest itself stays hourly and
// matches each user's local digest hour, so a digest due before 02:00 UTC (01:00 in Paris
// in winter) reads the previous night's copy.
//
// Which titles it picks is unchanged from the TMDB version, "today" included (the UTC
// date). Aligning it with the Timeline's « Aujourd'hui » belongs to the Agenda work.

import type { Notify, NotifyResult, PushText } from '../_shared/notify.ts';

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
  /**
   * Up to `pageSize` users due now, in id order, after the user `after` (from the start
   * when null). Due: Digest on, a device, and their local hour now is their Digest hour.
   */
  dueUsers(after: string | null, pageSize: number): Promise<string[]>;
  entries(userId: string): Promise<DigestEntry[]>;
  /** The given Series that have an Episode with an Air Date of `day` in the copy. */
  seriesAiringOn(mediaIds: string[], day: string): Promise<string[]>;
}

const NOTHING: NotifyResult = { sent: 0, failed: 0, forgotten: 0 };

function wording(titles: string[]): PushText {
  const body =
    titles.length <= 3
      ? titles.join(', ')
      : `${titles.slice(0, 2).join(', ')} +${titles.length - 2}`;
  const title =
    titles.length > 1 ? `${titles.length} sorties aujourd'hui` : 'Une sortie aujourd’hui';
  return { title, body };
}

/**
 * Users per page. notify() reads every device of a page in one call, so this keeps that
 * read under the Data API's 1000 rows unless users average more than five devices.
 */
export const DIGEST_PAGE_SIZE = 200;

/** One user's Digest, or null when nothing of theirs is out today. */
async function digestFor(store: DigestStore, uid: string, today: string): Promise<PushText | null> {
  const entries = await store.entries(uid);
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

  const titles: string[] = [];
  for (const e of entries) {
    const m = e.media;
    if (!m) continue;
    if (m.mediaType === 'movie' && e.status === 'plan_to_watch' && m.releaseDate === today) {
      titles.push(m.title);
    }
    if (m.mediaType === 'tv' && e.status === 'watching' && airing.has(m.id)) {
      titles.push(`${m.title} (nouvel épisode)`);
    }
  }
  return titles.length > 0 ? wording(titles) : null;
}

/**
 * Sends the Digest to every user due now, a page at a time. Throws when a read fails; the
 * pages already sent stay sent.
 */
export function createDigest({
  store,
  notify,
  pageSize = DIGEST_PAGE_SIZE,
}: {
  store: DigestStore;
  notify: Notify;
  pageSize?: number;
}) {
  return async function digest(now: Date): Promise<NotifyResult> {
    const today = now.toISOString().slice(0, 10);
    const total: NotifyResult = { ...NOTHING };

    let after: string | null = null;
    for (;;) {
      const page = await store.dueUsers(after, pageSize);
      if (page.length === 0) break;

      const perUser: Record<string, PushText> = {};
      for (const uid of page) {
        const text = await digestFor(store, uid, today);
        if (text) perUser[uid] = text;
      }
      const recipients = Object.keys(perUser);
      if (recipients.length > 0) {
        const sent = await notify(recipients, 'digest', { perUser });
        total.sent += sent.sent;
        total.failed += sent.failed;
        total.forgotten += sent.forgotten;
      }

      if (page.length < pageSize) break;
      after = page[page.length - 1];
    }
    return total;
  };
}
