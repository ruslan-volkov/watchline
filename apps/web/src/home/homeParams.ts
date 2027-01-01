export type HomeView = 'list' | 'month';

export interface HomeParams {
  view?: 'month';
}

export function homeParams(raw: Record<string, unknown>): HomeParams {
  return raw.view === 'month' ? { view: 'month' } : {};
}

export const homeSearch = (view: HomeView): HomeParams => (view === 'month' ? { view } : {});
