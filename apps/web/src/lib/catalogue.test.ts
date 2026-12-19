import { webCatalogues } from './catalogue';

const config = {
  supabaseUrl: 'https://project.supabase.co',
  anonKey: 'anon-key',
  analyticsConsent: () => false,
};

describe('webCatalogues', () => {
  const fetchMock = jest.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => [] });
    global.fetch = fetchMock as never;
  });

  it('searches through the Catalogue Edge Function in the User’s Language, with the anon key and the analytics consent', async () => {
    await webCatalogues(config)('en').search('dune');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      'https://project.supabase.co/functions/v1/catalogue/search?language=en&q=dune',
    );
    expect(init.headers).toEqual({
      apikey: 'anon-key',
      Authorization: 'Bearer anon-key',
      'x-analytics-consent': 'no',
    });
  });

  it('reads Trending through the function too', async () => {
    await webCatalogues(config)('fr').trending();

    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://project.supabase.co/functions/v1/catalogue/trending?language=fr',
    );
  });

  it('keeps one Catalogue per Language, so a Language change is a new Catalogue', () => {
    const catalogueIn = webCatalogues(config);

    expect(catalogueIn('fr')).toBe(catalogueIn('fr'));
    expect(catalogueIn('en')).not.toBe(catalogueIn('fr'));
  });
});
