import { withoutAddressQueries } from '@watchline/client';

const event = (
  properties: Record<string, unknown>,
  extra: { $set?: Record<string, unknown>; $set_once?: Record<string, unknown> } = {},
) => ({ event: 'Application Opened', properties, ...extra });

describe('withoutAddressQueries', () => {
  it('drops the session tokens from a confirmation link fragment', () => {
    const scrubbed = withoutAddressQueries(
      event({ url: 'watchline://confirm#access_token=secret&refresh_token=secret' }),
    );

    expect(scrubbed.properties).toEqual({ url: 'watchline://confirm' });
  });

  it('drops the code from a confirmation link query', () => {
    const scrubbed = withoutAddressQueries(event({ url: 'watchlinestaging://confirm?code=abc' }));

    expect(scrubbed.properties.url).toBe('watchlinestaging://confirm');
  });

  it('drops the query and fragment of a web address', () => {
    const scrubbed = withoutAddressQueries(
      event({ $current_url: 'https://watchline.app/confirm?token_hash=abc#access_token=xyz' }),
    );

    expect(scrubbed.properties.$current_url).toBe('https://watchline.app/confirm');
  });

  it('drops the query and fragment of an address that does not parse', () => {
    const scrubbed = withoutAddressQueries(
      event({ url: 'watchlinedev:/// not a url ?code=secret#token=secret' }),
    );

    expect(scrubbed.properties.url).toBe('watchlinedev:/// not a url ');
  });

  it('scrubs the addresses PostHog keeps on the person', () => {
    const scrubbed = withoutAddressQueries(
      event(
        { $referrer: 'https://watchline.app/search?q=dune' },
        {
          $set: { $current_url: 'https://watchline.app/search?q=dune' },
          $set_once: { $initial_referrer: 'https://example.com/?code=abc' },
        },
      ),
    );

    expect(scrubbed.properties.$referrer).toBe('https://watchline.app/search');
    expect(scrubbed.$set).toEqual({ $current_url: 'https://watchline.app/search' });
    expect(scrubbed.$set_once).toEqual({ $initial_referrer: 'https://example.com/' });
  });

  it('leaves properties that are not addresses, and an ordinary launch, alone', () => {
    const properties = {
      tmdb_id: 550,
      note: 'a?b#c',
      $pathname: '/media/movie/550',
      $referrer: '$direct',
    };

    const scrubbed = withoutAddressQueries(event(properties));

    expect(scrubbed.properties).toEqual(properties);
    expect(scrubbed).not.toHaveProperty('$set');
    expect(scrubbed).not.toHaveProperty('$set_once');
  });
});
