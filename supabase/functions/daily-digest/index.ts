import { createClient } from 'npm:@supabase/supabase-js@2';

import type { PushText } from '../_shared/notify.ts';
import { notifier, supabaseStore } from '../_shared/push.ts';

// Shared secret so only the scheduled cron job (not the public internet) can
// trigger the digest. verify_jwt is disabled, so this header is the only gate:
// without the secret the function must refuse to boot rather than fall back to a
// default that is readable by anyone with the repository.
const CRON_SECRET = Deno.env.get('CRON_SECRET');
if (!CRON_SECRET) {
  throw new Error('CRON_SECRET is unset. supabase secrets set --env-file supabase/functions/.env');
}
// TMDB read token — provided as a Supabase Edge Function secret:
//   supabase secrets set TMDB_ACCESS_TOKEN=<v4 token>
// When absent, episode-of-the-day detection is skipped (movies still work).
const TMDB_TOKEN = Deno.env.get('TMDB_ACCESS_TOKEN');
const TMDB = 'https://api.themoviedb.org/3';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

// Current hour (0-23) at `date` in the given IANA timezone; falls back to Paris
// if the stored timezone is missing or invalid.
function hourInTz(date: Date, tz: string): number {
  const zone = tz || 'Europe/Paris';
  try {
    const h = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hour: '2-digit',
      hour12: false,
    }).format(date);
    return Number(h) % 24;
  } catch (_e) {
    const h = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Paris',
      hour: '2-digit',
      hour12: false,
    }).format(date);
    return Number(h) % 24;
  }
}

// Hour component of a `time` value like "09:00:00".
function digestHour(t: string | null): number {
  return t ? Number(t.slice(0, 2)) % 24 : 9;
}

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// Does this show have an episode airing on `today`? One TMDB call per show,
// checking next/last episode-to-air.
async function showAiringToday(tvId: number, today: string): Promise<boolean> {
  if (!TMDB_TOKEN) return false;
  try {
    const res = await fetch(`${TMDB}/tv/${tvId}?language=fr-FR`, {
      headers: { Authorization: `Bearer ${TMDB_TOKEN}` },
    });
    if (!res.ok) return false;
    const d = await res.json();
    return [d?.next_episode_to_air?.air_date, d?.last_episode_to_air?.air_date].includes(today);
  } catch (_e) {
    return false;
  }
}

Deno.serve(async (req: Request) => {
  if (req.headers.get('x-cron-secret') !== CRON_SECRET) {
    return json({ error: 'unauthorized' }, 401);
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const today = todayIso();

  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, digest_time, timezone');
  if (profilesError) {
    console.error('daily-digest: could not read profiles', profilesError);
    return json({ error: 'could not read profiles' }, 500);
  }

  // Runs hourly; a user is due when the current hour in their timezone matches
  // their chosen digest_time hour.
  const now = new Date();
  const dueIds = (profiles ?? [])
    .filter((p) => hourInTz(now, p.timezone) === digestHour(p.digest_time))
    .map((p) => p.id);
  if (dueIds.length === 0) return json({ sent: 0, failed: 0, forgotten: 0 });

  // Only users the Digest can reach (switch on, a device) are worth reading entries and
  // asking TMDB for. notify() asks again when sending.
  let userIds: string[];
  try {
    const reachable = await supabaseStore(supabase).recipients(dueIds, 'digest');
    userIds = [...new Set(reachable.map((r) => r.user_id))];
  } catch (error) {
    console.error('daily-digest: could not read recipients', error);
    return json({ error: 'could not read recipients' }, 500);
  }
  if (userIds.length === 0) return json({ sent: 0, failed: 0, forgotten: 0 });

  const { data: entries, error: entriesError } = await supabase
    .from('watch_entries')
    .select('user_id, status, media(media_type, tmdb_id, title, release_date)')
    .in('user_id', userIds);
  if (entriesError) {
    console.error('daily-digest: could not read watch entries', entriesError);
    return json({ error: 'could not read watch entries' }, 500);
  }

  const watchingShows = new Set<number>();
  for (const e of entries ?? []) {
    const m = (e as any).media;
    if (e.status === 'watching' && m?.media_type === 'tv') watchingShows.add(m.tmdb_id);
  }
  const airingToday = new Set<number>();
  await Promise.all(
    [...watchingShows].map(async (id) => {
      if (await showAiringToday(id, today)) airingToday.add(id);
    }),
  );

  const perUser: Record<string, PushText> = {};
  for (const uid of userIds) {
    const titles: string[] = [];
    for (const e of (entries ?? []).filter((x) => x.user_id === uid)) {
      const m = (e as any).media;
      if (!m) continue;
      if (m.media_type === 'movie' && e.status === 'plan_to_watch' && m.release_date === today) {
        titles.push(m.title);
      }
      if (m.media_type === 'tv' && e.status === 'watching' && airingToday.has(m.tmdb_id)) {
        titles.push(`${m.title} (nouvel épisode)`);
      }
    }
    if (titles.length === 0) continue;
    const body =
      titles.length <= 3
        ? titles.join(', ')
        : `${titles.slice(0, 2).join(', ')} +${titles.length - 2}`;
    const title =
      titles.length > 1 ? `${titles.length} sorties aujourd'hui` : 'Une sortie aujourd’hui';
    perUser[uid] = { title, body };
  }

  const recipients = Object.keys(perUser);
  if (recipients.length === 0) return json({ sent: 0, failed: 0, forgotten: 0 });

  try {
    return json(await notifier(supabase)(recipients, 'digest', { perUser }));
  } catch (error) {
    console.error('daily-digest: could not read recipients', error);
    return json({ error: 'could not read recipients' }, 500);
  }
});
