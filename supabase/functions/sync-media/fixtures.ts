// The Media the offline Catalogue knows. Data only, with no value imports, so the app's
// offline media provider (packages/client/src/catalogue/mock.ts) can read the same list: whatever Media Search
// shows without a TMDB token is then also what sync-media can copy. Dates are offsets from
// today, which keeps the Timeline populated whatever day it is.
//
// The Series cover each case the app shows differently: Running mid-Season with one Special
// (200001), Ended (200002), Unreleased (200003), Running with a Return dated later (200004),
// Running with an undated Return (200005) and Ended with Specials (200006).
import type { Run } from './catalogue.ts';

export interface FixtureSeason {
  /** 0 holds the Specials. */
  seasonNumber: number;
  episodeCount: number;
  /** Episode titles in order; missing ones are « Épisode N ». */
  episodeTitles: string[];
  /** The same in English; missing ones are "Episode N". */
  episodeTitlesEn: string[];
  /** Days from today to the first Episode, one a week after it; null when none is dated. */
  firstAirOffset: number | null;
}

export interface FixtureMedia {
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  /** In French, the Media's own language. */
  title: string;
  overview: string;
  /** In English (docs/adr/0012); null where the Catalogue has no English text. */
  titleEn: string;
  overviewEn: string | null;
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
    titleEn: 'Echoes of Silence',
    overviewEn: 'An intimate drama about memory and forgetting.',
    releaseOffset: 0,
    run: null,
  },
  {
    tmdbId: 100002,
    mediaType: 'movie',
    title: 'Comète',
    overview: 'Deux astronomes traquent un objet qui ne devrait pas exister.',
    titleEn: 'Comet',
    overviewEn: 'Two astronomers track an object that shouldn’t exist.',
    releaseOffset: 1,
    run: null,
  },
  {
    tmdbId: 100003,
    mediaType: 'movie',
    title: 'La dernière ligne',
    overview: 'Un thriller ferroviaire en temps réel.',
    titleEn: 'The Last Line',
    overviewEn: 'A real-time railway thriller.',
    releaseOffset: 4,
    run: null,
  },
  {
    tmdbId: 100004,
    mediaType: 'movie',
    title: 'Jardin d’hiver',
    overview: 'Une comédie douce-amère sur une famille recomposée.',
    titleEn: 'Winter Garden',
    overviewEn: 'A bittersweet comedy about a blended family.',
    releaseOffset: 12,
    run: null,
  },
  {
    tmdbId: 100005,
    mediaType: 'movie',
    title: 'Nord magnétique',
    overview: 'Expédition polaire et huis clos glacé.',
    titleEn: 'Magnetic North',
    overviewEn: 'A polar expedition, sealed in by the ice.',
    releaseOffset: -40,
    run: null,
  },
  {
    tmdbId: 100006,
    mediaType: 'movie',
    title: 'Papier mâché',
    overview: 'Le portrait d’une artiste au bord de la rupture.',
    titleEn: 'Papier-Mâché',
    // No English overview: readers in English fall back to the French one.
    overviewEn: null,
    releaseOffset: -120,
    run: null,
  },
  {
    tmdbId: 100007,
    mediaType: 'movie',
    title: 'Projet sans titre',
    overview: 'Un film annoncé, sans date de sortie pour l’instant.',
    titleEn: 'Untitled Project',
    overviewEn: 'An announced film, with no release date yet.',
    releaseOffset: null,
    run: null,
  },
  {
    tmdbId: 200001,
    mediaType: 'tv',
    title: 'Marée haute',
    overview: 'Une brigade côtière face à une série de disparitions.',
    titleEn: 'High Tide',
    overviewEn: 'A coastal squad faces a string of disappearances.',
    releaseOffset: -200,
    run: 'running',
    seasons: [
      // One Special, for the web journey to Mark.
      {
        seasonNumber: 0,
        episodeCount: 1,
        episodeTitles: ['Les coulisses'],
        episodeTitlesEn: ['Behind the Scenes'],
        firstAirOffset: -100,
      },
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
        episodeTitlesEn: [
          'The Shore',
          'Undertow',
          'Bilge',
          'Slack Water',
          'Backwash',
          'Foam',
          'Ground Swell',
          'Low Tide',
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
        episodeTitlesEn: [
          'Back to Port',
          'Fog',
          'Nets',
          'Storm',
          'Lighthouse',
          'Reef',
          'Shipwreck',
          'Lull',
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
    titleEn: 'Office 14',
    overviewEn: 'An office comedy about a team that shouldn’t exist.',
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
        episodeTitlesEn: [
          'First Day',
          'The Meeting',
          'The Intern',
          'Leaving Do',
          'Audit',
          'Away Day',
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
    titleEn: 'Signal',
    overviewEn: 'Science fiction: a message received 30 years too late.',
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
        episodeTitlesEn: [
          'Reception',
          'White Noise',
          'Frequency',
          'Echo',
          'Latency',
          'Loop',
          'Interference',
          'Range',
          'Radio Silence',
          'Transmission',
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
    titleEn: 'Bitter Roots',
    overviewEn: 'A family saga in a declining vineyard.',
    releaseOffset: -300,
    run: 'running',
    seasons: [
      {
        seasonNumber: 1,
        episodeCount: 8,
        episodeTitles: [],
        episodeTitlesEn: [],
        firstAirOffset: -290,
      },
      {
        seasonNumber: 2,
        episodeCount: 8,
        episodeTitles: [],
        episodeTitlesEn: [],
        firstAirOffset: -140,
      },
      {
        seasonNumber: 3,
        episodeCount: 8,
        episodeTitles: [],
        episodeTitlesEn: [],
        firstAirOffset: 5,
      },
    ],
  },
  {
    tmdbId: 200005,
    mediaType: 'tv',
    title: 'Les Veilleurs',
    overview: 'Des gardiens de nuit dans un musée où rien ne dort vraiment.',
    titleEn: 'The Watchers',
    overviewEn: 'Night guards in a museum where nothing really sleeps.',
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
        episodeTitlesEn: ['First Round', 'Room 12', 'The Head Guard', 'Alarm', 'Inventory', 'Dawn'],
        firstAirOffset: -150,
      },
      // The Return is announced, but nothing is dated yet.
      {
        seasonNumber: 2,
        episodeCount: 2,
        episodeTitles: [],
        episodeTitlesEn: [],
        firstAirOffset: null,
      },
    ],
  },
  {
    tmdbId: 200006,
    mediaType: 'tv',
    title: 'Les Copains d’abord',
    overview: 'Six amis, une colocation, et dix ans de dimanches soir.',
    titleEn: 'Friends First',
    overviewEn: 'Six friends, one flatshare, and ten years of Sunday nights.',
    releaseOffset: -200,
    run: 'ended',
    seasons: [
      {
        seasonNumber: 0,
        episodeCount: 2,
        episodeTitles: ['Le réveillon', 'Les retrouvailles'],
        episodeTitlesEn: ['New Year’s Eve', 'The Reunion'],
        firstAirOffset: -40,
      },
      {
        seasonNumber: 1,
        episodeCount: 6,
        episodeTitles: ['La colocation'],
        episodeTitlesEn: ['The Flatshare'],
        firstAirOffset: -200,
      },
      {
        seasonNumber: 2,
        episodeCount: 6,
        episodeTitles: [],
        episodeTitlesEn: [],
        firstAirOffset: -120,
      },
    ],
  },
];
