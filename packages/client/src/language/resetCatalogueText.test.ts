import { QueryClient } from '@tanstack/react-query';

import {
  friendKeys,
  nasKeys,
  recommendationKeys,
  watchKeys,
  resetCatalogueText,
} from '@watchline/client';
import { mediaKeys } from '../media/mediaKeys';
import { searchKeys } from '../media/searchKeys';
import { catalogueTextResetter } from './resetCatalogueText';

const holdingCatalogueText = [
  searchKeys.media('bureau'),
  searchKeys.trending(),
  mediaKeys.detail('tv', 1),
  watchKeys.media('tv', 1),
  watchKeys.entries(),
  watchKeys.timeline(),
  friendKeys.activity(['ana']),
  friendKeys.entries('ana'),
  recommendationKeys.feed(),
];

const holdingNoCatalogueText = [
  mediaKeys.showStatus(1),
  mediaKeys.tvdbId(1),
  watchKeys.progress('entry-1'),
  watchKeys.progressAll(['entry-1']),
  friendKeys.friendships(),
  friendKeys.userSearch('ana'),
  nasKeys.all,
];

let qc: QueryClient;

beforeEach(() => {
  qc = new QueryClient();
  for (const key of [...holdingCatalogueText, ...holdingNoCatalogueText]) {
    qc.setQueryData(key, ['kept']);
  }
});

afterEach(() => qc.clear());

const kept = (key: readonly unknown[]) => qc.getQueryData(key) !== undefined;

describe('a Language change resets what holds Catalogue text', () => {
  it.each(holdingCatalogueText.map((key) => [key]))('resets %j', async (key) => {
    await catalogueTextResetter(qc, 'fr')('en');

    expect(kept(key)).toBe(false);
  });

  it.each(holdingNoCatalogueText.map((key) => [key]))('leaves %j alone', async (key) => {
    await catalogueTextResetter(qc, 'fr')('en');

    expect(kept(key)).toBe(true);
  });

  it('resets nothing when the Language shown is the one asked for', async () => {
    await catalogueTextResetter(qc, 'en')('en');

    expect(holdingCatalogueText.every(kept)).toBe(true);
  });

  it('resets again on a second change, and not on a repeat of it', async () => {
    const resetOn = catalogueTextResetter(qc, 'fr');
    await resetOn('en');
    qc.setQueryData(watchKeys.entries(), ['in English']);

    await resetOn('en');
    expect(kept(watchKeys.entries())).toBe(true);

    await resetOn('fr');
    expect(kept(watchKeys.entries())).toBe(false);
  });

  it('resets the same queries when asked directly', async () => {
    await resetCatalogueText(qc);

    expect(holdingCatalogueText.some(kept)).toBe(false);
    expect(holdingNoCatalogueText.every(kept)).toBe(true);
  });
});
