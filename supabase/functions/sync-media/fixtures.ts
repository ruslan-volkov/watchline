// The Media the offline Catalogue knows. Data only, with no value imports, so the app's
// offline media provider (packages/client/src/catalogue/mock.ts) can read the same list: whatever Media Search
// shows without a TMDB token is then also what sync-media can copy. Dates are offsets from
// today, which keeps the Timeline populated whatever day it is.
//
// The Series cover each case the app shows differently: Running mid-Season (200001), Ended
// (200002), Unreleased (200003), Running with a Return dated later (200004), Running with
// an undated Return (200005) and Ended with Specials (200006).
import type { Run } from './catalogue.ts';

export interface FixtureSeason {
  /** 0 holds the Specials. */
  seasonNumber: number;
  episodeCount: number;
  /** Episode titles in order; missing ones are « Épisode N ». */
  episodeTitles: string[];
  /** Days from today to the first Episode, one a week after it; null when none is dated. */
  firstAirOffset: number | null;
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
  {
    tmdbId: 200005,
    mediaType: 'tv',
    title: 'Les Veilleurs',
    overview: 'Des gardiens de nuit dans un musée où rien ne dort vraiment.',
    releaseOffset: -150,
    run: 'running',
    seasons: [
      {
        seasonNumber: 1,
        episodeCount: 6,
        episodeTitles: [
          'Première ronde',
          'Salle 12',
          'Le gardien-chef',
          'Alarme',
          'Inventaire',
          'Aube',
        ],
        firstAirOffset: -150,
      },
      // The Return is announced, but nothing is dated yet.
      { seasonNumber: 2, episodeCount: 2, episodeTitles: [], firstAirOffset: null },
    ],
  },
  {
    tmdbId: 200006,
    mediaType: 'tv',
    title: 'Les Copains d’abord',
    overview: 'Six amis, une colocation, et dix ans de dimanches soir.',
    releaseOffset: -200,
    run: 'ended',
    seasons: [
      {
        seasonNumber: 0,
        episodeCount: 2,
        episodeTitles: ['Le réveillon', 'Les retrouvailles'],
        firstAirOffset: -40,
      },
      {
        seasonNumber: 1,
        episodeCount: 6,
        episodeTitles: ['La colocation'],
        firstAirOffset: -200,
      },
      { seasonNumber: 2, episodeCount: 6, episodeTitles: [], firstAirOffset: -120 },
    ],
  },
];
