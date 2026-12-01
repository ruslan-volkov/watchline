// The Catalogue without TMDB: what sync-media answers from when TMDB_ACCESS_TOKEN is unset
// (local development, Maestro, an empty local backend). Pure, so Jest can test it.
//
// The app's offline media provider (src/media/mock.ts) reads the same list, so whatever
// Media Search shows without a token is also what the sync can copy. Dates are offsets from
// today, which keeps the Timeline populated whatever day it is.
import { type Catalogue, CatalogueError, type CatalogueRef, type Run } from './catalogue.ts';

export interface FixtureSeason {
  seasonNumber: number;
  episodeCount: number;
  /** Episode titles in order; missing ones are « Épisode N ». */
  episodeTitles: string[];
  /** Days from today to the first Episode; one Episode a week after it. */
  firstAirOffset: number;
}

export interface FixtureMedia {
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  title: string;
  overview: string;
  /** Days from today to the Release Date or Premiere; null when Unannounced. */
  releaseOffset: number | null;
  run: Run | null;
  seasons?: FixtureSeason[];
}

export const FIXTURES: FixtureMedia[] = [
  {
    tmdbId: 100001,
    mediaType: 'movie',
    title: 'Les échos du silence',
    overview: 'Un drame intime sur la mémoire et l’oubli.',
    releaseOffset: 0,
    run: null,
  },
  {
    tmdbId: 100002,
    mediaType: 'movie',
    title: 'Comète',
    overview: 'Deux astronomes traquent un objet qui ne devrait pas exister.',
    releaseOffset: 1,
    run: null,
  },
  {
    tmdbId: 100003,
    mediaType: 'movie',
    title: 'La dernière ligne',
    overview: 'Un thriller ferroviaire en temps réel.',
    releaseOffset: 4,
    run: null,
  },
  {
    tmdbId: 100004,
    mediaType: 'movie',
    title: 'Jardin d’hiver',
    overview: 'Une comédie douce-amère sur une famille recomposée.',
    releaseOffset: 12,
    run: null,
  },
  {
    tmdbId: 100005,
    mediaType: 'movie',
    title: 'Nord magnétique',
    overview: 'Expédition polaire et huis clos glacé.',
    releaseOffset: -40,
    run: null,
  },
  {
    tmdbId: 100006,
    mediaType: 'movie',
    title: 'Papier mâché',
    overview: 'Le portrait d’une artiste au bord de la rupture.',
    releaseOffset: -120,
    run: null,
  },
  {
    tmdbId: 100007,
    mediaType: 'movie',
    title: 'Projet sans titre',
    overview: 'Un film annoncé, sans date de sortie pour l’instant.',
    releaseOffset: null,
    run: null,
  },
  {
    tmdbId: 200001,
    mediaType: 'tv',
    title: 'Marée haute',
    overview: 'Une brigade côtière face à une série de disparitions.',
    releaseOffset: -200,
    run: 'running',
    seasons: [
      {
        seasonNumber: 1,
        episodeCount: 8,
        episodeTitles: [
          'Le rivage',
          'Contre-courant',
          'Fond de cale',
          'Étale',
          'Ressac',
          'Écume',
          'Lame de fond',
          'Marée basse',
        ],
        firstAirOffset: -180,
      },
      {
        seasonNumber: 2,
        episodeCount: 8,
        episodeTitles: [
          'Retour au port',
          'Brume',
          'Filets',
          'Tempête',
          'Phare',
          'Récif',
          'Naufrage',
          'Accalmie',
        ],
        firstAirOffset: -6,
      },
    ],
  },
  {
    tmdbId: 200002,
    mediaType: 'tv',
    title: 'Bureau 14',
    overview: 'Comédie de bureau sur une équipe qui ne devrait pas exister.',
    releaseOffset: -90,
    run: 'ended',
    seasons: [
      {
        seasonNumber: 1,
        episodeCount: 6,
        episodeTitles: [
          'Premier jour',
          'La réunion',
          'Le stagiaire',
          'Pot de départ',
          'Audit',
          'Séminaire',
        ],
        firstAirOffset: -70,
      },
    ],
  },
  {
    tmdbId: 200003,
    mediaType: 'tv',
    title: 'Signal',
    overview: 'Science-fiction : un message reçu 30 ans trop tard.',
    releaseOffset: 2,
    run: 'unreleased',
    seasons: [
      {
        seasonNumber: 1,
        episodeCount: 10,
        episodeTitles: [
          'Réception',
          'Bruit blanc',
          'Fréquence',
          'Écho',
          'Latence',
          'Boucle',
          'Interférence',
          'Portée',
          'Silence radio',
          'Émission',
        ],
        firstAirOffset: 2,
      },
    ],
  },
  {
    tmdbId: 200004,
    mediaType: 'tv',
    title: 'Racines amères',
    overview: 'Saga familiale dans un vignoble en déclin.',
    releaseOffset: -300,
    run: 'running',
    seasons: [
      { seasonNumber: 1, episodeCount: 8, episodeTitles: [], firstAirOffset: -290 },
      { seasonNumber: 2, episodeCount: 8, episodeTitles: [], firstAirOffset: -140 },
      { seasonNumber: 3, episodeCount: 8, episodeTitles: [], firstAirOffset: 5 },
    ],
  },
];

/** `iso` (YYYY-MM-DD) moved by `days`, in calendar days. */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const utcToday = () => new Date().toISOString().slice(0, 10);

export function fixtureCatalogue(deps: { today?: () => string } = {}): Catalogue {
  const today = deps.today ?? utcToday;
  return {
    async fetch(ref: CatalogueRef) {
      const found = FIXTURES.find((f) => f.tmdbId === ref.tmdbId && f.mediaType === ref.mediaType);
      if (!found) {
        throw new CatalogueError('not_found', `no fixture for ${ref.mediaType} ${ref.tmdbId}`);
      }
      return {
        ref,
        title: found.title,
        posterPath: null,
        backdropPath: null,
        releaseDate: found.releaseOffset === null ? null : addDays(today(), found.releaseOffset),
        run: found.run,
      };
    },
  };
}
