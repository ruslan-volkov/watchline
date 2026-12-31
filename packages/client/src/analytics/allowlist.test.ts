import { allowedAnalyticsEvent } from '@watchline/client';

const captured = (event: string, properties: Record<string, unknown> = {}) => ({
  uuid: 'e1',
  event,
  properties,
});

describe('allowedAnalyticsEvent', () => {
  it('drops the address a confirmation link launched the app with, tokens included', () => {
    const allowed = allowedAnalyticsEvent(
      captured('Application Opened', {
        app_env: 'staging',
        url: 'watchline://confirm#access_token=secret&refresh_token=secret',
      }),
    );

    expect(allowed).toEqual({
      uuid: 'e1',
      event: 'Application Opened',
      properties: { app_env: 'staging' },
    });
  });

  it('drops an event nobody listed, one named like an object method included', () => {
    expect(allowedAnalyticsEvent(captured('$autocapture'))).toBeNull();
    expect(allowedAnalyticsEvent(captured('entry_shared', { app_env: 'staging' }))).toBeNull();
    expect(allowedAnalyticsEvent(captured('constructor'))).toBeNull();
    expect(allowedAnalyticsEvent(captured('$exception', { app_env: 'staging' }))).toBeNull();
  });

  it('drops a property nobody listed from a tracked event and from an SDK event', () => {
    for (const event of ['signed_out', '$screen', '$identify', 'Application Opened']) {
      const allowed = allowedAnalyticsEvent(
        captured(event, { app_env: 'staging', $added_by_an_upgrade: 'jane@example.com' }),
      );
      expect(allowed?.properties).toEqual({ app_env: 'staging' });
    }
  });

  it('keeps a property only on the events that list it', () => {
    const properties = { tmdb_id: 550, query_length: 4 };

    expect(allowedAnalyticsEvent(captured('$screen', properties))?.properties).toEqual({
      tmdb_id: 550,
    });
    expect(allowedAnalyticsEvent(captured('search_performed', properties))?.properties).toEqual({
      query_length: 4,
    });
  });

  it('keeps the page and the view a switch chose, and the Similar Media a title was opened from', () => {
    expect(
      allowedAnalyticsEvent(
        captured('view_changed', { page: 'library', view: 'plan', query: 'dune' }),
      )?.properties,
    ).toEqual({ page: 'library', view: 'plan' });
    expect(
      allowedAnalyticsEvent(
        captured('media_opened', { media_type: 'tv', tmdb_id: 1399, source: 'similar_media' }),
      )?.properties,
    ).toEqual({ media_type: 'tv', tmdb_id: 1399, source: 'similar_media' });
  });

  it('keeps falsy values, and drops an object under a listed name', () => {
    const allowed = allowedAnalyticsEvent(
      captured('entry_rated', {
        rating: null,
        has_notes: false,
        source: { name: 'home', notes: 'secret' },
      }),
    );

    expect(allowed?.properties).toEqual({ rating: null, has_notes: false });
  });

  it('cuts the query and fragment of a listed address, even one that does not parse', () => {
    const currentUrl = (address: string) =>
      allowedAnalyticsEvent(captured('signed_out', { $current_url: address }))?.properties
        .$current_url;

    expect(currentUrl('https://watchline.app/search?q=dune')).toBe('https://watchline.app/search');
    expect(currentUrl('https://watchline.app/confirm#access_token=a?b')).toBe(
      'https://watchline.app/confirm',
    );
    expect(currentUrl('/confirm?token_hash=abc\n#token')).toBe('/confirm');
  });

  it('keeps only first_seen_at on the person, wherever the SDK puts it', () => {
    const person = {
      $set: { email: 'jane@example.com' },
      $set_once: { first_seen_at: '2026-12-25T10:00:00.000Z', $initial_referrer: 'https://a.b/' },
    };
    const kept = { $set: {}, $set_once: { first_seen_at: '2026-12-25T10:00:00.000Z' } };

    expect(allowedAnalyticsEvent({ ...captured('$identify'), ...person })).toEqual({
      ...captured('$identify'),
      ...kept,
    });
    expect(allowedAnalyticsEvent(captured('$set', person))).toEqual(captured('$set', kept));
  });
});
