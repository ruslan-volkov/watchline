import {
  airDate,
  Constants,
  type CopyEpisode,
  type DownloadState,
  EntryError,
  groupByMonth,
  groupTimeline,
  nowWatchingCard,
  type MediaDetails,
  releaseLine,
  seriesProgressLine,
  type TimelineItem,
  watchlistSubtitle,
} from '@watchline/domain';
import { LANGUAGES, SHARED_NAMESPACE, sharedResources } from '@watchline/i18n';

jest.mock('expo-localization', () => ({ getLocales: () => [{ languageTag: 'de-DE' }] }));

import {
  airDateText,
  byMonthSubtitleText,
  catchUpSubtitleText,
  countdownText,
  dayMonthText,
  downloadStateText,
  entryErrorMessage,
  i18n,
  monthHeaderText,
  nowWatchingSubtitleText,
  progressCounts,
  progressText,
  releaseText,
  statusLabel,
  timelineGroupText,
  undatedSubtitleText,
  usernameErrorMessage,
  watchlistSubtitleText,
} from '@/lib/i18n';

describe('the phone’s i18n instance', () => {
  it('starts in the device’s language, English on a device in another one', () => {
    expect(i18n.language).toBe('en');
    expect(i18n.t('signIn.submit', { ns: 'mobile' })).toBe('Sign in');
  });

  afterEach(() => i18n.changeLanguage('fr'));

  it.each([
    ['fr', 'À voir', 'Se connecter'],
    ['en', 'Plan to watch', 'Sign in'],
  ])('renders a shared and a mobile message in %s', async (language, shared, mobile) => {
    await i18n.changeLanguage(language);

    expect([statusLabel('plan_to_watch'), i18n.t('signIn.submit', { ns: 'mobile' })]).toEqual([
      shared,
      mobile,
    ]);
  });

  it('switches live: what was French reads in English after the change, and back', async () => {
    const read = () => [statusLabel('watching'), i18n.t('signIn.submit', { ns: 'mobile' })];
    await i18n.changeLanguage('fr');
    expect(read()).toEqual(['En cours', 'Se connecter']);

    await i18n.changeLanguage('en');
    expect(read()).toEqual(['Watching', 'Sign in']);

    await i18n.changeLanguage('fr');
    expect(read()).toEqual(['En cours', 'Se connecter']);
  });
});

describe('the shared Status labels from @watchline/i18n', () => {
  const statuses = [...Constants.public.Enums.watch_status].sort();

  it.each(LANGUAGES)('has a label for every watch status in %s', (language) => {
    const { status } = sharedResources[language][SHARED_NAMESPACE];
    expect(Object.keys(status).sort()).toEqual(statuses);
  });
});

describe('the phone’s French, read through i18next', () => {
  it('labels each Status', () => {
    expect(Constants.public.Enums.watch_status.map(statusLabel)).toEqual([
      'À voir',
      'En cours',
      'Vu',
      'Abandonné',
    ]);
  });

  it('states the release line', () => {
    const now = new Date(2026, 2, 15, 12);
    const movie: MediaDetails = {
      tmdbId: 1,
      mediaType: 'movie',
      title: 'Film',
      posterPath: null,
      releaseDate: '2025-07-09',
    };
    const line = releaseLine(movie, now);
    expect(line && releaseText(line)).toBe('Sorti le 9 juillet 2025');

    const series: MediaDetails = {
      ...movie,
      mediaType: 'tv',
      releaseDate: null,
      status: 'Returning Series',
      lastEpisodeToAir: { seasonNumber: 1, episodeNumber: 8, title: 'É8', airDate: '2026-01-10' },
      nextEpisodeToAir: { seasonNumber: 2, episodeNumber: 1, title: 'É1', airDate: '2026-04-01' },
    };
    const returning = releaseLine(series, now);
    expect(returning && releaseText(returning)).toBe('Reprise le 1er avril 2026 · saison 2');
  });

  it('states Series Progress', () => {
    const next = seriesProgressLine({
      nextEpisode: { seasonNumber: 2, episodeNumber: 3, title: 'É3', airDate: null },
      watched: 4,
      total: 10,
    });
    expect([progressText(next), progressCounts(next)]).toEqual(['Prochain : S2E3', '4/10']);
    expect(progressText(seriesProgressLine({ nextEpisode: null, watched: 10, total: 10 }))).toBe(
      'À jour',
    );
  });

  it('explains a refused change', () => {
    expect(
      entryErrorMessage(
        new EntryError('not_all_aired', [
          { seasonNumber: 1, episodeNumber: 3 },
          { seasonNumber: 1, episodeNumber: 4 },
          { seasonNumber: 1, episodeNumber: 5 },
          { seasonNumber: 1, episodeNumber: 6 },
        ]),
      ),
    ).toBe(
      'S1E3, S1E4, S1E5 et 1 autre ne sont pas encore diffusés : la série ne peut pas encore être marquée vue.',
    );
    expect(entryErrorMessage(new EntryError('entry_not_found', []))).toBe(
      'Ce titre n’est plus dans ton suivi.',
    );
    expect(entryErrorMessage(new Error('Network request failed'))).toBe(
      'Impossible d’enregistrer pour le moment. Réessaie dans un instant.',
    );
  });

  it('says a Username another User holds is taken, and nothing for other failures', () => {
    const conflict = {
      message: 'duplicate key value violates unique constraint "profiles_username_lower_key"',
      code: '23505',
    };

    expect(usernameErrorMessage(conflict)).toBe('Ce pseudo est déjà pris');
    expect(usernameErrorMessage(new Error('Network request failed'))).toBeUndefined();
  });
});

describe('the phone’s French for Home and the Timeline, word for word as before the codes', () => {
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
  const movie = (date: string | null) => item({ date });
  const premiere = (date: string | null) => item({ date, kind: 'premiere', mediaType: 'tv' });
  const episode = (date: string | null, seasonNumber: number, episodeNumber: number) =>
    item({
      date,
      kind: 'episode',
      mediaType: 'tv',
      episode: { seasonNumber, episodeNumber, title: 'Salle 12' },
    });

  it('names the Timeline groups, in their order', () => {
    const { timeline } = groupTimeline(
      [
        movie('2027-03-01'),
        movie('2027-01-05'),
        movie('2026-12-24'),
        movie('2026-12-18'),
        movie('2026-12-16'),
        movie(TODAY),
        movie('2026-12-05'),
      ],
      TODAY,
    );
    expect(timeline.map(({ group }) => timelineGroupText(group))).toEqual([
      'Sortis récemment',
      "Aujourd'hui",
      'Demain',
      'Dans 3 jours',
      'La semaine prochaine',
      'Dans 3 semaines',
      'Plus tard',
    ]);
  });

  it('counts down on each Timeline row', () => {
    const { timeline } = groupTimeline(
      [
        movie('2026-12-13'),
        episode('2026-12-14', 1, 1),
        movie(TODAY),
        episode(TODAY, 1, 5),
        premiere(TODAY),
        episode('2026-12-16', 1, 5),
        movie('2026-12-17'),
        episode('2026-12-17', 2, 3),
        premiere('2026-12-17'),
        movie('2026-12-29'),
      ],
      TODAY,
    );
    expect(timeline.flatMap(({ rows }) => rows.map((r) => countdownText(r.subtitle)))).toEqual([
      'Sorti il y a 2 jours',
      'S1E1 dispo hier',
      'Sort aujourd’hui',
      'S1E5 disponible',
      'disponible',
      'S1E5 demain',
      'Sort dans 2 jours',
      'S2E3 dans 2 jours',
      'dans 2 jours',
      'Sort dans 2 sem.',
    ]);
  });

  it('writes the Catch-up and undated subtitles', () => {
    const { catchUp, undated } = groupTimeline(
      [
        movie('2026-09-01'),
        episode('2026-10-01', 1, 2),
        premiere('2026-11-01'),
        movie(null),
        premiere(null),
        episode(null, 2, 1),
        item({ kind: 'episode', mediaType: 'tv' }),
      ],
      TODAY,
    );
    expect(catchUp.map((r) => catchUpSubtitleText(r.subtitle))).toEqual([
      'Sorti · à voir',
      'S1E2 · Salle 12',
      'Dispo · à commencer',
    ]);
    expect(undated.map((r) => undatedSubtitleText(r.subtitle)).sort()).toEqual([
      'Film · sortie non datée',
      'S2E1 · date non annoncée',
      'Série · sortie non datée',
      'À jour · suite non datée',
    ]);
  });

  it('writes the by-month headers, subtitles and dates', () => {
    const { byMonth } = groupTimeline(
      [movie('2025-03-01'), episode('2026-10-01', 1, 2), premiere('2027-02-01')],
      TODAY,
    );
    expect(
      byMonth.map((it) => `${dayMonthText(it.date)} · ${byMonthSubtitleText(it.subtitle)}`),
    ).toEqual(['1 mars · Film', '1 oct. · S1E2', '1 févr. · Série']);
    expect(groupByMonth(byMonth, TODAY).map((g) => monthHeaderText(g.header))).toEqual([
      '2025',
      'Octobre 2026',
      'Février 2027',
    ]);
  });

  it('writes an Episode’s Air Date as a countdown, then a date', () => {
    const now = new Date(2026, 11, 15, 12);
    expect(
      ['2026-12-15', '2026-12-16', '2026-12-19', '2027-01-12'].map((d) =>
        airDateText(airDate(d, now)),
      ),
    ).toEqual(['Disponible', 'Demain', 'Dans 4 jours', '12 janv.']);
  });
});

describe('the phone’s French for the Watchlist, the Now Watching card and the NAS', () => {
  it('counts down to a Watchlist title’s release, and a Series’ Premiere', () => {
    const TODAY = '2026-12-31';
    expect(
      [
        { release_date: null, media_type: 'tv' as const },
        { release_date: '2026-03-01', media_type: 'movie' as const },
        { release_date: '2027-01-01', media_type: 'movie' as const },
        { release_date: '2027-01-03', media_type: 'tv' as const },
        { release_date: '2027-01-21', media_type: 'tv' as const },
      ].map((media) => watchlistSubtitleText(watchlistSubtitle(media, TODAY))),
    ).toEqual([
      'Date non annoncée',
      'Disponible',
      'Sort demain',
      'Première dans 3 jours',
      'Première dans 3 sem.',
    ]);
  });

  it('shows the Now Watching card’s Next Episode, or « À jour » once the User is up to date', () => {
    const ep = (e: number): CopyEpisode => ({
      seasonNumber: 1,
      episodeNumber: e,
      title: `Épisode ${e}`,
      airDate: '2026-01-01',
    });
    const copy = {
      run: 'running' as const,
      seasons: [{ seasonNumber: 1, name: 'Saison 1', isSpecial: false, episodes: [ep(1), ep(2)] }],
    };
    const subtitle = (...args: Parameters<typeof nowWatchingCard>) =>
      nowWatchingSubtitleText(nowWatchingCard(...args).subtitle);
    const mark = (...episodes: number[]) =>
      episodes.map((episodeNumber) => ({ seasonNumber: 1, episodeNumber }));
    const TODAY = '2026-12-01';

    expect([
      subtitle(copy, mark(1), TODAY),
      subtitle(copy, mark(1, 2), TODAY),
      subtitle({ run: 'unreleased', seasons: [] }, [], TODAY),
      subtitle(null, mark(1), TODAY),
    ]).toEqual(['S1E2 · 1/2', 'À jour · 2/2', 'Épisodes à venir', 'Épisodes indisponibles']);
  });

  it('names each download state, and leaves the idle label to the caller', () => {
    const states: DownloadState[] = [
      { kind: 'wanted' },
      { kind: 'queued' },
      { kind: 'downloading', progress: 0.424 },
      { kind: 'downloaded' },
      { kind: 'partial', done: 3, total: 10 },
      { kind: 'none' },
    ];
    expect(states.map((state) => downloadStateText(state, 'Télécharger'))).toEqual([
      'En attente d’une source sur le NAS',
      'En file d’attente',
      'Téléchargement · 42 %',
      'Sur le NAS',
      '3/10 sur le NAS',
      'Télécharger',
    ]);
  });
});
