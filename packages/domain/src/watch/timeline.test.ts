import { groupTimeline, type TimelineItem } from '@watchline/domain';

const TODAY = '2026-12-15';

let n = 0;
const item = (over: Partial<TimelineItem>): TimelineItem => {
  n += 1;
  return {
    entryId: `entry-${n}`,
    mediaId: `media-${n}`,
    tmdbId: n,
    mediaType: 'movie',
    title: `Titre ${n}`,
    posterPath: null,
    backdropPath: null,
    kind: 'release',
    date: null,
    episode: null,
    ...over,
  };
};

const movie = (title: string, date: string | null) => item({ title, date });
const premiere = (title: string, date: string | null) =>
  item({ title, date, kind: 'premiere', mediaType: 'tv' });
const episode = (
  title: string,
  date: string | null,
  seasonNumber: number,
  episodeNumber: number,
  episodeTitle = 'Un épisode',
) =>
  item({
    title,
    date,
    kind: 'episode',
    mediaType: 'tv',
    episode: { seasonNumber, episodeNumber, title: episodeTitle },
  });
const upToDate = (title: string) => item({ title, kind: 'episode', mediaType: 'tv' });

/** The Timeline as `bucket: title, title`. */
const timelineOf = (items: TimelineItem[]) =>
  groupTimeline(items, TODAY).timeline.map(
    ([bucket, rows]) => `${bucket}: ${rows.map((r) => r.title).join(', ')}`,
  );

describe('groupTimeline: the 14-day window', () => {
  const items = [movie('Il y a 14 jours', '2026-12-01'), movie('Il y a 15 jours', '2026-11-30')];

  it('keeps an item out 14 days ago on the Timeline, under « Sortis récemment »', () => {
    expect(timelineOf(items)).toEqual(['Sortis récemment: Il y a 14 jours']);
  });

  it('moves an item out 15 days ago to Catch-up', () => {
    expect(groupTimeline(items, TODAY).catchUp.map((r) => r.title)).toEqual(['Il y a 15 jours']);
  });
});

describe('groupTimeline: the proximity groups', () => {
  it('groups by how soon, the soonest group first, each by date', () => {
    const items = [
      movie('Plus tard', '2027-03-01'),
      movie('Dans 3 semaines', '2027-01-05'),
      movie('Semaine prochaine', '2026-12-24'),
      movie('Dans 3 jours', '2026-12-18'),
      movie('Demain', '2026-12-16'),
      episode('Aujourd’hui', TODAY, 1, 4),
      movie('Hier', '2026-12-14'),
      movie('Il y a 10 jours', '2026-12-05'),
    ];
    expect(timelineOf(items)).toEqual([
      'Sortis récemment: Il y a 10 jours, Hier',
      "Aujourd'hui: Aujourd’hui",
      'Demain: Demain',
      'Dans 3 jours: Dans 3 jours',
      'La semaine prochaine: Semaine prochaine',
      'Dans 3 semaines: Dans 3 semaines',
      'Plus tard: Plus tard',
    ]);
  });

  it('keeps the wording of each kind', () => {
    const rows = groupTimeline(
      [
        movie('Film', '2026-12-17'),
        premiere('Série', '2026-12-17'),
        episode('Épisode', '2026-12-17', 2, 3),
        movie('Film sorti', '2026-12-13'),
        episode('Épisode sorti', '2026-12-14', 1, 1),
      ],
      TODAY,
    ).timeline.flatMap(([, r]) => r.map((row) => `${row.title}: ${row.subtitle}`));
    expect(rows).toEqual([
      'Film sorti: Sorti il y a 2 jours',
      'Épisode sorti: S1E1 dispo hier',
      'Épisode: S2E3 dans 2 jours',
      'Film: Sort dans 2 jours',
      'Série: dans 2 jours',
    ]);
  });
});

describe('groupTimeline: what the check does', () => {
  const rows = groupTimeline(
    [
      movie('Film sorti', TODAY),
      movie('Film à venir', '2026-12-16'),
      premiere('Série', TODAY),
      episode('Épisode diffusé', TODAY, 1, 2),
      episode('Épisode à venir', '2026-12-16', 1, 3),
    ],
    TODAY,
  ).timeline.flatMap(([, r]) => r);
  const check = (title: string) => rows.find((r) => r.title === title)?.check;

  it.each([
    ['a released Movie is set Completed', 'Film sorti', 'movie'],
    ['a Movie still to come has no check', 'Film à venir', null],
    ['a Premiere has no check', 'Série', null],
    ['an Aired Next Episode is Marked', 'Épisode diffusé', 'episode'],
    ['a Next Episode still to air has no check', 'Épisode à venir', null],
  ])('%s', (_case, title, expected) => {
    expect(check(title)).toBe(expected);
  });
});

describe('groupTimeline: Catch-up', () => {
  it('lists what came out more than 14 days ago, oldest first, with its wording', () => {
    const { catchUp } = groupTimeline(
      [
        episode('Série en retard', '2026-10-01', 1, 2, 'Salle 12'),
        movie('Vieux film', '2026-09-01'),
        premiere('Vieille série', '2026-11-01'),
      ],
      TODAY,
    );
    expect(catchUp.map((r) => `${r.title}: ${r.subtitle} (${r.check})`)).toEqual([
      'Vieux film: Sorti · à voir (movie)',
      'Série en retard: S1E2 · Salle 12 (episode)',
      'Vieille série: Dispo · à commencer (null)',
    ]);
  });
});

describe('groupTimeline: the undated shelf', () => {
  it('holds every item with no date, and only those', () => {
    const { timeline, catchUp, undated } = groupTimeline(
      [
        movie('Film', null),
        premiere('Série', null),
        episode('Épisode', null, 2, 1),
        upToDate('À jour'),
        movie('Daté', '2026-12-16'),
      ],
      TODAY,
    );
    expect(undated.map((r) => `${r.title}: ${r.subtitle}`)).toEqual([
      'À jour: À jour · suite non datée',
      'Épisode: S2E1 · date non annoncée',
      'Film: Film · sortie non datée',
      'Série: Série · sortie non datée',
    ]);
    expect(timeline.flatMap(([, r]) => r).map((r) => r.title)).toEqual(['Daté']);
    expect(catchUp).toEqual([]);
  });
});

describe('groupTimeline: the Timeline by month', () => {
  it('holds every dated item at its date, past and future, with its wording', () => {
    const { byMonth } = groupTimeline(
      [
        movie('Vieux film', '2025-03-01'),
        episode('Série en retard', '2026-10-01', 1, 2),
        premiere('Série à venir', '2027-02-01'),
        movie('Film à venir', '2026-12-16'),
        episode('Épisode du jour', TODAY, 3, 4),
      ],
      TODAY,
    );
    expect(byMonth.map((c) => `${c.date} ${c.title}: ${c.subtitle}`)).toEqual([
      '2025-03-01 Vieux film: Film',
      '2026-10-01 Série en retard: S1E2',
      '2026-12-15 Épisode du jour: S3E4',
      '2026-12-16 Film à venir: Film',
      '2027-02-01 Série à venir: Série',
    ]);
  });

  it('leaves out undated items', () => {
    const { byMonth } = groupTimeline(
      [
        movie('Film', null),
        premiere('Série', null),
        episode('Épisode', null, 2, 1),
        upToDate('À jour'),
      ],
      TODAY,
    );
    expect(byMonth).toEqual([]);
  });
});
