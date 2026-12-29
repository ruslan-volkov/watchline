// PROTOTYPE, throwaway: made-up lists for issue #465.
export type Page =
  | 'home'
  | 'watchlist'
  | 'library'
  | 'friends'
  | 'recommendations'
  | 'search'
  | 'media'
  | 'settings'
  | 'privacy';

export type LinkedPage = 'watchlist' | 'library' | 'friends' | 'recommendations';

export const pageNames: Record<Page, string> = {
  home: 'Home',
  watchlist: 'Watchlist',
  library: 'Library',
  friends: 'Friends',
  recommendations: 'Recommendations',
  search: 'Media Search',
  media: 'Severance',
  settings: 'Settings',
  privacy: 'Privacy policy',
};

export type Status = 'plan_to_watch' | 'watching' | 'completed' | 'dropped';
export const statusNames: Record<Status, string> = {
  plan_to_watch: 'Plan to watch',
  watching: 'Watching',
  completed: 'Completed',
  dropped: 'Dropped',
};

export interface Entry {
  title: string;
  kind: 'Movie' | 'Series';
  year: number;
  status: Status;
  hue: number;
  rating?: number;
  progress?: [number, number];
  next?: string;
  paused?: boolean;
}

export const entries: Entry[] = [
  {
    title: 'Severance',
    kind: 'Series',
    year: 2022,
    status: 'watching',
    hue: 200,
    progress: [14, 19],
    next: 'S2 E6 · Attila',
    rating: 5,
  },
  {
    title: 'The Bear',
    kind: 'Series',
    year: 2022,
    status: 'watching',
    hue: 20,
    progress: [21, 38],
    next: 'S3 E4 · Violet',
    rating: 4,
  },
  {
    title: 'Slow Horses',
    kind: 'Series',
    year: 2022,
    status: 'watching',
    hue: 95,
    progress: [18, 30],
    next: 'S4 E1 · Identity Theft',
  },
  {
    title: 'Andor',
    kind: 'Series',
    year: 2022,
    status: 'watching',
    hue: 30,
    progress: [12, 24],
    next: 'S2 E1 · One Year Later',
    rating: 4.5,
  },
  {
    title: 'Shōgun',
    kind: 'Series',
    year: 2024,
    status: 'watching',
    hue: 355,
    progress: [3, 10],
    next: 'S1 E4 · The Eightfold Fence',
  },
  { title: 'Dune: Part Three', kind: 'Movie', year: 2026, status: 'plan_to_watch', hue: 35 },
  { title: 'Perfect Days', kind: 'Movie', year: 2023, status: 'plan_to_watch', hue: 170 },
  { title: 'The Zone of Interest', kind: 'Movie', year: 2023, status: 'plan_to_watch', hue: 130 },
  { title: 'Anatomy of a Fall', kind: 'Movie', year: 2023, status: 'plan_to_watch', hue: 210 },
  { title: 'Pachinko', kind: 'Series', year: 2022, status: 'plan_to_watch', hue: 290 },
  { title: 'Silo', kind: 'Series', year: 2023, status: 'plan_to_watch', hue: 50, paused: true },
  { title: 'Past Lives', kind: 'Movie', year: 2023, status: 'completed', hue: 225, rating: 4.5 },
  { title: 'Aftersun', kind: 'Movie', year: 2022, status: 'completed', hue: 190, rating: 5 },
  { title: 'Chernobyl', kind: 'Series', year: 2019, status: 'completed', hue: 75, rating: 5 },
  { title: 'Oppenheimer', kind: 'Movie', year: 2023, status: 'completed', hue: 15, rating: 4 },
  { title: 'Arcane', kind: 'Series', year: 2021, status: 'completed', hue: 310, rating: 4.5 },
  { title: 'Station Eleven', kind: 'Series', year: 2021, status: 'completed', hue: 240, rating: 4 },
  { title: 'The Idol', kind: 'Series', year: 2023, status: 'dropped', hue: 330, rating: 1 },
  { title: 'Foundation', kind: 'Series', year: 2021, status: 'dropped', hue: 260, rating: 2 },
];

export const timeline = [
  { when: 'Today', items: [{ title: 'Slow Horses', line: 'S4 E1 · Identity Theft', hue: 95 }] },
  {
    when: 'Tomorrow',
    items: [
      { title: 'Andor', line: 'S2 E1 · One Year Later', hue: 30 },
      { title: 'Pachinko', line: 'Premiere', hue: 290 },
    ],
  },
  { when: 'In 4 days', items: [{ title: 'Severance', line: 'S2 E7 · Chikhai Bardo', hue: 200 }] },
  { when: 'In 12 days', items: [{ title: 'Dune: Part Three', line: 'Movie release', hue: 35 }] },
  { when: 'In 26 days', items: [{ title: 'The Bear', line: 'Season 5 returns', hue: 20 }] },
];

export const friendRequests = ['ines.m', 'theo_r'];
export const friends = ['marta', 'jules', 'oskar.w', 'lina', 'sam_k'];

export const recommendations = [
  {
    from: 'marta',
    title: 'Perfect Days',
    note: 'Quiet, and it stays with you.',
    hue: 170,
    unseen: true,
  },
  { from: 'jules', title: 'Slow Horses', note: 'You will like Lamb.', hue: 95, unseen: true },
  { from: 'lina', title: 'Aftersun', note: '', hue: 190, unseen: true },
  { from: 'marta', title: 'Chernobyl', note: 'Five episodes, no filler.', hue: 75, unseen: false },
];
