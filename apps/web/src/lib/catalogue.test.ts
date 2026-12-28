import {
  fakeFetch,
  jsonReply,
  type SentRequest,
} from '../../../../supabase/functions/_shared/fakeFetch';
import { webCatalogues } from './catalogue';

const config = {
  supabaseUrl: 'https://project.supabase.co',
  anonKey: 'anon-key',
  analyticsConsent: () => false,
};

describe('webCatalogues', () => {
  let requests: SentRequest[];
  beforeEach(() => {
    const fake = fakeFetch(() => jsonReply([]));
    global.fetch = fake.fetch;
    requests = fake.requests;
  });

  it('searches through the Catalogue Edge Function in the User’s Language, with the anon key and the analytics consent', async () => {
    await webCatalogues(config)('en').search('dune');

    const [{ url, headers }] = requests;
    expect(url.href).toBe(
      'https://project.supabase.co/functions/v1/catalogue/search?language=en&q=dune',
    );
    expect(Object.fromEntries(headers.entries())).toEqual({
      apikey: 'anon-key',
      authorization: 'Bearer anon-key',
      'x-analytics-consent': 'no',
    });
  });

  it('reads Trending through the function too', async () => {
    await webCatalogues(config)('fr').trending();

    expect(requests[0].url.href).toBe(
      'https://project.supabase.co/functions/v1/catalogue/trending?language=fr',
    );
  });

  it('keeps one Catalogue per Language, so a Language change is a new Catalogue', () => {
    const catalogueIn = webCatalogues(config);

    expect(catalogueIn('fr')).toBe(catalogueIn('fr'));
    expect(catalogueIn('en')).not.toBe(catalogueIn('fr'));
  });
});
